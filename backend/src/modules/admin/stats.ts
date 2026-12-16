import { type NextFunction, type Request, type Response, Router } from "express";
import { z } from "zod";
import { forbidden } from "../../lib/errors.js";
import { iso, num } from "../../lib/format.js";
import { parse } from "../../lib/validate.js";
import { adminOf, requirePermission } from "../../middleware/auth.js";
import { db } from "../../prisma/db.js";
import { type Permission, PERMISSIONS } from "./profile.js";
import { sellerBriefs, staffNames } from "./shared.js";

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

/* ---------------- Dashboard & reports ---------------- */

/*
 * Everything else the two screens show, worked out with SQL aggregates and
 * short limited reads. Listing and seller figures are open to every role
 * that can open the screen (staff can read the directory anyway); lead,
 * billing, ads and audit sections are null when the role lacks that module.
 */

const OPEN_LEAD = ["converted", "lost"] as const;
const ITEM_TYPES = ["subscription", "listing_package", "listing_promotion", "advertisement"] as const;
type Count = { label: string; value: number };

const can = (req: Request, p: Permission) => adminOf(req).permissions.includes(p);
const count = async (run: () => Promise<{ n: number }>) => (await run()).n;
const liveListings = () => db.orm.public.Property.where((p) => p.deletedAt.isNull());
const liveLeads = () => db.orm.public.Lead.where((l) => l.deletedAt.isNull());
const byValue = (a: Count, b: Count) => b.value - a.value;

/** Listing counts per city name, for the given listings. */
async function listingsByCity(published: boolean): Promise<Count[]> {
  const base = published ? liveListings().where({ status: "published" }) : liveListings();
  const groups = await base.groupBy("cityId").aggregate((a) => ({ n: a.count() }));
  if (!groups.length) return [];
  const cities = await db.orm.public.City.where((c) => c.id.in(groups.map((g) => g.cityId)))
    .select("id", "name")
    .all();
  const name = new Map(cities.map((c) => [c.id, c.name]));
  return groups.map((g) => ({ label: name.get(g.cityId) ?? "Unknown", value: g.n })).sort(byValue);
}

/** Listing counts per category; with `rollUp`, child categories count toward their parent. */
async function listingsByCategory(rollUp: boolean): Promise<Count[]> {
  const [groups, categories] = await Promise.all([
    liveListings()
      .groupBy("categoryId")
      .aggregate((a) => ({ n: a.count() })),
    db.orm.public.PropertyCategory.select("id", "name", "parentId").all(),
  ]);
  const byId = new Map(categories.map((c) => [c.id, c]));
  const totals = new Map<string, number>();
  for (const g of groups) {
    const category = byId.get(g.categoryId);
    const key = rollUp && category?.parentId ? category.parentId : g.categoryId;
    totals.set(key, (totals.get(key) ?? 0) + g.n);
  }
  return [...totals]
    .map(([id, value]) => ({ label: byId.get(id)?.name ?? "Other", value }))
    .filter((d) => d.value)
    .sort(byValue);
}

statsRouter.get("/dashboard", requirePermission("dashboard"), async (req, res) => {
  const now = new Date();
  const [
    pendingListings,
    pendingRows,
    byCategory,
    byCity,
    newest,
    pendingKyc,
    unassignedLeads,
    overdueFollowUps,
    sources,
    failedPayments,
    activeSubscriptions,
    payments,
    audit,
    ads,
  ] = await Promise.all([
    count(() => liveListings().where({ status: "pending_approval" }).aggregate((a) => ({ n: a.count() }))),
    liveListings()
      .where({ status: "pending_approval" })
      .include("city")
      .include("locality")
      .include("media", (m) =>
        m
          .where({ type: "image" })
          .select("url", "sortOrder")
          .orderBy((x) => x.sortOrder.asc())
          .limit(1),
      )
      .orderBy([(p) => p.submittedAt.asc({ nulls: "first" }), (p) => p.createdAt.asc(), (p) => p.id.asc()])
      .limit(5)
      .all(),
    listingsByCategory(true),
    listingsByCity(true),
    db.orm.public.Seller.where((s) => s.deletedAt.isNull())
      .include("city")
      .orderBy([(s) => s.createdAt.desc(), (s) => s.id.desc()])
      .limit(5)
      .all(),
    can(req, "users")
      ? count(() =>
          db.orm.public.Seller.where({ verificationStatus: "pending" })
            .where((s) => s.deletedAt.isNull())
            .aggregate((a) => ({ n: a.count() })),
        )
      : null,
    can(req, "leads")
      ? count(() =>
          liveLeads()
            .where((l) => l.assignedAdminId.isNull())
            .where((l) => l.status.notIn([...OPEN_LEAD]))
            .aggregate((a) => ({ n: a.count() })),
        )
      : null,
    can(req, "leads")
      ? count(() =>
          liveLeads()
            .where((l) => l.nextFollowUpAt.lt(now))
            .aggregate((a) => ({ n: a.count() })),
        )
      : null,
    can(req, "leads") ? liveLeads().groupBy("source").aggregate((a) => ({ n: a.count() })) : null,
    can(req, "billing")
      ? count(() => db.orm.public.Payment.where({ status: "failed" }).aggregate((a) => ({ n: a.count() })))
      : null,
    can(req, "billing")
      ? count(() => db.orm.public.Subscription.where({ status: "active" }).aggregate((a) => ({ n: a.count() })))
      : null,
    can(req, "billing")
      ? db.orm.public.Payment.include("order", (o) => o.include("items", (i) => i.orderBy((x) => x.createdAt.asc()).limit(1)))
          .orderBy([(p) => p.createdAt.desc(), (p) => p.id.desc()])
          .limit(5)
          .all()
      : null,
    can(req, "settings")
      ? Promise.all([
          db.orm.public.AuditLog.where((a) => a.entityType.in([...PERMISSIONS]))
            .orderBy([(a) => a.createdAt.desc(), (a) => a.id.desc()])
            .limit(6)
            .all(),
          staffNames(),
        ])
      : null,
    can(req, "ads")
      ? Promise.all([
          count(() => db.orm.public.AdCampaign.where({ status: "active" }).aggregate((a) => ({ n: a.count() }))),
          db.orm.public.Advertisement.aggregate((a) => ({ impressions: a.sum("impressions"), clicks: a.sum("clicks") })),
          db.orm.public.Advertisement.where((a) => a.campaign.some((c) => c.status.eq("active")))
            .groupBy("campaignId")
            .aggregate((a) => ({ clicks: a.sum("clicks") })),
        ])
      : null,
  ]);

  const [sellers, topCampaign] = await Promise.all([
    sellerBriefs([...pendingRows.map((p) => p.sellerId), ...(payments ?? []).map((p) => p.order?.sellerId)]),
    (async () => {
      if (!ads || !ads[0]) return null;
      const best = [...ads[2]].sort((a, b) => (b.clicks ?? 0) - (a.clicks ?? 0))[0];
      const query = best
        ? db.orm.public.AdCampaign.where({ id: best.campaignId })
        : db.orm.public.AdCampaign.where({ status: "active" }).orderBy((c) => c.createdAt.desc());
      return (await query.select("name").first())?.name ?? null;
    })(),
  ]);

  res.json({
    queue: {
      pendingListings,
      pendingKyc,
      // No listing reports are stored yet.
      reportedListings: 0,
      unassignedLeads,
      overdueFollowUps,
      failedPayments,
    },
    pending: pendingRows.map((p) => ({
      id: p.id,
      title: p.title,
      image: p.media[0]?.url,
      seller: sellers.get(p.sellerId)?.name ?? "",
      locality: p.locality?.name ?? "",
      city: p.city.name,
      status: p.status,
      submittedAt: iso(p.submittedAt ?? p.createdAt)!,
    })),
    activeSubscriptions,
    listingsByCategory: byCategory,
    liveListingsByCity: byCity,
    leadSources: sources
      ?.map((s) => ({ source: s.source, count: s.n }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5) ?? null,
    recentPayments:
      payments?.map((p) => {
        const item = p.order?.items[0];
        return {
          id: p.id,
          seller: (p.order?.sellerId && sellers.get(p.order.sellerId)?.name) || "",
          description: item?.description ?? "",
          amount: Number(p.amount),
          status: p.status,
        };
      }) ?? null,
    newestSellers: newest.map((s) => ({
      id: s.id,
      name: s.companyName || s.name,
      type: s.sellerType,
      city: s.city?.name ?? "",
      joinedAt: iso(s.createdAt)!,
    })),
    recentActivity:
      audit?.[0].map((a) => ({
        id: a.id,
        at: iso(a.createdAt)!,
        actor: (a.actorId && audit[1].get(a.actorId)) || "System",
        action: a.action,
        target: a.entityId ?? "",
      })) ?? null,
    ads: ads
      ? { running: ads[0], impressions: ads[1].impressions ?? 0, clicks: ads[1].clicks ?? 0, top: topCampaign }
      : null,
  });
});

statsRouter.get("/reports", requirePermission("reports"), async (req, res) => {
  const [byCity, byCategory, leadGroups, utmGroups, staffGroups, names, revenue, adBudget] = await Promise.all([
    listingsByCity(false),
    listingsByCategory(false),
    can(req, "leads") ? liveLeads().groupBy("source", "status").aggregate((a) => ({ n: a.count() })) : null,
    can(req, "leads")
      ? liveLeads()
          .where((l) => l.utmSource.isNotNull())
          .groupBy("utmSource", "utmCampaign", "status")
          .aggregate((a) => ({ n: a.count() }))
      : null,
    can(req, "leads")
      ? liveLeads()
          .where((l) => l.assignedAdminId.isNotNull())
          .groupBy("assignedAdminId", "status")
          .aggregate((a) => ({ n: a.count() }))
      : null,
    can(req, "leads") ? staffNames() : null,
    // A payment counts toward the type of what its order bought (orders hold one kind of item).
    can(req, "billing")
      ? Promise.all(
          ITEM_TYPES.map((type) =>
            db.orm.public.Payment.where({ status: "captured" })
              .where((p) => p.order.some((o) => o.items.some((i) => i.type.eq(type))))
              .aggregate((a) => ({ total: a.sum("amount") })),
          ),
        )
      : null,
    can(req, "ads")
      ? db.orm.public.AdCampaign.where((c) => c.status.in(["active", "completed"])).aggregate((a) => ({ total: a.sum("budget") }))
      : null,
  ]);

  const leadsByStatus: Record<string, number> = {};
  const sources = new Map<string, { source: string; total: number; converted: number }>();
  for (const g of leadGroups ?? []) {
    leadsByStatus[g.status] = (leadsByStatus[g.status] ?? 0) + g.n;
    const row = sources.get(g.source) ?? { source: g.source, total: 0, converted: 0 };
    row.total += g.n;
    if (g.status === "converted") row.converted += g.n;
    sources.set(g.source, row);
  }

  const utm = new Map<string, { source: string; campaign: string; leads: number; converted: number }>();
  for (const g of utmGroups ?? []) {
    const key = `${g.utmSource}|${g.utmCampaign ?? ""}`;
    const row = utm.get(key) ?? { source: g.utmSource ?? "", campaign: g.utmCampaign ?? "", leads: 0, converted: 0 };
    row.leads += g.n;
    if (g.status === "converted") row.converted += g.n;
    utm.set(key, row);
  }

  const staff = new Map<string, { id: string; name: string; total: number; open: number; converted: number }>();
  for (const g of staffGroups ?? []) {
    const name = g.assignedAdminId && names?.get(g.assignedAdminId);
    if (!name) continue;
    const row = staff.get(g.assignedAdminId!) ?? { id: g.assignedAdminId!, name, total: 0, open: 0, converted: 0 };
    row.total += g.n;
    if (g.status === "converted") row.converted += g.n;
    if (!(OPEN_LEAD as readonly string[]).includes(g.status)) row.open += g.n;
    staff.set(g.assignedAdminId!, row);
  }

  const revenueByType =
    revenue || adBudget
      ? Object.fromEntries(
          ITEM_TYPES.map((type, i) => [
            type,
            Math.round((num(revenue?.[i]?.total) ?? 0) + (type === "advertisement" ? (num(adBudget?.total) ?? 0) : 0)),
          ]),
        )
      : null;

  res.json({
    revenueByType,
    leadsByStatus: leadGroups ? leadsByStatus : null,
    leadSources: leadGroups ? [...sources.values()].sort((a, b) => b.total - a.total) : null,
    utmCampaigns: utmGroups ? [...utm.values()].sort((a, b) => b.leads - a.leads).slice(0, 50) : null,
    staff: staffGroups ? [...staff.values()].sort((a, b) => b.total - a.total) : null,
    listingsByCity: byCity,
    listingsByCategory: byCategory,
  });
});
