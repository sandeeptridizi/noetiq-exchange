import { Router } from "express";
import { z } from "zod";
import { badRequest, conflict, notFound } from "../../lib/errors.js";
import { iso, money, num, shortCode, slugify } from "../../lib/format.js";
import { notifySeller } from "../../lib/notify.js";
import { idParam, parse } from "../../lib/validate.js";
import { adminOf, requirePermission } from "../../middleware/auth.js";
import { db } from "../../prisma/db.js";
import { tierOf } from "../billing/entitlements.js";
import {
  billingSeller,
  fulfilOrderItem,
  gstSplit,
  issueInvoice,
  nextInvoiceNumber,
  round,
} from "../billing/orders.js";
import { audit, isoOr } from "./shared.js";

/** Plans, subscribers, coupons, payments, invoices and refunds. Plans are readable by all staff; the rest needs "billing". */
export const billingRouter = Router();

const PLAN_TYPES = ["subscription", "listing_package", "promotion"] as const;
const CYCLES = ["one_time", "monthly", "quarterly", "half_yearly", "yearly"] as const;
const SELLER_TYPES = ["owner", "broker", "developer"] as const;
const CYCLE_LABELS: Record<string, string> = {
  one_time: "One-time",
  monthly: "Monthly",
  quarterly: "Quarterly",
  half_yearly: "Half-yearly",
  yearly: "Yearly",
};
const inr = (v: number) => `₹${v.toLocaleString("en-IN")}`;
const datetime = z.iso.datetime({ offset: true, error: "Enter a valid date." });

async function sellerLabel(sellerId: string | null) {
  if (!sellerId) return "Seller";
  const s = await db.orm.public.Seller.where({ id: sellerId }).select("name", "companyName").first();
  return s ? (s.companyName ?? s.name) : "Seller";
}

/* ---------------- Plans ---------------- */

type PlanRow = NonNullable<Awaited<ReturnType<typeof planRow>>>;
const planRow = (id: string) => db.orm.public.Plan.where({ id }).first();

/** validityDays is the term length (durationDays); listing validity stays as seeded. */
function toPlan(p: PlanRow) {
  return {
    id: p.id,
    name: p.name,
    type: p.type,
    cycle: p.billingCycle,
    price: Number(p.price),
    listingLimit: p.listingLimit ?? 0,
    featuredCredits: p.featuredListingLimit,
    validityDays: p.durationDays,
    features: [...p.features],
    // No seller type stored means every type.
    audience: p.sellerType ? [p.sellerType] : [...SELLER_TYPES],
    active: p.isActive,
    highlight: p.isPopular,
  };
}

billingRouter.get("/plans", async (_req, res) => {
  const rows = await db.orm.public.Plan.orderBy([(p) => p.sortOrder.asc(), (p) => p.createdAt.asc()]).all();
  rows.sort((a, b) => PLAN_TYPES.indexOf(a.type) - PLAN_TYPES.indexOf(b.type));
  res.json(rows.map(toPlan));
});

const planInput = z
  .object({
    name: z.string().trim().min(2, "Name the plan.").max(80),
    type: z.enum(PLAN_TYPES),
    cycle: z.enum(CYCLES),
    price: z.number().min(0).max(10_000_000),
    listingLimit: z.number().int().min(0).max(100_000),
    featuredCredits: z.number().int().min(0).max(10_000),
    validityDays: z.number().int().min(1, "Validity must be at least a day.").max(3650),
    features: z.array(z.string().trim().min(1).max(200)).max(30).default([]),
    audience: z.array(z.enum(SELLER_TYPES)).default([]),
    active: z.boolean().default(true),
    highlight: z.boolean().default(false),
  })
  // Only subscriptions renew; packages and boosts are bought once.
  .transform((p) => ({ ...p, cycle: p.type === "subscription" ? p.cycle : ("one_time" as const) }));

const planColumns = (p: z.output<typeof planInput>) => ({
  name: p.name,
  type: p.type,
  billingCycle: p.cycle,
  price: money(p.price),
  listingLimit: p.listingLimit,
  featuredListingLimit: p.featuredCredits,
  durationDays: p.validityDays,
  features: p.features,
  // The column holds one type; several or none means every type.
  sellerType: new Set(p.audience).size === 1 ? p.audience[0]! : null,
  isActive: p.active,
  isPopular: p.highlight,
});

async function assertPlanSlug(slug: string, exceptId?: string) {
  const other = await db.orm.public.Plan.where({ slug }).first();
  if (other && other.id !== exceptId) {
    const message = "A plan with this name and billing cycle exists.";
    throw conflict(message, { name: message });
  }
}

billingRouter.post("/plans", requirePermission("billing"), async (req, res) => {
  const body = parse(planInput, req.body);
  // "<tier>-<cycle>", the shape the seller pricing page groups by.
  const slug = `${slugify(body.name)}-${body.cycle}`;
  await assertPlanSlug(slug);
  const { last } = await db.orm.public.Plan.where({ type: body.type }).aggregate((a) => ({ last: a.max("sortOrder") }));
  const plan = await db.orm.public.Plan.create({ ...planColumns(body), slug, sortOrder: (last ?? -1) + 1 });
  await audit(req, "billing", "Created plan", plan.name);
  res.status(201).json(toPlan(plan));
});

/** The slug keeps its tier across renames so the seller pricing page still groups the cycles; running subscriptions keep their snapshot. */
billingRouter.put("/plans/:id", requirePermission("billing"), async (req, res) => {
  const id = idParam(req.params.id, "Plan");
  const body = parse(planInput, req.body);
  const existing = await planRow(id);
  if (!existing) throw notFound("Plan");
  const slug = body.cycle === existing.billingCycle ? existing.slug : `${tierOf(existing.slug)}-${body.cycle}`;
  await assertPlanSlug(slug, id);
  const plan = await db.orm.public.Plan.where({ id }).update({ ...planColumns(body), slug });
  await audit(req, "billing", "Updated plan", plan!.name);
  res.json(toPlan(plan!));
});

/* ---------------- Subscriptions ---------------- */

const subscriptionQuery = () => db.orm.public.Subscription.include("plan").include("orderItem");
type SubscriptionRow = NonNullable<Awaited<ReturnType<ReturnType<typeof subscriptionQuery>["first"]>>>;

function toSubscription(s: SubscriptionRow) {
  const startedAt = isoOr(s.startsAt, s.createdAt);
  return {
    id: s.id,
    sellerId: s.sellerId,
    planId: s.planId,
    status: s.status,
    startedAt,
    expiresAt: iso(s.endsAt) ?? startedAt,
    autoRenew: s.autoRenew,
    amount: Number(s.orderItem?.totalAmount ?? s.plan.price),
  };
}

billingRouter.get("/subscriptions", requirePermission("billing"), async (_req, res) => {
  const rows = await subscriptionQuery()
    .orderBy((s) => s.createdAt.desc())
    .all();
  res.json(rows.map(toSubscription));
});

/** Extend, reactivate, cancel or toggle auto-renew. The note is the audit entry. */
billingRouter.patch("/subscriptions/:id", requirePermission("billing"), async (req, res) => {
  const id = idParam(req.params.id, "Subscription");
  const body = parse(
    z.object({
      status: z.enum(["pending", "active", "expired", "cancelled"]).optional(),
      expiresAt: datetime.optional(),
      autoRenew: z.boolean().optional(),
      note: z.string().trim().min(1, "Add a note for the audit trail.").max(300),
    }),
    req.body,
  );
  const sub = await subscriptionQuery().where({ id }).first();
  if (!sub) throw notFound("Subscription");
  const now = new Date();
  const changes: {
    status?: typeof sub.status;
    startsAt?: Date;
    endsAt?: Date;
    cancelledAt?: Date | null;
    autoRenew?: boolean;
  } = {};

  if (body.status && body.status !== sub.status) {
    changes.status = body.status;
    if (body.status === "active") {
      const other = await db.orm.public.Subscription.where({ sellerId: sub.sellerId, status: "active" })
        .where((s) => s.id.neq(id))
        .where((s) => s.endsAt.gt(now))
        .first();
      if (other) throw conflict("This seller already has an active subscription. Cancel it first.");
      changes.startsAt = sub.startsAt ?? now;
      changes.cancelledAt = null;
    }
    if (body.status === "cancelled") {
      changes.cancelledAt = now;
      changes.autoRenew = false;
    }
  }
  if (body.expiresAt) changes.endsAt = new Date(body.expiresAt);
  if (body.autoRenew !== undefined && changes.autoRenew === undefined) changes.autoRenew = body.autoRenew;

  if (Object.keys(changes).length) await db.orm.public.Subscription.where({ id }).update(changes);
  await audit(req, "billing", body.note, `${await sellerLabel(sub.sellerId)} · ${sub.plan.name}`, {
    status: body.status,
    expiresAt: body.expiresAt,
    autoRenew: body.autoRenew,
  });
  res.json(toSubscription((await subscriptionQuery().where({ id }).first())!));
});

/* ---------------- Coupons ---------------- */

const couponQuery = () => db.orm.public.Coupon.include("plans");
type CouponRow = NonNullable<Awaited<ReturnType<ReturnType<typeof couponQuery>["first"]>>>;

function toCoupon(c: CouponRow) {
  return {
    id: c.id,
    code: c.code,
    description: c.description ?? "",
    discountType: c.discountType,
    value: Number(c.discountValue),
    maxDiscount: num(c.maxDiscountAmount),
    // 0 means no limit.
    usageLimit: c.usageLimit ?? 0,
    used: c.usedCount,
    validFrom: iso(c.validFrom)!,
    // "" means open-ended.
    validTo: iso(c.validUntil) ?? "",
    planIds: c.plans.map((p) => p.planId),
    active: c.isActive,
  };
}

const couponById = async (id: string) => toCoupon((await couponQuery().where({ id }).first())!);

billingRouter.get("/coupons", requirePermission("billing"), async (_req, res) => {
  const rows = await couponQuery()
    .orderBy((c) => c.createdAt.desc())
    .all();
  res.json(rows.map(toCoupon));
});

const couponInput = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{4,16}$/, "Use 4–16 letters or digits."),
    description: z.string().trim().max(200).default(""),
    discountType: z.enum(["percentage", "flat"]),
    value: z.number().positive("Enter a discount above zero.").max(10_000_000),
    maxDiscount: z.number().positive().max(10_000_000).nullish(),
    usageLimit: z.number().int().min(0).default(0),
    validFrom: datetime,
    validTo: z.union([z.literal(""), datetime]).default(""),
    planIds: z.array(z.uuid()).max(100).default([]),
    active: z.boolean().default(true),
  })
  .refine((c) => c.discountType === "flat" || c.value <= 100, { path: ["value"], message: "A percentage can be at most 100." })
  .refine((c) => !c.validTo || new Date(c.validTo) > new Date(c.validFrom), { path: ["validTo"], message: "End must be after the start." });

async function saveCoupon(body: z.output<typeof couponInput>, id?: string) {
  const other = await db.orm.public.Coupon.where({ code: body.code }).first();
  if (other && other.id !== id) throw conflict("This code already exists.", { code: "This code already exists." });
  const planIds = [...new Set(body.planIds)];
  if (planIds.length) {
    const found = await db.orm.public.Plan.where((p) => p.id.in(planIds)).select("id").all();
    if (found.length !== planIds.length) throw badRequest("Choose plans from the list.", { planIds: "Choose plans from the list." });
  }
  const columns = {
    code: body.code,
    description: body.description || null,
    discountType: body.discountType,
    discountValue: money(body.value),
    maxDiscountAmount: body.discountType === "percentage" && body.maxDiscount ? money(body.maxDiscount) : null,
    validFrom: new Date(body.validFrom),
    validUntil: body.validTo ? new Date(body.validTo) : null,
    usageLimit: body.usageLimit || null,
    isActive: body.active,
  };
  return db.transaction(async (tx) => {
    const couponId = id
      ? (await tx.orm.public.Coupon.where({ id }).update(columns))!.id
      : (await tx.orm.public.Coupon.create({ ...columns, applicableItemTypes: [] })).id;
    await tx.orm.public.CouponPlan.where({ couponId }).deleteAll();
    for (const planId of planIds) await tx.orm.public.CouponPlan.create({ couponId, planId });
    return couponId;
  });
}

billingRouter.post("/coupons", requirePermission("billing"), async (req, res) => {
  const body = parse(couponInput, req.body);
  const id = await saveCoupon(body);
  await audit(req, "billing", "Created coupon", body.code);
  res.status(201).json(await couponById(id));
});

billingRouter.put("/coupons/:id", requirePermission("billing"), async (req, res) => {
  const id = idParam(req.params.id, "Coupon");
  const body = parse(couponInput, req.body);
  if (!(await db.orm.public.Coupon.where({ id }).first())) throw notFound("Coupon");
  await saveCoupon(body, id);
  await audit(req, "billing", "Updated coupon", body.code);
  res.json(await couponById(id));
});

/** A coupon that orders point at is kept for the record and switched off instead. */
billingRouter.delete("/coupons/:id", requirePermission("billing"), async (req, res) => {
  const id = idParam(req.params.id, "Coupon");
  const coupon = await db.orm.public.Coupon.where({ id })
    .include("redemptions", (r) => r.count())
    .include("orders", (o) => o.count())
    .first();
  if (!coupon) throw notFound("Coupon");
  if (coupon.redemptions || coupon.orders) {
    await db.orm.public.Coupon.where({ id }).update({ isActive: false });
    await audit(req, "billing", "Deactivated coupon (already used)", coupon.code);
    res.json(await couponById(id));
    return;
  }
  await db.orm.public.Coupon.where({ id }).delete();
  await audit(req, "billing", "Deleted coupon", coupon.code);
  res.status(204).end();
});

/* ---------------- Payments & invoices ---------------- */

const paymentQuery = () =>
  db.orm.public.Payment.include("order", (o) =>
    o
      .include("items", (i) => i.orderBy((x) => x.createdAt.asc()))
      .include("coupon")
      .include("invoices", (i) => i.where({ type: "invoice" })),
  );
type PaymentRow = NonNullable<Awaited<ReturnType<ReturnType<typeof paymentQuery>["first"]>>>;

const METHODS = ["upi", "card", "netbanking", "wallet", "manual"] as const;
const methodOf = (m: string | null) => METHODS.find((x) => x === m) ?? "manual";

function toPayment(p: PaymentRow) {
  // Required relation; the include types it as nullable.
  const order = p.order!;
  const item = order.items[0];
  return {
    id: p.id,
    orderId: order.orderNumber,
    razorpayPaymentId: p.razorpayPaymentId ?? undefined,
    sellerId: order.sellerId ?? "",
    itemType: item?.type ?? "subscription",
    description: item?.description ?? "",
    amount: Number(p.amount),
    tax: Number(order.taxAmount),
    method: methodOf(p.method),
    status: p.status,
    couponCode: order.coupon?.code,
    discount: Number(order.discountAmount),
    refundedAmount: Number(p.refundedAmount),
    failureReason: p.errorDescription ?? undefined,
    createdAt: iso(p.createdAt)!,
    invoiceId: order.invoices[0]?.id,
  };
}

const paymentById = async (id: string) => toPayment((await paymentQuery().where({ id }).first())!);

billingRouter.get("/payments", requirePermission("billing"), async (_req, res) => {
  const rows = await paymentQuery()
    .orderBy((p) => p.createdAt.desc())
    .all();
  res.json(rows.map(toPayment));
});

const invoiceQuery = () =>
  db.orm.public.Invoice.include("order", (o) => o.include("payments", (p) => p.orderBy((x) => x.createdAt.asc()))).include(
    "refund",
  );
type InvoiceRow = NonNullable<Awaited<ReturnType<ReturnType<typeof invoiceQuery>["first"]>>>;

/** subtotal is the taxable value (after discount). Credit notes carry positive amounts; the panel shows them as credits. */
function toInvoice(i: InvoiceRow) {
  const order = i.order!;
  const payments = order.payments;
  const paid = payments.find((p) => p.capturedAt) ?? payments[0];
  return {
    id: i.id,
    number: i.invoiceNumber,
    type: i.type,
    paymentId: (i.type === "credit_note" ? i.refund?.paymentId : undefined) ?? paid?.id ?? "",
    sellerId: i.sellerId ?? order.sellerId ?? "",
    subtotal: round(Number(i.subtotal) - Number(i.discount)),
    tax: round(Number(i.cgst) + Number(i.sgst) + Number(i.igst)),
    igst: round(Number(i.igst)),
    total: Number(i.total),
    status: i.status,
    issuedAt: iso(i.issuedAt)!,
  };
}

const invoiceById = async (id: string) => toInvoice((await invoiceQuery().where({ id }).first())!);

billingRouter.get("/invoices", requirePermission("billing"), async (_req, res) => {
  const rows = await invoiceQuery()
    .orderBy([(i) => i.issuedAt.desc(), (i) => i.createdAt.desc()])
    .all();
  res.json(rows.map(toInvoice));
});

/**
 * No gateway is connected, so the refund is recorded as processed at once
 * (money goes back by hand). A credit note reverses the matching share of
 * the invoice, with the same CGST/SGST or IGST split.
 */
billingRouter.post("/payments/:id/refund", requirePermission("billing"), async (req, res) => {
  const id = idParam(req.params.id, "Payment");
  const body = parse(
    z.object({
      amount: z.number().positive("Enter an amount above zero."),
      reason: z.string().trim().min(1, "Give a reason.").max(300),
    }),
    req.body,
  );
  const amount = round(body.amount);
  const me = adminOf(req);
  const now = new Date();

  const result = await db.transaction(async (tx) => {
    const payment = await tx.orm.public.Payment.where({ id }).forNoKeyUpdate().first();
    if (!payment) throw notFound("Payment");
    if (payment.status !== "captured" && payment.status !== "partially_refunded") {
      throw badRequest("Only captured payments can be refunded.");
    }
    const paid = Number(payment.amount);
    const refundable = round(paid - Number(payment.refundedAmount));
    if (amount > refundable) {
      const message = `At most ${inr(refundable)} can be refunded.`;
      throw badRequest(message, { amount: message });
    }
    const order = (await tx.orm.public.Order.where({ id: payment.orderId }).forNoKeyUpdate().first())!;
    const [items, original] = await Promise.all([
      tx.orm.public.OrderItem.where({ orderId: order.id })
        .orderBy((x) => x.createdAt.asc())
        .all(),
      tx.orm.public.Invoice.where({ orderId: order.id, type: "invoice" }).include("creditNotes").first(),
    ]);
    if (!original) throw conflict("This payment has no tax invoice to credit.");
    const item = items[0];

    const refund = await tx.orm.public.Refund.create({
      orderId: order.id,
      paymentId: id,
      amount: money(amount),
      status: "processed",
      reason: body.reason,
      initiatedByType: me.type,
      initiatedById: me.id,
      processedAt: now,
    });
    const refunded = round(Number(payment.refundedAmount) + amount);
    const full = refunded >= paid;
    await tx.orm.public.Payment.where({ id }).update({
      refundedAmount: money(refunded),
      status: full ? "refunded" : "partially_refunded",
    });
    const orderRefunded = round(Number(order.amountRefunded) + amount);
    await tx.orm.public.Order.where({ id: order.id }).update({
      amountRefunded: money(orderRefunded),
      status: orderRefunded >= Number(order.amountPaid) ? "refunded" : "partially_refunded",
    });

    // Tax in proportion to the refund; the last refund takes whatever tax is left, so the notes add up exactly.
    const gstOf = (x: { cgst: string; sgst: string; igst: string }) => Number(x.cgst) + Number(x.sgst) + Number(x.igst);
    const invoiceGst = gstOf(original);
    const credited = original.creditNotes.reduce((sum, n) => sum + gstOf(n), 0);
    const total = Number(original.total);
    const share = full ? invoiceGst - credited : total ? (amount * invoiceGst) / total : 0;
    const tax = Math.min(Math.max(0, round(share)), amount);
    const taxable = round(amount - tax);
    const sequence = await nextInvoiceNumber(tx, "credit_note");
    const note = await tx.orm.public.Invoice.create({
      ...sequence,
      type: "credit_note",
      orderId: order.id,
      sellerId: original.sellerId,
      originalInvoiceId: original.id,
      refundId: refund.id,
      status: "issued",
      billingName: original.billingName,
      billingEmail: original.billingEmail,
      billingPhone: original.billingPhone,
      billingAddress: original.billingAddress,
      gstin: original.gstin,
      placeOfSupply: original.placeOfSupply,
      subtotal: money(taxable),
      ...gstSplit(tax, Number(original.igst) === 0),
      total: money(amount),
    });
    await tx.orm.public.InvoiceItem.create({
      invoiceId: note.id,
      orderItemId: item?.id ?? null,
      description: `Refund · ${item?.description ?? order.orderNumber}`,
      hsnSac: item?.hsnSac ?? null,
      unitPrice: money(taxable),
      taxPercent: item?.taxPercent ?? "0",
      taxAmount: money(tax),
      amount: money(amount),
    });

    if (full) {
      for (const line of items.filter((x) => x.type === "subscription")) {
        await tx.orm.public.Subscription.where({ orderItemId: line.id }).updateAll({
          status: "cancelled",
          cancelledAt: now,
          autoRenew: false,
        });
        await tx.orm.public.OrderItem.where({ id: line.id }).update({ fulfilmentStatus: "revoked" });
      }
    }
    return { noteId: note.id, number: note.invoiceNumber, sellerId: order.sellerId, orderNumber: order.orderNumber, description: item?.description };
  });

  if (result.sellerId) {
    await notifySeller(result.sellerId, {
      kind: "billing",
      title: "Refund processed",
      body: `${inr(amount)} refunded${result.description ? ` for ${result.description}` : ""} · Credit note ${result.number}`,
      href: "/subscription?tab=billing",
    });
  }
  await audit(req, "billing", `Refunded ${inr(amount)} (${body.reason})`, result.orderNumber);
  res.json({ payment: await paymentById(id), invoice: await invoiceById(result.noteId) });
});

/** NEFT/RTGS or cheque money received outside the gateway, for a plan or listing package. */
billingRouter.post("/payments/manual", requirePermission("billing"), async (req, res) => {
  const body = parse(
    z.object({
      sellerId: z.uuid("Choose a seller."),
      planId: z.uuid("Choose a plan."),
      reference: z.string().trim().min(3, "Enter the bank reference / UTR.").max(60),
    }),
    req.body,
  );
  const [seller, plan, duplicate] = await Promise.all([
    billingSeller(body.sellerId),
    planRow(body.planId),
    db.orm.public.Payment.where({ provider: "manual", manualReference: body.reference }).first(),
  ]);
  if (!seller || seller.deletedAt) throw badRequest("Choose a seller.", { sellerId: "Choose a seller." });
  if (!plan) throw badRequest("Choose a plan.", { planId: "Choose a plan." });
  if (plan.type === "promotion") {
    const message = "Boosts apply to a listing, so the seller buys them from their panel.";
    throw badRequest(message, { planId: message });
  }
  const price = Number(plan.price);
  if (price <= 0) throw badRequest("Free plans need no payment.", { planId: "Free plans need no payment." });
  if (duplicate) {
    const message = "A payment with this reference is already recorded.";
    throw conflict(message, { reference: message });
  }

  const me = adminOf(req);
  const now = new Date();
  const taxPercent = Number(plan.taxPercent);
  const tax = round((price * taxPercent) / 100);
  const total = round(price + tax);
  const type = plan.type;
  const description =
    type === "subscription" ? `${plan.name} plan · ${CYCLE_LABELS[plan.billingCycle] ?? plan.billingCycle}` : plan.name;

  const { paymentId, invoiceId, invoiceNumber } = await db.transaction(async (tx) => {
    const order = await tx.orm.public.Order.create({
      orderNumber: shortCode("ORD", 10),
      sellerId: seller.id,
      status: "paid",
      provider: "manual",
      subtotal: money(price),
      discountAmount: money(0),
      taxAmount: money(tax),
      totalAmount: money(total),
      amountPaid: money(total),
      paidAt: now,
      notes: `Offline payment · ${body.reference}`,
      createdByType: me.type,
      createdById: me.id,
    });
    const item = await tx.orm.public.OrderItem.create({
      orderId: order.id,
      type,
      description,
      planId: plan.id,
      durationDays: plan.durationDays,
      unitPrice: money(price),
      taxPercent: money(taxPercent),
      taxAmount: money(tax),
      totalAmount: money(total),
      hsnSac: plan.hsnSac,
    });
    const payment = await tx.orm.public.Payment.create({
      orderId: order.id,
      provider: "manual",
      status: "captured",
      amount: money(total),
      method: "manual",
      manualReference: body.reference,
      recordedByType: me.type,
      recordedById: me.id,
      capturedAt: now,
    });
    // Listing packages have no entitlement model yet: the line stays pending until they do.
    if (type === "subscription") await fulfilOrderItem(tx, seller.id, item, plan, now);
    const invoice = await issueInvoice(tx, order, item, seller);
    return { paymentId: payment.id, invoiceId: invoice.id, invoiceNumber: invoice.invoiceNumber };
  });

  await notifySeller(seller.id, {
    kind: "billing",
    title: "Payment received",
    body: `${description} · Invoice ${invoiceNumber}`,
    href: "/subscription?tab=billing",
  });
  await audit(req, "billing", "Recorded offline payment", `${seller.companyName ?? seller.name} · ${body.reference}`);
  res.status(201).json({ payment: await paymentById(paymentId), invoice: await invoiceById(invoiceId) });
});
