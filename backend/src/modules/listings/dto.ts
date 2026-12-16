import { iso, num } from "../../lib/format.js";
import { db } from "../../prisma/db.js";

export interface ListingSpecs {
  floor?: string;
  highlights?: string[];
  securityDepositMonths?: number;
  preLeased?: { monthlyRent: number; leaseYears: number; lockInYears: number };
}

/** A seller's live (not deleted) listings with everything the panel shows. */
export const sellerListings = (sellerId: string) =>
  db.orm.public.Property.where({ sellerId })
    .where((p) => p.deletedAt.isNull())
    .include("category")
    .include("city")
    .include("locality")
    .include("project")
    .include("media", (m) => m.orderBy((x) => x.sortOrder.asc()))
    .include("amenities", (a) => a.include("amenity"))
    .include("promotions", (p) => p.where({ isActive: true }).orderBy((x) => x.endsAt.desc()))
    .include("dailyStats", (d) => d.sum("contactViews"));

export type ListingRow = NonNullable<Awaited<ReturnType<ReturnType<typeof sellerListings>["first"]>>>;

export function toListing(p: ListingRow) {
  const specs = (p.specifications ?? {}) as ListingSpecs;
  const images = p.media.filter((m) => m.type === "image");
  const promotion = p.promotions.find((x) => x.endsAt > new Date());
  const isLand = p.category.slug === "land";
  return {
    id: p.id,
    code: p.listingCode,
    title: p.title,
    category: p.category.slug,
    transaction: p.transactionType,
    price: num(p.price) ?? 0,
    negotiable: p.isPriceNegotiable,
    areaSqft: num(isLand ? p.plotArea : p.superBuiltUpArea) ?? 0,
    carpetSqft: num(p.carpetArea) ?? 0,
    city: p.city.name,
    locality: p.locality?.name ?? "",
    address: p.addressLine ?? "",
    landmark: p.landmark ?? undefined,
    projectId: p.projectId ?? undefined,
    projectName: p.project?.name,
    images: images.map((m) => m.url),
    videoUrl: p.media.find((m) => m.type === "video")?.url,
    files: p.media
      .filter((m) => m.type === "brochure" || m.type === "floor_plan" || m.type === "document")
      .map((m) => ({
        id: m.id,
        name: m.caption ?? "file",
        sizeKb: Math.round((m.sizeBytes ?? 0) / 1024),
        kind: m.type as "brochure" | "floor_plan" | "document",
        url: m.url,
      })),
    furnishing: p.furnishing ?? "bare_shell",
    possession: p.possessionStatus ?? "ready_to_move",
    possessionDate: p.possessionDate ?? undefined,
    floor: specs.floor ?? "",
    totalFloors: p.totalFloors ?? 0,
    parking: p.parkingSpaces ?? 0,
    ageYears: p.propertyAgeYears ?? 0,
    ownership: p.ownershipType ?? "freehold",
    maintenancePerSqft: num(p.maintenanceCharges),
    securityDepositMonths: specs.securityDepositMonths,
    lockInMonths: p.lockInPeriodMonths ?? undefined,
    preLeased: p.isPreLeased
      ? {
          tenant: p.currentTenant ?? "",
          monthlyRent: specs.preLeased?.monthlyRent ?? 0,
          leaseYears: specs.preLeased?.leaseYears ?? 0,
          lockInYears: specs.preLeased?.lockInYears ?? 0,
        }
      : undefined,
    amenities: p.amenities.map((a) => a.amenity.name),
    highlights: specs.highlights ?? [],
    description: p.description ?? "",
    status: p.status,
    availability: p.availability,
    promotion: promotion ? { type: promotion.type, until: iso(promotion.endsAt)! } : undefined,
    rejectionReason: p.rejectionReason ?? undefined,
    createdAt: iso(p.createdAt)!,
    updatedAt: iso(p.updatedAt)!,
    expiresAt: iso(p.expiresAt),
    stats: {
      views: p.viewCount,
      contactViews: p.dailyStats ?? 0,
      enquiries: p.enquiryCount,
      shortlists: p.shortlistCount,
    },
  };
}
