import { type Request, Router } from "express";
import { z } from "zod";
import { badRequest, notFound } from "../../lib/errors.js";
import { iso } from "../../lib/format.js";
import { idParam, parse } from "../../lib/validate.js";
import { adminOf, requirePermission } from "../../middleware/auth.js";
import { db } from "../../prisma/db.js";
import { STATUS_LABELS } from "../leads/service.js";
import { actorNamer, audit } from "./shared.js";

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

const leadQuery = () =>
  db.orm.public.Lead.where((l) => l.deletedAt.isNull())
    .include("enquiries", (e) => e.orderBy((x) => x.createdAt.asc()).limit(1))
    .include("activities", (a) => a.orderBy((x) => x.createdAt.desc()));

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

async function toLeads(rows: LeadRow[]) {
  const name = await cachedNamer();
  return Promise.all(
    rows.map(async (l) => {
      const enquiry = l.enquiries[0];
      return {
        id: l.id,
        code: l.leadCode,
        name: l.name,
        phone: l.phone,
        email: l.email ?? "",
        buyerId: l.buyerId ?? undefined,
        listingId: l.propertyId ?? "",
        sellerId: l.sellerId ?? "",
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

leadsRouter.get("/leads", can, async (_req, res) => {
  const rows = await leadQuery()
    .orderBy((l) => l.createdAt.desc())
    .all();
  res.json(await toLeads(rows));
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

const toVisit = (v: {
  id: string;
  leadId: string | null;
  propertyId: string | null;
  sellerId: string;
  contactName: string;
  contactPhone: string;
  scheduledAt: Date | null;
  preferredAt: Date;
  status: VisitStatus;
  feedback: string | null;
}) => ({
  id: v.id,
  leadId: v.leadId ?? "",
  listingId: v.propertyId ?? "",
  sellerId: v.sellerId,
  buyerName: v.contactName,
  buyerPhone: v.contactPhone,
  scheduledAt: iso(v.scheduledAt ?? v.preferredAt)!,
  status: v.status,
  feedback: v.feedback ?? undefined,
});

leadsRouter.get("/site-visits", can, async (_req, res) => {
  const rows = await db.orm.public.SiteVisit.orderBy((v) => v.preferredAt.desc()).all();
  res.json(rows.map(toVisit));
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

  const updated = await db.orm.public.SiteVisit.where({ id }).update({
    status: body.status,
    ...(body.feedback !== undefined ? { feedback: body.feedback || null } : {}),
    ...(body.status === "completed" && !visit.completedAt ? { completedAt: new Date() } : {}),
  });
  if (body.status !== visit.status && visit.leadId) {
    await staffActivity(req, visit.leadId, "site_visit", `Site visit ${VISIT_LABELS[body.status].toLowerCase()}`);
  }
  await audit(req, "leads", `Site visit → ${VISIT_LABELS[body.status]}`, visit.contactName);
  res.json(toVisit(updated!));
});
