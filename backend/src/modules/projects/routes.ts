import { Router } from "express";
import { z } from "zod";
import { badRequest, conflict, forbidden, notFound } from "../../lib/errors.js";
import { iso, money, num, shortCode, slugify } from "../../lib/format.js";
import { idParam, parse } from "../../lib/validate.js";
import { sellerOf } from "../../middleware/auth.js";
import { db } from "../../prisma/db.js";
import { categoryBySlug, cityByName, localityIdFor } from "../meta/service.js";
import { isAllowedMediaUrl } from "../uploads/storage.js";

export const projectRouter = Router();

// Single owners list properties; projects and inventory are for developers and brokers.
projectRouter.use((req, _res, next) => {
  if (sellerOf(req).sellerType === "owner") throw forbidden("Projects are available to developers and brokers.");
  next();
});

const unitStatus = z.enum(["available", "blocked", "booked", "sold", "leased"]);

const projectSchema = z.object({
  name: z.string().trim().min(3, "Enter the project name.").max(120),
  category: z.string().min(1).max(40),
  city: z.string().min(1).max(60),
  locality: z.string().trim().min(1, "Enter the locality.").max(100),
  stage: z.enum(["upcoming", "new_launch", "under_construction", "ready_to_move", "completed"]),
  reraId: z.string().trim().regex(/^[A-Za-z0-9/-]{6,50}$/, "Enter the RERA registration number."),
  launchDate: z.union([z.literal(""), z.iso.date()]).optional().transform((v) => v || undefined),
  possessionDate: z.iso.date("Enter the possession date."),
  landAcres: z.number().min(0).max(100_000),
  towers: z.array(z.string().trim().min(1).max(20)).max(40),
  image: z.string().max(500).optional(),
  description: z.string().trim().max(5000),
});

const unitSchema = z.object({
  tower: z.string().trim().min(1).max(20),
  floor: z.number().int().min(-10).max(300),
  unitNo: z.string().trim().min(1).max(20),
  category: z.string().min(1).max(40),
  areaSqft: z.number().min(1).max(100_000_000),
  price: z.number().min(0).max(1_000_000_000_000),
});

interface ProjectSpecs {
  towers?: string[];
}

const sellerProjects = (sellerId: string) =>
  db.orm.public.Project.where({ sellerId })
    .where((p) => p.deletedAt.isNull())
    .include("city")
    .include("locality")
    .include("category")
    .include("media", (m) => m.where({ type: "image" }).orderBy((x) => x.sortOrder.asc()))
    .include("inventory", (u) => u.orderBy([(x) => x.tower.asc(), (x) => x.floor.asc(), (x) => x.unitNumber.asc()]));

type ProjectRow = NonNullable<Awaited<ReturnType<ReturnType<typeof sellerProjects>["first"]>>>;

function toProject(p: ProjectRow) {
  const specs = (p.specifications ?? {}) as ProjectSpecs;
  return {
    id: p.id,
    name: p.name,
    category: p.category?.slug ?? "office",
    city: p.city.name,
    locality: p.locality?.name ?? "",
    stage: p.stage,
    reraId: p.reraNumber ?? "",
    launchDate: p.launchDate ?? "",
    possessionDate: p.possessionDate ?? "",
    landAcres: num(p.totalLandArea) ?? 0,
    towers: specs.towers ?? [],
    image: p.media[0]?.url ?? "",
    description: p.description ?? "",
    amenities: [] as string[],
    units: p.inventory.map((u) => ({
      id: u.id,
      tower: u.tower ?? "",
      floor: u.floor ?? 0,
      unitNo: u.unitNumber.slice(u.unitNumber.indexOf("/") + 1),
      category: u.unitType ?? "office",
      areaSqft: num(u.area) ?? 0,
      price: num(u.price) ?? 0,
      status: u.status,
    })),
    createdAt: iso(p.createdAt)!,
  };
}

async function projectById(sellerId: string, id: string) {
  const row = await sellerProjects(sellerId).where({ id }).first();
  if (!row) throw notFound("Project");
  return toProject(row);
}

async function projectData(sellerId: string, body: unknown) {
  const input = parse(projectSchema, body);
  if (input.image && !isAllowedMediaUrl(input.image, sellerId)) throw badRequest("Upload the project image again.");
  const city = await cityByName(input.city);
  return {
    image: input.image,
    name: input.name,
    data: {
      name: input.name,
      categoryId: (await categoryBySlug(input.category)).id,
      cityId: city.id,
      localityId: await localityIdFor(city.id, input.locality),
      stage: input.stage,
      reraNumber: input.reraId.toUpperCase(),
      launchDate: input.launchDate ?? null,
      possessionDate: input.possessionDate,
      totalLandArea: money(input.landAcres),
      areaUnit: "acre" as const,
      totalTowers: input.towers.length,
      specifications: { towers: [...new Set(input.towers)] },
      description: input.description || null,
    },
  };
}

async function setImage(projectId: string, url: string | undefined) {
  if (!url) return;
  await db.orm.public.ProjectMedia.where({ projectId, type: "image" }).deleteAll();
  await db.orm.public.ProjectMedia.create({ projectId, type: "image", url, isCover: true });
}

projectRouter.get("/", async (req, res) => {
  const rows = await sellerProjects(sellerOf(req).sellerId).orderBy((p) => p.createdAt.desc()).all();
  res.json(rows.map(toProject));
});

projectRouter.post("/", async (req, res) => {
  const { sellerId } = sellerOf(req);
  const { data, image, name } = await projectData(sellerId, req.body);
  const created = await db.orm.public.Project.create({
    ...data,
    sellerId,
    slug: `${slugify(name)}-${shortCode("p", 6).slice(2).toLowerCase()}`,
    status: "pending_approval",
  });
  await setImage(created.id, image);
  res.status(201).json(await projectById(sellerId, created.id));
});

projectRouter.get("/:id", async (req, res) => {
  res.json(await projectById(sellerOf(req).sellerId, idParam(req.params["id"], "Project")));
});

projectRouter.put("/:id", async (req, res) => {
  const { sellerId } = sellerOf(req);
  const id = idParam(req.params["id"], "Project");
  await projectById(sellerId, id);
  const { data, image } = await projectData(sellerId, req.body);
  await db.orm.public.Project.where({ id }).update(data);
  await setImage(id, image);
  res.json(await projectById(sellerId, id));
});

/** Unit numbers are unique per project, so they are stored as "<tower>/<number>". */
projectRouter.post("/:id/units", async (req, res) => {
  const { sellerId } = sellerOf(req);
  const id = idParam(req.params["id"], "Project");
  const project = await projectById(sellerId, id);
  const { units } = parse(z.object({ units: z.array(unitSchema).min(1).max(500) }), req.body);

  const taken = new Set(project.units.map((u) => `${u.tower}/${u.unitNo}`));
  const fresh = units.filter((u) => {
    const key = `${u.tower}/${u.unitNo}`;
    if (taken.has(key)) return false;
    taken.add(key);
    return true;
  });
  if (project.units.length + fresh.length > 5000) throw conflict("A project can hold at most 5,000 units.");

  await db.transaction(async (tx) => {
    for (const u of fresh) {
      await tx.orm.public.InventoryUnit.create({
        projectId: id,
        unitNumber: `${u.tower}/${u.unitNo}`,
        tower: u.tower,
        floor: u.floor,
        unitType: u.category,
        area: money(u.areaSqft),
        price: money(u.price),
      });
    }
    await tx.orm.public.Project.where({ id }).update({ totalUnits: project.units.length + fresh.length });
  });
  res.status(201).json(await projectById(sellerId, id));
});

projectRouter.patch("/:id/units/:unitId", async (req, res) => {
  const { sellerId } = sellerOf(req);
  const id = idParam(req.params["id"], "Project");
  const unitId = idParam(req.params["unitId"], "Unit");
  await projectById(sellerId, id);
  const { status } = parse(z.object({ status: unitStatus }), req.body);
  const updated = await db.orm.public.InventoryUnit.where({ id: unitId, projectId: id }).update({ status });
  if (!updated) throw notFound("Unit");
  res.json(await projectById(sellerId, id));
});
