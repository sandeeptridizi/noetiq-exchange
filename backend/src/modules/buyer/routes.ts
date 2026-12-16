import bcrypt from "bcryptjs";
import { Router } from "express";
import { and, or } from "@prisma/orm-postgres/orm-client";
import { z } from "zod";
import { cut, decodeCursor, pageQuery } from "../../lib/cursor.js";
import { ApiError, badRequest, conflict, notFound } from "../../lib/errors.js";
import { iso, money } from "../../lib/format.js";
import { notifyBuyer, notifySeller } from "../../lib/notify.js";
import { email, idParam, parse, password } from "../../lib/validate.js";
import { buyerOf } from "../../middleware/auth.js";
import { db } from "../../prisma/db.js";
import { categorySlugs, cityByName } from "../meta/service.js";
import { liveProperty, purposeOf, recordInterest } from "../public/enquiries.js";
import { compactFilters, filterSchema, type ListingFilters } from "../public/filters.js";
import { bumpCounter, bumpDailyStat, countListings } from "../public/listings.js";
import { describeVisitTime, slot, toDateAndSlot, toInstant } from "../visits/time.js";
import { buyerProfile, preferencesOf } from "./profile.js";

/** Mounted at /api/buyer behind `requireBuyer`: the logged-in buyer's own data. */
export const buyerRouter = Router();

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------
buyerRouter.get("/me", async (req, res) => {
  res.json(await buyerProfile(buyerOf(req).buyerId));
});

const budget = z.number().min(0).max(1_000_000_000_000).nullable();

const profileSchema = z
  .object({
    name: z.string().trim().min(2, "Enter your full name.").max(100),
    email,
    city: z.string().min(1).max(60),
    buyerType: z.enum(["individual", "investor", "corporate"]),
    company: z.string().trim().max(150).nullable(),
    interests: z.array(z.string().max(40)).max(20),
    budgetMin: budget,
    budgetMax: budget,
    notifyEmail: z.boolean(),
    notifySms: z.boolean(),
    notifyWhatsapp: z.boolean(),
  })
  .partial()
  .refine((v) => v.budgetMin == null || v.budgetMax == null || v.budgetMin <= v.budgetMax, {
    path: ["budget"],
    message: "Minimum budget is above maximum.",
  });

// The mobile number is the login identity, so it is not editable here.
buyerRouter.patch("/me", async (req, res) => {
  const { buyerId } = buyerOf(req);
  const body = parse(profileSchema, req.body);
  const buyer = await db.orm.public.Buyer.where({ id: buyerId }).first();
  if (!buyer) throw notFound("Account");

  if (body.email && body.email !== buyer.email) {
    if (await db.orm.public.Buyer.where({ email: body.email }).first()) {
      throw conflict("That email is already registered.", { email: "That email is already registered." });
    }
  }
  const prefs = preferencesOf(buyer.preferences);
  if (body.city !== undefined) prefs.city = (await cityByName(body.city)).name;
  if (body.interests !== undefined) prefs.interests = await categorySlugs(body.interests);
  if (body.notifyEmail !== undefined) prefs.notifyEmail = body.notifyEmail;
  if (body.notifySms !== undefined) prefs.notifySms = body.notifySms;
  if (body.notifyWhatsapp !== undefined) prefs.notifyWhatsapp = body.notifyWhatsapp;

  await db.orm.public.Buyer.where({ id: buyerId }).update({
    ...(body.name !== undefined ? { name: body.name } : {}),
    ...(body.email !== undefined && body.email !== buyer.email ? { email: body.email, emailVerifiedAt: null } : {}),
    ...(body.buyerType !== undefined ? { buyerType: body.buyerType } : {}),
    ...(body.company !== undefined ? { companyName: body.company || null } : {}),
    ...(body.budgetMin !== undefined ? { budgetMin: body.budgetMin == null ? null : money(body.budgetMin) } : {}),
    ...(body.budgetMax !== undefined ? { budgetMax: body.budgetMax == null ? null : money(body.budgetMax) } : {}),
    preferences: prefs as Record<string, never>,
  });
  res.json(await buyerProfile(buyerId));
});

/** Sets a first password (accounts start OTP-only) or changes an existing one. */
buyerRouter.put("/me/password", async (req, res) => {
  const { buyerId, sessionId } = buyerOf(req);
  const body = parse(z.object({ current: z.string().max(72).optional(), next: password }), req.body);
  const buyer = await db.orm.public.Buyer.where({ id: buyerId }).first();
  if (!buyer) throw notFound("Account");
  if (buyer.passwordHash && !(await bcrypt.compare(body.current ?? "", buyer.passwordHash))) {
    throw new ApiError(400, "INVALID_CREDENTIALS", "Your current password is incorrect.", {
      current: "Your current password is incorrect.",
    });
  }
  await db.orm.public.Buyer.where({ id: buyerId }).update({ passwordHash: await bcrypt.hash(body.next, 12) });
  // Other devices must log in again with the new password.
  await db.orm.public.Session.where({ accountType: "buyer", accountId: buyerId })
    .where((s) => s.revokedAt.isNull())
    .where((s) => s.id.neq(sessionId))
    .updateAll({ revokedAt: new Date() });
  res.status(204).end();
});

// ---------------------------------------------------------------------------
// Shortlist
// ---------------------------------------------------------------------------
const shortlistIds = async (buyerId: string) =>
  (
    await db.orm.public.Shortlist.where({ buyerId })
      .orderBy((s) => s.createdAt.desc())
      .select("propertyId")
      .all()
  ).map((s) => s.propertyId);

/** Returns true when the property was newly added. */
async function addToShortlist(buyerId: string, propertyId: string) {
  if (await db.orm.public.Shortlist.where({ buyerId, propertyId }).first()) return false;
  const property = await db.orm.public.Property.where({ id: propertyId })
    .where((p) => p.deletedAt.isNull())
    .select("id")
    .first();
  if (!property) return false;
  try {
    await db.orm.public.Shortlist.create({ buyerId, propertyId });
  } catch {
    return false; // added by a parallel request
  }
  await bumpCounter(propertyId, "shortlists");
  await bumpDailyStat(propertyId, "shortlists");
  await db.orm.public.ListingEvent.create({ propertyId, buyerId, type: "shortlist" });
  return true;
}

buyerRouter.get("/shortlist", async (req, res) => {
  res.json(await shortlistIds(buyerOf(req).buyerId));
});

buyerRouter.put("/shortlist/:propertyId", async (req, res) => {
  const { buyerId } = buyerOf(req);
  await addToShortlist(buyerId, idParam(req.params["propertyId"], "Property"));
  res.json(await shortlistIds(buyerId));
});

buyerRouter.delete("/shortlist/:propertyId", async (req, res) => {
  const { buyerId } = buyerOf(req);
  const propertyId = idParam(req.params["propertyId"], "Property");
  const removed = await db.orm.public.Shortlist.where({ buyerId, propertyId }).delete();
  if (removed) await bumpCounter(propertyId, "shortlists", -1);
  res.json(await shortlistIds(buyerId));
});

/** Keeps what a guest shortlisted before logging in. */
buyerRouter.post("/shortlist/merge", async (req, res) => {
  const { buyerId } = buyerOf(req);
  const { ids } = parse(z.object({ ids: z.array(z.uuid()).max(60) }), req.body);
  for (const id of ids) await addToShortlist(buyerId, id);
  res.json(await shortlistIds(buyerId));
});

// ---------------------------------------------------------------------------
// Saved searches
// ---------------------------------------------------------------------------
const savedSearches = (buyerId: string) => db.orm.public.SavedSearch.where({ buyerId });
type SavedSearchRow = NonNullable<Awaited<ReturnType<ReturnType<typeof savedSearches>["first"]>>>;

async function toSavedSearch(s: SavedSearchRow) {
  const filters = (s.filters ?? {}) as ListingFilters;
  const [matches, newMatches] = await Promise.all([
    countListings(filters),
    // Listings published since the buyer last opened this search.
    countListings(filters, s.lastAlertedAt ?? s.createdAt),
  ]);
  return {
    id: s.id,
    name: s.name,
    filters,
    alerts: s.alertFrequency !== "never",
    frequency: s.alertFrequency === "never" ? ("daily" as const) : s.alertFrequency,
    createdAt: iso(s.createdAt)!,
    matches,
    newMatches,
  };
}

buyerRouter.get("/saved-searches", async (req, res) => {
  const rows = await savedSearches(buyerOf(req).buyerId).orderBy((s) => s.createdAt.desc()).all();
  res.json(await Promise.all(rows.map(toSavedSearch)));
});

buyerRouter.post("/saved-searches", async (req, res) => {
  const { buyerId } = buyerOf(req);
  const body = parse(z.object({ name: z.string().trim().min(1, "Name this search.").max(120), filters: filterSchema }), req.body);
  const { total } = await savedSearches(buyerId).aggregate((a) => ({ total: a.count() }));
  if (total >= 30) throw conflict("You can keep up to 30 saved searches. Delete one to add another.");
  const created = await db.orm.public.SavedSearch.create({
    buyerId,
    name: body.name,
    filters: compactFilters(body.filters) as Record<string, never>,
    alertFrequency: "daily",
    alertChannels: ["email", "sms"],
  });
  res.status(201).json(await toSavedSearch(created));
});

buyerRouter.patch("/saved-searches/:id", async (req, res) => {
  const id = idParam(req.params["id"], "Saved search");
  const body = parse(
    z.object({
      name: z.string().trim().min(1).max(120).optional(),
      alerts: z.boolean().optional(),
      frequency: z.enum(["instant", "daily", "weekly"]).optional(),
      /** The buyer opened the results, so nothing is "new" any more. */
      seen: z.literal(true).optional(),
    }),
    req.body,
  );
  const mine = savedSearches(buyerOf(req).buyerId).where({ id });
  const current = await mine.first();
  if (!current) throw notFound("Saved search");

  const frequency = body.frequency ?? (current.alertFrequency === "never" ? "daily" : current.alertFrequency);
  const alerts = body.alerts ?? (body.frequency ? true : current.alertFrequency !== "never");
  const updated = await mine.update({
    ...(body.name ? { name: body.name } : {}),
    alertFrequency: alerts ? frequency : "never",
    ...(body.seen ? { lastAlertedAt: new Date() } : {}),
  });
  if (!updated) throw notFound("Saved search");
  res.json(await toSavedSearch(updated));
});

buyerRouter.delete("/saved-searches/:id", async (req, res) => {
  const id = idParam(req.params["id"], "Saved search");
  const deleted = await savedSearches(buyerOf(req).buyerId).where({ id }).delete();
  if (!deleted) throw notFound("Saved search");
  res.status(204).end();
});

// ---------------------------------------------------------------------------
// Enquiries
// ---------------------------------------------------------------------------
/**
 * What the buyer sees of the seller's pipeline, as the lead statuses behind
 * each step. Every lead status is in exactly one group. Internal CRM notes are
 * never exposed.
 */
const ENQUIRY_STATUSES = {
  sent: ["new"],
  responded: ["contacted", "qualified", "site_visit_scheduled", "site_visit_done", "negotiation"],
  closed: ["converted", "lost", "closed"],
} as const;
type EnquiryStatus = keyof typeof ENQUIRY_STATUSES;

function enquiryStatus(leadStatus: string): EnquiryStatus {
  if ((ENQUIRY_STATUSES.sent as readonly string[]).includes(leadStatus)) return "sent";
  if ((ENQUIRY_STATUSES.closed as readonly string[]).includes(leadStatus)) return "closed";
  return "responded";
}

/** The enquiries the buyer sent about a listing (visit requests are listed as visits). */
const buyerEnquiries = (buyerId: string, status?: EnquiryStatus) => {
  const mine = db.orm.public.Enquiry.where({ buyerId, type: "general" }).where((e) => e.propertyId.isNotNull());
  return status ? mine.where((e) => e.lead.some((l) => l.status.in([...ENQUIRY_STATUSES[status]]))) : mine;
};

const ENQUIRY_CURSOR = { createdAt: "date", id: "string" } as const;

/** Newest first. `status` is the buyer-facing step (sent, responded, closed). */
buyerRouter.get("/enquiries", async (req, res) => {
  const { cursor, limit, status } = parse(
    pageQuery(10, 50).extend({ status: z.enum(["sent", "responded", "closed"]).optional() }),
    req.query,
  );
  const after = decodeCursor(cursor, ENQUIRY_CURSOR);
  const ordered = buyerEnquiries(buyerOf(req).buyerId, status)
    .include("lead")
    .orderBy([(e) => e.createdAt.desc(), (e) => e.id.desc()]);
  const { rows, nextCursor } = cut(await (after ? ordered.cursor(after) : ordered).limit(limit + 1).all(), limit, (e) => ({
    createdAt: e.createdAt,
    id: e.id,
  }));
  res.json({
    items: rows.map((e) => ({
      id: e.id,
      code: e.lead.leadCode,
      propertyId: e.propertyId!,
      message: e.message ?? "",
      purpose: purposeOf(e.lead.requirement),
      createdAt: iso(e.createdAt)!,
      status: enquiryStatus(e.lead.status),
    })),
    nextCursor,
  });
});

// ---------------------------------------------------------------------------
// Site visits
// ---------------------------------------------------------------------------
const buyerVisits = (buyerId: string) => db.orm.public.SiteVisit.where({ buyerId });
type VisitRow = NonNullable<Awaited<ReturnType<ReturnType<typeof buyerVisits>["first"]>>>;

const OPEN_VISIT = ["requested", "confirmed", "rescheduled"] as const;

/** Midnight today in India, so a visit later today still counts as upcoming. */
const startOfToday = () => toInstant(toDateAndSlot(new Date()).date, "12:00 AM");

/**
 * The buyer's visits, optionally split as the Site visits page shows them:
 * upcoming is still open and on or after today (at the seller's time if they
 * set one); past is everything else.
 */
function listedVisits(buyerId: string, when?: "upcoming" | "past") {
  const listed = buyerVisits(buyerId).where((v) => v.propertyId.isNotNull());
  if (!when) return listed;
  const from = startOfToday();
  return when === "upcoming"
    ? listed
        .where((v) => v.status.in([...OPEN_VISIT]))
        .where((v) => or(v.scheduledAt.gte(from), and(v.scheduledAt.isNull(), v.preferredAt.gte(from))))
    : listed.where((v) =>
        or(v.status.notIn([...OPEN_VISIT]), v.scheduledAt.lt(from), and(v.scheduledAt.isNull(), v.preferredAt.lt(from))),
      );
}

const VISIT_STATUS = {
  requested: "requested",
  confirmed: "confirmed",
  rescheduled: "confirmed",
  completed: "completed",
  cancelled: "cancelled",
  no_show: "cancelled",
} as const;

function toVisit(v: VisitRow) {
  const at = v.scheduledAt ?? v.preferredAt;
  return {
    id: v.id,
    propertyId: v.propertyId ?? "",
    at: iso(at)!,
    ...toDateAndSlot(at),
    mode: v.mode === "video" ? ("video" as const) : ("in_person" as const),
    attendees: v.attendees,
    notes: v.buyerNote ?? undefined,
    status: VISIT_STATUS[v.status],
    createdAt: iso(v.createdAt)!,
  };
}

const VISIT_CURSOR = { preferredAt: "date", id: "string" } as const;

/**
 * `when=upcoming` lists the soonest first; `past` and the unfiltered list the
 * latest first. Ordered by the time the buyer asked for.
 */
buyerRouter.get("/site-visits", async (req, res) => {
  const { cursor, limit, when } = parse(
    pageQuery(10, 50).extend({ when: z.enum(["upcoming", "past"]).optional() }),
    req.query,
  );
  const after = decodeCursor(cursor, VISIT_CURSOR);
  const listed = listedVisits(buyerOf(req).buyerId, when);
  const ordered =
    when === "upcoming"
      ? listed.orderBy([(v) => v.preferredAt.asc(), (v) => v.id.asc()])
      : listed.orderBy([(v) => v.preferredAt.desc(), (v) => v.id.desc()]);
  const { rows, nextCursor } = cut(await (after ? ordered.cursor(after) : ordered).limit(limit + 1).all(), limit, (v) => ({
    preferredAt: v.preferredAt,
    id: v.id,
  }));
  res.json({ items: rows.map(toVisit), nextCursor });
});

const visitSchema = z.object({
  propertyId: z.uuid(),
  date: z.iso.date("Choose a date."),
  slot,
  mode: z.enum(["in_person", "video"]),
  attendees: z.number().int().min(1).max(10).default(1),
  notes: z.string().trim().max(500).optional(),
});

buyerRouter.post("/site-visits", async (req, res) => {
  const { buyerId } = buyerOf(req);
  const body = parse(visitSchema, req.body);
  const at = toInstant(body.date, body.slot);
  if (at < new Date()) throw badRequest("Pick a time in the future.", { date: "Pick a time in the future." });

  const property = await liveProperty(body.propertyId);
  const buyer = await db.orm.public.Buyer.where({ id: buyerId }).first();
  if (!buyer) throw notFound("Account");
  const pending = await buyerVisits(buyerId)
    .where({ propertyId: property.id })
    .where((v) => v.status.in(["requested", "confirmed", "rescheduled"]))
    .where((v) => v.preferredAt.gt(new Date()))
    .first();
  if (pending) throw conflict("You already have a visit booked for this property. Cancel it to pick a new time.");

  const when = describeVisitTime(at);
  const visit = await db.transaction(async (tx) => {
    const { lead } = await recordInterest(tx, property, {
      propertyId: property.id,
      buyerId,
      name: buyer.name || "Buyer",
      phone: buyer.phone,
      email: buyer.email ?? undefined,
      type: "site_visit",
      message: body.notes,
      request: { ip: req.ip, userAgent: req.get("user-agent") },
    });
    await tx.orm.public.LeadActivity.create({
      leadId: lead.id,
      type: "site_visit",
      content: `Buyer requested a ${body.mode === "video" ? "video tour" : "site visit"} for ${when}`,
      actorType: "buyer",
      actorId: buyerId,
    });
    return tx.orm.public.SiteVisit.create({
      leadId: lead.id,
      sellerId: property.sellerId,
      buyerId,
      propertyId: property.id,
      contactName: buyer.name || "Buyer",
      contactPhone: buyer.phone,
      preferredAt: at,
      mode: body.mode,
      attendees: body.attendees,
      buyerNote: body.notes || null,
    });
  });

  await notifySeller(property.sellerId, {
    kind: "visit",
    title: `Site visit requested: ${property.title}`,
    body: `${buyer.name || "A buyer"} asked for a ${body.mode === "video" ? "video tour" : "visit"} on ${when}. Confirm or propose another time.`,
    href: "/site-visits",
  });
  await notifyBuyer(buyerId, {
    kind: "visit",
    title: "Site visit requested",
    body: `We've asked the seller to confirm your ${body.mode === "video" ? "video tour" : "visit"} on ${when}.`,
    href: "/dashboard/site-visits",
  });
  res.status(201).json(toVisit(visit));
});

buyerRouter.post("/site-visits/:id/cancel", async (req, res) => {
  const { buyerId } = buyerOf(req);
  const id = idParam(req.params["id"], "Site visit");
  const visit = await buyerVisits(buyerId).where({ id }).first();
  if (!visit) throw notFound("Site visit");
  if (!["requested", "confirmed", "rescheduled"].includes(visit.status)) throw conflict("This visit is already closed.");

  const updated = await db.orm.public.SiteVisit.where({ id }).update({
    status: "cancelled",
    cancelledReason: "Cancelled by the buyer",
  });
  if (!updated) throw notFound("Site visit");
  const when = describeVisitTime(visit.scheduledAt ?? visit.preferredAt);
  if (visit.leadId) {
    await db.orm.public.LeadActivity.create({
      leadId: visit.leadId,
      type: "site_visit",
      content: `Buyer cancelled the site visit planned for ${when}`,
      actorType: "buyer",
      actorId: buyerId,
    });
  }
  await notifySeller(visit.sellerId, {
    kind: "visit",
    title: "Site visit cancelled by the buyer",
    body: `${visit.contactName} cancelled the visit planned for ${when}.`,
    href: "/site-visits",
  });
  res.json(toVisit(updated));
});

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------
const inbox = (buyerId: string) =>
  db.orm.public.Notification.where({ recipientType: "buyer", recipientId: buyerId, channel: "in_app" });

const NOTIFICATION_CURSOR = { createdAt: "date", id: "string" } as const;

/** Newest first. `unread=1` keeps only unread ones; `kind` keeps one kind (match, price, enquiry, visit, system). */
buyerRouter.get("/notifications", async (req, res) => {
  const { cursor, limit, unread, kind } = parse(
    pageQuery(20, 50).extend({
      unread: z.enum(["1", "true"]).optional(),
      kind: z.string().regex(/^[a-z_]{1,40}$/).optional(),
    }),
    req.query,
  );
  let query = inbox(buyerOf(req).buyerId);
  if (unread) query = query.where((n) => n.readAt.isNull());
  if (kind) query = query.where({ key: kind });
  const after = decodeCursor(cursor, NOTIFICATION_CURSOR);
  const ordered = query.orderBy([(n) => n.createdAt.desc(), (n) => n.id.desc()]);
  const { rows, nextCursor } = cut(await (after ? ordered.cursor(after) : ordered).limit(limit + 1).all(), limit, (n) => ({
    createdAt: n.createdAt,
    id: n.id,
  }));
  res.json({
    items: rows.map((n) => ({
      id: n.id,
      kind: n.key,
      title: n.title,
      body: n.body ?? "",
      at: iso(n.createdAt)!,
      read: Boolean(n.readAt),
      href: (n.data as { href?: string } | null)?.href,
    })),
    nextCursor,
  });
});

/** Without ids, marks everything read. */
buyerRouter.post("/notifications/read", async (req, res) => {
  const { ids } = parse(z.object({ ids: z.array(z.uuid()).max(100).optional() }), req.body);
  let query = inbox(buyerOf(req).buyerId).where((n) => n.readAt.isNull());
  if (ids) query = query.where((n) => n.id.in(ids));
  await query.updateAll({ readAt: new Date(), status: "read" });
  res.status(204).end();
});

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------
/** The dashboard's counters, counted in the database so they cover every record. */
buyerRouter.get("/summary", async (req, res) => {
  const { buyerId } = buyerOf(req);
  const [sent, responded, closed, upcoming, visits, unread] = (
    await Promise.all([
      buyerEnquiries(buyerId, "sent").aggregate((a) => ({ n: a.count() })),
      buyerEnquiries(buyerId, "responded").aggregate((a) => ({ n: a.count() })),
      buyerEnquiries(buyerId, "closed").aggregate((a) => ({ n: a.count() })),
      listedVisits(buyerId, "upcoming").aggregate((a) => ({ n: a.count() })),
      listedVisits(buyerId).aggregate((a) => ({ n: a.count() })),
      inbox(buyerId)
        .where((n) => n.readAt.isNull())
        .aggregate((a) => ({ n: a.count() })),
    ])
  ).map((r) => Number(r.n));
  res.json({
    enquiries: { total: sent + responded + closed, sent, responded, closed },
    visits: { total: visits, upcoming, past: visits - upcoming },
    notifications: { unread },
  });
});
