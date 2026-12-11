import { notFound } from "../../lib/errors.js";
import { iso } from "../../lib/format.js";
import { db } from "../../prisma/db.js";

export interface SellerPreferences {
  operatingCities?: string[];
  specialisations?: string[];
  notifyEmail?: boolean;
  notifySms?: boolean;
  notifyWhatsapp?: boolean;
  leadDigest?: "instant" | "daily" | "off";
}

export const preferencesOf = (value: unknown) => (value ?? {}) as SellerPreferences;

export async function sellerProfile(sellerId: string) {
  const seller = await db.orm.public.Seller.where({ id: sellerId })
    .include("city")
    .include("documents", (d) => d.orderBy((x) => x.createdAt.asc()))
    .first();
  if (!seller) throw notFound("Account");

  const prefs = preferencesOf(seller.preferences);
  const verification =
    seller.verificationStatus === "pending" && seller.documents.length === 0
      ? "not_submitted"
      : seller.verificationStatus;

  return {
    id: seller.id,
    name: seller.name,
    email: seller.email ?? "",
    phone: seller.phone,
    sellerType: seller.sellerType,
    designation: seller.designation ?? undefined,
    company: seller.companyName ?? undefined,
    website: seller.website ?? undefined,
    about: seller.about ?? undefined,
    city: seller.city?.name ?? "",
    address: seller.addressLine ?? undefined,
    gstin: seller.gstNumber ?? undefined,
    pan: seller.panNumber ?? undefined,
    reraId: seller.reraNumber ?? undefined,
    yearsInBusiness: seller.yearEstablished ? new Date().getFullYear() - seller.yearEstablished : undefined,
    operatingCities: prefs.operatingCities ?? [],
    specialisations: prefs.specialisations ?? [],
    logo: seller.logoUrl ?? undefined,
    verification,
    documents: seller.documents.map((d) => ({
      kind: d.documentType,
      fileName: d.fileName,
      status: d.verificationStatus,
      note: d.remarks ?? undefined,
    })),
    notifyEmail: prefs.notifyEmail ?? true,
    notifySms: prefs.notifySms ?? true,
    notifyWhatsapp: prefs.notifyWhatsapp ?? true,
    leadDigest: prefs.leadDigest ?? "instant",
    memberSince: iso(seller.createdAt)!,
    hasPassword: Boolean(seller.passwordHash),
  };
}
