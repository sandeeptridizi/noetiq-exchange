import { notFound } from "../../lib/errors.js";
import { iso } from "../../lib/format.js";
import { db } from "../../prisma/db.js";

/** Modules of the admin panel a role can be granted. Super Admins hold all of them. */
export const PERMISSIONS = [
  "dashboard",
  "users",
  "listings",
  "catalog",
  "leads",
  "billing",
  "ads",
  "content",
  "reports",
  "notifications",
  "settings",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

/** The two staff tables. Both sign in to the admin panel. */
export type StaffType = "super_admin" | "admin";

/** System role shown against Super Admin accounts; it grants every permission. */
export const SUPER_ADMIN_ROLE = "Super Admin";

export const staffAccount = (type: StaffType, id: string) =>
  type === "super_admin"
    ? db.orm.public.SuperAdmin.where({ id }).first()
    : db.orm.public.Admin.where({ id }).first();

export async function superAdminRoleId() {
  const role = await db.orm.public.AdminRole.where({ name: SUPER_ADMIN_ROLE, isSystem: true }).first();
  return role?.id ?? "";
}

interface StaffRow {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  status: string;
  lastLoginAt: Date | null;
  createdAt: Date;
  designation?: string | null;
  roleId?: string | null;
}

/** The panel's AdminUser shape, for either table. */
export function toAdminUser(row: StaffRow, type: StaffType, superRoleId: string) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone ?? "",
    designation: type === "super_admin" ? SUPER_ADMIN_ROLE : (row.designation ?? ""),
    roleId: type === "super_admin" ? superRoleId : (row.roleId ?? ""),
    status: row.status,
    lastLoginAt: iso(row.lastLoginAt),
    createdAt: iso(row.createdAt)!,
    isSuperAdmin: type === "super_admin",
  };
}

export async function permissionsOf(type: StaffType, roleId: string | null | undefined): Promise<Permission[]> {
  if (type === "super_admin") return [...PERMISSIONS];
  if (!roleId) return [];
  const role = await db.orm.public.AdminRole.where({ id: roleId }).first();
  return (role?.permissions ?? []).filter((p): p is Permission => (PERMISSIONS as readonly string[]).includes(p));
}

/** Returned at sign-in and by GET /api/admin/me. */
export async function adminProfile(type: StaffType, id: string) {
  const row = await staffAccount(type, id);
  if (!row) throw notFound("Account");
  const roleId = type === "admin" ? (row as unknown as { roleId: string | null }).roleId : null;
  return {
    ...toAdminUser(row, type, await superAdminRoleId()),
    permissions: await permissionsOf(type, roleId),
  };
}
