import { type Request, Router } from "express";
import { z } from "zod";
import { and, type Condition, or } from "@prisma/orm-postgres/orm-client";
import { cut, decodeCursor, likeText, pageQuery, searchWords, seek } from "../../lib/cursor.js";
import { badRequest, notFound } from "../../lib/errors.js";
import { iso } from "../../lib/format.js";
import { idParam, parse } from "../../lib/validate.js";
import { adminOf, requirePermission } from "../../middleware/auth.js";
import { db } from "../../prisma/db.js";
import { LEAD_SOURCES, STATUS_LABELS } from "../leads/service.js";
import { actorNamer, audit, isUuid, sellerBriefs } from "./shared.js";

/** CRM: every lead on the platform, staff assignment, follow-ups and site visits. */
export const leadsRouter = Router();
const can = requirePermission("leads");

type LeadStatus = keyof typeof STATUS_LABELS;
const leadStatus = z.enum(Object.keys(STATUS_LABELS) as [LeadStatus, ...LeadStatus[]]);
const priority = z.enum(["low", "medium", "high", "hot"]);

/** Activity types the panel knows; the rest (sms, meeting) read as notes. */
const PANEL_ACTIVITY = ["note", "call", "email", "whatsapp", "status_change", "assignment", "site_visit", "follow_up"] as const;
type PanelActivity = (typeof PANEL_ACTIVITY)[number];
const panelActivity = (type: string): PanelActivity =>
  (PANEL_ACTIVITY as readonly string[]).includes(type) ? (type as PanelActivity) : "note";

const VISIT_LABELS = {
  requested: "Requested",
  confirmed: "Confirmed",
  rescheduled: "Rescheduled",
  completed: "Completed",
  cancelled: "Cancelled",
  no_show: "No show",
} as const;
type VisitStatus = keyof typeof VISIT_LABELS;

const istDateTime = (at: Date) =>
  at.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

/* ---------------- Leads ---------------- */

const liveLeads = () => db.orm.public.Lead.where((l) => l.deletedAt.isNull());

const leadQuery = () =>
  liveLeads()
    .include("enquiries", (e) => e.orderBy((x) => x.createdAt.asc()).limit(1))
    .include("activities", (a) => a.orderBy((x) => x.createdAt.desc()))
    .include("property", (p) => p.select("id", "title", "listingCode"))
    .include("siteVisits", (v) => v.orderBy([(x) => x.createdAt.desc(), (x) => x.id.desc()]).select("id", "status").limit(1));

type LeadRow = NonNullable<Awaited<ReturnType<ReturnType<typeof leadQuery>["first"]>>>;

/** Seller names are looked up once per request, however many activities they wrote. */
async function cachedNamer() {
  const name = await actorNamer();
  const cache = new Map<string, Promise<string>>();
  return (type: string | null, id: string | null) => {
    const key = `${type}:${id}`;
    if (!cache.has(key)) cache.set(key, name(type, id));
    return cache.get(key)!;
  };
}

/** A listing as a row of another list shows it. */
const listingBrief = (p: { id: string; title: string; listingCode: string } | null | undefined) =>
  p ? { id: p.id, title: p.title, code: p.listingCode } : null;

async function toLeads(rows: LeadRow[]) {
  const [name, sellers] = await Promise.all([cachedNamer(), sellerBriefs(rows.map((l) => l.sellerId))]);
  return Promise.all(
    rows.map(async (l) => {
      const enquiry = l.enquiries[0];
      const visit = l.siteVisits[0];
      return {
        id: l.id,
        code: l.leadCode,
        name: l.name,
        phone: l.phone,
        email: l.email ?? "",
        buyerId: l.buyerId ?? undefined,
        listingId: l.propertyId ?? "",
        sellerId: l.sellerId ?? "",
        listing: listingBrief(l.property),
        seller: (l.sellerId && sellers.get(l.sellerId)) || null,
        visit: visit ? { id: visit.id, status: visit.status } : null,
        // The panel has no "other" source.
        source: l.source === "other" ? ("manual" as const) : l.source,
        enquiryType: enquiry?.type ?? "general",
        message: enquiry?.message ?? l.requirement ?? "",
        status: l.status === "closed" ? ("lost" as const) : l.status,
        priority: l.priority,
        assignedTo: l.assignedAdminId ?? undefined,
        createdAt: iso(l.createdAt)!,
        nextFollowUpAt: iso(l.nextFollowUpAt),
        utm: l.utmSource
          ? { source: l.utmSource, medium: l.utmMedium ?? "", campaign: l.utmCampaign ?? "" }
          : undefined,
        activities: await Promise.all(
          l.activities.map(async (a) => ({
            id: a.id,
            type: panelActivity(a.type),
            text: a.content ?? "",
            by: a.actorId ? await name(a.actorType, a.actorId) : a.type === "assignment" ? "Auto-assign" : "System",
            at: iso(a.createdAt)!,
          })),
        ),
      };
    }),
  );
}

async function leadById(id: string) {
  const row = await leadQuery().where({ id }).first();
  if (!row) throw notFound("Lead");
  return (await toLeads([row]))[0]!;
}

async function liveLead(id: string) {
  const lead = await db.orm.public.Lead.where({ id })
    .where((l) => l.deletedAt.isNull())
    .first();
  if (!lead) throw notFound("Lead");
  return lead;
}

const staffActivity = (req: Request, leadId: string, type: PanelActivity, content: string) =>
  db.orm.public.LeadActivity.create({
    leadId,
    type,
    content,
    actorType: adminOf(req).type,
    actorId: adminOf(req).id,
  });

/** Follow-ups the panel sets; a seller's own reminders on the same lead are left alone. */
const staffFollowUps = (leadId: string) =>
  db.orm.public.FollowUp.where({ leadId, status: "pending" }).where((f) => f.assigneeType.in(["super_admin", "admin"]));

const DAY_MS = 86_400_000;
const IST_OFFSET_MS = 330 * 60_000;

/** Follow-up windows: overdue is before now, today runs to midnight India time, upcoming is after that. */
function followUpBounds() {
  const now = new Date();
  const endOfToday = new Date(Math.floor((now.getTime() + IST_OFFSET_MS) / DAY_MS) * DAY_MS + DAY_MS - IST_OFFSET_MS);
  return { now, endOfToday };
}

type FollowUpWindow = "any" | "overdue" | "today" | "upcoming";
type DateColumn = { isNotNull(): Condition; lt(v: Date): Condition; gte(v: Date): Condition };

/** The condition "a follow-up is set, in `window`" on a lead's nextFollowUpAt. */
function due(column: DateColumn, window: FollowUpWindow): Condition {
  const { now, endOfToday } = followUpBounds();
  if (window === "overdue") return and(column.isNotNull(), column.lt(now));
  if (window === "today") return and(column.isNotNull(), column.gte(now), column.lt(endOfToday));
  if (window === "upcoming") return and(column.isNotNull(), column.gte(endOfToday));
  return column.isNotNull();
}

const leadList = pageQuery(12).extend({
  q: z.string().trim().max(100).optional(),
  status: leadStatus.optional(),
  source: z.enum(LEAD_SOURCES).optional(),
  priority: priority.optional(),
  /** A staff id, or "unassigned". */
  assignee: z.union([z.literal("unassigned"), z.uuid()]).optional(),
  /** Only leads with a follow-up set, in that window, soonest first. */
  followUp: z.enum(["any", "overdue", "today", "upcoming"]).optional(),
});
const LEAD_CURSOR = { createdAt: "date", id: "string" } as const;
const FOLLOW_UP_CURSOR = { nextFollowUpAt: "date", id: "string" } as const;

/**
 * One page of leads, filtered and searched in the database: newest first, or
 * with `followUp` the soonest follow-up first. `total` comes with the first page.
 */
leadsRouter.get("/leads", can, async (req, res) => {
  const { cursor, limit, q, status, source, priority: prio, assignee, followUp } = parse(leadList, req.query);
  let query = leadQuery();
  // "Closed" reads as lost, and "other" as manual, in the panel.
  if (status) query = status === "lost" ? query.where((l) => l.status.in(["lost", "closed"])) : query.where({ status });
  if (source) query = source === "manual" ? query.where((l) => l.source.in(["manual", "other"])) : query.where({ source });
  if (prio) query = query.where({ priority: prio });
  if (assignee) query = assignee === "unassigned" ? query.where((l) => l.assignedAdminId.isNull()) : query.where({ assignedAdminId: assignee });
  for (const word of searchWords(q)) {
    const like = likeText(word);
    query = query.where((l) =>
      or(
        l.name.ilike(like),
        l.leadCode.ilike(like),
        l.phone.ilike(like),
        l.email.ilike(like),
        l.property.some((p) => p.title.ilike(like)),
        ...(isUuid(word) ? [l.id.eq(word)] : []),
      ),
    );
  }

  if (followUp) {
    query = query.where((l) => due(l.nextFollowUpAt, followUp));
    const total = cursor ? undefined : (await query.aggregate((a) => ({ n: a.count() }))).n;
    // nextFollowUpAt is nullable; with the nulls filtered out the keyset is built with seek().
    const after = decodeCursor(cursor, FOLLOW_UP_CURSOR);
    const rows = await (after ? query.where((l) => seek([[l.nextFollowUpAt, "asc", after.nextFollowUpAt], [l.id, "asc", after.id]])) : query)
      .orderBy([(l) => l.nextFollowUpAt.asc(), (l) => l.id.asc()])
      .limit(limit + 1)
      .all();
    const page = cut(rows, limit, (l) => ({ nextFollowUpAt: l.nextFollowUpAt, id: l.id }));
    return res.json({ items: await toLeads(page.rows), nextCursor: page.nextCursor, total });
  }

  const total = cursor ? undefined : (await query.aggregate((a) => ({ n: a.count() }))).n;
  const after = decodeCursor(cursor, LEAD_CURSOR);
  const ordered = query.orderBy([(l) => l.createdAt.desc(), (l) => l.id.desc()]);
  const page = cut(await (after ? ordered.cursor(after) : ordered).limit(limit + 1).all(), limit, (l) => ({ createdAt: l.createdAt, id: l.id }));
  res.json({ items: await toLeads(page.rows), nextCursor: page.nextCursor, total });
});

/** Counts for the pipeline strip, the tabs and the follow-up columns. "Closed" counts as lost. */
leadsRouter.get("/leads/summary", can, async (_req, res) => {
  const dueCount = (window: FollowUpWindow) =>
    liveLeads()
      .where((l) => due(l.nextFollowUpAt, window))
      .aggregate((a) => ({ n: a.count() }))
      .then((r) => r.n);
  const [groups, any, overdue, today, upcoming, visits] = await Promise.all([
    liveLeads()
      .groupBy("status")
      .aggregate((a) => ({ n: a.count() })),
    dueCount("any"),
    dueCount("overdue"),
    dueCount("today"),
    dueCount("upcoming"),
    db.orm.public.SiteVisit.groupBy("status").aggregate((a) => ({ n: a.count() })),
  ]);
  const byStatus = Object.fromEntries(Object.keys(STATUS_LABELS).map((k) => [k, 0])) as Record<LeadStatus, number>;
  for (const g of groups) byStatus[g.status === "closed" ? "lost" : g.status] += g.n;
  const visitsByStatus = Object.fromEntries(Object.keys(VISIT_LABELS).map((k) => [k, 0])) as Record<VisitStatus, number>;
  for (const g of visits) visitsByStatus[g.status] += g.n;
  res.json({
    total: groups.reduce((a, g) => a + g.n, 0),
    byStatus,
    followUps: { total: any, overdue, today, upcoming },
    visits: { total: visits.reduce((a, g) => a + g.n, 0), byStatus: visitsByStatus },
  });
});

leadsRouter.get("/leads/:id", can, async (req, res) => {
  res.json(await leadById(idParam(req.params.id, "Lead")));
});

leadsRouter.post("/leads/assign", can, async (req, res) => {
  const body = parse(z.object({ ids: z.array(z.uuid()).min(1, "Select at least one lead.").max(500), adminId: z.uuid() }), req.body);
  const assignee = await db.orm.public.Admin.where({ id: body.adminId })
    .where((a) => a.deletedAt.isNull())
    .first();
  if (!assignee) {
    if (await db.orm.public.SuperAdmin.where({ id: body.adminId }).first()) {
      throw badRequest("Super Admins can't be assigned leads. Pick a staff member.", { adminId: "Pick a staff member." });
    }
    throw badRequest("Pick a staff member.", { adminId: "Pick a staff member." });
  }
  const me = adminOf(req);
  const leads = await db.orm.public.Lead.where((l) => l.id.in(body.ids))
    .where((l) => l.deletedAt.isNull())
    .all();
  if (!leads.length) throw notFound("Lead");
  const changing = leads.filter((l) => l.assignedAdminId !== assignee.id);

  await db.transaction(async (tx) => {
    for (const lead of changing) {
      await tx.orm.public.Lead.where({ id: lead.id }).update({ assignedAdminId: assignee.id, assignedAt: new Date() });
      await tx.orm.public.LeadActivity.create({
        leadId: lead.id,
        type: "assignment",
        content: `Assigned to ${assignee.name}`,
        actorType: me.type,
        actorId: me.id,
      });
    }
  });
  if (changing.length) {
    const n = changing.length;
    await audit(req, "leads", `Assigned ${n} lead${n > 1 ? "s" : ""} to ${assignee.name}`, changing.map((l) => l.leadCode).join(", "));
  }
  const rows = await leadQuery()
    .where((l) => l.id.in(leads.map((x) => x.id)))
    .orderBy((l) => l.createdAt.desc())
    .all();
  res.json(await toLeads(rows));
});

leadsRouter.patch("/leads/:id", can, async (req, res) => {
  const id = idParam(req.params.id, "Lead");
  const body = parse(
    z.object({
      status: leadStatus.optional(),
      priority: priority.optional(),
      nextFollowUpAt: z.iso.datetime({ offset: true, error: "Choose a valid date and time." }).nullable().optional(),
    }),
    req.body,
  );
  const lead = await liveLead(id);
  const me = adminOf(req);

  if (body.priority && body.priority !== lead.priority) {
    await db.orm.public.Lead.where({ id }).update({ priority: body.priority });
    await audit(req, "leads", `Set lead priority ${body.priority}`, lead.leadCode);
  }

  const current = lead.status === "closed" ? "lost" : lead.status;
  if (body.status && body.status !== current) {
    const closing = body.status === "converted" || body.status === "lost";
    await db.transaction(async (tx) => {
      await tx.orm.public.Lead.where({ id }).update({
        status: body.status!,
        ...(body.status === "converted" ? { convertedAt: new Date() } : {}),
        ...(closing ? { nextFollowUpAt: null } : {}),
      });
      if (closing) {
        await tx.orm.public.FollowUp.where({ leadId: id, status: "pending" })
          .where((f) => f.assigneeType.in(["super_admin", "admin"]))
          .updateAll({ status: "cancelled" });
      }
      await tx.orm.public.LeadActivity.create({
        leadId: id,
        type: "status_change",
        content: `Status changed to ${STATUS_LABELS[body.status!]}`,
        actorType: me.type,
        actorId: me.id,
      });
    });
    await audit(req, "leads", `Lead → ${STATUS_LABELS[body.status]}`, lead.leadCode);
  }

  if (body.nextFollowUpAt !== undefined) {
    await staffFollowUps(id).updateAll({ status: "cancelled" });
    if (body.nextFollowUpAt === null) {
      await db.orm.public.Lead.where({ id }).update({ nextFollowUpAt: null });
      await audit(req, "leads", "Cleared follow-up", lead.leadCode);
    } else {
      const dueAt = new Date(body.nextFollowUpAt);
      await db.orm.public.FollowUp.create({ leadId: id, assigneeType: me.type, assigneeId: me.id, dueAt, note: "Follow up" });
      await db.orm.public.Lead.where({ id }).update({ nextFollowUpAt: dueAt });
      await staffActivity(req, id, "follow_up", `Follow-up set for ${istDateTime(dueAt)}`);
      await audit(req, "leads", `Set follow-up for ${istDateTime(dueAt)}`, lead.leadCode);
    }
  }
  res.json(await leadById(id));
});

leadsRouter.post("/leads/:id/activities", can, async (req, res) => {
  const id = idParam(req.params.id, "Lead");
  const body = parse(
    z.object({ type: z.enum(["note", "call", "email", "whatsapp"]), text: z.string().trim().min(1, "Write a note.").max(2000) }),
    req.body,
  );
  const lead = await liveLead(id);
  await staffActivity(req, id, body.type, body.text);
  if (body.type !== "note") await db.orm.public.Lead.where({ id }).update({ lastContactedAt: new Date() });
  await audit(req, "leads", body.type === "note" ? "Added lead note" : `Logged ${body.type} on lead`, lead.leadCode);
  res.status(201).json(await leadById(id));
});

/* ---------------- Site visits ---------------- */

const visitQuery = () => db.orm.public.SiteVisit.include("property", (p) => p.select("id", "title", "listingCode"));

type VisitRow = NonNullable<Awaited<ReturnType<ReturnType<typeof visitQuery>["first"]>>>;

async function toVisits(rows: VisitRow[]) {
  const sellers = await sellerBriefs(rows.map((v) => v.sellerId));
  return rows.map((v) => ({
    id: v.id,
    leadId: v.leadId ?? "",
    listingId: v.propertyId ?? "",
    sellerId: v.sellerId,
    listing: listingBrief(v.property),
    seller: sellers.get(v.sellerId) ?? null,
    buyerName: v.contactName,
    buyerPhone: v.contactPhone,
    scheduledAt: iso(v.scheduledAt ?? v.preferredAt)!,
    status: v.status,
    feedback: v.feedback ?? undefined,
  }));
}

async function visitById(id: string) {
  const row = await visitQuery().where({ id }).first();
  if (!row) throw notFound("Site visit");
  return (await toVisits([row]))[0]!;
}

const visitList = pageQuery(12).extend({
  status: z.enum(Object.keys(VISIT_LABELS) as [VisitStatus, ...VisitStatus[]]).optional(),
});
const VISIT_CURSOR = { preferredAt: "date", id: "string" } as const;

/** One page of site visits, latest first by the time the buyer asked for. `total` comes with the first page. */
leadsRouter.get("/site-visits", can, async (req, res) => {
  const { cursor, limit, status } = parse(visitList, req.query);
  let query = visitQuery();
  if (status) query = query.where({ status });
  const total = cursor ? undefined : (await query.aggregate((a) => ({ n: a.count() }))).n;
  const after = decodeCursor(cursor, VISIT_CURSOR);
  const ordered = query.orderBy([(v) => v.preferredAt.desc(), (v) => v.id.desc()]);
  const page = cut(await (after ? ordered.cursor(after) : ordered).limit(limit + 1).all(), limit, (v) => ({ preferredAt: v.preferredAt, id: v.id }));
  res.json({ items: await toVisits(page.rows), nextCursor: page.nextCursor, total });
});

leadsRouter.patch("/site-visits/:id", can, async (req, res) => {
  const id = idParam(req.params.id, "Site visit");
  const body = parse(
    z.object({
      status: z.enum(Object.keys(VISIT_LABELS) as [VisitStatus, ...VisitStatus[]]),
      feedback: z.string().trim().max(2000).optional(),
    }),
    req.body,
  );
  const visit = await db.orm.public.SiteVisit.where({ id }).first();
  if (!visit) throw notFound("Site visit");

  await db.orm.public.SiteVisit.where({ id }).update({
    status: body.status,
    ...(body.feedback !== undefined ? { feedback: body.feedback || null } : {}),
    ...(body.status === "completed" && !visit.completedAt ? { completedAt: new Date() } : {}),
  });
  if (body.status !== visit.status && visit.leadId) {
    await staffActivity(req, visit.leadId, "site_visit", `Site visit ${VISIT_LABELS[body.status].toLowerCase()}`);
  }
  await audit(req, "leads", `Site visit → ${VISIT_LABELS[body.status]}`, visit.contactName);
  res.json(await visitById(id));
});
