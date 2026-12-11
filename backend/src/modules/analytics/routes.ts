import { Router } from "express";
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
  let listings = db.orm.public.Property.where({ sellerId }).where((p) => p.deletedAt.isNull());
  if (query.listingId) listings = listings.where({ id: query.listingId });
  const ids = (await listings.select("id").all()).map((p) => p.id);
  if (query.listingId && !ids.length) throw notFound("Listing");

  const rows = ids.length
    ? await db.orm.public.ListingDailyStat.where((s) => s.propertyId.in(ids))
        .where((s) => s.date.gte(dayKey(query.days - 1)))
        .all()
    : [];

  const series = Array.from({ length: query.days }, (_, i) => {
    const date = dayKey(query.days - 1 - i);
    const day = rows.filter((r) => r.date === date);
    return {
      date,
      label: new Date(`${date}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }),
      views: day.reduce((a, r) => a + r.views, 0),
      contacts: day.reduce((a, r) => a + r.contactViews, 0),
      enquiries: day.reduce((a, r) => a + r.enquiries, 0),
    };
  });
  res.json({ series, shortlists: rows.reduce((a, r) => a + r.shortlists, 0) });
});
