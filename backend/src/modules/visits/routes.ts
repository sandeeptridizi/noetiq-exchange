import { Router } from "express";
import { z } from "zod";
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
type VisitRow = NonNullable<Awaited<ReturnType<ReturnType<typeof sellerVisits>["first"]>>>;

function toVisit(v: VisitRow) {
  return {
    id: v.id,
    leadId: v.leadId ?? "",
    listingId: v.propertyId ?? undefined,
    projectId: v.projectId ?? undefined,
    ...toDateAndSlot(v.scheduledAt ?? v.preferredAt),
    mode: v.mode === "video" ? "video" : "in_person",
    attendees: v.attendees,
    notes: v.buyerNote ?? v.sellerNote ?? undefined,
    status: v.status,
    createdAt: iso(v.createdAt)!,
  };
}

visitRouter.get("/", async (req, res) => {
  const rows = await sellerVisits(sellerOf(req).sellerId).orderBy((v) => v.preferredAt.desc()).all();
  res.json(rows.map(toVisit));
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
  res.status(201).json(toVisit(created));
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
  res.json(toVisit(updated));
});
