import { type Request, Router } from "express";
import { z } from "zod";
import { badRequest, conflict, notFound } from "../../lib/errors.js";
import { slugify } from "../../lib/format.js";
import { idParam, parse } from "../../lib/validate.js";
import { requirePermission } from "../../middleware/auth.js";
import { db } from "../../prisma/db.js";
import { audit, getSetting, putSetting } from "./shared.js";

/** Categories, amenities, cities and localities. Reads are open to all staff; writes need "catalog". */
export const catalogRouter = Router();

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Flags the schema has no column for are kept as id lists in site settings. */
const HOME_CATEGORIES = "home.categoryIds";
const POPULAR_LOCALITIES = "catalog.popularLocalityIds";

async function idList(key: string) {
  const value = await getSetting<unknown>(key, []);
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

async function setMember(key: string, id: string, member: boolean) {
  const ids = await idList(key);
  if (ids.includes(id) === member) return;
  await putSetting(key, member ? [...ids, id] : ids.filter((x) => x !== id));
}

/* ---------------- Listing counts ---------------- */

/**
 * Listings (not deleted) per category, city and locality, by id, for the
 * catalog pages. A listing counts under its category and its subcategory.
 */
catalogRouter.get("/catalog/listing-counts", async (_req, res) => {
  const live = () => db.orm.public.Property.where((p) => p.deletedAt.isNull());
  const [byCategory, bySubCategory, byCity, byLocality] = await Promise.all([
    live()
      .groupBy("categoryId")
      .aggregate((a) => ({ n: a.count() })),
    live()
      .where((p) => p.subCategoryId.isNotNull())
      .groupBy("subCategoryId")
      .aggregate((a) => ({ n: a.count() })),
    live()
      .groupBy("cityId")
      .aggregate((a) => ({ n: a.count() })),
    live()
      .where((p) => p.localityId.isNotNull())
      .groupBy("localityId")
      .aggregate((a) => ({ n: a.count() })),
  ]);
  const categories: Record<string, number> = {};
  for (const r of byCategory) categories[r.categoryId] = r.n;
  for (const r of bySubCategory) {
    if (r.subCategoryId) categories[r.subCategoryId] = (categories[r.subCategoryId] ?? 0) + r.n;
  }
  const cities: Record<string, number> = {};
  for (const r of byCity) cities[r.cityId] = r.n;
  const localities: Record<string, number> = {};
  for (const r of byLocality) if (r.localityId) localities[r.localityId] = r.n;
  res.json({ categories, cities, localities });
});

/* ---------------- Categories ---------------- */

const categoryQuery = () =>
  db.orm.public.PropertyCategory.include("attributes", (a) => a.orderBy((x) => x.sortOrder.asc()));

type CategoryRow = NonNullable<Awaited<ReturnType<ReturnType<typeof categoryQuery>["first"]>>>;

const toCategory = (c: CategoryRow, home: string[]) => ({
  id: c.id,
  name: c.name,
  slug: c.slug,
  parentId: c.parentId ?? undefined,
  description: c.description ?? "",
  attributes: c.attributes.map((a) => a.label),
  active: c.isActive,
  showOnHome: home.includes(c.id),
  sortOrder: c.sortOrder,
});

async function categoryById(id: string) {
  const [row, home] = await Promise.all([
    categoryQuery().where({ id }).first(),
    idList(HOME_CATEGORIES),
  ]);
  if (!row) throw notFound("Category");
  return toCategory(row, home);
}

catalogRouter.get("/categories", async (_req, res) => {
  const [rows, home] = await Promise.all([
    categoryQuery()
      .orderBy([(c) => c.sortOrder.asc(), (c) => c.name.asc()])
      .all(),
    idList(HOME_CATEGORIES),
  ]);
  res.json(rows.map((c) => toCategory(c, home)));
});

const categoryInput = z.object({
  name: z.string().trim().min(2, "Name the category.").max(80),
  slug: z.string().trim().max(60).default(""),
  parentId: z.uuid("Choose a parent category.").nullish(),
  description: z.string().trim().max(500).default(""),
  attributes: z.array(z.string().trim().min(1).max(60)).max(40).default([]),
  active: z.boolean().default(true),
  showOnHome: z.boolean().default(false),
  sortOrder: z.number().int().min(0).max(10_000).default(0),
});

/**
 * Attributes are edited as a list of labels. Rows whose label stays keep their
 * key (filters and stored specs refer to it); new labels get a fresh key.
 */
async function syncAttributes(tx: Tx, categoryId: string, labels: string[]) {
  const existing = await tx.orm.public.CategoryAttribute.where({ categoryId }).all();
  const removed = existing.filter((a) => !labels.includes(a.label)).map((a) => a.id);
  if (removed.length) {
    await tx.orm.public.CategoryAttribute.where({ categoryId })
      .where((a) => a.id.in(removed))
      .deleteAll();
  }
  const keys = new Set(existing.filter((a) => labels.includes(a.label)).map((a) => a.key));
  for (const [sortOrder, label] of labels.entries()) {
    const kept = existing.find((a) => a.label === label);
    if (kept) {
      if (kept.sortOrder !== sortOrder)
        await tx.orm.public.CategoryAttribute.where({ id: kept.id }).update({ sortOrder });
      continue;
    }
    const base = slugify(label).replace(/-/g, "_");
    let key = base;
    for (let n = 2; keys.has(key); n++) key = `${base}_${n}`;
    keys.add(key);
    await tx.orm.public.CategoryAttribute.create({
      categoryId,
      key,
      label,
      dataType: "text",
      options: [],
      sortOrder,
    });
  }
}

async function saveCategory(req: Request, id: string | null) {
  const body = parse(categoryInput, req.body);
  if (id && !(await db.orm.public.PropertyCategory.where({ id }).first()))
    throw notFound("Category");

  const slug = slugify(body.slug || body.name);
  const clash = await db.orm.public.PropertyCategory.where({ slug }).first();
  if (clash && clash.id !== id) {
    throw conflict("Another category uses this URL slug.", {
      slug: "Another category uses this URL slug.",
    });
  }
  const parentId = body.parentId ?? null;
  if (parentId) {
    // The catalog is two levels deep: top-level categories and their subcategories.
    const parent =
      parentId === id ? null : await db.orm.public.PropertyCategory.where({ id: parentId }).first();
    if (!parent || parent.parentId) {
      throw badRequest("Choose a top-level category as the parent.", {
        parentId: "Choose a top-level category as the parent.",
      });
    }
    if (
      id &&
      (
        await db.orm.public.PropertyCategory.where({ parentId: id }).aggregate((a) => ({
          n: a.count(),
        }))
      ).n
    ) {
      const message = "This category has subcategories, so it can't sit under another.";
      throw badRequest(message, { parentId: message });
    }
  }

  const values = {
    name: body.name,
    slug,
    parentId,
    description: body.description || null,
    isActive: body.active,
    sortOrder: body.sortOrder,
  };
  const savedId = await db.transaction(async (tx) => {
    const row = id
      ? await tx.orm.public.PropertyCategory.where({ id }).update(values)
      : await tx.orm.public.PropertyCategory.create(values);
    if (!row) throw notFound("Category");
    await syncAttributes(tx, row.id, [...new Set(body.attributes)]);
    return row.id;
  });
  await setMember(HOME_CATEGORIES, savedId, body.showOnHome);
  await audit(req, "catalog", id ? "Updated category" : "Created category", body.name);
  return categoryById(savedId);
}

catalogRouter.post("/categories", requirePermission("catalog"), async (req, res) => {
  res.status(201).json(await saveCategory(req, null));
});

catalogRouter.put("/categories/:id", requirePermission("catalog"), async (req, res) => {
  res.json(await saveCategory(req, idParam(req.params.id, "Category")));
});

catalogRouter.delete("/categories/:id", requirePermission("catalog"), async (req, res) => {
  const id = idParam(req.params.id, "Category");
  const category = await db.orm.public.PropertyCategory.where({ id }).first();
  if (!category) throw notFound("Category");
  const uses = await Promise.all([
    // Every listing row counts, deleted or not: the foreign key keeps the category.
    db.orm.public.Property.where({ categoryId: id }).aggregate((a) => ({ n: a.count() })),
    db.orm.public.Property.where({ subCategoryId: id })
      .where((p) => p.deletedAt.isNull())
      .aggregate((a) => ({ n: a.count() })),
    db.orm.public.Project.where({ categoryId: id })
      .where((p) => p.deletedAt.isNull())
      .aggregate((a) => ({ n: a.count() })),
  ]);
  if (uses.some((u) => u.n))
    throw conflict("Listings or projects use this category. Deactivate it instead.");

  await db.transaction(async (tx) => {
    await tx.orm.public.PropertyCategory.where({ parentId: id }).updateAll({ parentId: null });
    await tx.orm.public.PropertyCategory.where({ id }).delete();
  });
  await setMember(HOME_CATEGORIES, id, false);
  await audit(req, "catalog", "Deleted category", category.name);
  res.status(204).end();
});

/* ---------------- Amenities ---------------- */

const toAmenity = (a: { id: string; name: string; isActive: boolean }) => ({
  id: a.id,
  name: a.name,
  active: a.isActive,
});

catalogRouter.get("/amenities", async (_req, res) => {
  const rows = await db.orm.public.Amenity.orderBy([
    (a) => a.sortOrder.asc(),
    (a) => a.name.asc(),
  ]).all();
  res.json(rows.map(toAmenity));
});

const amenityInput = z.object({
  name: z.string().trim().min(2, "Name the amenity.").max(60),
  active: z.boolean().default(true),
});

async function assertAmenitySlug(slug: string, exceptId?: string) {
  const other = await db.orm.public.Amenity.where({ slug }).first();
  if (other && other.id !== exceptId) {
    throw conflict("This amenity already exists.", { name: "This amenity already exists." });
  }
}

catalogRouter.post("/amenities", requirePermission("catalog"), async (req, res) => {
  const body = parse(amenityInput, req.body);
  const slug = slugify(body.name);
  await assertAmenitySlug(slug);
  const { last } = await db.orm.public.Amenity.aggregate((a) => ({ last: a.max("sortOrder") }));
  const amenity = await db.orm.public.Amenity.create({
    name: body.name,
    slug,
    isActive: body.active,
    sortOrder: (last ?? 0) + 1,
  });
  await audit(req, "catalog", "Created amenity", amenity.name);
  res.status(201).json(toAmenity(amenity));
});

catalogRouter.put("/amenities/:id", requirePermission("catalog"), async (req, res) => {
  const id = idParam(req.params.id, "Amenity");
  const body = parse(amenityInput, req.body);
  const slug = slugify(body.name);
  await assertAmenitySlug(slug, id);
  const amenity = await db.orm.public.Amenity.where({ id }).update({
    name: body.name,
    slug,
    isActive: body.active,
  });
  if (!amenity) throw notFound("Amenity");
  await audit(req, "catalog", "Updated amenity", amenity.name);
  res.json(toAmenity(amenity));
});

catalogRouter.delete("/amenities/:id", requirePermission("catalog"), async (req, res) => {
  const id = idParam(req.params.id, "Amenity");
  const amenity = await db.orm.public.Amenity.where({ id }).first();
  if (!amenity) throw notFound("Amenity");
  const uses = await Promise.all([
    db.orm.public.PropertyAmenity.where({ amenityId: id }).aggregate((a) => ({ n: a.count() })),
    db.orm.public.ProjectAmenity.where({ amenityId: id }).aggregate((a) => ({ n: a.count() })),
  ]);
  if (uses.some((u) => u.n)) throw conflict("This amenity is in use — deactivate it instead.");
  await db.orm.public.Amenity.where({ id }).delete();
  await audit(req, "catalog", "Deleted amenity", amenity.name);
  res.status(204).end();
});

/* ---------------- Cities & localities ---------------- */

const cityQuery = () =>
  db.orm.public.City.include("state").include("localities", (l) => l.orderBy((x) => x.name.asc()));

type CityRow = NonNullable<Awaited<ReturnType<ReturnType<typeof cityQuery>["first"]>>>;

const toCity = (c: CityRow, popular: string[]) => ({
  id: c.id,
  name: c.name,
  state: c.state.name,
  active: c.isActive,
  popular: c.isFeatured,
  localities: c.localities.map((l) => ({
    id: l.id,
    name: l.name,
    pincode: l.pincode ?? "",
    active: l.isActive,
    popular: popular.includes(l.id),
  })),
});

async function cityById(id: string) {
  const [row, popular] = await Promise.all([
    cityQuery().where({ id }).first(),
    idList(POPULAR_LOCALITIES),
  ]);
  if (!row) throw notFound("City");
  return toCity(row, popular);
}

catalogRouter.get("/cities", async (_req, res) => {
  const [rows, popular] = await Promise.all([
    cityQuery()
      .orderBy([(c) => c.sortOrder.asc(), (c) => c.name.asc()])
      .all(),
    idList(POPULAR_LOCALITIES),
  ]);
  res.json(rows.map((c) => toCity(c, popular)));
});

const cityInput = z.object({
  name: z.string().trim().min(2, "Name the city.").max(80),
  state: z.string().trim().min(2, "Enter the state.").max(80),
  active: z.boolean().default(true),
  popular: z.boolean().default(false),
});

/** States are typed by name in the panel; a new name adds the state. */
async function stateFor(name: string) {
  const slug = slugify(name);
  const found =
    (await db.orm.public.State.where({ slug }).first()) ??
    (await db.orm.public.State.where({ name }).first());
  return found ?? db.orm.public.State.create({ name, slug });
}

async function saveCity(req: Request, id: string | null) {
  const body = parse(cityInput, req.body);
  if (id && !(await db.orm.public.City.where({ id }).first())) throw notFound("City");
  const slug = slugify(body.name);
  const clash = await db.orm.public.City.where({ slug }).first();
  if (clash && clash.id !== id)
    throw conflict("A city with this name exists.", { name: "A city with this name exists." });

  const state = await stateFor(body.state);
  const values = {
    name: body.name,
    slug,
    stateId: state.id,
    isActive: body.active,
    isFeatured: body.popular,
  };
  const city = id
    ? await db.orm.public.City.where({ id }).update(values)
    : await db.orm.public.City.create(values);
  if (!city) throw notFound("City");
  await audit(req, "catalog", id ? "Updated city" : "Created city", body.name);
  return cityById(city.id);
}

catalogRouter.post("/cities", requirePermission("catalog"), async (req, res) => {
  res.status(201).json(await saveCity(req, null));
});

catalogRouter.put("/cities/:id", requirePermission("catalog"), async (req, res) => {
  res.json(await saveCity(req, idParam(req.params.id, "City")));
});

const localityInput = z.object({
  name: z.string().trim().min(2, "Name the locality.").max(80),
  pincode: z
    .string()
    .trim()
    .regex(/^(\d{6})?$/, "Enter a 6-digit pincode.")
    .default(""),
  active: z.boolean().default(true),
  popular: z.boolean().default(false),
});

async function saveLocality(req: Request, cityId: string, locId: string | null) {
  const body = parse(localityInput, req.body);
  if (!(await db.orm.public.City.where({ id: cityId }).first())) throw notFound("City");
  if (locId && !(await db.orm.public.Locality.where({ id: locId, cityId }).first()))
    throw notFound("Locality");
  const slug = slugify(body.name);
  const clash = await db.orm.public.Locality.where({ cityId, slug }).first();
  if (clash && clash.id !== locId) {
    throw conflict("This city already has a locality with this name.", {
      name: "This city already has a locality with this name.",
    });
  }

  const values = { name: body.name, slug, pincode: body.pincode || null, isActive: body.active };
  const locality = locId
    ? await db.orm.public.Locality.where({ id: locId, cityId }).update(values)
    : await db.orm.public.Locality.create({ cityId, ...values });
  if (!locality) throw notFound("Locality");
  await setMember(POPULAR_LOCALITIES, locality.id, body.popular);
  await audit(req, "catalog", locId ? "Updated locality" : "Created locality", body.name);
  return cityById(cityId);
}

catalogRouter.post("/cities/:id/localities", requirePermission("catalog"), async (req, res) => {
  res.status(201).json(await saveLocality(req, idParam(req.params.id, "City"), null));
});

catalogRouter.put(
  "/cities/:id/localities/:locId",
  requirePermission("catalog"),
  async (req, res) => {
    res.json(
      await saveLocality(
        req,
        idParam(req.params.id, "City"),
        idParam(req.params.locId, "Locality"),
      ),
    );
  },
);

catalogRouter.delete(
  "/cities/:id/localities/:locId",
  requirePermission("catalog"),
  async (req, res) => {
    const cityId = idParam(req.params.id, "City");
    const locId = idParam(req.params.locId, "Locality");
    const locality = await db.orm.public.Locality.where({ id: locId, cityId }).first();
    if (!locality) throw notFound("Locality");
    const uses = await Promise.all([
      db.orm.public.Property.where({ localityId: locId })
        .where((p) => p.deletedAt.isNull())
        .aggregate((a) => ({ n: a.count() })),
      db.orm.public.Project.where({ localityId: locId })
        .where((p) => p.deletedAt.isNull())
        .aggregate((a) => ({ n: a.count() })),
    ]);
    if (uses.some((u) => u.n))
      throw conflict("Listings or projects are in this locality. Deactivate it instead.");
    await db.orm.public.Locality.where({ id: locId }).delete();
    await setMember(POPULAR_LOCALITIES, locId, false);
    await audit(req, "catalog", "Deleted locality", locality.name);
    res.json(await cityById(cityId));
  },
);
