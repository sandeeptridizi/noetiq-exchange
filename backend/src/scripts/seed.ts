/** Reference data and plans. Safe to run repeatedly: existing rows are left alone. */
import { slugify } from "../lib/format.js";
import { db } from "../prisma/db.js";

const CATEGORIES = [
  ["office", "Office Space"],
  ["retail", "Retail Shop"],
  ["warehouse", "Warehouse"],
  ["industrial", "Industrial Shed"],
  ["land", "Commercial Land"],
  ["coworking", "Co-working"],
  ["showroom", "Showroom"],
  ["hospitality", "Hotel & Hospitality"],
] as const;

const CITIES: [city: string, state: string, localities: string[]][] = [
  ["Hyderabad", "Telangana", ["HITEC City", "Gachibowli", "Madhapur", "Kondapur", "Financial District", "Banjara Hills", "Jubilee Hills", "Shamshabad", "Uppal", "Kokapet"]],
  ["Bengaluru", "Karnataka", ["Whitefield", "Outer Ring Road", "Koramangala", "Electronic City", "Indiranagar", "MG Road", "Hebbal", "Hoskote"]],
  ["Mumbai", "Maharashtra", ["Bandra Kurla Complex", "Andheri East", "Lower Parel", "Powai", "Bhiwandi", "Navi Mumbai", "Goregaon"]],
  ["Pune", "Maharashtra", ["Hinjewadi", "Kharadi", "Baner", "Viman Nagar", "Chakan", "Magarpatta"]],
  ["Chennai", "Tamil Nadu", ["OMR", "Guindy", "Anna Salai", "Sriperumbudur", "Ambattur"]],
  ["Gurugram", "Haryana", ["Cyber City", "Golf Course Road", "Sohna Road", "Udyog Vihar", "Manesar"]],
  ["Noida", "Uttar Pradesh", ["Sector 62", "Sector 18", "Noida Expressway", "Sector 132"]],
  ["Delhi", "Delhi", ["Connaught Place", "Nehru Place", "Okhla", "Saket"]],
  ["Ahmedabad", "Gujarat", ["SG Highway", "Prahlad Nagar", "Sanand"]],
  ["Kolkata", "West Bengal", ["Salt Lake Sector V", "New Town", "Park Street"]],
];

const AMENITIES = [
  "Power backup", "Lift", "24x7 security", "CCTV", "Fire safety", "Visitor parking", "Cafeteria", "Conference room",
  "Central AC", "High-speed internet", "Reception", "Pantry", "Washrooms", "Loading dock", "Truck parking",
  "Grade A building", "Gym", "ATM", "Rainwater harvesting", "EV charging", "IGBC / LEED certified", "Food court",
];

const TIERS = [
  {
    key: "free", name: "Starter", tagline: "For owners trying the platform", monthly: 0, listings: 2, featured: 0, validity: 30,
    features: ["2 active listings", "Listing live for 30 days", "Buyer enquiries by email", "Basic listing stats"],
  },
  {
    key: "pro", name: "Professional", tagline: "For brokers and active owners", monthly: 2499, listings: 15, featured: 2, validity: 60,
    features: ["15 active listings", "Listing live for 60 days", "Instant SMS & WhatsApp lead alerts", "2 Featured boosts / month", "Lead CRM with follow-ups", "Verified seller badge"],
  },
  {
    key: "business", name: "Business", tagline: "For developers and agencies", monthly: 6999, listings: 60, featured: 8, validity: 90, popular: true,
    features: ["60 active listings", "Listing live for 90 days", "Projects & inventory management", "8 Featured boosts / month", "Lead assignment & reports", "Priority listing approval", "Dedicated relationship manager"],
  },
  {
    key: "enterprise", name: "Enterprise", tagline: "For large portfolios", monthly: 17999, listings: 250, featured: 30, validity: 120,
    features: ["250 active listings", "Listing live for 120 days", "Everything in Business", "30 Featured boosts / month", "Homepage project showcase", "API & CRM integration", "Custom invoicing"],
  },
];

const CYCLES = [
  { cycle: "monthly", months: 1, discount: 0 },
  { cycle: "quarterly", months: 3, discount: 0.1 },
  { cycle: "yearly", months: 12, discount: 0.2 },
] as const;

const BOOSTS = [
  { type: "featured", name: "Featured", days: 15, price: 999, reach: "Up to 3× more views", perks: ["Pinned above regular results in its locality", "“Featured” tag on the listing card"] },
  { type: "premium", name: "Premium", days: 30, price: 2499, reach: "Up to 6× more views", perks: ["Top slot in city search results", "Larger card with photo carousel", "Included in buyer email alerts"] },
  { type: "spotlight", name: "Spotlight", days: 30, price: 5999, reach: "Up to 10× more views", perks: ["Homepage “Spotlight” carousel", "Banner on matching search pages", "Weekly performance report"] },
] as const;

for (const [index, [slug, name]] of CATEGORIES.entries()) {
  if (!(await db.orm.public.PropertyCategory.where({ slug }).first())) {
    await db.orm.public.PropertyCategory.create({ slug, name, sortOrder: index });
  }
}

for (const [index, [cityName, stateName, localities]] of CITIES.entries()) {
  const state =
    (await db.orm.public.State.where({ slug: slugify(stateName) }).first()) ??
    (await db.orm.public.State.create({ name: stateName, slug: slugify(stateName) }));
  const city =
    (await db.orm.public.City.where({ slug: slugify(cityName) }).first()) ??
    (await db.orm.public.City.create({ stateId: state.id, name: cityName, slug: slugify(cityName), sortOrder: index }));
  for (const name of localities) {
    if (!(await db.orm.public.Locality.where({ cityId: city.id, slug: slugify(name) }).first())) {
      await db.orm.public.Locality.create({ cityId: city.id, name, slug: slugify(name) });
    }
  }
}

for (const [index, name] of AMENITIES.entries()) {
  if (!(await db.orm.public.Amenity.where({ slug: slugify(name) }).first())) {
    await db.orm.public.Amenity.create({ name, slug: slugify(name), sortOrder: index });
  }
}

for (const [index, tier] of TIERS.entries()) {
  for (const { cycle, months, discount } of CYCLES) {
    // The free tier has one term only.
    if (tier.monthly === 0 && cycle !== "monthly") continue;
    const slug = `${tier.key}-${cycle}`;
    if (await db.orm.public.Plan.where({ slug }).first()) continue;
    await db.orm.public.Plan.create({
      slug,
      name: tier.name,
      type: "subscription",
      description: tier.tagline,
      price: Math.round(tier.monthly * months * (1 - discount)).toFixed(2),
      billingCycle: cycle,
      durationDays: months * 30,
      listingLimit: tier.listings,
      featuredListingLimit: tier.featured,
      listingValidityDays: tier.validity,
      features: tier.features,
      isPopular: tier.popular ?? false,
      sortOrder: index,
    });
  }
}

for (const [index, boost] of BOOSTS.entries()) {
  const slug = `boost-${boost.type}`;
  if (await db.orm.public.Plan.where({ slug }).first()) continue;
  await db.orm.public.Plan.create({
    slug,
    name: boost.name,
    type: "promotion",
    description: boost.reach,
    price: boost.price.toFixed(2),
    billingCycle: "one_time",
    durationDays: boost.days,
    promotionType: boost.type,
    features: [...boost.perks],
    sortOrder: index,
  });
}

for (const [code, value, description] of [
  ["NOETIQ10", 10, "10% off launch offer"],
  ["WELCOME20", 20, "20% off first purchase"],
] as const) {
  if (await db.orm.public.Coupon.where({ code }).first()) continue;
  await db.orm.public.Coupon.create({
    code,
    description,
    discountType: "percentage",
    discountValue: value.toFixed(2),
    applicableItemTypes: [],
    validFrom: new Date(),
    perSellerLimit: code === "WELCOME20" ? 1 : null,
  });
}

console.log("Seed complete.");
await db.close();
