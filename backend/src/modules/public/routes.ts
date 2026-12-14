import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { iso, num } from "../../lib/format.js";
import { notifyBuyer } from "../../lib/notify.js";
import { email, idParam, parse, phone } from "../../lib/validate.js";
import { optionalBuyer } from "../../middleware/auth.js";
import { db } from "../../prisma/db.js";
import { publicContentRouter } from "./content.js";
import { submitEnquiry } from "./enquiries.js";
import { filterSchema } from "./filters.js";
import { bumpCounter, bumpDailyStat, listingById, listingsByIds, searchListings, similarListings } from "./listings.js";

/** Mounted at /api/public: everything the buyer website shows without logging in. */
export const publicRouter = Router();
publicRouter.use(publicContentRouter);

const limiter = (limit: number, windowMs = 15 * 60_000) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: { code: "RATE_LIMITED", message: "Too many requests. Wait a few minutes." } },
  });

const STAGE_LABELS = {
  upcoming: "Upcoming",
  new_launch: "New launch",
  under_construction: "Under construction",
  ready_to_move: "Ready to move",
  completed: "Completed",
} as const;

/** Reference data plus live listing counts, for menus, filters and the home page. */
publicRouter.get("/meta", async (_req, res) => {
  const open = () =>
    db.orm.public.Property.where({ status: "published", availability: "available" }).where((p) => p.deletedAt.isNull());
  const [categories, cities, byCategory, byCity, projects, pages] = await Promise.all([
    db.orm.public.PropertyCategory.where({ isActive: true }).orderBy((c) => c.sortOrder.asc()).all(),
    db.orm.public.City.where({ isActive: true })
      .orderBy((c) => c.sortOrder.asc())
      .include("localities", (l) => l.where({ isActive: true }).orderBy((x) => x.name.asc()))
      .all(),
    open().groupBy("categoryId").aggregate((a) => ({ listings: a.count() })),
    open().groupBy("cityId").aggregate((a) => ({ listings: a.count() })),
    db.orm.public.Project.where({ status: "published" })
      .where((p) => p.deletedAt.isNull())
      .include("seller")
      .include("city")
      .include("locality")
      .include("media", (m) => m.where({ type: "image", isPrivate: false }).orderBy((x) => x.sortOrder.asc()))
      .orderBy([(p) => p.viewCount.desc(), (p) => p.createdAt.desc()])
      .limit(12)
      .all(),
    db.orm.public.CmsPage.where({ status: "published" }).select("slug", "title").orderBy((p) => p.title.asc()).all(),
  ]);

  res.json({
    pages,
    categories: categories.map((c) => ({
      slug: c.slug,
      name: c.name,
      listings: byCategory.find((x) => x.categoryId === c.id)?.listings ?? 0,
    })),
    cities: cities.map((c) => ({
      name: c.name,
      listings: byCity.find((x) => x.cityId === c.id)?.listings ?? 0,
      localities: c.localities.map((l) => l.name),
    })),
    projects: projects.map((p) => ({
      id: p.id,
      name: p.name,
      developer: p.seller.companyName ?? p.seller.name,
      city: p.city.name,
      locality: p.locality?.name ?? "",
      priceFrom: num(p.priceFrom),
      stage: STAGE_LABELS[p.stage],
      possessionDate: p.possessionDate ?? undefined,
      units: (p.specifications as { unitMix?: string } | null)?.unitMix ?? (p.totalUnits ? `${p.totalUnits} units` : undefined),
      image: p.media[0]?.url,
      createdAt: iso(p.createdAt)!,
    })),
  });
});

const searchSchema = filterSchema.extend({
  /** Fetch these listings instead of searching, e.g. a shortlist or the compare tray. */
  ids: z
    .string()
    .transform((v) => v.split(",").filter(Boolean))
    .pipe(z.array(z.uuid()).max(60))
    .optional(),
  exclude: z.uuid().optional(),
  page: z.coerce.number().int().min(1).max(500).default(1),
  pageSize: z.coerce.number().int().min(1).max(60).default(24),
});

publicRouter.get("/properties", async (req, res) => {
  const { ids, exclude, page, pageSize, ...filters } = parse(searchSchema, req.query);
  if (ids) {
    const items = await listingsByIds(ids);
    res.json({ items, total: items.length, page: 1, pageSize: items.length });
    return;
  }
  res.json(await searchListings(filters, { page, pageSize, exclude }));
});

publicRouter.get("/properties/:id", async (req, res) => {
  res.json(await listingById(idParam(req.params["id"], "Property")));
});

publicRouter.get("/properties/:id/similar", async (req, res) => {
  const { limit } = parse(z.object({ limit: z.coerce.number().int().min(1).max(12).default(4) }), req.query);
  res.json(await similarListings(idParam(req.params["id"], "Property"), limit));
});

/** Counts a page view. The website calls it once per visit to a property page. */
publicRouter.post("/properties/:id/view", limiter(120, 60_000), optionalBuyer, async (req, res) => {
  const id = idParam(req.params["id"], "Property");
  const listing = await db.orm.public.Property.where({ id, status: "published" }).select("id").first();
  if (listing) {
    await bumpCounter(id, "views");
    await bumpDailyStat(id, "views");
    await db.orm.public.ListingEvent.create({
      propertyId: id,
      buyerId: req.buyer?.buyerId ?? null,
      type: "view",
      referrer: req.get("referer")?.slice(0, 500) ?? null,
      userAgent: req.get("user-agent")?.slice(0, 300) ?? null,
    });
  }
  res.status(204).end();
});

const enquirySchema = z.object({
  propertyId: z.uuid(),
  name: z.string().trim().min(2, "Enter your name.").max(100),
  phone,
  email,
  message: z.string().trim().min(10, "Tell the seller a little more (10+ characters).").max(2000),
  purpose: z.enum(["self_use", "investment"]).default("self_use"),
});

/** Guests may enquire too; a logged-in buyer's enquiry also appears in their dashboard. */
publicRouter.post("/enquiries", limiter(20), optionalBuyer, async (req, res) => {
  const body = parse(enquirySchema, req.body);
  const buyerId = req.buyer?.buyerId;
  const { property, lead, enquiry } = await submitEnquiry({
    ...body,
    buyerId,
    type: "general",
    request: { ip: req.ip, userAgent: req.get("user-agent"), pageUrl: req.get("referer") },
  });
  if (buyerId) {
    await notifyBuyer(buyerId, {
      kind: "enquiry",
      title: "Enquiry sent",
      body: `Your enquiry ${lead.leadCode} on “${property.title}” was sent to the seller.`,
      href: "/dashboard/enquiries",
    });
  }
  res.status(201).json({
    id: enquiry.id,
    code: lead.leadCode,
    propertyId: property.id,
    message: body.message,
    purpose: body.purpose,
    createdAt: iso(enquiry.createdAt)!,
    status: "sent" as const,
  });
});
