import { and, or } from "@prisma/orm-postgres/orm-client";
import { notFound } from "../../lib/errors.js";
import { iso, money, num } from "../../lib/format.js";
import { db } from "../../prisma/db.js";
import type { ListingSpecs } from "../listings/dto.js";
import type { ListingFilters } from "./filters.js";

/** A seller needs this many leads before their response rate is shown to buyers. */
const MIN_LEADS_FOR_RESPONSE_RATE = 5

/** Listings a buyer can find: approved, open and inside their validity period. */
const live = () =>
  db.orm.public.Property.where({ status: "published", availability: "available" })
    .where((p) => p.deletedAt.isNull())
    .where((p) => or(p.expiresAt.isNull(), p.expiresAt.gt(new Date())));

/**
 * Everything a card or detail page shows. Not limited to live listings: a buyer
 * still sees a property they shortlisted or enquired on after it closes.
 */
const detailed = () =>
  db.orm.public.Property.where((p) => p.deletedAt.isNull())
    .where((p) => p.approvedAt.isNotNull())
    .include("category")
    .include("city")
    .include("locality")
    .include("project")
    .include("media", (m) => m.where({ isPrivate: false }).orderBy((x) => x.sortOrder.asc()))
    .include("amenities", (a) => a.include("amenity"))
    .include("seller", (s) =>
      s
        .include("properties", (p) =>
          p
            .where({ status: "published", availability: "available" })
            .where((x) => x.deletedAt.isNull())
            .count(),
        )
        .include("leads", (l) =>
          l.combine({ total: l.count(), answered: l.where((x) => x.status.neq("new")).count() }),
        ),
    );

type Row = NonNullable<Awaited<ReturnType<ReturnType<typeof detailed>["first"]>>>;

const round1 = (n: number) => Math.round(n * 10) / 10;

export function toPublicListing(p: Row) {
  const specs = (p.specifications ?? {}) as ListingSpecs;
  const isLand = p.category.slug === "land";
  const price = num(p.price) ?? 0;
  const monthlyRent = specs.preLeased?.monthlyRent ?? 0;
  // Every listing has a seller (the relation is required); the nested include only widens the type.
  const seller = p.seller!;
  const isLive = p.status === "published" && p.availability === "available" && (!p.expiresAt || p.expiresAt > new Date());

  return {
    id: p.id,
    code: p.listingCode,
    title: p.title,
    category: p.category.slug,
    transaction: p.transactionType,
    price,
    negotiable: p.isPriceNegotiable,
    areaSqft: num(isLand ? p.plotArea : p.superBuiltUpArea) ?? 0,
    carpetSqft: num(p.carpetArea) ?? 0,
    city: p.city.name,
    locality: p.locality?.name ?? "",
    address: p.addressLine ?? "",
    landmark: p.landmark ?? undefined,
    projectName: p.project?.name,
    images: p.media.filter((m) => m.type === "image").map((m) => m.url),
    videoUrl: p.media.find((m) => m.type === "video")?.url,
    furnishing: p.furnishing ?? "bare_shell",
    possession: p.possessionStatus ?? "ready_to_move",
    possessionDate: p.possessionDate ?? undefined,
    floor: specs.floor ?? "",
    totalFloors: p.totalFloors ?? 0,
    parking: p.parkingSpaces ?? 0,
    ageYears: p.propertyAgeYears ?? 0,
    maintenancePerSqft: num(p.maintenanceCharges),
    securityDepositMonths: specs.securityDepositMonths,
    lockInMonths: p.lockInPeriodMonths ?? undefined,
    preLeased: p.isPreLeased
      ? {
          tenant: p.currentTenant ?? "",
          monthlyRent,
          // The seller's stated yield wins; otherwise it follows from rent and price.
          roi: num(p.expectedRentalYield) ?? (price > 0 ? round1(((monthlyRent * 12) / price) * 100) : 0),
          leaseYears: specs.preLeased?.leaseYears ?? 0,
          lockInYears: specs.preLeased?.lockInYears ?? 0,
        }
      : undefined,
    amenities: p.amenities.map((a) => a.amenity.name),
    highlights: specs.highlights ?? [],
    description: p.description ?? "",
    poster: {
      id: seller.id,
      name: seller.name,
      type: seller.sellerType,
      company: seller.companyName ?? undefined,
      verified: seller.verificationStatus === "verified",
      memberSince: iso(seller.createdAt)!,
      activeListings: seller.properties,
      // Share of this seller's leads that moved past "new". Unknown (null) until
      // there are enough leads for the figure to mean something.
      responseRate:
        seller.leads.total >= MIN_LEADS_FOR_RESPONSE_RATE
          ? Math.round((seller.leads.answered / seller.leads.total) * 100)
          : null,
    },
    postedOn: iso(p.publishedAt ?? p.createdAt)!,
    verified: p.verificationStatus === "verified",
    featured: p.isFeatured && (!p.featuredUntil || p.featuredUntil > new Date()),
    views: p.viewCount,
    /** False once sold, leased, deactivated or expired. */
    available: isLive,
  };
}

export type PublicListing = ReturnType<typeof toPublicListing>;

/** Loads listings by id, in the order asked for; unknown ids are skipped. */
export async function listingsByIds(ids: string[]): Promise<PublicListing[]> {
  if (!ids.length) return [];
  const rows = await detailed()
    .where((p) => p.id.in(ids))
    .all();
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids.flatMap((id) => {
    const row = byId.get(id);
    return row ? [toPublicListing(row)] : [];
  });
}

export async function listingById(id: string) {
  const [listing] = await listingsByIds([id]);
  if (!listing) throw notFound("Property");
  return listing;
}

const likeText = (word: string) => `%${word.replace(/[\\%_]/g, "\\$&")}%`;

/** Applies a buyer's filters. Resolves to null when nothing can match (unknown city or category). */
async function filtered(f: ListingFilters, publishedAfter?: Date) {
  let query = live();

  if (f.city) {
    const city = await db.orm.public.City.where({ name: f.city }).first();
    if (!city) return null;
    query = query.where({ cityId: city.id });
  }
  if (f.categories?.length) {
    const categories = await db.orm.public.PropertyCategory.where((c) => c.slug.in(f.categories!)).all();
    if (!categories.length) return null;
    const ids = categories.map((c) => c.id);
    query = query.where((p) => p.categoryId.in(ids));
  }
  if (f.transaction) query = query.where({ transactionType: f.transaction });
  if (f.minPrice != null) query = query.where((p) => p.price.gte(money(f.minPrice!)));
  if (f.maxPrice != null) query = query.where((p) => p.price.lte(money(f.maxPrice!)));
  // Land is measured by plot area, everything else by super built-up area; a listing has one of the two.
  if (f.minArea != null) {
    const min = money(f.minArea);
    query = query.where((p) => or(p.superBuiltUpArea.gte(min), p.plotArea.gte(min)));
  }
  if (f.maxArea != null) {
    const max = money(f.maxArea);
    query = query.where((p) => or(p.superBuiltUpArea.lte(max), p.plotArea.lte(max)));
  }
  if (f.furnishing?.length) query = query.where((p) => p.furnishing.in(f.furnishing!));
  if (f.possession) query = query.where({ possessionStatus: f.possession });
  if (f.postedBy?.length) query = query.where((p) => p.seller.some((s) => s.sellerType.in(f.postedBy!)));
  if (f.verified) query = query.where({ verificationStatus: "verified" });
  if (f.preLeased) query = query.where({ isPreLeased: true });
  if (f.featured) {
    query = query.where({ isFeatured: true }).where((p) => or(p.featuredUntil.isNull(), p.featuredUntil.gt(new Date())));
  }
  if (publishedAfter) query = query.where((p) => p.publishedAt.gt(publishedAfter));

  // Every word must appear somewhere a buyer would expect to search.
  for (const word of (f.q ?? "").split(/\s+/).filter(Boolean).slice(0, 6)) {
    const like = likeText(word);
    query = query.where((p) =>
      or(
        p.title.ilike(like),
        p.addressLine.ilike(like),
        p.landmark.ilike(like),
        p.listingCode.ilike(like),
        p.locality.some((l) => l.name.ilike(like)),
        p.city.some((c) => c.name.ilike(like)),
        p.project.some((x) => x.name.ilike(like)),
        p.seller.some((s) => or(s.companyName.ilike(like), s.name.ilike(like))),
      ),
    );
  }
  return query;
}

export async function countListings(f: ListingFilters, publishedAfter?: Date) {
  const query = await filtered(f, publishedAfter);
  if (!query) return 0;
  return (await query.aggregate((a) => ({ total: a.count() }))).total;
}

export async function searchListings(
  f: ListingFilters,
  page: { page: number; pageSize: number; exclude?: string | undefined },
) {
  let query = await filtered(f);
  if (!query) return { items: [], total: 0, page: page.page, pageSize: page.pageSize };
  if (page.exclude) {
    const exclude = page.exclude;
    query = query.where((p) => p.id.neq(exclude));
  }

  const { total } = await query.aggregate((a) => ({ total: a.count() }));
  const last = { nulls: "last" } as const;
  const ordered =
    f.sort === "newest"
      ? query.orderBy([(p) => p.publishedAt.desc(last), (p) => p.id.asc()])
      : f.sort === "price-asc"
        ? query.orderBy([(p) => p.price.asc(last), (p) => p.id.asc()])
        : f.sort === "price-desc"
          ? query.orderBy([(p) => p.price.desc(last), (p) => p.id.asc()])
          : f.sort === "area-desc"
            ? query.orderBy([(p) => p.superBuiltUpArea.desc(last), (p) => p.plotArea.desc(last), (p) => p.id.asc()])
            : query.orderBy([
              // Running promotions first; a boolean column cannot be ordered on directly.
              (p, { fns }) =>
                fns.raw`(CASE WHEN ${p.isFeatured} AND (${p.featuredUntil} IS NULL OR ${p.featuredUntil} > now()) THEN 1 ELSE 0 END)`
                  .returns("pg/int4@1")
                  .desc(),
              (p) => p.viewCount.desc(),
              (p) => p.publishedAt.desc(last),
              (p) => p.id.asc(),
            ]);

  const ids = await ordered
    .select("id")
    .limit(page.pageSize)
    .offset((page.page - 1) * page.pageSize)
    .all();
  return { items: await listingsByIds(ids.map((r) => r.id)), total, page: page.page, pageSize: page.pageSize };
}

/** Other live listings like this one: same type first, then same city, then same deal. */
export async function similarListings(id: string, limit: number) {
  const source = await db.orm.public.Property.where({ id }).first();
  if (!source) throw notFound("Property");
  const candidates = await live()
    .where((p) => and(p.id.neq(id), or(p.categoryId.eq(source.categoryId), p.cityId.eq(source.cityId))))
    .select("id", "categoryId", "cityId", "transactionType", "viewCount")
    .orderBy((p) => p.viewCount.desc())
    .limit(60)
    .all();
  const score = (c: (typeof candidates)[number]) =>
    (c.categoryId === source.categoryId ? 3 : 0) +
    (c.cityId === source.cityId ? 2 : 0) +
    (c.transactionType === source.transactionType ? 1 : 0);
  const best = candidates.sort((a, b) => score(b) - score(a) || b.viewCount - a.viewCount).slice(0, limit);
  return listingsByIds(best.map((c) => c.id));
}

// Seller analytics days are India Standard Time.
const istDay = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

type StatField = "views" | "enquiries" | "shortlists";

/** Adds one to today's roll-up row for a listing, creating the row on first use. */
export async function bumpDailyStat(propertyId: string, field: StatField) {
  const date = istDay();
  const today = () => db.orm.public.ListingDailyStat.where({ propertyId, date });
  const bump = () =>
    field === "views"
      ? today().updateAll((s, { fns }) => ({ views: fns.raw`${s.views} + 1`.returns("pg/int4@1") }))
      : field === "enquiries"
        ? today().updateAll((s, { fns }) => ({ enquiries: fns.raw`${s.enquiries} + 1`.returns("pg/int4@1") }))
        : today().updateAll((s, { fns }) => ({ shortlists: fns.raw`${s.shortlists} + 1`.returns("pg/int4@1") }));
  if ((await bump()).length) return;
  try {
    await db.orm.public.ListingDailyStat.create({ propertyId, date, [field]: 1 });
  } catch {
    // Another request created today's row first.
    await bump();
  }
}

/** Moves a listing's running total; `by` is -1 when a shortlist is removed. */
export async function bumpCounter(propertyId: string, field: StatField, by: 1 | -1 = 1) {
  const listing = () => db.orm.public.Property.where({ id: propertyId });
  if (field === "views") {
    await listing().updateAll((p, { fns }) => ({ viewCount: fns.raw`${p.viewCount} + 1`.returns("pg/int4@1") }));
  } else if (field === "enquiries") {
    await listing().updateAll((p, { fns }) => ({ enquiryCount: fns.raw`${p.enquiryCount} + 1`.returns("pg/int4@1") }));
  } else {
    await listing().updateAll((p, { fns }) => ({
      shortlistCount: fns.raw`GREATEST(${p.shortlistCount} + ${by}, 0)`.returns("pg/int4@1"),
    }));
  }
}
