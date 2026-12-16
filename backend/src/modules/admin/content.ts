import { Router } from "express";
import { z } from "zod";
import { or } from "@prisma/orm-postgres/orm-client";
import { cut, decodeCursor, likeText, pageQuery, searchWords } from "../../lib/cursor.js";
import { conflict, notFound } from "../../lib/errors.js";
import { iso, slugify } from "../../lib/format.js";
import { idParam, parse } from "../../lib/validate.js";
import { adminOf, requirePermission } from "../../middleware/auth.js";
import { db } from "../../prisma/db.js";
import type { StaffType } from "./profile.js";
import { audit, isUuid, staffNames } from "./shared.js";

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

const postList = pageQuery(12).extend({
  q: z.string().trim().max(100).optional(),
  status: contentStatus.optional(),
  /** Category name, as the panel lists them. */
  category: z.string().trim().max(60).optional(),
});
const POST_CURSOR = { updatedAt: "date", id: "string" } as const;

/** One page of articles, most recently edited first. `total` comes with the first page. */
contentRouter.get("/posts", can, async (req, res) => {
  const { cursor, limit, q, status, category } = parse(postList, req.query);
  let query = postQuery();
  if (status) query = query.where({ status });
  if (category) query = query.where((p) => p.category.some((c) => c.name.eq(category)));
  for (const word of searchWords(q)) {
    const like = likeText(word);
    query = query.where((p) =>
      or(p.title.ilike(like), p.slug.ilike(like), p.authorName.ilike(like), ...(isUuid(word) ? [p.id.eq(word)] : [])),
    );
  }
  const total = cursor ? undefined : (await query.aggregate((a) => ({ n: a.count() }))).n;
  const after = decodeCursor(cursor, POST_CURSOR);
  const ordered = query.orderBy([(p) => p.updatedAt.desc(), (p) => p.id.desc()]);
  const page = cut(await (after ? ordered.cursor(after) : ordered).limit(limit + 1).all(), limit, (p) => ({ updatedAt: p.updatedAt, id: p.id }));
  res.json({ items: page.rows.map(toPost), nextCursor: page.nextCursor, total });
});

/** Counts for the blog tab. */
contentRouter.get("/posts/summary", can, async (_req, res) => {
  const rows = await db.orm.public.BlogPost.groupBy("status").aggregate((a) => ({ n: a.count() }));
  const byStatus = { draft: 0, published: 0, archived: 0 };
  for (const r of rows) byStatus[r.status] += r.n;
  res.json({ total: rows.reduce((a, r) => a + r.n, 0), byStatus });
});

contentRouter.get("/posts/:id", can, async (req, res) => {
  res.json(await postById(idParam(req.params.id, "Post")));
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

const messageType = z.enum(["general", "advertise", "support", "partnership", "feedback"]);
const messageList = pageQuery(20).extend({
  q: z.string().trim().max(100).optional(),
  status: messageStatus.optional(),
  type: messageType.optional(),
});
const MESSAGE_CURSOR = { createdAt: "date", id: "string" } as const;

/** One page of contact-form messages, newest first. `total` comes with the first page. */
contentRouter.get("/messages", can, async (req, res) => {
  const { cursor, limit, q, status, type } = parse(messageList, req.query);
  let query = db.orm.public.ContactMessage.where((m) => m.id.isNotNull());
  if (status) query = query.where({ status });
  if (type) query = query.where({ type });
  for (const word of searchWords(q)) {
    const like = likeText(word);
    query = query.where((m) =>
      or(m.name.ilike(like), m.email.ilike(like), m.phone.ilike(like), m.subject.ilike(like), m.message.ilike(like), m.company.ilike(like)),
    );
  }
  const total = cursor ? undefined : (await query.aggregate((a) => ({ n: a.count() }))).n;
  const after = decodeCursor(cursor, MESSAGE_CURSOR);
  const ordered = query.orderBy([(m) => m.createdAt.desc(), (m) => m.id.desc()]);
  const page = cut(await (after ? ordered.cursor(after) : ordered).limit(limit + 1).all(), limit, (m) => ({ createdAt: m.createdAt, id: m.id }));
  res.json({ items: page.rows.map(toMessage), nextCursor: page.nextCursor, total });
});

/** Counts for the inbox tab and its filters. */
contentRouter.get("/messages/summary", can, async (_req, res) => {
  const rows = await db.orm.public.ContactMessage.groupBy("status", "type").aggregate((a) => ({ n: a.count() }));
  const byStatus = { new: 0, in_progress: 0, resolved: 0, spam: 0 };
  const byType = { general: 0, advertise: 0, support: 0, partnership: 0, feedback: 0 };
  for (const r of rows) {
    byStatus[r.status] += r.n;
    byType[r.type] += r.n;
  }
  res.json({ total: rows.reduce((a, r) => a + r.n, 0), byStatus, byType });
});

contentRouter.get("/messages/:id", can, async (req, res) => {
  const id = idParam(req.params.id, "Message");
  const message = await db.orm.public.ContactMessage.where({ id }).first();
  if (!message) throw notFound("Message");
  res.json(toMessage(message));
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
