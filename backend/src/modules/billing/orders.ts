import { isDev } from "../../config/env.js";
import { ApiError, badRequest, conflict, notFound } from "../../lib/errors.js";
import { addDays, money, num, shortCode } from "../../lib/format.js";
import { notifySeller } from "../../lib/notify.js";
import { db } from "../../prisma/db.js";
import { CYCLE_MONTHS, type Cycle } from "./entitlements.js";

export type Purchase =
  | { kind: "plan"; planId: string; cycle: Cycle }
  | { kind: "boost"; listingId: string; type: "featured" | "premium" | "spotlight" };

/**
 * No payment gateway is connected yet. Development uses a test checkout that
 * collects nothing; anywhere else, purchases are refused.
 */
export const paymentsMode = isDev ? ("test" as const) : ("unavailable" as const);

function assertPaymentsAvailable() {
  if (paymentsMode === "unavailable") {
    throw new ApiError(503, "PAYMENTS_UNAVAILABLE", "Online payments are not available yet.");
  }
}

const round = (v: number) => Math.round(v * 100) / 100;

async function findCoupon(sellerId: string, code: string, subtotal: number, type: "subscription" | "listing_promotion") {
  const invalid = (message: string) => badRequest(message, { coupon: message });
  const coupon = await db.orm.public.Coupon.where({ code: code.toUpperCase() }).first();
  const now = new Date();
  if (!coupon || !coupon.isActive || coupon.validFrom > now || (coupon.validUntil && coupon.validUntil < now)) {
    throw invalid("This code isn't valid.");
  }
  if (coupon.usageLimit != null && coupon.usedCount >= coupon.usageLimit) throw invalid("This code has been fully used.");
  if (coupon.applicableItemTypes.length && !coupon.applicableItemTypes.includes(type)) {
    throw invalid("This code doesn't apply to this purchase.");
  }
  if (subtotal < (num(coupon.minOrderAmount) ?? 0)) throw invalid("The order is below this code's minimum.");
  if (coupon.perSellerLimit != null) {
    const { used } = await db.orm.public.CouponRedemption.where({ couponId: coupon.id, sellerId }).aggregate((a) => ({
      used: a.count(),
    }));
    if (used >= coupon.perSellerLimit) throw invalid("You have already used this code.");
  }
  const value = num(coupon.discountValue)!;
  let discount = coupon.discountType === "percentage" ? (subtotal * value) / 100 : value;
  discount = Math.min(discount, num(coupon.maxDiscountAmount) ?? discount, subtotal);
  return { coupon, discount: Math.round(discount) };
}

/** Every figure is worked out here from the database; the client only says what it wants. */
export async function quote(sellerId: string, purchase: Purchase, couponCode?: string) {
  const slug = purchase.kind === "plan" ? `${purchase.planId}-${purchase.cycle}` : `boost-${purchase.type}`;
  const plan = await db.orm.public.Plan.where({ slug, isActive: true }).first();
  if (!plan || Number(plan.price) <= 0) throw notFound("Plan");

  let description: string;
  let listingId: string | null = null;
  if (purchase.kind === "plan") {
    const cycle = purchase.cycle.charAt(0).toUpperCase() + purchase.cycle.slice(1);
    description = `${plan.name} plan · ${cycle}`;
  } else {
    const listing = await db.orm.public.Property.where({ id: purchase.listingId, sellerId, status: "published" })
      .where((p) => p.deletedAt.isNull())
      .first();
    if (!listing) throw badRequest("Only your live listings can be boosted.");
    listingId = listing.id;
    description = `${plan.name} boost · ${listing.listingCode} · ${plan.durationDays} days`;
  }

  const subtotal = Number(plan.price);
  const type = purchase.kind === "plan" ? ("subscription" as const) : ("listing_promotion" as const);
  const applied = couponCode ? await findCoupon(sellerId, couponCode, subtotal, type) : null;
  const discount = applied?.discount ?? 0;
  const taxPercent = Number(plan.taxPercent);
  const tax = round(((subtotal - discount) * taxPercent) / 100);
  return {
    plan,
    coupon: applied?.coupon ?? null,
    type,
    listingId,
    description,
    amount: subtotal,
    discount,
    taxPercent,
    gst: tax,
    total: round(subtotal - discount + tax),
  };
}

export async function createOrder(sellerId: string, purchase: Purchase, couponCode?: string) {
  assertPaymentsAvailable();
  const q = await quote(sellerId, purchase, couponCode);
  const orderId = await db.transaction(async (tx) => {
    const order = await tx.orm.public.Order.create({
      orderNumber: shortCode("ORD", 10),
      sellerId,
      couponId: q.coupon?.id ?? null,
      provider: "manual",
      subtotal: money(q.amount),
      discountAmount: money(q.discount),
      taxAmount: money(q.gst),
      totalAmount: money(q.total),
      expiresAt: addDays(1),
      createdByType: "seller",
      createdById: sellerId,
    });
    await tx.orm.public.OrderItem.create({
      orderId: order.id,
      type: q.type,
      description: q.description,
      planId: q.plan.id,
      propertyId: q.listingId,
      promotionType: q.plan.promotionType,
      durationDays: q.plan.durationDays,
      unitPrice: money(q.amount),
      discountAmount: money(q.discount),
      taxPercent: money(q.taxPercent),
      taxAmount: money(q.gst),
      totalAmount: money(q.total),
    });
    return order.id;
  });
  return { orderId, total: q.total };
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

function financialYear(date: Date) {
  const ist = new Date(date.getTime() + 330 * 60_000);
  const year = ist.getUTCMonth() >= 3 ? ist.getUTCFullYear() : ist.getUTCFullYear() - 1;
  return `${year}-${String((year + 1) % 100).padStart(2, "0")}`;
}

/** Gapless per financial year: the counter row stays locked until the invoice commits. */
async function nextInvoiceNumber(tx: Tx) {
  const year = financialYear(new Date());
  const row =
    (await tx.orm.public.InvoiceSequence.where({ type: "invoice", financialYear: year }).forUpdate().first()) ??
    (await tx.orm.public.InvoiceSequence.create({ type: "invoice", financialYear: year, prefix: "NX" }));
  const sequenceNo = row.lastNumber + 1;
  await tx.orm.public.InvoiceSequence.where({ id: row.id }).update({ lastNumber: sequenceNo });
  return {
    financialYear: year,
    sequenceNo,
    invoiceNumber: `${row.prefix}/${year.slice(2)}/${String(sequenceNo).padStart(5, "0")}`,
  };
}

// NOETIQ is registered in Telangana: same-state sales split into CGST + SGST.
const HOME_STATE = "Telangana";

export async function completeTestPayment(sellerId: string, orderId: string, method: string) {
  assertPaymentsAvailable();
  const order = await db.orm.public.Order.where({ id: orderId, sellerId }).include("items").first();
  const item = order?.items[0];
  if (!order || !item?.planId) throw notFound("Order");
  if (order.status !== "created" || (order.expiresAt && order.expiresAt < new Date())) {
    throw conflict("This order can no longer be paid. Start again.");
  }
  const [plan, seller] = await Promise.all([
    db.orm.public.Plan.where({ id: item.planId }).first(),
    db.orm.public.Seller.where({ id: sellerId })
      .include("city", (c) => c.include("state"))
      .first(),
  ]);
  if (!plan || !seller) throw notFound("Order");
  const state = seller.city?.state.name;
  const intraState = !state || state === HOME_STATE;
  const gst = Number(order.taxAmount);
  const cgst = intraState ? round(gst / 2) : 0;
  const now = new Date();

  const invoiceNumber = await db.transaction(async (tx) => {
    // Claiming the order first makes a double submit pay once.
    const claimed = await tx.orm.public.Order.where({ id: orderId, status: "created" }).updateAll({
      status: "paid",
      paidAt: now,
      amountPaid: order.totalAmount,
    });
    if (!claimed.length) throw conflict("This order is already paid.");

    await tx.orm.public.Payment.create({
      orderId,
      provider: "manual",
      status: "captured",
      amount: order.totalAmount,
      method,
      manualReference: shortCode("TEST", 10),
      capturedAt: now,
    });

    if (item.type === "subscription") {
      await tx.orm.public.Subscription.where({ sellerId, status: "active" }).updateAll({ status: "expired" });
      const months = CYCLE_MONTHS[plan.billingCycle as Cycle];
      await tx.orm.public.Subscription.create({
        sellerId,
        planId: plan.id,
        orderItemId: item.id,
        status: "active",
        startsAt: now,
        endsAt: addDays(plan.durationDays, now),
        autoRenew: false,
        listingLimit: plan.listingLimit,
        projectLimit: plan.projectLimit,
        // Plan credits are monthly; a longer term gets them all up front.
        featuredListingLimit: plan.featuredListingLimit * months,
        premiumListingLimit: plan.premiumListingLimit,
        listingValidityDays: plan.listingValidityDays,
      });
    } else {
      const type = item.promotionType!;
      const endsAt = addDays(item.durationDays!, now);
      if (!item.propertyId) throw conflict("That listing no longer exists.");
      await tx.orm.public.ListingPromotion.create({
        propertyId: item.propertyId,
        orderItemId: item.id,
        type,
        startsAt: now,
        endsAt,
      });
      await tx.orm.public.Property.where({ id: item.propertyId }).update(
        type === "featured" ? { isFeatured: true, featuredUntil: endsAt } : { isPremium: true, premiumUntil: endsAt },
      );
    }
    await tx.orm.public.OrderItem.where({ id: item.id }).update({ fulfilmentStatus: "fulfilled", fulfilledAt: now });

    if (order.couponId) {
      const coupon = await tx.orm.public.Coupon.where({ id: order.couponId }).forUpdate().first();
      if (coupon) await tx.orm.public.Coupon.where({ id: coupon.id }).update({ usedCount: coupon.usedCount + 1 });
      await tx.orm.public.CouponRedemption.create({
        couponId: order.couponId,
        sellerId,
        orderId,
        discountAmount: order.discountAmount,
      });
    }

    const sequence = await nextInvoiceNumber(tx);
    const invoice = await tx.orm.public.Invoice.create({
      ...sequence,
      orderId,
      sellerId,
      status: "paid",
      billingName: seller.companyName ?? seller.name,
      billingEmail: seller.email,
      billingPhone: seller.phone,
      billingAddress: seller.addressLine ?? seller.city?.name ?? null,
      gstin: seller.gstNumber,
      placeOfSupply: state ?? HOME_STATE,
      subtotal: order.subtotal,
      discount: order.discountAmount,
      cgst: money(cgst),
      sgst: money(intraState ? round(gst - cgst) : 0),
      igst: money(intraState ? 0 : gst),
      total: order.totalAmount,
    });
    await tx.orm.public.InvoiceItem.create({
      invoiceId: invoice.id,
      orderItemId: item.id,
      description: item.description,
      unitPrice: item.unitPrice,
      discount: item.discountAmount,
      taxPercent: item.taxPercent,
      taxAmount: item.taxAmount,
      amount: item.totalAmount,
    });
    return sequence.invoiceNumber;
  });

  await notifySeller(sellerId, {
    kind: "billing",
    title: "Payment successful",
    body: `${item.description} · Invoice ${invoiceNumber}`,
    href: "/subscription?tab=billing",
  });
  return { invoiceNumber, total: Number(order.totalAmount) };
}
