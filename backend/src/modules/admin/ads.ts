import { Router } from "express";
import { z } from "zod";
import { or } from "@prisma/orm-postgres/orm-client";
import { cut, decodeCursor, likeText, pageQuery, searchWords } from "../../lib/cursor.js";
import { badRequest, conflict, notFound } from "../../lib/errors.js";
import { iso, money, num, slugify } from "../../lib/format.js";
import { idParam, parse } from "../../lib/validate.js";
import { requirePermission } from "../../middleware/auth.js";
import { db } from "../../prisma/db.js";
import { audit, isUuid, sellerBriefs } from "./shared.js";

/** Ad slots and campaigns. Every route, reads included, needs "ads". */
export const adsRouter = Router();

const PLACEMENTS = [
  "home_hero",
  "home_banner",
  "search_top",
  "search_sidebar",
  "search_inline",
  "property_detail",
  "project_detail",
  "blog",
  "footer",
] as const;
const CAMPAIGN_STATUSES = ["draft", "scheduled", "active", "paused", "completed", "cancelled"] as const;
const datetime = z.iso.datetime({ offset: true, error: "Enter a valid date." });

/* ---------------- Slots ---------------- */

type SlotRow = NonNullable<Awaited<ReturnType<typeof slotRow>>>;
const slotRow = (id: string) => db.orm.public.AdSlot.where({ id }).first();

function toSlot(s: SlotRow) {
  return {
    id: s.id,
    placement: s.placement,
    name: s.name,
    size: s.width && s.height ? `${s.width} × ${s.height}` : "",
    pricePerDay: num(s.pricePerDay) ?? 0,
    maxActive: s.maxActiveAds,
    active: s.isActive,
  };
}

adsRouter.get("/ad-slots", requirePermission("ads"), async (_req, res) => {
  const rows = await db.orm.public.AdSlot.orderBy((s) => s.createdAt.asc()).all();
  res.json(rows.map(toSlot));
});

const slotInput = z.object({
  name: z.string().trim().min(2, "Name the slot.").max(80),
  placement: z.enum(PLACEMENTS),
  size: z.string().trim().max(40).default(""),
  pricePerDay: z.number().min(0).max(10_000_000).default(0),
  maxActive: z.number().int().min(1).max(50).default(1),
  active: z.boolean().default(true),
});

/** "300 × 250", "300x250" or blank. */
function slotColumns(body: z.output<typeof slotInput>) {
  let width: number | null = null;
  let height: number | null = null;
  if (body.size) {
    const match = /^(\d{1,5})\s*[x×*]\s*(\d{1,5})$/i.exec(body.size);
    if (!match) {
      const message = "Enter the size as width × height, e.g. 300 × 250.";
      throw badRequest(message, { size: message });
    }
    width = Number(match[1]);
    height = Number(match[2]);
  }
  return {
    name: body.name,
    placement: body.placement,
    width,
    height,
    pricePerDay: money(body.pricePerDay),
    maxActiveAds: body.maxActive,
    isActive: body.active,
  };
}

adsRouter.post("/ad-slots", requirePermission("ads"), async (req, res) => {
  const body = parse(slotInput, req.body);
  const columns = slotColumns(body);
  const code = slugify(body.name);
  if (await db.orm.public.AdSlot.where({ code }).first()) {
    throw conflict("A slot with this name exists.", { name: "A slot with this name exists." });
  }
  const slot = await db.orm.public.AdSlot.create({ ...columns, code });
  await audit(req, "ads", "Created ad slot", slot.name);
  res.status(201).json(toSlot(slot));
});

/** The code is the slot's stable key, so it is set once at creation. */
adsRouter.put("/ad-slots/:id", requirePermission("ads"), async (req, res) => {
  const id = idParam(req.params.id, "Ad slot");
  const body = parse(slotInput, req.body);
  const slot = await db.orm.public.AdSlot.where({ id }).update(slotColumns(body));
  if (!slot) throw notFound("Ad slot");
  await audit(req, "ads", "Updated ad slot", slot.name);
  res.json(toSlot(slot));
});

/* ---------------- Campaigns ---------------- */

const campaignQuery = () =>
  db.orm.public.AdCampaign.include("advertisements", (a) =>
    a.orderBy([(x) => x.sortOrder.asc(), (x) => x.createdAt.asc()]).include("slot"),
  );
type CampaignRow = NonNullable<Awaited<ReturnType<ReturnType<typeof campaignQuery>["first"]>>>;

function utmOf(url: string | null | undefined) {
  if (!url) return "";
  try {
    return new URL(url).searchParams.get("utm_campaign") ?? "";
  } catch {
    return "";
  }
}

/** Lead counts by UTM campaign tag, for leads that came from an ad. */
async function adLeads(utms: string[]) {
  if (!utms.length) return new Map<string, number>();
  const rows = await db.orm.public.Lead.where({ source: "advertisement" })
    .where((l) => l.deletedAt.isNull())
    .where((l) => l.utmCampaign.in(utms))
    .groupBy("utmCampaign")
    .aggregate((a) => ({ leads: a.count() }));
  return new Map(rows.map((l) => [l.utmCampaign ?? "", l.leads]));
}

/** City names, sellers and lead counts for a set of campaigns, looked up in bulk. */
async function campaignContext(rows: CampaignRow[]) {
  const cityIds = [...new Set(rows.map((c) => c.cityId).filter((x): x is string => !!x))];
  const utms = [...new Set(rows.map((c) => utmOf(c.advertisements[0]?.targetUrl)).filter(Boolean))];
  const [cities, leadsFor, sellers] = await Promise.all([
    cityIds.length
      ? db.orm.public.City.where((c) => c.id.in(cityIds)).select("id", "name").all()
      : Promise.resolve([]),
    adLeads(utms),
    sellerBriefs(rows.map((c) => c.sellerId)),
  ]);
  return { cityName: new Map(cities.map((c) => [c.id, c.name])), leadsFor, sellers };
}

/** The panel models one creative per campaign: the first advertisement. */
function toCampaign(c: CampaignRow, ctx: Awaited<ReturnType<typeof campaignContext>>) {
  const ad = c.advertisements[0];
  const utmCampaign = utmOf(ad?.targetUrl);
  const city = c.cityId ? ctx.cityName.get(c.cityId) : undefined;
  const seller = c.sellerId ? ctx.sellers.get(c.sellerId) : undefined;
  return {
    id: c.id,
    name: c.name,
    advertiser: seller?.name ?? c.advertiserName ?? "",
    sellerId: c.sellerId ?? undefined,
    seller,
    placement: ad?.slot.placement ?? "home_banner",
    cities: city ? [city] : [],
    categoryIds: c.categoryId ? [c.categoryId] : [],
    status: c.status,
    startAt: iso(c.startsAt)!,
    endAt: iso(c.endsAt)!,
    budget: num(c.budget) ?? 0,
    impressions: c.advertisements.reduce((sum, a) => sum + a.impressions, 0),
    clicks: c.advertisements.reduce((sum, a) => sum + a.clicks, 0),
    leads: utmCampaign ? (ctx.leadsFor.get(utmCampaign) ?? 0) : 0,
    image: ad?.imageUrl ?? "",
    targetUrl: ad?.targetUrl ?? "",
    utmCampaign,
  };
}

async function campaignById(id: string) {
  const row = await campaignQuery().where({ id }).first();
  if (!row) throw notFound("Campaign");
  return toCampaign(row, await campaignContext([row]));
}

const campaignList = pageQuery(12).extend({
  q: z.string().trim().max(100).optional(),
  status: z.enum(CAMPAIGN_STATUSES).optional(),
  placement: z.enum(PLACEMENTS).optional(),
});
const CAMPAIGN_CURSOR = { createdAt: "date", id: "string" } as const;

/** One page of campaigns, newest first. `total` comes with the first page. */
adsRouter.get("/campaigns", requirePermission("ads"), async (req, res) => {
  const { cursor, limit, q, status, placement } = parse(campaignList, req.query);
  let query = campaignQuery();
  if (status) query = query.where({ status });
  if (placement) query = query.where((c) => c.advertisements.some((a) => a.slot.some((sl) => sl.placement.eq(placement))));
  for (const word of searchWords(q)) {
    const like = likeText(word);
    query = query.where((c) =>
      or(
        c.name.ilike(like),
        c.advertiserName.ilike(like),
        c.seller.some((x) => or(x.name.ilike(like), x.companyName.ilike(like))),
        ...(isUuid(word) ? [c.id.eq(word)] : []),
      ),
    );
  }
  const total = cursor ? undefined : (await query.aggregate((a) => ({ n: a.count() }))).n;
  const after = decodeCursor(cursor, CAMPAIGN_CURSOR);
  const ordered = query.orderBy([(c) => c.createdAt.desc(), (c) => c.id.desc()]);
  const page = cut(await (after ? ordered.cursor(after) : ordered).limit(limit + 1).all(), limit, (c) => ({ createdAt: c.createdAt, id: c.id }));
  const ctx = await campaignContext(page.rows);
  res.json({ items: page.rows.map((c) => toCampaign(c, ctx)), nextCursor: page.nextCursor, total });
});

/**
 * Totals for the ads page: campaign counts by status, booked revenue (every
 * campaign past draft and not cancelled), impressions and clicks over all ads,
 * leads from ads, running campaigns per placement (slot occupancy), and the
 * campaigns with the most clicks for the performance chart.
 */
adsRouter.get("/campaigns/summary", requirePermission("ads"), async (_req, res) => {
  const [statuses, booked, traffic, leads, running, top] = await Promise.all([
    db.orm.public.AdCampaign.groupBy("status").aggregate((a) => ({ n: a.count() })),
    db.orm.public.AdCampaign.where((c) => c.status.notIn(["draft", "cancelled"])).aggregate((a) => ({ budget: a.sum("budget") })),
    db.orm.public.Advertisement.aggregate((a) => ({ impressions: a.sum("impressions"), clicks: a.sum("clicks") })),
    db.orm.public.Lead.where({ source: "advertisement" })
      .where((l) => l.deletedAt.isNull())
      .where((l) => l.utmCampaign.isNotNull())
      .aggregate((a) => ({ n: a.count() })),
    // Running campaigns are bounded by slot capacity.
    campaignQuery().where({ status: "active" }).all(),
    db.orm.public.Advertisement.where((a) => a.impressions.gt(0))
      .include("campaign")
      .orderBy([(a) => a.clicks.desc(), (a) => a.id.desc()])
      .limit(36)
      .all(),
  ]);
  const byStatus = Object.fromEntries(CAMPAIGN_STATUSES.map((st) => [st, 0])) as Record<(typeof CAMPAIGN_STATUSES)[number], number>;
  for (const r of statuses) byStatus[r.status] += r.n;
  const activeByPlacement: Partial<Record<(typeof PLACEMENTS)[number], number>> = {};
  for (const c of running) {
    const placement = c.advertisements[0]?.slot.placement;
    if (placement) activeByPlacement[placement] = (activeByPlacement[placement] ?? 0) + 1;
  }
  // One bar per campaign: its best-performing creative.
  const seen = new Set<string>();
  const best = top.filter((a) => !seen.has(a.campaignId) && seen.add(a.campaignId)).slice(0, 12);
  const leadsFor = await adLeads([...new Set(best.map((a) => utmOf(a.targetUrl)).filter(Boolean))]);
  res.json({
    total: statuses.reduce((a, r) => a + r.n, 0),
    byStatus,
    revenue: Number(booked.budget ?? 0),
    impressions: traffic.impressions ?? 0,
    clicks: traffic.clicks ?? 0,
    leads: leads.n,
    activeByPlacement,
    top: best.map((a) => ({
      id: a.campaignId,
      name: a.campaign?.name ?? a.title,
      clicks: a.clicks,
      leads: leadsFor.get(utmOf(a.targetUrl)) ?? 0,
    })),
  });
});

adsRouter.get("/campaigns/:id", requirePermission("ads"), async (req, res) => {
  res.json(await campaignById(idParam(req.params.id, "Campaign")));
});

const campaignInput = z
  .object({
    name: z.string().trim().min(2, "Name the campaign.").max(120),
    advertiser: z.string().trim().max(120).default(""),
    sellerId: z.uuid().nullish(),
    placement: z.enum(PLACEMENTS),
    cities: z.array(z.string().trim().min(1).max(80)).max(50).default([]),
    categoryIds: z.array(z.uuid()).max(50).default([]),
    status: z.enum(CAMPAIGN_STATUSES).default("draft"),
    startAt: datetime,
    endAt: datetime,
    budget: z.number().min(0).max(1_000_000_000).default(0),
    image: z.string().trim().max(1000).default(""),
    targetUrl: z.union([z.literal(""), z.url({ protocol: /^https?$/, error: "Enter a full link starting with https://" }).max(1000)]).default(""),
    utmCampaign: z
      .string()
      .trim()
      .max(100)
      .regex(/^[\w.-]*$/, "Use letters, digits, dashes or underscores.")
      .default(""),
  })
  .refine((c) => new Date(c.endAt) > new Date(c.startAt), { path: ["endAt"], message: "End must be after start." });

/**
 * Turns the panel's campaign into rows. Only one city and one category can be
 * stored per campaign, so the first of each list is kept.
 */
async function campaignColumns(body: z.output<typeof campaignInput>) {
  const [seller, city, category] = await Promise.all([
    body.sellerId ? db.orm.public.Seller.where({ id: body.sellerId }).select("id").first() : null,
    body.cities[0] ? db.orm.public.City.where({ name: body.cities[0] }).select("id").first() : null,
    body.categoryIds[0] ? db.orm.public.PropertyCategory.where({ id: body.categoryIds[0] }).select("id").first() : null,
  ]);
  if (body.sellerId && !seller) throw badRequest("Choose an advertiser from the list.", { advertiser: "Choose an advertiser from the list." });
  if (body.cities[0] && !city) throw badRequest("Choose cities from the list.", { cities: "Choose cities from the list." });
  if (body.categoryIds[0] && !category) {
    throw badRequest("Choose categories from the list.", { categoryIds: "Choose categories from the list." });
  }

  let targetUrl = body.targetUrl || null;
  if (targetUrl && body.utmCampaign) {
    const url = new URL(targetUrl);
    url.searchParams.set("utm_campaign", body.utmCampaign);
    targetUrl = url.toString();
  }
  return {
    campaign: {
      name: body.name,
      sellerId: seller?.id ?? null,
      advertiserName: body.advertiser || null,
      status: body.status,
      startsAt: new Date(body.startAt),
      endsAt: new Date(body.endAt),
      budget: money(body.budget),
      cityId: city?.id ?? null,
      categoryId: category?.id ?? null,
    },
    ad: { title: body.name, imageUrl: body.image, targetUrl },
  };
}

async function slotFor(placement: (typeof PLACEMENTS)[number]) {
  const slot = await db.orm.public.AdSlot.where({ placement, isActive: true })
    .orderBy((s) => s.createdAt.asc())
    .first();
  if (!slot) {
    const message = "No active ad slot uses this placement.";
    throw badRequest(message, { placement: message });
  }
  return slot.id;
}

adsRouter.post("/campaigns", requirePermission("ads"), async (req, res) => {
  const body = parse(campaignInput, req.body);
  const [{ campaign, ad }, slotId] = await Promise.all([campaignColumns(body), slotFor(body.placement)]);
  const id = await db.transaction(async (tx) => {
    const created = await tx.orm.public.AdCampaign.create(campaign);
    await tx.orm.public.Advertisement.create({ ...ad, campaignId: created.id, slotId });
    return created.id;
  });
  await audit(req, "ads", "Created campaign", body.name);
  res.status(201).json(await campaignById(id));
});

adsRouter.put("/campaigns/:id", requirePermission("ads"), async (req, res) => {
  const id = idParam(req.params.id, "Campaign");
  const body = parse(campaignInput, req.body);
  const existing = await campaignQuery().where({ id }).first();
  if (!existing) throw notFound("Campaign");
  const current = existing.advertisements[0];
  const [{ campaign, ad }, slotId] = await Promise.all([
    campaignColumns(body),
    // Keep the creative's slot while the placement is unchanged, even if that slot was since switched off.
    current?.slot.placement === body.placement ? current.slotId : slotFor(body.placement),
  ]);
  await db.transaction(async (tx) => {
    await tx.orm.public.AdCampaign.where({ id }).update(campaign);
    if (current) await tx.orm.public.Advertisement.where({ id: current.id }).update({ ...ad, slotId });
    else await tx.orm.public.Advertisement.create({ ...ad, campaignId: id, slotId });
  });
  await audit(req, "ads", "Updated campaign", body.name);
  res.json(await campaignById(id));
});

adsRouter.patch("/campaigns/:id", requirePermission("ads"), async (req, res) => {
  const id = idParam(req.params.id, "Campaign");
  const { status } = parse(z.object({ status: z.enum(CAMPAIGN_STATUSES) }), req.body);
  const campaign = await db.orm.public.AdCampaign.where({ id }).update({ status });
  if (!campaign) throw notFound("Campaign");
  await audit(req, "ads", `Set campaign ${status}`, campaign.name);
  res.json(await campaignById(id));
});
