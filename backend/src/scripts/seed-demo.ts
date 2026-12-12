/**
 * Sample sellers, projects and published listings so the buyer site has
 * something to show in development and demos. Not for production.
 *   pnpm db:seed:demo            add what is missing (safe to repeat)
 *   pnpm db:seed:demo --remove   delete everything this script created
 * Demo sellers are the accounts whose email ends in @demo.noetiq.test.
 * Run `pnpm db:seed` first: it creates the categories, cities and amenities.
 */
import { addDays, money, slugify } from "../lib/format.js";
import { localityIdFor } from "../modules/meta/service.js";
import { db } from "../prisma/db.js";
import { type DemoPoster, PROJECTS, PROPERTIES } from "./demo/listings.js";

const DEMO_DOMAIN = "@demo.noetiq.test";

/** Sample amenity names that match one in the reference list under another name. */
const AMENITY_ALIASES: Record<string, string> = {
  "high-speed lifts": "Lift",
  "igbc green building": "IGBC / LEED certified",
  "ample parking": "Visitor parking",
  "truck docking": "Loading dock",
  "fire hydrant": "Fire safety",
  "high-speed wi-fi": "High-speed internet",
  "meeting rooms": "Conference room",
};

const FURNISHING = { "Bare shell": "bare_shell", "Warm shell": "warm_shell", "Fully furnished": "fully_furnished" } as const;
const POSSESSION = { "Ready to move": "ready_to_move", "Under construction": "under_construction" } as const;
const SELLER_TYPE = { Owner: "owner", Broker: "broker", Developer: "developer" } as const;

const demoSellers = () => db.orm.public.Seller.where((s) => s.email.like(`%${DEMO_DOMAIN}`));

async function remove() {
  const sellers = await demoSellers().all();
  const ids = sellers.map((s) => s.id);
  if (!ids.length) return console.log("No demo data found.");
  await db.orm.public.Lead.where((l) => l.sellerId.in(ids)).deleteAll();
  await db.orm.public.Property.where((p) => p.sellerId.in(ids)).deleteAll();
  await db.orm.public.Project.where((p) => p.sellerId.in(ids)).deleteAll();
  await db.orm.public.Notification.where({ recipientType: "seller" })
    .where((n) => n.recipientId.in(ids))
    .deleteAll();
  await db.orm.public.Session.where({ accountType: "seller" })
    .where((s) => s.accountId.in(ids))
    .deleteAll();
  await db.orm.public.Seller.where((s) => s.id.in(ids)).deleteAll();
  console.log(`Removed ${ids.length} demo sellers with their projects, listings and leads.`);
}

async function sellerFor(poster: DemoPoster, index: number, cityId: string) {
  const email = `${poster.id.toLowerCase()}${DEMO_DOMAIN}`;
  const existing = await db.orm.public.Seller.where({ email }).first();
  if (existing) return existing;
  return db.orm.public.Seller.create({
    name: poster.name,
    email,
    // Reserved for demo accounts; in development they can log in to the seller panel by OTP.
    phone: `90000001${String(index + 1).padStart(2, "0")}`,
    sellerType: SELLER_TYPE[poster.type],
    companyName: poster.company ?? null,
    slug: `demo-${slugify(poster.company ?? poster.name)}`,
    cityId,
    verificationStatus: poster.verified ? "verified" : "pending",
    verifiedAt: poster.verified ? new Date() : null,
    phoneVerifiedAt: new Date(),
    createdAt: new Date(poster.memberSince),
    preferences: { operatingCities: [], specialisations: [] },
  });
}

async function seed() {
  const [categories, cities, amenities] = await Promise.all([
    db.orm.public.PropertyCategory.all(),
    db.orm.public.City.all(),
    db.orm.public.Amenity.all(),
  ]);
  if (!categories.length || !cities.length) throw new Error("Run `pnpm db:seed` first.");
  const category = (slug: string) => categories.find((c) => c.slug === slug)!;
  const city = (name: string) => {
    const found = cities.find((c) => c.name === name);
    if (!found) throw new Error(`City missing from reference data: ${name}`);
    return found;
  };
  const amenityId = (name: string) => {
    const wanted = (AMENITY_ALIASES[name.toLowerCase()] ?? name).toLowerCase();
    return amenities.find((a) => a.name.toLowerCase() === wanted)?.id;
  };

  const posters = [...new Map(PROPERTIES.map((p) => [p.poster.id, p.poster])).values()];
  const sellers = new Map<string, Awaited<ReturnType<typeof sellerFor>>>();
  for (const [index, poster] of posters.entries()) {
    const home = PROPERTIES.find((p) => p.poster.id === poster.id)!.city;
    sellers.set(poster.id, await sellerFor(poster, index, city(home).id));
  }

  const projects = new Map<string, string>();
  for (const sample of PROJECTS) {
    const seller = [...sellers.values()].find((s) => s.companyName === sample.developer);
    if (!seller) continue;
    const slug = `demo-${slugify(sample.name)}`;
    const existing = await db.orm.public.Project.where({ slug }).first();
    if (existing) {
      projects.set(sample.name, existing.id);
      continue;
    }
    const [locality = "", cityName = ""] = sample.locality.split(", ");
    const ready = sample.status === "Ready to move";
    const created = await db.orm.public.Project.create({
      sellerId: seller.id,
      categoryId: category("office").id,
      name: sample.name,
      slug,
      description: sample.units,
      stage: ready ? "ready_to_move" : "under_construction",
      status: "published",
      reraNumber: `DEMO/${sample.id}`,
      cityId: city(cityName).id,
      localityId: await localityIdFor(city(cityName).id, locality),
      priceFrom: money(sample.priceFrom),
      possessionDate: ready ? null : "2027-12-01",
      verificationStatus: "verified",
      approvedAt: new Date(),
      publishedAt: new Date(),
      specifications: { unitMix: sample.units },
    });
    await db.orm.public.ProjectMedia.create({ projectId: created.id, type: "image", url: sample.image!, isCover: true });
    projects.set(sample.name, created.id);
  }

  let added = 0;
  for (const sample of PROPERTIES) {
    if (await db.orm.public.Property.where({ listingCode: sample.id }).first()) continue;
    const seller = sellers.get(sample.poster.id)!;
    const where = city(sample.city);
    const isLand = sample.category === "land";
    const isSale = sample.transaction === "buy";
    const floorNumber = Number.parseInt(sample.floor, 10);
    const postedOn = new Date(sample.postedOn);

    const property = await db.orm.public.Property.create({
      listingCode: sample.id,
      sellerId: seller.id,
      projectId: (sample.projectName && projects.get(sample.projectName)) || null,
      categoryId: category(sample.category).id,
      title: sample.title,
      slug: `${slugify(sample.title)}-${sample.id.toLowerCase()}`,
      description: sample.description,
      transactionType: sample.transaction === "buy" ? "sale" : sample.transaction,
      status: "published",
      price: money(sample.price),
      pricingBasis: isSale ? "total" : "per_month",
      carpetArea: sample.carpetSqft ? money(sample.carpetSqft) : null,
      superBuiltUpArea: isLand ? null : money(sample.areaSqft),
      plotArea: isLand ? money(sample.areaSqft) : null,
      floorNumber: Number.isNaN(floorNumber) ? null : floorNumber,
      totalFloors: sample.totalFloors || null,
      parkingSpaces: sample.parking,
      propertyAgeYears: sample.ageYears,
      furnishing: FURNISHING[sample.furnishing],
      possessionStatus: POSSESSION[sample.possession],
      possessionDate: sample.possessionDate ?? null,
      ownershipType: "freehold",
      maintenanceCharges: sample.maintenancePerSqft != null ? money(sample.maintenancePerSqft) : null,
      securityDeposit:
        !isSale && sample.securityDepositMonths != null ? money(sample.securityDepositMonths * sample.price) : null,
      lockInPeriodMonths: sample.lockInMonths ?? null,
      isPreLeased: Boolean(sample.preLeased),
      currentTenant: sample.preLeased?.tenant ?? null,
      expectedRentalYield: sample.preLeased ? sample.preLeased.roi.toFixed(2) : null,
      specifications: {
        floor: sample.floor,
        highlights: sample.highlights,
        ...(sample.securityDepositMonths != null ? { securityDepositMonths: sample.securityDepositMonths } : {}),
        ...(sample.preLeased
          ? {
              preLeased: {
                monthlyRent: sample.preLeased.monthlyRent,
                leaseYears: sample.preLeased.leaseYears,
                lockInYears: sample.preLeased.lockInYears,
              },
            }
          : {}),
      },
      cityId: where.id,
      localityId: await localityIdFor(where.id, sample.locality.split(",")[0]!),
      addressLine: sample.address,
      isFeatured: sample.featured,
      featuredUntil: sample.featured ? addDays(60) : null,
      verificationStatus: sample.verified ? "verified" : "pending",
      submittedAt: postedOn,
      approvedAt: postedOn,
      publishedAt: postedOn,
      expiresAt: addDays(180),
      viewCount: sample.views,
    });

    for (const [index, url] of sample.images.entries()) {
      await db.orm.public.PropertyMedia.create({ propertyId: property.id, type: "image", url, sortOrder: index, isCover: index === 0 });
    }
    const amenityIds = new Set(sample.amenities.map(amenityId).filter((id) => id != null));
    for (const id of amenityIds) await db.orm.public.PropertyAmenity.create({ propertyId: property.id, amenityId: id });
    added++;
  }
  console.log(`Demo data ready: ${sellers.size} sellers, ${projects.size} projects, ${added} new listings.`);
}

try {
  await (process.argv.includes("--remove") ? remove() : seed());
} finally {
  await db.close();
}
