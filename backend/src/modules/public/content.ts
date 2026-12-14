import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { notFound } from "../../lib/errors.js";
import { iso } from "../../lib/format.js";
import { notifyStaff } from "../../lib/notify.js";
import { email, parse, phone } from "../../lib/validate.js";
import { db } from "../../prisma/db.js";

/** Blog, CMS pages and the contact form. Only published content is ever returned. */
export const publicContentRouter = Router();

const limiter = (limit: number, windowMs = 15 * 60_000) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: { code: "RATE_LIMITED", message: "Too many requests. Wait a few minutes." } },
  });

const published = () => db.orm.public.BlogPost.where({ status: "published" });
const postQuery = () => published().include("category");
type PostRow = NonNullable<Awaited<ReturnType<ReturnType<typeof postQuery>["first"]>>>;

const toSummary = (p: PostRow) => ({
  slug: p.slug,
  title: p.title,
  excerpt: p.excerpt ?? "",
  cover: p.coverImageUrl ?? "",
  category: p.category?.name ?? "",
  author: p.authorName ?? "",
  publishedAt: iso(p.publishedAt ?? p.createdAt)!,
});

const listSchema = z.object({
  category: z.string().max(80).optional(),
  page: z.coerce.number().int().min(1).max(500).default(1),
  pageSize: z.coerce.number().int().min(1).max(24).default(9),
});

publicContentRouter.get("/posts", async (req, res) => {
  const { category, page, pageSize } = parse(listSchema, req.query);
  const [categories, counts] = await Promise.all([
    db.orm.public.BlogCategory.where({ isActive: true })
      .orderBy([(c) => c.sortOrder.asc(), (c) => c.name.asc()])
      .all(),
    published().groupBy("categoryId").aggregate((a) => ({ posts: a.count() })),
  ]);
  const used = categories.filter((c) => counts.some((x) => x.categoryId === c.id));
  const chosen = used.find((c) => c.slug === category);
  const total = counts
    .filter((x) => !category || x.categoryId === chosen?.id)
    .reduce((sum, x) => sum + x.posts, 0);

  // An unknown category matches nothing, rather than everything.
  const rows =
    category && !chosen
      ? []
      : await (chosen ? postQuery().where({ categoryId: chosen.id }) : postQuery())
          .orderBy([(p) => p.publishedAt.desc(), (p) => p.id.desc()])
          .limit(pageSize)
          .offset((page - 1) * pageSize)
          .all();

  res.json({
    items: rows.map(toSummary),
    total,
    page,
    pageSize,
    categories: used.map((c) => ({ slug: c.slug, name: c.name })),
  });
});

publicContentRouter.get("/posts/:slug", async (req, res) => {
  const post = await postQuery().where({ slug: req.params.slug }).first();
  if (!post) throw notFound("Post");
  res.json({
    ...toSummary(post),
    body: post.content,
    tags: [...post.tags],
    seoTitle: post.metaTitle ?? "",
    seoDescription: post.metaDescription ?? "",
  });
});

/** Counts a read. The website calls it once per visit to an article. */
publicContentRouter.post("/posts/:slug/view", limiter(120, 60_000), async (req, res) => {
  // `updatedAt` is written back unchanged, so a read never looks like an edit in the admin list.
  const post = await published().where({ slug: String(req.params["slug"]) }).select("id", "updatedAt").first();
  if (post) {
    await db.orm.public.BlogPost.where({ id: post.id }).updateAll((p, { fns }) => ({
      viewCount: fns.raw`${p.viewCount} + 1`.returns("pg/int4@1"),
      updatedAt: post.updatedAt,
    }));
  }
  res.status(204).end();
});

publicContentRouter.get("/pages/:slug", async (req, res) => {
  const page = await db.orm.public.CmsPage.where({ slug: req.params.slug, status: "published" }).first();
  if (!page) throw notFound("Page");
  res.json({
    slug: page.slug,
    title: page.title,
    body: page.content,
    seoTitle: page.metaTitle ?? "",
    seoDescription: page.metaDescription ?? "",
    updatedAt: iso(page.updatedAt)!,
  });
});

const contactSchema = z.object({
  type: z.enum(["general", "advertise", "support", "partnership", "feedback"]).default("general"),
  name: z.string().trim().min(2, "Enter your name.").max(100),
  email,
  phone: phone.or(z.literal("")).default(""),
  subject: z.string().trim().min(3, "Add a subject.").max(150),
  message: z.string().trim().min(10, "Tell us a little more (10+ characters).").max(4000),
  /** Honeypot: hidden on the form, so only a bot fills it in. */
  website: z.string().max(200).default(""),
});

publicContentRouter.post("/contact", limiter(10), async (req, res) => {
  const { website, ...body } = parse(contactSchema, req.body);
  // A bot is told it worked, so it has no reason to try something else.
  if (!website) {
    await db.orm.public.ContactMessage.create({ ...body, phone: body.phone || null });
    void notifyStaff("content", {
      kind: "contact",
      title: "New contact message",
      body: `${body.name}: ${body.subject}`,
      href: "/content?tab=inbox",
    });
  }
  res.status(201).json({ ok: true });
});
