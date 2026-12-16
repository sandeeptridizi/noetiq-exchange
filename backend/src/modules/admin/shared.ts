import type { Request } from "express";
import { iso } from "../../lib/format.js";
import { adminOf } from "../../middleware/auth.js";
import { db } from "../../prisma/db.js";
import type { Permission } from "./profile.js";

/**
 * Helpers shared by the /api/admin routers. Every response is shaped like the
 * matching type in admin/src/lib/types.ts, so the panel uses it as-is.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** The panel gives new rows a temporary id; only a UUID can name a stored row. */
export const isUuid = (value: unknown): value is string => typeof value === "string" && UUID.test(value);

/** Records a staff action in the platform audit trail (shown under Settings & audit). */
export async function audit(req: Request, module: Permission, action: string, target: string, changes?: object) {
  const me = adminOf(req);
  await db.orm.public.AuditLog.create({
    actorType: me.type,
    actorId: me.id,
    action,
    entityType: module,
    entityId: target.slice(0, 200),
    changes: (changes ?? null) as Record<string, never> | null,
    ipAddress: req.ip ?? null,
    userAgent: req.get("user-agent")?.slice(0, 300) ?? null,
  });
}

/** Names of every staff account, both tables, by id. Staff tables are small. */
export async function staffNames() {
  const [supers, admins] = await Promise.all([
    db.orm.public.SuperAdmin.select("id", "name").all(),
    db.orm.public.Admin.select("id", "name").all(),
  ]);
  return new Map([...supers, ...admins].map((a) => [a.id, a.name]));
}

/** Display name for an (actorType, actorId) pair written by any panel. */
export async function actorNamer() {
  const staff = await staffNames();
  return async (type: string | null, id: string | null) => {
    if (!type || !id) return "System";
    if (type === "super_admin" || type === "admin") return staff.get(id) ?? "Staff";
    if (type === "seller") {
      const seller = await db.orm.public.Seller.where({ id }).select("name", "companyName").first();
      return seller ? (seller.companyName ?? seller.name) : "Seller";
    }
    if (type === "buyer") return "Buyer";
    return "System";
  };
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const row = await db.orm.public.SiteSetting.where({ key }).first();
  return row ? (row.value as T) : fallback;
}

export async function putSetting(key: string, value: unknown) {
  const json = value as Record<string, never>;
  await db.orm.public.SiteSetting.upsert({ create: { key, value: json }, update: { value: json } });
}

export const isoOr = (date: Date | null | undefined, fallback: Date) => iso(date) ?? iso(fallback)!;

/** What a row needs to show its seller, for a page of rows: name (company first), type and city, by id. */
export type SellerBrief = { id: string; name: string; type: "developer" | "broker" | "owner"; city: string };

export async function sellerBriefs(ids: (string | null | undefined)[]) {
  const unique = [...new Set(ids.filter((id): id is string => !!id))];
  const map = new Map<string, SellerBrief>();
  if (!unique.length) return map;
  const rows = await db.orm.public.Seller.where((s) => s.id.in(unique)).include("city").all();
  for (const s of rows) {
    map.set(s.id, { id: s.id, name: s.companyName || s.name, type: s.sellerType, city: s.city?.name ?? "" });
  }
  return map;
}
