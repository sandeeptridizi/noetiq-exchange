import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { Router } from "express";
import { z } from "zod";
import { and, or } from "@prisma/orm-postgres/orm-client";
import { cut, decodeCursor, likeText, pageQuery, searchWords } from "../../lib/cursor.js";
import { badRequest, conflict, forbidden, notFound } from "../../lib/errors.js";
import { iso } from "../../lib/format.js";
import { notifySeller } from "../../lib/notify.js";
import { email, idParam, parse, phone } from "../../lib/validate.js";
import { adminOf, requirePermission } from "../../middleware/auth.js";
import { db } from "../../prisma/db.js";
import { PERMISSIONS, superAdminRoleId, toAdminUser } from "./profile.js";
import { toSubscription } from "./billing.js";
import { audit, isUuid, isoOr } from "./shared.js";

/** Sellers, buyers, staff accounts and roles. Reads are open to all staff; writes need a permission. */
export const usersRouter = Router();

const accountStatus = z.enum(["pending_verification", "active", "suspended", "blocked", "deactivated"]);
const verification = z.enum(["pending", "verified", "rejected"]);

/* ---------------- Sellers ---------------- */

const sellerQuery = () =>
  db.orm.public.Seller.where((s) => s.deletedAt.isNull())
    .include("city")
    .include("documents", (d) => d.orderBy((x) => x.createdAt.asc()))
    .include("subscriptions", (s) => s.where({ status: "active" }).orderBy((x) => x.createdAt.desc()))
    .include("leads", (l) => l.where((x) => x.deletedAt.isNull()).count());

type SellerRow = NonNullable<Awaited<ReturnType<ReturnType<typeof sellerQuery>["first"]>>>;

function toSeller(s: SellerRow) {
  return {
    id: s.id,
    name: s.name,
    company: s.companyName ?? undefined,
    type: s.sellerType,
    email: s.email ?? "",
    phone: s.phone,
    city: s.city?.name ?? "",
    status: s.status,
    verification: s.verificationStatus,
    reraNumber: s.reraNumber ?? undefined,
    gstNumber: s.gstNumber ?? undefined,
    featured: s.isFeatured,
    joinedAt: iso(s.createdAt)!,
    lastLoginAt: isoOr(s.lastLoginAt, s.createdAt),
    planId: s.subscriptions[0]?.planId ?? "",
    documents: s.documents.map((d) => ({
      id: d.id,
      kind: d.documentType,
      fileName: d.fileName,
      status: d.verificationStatus,
      uploadedAt: iso(d.createdAt)!,
      note: d.remarks ?? undefined,
    })),
    leadsReceived: s.leads,
  };
}

async function sellerById(id: string) {
  const row = await sellerQuery().where({ id }).first();
  if (!row) throw notFound("Seller");
  return (await toSellers([row]))[0]!;
}

const sellerList = pageQuery(12).extend({
  q: z.string().trim().max(100).optional(),
  type: z.enum(["developer", "broker", "owner"]).optional(),
  status: accountStatus.optional(),
  verification: verification.optional(),
  plan: z.uuid().optional(),
  featured: z.enum(["1"]).optional(),
  /** newest (default) or oldest first, for the KYC queue. */
  sort: z.enum(["newest", "oldest"]).default("newest"),
});
const SELLER_CURSOR = { createdAt: "date", id: "string" } as const;

/** Listing counts (all, published) for a page of sellers, by seller id. */
async function listingCounts(sellerIds: string[]) {
  const counts = new Map<string, { total: number; live: number }>();
  if (!sellerIds.length) return counts;
  const rows = await db.orm.public.Property.where((p) => p.sellerId.in(sellerIds))
    .where((p) => p.deletedAt.isNull())
    .groupBy("sellerId", "status")
    .aggregate((a) => ({ n: a.count() }));
  for (const r of rows) {
    const c = counts.get(r.sellerId) ?? { total: 0, live: 0 };
    c.total += r.n;
    if (r.status === "published") c.live += r.n;
    counts.set(r.sellerId, c);
  }
  return counts;
}

async function toSellers(rows: SellerRow[]) {
  const counts = await listingCounts(rows.map((r) => r.id));
  return rows.map((r) => ({ ...toSeller(r), listings: counts.get(r.id) ?? { total: 0, live: 0 } }));
}

/** One page of sellers, filtered and searched in the database. `total` comes with the first page. */
usersRouter.get("/sellers", async (req, res) => {
  const { cursor, limit, q, type, status, verification: kyc, plan, featured, sort } = parse(sellerList, req.query);
  let query = sellerQuery();
  if (type) query = query.where({ sellerType: type });
  if (status) query = query.where({ status });
  if (kyc) query = query.where({ verificationStatus: kyc });
  if (featured) query = query.where({ isFeatured: true });
  if (plan) query = query.where((s) => s.subscriptions.some((x) => and(x.status.eq("active"), x.planId.eq(plan))));
  for (const word of searchWords(q)) {
    const like = likeText(word);
    query = query.where((s) =>
      or(
        s.name.ilike(like),
        s.companyName.ilike(like),
        s.email.ilike(like),
        s.phone.ilike(like),
        s.city.some((c) => c.name.ilike(like)),
        ...(isUuid(word) ? [s.id.eq(word)] : []),
      ),
    );
  }
  const total = cursor ? undefined : (await query.aggregate((a) => ({ n: a.count() }))).n;
  const after = decodeCursor(cursor, SELLER_CURSOR);
  const ordered =
    sort === "oldest"
      ? query.orderBy([(s) => s.createdAt.asc(), (s) => s.id.asc()])
      : query.orderBy([(s) => s.createdAt.desc(), (s) => s.id.desc()]);
  const page = cut(await (after ? ordered.cursor(after) : ordered).limit(limit + 1).all(), limit, (s) => ({ createdAt: s.createdAt, id: s.id }));
  res.json({ items: await toSellers(page.rows), nextCursor: page.nextCursor, total });
});

/** Counts for the sellers page and the KYC queue tabs. */
usersRouter.get("/sellers/summary", async (_req, res) => {
  const rows = await db.orm.public.Seller.where((s) => s.deletedAt.isNull())
    .groupBy("sellerType", "verificationStatus")
    .aggregate((a) => ({ n: a.count() }));
  const byType = { developer: 0, broker: 0, owner: 0 };
  const byVerification = { pending: 0, verified: 0, rejected: 0 };
  for (const r of rows) {
    byType[r.sellerType] += r.n;
    byVerification[r.verificationStatus] += r.n;
  }
  res.json({ total: rows.reduce((a, r) => a + r.n, 0), byType, byVerification });
});

usersRouter.get("/sellers/:id", async (req, res) => {
  res.json(await sellerById(idParam(req.params.id, "Seller")));
});

/** What the seller drawer shows beyond the row: plan, recent listings and spend. */
usersRouter.get("/sellers/:id/overview", async (req, res) => {
  const id = idParam(req.params.id, "Seller");
  const listings = db.orm.public.Property.where({ sellerId: id }).where((p) => p.deletedAt.isNull());
  const [counts, recent, subscription, spent] = await Promise.all([
    listingCounts([id]),
    listings
      .orderBy([(p) => p.updatedAt.desc(), (p) => p.id.desc()])
      .select("id", "title", "listingCode", "status")
      .limit(6)
      .all(),
    db.orm.public.Subscription.where({ sellerId: id })
      .include("plan")
      .include("orderItem")
      .orderBy([(s) => s.createdAt.desc(), (s) => s.id.desc()])
      .first(),
    db.orm.public.Payment.where({ status: "captured" })
      .where((p) => p.order.some((o) => o.sellerId.eq(id)))
      .aggregate((a) => ({ amount: a.sum("amount") })),
  ]);
  res.json({
    listings: counts.get(id) ?? { total: 0, live: 0 },
    recentListings: recent.map((l) => ({ id: l.id, title: l.title, code: l.listingCode, status: l.status })),
    subscription: subscription ? toSubscription(subscription) : null,
    spent: Number(spent.amount ?? 0),
  });
});

usersRouter.patch("/sellers/:id", requirePermission("users"), async (req, res) => {
  const id = idParam(req.params.id, "Seller");
  const body = parse(
    z.object({ status: accountStatus.optional(), reason: z.string().trim().max(300).optional(), featured: z.boolean().optional() }),
    req.body,
  );
  const seller = await db.orm.public.Seller.where({ id }).where((s) => s.deletedAt.isNull()).first();
  if (!seller) throw notFound("Seller");

  if (body.featured !== undefined) {
    await db.orm.public.Seller.where({ id }).update({ isFeatured: body.featured });
    await audit(req, "users", body.featured ? "Marked seller featured" : "Removed featured seller", seller.name);
  }
  if (body.status && body.status !== seller.status) {
    await db.transaction(async (tx) => {
      await tx.orm.public.Seller.where({ id }).update({ status: body.status! });
      if (body.status === "suspended" || body.status === "blocked") {
        // Hidden from buyers while the account is restricted.
        const live = await tx.orm.public.Property.where({ sellerId: id, status: "published" }).all();
        for (const listing of live) {
          await tx.orm.public.Property.where({ id: listing.id }).update({ status: "deactivated", deactivatedAt: new Date() });
          await tx.orm.public.ListingStatusLog.create({
            propertyId: listing.id,
            actorType: adminOf(req).type,
            actorId: adminOf(req).id,
            action: "deactivated",
            fromStatus: "published",
            toStatus: "deactivated",
            reason: `Seller ${body.status}`,
          });
        }
      }
    });
    await audit(req, "users", `Set seller ${body.status.replace("_", " ")}${body.reason ? ` (${body.reason})` : ""}`, seller.name);
  }
  res.json(await sellerById(id));
});

usersRouter.post("/sellers/:id/verification", requirePermission("users"), async (req, res) => {
  const id = idParam(req.params.id, "Seller");
  const body = parse(z.object({ status: verification, reason: z.string().trim().max(300).optional() }), req.body);
  const seller = await db.orm.public.Seller.where({ id }).first();
  if (!seller) throw notFound("Seller");
  const me = adminOf(req);
  const verified = body.status === "verified";

  await db.transaction(async (tx) => {
    await tx.orm.public.Seller.where({ id }).update({
      verificationStatus: body.status,
      verifiedAt: verified ? new Date() : null,
      verifiedByType: verified ? me.type : null,
      verifiedById: verified ? me.id : null,
      rejectionReason: body.status === "rejected" ? (body.reason ?? null) : null,
      ...(verified && seller.status === "pending_verification" ? { status: "active" as const } : {}),
    });
    if (verified) {
      await tx.orm.public.SellerDocument.where({ sellerId: id }).updateAll({
        verificationStatus: "verified",
        reviewedByType: me.type,
        reviewedById: me.id,
        reviewedAt: new Date(),
      });
    }
  });
  if (body.status !== "pending") {
    await notifySeller(id, {
      kind: "system",
      title: verified ? "You're a verified seller" : "KYC needs attention",
      body: verified
        ? "Your documents are verified. The Verified Seller badge now shows on your listings."
        : (body.reason ?? "Some of your documents could not be verified. Upload them again from your profile."),
      href: "/profile?tab=verification",
    });
  }
  await audit(req, "users", verified ? "Verified seller KYC" : `Set KYC ${body.status}`, seller.name);
  res.json(await sellerById(id));
});

usersRouter.patch("/sellers/:id/documents/:docId", requirePermission("users"), async (req, res) => {
  const id = idParam(req.params.id, "Seller");
  const docId = idParam(req.params.docId, "Document");
  const body = parse(z.object({ status: verification, note: z.string().trim().max(300).optional() }), req.body);
  const me = adminOf(req);
  const doc = await db.orm.public.SellerDocument.where({ id: docId, sellerId: id }).update({
    verificationStatus: body.status,
    remarks: body.note || null,
    reviewedByType: me.type,
    reviewedById: me.id,
    reviewedAt: new Date(),
  });
  if (!doc) throw notFound("Document");
  await audit(req, "users", `Marked ${doc.documentType} ${body.status}`, doc.fileName);
  res.json(await sellerById(id));
});

/* ---------------- Buyers ---------------- */

const buyerQuery = () =>
  db.orm.public.Buyer.where((b) => b.deletedAt.isNull())
    .include("enquiries", (e) => e.count())
    .include("shortlists", (s) => s.count())
    .include("savedSearches", (s) => s.count())
    .include("siteVisits", (v) => v.count());

type BuyerRow = NonNullable<Awaited<ReturnType<ReturnType<typeof buyerQuery>["first"]>>>;

function toBuyer(b: BuyerRow) {
  const prefs = (b.preferences ?? {}) as { city?: string };
  return {
    id: b.id,
    name: b.name ?? "",
    type: b.buyerType,
    company: b.companyName ?? undefined,
    email: b.email ?? "",
    phone: b.phone,
    city: prefs.city ?? "",
    status: b.status,
    joinedAt: iso(b.createdAt)!,
    lastLoginAt: isoOr(b.lastLoginAt, b.createdAt),
    enquiries: b.enquiries,
    shortlisted: b.shortlists,
    savedSearches: b.savedSearches,
    siteVisits: b.siteVisits,
  };
}

async function buyerById(id: string) {
  const row = await buyerQuery().where({ id }).first();
  if (!row) throw notFound("Buyer");
  return toBuyer(row);
}

const buyerList = pageQuery(12).extend({
  q: z.string().trim().max(100).optional(),
  type: z.enum(["individual", "investor", "corporate"]).optional(),
  status: accountStatus.optional(),
  /** City name, as the buyer chose it at sign-up (kept in preferences). */
  city: z.string().trim().min(1).max(100).optional(),
});
const BUYER_CURSOR = { createdAt: "date", id: "string" } as const;

/** One page of buyers, newest first, filtered and searched in the database. `total` comes with the first page. */
usersRouter.get("/buyers", async (req, res) => {
  const { cursor, limit, q, type, status, city } = parse(buyerList, req.query);
  let query = buyerQuery();
  if (type) query = query.where({ buyerType: type });
  if (status) query = query.where({ status });
  if (city) query = query.where((b, { fns }) => fns.eq(fns.raw`(${b.preferences} ->> 'city')`.returns("pg/text@1"), city));
  for (const word of searchWords(q)) {
    const like = likeText(word);
    query = query.where((b) =>
      or(
        b.name.ilike(like),
        b.companyName.ilike(like),
        b.email.ilike(like),
        b.phone.ilike(like),
        ...(isUuid(word) ? [b.id.eq(word)] : []),
      ),
    );
  }
  const total = cursor ? undefined : (await query.aggregate((a) => ({ n: a.count() }))).n;
  const after = decodeCursor(cursor, BUYER_CURSOR);
  const ordered = query.orderBy([(b) => b.createdAt.desc(), (b) => b.id.desc()]);
  const page = cut(await (after ? ordered.cursor(after) : ordered).limit(limit + 1).all(), limit, (b) => ({ createdAt: b.createdAt, id: b.id }));
  res.json({ items: page.rows.map(toBuyer), nextCursor: page.nextCursor, total });
});

/** The buyers page's stat cards and type tabs. */
usersRouter.get("/buyers/summary", async (_req, res) => {
  const weekAgo = new Date(Date.now() - 7 * 86_400_000);
  const live = () => db.orm.public.Buyer.where((b) => b.deletedAt.isNull());
  const [groups, active, enquiries, visits] = await Promise.all([
    live()
      .groupBy("buyerType")
      .aggregate((a) => ({ n: a.count() })),
    // "Last active" falls back to sign-up for buyers who never signed in again.
    live()
      .where((b) => or(b.lastLoginAt.gte(weekAgo), and(b.lastLoginAt.isNull(), b.createdAt.gte(weekAgo))))
      .aggregate((a) => ({ n: a.count() })),
    db.orm.public.Enquiry.where((e) => e.buyer.some((b) => b.deletedAt.isNull())).aggregate((a) => ({ n: a.count() })),
    db.orm.public.SiteVisit.where((v) => v.buyer.some((b) => b.deletedAt.isNull())).aggregate((a) => ({ n: a.count() })),
  ]);
  const byType = { individual: 0, investor: 0, corporate: 0 };
  for (const g of groups) byType[g.buyerType] += g.n;
  res.json({
    total: groups.reduce((a, g) => a + g.n, 0),
    activeThisWeek: active.n,
    enquiries: enquiries.n,
    siteVisits: visits.n,
    byType,
  });
});

usersRouter.get("/buyers/:id", async (req, res) => {
  res.json(await buyerById(idParam(req.params.id, "Buyer")));
});

const BUYER_LEAD_CURSOR = { createdAt: "date", id: "string" } as const;

/** The buyer drawer's enquiry history: leads on their account or from their phone number, newest first. */
usersRouter.get("/buyers/:id/leads", requirePermission("leads"), async (req, res) => {
  const id = idParam(req.params.id, "Buyer");
  const { cursor, limit } = parse(pageQuery(6, 50), req.query);
  const buyer = await db.orm.public.Buyer.where({ id }).select("id", "phone").first();
  if (!buyer) throw notFound("Buyer");
  const query = db.orm.public.Lead.where((l) => l.deletedAt.isNull())
    .where((l) => or(l.buyerId.eq(id), l.phone.eq(buyer.phone)))
    .include("property", (p) => p.select("id", "title", "listingCode"));
  const total = cursor ? undefined : (await query.aggregate((a) => ({ n: a.count() }))).n;
  const after = decodeCursor(cursor, BUYER_LEAD_CURSOR);
  const ordered = query.orderBy([(l) => l.createdAt.desc(), (l) => l.id.desc()]);
  const page = cut(await (after ? ordered.cursor(after) : ordered).limit(limit + 1).all(), limit, (l) => ({ createdAt: l.createdAt, id: l.id }));
  res.json({
    items: page.rows.map((l) => ({
      id: l.id,
      code: l.leadCode,
      status: l.status === "closed" ? ("lost" as const) : l.status,
      createdAt: iso(l.createdAt)!,
      listing: l.property ? { id: l.property.id, title: l.property.title, code: l.property.listingCode } : null,
    })),
    nextCursor: page.nextCursor,
    total,
  });
});

usersRouter.patch("/buyers/:id", requirePermission("users"), async (req, res) => {
  const id = idParam(req.params.id, "Buyer");
  const body = parse(z.object({ status: accountStatus }), req.body);
  const buyer = await db.orm.public.Buyer.where({ id }).update({ status: body.status });
  if (!buyer) throw notFound("Buyer");
  await audit(req, "users", `Set buyer ${body.status.replace("_", " ")}`, buyer.name ?? buyer.phone);
  res.json(await buyerById(id));
});

/* ---------------- Staff ---------------- */

async function staffList() {
  const [superRoleId, supers, admins] = await Promise.all([
    superAdminRoleId(),
    db.orm.public.SuperAdmin.where((a) => a.deletedAt.isNull())
      .orderBy((a) => a.createdAt.asc())
      .all(),
    db.orm.public.Admin.where((a) => a.deletedAt.isNull())
      .orderBy((a) => a.createdAt.asc())
      .all(),
  ]);
  return [
    ...supers.map((a) => toAdminUser(a, "super_admin", superRoleId)),
    ...admins.map((a) => toAdminUser(a, "admin", superRoleId)),
  ];
}

async function staffById(id: string) {
  const row = (await staffList()).find((a) => a.id === id);
  if (!row) throw notFound("Staff account");
  return row;
}

usersRouter.get("/staff", async (_req, res) => {
  res.json(await staffList());
});

const staffInput = z.object({
  name: z.string().trim().min(2, "Enter the full name.").max(100),
  email,
  phone,
  designation: z.string().trim().max(100).default(""),
  roleId: z.uuid("Choose a role."),
});

/** Super Admin accounts are created from the server (pnpm db:seed:admin), not from the panel. */
async function assignableRole(roleId: string) {
  const role = await db.orm.public.AdminRole.where({ id: roleId }).first();
  if (!role) throw badRequest("Choose a role.", { roleId: "Choose a role." });
  return role;
}

async function assertUnique(field: "email" | "phone", value: string, exceptId?: string) {
  const [superAdmin, admin] = await Promise.all([
    db.orm.public.SuperAdmin.where({ [field]: value } as { email: string }).first(),
    db.orm.public.Admin.where({ [field]: value } as { email: string }).first(),
  ]);
  const taken = [superAdmin, admin].some((a) => a && a.id !== exceptId);
  if (taken) {
    const message = field === "email" ? "Another staff account uses this email." : "Another staff account uses this number.";
    throw conflict(message, { [field]: message });
  }
}

/** Readable but hard to guess; shown once to whoever created the account. */
const temporaryPassword = () => `Nx-${randomBytes(9).toString("base64url")}`;

usersRouter.post("/staff", requirePermission("settings"), async (req, res) => {
  const body = parse(staffInput, req.body);
  await assignableRole(body.roleId);
  await assertUnique("email", body.email);
  await assertUnique("phone", body.phone);
  const password = temporaryPassword();
  const me = adminOf(req);
  const created = await db.orm.public.Admin.create({
    name: body.name,
    email: body.email,
    phone: body.phone,
    designation: body.designation || null,
    roleId: body.roleId,
    passwordHash: await bcrypt.hash(password, 12),
    createdBySuperAdminId: me.type === "super_admin" ? me.id : null,
  });
  await audit(req, "settings", "Added staff account", body.email);
  res.status(201).json({ admin: await staffById(created.id), temporaryPassword: password });
});

usersRouter.put("/staff/:id", requirePermission("settings"), async (req, res) => {
  const id = idParam(req.params.id, "Staff account");
  const body = parse(staffInput, req.body);
  const existing = await db.orm.public.Admin.where({ id }).first();
  if (!existing) {
    if (await db.orm.public.SuperAdmin.where({ id }).first()) {
      throw forbidden("Super Admin accounts are managed on the server, not from the panel.");
    }
    throw notFound("Staff account");
  }
  await assignableRole(body.roleId);
  await assertUnique("email", body.email, id);
  await assertUnique("phone", body.phone, id);
  await db.orm.public.Admin.where({ id }).update({
    name: body.name,
    email: body.email,
    phone: body.phone,
    designation: body.designation || null,
    roleId: body.roleId,
  });
  await audit(req, "settings", "Updated staff account", body.email);
  res.json(await staffById(id));
});

usersRouter.patch("/staff/:id", requirePermission("settings"), async (req, res) => {
  const id = idParam(req.params.id, "Staff account");
  const body = parse(z.object({ status: z.enum(["active", "suspended"]) }), req.body);
  if (id === adminOf(req).id) throw forbidden("You can't change your own access.");
  const admin = await db.orm.public.Admin.where({ id }).update({ status: body.status });
  if (!admin) {
    if (await db.orm.public.SuperAdmin.where({ id }).first()) {
      throw forbidden("Super Admin accounts are managed on the server, not from the panel.");
    }
    throw notFound("Staff account");
  }
  if (body.status === "suspended") {
    await db.orm.public.Session.where({ accountType: "admin", accountId: id })
      .where((s) => s.revokedAt.isNull())
      .updateAll({ revokedAt: new Date() });
  }
  await audit(req, "settings", `Set staff ${body.status}`, admin.email);
  res.json(await staffById(id));
});

/* ---------------- Roles ---------------- */

const toRole = (r: { id: string; name: string; description: string | null; permissions: readonly string[]; isSystem: boolean }) => ({
  id: r.id,
  name: r.name,
  description: r.description ?? "",
  permissions: [...r.permissions],
  isSystem: r.isSystem,
});

usersRouter.get("/roles", async (_req, res) => {
  const rows = await db.orm.public.AdminRole.orderBy((r) => r.createdAt.asc()).all();
  // The system role first, so it heads the list as it does in the panel.
  rows.sort((a, b) => Number(b.isSystem) - Number(a.isSystem));
  res.json(rows.map(toRole));
});

const roleInput = z.object({
  name: z.string().trim().min(2, "Name the role.").max(60),
  description: z.string().trim().max(300).default(""),
  permissions: z.array(z.enum(PERMISSIONS)).min(1, "Grant at least one module."),
});

async function assertRoleName(name: string, exceptId?: string) {
  const other = await db.orm.public.AdminRole.where({ name }).first();
  if (other && other.id !== exceptId) throw conflict("A role with this name exists.", { name: "A role with this name exists." });
}

usersRouter.post("/roles", requirePermission("settings"), async (req, res) => {
  const body = parse(roleInput, req.body);
  await assertRoleName(body.name);
  const role = await db.orm.public.AdminRole.create({
    name: body.name,
    description: body.description || null,
    permissions: [...new Set(body.permissions)],
  });
  await audit(req, "settings", "Created role", role.name);
  res.status(201).json(toRole(role));
});

usersRouter.put("/roles/:id", requirePermission("settings"), async (req, res) => {
  const id = idParam(req.params.id, "Role");
  const body = parse(roleInput, req.body);
  const existing = await db.orm.public.AdminRole.where({ id }).first();
  if (!existing) throw notFound("Role");
  if (existing.isSystem) throw forbidden("System roles can't be changed.");
  await assertRoleName(body.name, id);
  const role = await db.orm.public.AdminRole.where({ id }).update({
    name: body.name,
    description: body.description || null,
    permissions: [...new Set(body.permissions)],
  });
  await audit(req, "settings", "Updated role", role!.name);
  res.json(toRole(role!));
});

usersRouter.delete("/roles/:id", requirePermission("settings"), async (req, res) => {
  const id = idParam(req.params.id, "Role");
  const role = await db.orm.public.AdminRole.where({ id }).first();
  if (!role) throw notFound("Role");
  if (role.isSystem) throw forbidden("System roles can't be deleted.");
  const { holders } = await db.orm.public.Admin.where({ roleId: id })
    .where((a) => a.deletedAt.isNull())
    .aggregate((a) => ({ holders: a.count() }));
  if (holders) throw conflict("Move the staff on this role to another role first.");
  await db.orm.public.AdminRole.where({ id }).delete();
  await audit(req, "settings", "Deleted role", role.name);
  res.status(204).end();
});
