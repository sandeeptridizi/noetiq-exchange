import { type Request, Router } from "express";
import { z } from "zod";
import { and, or } from "@prisma/orm-postgres/orm-client";
import {
  cut,
  type CursorValue,
  decodeCursor,
  likeText,
  pageQuery,
  searchWords,
  seek,
} from "../../lib/cursor.js";
import { conflict, notFound } from "../../lib/errors.js";
import { addDays, iso, num } from "../../lib/format.js";
import { notifySeller } from "../../lib/notify.js";
import { idParam, parse } from "../../lib/validate.js";
import { adminOf, requirePermission } from "../../middleware/auth.js";
import { db } from "../../prisma/db.js";
import { entitlements } from "../billing/entitlements.js";
import { actorNamer, audit, isUuid, sellerBriefs, type SellerBrief } from "./shared.js";

/** Listing moderation. Reads are open to all staff; writes need the "listings" permission. */
export const listingsRouter = Router();

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Status = "draft" | "pending_approval" | "published" | "rejected" | "deactivated" | "expired";
type Action = "approved" | "rejected" | "reactivated" | "deactivated" | "renewed" | "updated";

const STATUS_LABELS: Record<Status, string> = {
  draft: "Draft",
  pending_approval: "Pending approval",
  published: "Live",
  rejected: "Rejected",
  deactivated: "Deactivated",
  expired: "Expired",
};

const ACTION_LABELS: Record<string, string> = {
  created: "Draft created",
  submitted: "Submitted for review",
  approved: "Approved & published",
  rejected: "Rejected",
  published: "Published",
  deactivated: "Deactivated",
  reactivated: "Reactivated",
  renewed: "Renewed",
  expired: "Expired",
  marked_sold: "Marked closed",
  updated: "Updated",
};

const listingQuery = () =>
  db.orm.public.Property.where((p) => p.deletedAt.isNull())
    .include("category")
    .include("city")
    .include("locality")
    .include("media", (m) => m.select("type", "url", "sortOrder").orderBy((x) => x.sortOrder.asc()))
    .include("promotions", (p) => p.where({ isActive: true }).orderBy((x) => x.endsAt.desc()))
    .include("statusLogs", (l) => l.orderBy((x) => x.createdAt.asc()));

type ListingRow = NonNullable<Awaited<ReturnType<ReturnType<typeof listingQuery>["first"]>>>;
type Namer = (type: string | null, id: string | null) => Promise<string>;

/** actorNamer looks sellers up one by one; a list repeats the same few actors. */
async function cachedNamer(): Promise<Namer> {
  const name = await actorNamer();
  const seen = new Map<string, Promise<string>>();
  return (type, id) => {
    const key = `${type}:${id}`;
    if (!seen.has(key)) seen.set(key, name(type, id));
    return seen.get(key)!;
  };
}

function logLabel(action: string, from: string | null, to: string | null) {
  // A plain "updated" that moved the listing reads better as the status it moved to.
  if (action === "updated" && to && to !== from)
    return STATUS_LABELS[to as Status] ?? ACTION_LABELS.updated!;
  return ACTION_LABELS[action] ?? action;
}

/** The listing's seller as its row shows it: the brief plus KYC, for the moderation checks. */
type ListingSeller = SellerBrief & { verification: "pending" | "verified" | "rejected" };

async function listingSellers(ids: string[]) {
  const unique = [...new Set(ids)];
  const [briefs, kyc] = await Promise.all([
    sellerBriefs(unique),
    unique.length
      ? db.orm.public.Seller.where((s) => s.id.in(unique))
          .select("id", "verificationStatus")
          .all()
      : [],
  ]);
  const verification = new Map(kyc.map((s) => [s.id, s.verificationStatus]));
  const out = new Map<string, ListingSeller>();
  for (const [id, brief] of briefs) {
    out.set(id, { ...brief, verification: verification.get(id) ?? "pending" });
  }
  return out;
}

async function toListing(p: ListingRow, name: Namer, sellers: Map<string, ListingSeller>) {
  const now = new Date();
  const area =
    p.category.slug === "land" ? p.plotArea : (p.superBuiltUpArea ?? p.builtUpArea ?? p.carpetArea);
  return {
    id: p.id,
    title: p.title,
    code: p.listingCode,
    sellerId: p.sellerId,
    seller: sellers.get(p.sellerId) ?? {
      id: p.sellerId,
      name: "",
      type: "owner" as const,
      city: "",
      verification: "pending" as const,
    },
    categoryId: p.categoryId,
    transaction: p.transactionType,
    city: p.city.name,
    locality: p.locality?.name ?? "",
    price: num(p.price) ?? 0,
    areaSqft: num(area) ?? 0,
    furnishing: p.furnishing ?? "bare_shell",
    possession: p.possessionStatus ?? "ready_to_move",
    description: p.description ?? "",
    images: p.media.filter((m) => m.type === "image").map((m) => m.url),
    hasVideo: p.media.some((m) => m.type === "video"),
    hasBrochure: p.media.some((m) => m.type === "brochure"),
    status: p.status,
    availability: p.availability,
    promotion: p.promotions.find((x) => x.endsAt > now)?.type,
    reraNumber: p.reraNumber ?? undefined,
    createdAt: iso(p.createdAt)!,
    submittedAt: iso(p.submittedAt ?? p.createdAt)!,
    updatedAt: iso(p.updatedAt)!,
    expiresAt: iso(p.expiresAt),
    views: p.viewCount,
    enquiries: p.enquiryCount,
    rejectionReason: p.rejectionReason ?? undefined,
    // No reports table yet.
    reportedCount: 0,
    log: await Promise.all(
      p.statusLogs.map(async (l) => ({
        at: iso(l.createdAt)!,
        action: logLabel(l.action, l.fromStatus, l.toStatus),
        by: await name(l.actorType, l.actorId),
        note: l.reason ?? undefined,
      })),
    ),
  };
}

/** Published listings past their validity read as expired, for every seller. */
async function expireOverdue() {
  await db.orm.public.Property.where({ status: "published" })
    .where((p) => p.expiresAt.lt(new Date()))
    .updateAll({ status: "expired" });
}

/** Rows as the panel lists them, with the seller embedded. */
async function toListings(rows: ListingRow[]) {
  const [name, sellers] = await Promise.all([
    cachedNamer(),
    listingSellers(rows.map((r) => r.sellerId)),
  ]);
  return Promise.all(rows.map((r) => toListing(r, name, sellers)));
}

async function listingsFor(ids: string[]) {
  const rows = await listingQuery()
    .where((p) => p.id.in(ids))
    .orderBy([(p) => p.updatedAt.desc(), (p) => p.id.desc()])
    .all();
  return toListings(rows);
}

async function listingById(id: string) {
  const [listing] = await listingsFor([id]);
  if (!listing) throw notFound("Listing");
  return listing;
}

async function findListing(id: string) {
  const row = await db.orm.public.Property.where({ id })
    .where((p) => p.deletedAt.isNull())
    .first();
  if (!row) throw notFound("Listing");
  return row;
}

/** A listing can't go live while its seller is suspended or blocked. */
async function assertSellerActive(sellerId: string) {
  const seller = await db.orm.public.Seller.where({ id: sellerId }).first();
  if (seller && seller.status !== "active") {
    throw conflict(
      `The seller's account is ${seller.status.replace("_", " ")}. Restore the seller first.`,
    );
  }
}

const logStatus = (
  tx: Tx,
  req: Request,
  propertyId: string,
  action: Action,
  from: Status,
  to: Status,
  reason?: string,
) =>
  tx.orm.public.ListingStatusLog.create({
    propertyId,
    actorType: adminOf(req).type,
    actorId: adminOf(req).id,
    action,
    fromStatus: from,
    toStatus: to,
    reason: reason || null,
  });

const listingStatus = z.enum([
  "draft",
  "pending_approval",
  "published",
  "rejected",
  "deactivated",
  "expired",
]);

const listingList = pageQuery(10).extend({
  q: z.string().trim().max(100).optional(),
  status: listingStatus.optional(),
  /** Matches the category or the subcategory. */
  category: z.uuid().optional(),
  city: z.uuid().optional(),
  transaction: z.enum(["sale", "lease", "rent"]).optional(),
  /** A running promotion of this type, or any. */
  promotion: z.enum(["featured", "premium", "spotlight", "any"]).optional(),
  reported: z.enum(["1"]).optional(),
  /** updated: last changed first (default). submitted: the approval queue, oldest submission first. */
  sort: z.enum(["updated", "submitted"]).default("updated"),
});
const UPDATED_CURSOR = { updatedAt: "date", id: "string" } as const;
const SUBMITTED_CURSOR = { submittedAt: "date?", id: "string" } as const;

/**
 * One page of listings, filtered and searched in the database. `total` comes
 * with the first page; reading the first page also expires overdue listings.
 */
listingsRouter.get("/listings", async (req, res) => {
  const f = parse(listingList, req.query);
  if (f.reported) {
    // No reports table yet, so nothing is reported.
    res.json({ items: [], nextCursor: null, total: f.cursor ? undefined : 0 });
    return;
  }
  if (!f.cursor) await expireOverdue();

  let query = listingQuery();
  if (f.status) query = query.where({ status: f.status });
  if (f.category) {
    const category = f.category;
    query = query.where((p) => or(p.categoryId.eq(category), p.subCategoryId.eq(category)));
  }
  if (f.city) query = query.where({ cityId: f.city });
  if (f.transaction) query = query.where({ transactionType: f.transaction });
  if (f.promotion) {
    const now = new Date();
    const type = f.promotion;
    query = query.where((p) =>
      p.promotions.some((x) =>
        and(x.isActive.eq(true), x.endsAt.gt(now), ...(type === "any" ? [] : [x.type.eq(type)])),
      ),
    );
  }
  for (const word of searchWords(f.q)) {
    const like = likeText(word);
    query = query.where((p) =>
      or(
        p.title.ilike(like),
        p.listingCode.ilike(like),
        p.locality.some((l) => l.name.ilike(like)),
        p.seller.some((s) => or(s.name.ilike(like), s.companyName.ilike(like))),
        ...(isUuid(word) ? [p.id.eq(word)] : []),
      ),
    );
  }

  const total = f.cursor ? undefined : (await query.aggregate((a) => ({ n: a.count() }))).n;
  let rows: ListingRow[];
  if (f.sort === "submitted") {
    // A listing that was never submitted has no submittedAt; those sort last, past the cursor() API.
    const after = decodeCursor(f.cursor, SUBMITTED_CURSOR);
    rows = await (
      after
        ? query.where((p) =>
            seek([
              [p.submittedAt, "asc", after.submittedAt, true],
              [p.id, "asc", after.id],
            ]),
          )
        : query
    )
      .orderBy([(p) => p.submittedAt.asc({ nulls: "last" }), (p) => p.id.asc()])
      .limit(f.limit + 1)
      .all();
  } else {
    const after = decodeCursor(f.cursor, UPDATED_CURSOR);
    const ordered = query.orderBy([(p) => p.updatedAt.desc(), (p) => p.id.desc()]);
    rows = await (after ? ordered.cursor(after) : ordered).limit(f.limit + 1).all();
  }
  const page = cut(rows, f.limit, (p): Record<string, CursorValue> =>
    f.sort === "submitted"
      ? { submittedAt: p.submittedAt, id: p.id }
      : { updatedAt: p.updatedAt, id: p.id },
  );
  res.json({ items: await toListings(page.rows), nextCursor: page.nextCursor, total });
});

/** Counts for the listings page tabs. */
listingsRouter.get("/listings/summary", async (_req, res) => {
  await expireOverdue();
  const rows = await db.orm.public.Property.where((p) => p.deletedAt.isNull())
    .groupBy("status")
    .aggregate((a) => ({ n: a.count() }));
  const byStatus: Record<Status, number> = {
    draft: 0,
    pending_approval: 0,
    published: 0,
    rejected: 0,
    deactivated: 0,
    expired: 0,
  };
  for (const r of rows) byStatus[r.status] += r.n;
  // No reports table yet.
  res.json({ total: rows.reduce((a, r) => a + r.n, 0), byStatus, reported: 0 });
});

listingsRouter.get("/listings/:id", async (req, res) => {
  res.json(await listingById(idParam(req.params.id, "Listing")));
});

listingsRouter.post("/listings/approve", requirePermission("listings"), async (req, res) => {
  const { ids } = parse(
    z.object({ ids: z.array(z.uuid()).min(1, "Choose listings to approve.").max(100) }),
    req.body,
  );
  const pending = await db.orm.public.Property.where((p) => p.id.in([...new Set(ids)]))
    .where({ status: "pending_approval" })
    .where((p) => p.deletedAt.isNull())
    .all();
  if (!pending.length) throw conflict("None of these listings are waiting for approval.");

  const validity = new Map<string, number>();
  for (const sellerId of new Set(pending.map((p) => p.sellerId))) {
    validity.set(sellerId, (await entitlements(sellerId)).validityDays);
  }
  const me = adminOf(req);
  const now = new Date();
  await db.transaction(async (tx) => {
    for (const p of pending) {
      await tx.orm.public.Property.where({ id: p.id }).update({
        status: "published",
        verificationStatus: "verified",
        approvedAt: now,
        approvedByType: me.type,
        approvedById: me.id,
        publishedAt: now,
        expiresAt: addDays(validity.get(p.sellerId)!, now),
        rejectionReason: null,
      });
      await logStatus(tx, req, p.id, "approved", "pending_approval", "published");
    }
  });
  for (const p of pending) {
    await notifySeller(p.sellerId, {
      kind: "listing",
      title: `Listing approved: ${p.title}`,
      body: "Your property is now live.",
      href: "/listings",
    });
    await audit(req, "listings", "Approved listing", p.title);
  }
  res.json(await listingsFor(pending.map((p) => p.id)));
});

listingsRouter.post("/listings/:id/reject", requirePermission("listings"), async (req, res) => {
  const id = idParam(req.params.id, "Listing");
  const { reason } = parse(
    z.object({
      reason: z
        .string()
        .trim()
        .min(1, "Give the seller a reason.")
        .max(500, "Keep the reason under 500 characters."),
    }),
    req.body,
  );
  const listing = await findListing(id);
  if (listing.status !== "pending_approval")
    throw conflict("Only listings waiting for approval can be rejected.");

  await db.transaction(async (tx) => {
    await tx.orm.public.Property.where({ id }).update({
      status: "rejected",
      verificationStatus: "rejected",
      rejectionReason: reason,
    });
    await logStatus(tx, req, id, "rejected", "pending_approval", "rejected", reason);
  });
  await notifySeller(listing.sellerId, {
    kind: "listing",
    title: `Listing rejected: ${listing.title}`,
    body: reason,
    href: "/listings",
  });
  await audit(req, "listings", "Rejected listing", listing.title);
  res.json(await listingById(id));
});

/** Moves the panel offers outside approve/reject. Anything else is a 409. */
const TRANSITIONS = {
  published: ["deactivated", "expired"],
  deactivated: ["published", "pending_approval"],
  pending_approval: ["rejected"],
} satisfies Record<string, Status[]>;

listingsRouter.patch("/listings/:id", requirePermission("listings"), async (req, res) => {
  const id = idParam(req.params.id, "Listing");
  const body = parse(
    z.object({
      status: z.enum(["published", "deactivated", "pending_approval"]),
      note: z.string().trim().max(300).optional(),
    }),
    req.body,
  );
  const listing = await findListing(id);
  const from = listing.status;
  const to = body.status;
  if (from === to) {
    res.json(await listingById(id));
    return;
  }
  if (!(TRANSITIONS[to] as Status[]).includes(from)) {
    throw conflict(
      `A ${STATUS_LABELS[from].toLowerCase()} listing can't be set to ${STATUS_LABELS[to].toLowerCase()}.`,
    );
  }

  const now = new Date();
  if (to === "published") {
    await assertSellerActive(listing.sellerId);
    const { validityDays } = await entitlements(listing.sellerId);
    const me = adminOf(req);
    await db.transaction(async (tx) => {
      await tx.orm.public.Property.where({ id }).update({
        status: "published",
        availability: "available",
        expiresAt:
          listing.expiresAt && listing.expiresAt > now
            ? listing.expiresAt
            : addDays(validityDays, now),
        deactivatedAt: null,
        closedAt: null,
        // A seller can deactivate a listing before review; publishing it here approves it.
        ...(listing.approvedAt
          ? {}
          : {
              verificationStatus: "verified" as const,
              approvedAt: now,
              approvedByType: me.type,
              approvedById: me.id,
              publishedAt: now,
            }),
      });
      await logStatus(tx, req, id, "reactivated", from, to, body.note);
    });
    await notifySeller(listing.sellerId, {
      kind: "listing",
      title: `Listing live again: ${listing.title}`,
      body: "Your property is visible to buyers again.",
      href: "/listings",
    });
  } else if (to === "deactivated") {
    await db.transaction(async (tx) => {
      await tx.orm.public.Property.where({ id }).update({
        status: "deactivated",
        deactivatedAt: now,
      });
      await logStatus(tx, req, id, "deactivated", from, to, body.note);
    });
    await notifySeller(listing.sellerId, {
      kind: "listing",
      title: `Listing deactivated: ${listing.title}`,
      body: body.note || "Our team has taken this listing down. Contact support for details.",
      href: "/listings",
    });
  } else {
    await db.transaction(async (tx) => {
      await tx.orm.public.Property.where({ id }).update({
        status: "pending_approval",
        verificationStatus: "pending",
        submittedAt: now,
        rejectionReason: null,
      });
      await logStatus(tx, req, id, "updated", from, to, body.note);
    });
    await notifySeller(listing.sellerId, {
      kind: "listing",
      title: `Listing back in review: ${listing.title}`,
      body: "Our team moved your listing back to the review queue.",
      href: "/listings",
    });
  }
  await audit(req, "listings", `Set listing ${STATUS_LABELS[to].toLowerCase()}`, listing.title);
  res.json(await listingById(id));
});

listingsRouter.post("/listings/:id/promotion", requirePermission("listings"), async (req, res) => {
  const id = idParam(req.params.id, "Listing");
  const body = parse(
    z.object({
      // Omitted counts as null: the panel sends `{ type: undefined }` to remove, which JSON drops.
      type: z.enum(["featured", "premium", "spotlight"]).nullish(),
      days: z.number().int().min(1).max(365).default(30),
    }),
    req.body,
  );
  const type = body.type ?? null;
  const listing = await findListing(id);
  if (type && listing.status !== "published") throw conflict("Only live listings can be promoted.");

  const now = new Date();
  const endsAt = addDays(body.days, now);
  const featured = type === "featured";
  // Spotlight has no flag of its own; it ranks with premium.
  const premium = type === "premium" || type === "spotlight";
  await db.transaction(async (tx) => {
    await tx.orm.public.ListingPromotion.where({ propertyId: id, isActive: true }).updateAll({
      isActive: false,
    });
    // An admin comp: no order or subscription behind it.
    if (type)
      await tx.orm.public.ListingPromotion.create({ propertyId: id, type, startsAt: now, endsAt });
    await tx.orm.public.Property.where({ id }).update({
      isFeatured: featured,
      featuredUntil: featured ? endsAt : null,
      isPremium: premium,
      premiumUntil: premium ? endsAt : null,
    });
    const note = type
      ? `Marked ${type} by admin for ${body.days} days`
      : "Promotion removed by admin";
    await logStatus(tx, req, id, "updated", listing.status, listing.status, note);
  });
  await audit(req, "listings", type ? `Marked ${type}` : "Removed promotion", listing.title);
  res.json(await listingById(id));
});

listingsRouter.post("/listings/:id/extend", requirePermission("listings"), async (req, res) => {
  const id = idParam(req.params.id, "Listing");
  const { days } = parse(
    z.object({
      days: z.number().int().min(1, "Add at least a day.").max(365, "Extend by at most 365 days."),
    }),
    req.body,
  );
  const listing = await findListing(id);
  if (!["published", "deactivated", "expired"].includes(listing.status)) {
    throw conflict("Only live, deactivated or expired listings have a validity to extend.");
  }
  const revive = listing.status === "expired";
  if (revive) await assertSellerActive(listing.sellerId);

  const now = new Date();
  const base = listing.expiresAt && listing.expiresAt > now ? listing.expiresAt : now;
  const to: Status = revive ? "published" : listing.status;
  await db.transaction(async (tx) => {
    await tx.orm.public.Property.where({ id }).update({
      status: to,
      expiresAt: addDays(days, base),
      renewedAt: now,
    });
    await logStatus(
      tx,
      req,
      id,
      "renewed",
      listing.status,
      to,
      `Validity extended by ${days} days`,
    );
  });
  if (revive) {
    await notifySeller(listing.sellerId, {
      kind: "listing",
      title: `Listing renewed: ${listing.title}`,
      body: `Our team extended this listing by ${days} days. It is live again.`,
      href: "/listings",
    });
  }
  await audit(req, "listings", `Extended validity ${days}d`, listing.title);
  res.json(await listingById(id));
});
