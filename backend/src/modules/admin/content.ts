import { Router } from "express";
import { z } from "zod";
import { conflict, notFound } from "../../lib/errors.js";
import { iso, slugify } from "../../lib/format.js";
import { idParam, parse } from "../../lib/validate.js";
import { adminOf, requirePermission } from "../../middleware/auth.js";
import { db } from "../../prisma/db.js";
import type { StaffType } from "./profile.js";
import { audit, staffNames } from "./shared.js";

/** Blog, CMS pages and contact-form messages. */
export const contentRouter = Router();
const can = requirePermission("content");

const contentStatus = z.enum(["draft", "published", "archived"]);
const slug = z
  .string()
  .trim()
  .min(1, "Add a URL slug.")
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens.");

/* ---------------- Blog categories ---------------- */

const DEFAULT_CATEGORIES = ["Market insights", "Investment", "Leasing guides", "Legal & compliance", "Company news"];

contentRouter.get("/blog-categories", can, async (_req, res) => {
  const { total } = await db.orm.public.BlogCategory.aggregate((a) => ({ total: a.count() }));
  if (!total) {
    await db.orm.public.BlogCategory.createAndCount(
      DEFAULT_CATEGORIES.map((name, i) => ({ name, slug: slugify(name), sortOrder: i })),
      { onConflict: "skip", conflictOn: ["slug"] },
    );
  }
  const rows = await db.orm.public.BlogCategory.where({ isActive: true })
    .orderBy([(c) => c.sortOrder.asc(), (c) => c.name.asc()])
    .all();
  res.json(rows.map((c) => c.name));
});

/** Finds the category by name, creating it the first time a post uses it. */
async function categoryId(name: string) {
  if (!name) return null;
  const existing = await db.orm.public.BlogCategory.where((c) => c.name.ilike(name.replace(/[\\%_]/g, "\\$&"))).first();
  if (existing) return existing.id;
  const base = slugify(name);
  const taken = await db.orm.public.BlogCategory.where({ slug: base }).first();
  const { total } = await db.orm.public.BlogCategory.aggregate((a) => ({ total: a.count() }));
  const created = await db.orm.public.BlogCategory.create({
    name,
    slug: taken ? `${base}-${total + 1}` : base,
    sortOrder: total,
  });
  return created.id;
}

/* ---------------- Blog posts ---------------- */

const postQuery = () => db.orm.public.BlogPost.include("category");
type PostRow = NonNullable<Awaited<ReturnType<ReturnType<typeof postQuery>["first"]>>>;

const toPost = (p: PostRow) => ({
  id: p.id,
  title: p.title,
  slug: p.slug,
  category: p.category?.name ?? "",
  excerpt: p.excerpt ?? "",
  body: p.content,
  author: p.authorName ?? "",
  cover: p.coverImageUrl ?? "",
  status: p.status,
  tags: [...p.tags],
  seoTitle: p.metaTitle ?? "",
  seoDescription: p.metaDescription ?? "",
  publishedAt: iso(p.publishedAt),
  updatedAt: iso(p.updatedAt)!,
  views: p.viewCount,
});

async function postById(id: string) {
  const row = await postQuery().where({ id }).first();
  if (!row) throw notFound("Post");
  return toPost(row);
}

const postInput = z.object({
  title: z.string().trim().min(3, "Add a title.").max(200),
  slug,
  category: z.string().trim().max(60).default(""),
  excerpt: z.string().trim().max(500).default(""),
  body: z.string().trim().min(1, "Write the article.").max(100_000),
  author: z.string().trim().max(100).default(""),
  cover: z.string().trim().max(500).default(""),
  status: contentStatus.default("draft"),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  seoTitle: z.string().trim().max(200).default(""),
  seoDescription: z.string().trim().max(500).default(""),
});
type PostInput = z.output<typeof postInput>;

async function assertPostSlug(value: string, exceptId?: string) {
  const other = await db.orm.public.BlogPost.where({ slug: value }).first();
  if (other && other.id !== exceptId) {
    throw conflict("Another article uses this slug.", { slug: "Another article uses this slug." });
  }
}

const postFields = async (body: PostInput) => ({
  title: body.title,
  slug: body.slug,
  categoryId: await categoryId(body.category),
  excerpt: body.excerpt || null,
  content: body.body,
  coverImageUrl: body.cover || null,
  status: body.status,
  tags: [...new Set(body.tags)],
  metaTitle: body.seoTitle || null,
  metaDescription: body.seoDescription || null,
});

contentRouter.get("/posts", can, async (_req, res) => {
  const rows = await postQuery()
    .orderBy((p) => p.updatedAt.desc())
    .all();
  res.json(rows.map(toPost));
});

contentRouter.post("/posts", can, async (req, res) => {
  const body = parse(postInput, req.body);
  await assertPostSlug(body.slug);
  const me = adminOf(req);
  const post = await db.orm.public.BlogPost.create({
    ...(await postFields(body)),
    authorType: me.type,
    authorId: me.id,
    authorName: body.author || me.name,
    publishedAt: body.status === "published" ? new Date() : null,
  });
  await audit(req, "content", body.status === "published" ? "Published blog post" : "Created blog post", post.slug);
  res.status(201).json(await postById(post.id));
});

contentRouter.put("/posts/:id", can, async (req, res) => {
  const id = idParam(req.params.id, "Post");
  const body = parse(postInput, req.body);
  const existing = await db.orm.public.BlogPost.where({ id }).first();
  if (!existing) throw notFound("Post");
  await assertPostSlug(body.slug, id);
  await db.orm.public.BlogPost.where({ id }).update({
    ...(await postFields(body)),
    authorName: body.author || existing.authorName,
    ...(body.status === "published" && !existing.publishedAt ? { publishedAt: new Date() } : {}),
  });
  await audit(req, "content", "Saved blog post", body.slug);
  res.json(await postById(id));
});

contentRouter.patch("/posts/:id", can, async (req, res) => {
  const id = idParam(req.params.id, "Post");
  const body = parse(z.object({ status: contentStatus }), req.body);
  const existing = await db.orm.public.BlogPost.where({ id }).first();
  if (!existing) throw notFound("Post");
  await db.orm.public.BlogPost.where({ id }).update({
    status: body.status,
    ...(body.status === "published" && !existing.publishedAt ? { publishedAt: new Date() } : {}),
  });
  await audit(req, "content", `Post → ${body.status}`, existing.slug);
  res.json(await postById(id));
});

contentRouter.delete("/posts/:id", can, async (req, res) => {
  const id = idParam(req.params.id, "Post");
  const post = await db.orm.public.BlogPost.where({ id }).delete();
  if (!post) throw notFound("Post");
  await audit(req, "content", "Deleted blog post", post.slug);
  res.status(204).end();
});

/* ---------------- CMS pages ---------------- */

interface PageRow {
  id: string;
  title: string;
  slug: string;
  content: string;
  status: "draft" | "published" | "archived";
  metaTitle: string | null;
  metaDescription: string | null;
  updatedAt: Date;
  updatedById: string | null;
}

const toPage = (p: PageRow, names: Map<string, string>) => ({
  id: p.id,
  title: p.title,
  slug: p.slug,
  body: p.content,
  status: p.status,
  seoTitle: p.metaTitle ?? "",
  seoDescription: p.metaDescription ?? "",
  updatedAt: iso(p.updatedAt)!,
  updatedBy: p.updatedById ? (names.get(p.updatedById) ?? "Staff") : "System",
});

async function pageById(id: string) {
  const row = await db.orm.public.CmsPage.where({ id }).first();
  if (!row) throw notFound("Page");
  return toPage(row, await staffNames());
}

// Pages are served from the site root, so they cannot take a path the website already uses.
const RESERVED_SLUGS = ["blog", "compare", "dashboard", "login", "property", "register", "search"];

const pageInput = z.object({
  title: z.string().trim().min(2, "Add a title.").max(200),
  slug: slug.refine((v) => !RESERVED_SLUGS.includes(v), "The website already uses this address. Choose another."),
  body: z.string().trim().min(1, "Write the page content.").max(200_000),
  status: contentStatus.default("draft"),
  seoTitle: z.string().trim().max(200).default(""),
  seoDescription: z.string().trim().max(500).default(""),
});
type PageInput = z.output<typeof pageInput>;

const pageFields = (body: PageInput, me: { type: StaffType; id: string }) => ({
  title: body.title,
  slug: body.slug,
  content: body.body,
  status: body.status,
  metaTitle: body.seoTitle || null,
  metaDescription: body.seoDescription || null,
  updatedByType: me.type,
  updatedById: me.id,
});

async function assertPageSlug(value: string, exceptId?: string) {
  const other = await db.orm.public.CmsPage.where({ slug: value }).first();
  if (other && other.id !== exceptId) throw conflict("Another page uses this slug.", { slug: "Another page uses this slug." });
}

contentRouter.get("/pages", can, async (_req, res) => {
  const [rows, names] = await Promise.all([db.orm.public.CmsPage.orderBy((p) => p.title.asc()).all(), staffNames()]);
  res.json(rows.map((p) => toPage(p, names)));
});

contentRouter.post("/pages", can, async (req, res) => {
  const body = parse(pageInput, req.body);
  await assertPageSlug(body.slug);
  const page = await db.orm.public.CmsPage.create(pageFields(body, adminOf(req)));
  await audit(req, "content", body.status === "published" ? "Published page" : "Created page", page.slug);
  res.status(201).json(toPage(page, await staffNames()));
});

contentRouter.put("/pages/:id", can, async (req, res) => {
  const id = idParam(req.params.id, "Page");
  const body = parse(pageInput, req.body);
  await assertPageSlug(body.slug, id);
  const page = await db.orm.public.CmsPage.where({ id }).update(pageFields(body, adminOf(req)));
  if (!page) throw notFound("Page");
  await audit(req, "content", "Saved page", page.slug);
  res.json(toPage(page, await staffNames()));
});

contentRouter.patch("/pages/:id", can, async (req, res) => {
  const id = idParam(req.params.id, "Page");
  const body = parse(z.object({ status: contentStatus }), req.body);
  const me = adminOf(req);
  const page = await db.orm.public.CmsPage.where({ id }).update({ status: body.status, updatedByType: me.type, updatedById: me.id });
  if (!page) throw notFound("Page");
  await audit(req, "content", `Page → ${body.status}`, page.slug);
  res.json(await pageById(id));
});

contentRouter.delete("/pages/:id", can, async (req, res) => {
  const id = idParam(req.params.id, "Page");
  const page = await db.orm.public.CmsPage.where({ id }).delete();
  if (!page) throw notFound("Page");
  await audit(req, "content", "Deleted page", page.slug);
  res.status(204).end();
});

/* ---------------- Contact messages ---------------- */

const messageStatus = z.enum(["new", "in_progress", "resolved", "spam"]);

const toMessage = (m: {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  type: "general" | "advertise" | "support" | "partnership" | "feedback";
  subject: string | null;
  message: string;
  status: z.output<typeof messageStatus>;
  createdAt: Date;
}) => ({
  id: m.id,
  name: m.name,
  email: m.email ?? "",
  phone: m.phone ?? "",
  type: m.type,
  subject: m.subject ?? "",
  message: m.message,
  status: m.status,
  createdAt: iso(m.createdAt)!,
});

contentRouter.get("/messages", can, async (_req, res) => {
  const rows = await db.orm.public.ContactMessage.orderBy((m) => m.createdAt.desc()).all();
  res.json(rows.map(toMessage));
});

contentRouter.patch("/messages/:id", can, async (req, res) => {
  const id = idParam(req.params.id, "Message");
  const body = parse(z.object({ status: messageStatus }), req.body);
  const me = adminOf(req);
  const message = await db.orm.public.ContactMessage.where({ id }).update({
    status: body.status,
    handledByType: me.type,
    handledById: me.id,
  });
  if (!message) throw notFound("Message");
  await audit(req, "content", `Message → ${body.status.replace("_", " ")}`, message.subject ?? message.name);
  res.json(toMessage(message));
});
