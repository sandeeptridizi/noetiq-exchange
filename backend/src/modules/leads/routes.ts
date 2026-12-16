import { Router } from "express";
import { z } from "zod";
import { cut, decodeCursor, pageQuery, seek } from "../../lib/cursor.js";
import { badRequest, notFound } from "../../lib/errors.js";
import { money, shortCode } from "../../lib/format.js";
import { email, idParam, parse, phone } from "../../lib/validate.js";
import { sellerOf } from "../../middleware/auth.js";
import { db } from "../../prisma/db.js";
import {
  filteredLeads,
  getLead,
  LEAD_SOURCES,
  logActivity,
  ownedLead,
  setLeadStatus,
  STATUS_LABELS,
  toLead,
  withLeadDetails,
} from "./service.js";

export const leadRouter = Router();

const status = z.enum(Object.keys(STATUS_LABELS) as [keyof typeof STATUS_LABELS, ...(keyof typeof STATUS_LABELS)[]]);
const priority = z.enum(["low", "medium", "high", "hot"]);

const createSchema = z.object({
  name: z.string().trim().min(2, "Enter the buyer's name.").max(100),
  phone,
  email: z.union([z.literal(""), email]).default(""),
  company: z.string().trim().max(150).optional(),
  buyerType: z.enum(["individual", "investor", "corporate"]).default("individual"),
  listingId: z.uuid().optional(),
  projectId: z.uuid().optional(),
  source: z.enum(["phone", "whatsapp", "referral", "manual"]),
  type: z.enum(["general", "price", "callback", "site_visit", "brochure_request"]),
  priority,
  message: z.string().trim().max(2000).default(""),
  budget: z.number().positive().max(1_000_000_000_000).optional(),
});

const filterQuery = z.object({
  source: z.enum(LEAD_SOURCES).optional(),
  priority: priority.optional(),
  listingId: z.uuid().optional(),
  projectId: z.uuid().optional(),
  q: z.string().trim().max(100).optional(),
});

const LEAD_CURSOR = { createdAt: "date", id: "string" } as const;
const FOLLOW_UP_CURSOR = { nextFollowUpAt: "date", id: "string" } as const;

/**
 * One page of leads, newest first: `{ items, nextCursor }`. `sort=followUp`
 * lists only leads with a pending follow-up, the soonest due first.
 */
leadRouter.get("/", async (req, res) => {
  const { cursor, limit, sort, ...filters } = parse(
    pageQuery(20, 100).extend(filterQuery.shape).extend({
      status: status.optional(),
      sort: z.enum(["newest", "followUp"]).default("newest"),
    }),
    req.query,
  );
  const query = withLeadDetails(filteredLeads(sellerOf(req).sellerId, filters));
  if (sort === "followUp") {
    // nextFollowUpAt is nullable; with the nulls filtered out the keyset is built with seek().
    const after = decodeCursor(cursor, FOLLOW_UP_CURSOR);
    const pending = query.where((l) => l.nextFollowUpAt.isNotNull());
    const rows = await (after
      ? pending.where((l) => seek([[l.nextFollowUpAt, "asc", after.nextFollowUpAt], [l.id, "asc", after.id]]))
      : pending
    )
      .orderBy([(l) => l.nextFollowUpAt.asc(), (l) => l.id.asc()])
      .limit(limit + 1)
      .all();
    const page = cut(rows, limit, (l) => ({ nextFollowUpAt: l.nextFollowUpAt, id: l.id }));
    return res.json({ items: page.rows.map(toLead), nextCursor: page.nextCursor });
  }
  const after = decodeCursor(cursor, LEAD_CURSOR);
  const ordered = query.orderBy([(l) => l.createdAt.desc(), (l) => l.id.desc()]);
  const page = cut(await (after ? ordered.cursor(after) : ordered).limit(limit + 1).all(), limit, (l) => ({
    createdAt: l.createdAt,
    id: l.id,
  }));
  res.json({ items: page.rows.map(toLead), nextCursor: page.nextCursor });
});

/** Leads per status under the list filters, for the status tabs. "Closed" counts as lost. */
leadRouter.get("/counts", async (req, res) => {
  const filters = parse(filterQuery, req.query);
  const groups = await filteredLeads(sellerOf(req).sellerId, filters)
    .groupBy("status")
    .aggregate((a) => ({ n: a.count() }));
  const byStatus = Object.fromEntries(Object.keys(STATUS_LABELS).map((k) => [k, 0])) as Record<keyof typeof STATUS_LABELS, number>;
  for (const g of groups) byStatus[g.status === "closed" ? "lost" : g.status] += g.n;
  res.json({ total: groups.reduce((sum, g) => sum + g.n, 0), byStatus });
});

leadRouter.post("/", async (req, res) => {
  const { sellerId } = sellerOf(req);
  const body = parse(createSchema, req.body);
  if (body.listingId && !(await db.orm.public.Property.where({ id: body.listingId, sellerId }).first())) {
    throw badRequest("Choose one of your listings.");
  }
  if (body.projectId && !(await db.orm.public.Project.where({ id: body.projectId, sellerId }).first())) {
    throw badRequest("Choose one of your projects.");
  }

  const id = await db.transaction(async (tx) => {
    const lead = await tx.orm.public.Lead.create({
      leadCode: shortCode("LD"),
      sellerId,
      propertyId: body.listingId ?? null,
      projectId: body.projectId ?? null,
      name: body.name,
      phone: body.phone,
      email: body.email || null,
      companyName: body.company || null,
      buyerType: body.buyerType,
      source: body.source,
      priority: body.priority,
      budget: body.budget ? money(body.budget) : null,
      requirement: body.message || null,
    });
    await tx.orm.public.Enquiry.create({
      leadId: lead.id,
      sellerId,
      propertyId: body.listingId ?? null,
      projectId: body.projectId ?? null,
      type: body.type,
      source: body.source,
      name: body.name,
      phone: body.phone,
      email: body.email || null,
      message: body.message || null,
    });
    await tx.orm.public.LeadActivity.create({
      leadId: lead.id,
      type: "note",
      content: "Lead added manually",
      metadata: { created: true },
      actorType: "seller",
      actorId: sellerId,
    });
    return lead.id;
  });
  res.status(201).json(await getLead(sellerId, id));
});

leadRouter.get("/:id", async (req, res) => {
  res.json(await getLead(sellerOf(req).sellerId, idParam(req.params["id"], "Lead")));
});

leadRouter.patch("/:id", async (req, res) => {
  const { sellerId } = sellerOf(req);
  const id = idParam(req.params["id"], "Lead");
  const lead = await ownedLead(sellerId, id);
  const body = parse(z.object({ status: status.optional(), priority: priority.optional() }), req.body);
  if (body.priority && body.priority !== lead.priority) {
    await db.orm.public.Lead.where({ id }).update({ priority: body.priority });
  }
  if (body.status && body.status !== lead.status) await setLeadStatus(sellerId, id, body.status);
  res.json(await getLead(sellerId, id));
});

leadRouter.post("/:id/activities", async (req, res) => {
  const { sellerId } = sellerOf(req);
  const id = idParam(req.params["id"], "Lead");
  const lead = await ownedLead(sellerId, id);
  const body = parse(
    z.object({ type: z.enum(["note", "call", "email", "whatsapp"]), text: z.string().trim().min(1).max(2000) }),
    req.body,
  );
  await logActivity(sellerId, id, body.type, body.text);
  // Reaching out to a new lead moves it forward.
  if (body.type !== "note") {
    await db.orm.public.Lead.where({ id }).update({ lastContactedAt: new Date() });
    if (lead.status === "new") await setLeadStatus(sellerId, id, "contacted");
  }
  res.status(201).json(await getLead(sellerId, id));
});

const pendingFollowUps = (leadId: string) => db.orm.public.FollowUp.where({ leadId, status: "pending" });

leadRouter.put("/:id/follow-up", async (req, res) => {
  const { sellerId } = sellerOf(req);
  const id = idParam(req.params["id"], "Lead");
  await ownedLead(sellerId, id);
  const body = parse(z.object({ at: z.iso.datetime(), note: z.string().trim().max(300).default("Follow up") }), req.body);
  const dueAt = new Date(body.at);

  await pendingFollowUps(id).updateAll({ status: "cancelled" });
  await db.orm.public.FollowUp.create({
    leadId: id,
    assigneeType: "seller",
    assigneeId: sellerId,
    dueAt,
    note: body.note || "Follow up",
  });
  await db.orm.public.Lead.where({ id }).update({ nextFollowUpAt: dueAt });
  const when = dueAt.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
  await logActivity(sellerId, id, "follow_up", `Reminder set for ${when}`);
  res.json(await getLead(sellerId, id));
});

leadRouter.post("/:id/follow-up/complete", async (req, res) => {
  const { sellerId } = sellerOf(req);
  const id = idParam(req.params["id"], "Lead");
  await ownedLead(sellerId, id);
  const pending = await pendingFollowUps(id).first();
  if (!pending) throw notFound("Pending follow-up");
  await pendingFollowUps(id).updateAll({ status: "completed", completedAt: new Date() });
  await db.orm.public.Lead.where({ id }).update({ nextFollowUpAt: null });
  await logActivity(sellerId, id, "follow_up", `Follow-up done: ${pending.note ?? "Follow up"}`);
  res.json(await getLead(sellerId, id));
});
