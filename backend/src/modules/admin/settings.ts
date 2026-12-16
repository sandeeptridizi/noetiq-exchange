import { Router } from "express";
import { z } from "zod";
import { or } from "@prisma/orm-postgres/orm-client";
import { cut, decodeCursor, likeText, pageQuery, searchWords } from "../../lib/cursor.js";
import { iso } from "../../lib/format.js";
import { email, parse, phone } from "../../lib/validate.js";
import { requirePermission } from "../../middleware/auth.js";
import { db } from "../../prisma/db.js";
import { PERMISSIONS } from "./profile.js";
import { audit, getSetting, putSetting, staffNames } from "./shared.js";

/** Platform settings (readable by all staff) and the audit trail. */
export const settingsRouter = Router();

const settingsSchema = z.object({
  siteName: z.string().trim().min(2, "Enter the site name.").max(100),
  supportEmail: email,
  supportPhone: phone,
  listingValidityDays: z.number().int().min(7, "At least 7 days.").max(365),
  autoApproveVerified: z.boolean(),
  requireRera: z.boolean(),
  maxImages: z.number().int().min(1).max(50),
  leadAutoAssign: z.boolean(),
  followUpReminderHours: z.number().int().min(1).max(168),
  gstRate: z.number().min(0).max(28),
  gstin: z.union([
    z.literal(""),
    z.string().regex(/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, "GSTIN should be 15 characters."),
  ]),
  integrations: z.object({
    razorpayKeyId: z.union([z.literal(""), z.string().trim().regex(/^rzp_(test|live)_\w+$/, "Key IDs start with rzp_test_ or rzp_live_.").max(60)]),
    razorpayMode: z.enum(["test", "live"]),
    ga4Id: z.string().trim().max(40),
    gtmId: z.string().trim().max(40),
    metaPixelId: z.string().trim().max(40),
    searchConsoleVerified: z.boolean(),
    smsProvider: z.string().trim().max(40),
    smsSenderId: z.string().trim().max(6),
    whatsappEnabled: z.boolean(),
    emailFrom: z.string().trim().max(200),
  }),
});
type PlatformSettings = z.output<typeof settingsSchema>;

/** Integration ids and keys start empty: nothing is connected until staff enter real values. */
const DEFAULTS: PlatformSettings = {
  siteName: "NOETIQ Exchange",
  supportEmail: "support@noetiq.exchange",
  supportPhone: "8019570144",
  listingValidityDays: 90,
  autoApproveVerified: false,
  requireRera: true,
  maxImages: 20,
  leadAutoAssign: true,
  followUpReminderHours: 24,
  gstRate: 18,
  gstin: "36AAWFT8899G1Z5",
  integrations: {
    razorpayKeyId: "",
    razorpayMode: "test",
    ga4Id: "",
    gtmId: "",
    metaPixelId: "",
    searchConsoleVerified: false,
    smsProvider: "",
    smsSenderId: "",
    whatsappEnabled: false,
    emailFrom: "NOETIQ Exchange <no-reply@noetiq.exchange>",
  },
};

const PLATFORM = "platform";

export async function platformSettings(): Promise<PlatformSettings> {
  const saved = await getSetting<Partial<PlatformSettings>>(PLATFORM, {});
  return { ...DEFAULTS, ...saved, integrations: { ...DEFAULTS.integrations, ...saved.integrations } };
}

settingsRouter.get("/settings", async (_req, res) => {
  res.json(await platformSettings());
});

settingsRouter.put("/settings", requirePermission("settings"), async (req, res) => {
  const body = parse(settingsSchema, req.body);
  await putSetting(PLATFORM, body);
  await audit(req, "settings", "Updated platform settings", "settings");
  res.json(body);
});

/* ---------------- Audit trail ---------------- */

const auditList = pageQuery(15).extend({
  q: z.string().trim().max(100).optional(),
  module: z.enum(PERMISSIONS).optional(),
});
const AUDIT_CURSOR = { createdAt: "date", id: "string" } as const;

/** Only staff actions under a panel module; broadcasts share the table but are not audit entries. */
const auditEntries = () => db.orm.public.AuditLog.where((a) => a.entityType.in([...PERMISSIONS]));

/**
 * One page of the audit trail, newest first. `q` matches the action, the
 * record and the staff member's name. `total` comes with the first page.
 */
settingsRouter.get("/audit", requirePermission("settings"), async (req, res) => {
  const { cursor, limit, q, module } = parse(auditList, req.query);
  const names = await staffNames();
  let query = auditEntries();
  if (module) query = query.where({ entityType: module });
  for (const word of searchWords(q)) {
    const like = likeText(word);
    const lower = word.toLowerCase();
    // Staff tables are small: names are matched here, then entries by actor id.
    const actors = [...names].filter(([, name]) => name.toLowerCase().includes(lower)).map(([id]) => id);
    query = query.where((a) => or(a.action.ilike(like), a.entityId.ilike(like), ...(actors.length ? [a.actorId.in(actors)] : [])));
  }
  const total = cursor ? undefined : (await query.aggregate((a) => ({ n: a.count() }))).n;
  const after = decodeCursor(cursor, AUDIT_CURSOR);
  const ordered = query.orderBy([(a) => a.createdAt.desc(), (a) => a.id.desc()]);
  const page = cut(await (after ? ordered.cursor(after) : ordered).limit(limit + 1).all(), limit, (a) => ({ createdAt: a.createdAt, id: a.id }));
  res.json({
    items: page.rows.map((a) => ({
      id: a.id,
      at: iso(a.createdAt)!,
      actor: (a.actorId && names.get(a.actorId)) || "System",
      action: a.action,
      target: a.entityId ?? "",
      module: a.entityType as (typeof PERMISSIONS)[number],
    })),
    nextCursor: page.nextCursor,
    total,
  });
});

/** Entry counts for the audit tab, overall and per module. */
settingsRouter.get("/audit/summary", requirePermission("settings"), async (_req, res) => {
  const rows = await auditEntries()
    .groupBy("entityType")
    .aggregate((a) => ({ n: a.count() }));
  res.json({ total: rows.reduce((a, r) => a + r.n, 0), byModule: Object.fromEntries(rows.map((r) => [r.entityType, r.n])) });
});
