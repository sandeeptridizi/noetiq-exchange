import { type NextFunction, type Request, type Response, Router } from "express";
import { z } from "zod";
import { forbidden } from "../../lib/errors.js";
import { num } from "../../lib/format.js";
import { parse } from "../../lib/validate.js";
import { adminOf } from "../../middleware/auth.js";
import { db } from "../../prisma/db.js";

/** Platform totals and time series for the dashboard and reports. */
export const statsRouter = Router();

function dashboardOrReports(req: Request, _res: Response, next: NextFunction) {
  const granted = adminOf(req).permissions;
  if (!granted.includes("dashboard") && !granted.includes("reports")) {
    throw forbidden("Your role doesn't include this part of the admin panel.");
  }
  next();
}

const IST_OFFSET_MS = 330 * 60_000;
const DAY_MS = 86_400_000;
const DAYS = 30;

/** Shifts an instant so its UTC fields read as IST wall-clock time. */
const ist = (d: Date) => new Date(d.getTime() + IST_OFFSET_MS);
/** The instant an IST calendar month (or day) begins. */
const istInstant = (y: number, m: number, d = 1) => new Date(Date.UTC(y, m, d) - IST_OFFSET_MS);
const label = (d: Date, opts: Intl.DateTimeFormatOptions) => d.toLocaleDateString("en-IN", { ...opts, timeZone: "UTC" });

statsRouter.get("/stats", dashboardOrReports, async (req, res) => {
  const { months } = parse(z.object({ months: z.coerce.number().int().min(1).max(24).default(12) }), req.query);
  const now = new Date();
  const today = ist(now);
  const [y, m] = [today.getUTCFullYear(), today.getUTCMonth()];
  const monthSince = istInstant(y, m - (months - 1));
  const daySince = istInstant(y, m, today.getUTCDate() - (DAYS - 1));
  const since = monthSince < daySince ? monthSince : daySince;
  const firstDay = ist(daySince).toISOString().slice(0, 10);

  const [sellers, buyers, listings, visits30, payments, leads, converted, newListings, newSellers, newBuyers, dailyViews] =
    await Promise.all([
      db.orm.public.Seller.where((x) => x.deletedAt.isNull()).aggregate((a) => ({ n: a.count() })),
      db.orm.public.Buyer.where((x) => x.deletedAt.isNull()).aggregate((a) => ({ n: a.count() })),
      db.orm.public.Property.where({ status: "published" }).where((x) => x.deletedAt.isNull()).aggregate((a) => ({ n: a.count() })),
      db.orm.public.ListingEvent.where({ type: "view" })
        .where((e) => e.createdAt.gte(new Date(now.getTime() - DAYS * DAY_MS)))
        .aggregate((a) => ({ n: a.count() })),
      db.orm.public.Payment.where((p) => p.status.in(["captured", "partially_refunded", "refunded"]))
        .where((p) => p.capturedAt.gte(monthSince))
        .select("capturedAt", "amount", "refundedAmount")
        .all(),
      db.orm.public.Lead.where((x) => x.deletedAt.isNull()).where((l) => l.createdAt.gte(since)).select("createdAt").all(),
      db.orm.public.Lead.where((x) => x.deletedAt.isNull()).where((l) => l.convertedAt.gte(monthSince)).select("convertedAt").all(),
      db.orm.public.Property.where((x) => x.deletedAt.isNull()).where((p) => p.createdAt.gte(monthSince)).select("createdAt").all(),
      db.orm.public.Seller.where((x) => x.deletedAt.isNull()).where((s) => s.createdAt.gte(since)).select("createdAt").all(),
      db.orm.public.Buyer.where((x) => x.deletedAt.isNull()).where((b) => b.createdAt.gte(since)).select("createdAt").all(),
      // The daily roll-up holds the same view counts as ListingEvent, already bucketed by IST day.
      db.orm.public.ListingDailyStat.where((s) => s.date.gte(firstDay))
        .groupBy("date")
        .aggregate((a) => ({ views: a.sum("views") })),
    ]);

  const monthly = Array.from({ length: months }, (_, i) => ({
    label: label(new Date(Date.UTC(y, m - (months - 1) + i, 15)), { month: "short" }),
    revenue: 0,
    leads: 0,
    listings: 0,
    sellers: 0,
    buyers: 0,
    converted: 0,
  }));
  const daily = Array.from({ length: DAYS }, (_, i) => ({
    label: label(new Date(Date.UTC(y, m, today.getUTCDate() - (DAYS - 1) + i)), { day: "numeric", month: "short" }),
    visits: 0,
    leads: 0,
    signups: 0,
  }));

  const monthAt = (at: Date | null) => {
    if (!at) return undefined;
    const local = ist(at);
    return monthly[(local.getUTCFullYear() - y) * 12 + local.getUTCMonth() - m + (months - 1)];
  };
  const dayAt = (at: Date) => daily[Math.floor((at.getTime() - daySince.getTime()) / DAY_MS)];

  for (const p of payments) {
    const bucket = monthAt(p.capturedAt);
    if (bucket) bucket.revenue += (num(p.amount) ?? 0) - (num(p.refundedAmount) ?? 0);
  }
  for (const l of leads) {
    const bucket = monthAt(l.createdAt);
    if (bucket) bucket.leads += 1;
    const day = dayAt(l.createdAt);
    if (day) day.leads += 1;
  }
  for (const l of converted) {
    const bucket = monthAt(l.convertedAt);
    if (bucket) bucket.converted += 1;
  }
  for (const p of newListings) {
    const bucket = monthAt(p.createdAt);
    if (bucket) bucket.listings += 1;
  }
  for (const [rows, key] of [
    [newSellers, "sellers"],
    [newBuyers, "buyers"],
  ] as const) {
    for (const r of rows) {
      const bucket = monthAt(r.createdAt);
      if (bucket) bucket[key] += 1;
      const day = dayAt(r.createdAt);
      if (day) day.signups += 1;
    }
  }
  for (const s of dailyViews) {
    const day = daily[Math.round((Date.parse(`${s.date}T00:00:00Z`) - Date.parse(`${firstDay}T00:00:00Z`)) / DAY_MS)];
    if (day) day.visits += s.views ?? 0;
  }
  for (const b of monthly) b.revenue = Math.round(b.revenue);

  res.json({
    totals: { sellers: sellers.n, buyers: buyers.n, listings: listings.n, monthlyVisits: visits30.n },
    monthly,
    daily,
  });
});
