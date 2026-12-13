import bcrypt from "bcryptjs";
import { Router } from "express";
import { z } from "zod";
import { badRequest, conflict, notFound } from "../../lib/errors.js";
import { notifyStaff } from "../../lib/notify.js";
import { email, idParam, parse, password } from "../../lib/validate.js";
import { sellerOf } from "../../middleware/auth.js";
import { db } from "../../prisma/db.js";
import { cityByName } from "../meta/service.js";
import { singleFile, storeFile } from "../uploads/storage.js";
import { preferencesOf, sellerProfile } from "./service.js";

export const profileRouter = Router();

// Empty strings clear a field.
const optional = <T extends z.ZodType>(schema: T) =>
  z.union([z.literal(""), schema]).nullish().transform((v) => (v === "" ? null : v));

const updateSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name.").max(100).optional(),
  email: email.optional(),
  designation: optional(z.string().trim().max(80)),
  company: optional(z.string().trim().max(150)),
  website: optional(z.url({ protocol: /^https?$/, error: "Start with https://" }).max(200)),
  about: optional(z.string().trim().max(600)),
  city: z.string().optional(),
  address: optional(z.string().trim().max(300)),
  gstin: optional(z.string().regex(/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, "GSTIN should be 15 characters.")),
  pan: optional(z.string().regex(/^[A-Z]{5}\d{4}[A-Z]$/, "PAN should look like AAKCM4821R.")),
  reraId: optional(z.string().trim().max(50)),
  yearsInBusiness: z.number().int().min(0).max(200).nullish(),
  operatingCities: z.array(z.string().max(60)).max(30).optional(),
  specialisations: z.array(z.string().max(40)).max(20).optional(),
  notifyEmail: z.boolean().optional(),
  notifySms: z.boolean().optional(),
  notifyWhatsapp: z.boolean().optional(),
  leadDigest: z.enum(["instant", "daily", "off"]).optional(),
});

profileRouter.get("/", async (req, res) => {
  res.json(await sellerProfile(sellerOf(req).sellerId));
});

profileRouter.patch("/", async (req, res) => {
  const { sellerId } = sellerOf(req);
  const body = parse(updateSchema, req.body);
  // A key that was not sent must stay untouched, even though `optional` maps it to undefined.
  const sent = (key: keyof typeof body) => Object.hasOwn(req.body ?? {}, key);

  const current = await db.orm.public.Seller.where({ id: sellerId }).first();
  if (!current) throw notFound("Account");

  if (body.email && body.email !== current.email) {
    const taken = await db.orm.public.Seller.where({ email: body.email }).first();
    if (taken) throw conflict("That email is already in use.", { email: "That email is already in use." });
  }

  const preferences = { ...preferencesOf(current.preferences) };
  for (const key of ["operatingCities", "specialisations", "notifyEmail", "notifySms", "notifyWhatsapp", "leadDigest"] as const) {
    if (body[key] !== undefined) (preferences as Record<string, unknown>)[key] = body[key];
  }

  await db.orm.public.Seller.where({ id: sellerId }).update({
    preferences,
    ...(body.name ? { name: body.name } : {}),
    ...(body.email ? { email: body.email, ...(body.email !== current.email ? { emailVerifiedAt: null } : {}) } : {}),
    ...(body.city ? { cityId: (await cityByName(body.city)).id } : {}),
    ...(sent("designation") ? { designation: body.designation ?? null } : {}),
    ...(sent("company") ? { companyName: body.company ?? null } : {}),
    ...(sent("website") ? { website: body.website ?? null } : {}),
    ...(sent("about") ? { about: body.about ?? null } : {}),
    ...(sent("address") ? { addressLine: body.address ?? null } : {}),
    ...(sent("gstin") ? { gstNumber: body.gstin ?? null } : {}),
    ...(sent("pan") ? { panNumber: body.pan ?? null } : {}),
    ...(sent("reraId") ? { reraNumber: body.reraId ?? null } : {}),
    ...(sent("yearsInBusiness")
      ? { yearEstablished: body.yearsInBusiness ? new Date().getFullYear() - body.yearsInBusiness : null }
      : {}),
  });

  res.json(await sellerProfile(sellerId));
});

const documentKind = z.enum(["pan", "gst", "rera", "id_proof", "address_proof", "company_reg"]);

profileRouter.post("/documents", singleFile, async (req, res) => {
  const { sellerId } = sellerOf(req);
  const kind = parse(documentKind, req.body?.kind);
  const existing = await db.orm.public.SellerDocument.where({ sellerId, documentType: kind }).first();
  if (existing?.verificationStatus === "verified") throw badRequest("This document is already verified.");

  const file = await storeFile(req.file, { sellerId, visibility: "private" });
  const data = {
    fileName: file.name,
    storageKey: file.storageKey,
    mimeType: file.mimeType,
    verificationStatus: "pending" as const,
    remarks: null,
    reviewedAt: null,
    reviewedById: null,
    reviewedByType: null,
  };
  if (existing) await db.orm.public.SellerDocument.where({ id: existing.id }).update(data);
  else await db.orm.public.SellerDocument.create({ sellerId, documentType: kind, ...data });

  // A verified seller stays verified while an extra document is reviewed.
  await db.orm.public.Seller.where({ id: sellerId, verificationStatus: "rejected" }).updateAll({
    verificationStatus: "pending",
    rejectionReason: null,
  });
  const profile = await sellerProfile(sellerId);
  void notifyStaff("users", { kind: "kyc", title: "New KYC document", body: `${profile.company ?? profile.name} uploaded a ${kind.replace("_", " ")} document.`, href: "/verifications" });
  res.status(201).json(profile);
});

profileRouter.post("/password", async (req, res) => {
  const { sellerId, sessionId } = sellerOf(req);
  const body = parse(z.object({ current: z.string().max(72).optional(), next: password }), req.body);
  const seller = await db.orm.public.Seller.where({ id: sellerId }).first();
  if (!seller) throw notFound("Account");

  if (seller.passwordHash && !(await bcrypt.compare(body.current ?? "", seller.passwordHash))) {
    throw badRequest("Your current password is incorrect.", { current: "Your current password is incorrect." });
  }

  await db.transaction(async (tx) => {
    await tx.orm.public.Seller.where({ id: sellerId }).update({ passwordHash: await bcrypt.hash(body.next, 12) });
    await tx.orm.public.Session.where({ accountType: "seller", accountId: sellerId })
      .where((s) => s.id.neq(sessionId))
      .where((s) => s.revokedAt.isNull())
      .updateAll({ revokedAt: new Date() });
  });
  res.status(204).end();
});

profileRouter.get("/sessions", async (req, res) => {
  const { sellerId, sessionId } = sellerOf(req);
  const sessions = await db.orm.public.Session.where({ accountType: "seller", accountId: sellerId })
    .where((s) => s.revokedAt.isNull())
    .where((s) => s.expiresAt.gt(new Date()))
    .orderBy((s) => s.createdAt.desc())
    .limit(20)
    .all();
  res.json(
    sessions.map((s) => ({
      id: s.id,
      userAgent: s.userAgent ?? "",
      createdAt: s.createdAt.toISOString(),
      current: s.id === sessionId,
    })),
  );
});

profileRouter.delete("/sessions/:id", async (req, res) => {
  const { sellerId } = sellerOf(req);
  const id = idParam(req.params["id"], "Session");
  const updated = await db.orm.public.Session.where({ id, accountType: "seller", accountId: sellerId }).update({
    revokedAt: new Date(),
  });
  if (!updated) throw notFound("Session");
  res.status(204).end();
});
