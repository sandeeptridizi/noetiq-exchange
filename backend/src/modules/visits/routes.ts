import { Router } from "express";
import { z } from "zod";
import { and, or } from "@prisma/orm-postgres/orm-client";
import { cut, decodeCursor, pageQuery } from "../../lib/cursor.js";
import { badRequest, conflict, notFound } from "../../lib/errors.js";
import { iso } from "../../lib/format.js";
import { notifyBuyer } from "../../lib/notify.js";
import { idParam, parse } from "../../lib/validate.js";
import { sellerOf } from "../../middleware/auth.js";
import { db } from "../../prisma/db.js";
import { logActivity, ownedLead, setLeadStatus } from "../leads/service.js";
import { describeVisitTime, slot, toDateAndSlot, toInstant } from "./time.js";

export const visitRouter = Router();

const sellerVisits = (sellerId: string) => db.orm.public.SiteVisit.where({ sellerId });
const visitCards = (query: ReturnType<typeof sellerVisits>) =>
  query.include("lead").include("property").include("project");
type VisitRow = NonNullable<Awaited<ReturnType<ReturnType<typeof visitCards>["first"]>>>;

const OPEN_VISIT = ["requested", "confirmed", "rescheduled"] as const;

/** Midnight today in India, so a visit later today still counts as upcoming. */
const startOfToday = () => toInstant(toDateAndSlot(new Date()).date, "12:00 AM");

/**
 * Upcoming is still open and on or after today (at the seller's time when one
 * is set, otherwise the buyer's); past is everything else.
 */
export function visitsWhen(sellerId: string, when?: "upcoming" | "past") {
  const visits = sellerVisits(sellerId);
  if (!when) return visits;
  const from = startOfToday();
  return when === "upcoming"
    ? visits
        .where((v) => v.status.in([...OPEN_VISIT]))
        .where((v) => or(v.scheduledAt.gte(from), and(v.scheduledAt.isNull(), v.preferredAt.gte(from))))
    : visits.where((v) =>
        or(v.status.notIn([...OPEN_VISIT]), v.scheduledAt.lt(from), and(v.scheduledAt.isNull(), v.preferredAt.lt(from))),
      );
}

function toVisit(v: VisitRow) {
  return {
    id: v.id,
    leadId: v.leadId ?? "",
    leadName: v.lead?.name ?? v.contactName,
    leadPhone: v.lead?.phone ?? v.contactPhone,
    leadCompany: v.lead?.companyName ?? undefined,
    leadEmail: v.lead?.email ?? undefined,
    listingId: v.propertyId ?? undefined,
    listingTitle: v.property?.title,
    projectId: v.projectId ?? undefined,
    projectName: v.project?.name,
    ...toDateAndSlot(v.scheduledAt ?? v.preferredAt),
    mode: v.mode === "video" ? "video" : "in_person",
    attendees: v.attendees,
    notes: v.buyerNote ?? v.sellerNote ?? undefined,
    status: v.status,
    createdAt: iso(v.createdAt)!,
  };
}

async function visitById(sellerId: string, id: string) {
  const row = await visitCards(sellerVisits(sellerId)).where({ id }).first();
  if (!row) throw notFound("Site visit");
  return toVisit(row);
}

const VISIT_CURSOR = { preferredAt: "date", id: "string" } as const;

/**
 * One page of visits: `{ items, nextCursor }`. `when=upcoming` lists the
 * soonest first, everything else the latest first, by the time the buyer asked
 * for. `date` (YYYY-MM-DD, India time) keeps one day's visits.
 */
visitRouter.get("/", async (req, res) => {
  const { sellerId } = sellerOf(req);
  const { cursor, limit, when, leadId, date } = parse(
    pageQuery(20, 100).extend({
      when: z.enum(["upcoming", "past"]).optional(),
      leadId: z.uuid().optional(),
      date: z.iso.date().optional(),
    }),
    req.query,
  );
  let query = visitsWhen(sellerId, when);
  if (leadId) query = query.where({ leadId });
  if (date) {
    const from = toInstant(date, "12:00 AM");
    const to = new Date(from.getTime() + 86_400_000);
    query = query.where((v) =>
      or(and(v.scheduledAt.gte(from), v.scheduledAt.lt(to)), and(v.scheduledAt.isNull(), v.preferredAt.gte(from), v.preferredAt.lt(to))),
    );
  }
  const after = decodeCursor(cursor, VISIT_CURSOR);
  const ordered = visitCards(query).orderBy(
    when === "upcoming"
      ? [(v) => v.preferredAt.asc(), (v) => v.id.asc()]
      : [(v) => v.preferredAt.desc(), (v) => v.id.desc()],
  );
  const { rows, nextCursor } = cut(await (after ? ordered.cursor(after) : ordered).limit(limit + 1).all(), limit, (v) => ({
    preferredAt: v.preferredAt,
    id: v.id,
  }));
  res.json({ items: rows.map(toVisit), nextCursor });
});

/** Upcoming visits per day for the next `days` days (India time), for the week strip. */
visitRouter.get("/days", async (req, res) => {
  const { days } = parse(z.object({ days: z.coerce.number().int().min(1).max(31).default(7) }), req.query);
  const from = startOfToday();
  const to = new Date(from.getTime() + days * 86_400_000);
  // Bounded by the window: only the two time columns of the open visits in it are read.
  const rows = await visitsWhen(sellerOf(req).sellerId, "upcoming")
    .where((v) => or(v.scheduledAt.lt(to), and(v.scheduledAt.isNull(), v.preferredAt.lt(to))))
    .select("scheduledAt", "preferredAt")
    .all();
  const counts = new Map<string, number>();
  for (const v of rows) {
    const { date } = toDateAndSlot(v.scheduledAt ?? v.preferredAt);
    counts.set(date, (counts.get(date) ?? 0) + 1);
  }
  res.json({ days: [...counts].map(([date, count]) => ({ date, count })) });
});

visitRouter.post("/", async (req, res) => {
  const { sellerId } = sellerOf(req);
  const body = parse(
    z.object({
      leadId: z.uuid(),
      date: z.iso.date("Choose a date."),
      slot,
      mode: z.enum(["in_person", "video"]),
      attendees: z.number().int().min(1).max(50).default(1),
    }),
    req.body,
  );
  const lead = await ownedLead(sellerId, body.leadId);
  const at = toInstant(body.date, body.slot);
  if (at < new Date()) throw badRequest("Pick a time in the future.", { date: "Pick a time in the future." });

  const created = await db.orm.public.SiteVisit.create({
    sellerId,
    leadId: lead.id,
    buyerId: lead.buyerId,
    propertyId: lead.propertyId,
    projectId: lead.projectId,
    contactName: lead.name,
    contactPhone: lead.phone,
    preferredAt: at,
    scheduledAt: at,
    status: "confirmed",
    mode: body.mode,
    attendees: body.attendees,
  });
  if (lead.status !== "site_visit_scheduled") await setLeadStatus(sellerId, lead.id, "site_visit_scheduled");
  await logActivity(sellerId, lead.id, "site_visit", `Site visit scheduled for ${body.date}, ${body.slot}`);
  if (lead.buyerId) {
    await notifyBuyer(lead.buyerId, {
      kind: "visit",
      title: "Site visit scheduled",
      body: `The seller has scheduled a visit for ${describeVisitTime(at)}.`,
      href: "/dashboard/site-visits",
    });
  }
  res.status(201).json(await visitById(sellerId, created.id));
});

visitRouter.patch("/:id", async (req, res) => {
  const { sellerId } = sellerOf(req);
  const id = idParam(req.params["id"], "Site visit");
  const visit = await sellerVisits(sellerId).where({ id }).first();
  if (!visit) throw notFound("Site visit");
  const body = parse(
    z.object({
      status: z.enum(["confirmed", "rescheduled", "completed", "cancelled", "no_show"]),
      date: z.iso.date().optional(),
      slot: slot.optional(),
    }),
    req.body,
  );
  if (["completed", "cancelled", "no_show"].includes(visit.status)) throw conflict("This visit is already closed.");

  let scheduledAt: Date | undefined;
  if (body.status === "rescheduled") {
    if (!body.date || !body.slot) throw badRequest("Choose the new date and time.");
    scheduledAt = toInstant(body.date, body.slot);
    if (scheduledAt < new Date()) throw badRequest("Pick a time in the future.");
  }

  const updated = await db.orm.public.SiteVisit.where({ id }).update({
    status: body.status,
    ...(scheduledAt ? { scheduledAt } : {}),
    ...(body.status === "confirmed" && !visit.scheduledAt ? { scheduledAt: visit.preferredAt } : {}),
    ...(body.status === "completed" ? { completedAt: new Date() } : {}),
  });
  if (!updated) throw notFound("Site visit");

  if (visit.leadId) {
    if (body.status === "completed") await setLeadStatus(sellerId, visit.leadId, "site_visit_done");
    const label = body.status.replace("_", " ");
    const when = scheduledAt ? ` · ${body.date} ${body.slot}` : "";
    await logActivity(sellerId, visit.leadId, "site_visit", `Site visit ${label}${when}`);
  }
  if (visit.buyerId && body.status !== "no_show") {
    const at = describeVisitTime(updated.scheduledAt ?? updated.preferredAt);
    const message = {
      confirmed: ["Site visit confirmed", `The seller confirmed your visit for ${at}.`],
      rescheduled: ["Site visit rescheduled", `The seller moved your visit to ${at}.`],
      completed: ["Site visit completed", "Thanks for visiting. Send the seller an enquiry if you'd like to take it forward."],
      cancelled: ["Site visit cancelled", `The seller cancelled the visit planned for ${at}.`],
    }[body.status];
    await notifyBuyer(visit.buyerId, { kind: "visit", title: message[0]!, body: message[1]!, href: "/dashboard/site-visits" });
  }
  res.json(await visitById(sellerId, id));
});
