import { Router } from "express";
import { z } from "zod";
import { cut, decodeCursor, pageQuery } from "../../lib/cursor.js";
import { conflict } from "../../lib/errors.js";
import { iso, num } from "../../lib/format.js";
import { idParam, parse } from "../../lib/validate.js";
import { sellerOf } from "../../middleware/auth.js";
import { db } from "../../prisma/db.js";
import { CYCLE_MONTHS, entitlements, tierOf } from "./entitlements.js";
import { completeTestPayment, createOrder, paymentsMode, quote } from "./orders.js";

export const billingRouter = Router();

billingRouter.get("/plans", async (_req, res) => {
  const rows = await db.orm.public.Plan.where({ isActive: true }).orderBy((p) => p.sortOrder.asc()).all();
  const subscriptions = rows.filter((p) => p.type === "subscription");
  res.json({
    paymentsMode,
    plans: subscriptions
      .filter((p) => p.billingCycle === "monthly")
      .map((p) => {
        const tier = tierOf(p.slug);
        const price = (cycle: keyof typeof CYCLE_MONTHS) =>
          num(subscriptions.find((x) => x.slug === `${tier}-${cycle}`)?.price) ?? 0;
        return {
          id: tier,
          name: p.name,
          tagline: p.description ?? "",
          monthly: Number(p.price),
          prices: { monthly: price("monthly"), quarterly: price("quarterly"), yearly: price("yearly") },
          listings: p.listingLimit ?? 0,
          featuredCredits: p.featuredListingLimit,
          validityDays: p.listingValidityDays ?? 30,
          features: p.features,
          popular: p.isPopular,
        };
      }),
    boosts: rows
      .filter((p) => p.type === "promotion")
      .map((p) => ({
        type: p.promotionType!,
        name: p.name,
        days: p.durationDays,
        price: Number(p.price),
        reach: p.description ?? "",
        perks: p.features,
      })),
  });
});

billingRouter.get("/subscription", async (req, res) => {
  const { subscriptionId: _id, ...subscription } = await entitlements(sellerOf(req).sellerId);
  res.json(subscription);
});

/** Records the preference only: automatic charging needs a gateway mandate. */
billingRouter.patch("/subscription", async (req, res) => {
  const { sellerId } = sellerOf(req);
  const { autoRenew } = parse(z.object({ autoRenew: z.boolean() }), req.body);
  const current = await entitlements(sellerId);
  if (!current.subscriptionId) throw conflict("The free plan does not renew.");
  await db.orm.public.Subscription.where({ id: current.subscriptionId }).update({ autoRenew });
  const { subscriptionId: _id, ...subscription } = await entitlements(sellerId);
  res.json(subscription);
});

const INVOICE_CURSOR = { issuedAt: "date", id: "string" } as const;

/** One page of invoices, newest first: `{ items, nextCursor }`. */
billingRouter.get("/invoices", async (req, res) => {
  const { cursor, limit } = parse(pageQuery(20, 100), req.query);
  const after = decodeCursor(cursor, INVOICE_CURSOR);
  const ordered = db.orm.public.Invoice.where({ sellerId: sellerOf(req).sellerId })
    .orderBy([(i) => i.issuedAt.desc(), (i) => i.id.desc()])
    .include("items")
    .include("order", (o) => o.include("payments"));
  const { rows, nextCursor } = cut(await (after ? ordered.cursor(after) : ordered).limit(limit + 1).all(), limit, (i) => ({
    issuedAt: i.issuedAt,
    id: i.id,
  }));
  res.json({
    nextCursor,
    items: rows.map((i) => {
      const payment = i.order?.payments.find((p) => p.status === "captured");
      return {
        id: i.id,
        number: i.invoiceNumber,
        date: iso(i.issuedAt)!,
        description: i.items.map((x) => x.description).join(", "),
        amount: Number(i.subtotal),
        discount: Number(i.discount),
        cgst: Number(i.cgst),
        sgst: Number(i.sgst),
        igst: Number(i.igst),
        gst: Number(i.cgst) + Number(i.sgst) + Number(i.igst),
        status: "paid" as const,
        method: payment?.method ?? "—",
        paymentRef: payment?.razorpayPaymentId ?? payment?.manualReference ?? "",
      };
    }),
  });
});

const purchase = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("plan"), planId: z.string().max(40), cycle: z.enum(["monthly", "quarterly", "yearly"]) }),
  z.object({ kind: z.literal("boost"), listingId: z.uuid(), type: z.enum(["featured", "premium", "spotlight"]) }),
]);
const orderBody = z.object({ purchase, coupon: z.string().trim().max(40).optional() });

billingRouter.post("/quote", async (req, res) => {
  const body = parse(orderBody, req.body);
  const q = await quote(sellerOf(req).sellerId, body.purchase, body.coupon);
  res.json({
    description: q.description,
    amount: q.amount,
    discount: q.discount,
    gst: q.gst,
    total: q.total,
    coupon: q.coupon ? { code: q.coupon.code, label: q.coupon.description ?? q.coupon.code } : null,
  });
});

billingRouter.post("/orders", async (req, res) => {
  const body = parse(orderBody, req.body);
  res.status(201).json(await createOrder(sellerOf(req).sellerId, body.purchase, body.coupon));
});

billingRouter.post("/orders/:id/test-payment", async (req, res) => {
  const { method } = parse(z.object({ method: z.enum(["upi", "card", "netbanking"]) }), req.body);
  res.json(await completeTestPayment(sellerOf(req).sellerId, idParam(req.params["id"], "Order"), method));
});
