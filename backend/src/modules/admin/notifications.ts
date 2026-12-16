import { Router } from "express";
import { z } from "zod";
import { cut, decodeCursor, pageQuery } from "../../lib/cursor.js";
import { badRequest, conflict, notFound } from "../../lib/errors.js";
import { iso } from "../../lib/format.js";
import { notifyMany } from "../../lib/notify.js";
import { idParam, parse } from "../../lib/validate.js";
import { adminOf, requirePermission } from "../../middleware/auth.js";
import { db } from "../../prisma/db.js";
import { audit, staffNames } from "./shared.js";

/** Notification templates, broadcasts, and each staff member's own inbox. */
export const notificationsRouter = Router();
const can = requirePermission("notifications");

const channel = z.enum(["in_app", "email", "sms", "whatsapp"]);

/* ---------------- Templates ---------------- */

const DEFAULT_TEMPLATES = [
  { key: "otp.login", channel: "sms", subject: "", body: "{{otp}} is your NOETIQ Exchange login code. Valid for 10 minutes. Do not share it.", active: true },
  { key: "listing.approved", channel: "email", subject: "Your listing {{listing_title}} is live", body: "Hi {{name}},\n\nGood news! Your listing {{listing_id}} has been approved and is now visible to buyers.", active: true },
  { key: "listing.rejected", channel: "email", subject: "Action needed on {{listing_title}}", body: "Hi {{name}},\n\nYour listing could not be approved: {{reason}}. Edit and resubmit from your seller panel.", active: true },
  { key: "lead.new", channel: "whatsapp", subject: "", body: "New enquiry {{lead_id}} from {{buyer_name}} for {{listing_title}}. Reply fast to win the deal!", active: true },
  { key: "visit.confirmed", channel: "sms", subject: "", body: "Your site visit for {{listing_title}} is confirmed on {{date}}. Contact: {{seller_phone}}", active: true },
  { key: "subscription.expiring", channel: "email", subject: "Your {{plan}} plan expires in {{days}} days", body: "Renew now to keep your listings live and leads flowing.", active: true },
  { key: "payment.success", channel: "email", subject: "Payment received · {{invoice_no}}", body: "We've received {{amount}}. Your invoice is attached.", active: true },
  { key: "followup.reminder", channel: "in_app", subject: "Follow-up due", body: "Follow up with {{buyer_name}} on lead {{lead_id}}.", active: false },
] as const;

/** Templates have no name column: "listing.approved" reads as "Listing approved". */
const templateName = (key: string) => {
  const words = key.replace(/[._-]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

const toTemplate = (t: {
  id: string;
  key: string;
  channel: z.output<typeof channel>;
  subject: string | null;
  body: string;
  isActive: boolean;
}) => ({
  id: t.id,
  key: t.key,
  name: templateName(t.key),
  channel: t.channel,
  subject: t.subject ?? "",
  body: t.body,
  active: t.isActive,
});

const templateInput = z.object({
  key: z
    .string()
    .trim()
    .min(2, "Add a trigger key.")
    .max(100)
    .regex(/^[a-z0-9_]+(?:\.[a-z0-9_]+)*$/, "Use lowercase words separated by dots, like listing.approved."),
  channel,
  subject: z.string().trim().max(200).default(""),
  body: z.string().trim().min(1, "Write the message.").max(5000),
  active: z.boolean().default(true),
});

async function assertTemplateKey(key: string, ch: string, exceptId?: string) {
  const other = await db.orm.public.NotificationTemplate.where({ key, channel: ch as z.output<typeof channel> }).first();
  if (other && other.id !== exceptId) {
    throw conflict("A template for this trigger and channel exists.", { key: "A template for this trigger and channel exists." });
  }
}

notificationsRouter.get("/templates", can, async (_req, res) => {
  const { total } = await db.orm.public.NotificationTemplate.aggregate((a) => ({ total: a.count() }));
  if (!total) {
    await db.orm.public.NotificationTemplate.createAndCount(
      DEFAULT_TEMPLATES.map((t) => ({ key: t.key, channel: t.channel, subject: t.subject || null, body: t.body, isActive: t.active })),
      { onConflict: "skip", conflictOn: ["key", "channel"] },
    );
  }
  const rows = await db.orm.public.NotificationTemplate.orderBy([(t) => t.key.asc(), (t) => t.channel.asc()]).all();
  res.json(rows.map(toTemplate));
});

notificationsRouter.post("/templates", can, async (req, res) => {
  const body = parse(templateInput, req.body);
  await assertTemplateKey(body.key, body.channel);
  const row = await db.orm.public.NotificationTemplate.create({
    key: body.key,
    channel: body.channel,
    subject: body.subject || null,
    body: body.body,
    isActive: body.active,
  });
  await audit(req, "notifications", "Created template", `${row.key} (${row.channel})`);
  res.status(201).json(toTemplate(row));
});

notificationsRouter.put("/templates/:id", can, async (req, res) => {
  const id = idParam(req.params.id, "Template");
  const body = parse(templateInput, req.body);
  await assertTemplateKey(body.key, body.channel, id);
  const row = await db.orm.public.NotificationTemplate.where({ id }).update({
    key: body.key,
    channel: body.channel,
    subject: body.subject || null,
    body: body.body,
    isActive: body.active,
  });
  if (!row) throw notFound("Template");
  await audit(req, "notifications", "Saved template", `${row.key} (${row.channel})`);
  res.json(toTemplate(row));
});

/* ---------------- Broadcasts ---------------- */

const audience = z.enum(["all", "sellers", "buyers", "developers", "brokers", "owners"]);
type Audience = z.output<typeof audience>;

const broadcastInput = z.object({
  title: z.string().trim().min(3, "Add a title.").max(120),
  body: z.string().trim().min(3, "Write the message.").max(2000),
  audience,
  channels: z.array(channel).min(1, "Pick at least one channel."),
  status: z.enum(["sent", "scheduled"]),
  sendAt: z.iso.datetime({ offset: true, error: "Choose when to send it." }),
});
type BroadcastFields = Omit<z.output<typeof broadcastInput>, "channels"> & {
  channels: z.output<typeof channel>[];
  recipients: number;
};

/** Active sellers and buyers an audience reaches. Developers, brokers and owners are seller types. */
function audienceOf(target: Audience) {
  const sellerTypes =
    target === "developers" ? ["developer" as const]
    : target === "brokers" ? ["broker" as const]
    : target === "owners" ? ["owner" as const]
    : (["owner", "developer", "broker"] as const);
  return {
    sellers:
      target === "buyers"
        ? null
        : db.orm.public.Seller.where({ status: "active" })
            .where((s) => s.deletedAt.isNull())
            .where((s) => s.sellerType.in([...sellerTypes])),
    buyers:
      target === "all" || target === "buyers"
        ? db.orm.public.Buyer.where({ status: "active" }).where((b) => b.deletedAt.isNull())
        : null,
  };
}

/** Broadcasts have no table of their own; each one is kept as an AuditLog row of this type. */
const BROADCAST = "broadcast";

const BROADCAST_CURSOR = { createdAt: "date", id: "string" } as const;

/** One page of sent and scheduled broadcasts, newest first. `total` comes with the first page. */
notificationsRouter.get("/broadcasts", can, async (req, res) => {
  const { cursor, limit } = parse(pageQuery(10), req.query);
  const query = db.orm.public.AuditLog.where({ entityType: BROADCAST });
  const total = cursor ? undefined : (await query.aggregate((a) => ({ n: a.count() }))).n;
  const after = decodeCursor(cursor, BROADCAST_CURSOR);
  const ordered = query.orderBy([(a) => a.createdAt.desc(), (a) => a.id.desc()]);
  const [rows, names] = await Promise.all([(after ? ordered.cursor(after) : ordered).limit(limit + 1).all(), staffNames()]);
  const page = cut(rows, limit, (r) => ({ createdAt: r.createdAt, id: r.id }));
  res.json({
    items: page.rows.map((r) => {
      const b = r.changes as unknown as BroadcastFields;
      return { id: r.id, ...b, createdBy: (r.actorId && names.get(r.actorId)) || "Staff" };
    }),
    nextCursor: page.nextCursor,
    total,
  });
});

/** Active accounts each audience reaches, for the composer's estimate. */
notificationsRouter.get("/broadcasts/audience", can, async (_req, res) => {
  const [sellers, buyers] = await Promise.all([
    db.orm.public.Seller.where({ status: "active" })
      .where((s) => s.deletedAt.isNull())
      .groupBy("sellerType")
      .aggregate((a) => ({ n: a.count() })),
    db.orm.public.Buyer.where({ status: "active" })
      .where((b) => b.deletedAt.isNull())
      .aggregate((a) => ({ n: a.count() })),
  ]);
  const ofType = { developer: 0, broker: 0, owner: 0 };
  for (const r of sellers) ofType[r.sellerType] += r.n;
  const allSellers = ofType.developer + ofType.broker + ofType.owner;
  res.json({
    all: allSellers + buyers.n,
    sellers: allSellers,
    buyers: buyers.n,
    developers: ofType.developer,
    brokers: ofType.broker,
    owners: ofType.owner,
  });
});

notificationsRouter.post("/broadcasts", can, async (req, res) => {
  const body = parse(broadcastInput, req.body);
  if (body.status === "scheduled" && new Date(body.sendAt) <= new Date()) {
    throw badRequest("Pick a time in the future.", { sendAt: "Pick a time in the future." });
  }
  const { sellers, buyers } = audienceOf(body.audience);
  const [sellerCount, buyerCount] = await Promise.all([
    sellers ? sellers.aggregate((a) => ({ n: a.count() })).then((r) => r.n) : 0,
    buyers ? buyers.aggregate((a) => ({ n: a.count() })).then((r) => r.n) : 0,
  ]);

  // Only in-app delivery exists today; email/SMS/WhatsApp and scheduled sends are recorded, not delivered.
  if (body.status === "sent" && body.channels.includes("in_app")) {
    const message = { kind: "system", title: body.title, body: body.body };
    if (sellers) await notifyMany("seller", (await sellers.select("id").all()).map((s) => s.id), message);
    if (buyers) await notifyMany("buyer", (await buyers.select("id").all()).map((b) => b.id), message);
  }

  const me = adminOf(req);
  const fields: BroadcastFields = {
    title: body.title,
    body: body.body,
    audience: body.audience,
    channels: [...new Set(body.channels)],
    status: body.status,
    sendAt: body.status === "sent" ? new Date().toISOString() : new Date(body.sendAt).toISOString(),
    recipients: sellerCount + buyerCount,
  };
  const row = await db.orm.public.AuditLog.create({
    actorType: me.type,
    actorId: me.id,
    action: body.status === "sent" ? "Sent broadcast" : "Scheduled broadcast",
    entityType: BROADCAST,
    entityId: body.title.slice(0, 200),
    changes: fields as unknown as Record<string, never>,
    ipAddress: req.ip ?? null,
    userAgent: req.get("user-agent")?.slice(0, 300) ?? null,
  });
  await audit(req, "notifications", body.status === "sent" ? "Sent broadcast" : "Scheduled broadcast", body.title);
  res.status(201).json({ id: row.id, ...fields, createdBy: me.name });
});

/* ---------------- Staff inbox (any signed-in staff) ---------------- */

const inbox = (type: "super_admin" | "admin", id: string) =>
  db.orm.public.Notification.where({ recipientType: type, recipientId: id, channel: "in_app" });

/** The bell, newest first, a page at a time. */
notificationsRouter.get("/notifications", async (req, res) => {
  const me = adminOf(req);
  const { cursor, limit } = parse(pageQuery(20, 50), req.query);
  const after = decodeCursor(cursor, { createdAt: "date", id: "string" });
  const ordered = inbox(me.type, me.id).orderBy([(n) => n.createdAt.desc(), (n) => n.id.desc()]);
  const page = cut(await (after ? ordered.cursor(after) : ordered).limit(limit + 1).all(), limit, (n) => ({ createdAt: n.createdAt, id: n.id }));
  res.json({
    nextCursor: page.nextCursor,
    items: page.rows.map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body ?? "",
      at: iso(n.createdAt)!,
      read: n.readAt != null,
      href: (n.data as { href?: string } | null)?.href,
    })),
  });
});

/** Without ids, marks everything read. */
notificationsRouter.post("/notifications/read", async (req, res) => {
  const me = adminOf(req);
  const { ids } = parse(z.object({ ids: z.array(z.uuid()).max(100).optional() }), req.body);
  let query = inbox(me.type, me.id).where((n) => n.readAt.isNull());
  if (ids) query = query.where((n) => n.id.in(ids));
  await query.updateAll({ readAt: new Date(), status: "read" });
  res.status(204).end();
});
