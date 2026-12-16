import { Router } from "express";
import { and } from "@prisma/orm-postgres/orm-client";
import { z } from "zod";
import { notFound } from "../../lib/errors.js";
import { parse } from "../../lib/validate.js";
import { sellerOf } from "../../middleware/auth.js";
import { db } from "../../prisma/db.js";

export const analyticsRouter = Router();

const IST_OFFSET_MS = 330 * 60_000;
const dayKey = (offset: number) => new Date(Date.now() + IST_OFFSET_MS - offset * 86_400_000).toISOString().slice(0, 10);

/** Daily totals from the listing roll-up table, zero-filled. */
analyticsRouter.get("/", async (req, res) => {
  const { sellerId } = sellerOf(req);
  const query = parse(
    z.object({ days: z.coerce.number().int().min(1).max(90).default(30), listingId: z.uuid().optional() }),
    req.query,
  );
  if (query.listingId) {
    const owned = await db.orm.public.Property.where({ sellerId, id: query.listingId })
      .where((p) => p.deletedAt.isNull())
      .select("id")
      .first();
    if (!owned) throw notFound("Listing");
  }

  // Summed per day in the database, so the work does not grow with the number of listings.
  let stats = db.orm.public.ListingDailyStat.where((s) => s.date.gte(dayKey(query.days - 1))).where((s) =>
    s.property.some((p) => and(p.sellerId.eq(sellerId), p.deletedAt.isNull())),
  );
  if (query.listingId) stats = stats.where({ propertyId: query.listingId });
  const rows = await stats.groupBy("date").aggregate((a) => ({
    views: a.sum("views"),
    contacts: a.sum("contactViews"),
    enquiries: a.sum("enquiries"),
    shortlists: a.sum("shortlists"),
  }));
  const byDate = new Map(rows.map((r) => [r.date, r]));

  const series = Array.from({ length: query.days }, (_, i) => {
    const date = dayKey(query.days - 1 - i);
    const day = byDate.get(date);
    return {
      date,
      label: new Date(`${date}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }),
      views: Number(day?.views ?? 0),
      contacts: Number(day?.contacts ?? 0),
      enquiries: Number(day?.enquiries ?? 0),
    };
  });

  // Lead sources (for the chosen listing) and enquiries per property type, counted in the database.
  let leads = db.orm.public.Lead.where({ sellerId }).where((l) => l.deletedAt.isNull());
  if (query.listingId) leads = leads.where({ propertyId: query.listingId });
  const [sources, enquiries] = await Promise.all([
    leads.groupBy("source").aggregate((a) => ({ n: a.count() })),
    db.orm.public.Property.where({ sellerId })
      .where((p) => p.deletedAt.isNull())
      .where((p) => p.viewCount.gt(0))
      .groupBy("categoryId")
      .aggregate((a) => ({ enquiries: a.sum("enquiryCount") })),
  ]);
  const categories = enquiries.length
    ? await db.orm.public.PropertyCategory.where((c) => c.id.in(enquiries.map((e) => e.categoryId))).select("id", "slug").all()
    : [];
  const slugOf = new Map(categories.map((c) => [c.id, c.slug]));

  res.json({
    series,
    shortlists: rows.reduce((a, r) => a + Number(r.shortlists ?? 0), 0),
    sources: sources.map((g) => ({ source: g.source, count: g.n })).sort((a, b) => b.count - a.count),
    byCategory: enquiries.map((e) => ({ category: slugOf.get(e.categoryId) ?? "other", enquiries: Number(e.enquiries ?? 0) })),
  });
});
