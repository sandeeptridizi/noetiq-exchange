import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { Router } from "express";
import { z } from "zod";
import { badRequest, conflict, forbidden, notFound } from "../../lib/errors.js";
import { iso } from "../../lib/format.js";
import { notifySeller } from "../../lib/notify.js";
import { email, idParam, parse, phone } from "../../lib/validate.js";
import { adminOf, requirePermission } from "../../middleware/auth.js";
import { db } from "../../prisma/db.js";
import { PERMISSIONS, superAdminRoleId, toAdminUser } from "./profile.js";
import { audit, isoOr } from "./shared.js";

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
  return toSeller(row);
}

usersRouter.get("/sellers", async (_req, res) => {
  const rows = await sellerQuery()
    .orderBy((s) => s.createdAt.desc())
    .all();
  res.json(rows.map(toSeller));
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

usersRouter.get("/buyers", async (_req, res) => {
  const rows = await buyerQuery()
    .orderBy((b) => b.createdAt.desc())
    .all();
  res.json(rows.map(toBuyer));
});

usersRouter.patch("/buyers/:id", requirePermission("users"), async (req, res) => {
  const id = idParam(req.params.id, "Buyer");
  const body = parse(z.object({ status: accountStatus }), req.body);
  const buyer = await db.orm.public.Buyer.where({ id }).update({ status: body.status });
  if (!buyer) throw notFound("Buyer");
  await audit(req, "users", `Set buyer ${body.status.replace("_", " ")}`, buyer.name ?? buyer.phone);
  const row = await buyerQuery().where({ id }).first();
  res.json(toBuyer(row!));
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
