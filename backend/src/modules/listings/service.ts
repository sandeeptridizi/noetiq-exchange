import { and, or } from "@prisma/orm-postgres/orm-client";
import { cut, decodeCursor, likeText, searchWords, seek, type CursorShape, type CursorValue } from "../../lib/cursor.js";
import { badRequest, conflict, forbidden, notFound } from "../../lib/errors.js";
import { addDays, money, shortCode, slugify } from "../../lib/format.js";
import { notifySeller, notifyStaff } from "../../lib/notify.js";
import { db } from "../../prisma/db.js";
import { entitlements } from "../billing/entitlements.js";
import { amenityIds, categoryBySlug, cityByName, localityIdFor } from "../meta/service.js";
import { isAllowedMediaUrl } from "../uploads/storage.js";
import { type ListingRow, type ListingSpecs, sellerListings, toListing } from "./dto.js";
import { type ListingInput, submissionErrors } from "./schema.js";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Action = "created" | "updated" | "submitted" | "deactivated" | "renewed" | "marked_sold" | "reactivated";

/** Published listings past their validity read as expired. */
export async function expireListings(sellerId: string) {
  await db.orm.public.Property.where({ sellerId, status: "published" })
    .where((p) => p.expiresAt.lt(new Date()))
    .updateAll({ status: "expired" });
}

export const LISTING_STATUSES = ["draft", "pending_approval", "published", "rejected", "deactivated", "expired"] as const;

export interface ListingQuery {
  cursor?: string | undefined;
  limit: number;
  status?: (typeof LISTING_STATUSES)[number] | undefined;
  category?: string | undefined;
  transaction?: "sale" | "lease" | "rent" | undefined;
  projectId?: string | undefined;
  q?: string | undefined;
  /** Only listings someone has viewed (the performance report). */
  tracked?: boolean | undefined;
  /** Listings the seller should act on: rejected, expired, drafts and live ones expiring within a week. */
  attention?: boolean | undefined;
  sort: "updated" | "views" | "enquiries" | "price";
}

const LISTING_CURSORS = {
  updated: { updatedAt: "date", id: "string" },
  views: { viewCount: "number", id: "string" },
  enquiries: { enquiryCount: "number", id: "string" },
  price: { price: "string?", id: "string" },
} as const satisfies Record<ListingQuery["sort"], CursorShape>;

/** A live listing this close to its expiry needs renewing. */
export const expiringBy = () => addDays(7);

/** One page of the seller's listings, filtered and ordered on the server. */
export async function listListings(sellerId: string, f: ListingQuery) {
  // Expiry is applied lazily; the first page brings the statuses up to date.
  if (!f.cursor) await expireListings(sellerId);
  let query = sellerListings(sellerId);
  if (f.status) query = query.where({ status: f.status });
  if (f.transaction) query = query.where({ transactionType: f.transaction });
  if (f.projectId) query = query.where({ projectId: f.projectId });
  if (f.category) {
    const slug = f.category;
    query = query.where((p) => p.category.some((c) => c.slug.eq(slug)));
  }
  if (f.tracked) query = query.where((p) => p.viewCount.gt(0));
  if (f.attention) {
    const soon = expiringBy();
    query = query.where((p) =>
      or(p.status.in(["rejected", "expired", "draft"]), and(p.status.eq("published"), p.expiresAt.lte(soon))),
    );
  }
  for (const word of searchWords(f.q)) {
    const like = likeText(word);
    query = query.where((p) =>
      or(
        p.title.ilike(like),
        p.listingCode.ilike(like),
        p.locality.some((l) => l.name.ilike(like)),
        p.city.some((c) => c.name.ilike(like)),
      ),
    );
  }

  const take = f.limit + 1;
  let rows: ListingRow[];
  if (f.sort === "views") {
    const after = decodeCursor(f.cursor, LISTING_CURSORS.views);
    const ordered = query.orderBy([(p) => p.viewCount.desc(), (p) => p.id.desc()]);
    rows = await (after ? ordered.cursor(after) : ordered).limit(take).all();
  } else if (f.sort === "enquiries") {
    const after = decodeCursor(f.cursor, LISTING_CURSORS.enquiries);
    const ordered = query.orderBy([(p) => p.enquiryCount.desc(), (p) => p.id.desc()]);
    rows = await (after ? ordered.cursor(after) : ordered).limit(take).all();
  } else if (f.sort === "price") {
    // Price can be blank on a draft; blanks sort last, so the ORM's cursor() does not apply.
    const after = decodeCursor(f.cursor, LISTING_CURSORS.price);
    rows = await (after ? query.where((p) => seek([[p.price, "desc", after.price, true], [p.id, "desc", after.id]])) : query)
      .orderBy([(p) => p.price.desc({ nulls: "last" }), (p) => p.id.desc()])
      .limit(take)
      .all();
  } else {
    const after = decodeCursor(f.cursor, LISTING_CURSORS.updated);
    const ordered = query.orderBy([(p) => p.updatedAt.desc(), (p) => p.id.desc()]);
    rows = await (after ? ordered.cursor(after) : ordered).limit(take).all();
  }

  const { rows: page, nextCursor } = cut(rows, f.limit, (p): Record<string, CursorValue> =>
    f.sort === "views"
      ? { viewCount: p.viewCount, id: p.id }
      : f.sort === "enquiries"
        ? { enquiryCount: p.enquiryCount, id: p.id }
        : f.sort === "price"
          ? { price: p.price, id: p.id }
          : { updatedAt: p.updatedAt, id: p.id },
  );
  return { items: page.map(toListing), nextCursor };
}

export async function getListing(sellerId: string, id: string) {
  const row = await sellerListings(sellerId).where({ id }).first();
  if (!row) throw notFound("Listing");
  return toListing(row);
}

async function ownedListing(sellerId: string, id: string) {
  await expireListings(sellerId);
  const row = await db.orm.public.Property.where({ id, sellerId })
    .where((p) => p.deletedAt.isNull())
    .first();
  if (!row) throw notFound("Listing");
  return row;
}

/** Locks the seller row so two requests cannot both take the last free slot. */
async function assertSlotFree(tx: Tx, sellerId: string, excludeId?: string) {
  const { listingLimit, planName } = await entitlements(sellerId);
  await tx.orm.public.Seller.where({ id: sellerId }).forNoKeyUpdate().first();
  let query = tx.orm.public.Property.where({ sellerId })
    .where((p) => p.deletedAt.isNull())
    .where((p) => p.status.in(["published", "pending_approval"]));
  if (excludeId) query = query.where((p) => p.id.neq(excludeId));
  const { used } = await query.aggregate((a) => ({ used: a.count() }));
  if (used >= listingLimit) {
    throw forbidden(`Your ${planName} plan allows ${listingLimit} active listings. Upgrade to add more.`);
  }
}

const log = (tx: Tx, sellerId: string, propertyId: string, action: Action, from?: string, to?: string) =>
  tx.orm.public.ListingStatusLog.create({
    propertyId,
    actorType: "seller",
    actorId: sellerId,
    action,
    fromStatus: (from as "draft" | undefined) ?? null,
    toStatus: (to as "draft" | undefined) ?? null,
  });

async function writeMedia(tx: Tx, propertyId: string, input: ListingInput) {
  const media = [
    ...input.images.map((url, i) => ({ type: "image" as const, url, sortOrder: i, isCover: i === 0 })),
    ...(input.videoUrl ? [{ type: "video" as const, url: input.videoUrl, sortOrder: 0, isCover: false }] : []),
    ...input.files.map((f, i) => ({
      type: f.kind,
      url: f.url,
      caption: f.name,
      sizeBytes: f.sizeKb * 1024,
      sortOrder: i,
      isCover: false,
    })),
  ];
  await tx.orm.public.PropertyMedia.where({ propertyId }).deleteAll();
  for (const item of media) await tx.orm.public.PropertyMedia.create({ propertyId, ...item });
}

export async function saveListing(sellerId: string, id: string | null, input: ListingInput, submit: boolean) {
  const existing = id ? await ownedListing(sellerId, id) : null;

  if (submit) {
    const errors = submissionErrors(input);
    if (Object.keys(errors).length) throw badRequest("A few details are missing.", errors);
  }
  for (const url of [...input.images, ...input.files.map((f) => f.url)]) {
    if (!isAllowedMediaUrl(url, sellerId)) throw badRequest("One of the files could not be attached. Upload it again.");
  }
  if (input.projectId) {
    const project = await db.orm.public.Project.where({ id: input.projectId, sellerId }).first();
    if (!project) throw badRequest("Choose one of your projects.", { projectId: "Choose one of your projects." });
  }

  const category = await categoryBySlug(input.category);
  const city = await cityByName(input.city);
  const localityId = await localityIdFor(city.id, input.locality);
  const amenities = await amenityIds([...new Set(input.amenities)]);
  const isLand = category.slug === "land";
  const isSale = input.transaction === "sale";
  const specifications: ListingSpecs = {
    floor: input.floor,
    highlights: input.highlights,
    ...(input.securityDepositMonths != null ? { securityDepositMonths: input.securityDepositMonths } : {}),
    ...(input.preLeased
      ? {
          preLeased: {
            monthlyRent: input.preLeased.monthlyRent,
            leaseYears: input.preLeased.leaseYears,
            lockInYears: input.preLeased.lockInYears,
          },
        }
      : {}),
  };
  const floorNumber = Number.parseInt(input.floor, 10);
  const status = submit ? ("pending_approval" as const) : ("draft" as const);

  const data = {
    categoryId: category.id,
    projectId: input.projectId ?? null,
    title: input.title,
    description: input.description,
    transactionType: input.transaction,
    status,
    price: input.price ? money(input.price) : null,
    pricingBasis: isSale ? ("total" as const) : ("per_month" as const),
    isPriceNegotiable: input.negotiable,
    carpetArea: input.carpetSqft ? money(input.carpetSqft) : null,
    superBuiltUpArea: !isLand && input.areaSqft ? money(input.areaSqft) : null,
    plotArea: isLand && input.areaSqft ? money(input.areaSqft) : null,
    floorNumber: Number.isNaN(floorNumber) ? null : floorNumber,
    totalFloors: input.totalFloors || null,
    parkingSpaces: input.parking,
    propertyAgeYears: input.ageYears,
    furnishing: input.furnishing,
    possessionStatus: input.possession,
    possessionDate: input.possessionDate ?? null,
    ownershipType: input.ownership,
    maintenanceCharges: input.maintenancePerSqft != null ? money(input.maintenancePerSqft) : null,
    securityDeposit:
      !isSale && input.securityDepositMonths != null ? money(input.securityDepositMonths * input.price) : null,
    lockInPeriodMonths: input.lockInMonths ?? null,
    isPreLeased: Boolean(input.preLeased),
    currentTenant: input.preLeased?.tenant ?? null,
    specifications: specifications as Record<string, never>,
    cityId: city.id,
    localityId,
    addressLine: input.address || null,
    landmark: input.landmark || null,
    rejectionReason: null,
    ...(submit ? { submittedAt: new Date(), verificationStatus: "pending" as const } : {}),
  };

  const savedId = await db.transaction(async (tx) => {
    if (submit) await assertSlotFree(tx, sellerId, existing?.id);

    let propertyId = existing?.id;
    if (propertyId) {
      await tx.orm.public.Property.where({ id: propertyId }).update(data);
    } else {
      const listingCode = shortCode("NX");
      const created = await tx.orm.public.Property.create({
        ...data,
        sellerId,
        listingCode,
        slug: `${slugify(input.title)}-${listingCode.toLowerCase()}`,
      });
      propertyId = created.id;
    }

    await writeMedia(tx, propertyId, input);
    await tx.orm.public.PropertyAmenity.where({ propertyId }).deleteAll();
    for (const amenityId of amenities) await tx.orm.public.PropertyAmenity.create({ propertyId, amenityId });
    await log(tx, sellerId, propertyId, submit ? "submitted" : existing ? "updated" : "created", existing?.status, status);
    return propertyId;
  });

  if (submit) {
    await notifySeller(sellerId, {
      kind: "listing",
      title: "Listing submitted for review",
      body: `${input.title} is being verified. This usually takes under 24 hours.`,
      href: "/listings",
    });
    void notifyStaff("listings", { kind: "listing", title: "Listing waiting for approval", body: `${input.title} was submitted for review.`, href: "/listings" });
  }
  return getListing(sellerId, savedId);
}

export async function deactivateListing(sellerId: string, id: string) {
  const listing = await ownedListing(sellerId, id);
  if (listing.status !== "published" && listing.status !== "pending_approval") {
    throw conflict("Only a live or under-review listing can be deactivated.");
  }
  await db.transaction(async (tx) => {
    await tx.orm.public.Property.where({ id }).update({ status: "deactivated", deactivatedAt: new Date() });
    await log(tx, sellerId, id, "deactivated", listing.status, "deactivated");
  });
  return getListing(sellerId, id);
}

/**
 * Puts a deactivated or expired listing back. One that was approved before goes
 * straight live for a fresh validity period; otherwise it is reviewed first.
 */
export async function renewListing(sellerId: string, id: string) {
  const listing = await ownedListing(sellerId, id);
  if (!["published", "deactivated", "expired"].includes(listing.status)) {
    throw conflict("This listing can't be renewed. Submit it for review instead.");
  }
  const approved = Boolean(listing.approvedAt);
  const status = approved ? ("published" as const) : ("pending_approval" as const);
  const { validityDays } = await entitlements(sellerId);

  await db.transaction(async (tx) => {
    await assertSlotFree(tx, sellerId, id);
    await tx.orm.public.Property.where({ id }).update({
      status,
      availability: "available",
      closedAt: null,
      deactivatedAt: null,
      renewedAt: new Date(),
      ...(approved ? { expiresAt: addDays(validityDays) } : { submittedAt: new Date() }),
    });
    await log(tx, sellerId, id, "renewed", listing.status, status);
  });
  return getListing(sellerId, id);
}

export async function setAvailability(
  sellerId: string,
  id: string,
  availability: "available" | "sold" | "leased" | "rented" | "unavailable",
) {
  const listing = await ownedListing(sellerId, id);
  const closed = availability !== "available";
  const status = closed ? ("deactivated" as const) : listing.status;
  await db.transaction(async (tx) => {
    await tx.orm.public.Property.where({ id }).update({ availability, status, closedAt: closed ? new Date() : null });
    await log(tx, sellerId, id, closed ? "marked_sold" : "reactivated", listing.status, status);
  });
  return getListing(sellerId, id);
}

export async function duplicateListing(sellerId: string, id: string) {
  const source = await getListing(sellerId, id);
  const { id: _id, code: _code, status: _status, availability: _availability, ...rest } = source;
  return saveListing(
    sellerId,
    null,
    {
      ...rest,
      title: `${source.title} (copy)`.slice(0, 90),
      transaction: source.transaction,
      files: source.files.map(({ id: _fileId, ...f }) => f),
    },
    false,
  );
}

export async function deleteListing(sellerId: string, id: string) {
  await ownedListing(sellerId, id);
  await db.orm.public.Property.where({ id }).update({ deletedAt: new Date(), status: "deactivated" });
}

/** Spends one of the plan's Featured credits. Paid boosts go through checkout. */
export async function featureWithCredit(sellerId: string, id: string) {
  const listing = await ownedListing(sellerId, id);
  if (listing.status !== "published") throw conflict("Only a live listing can be boosted.");
  const { subscriptionId, featuredUsed, featuredLimit } = await entitlements(sellerId);
  if (!subscriptionId || featuredUsed >= featuredLimit) throw forbidden("You have no Featured credits left.");

  const pack = await db.orm.public.Plan.where({ slug: "boost-featured" }).first();
  if (!pack) throw notFound("Boost pack (run pnpm db:seed)");
  const endsAt = addDays(pack.durationDays);

  await db.transaction(async (tx) => {
    // Matching on the count just read makes a concurrent spend fail instead of overdrawing.
    const spent = await tx.orm.public.Subscription.where({ id: subscriptionId, featuredUsed }).updateAll({
      featuredUsed: featuredUsed + 1,
    });
    if (!spent.length) throw conflict("Your credits changed. Try again.");
    await tx.orm.public.ListingPromotion.create({
      propertyId: id,
      subscriptionId,
      type: "featured",
      startsAt: new Date(),
      endsAt,
    });
    await tx.orm.public.Property.where({ id }).update({ isFeatured: true, featuredUntil: endsAt });
  });
  return getListing(sellerId, id);
}
