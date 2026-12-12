import { badRequest } from "../../lib/errors.js";
import { slugify } from "../../lib/format.js";
import { db } from "../../prisma/db.js";

export async function referenceData() {
  const [categories, cities, amenities] = await Promise.all([
    db.orm.public.PropertyCategory.where({ isActive: true }).orderBy((c) => c.sortOrder.asc()).all(),
    db.orm.public.City.where({ isActive: true })
      .orderBy((c) => c.sortOrder.asc())
      .include("localities", (l) => l.where({ isActive: true }).orderBy((x) => x.name.asc()))
      .all(),
    db.orm.public.Amenity.where({ isActive: true }).orderBy((a) => a.sortOrder.asc()).all(),
  ]);
  return {
    categories: categories.map((c) => ({ slug: c.slug, name: c.name })),
    cities: cities.map((c) => ({ name: c.name, localities: c.localities.map((l) => l.name) })),
    amenities: amenities.map((a) => a.name),
  };
}

export async function categoryBySlug(slug: string) {
  const category = await db.orm.public.PropertyCategory.where({ slug, isActive: true }).first();
  if (!category) throw badRequest("Choose a property category.", { category: "Choose a property category." });
  return category;
}

export async function cityByName(name: string) {
  const city = await db.orm.public.City.where({ name, isActive: true }).first();
  if (!city) throw badRequest("Choose a city from the list.", { city: "Choose a city from the list." });
  return city;
}

/** Sellers type localities freely; new ones are added under their city. */
export async function localityIdFor(cityId: string, name: string) {
  const trimmed = name.trim();
  if (!trimmed) return null;
  const slug = slugify(trimmed);
  const existing = await db.orm.public.Locality.where({ cityId, slug }).first();
  if (existing) return existing.id;
  try {
    return (await db.orm.public.Locality.create({ cityId, name: trimmed, slug })).id;
  } catch (error) {
    // Another request created it first.
    const raced = await db.orm.public.Locality.where({ cityId, slug }).first();
    if (raced) return raced.id;
    throw error;
  }
}

export async function amenityIds(names: string[]) {
  if (!names.length) return [];
  const rows = await db.orm.public.Amenity.where((a) => a.name.in(names)).all();
  const unknown = names.filter((n) => !rows.some((r) => r.name === n));
  if (unknown.length) throw badRequest(`Unknown amenity: ${unknown[0]}`, { amenities: `Unknown amenity: ${unknown[0]}` });
  return rows.map((r) => r.id);
}

/** Keeps only slugs of active categories, in the order given. */
export async function categorySlugs(slugs: string[]) {
  const unique = [...new Set(slugs)];
  if (!unique.length) return [];
  const rows = await db.orm.public.PropertyCategory.where({ isActive: true })
    .where((c) => c.slug.in(unique))
    .all();
  return unique.filter((slug) => rows.some((r) => r.slug === slug));
}
