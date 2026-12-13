/**
 * Admin-panel roles and the first Super Admin. Safe to run repeatedly.
 *   pnpm db:seed:admin
 *     Creates the system "Super Admin" role and the starter staff roles, then a
 *     Super Admin from ADMIN_EMAIL / ADMIN_NAME / ADMIN_PHONE / ADMIN_PASSWORD
 *     (see .env.example). Without ADMIN_PASSWORD a password is generated and
 *     printed once.
 *   pnpm db:seed:admin --demo
 *     Development only: also adds a demo Super Admin (admin@demo.noetiq.test)
 *     and one staff account per starter role, all with DEMO_STAFF_PASSWORD,
 *     emails ending in @demo.noetiq.test.
 * Super Admins sign in with their password plus a one-time code; in
 * development the code is printed in the API log and shown on the login page.
 */
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { env } from "../config/env.js";
import { PERMISSIONS, SUPER_ADMIN_ROLE } from "../modules/admin/profile.js";
import { db } from "../prisma/db.js";

const DEMO_STAFF_PASSWORD = "Noetiq@Demo2026";

const ROLES = [
  { name: "Operations Manager", description: "Runs listings, users and leads day to day.", permissions: ["dashboard", "users", "listings", "catalog", "leads", "reports", "notifications"] },
  { name: "Listing Moderator", description: "Reviews and approves property listings and KYC.", permissions: ["dashboard", "listings", "users"] },
  { name: "Sales & Accounts", description: "Plans, payments, invoices and advertisement sales.", permissions: ["dashboard", "billing", "ads", "reports"] },
  { name: "Content Editor", description: "Blog, CMS pages and the contact inbox.", permissions: ["dashboard", "content"] },
  { name: "CRM Executive", description: "Qualifies and routes buyer enquiries.", permissions: ["dashboard", "leads"] },
];

const DEMO_STAFF = [
  { name: "Swathi Menon", email: "swathi", phone: "9000000201", designation: "Head of Operations", role: "Operations Manager" },
  { name: "Imran Khan", email: "imran", phone: "9000000202", designation: "Listing Moderator", role: "Listing Moderator" },
  { name: "Varun Agarwal", email: "varun", phone: "9000000203", designation: "Sales Manager", role: "Sales & Accounts" },
  { name: "Tanvi Joshi", email: "tanvi", phone: "9000000204", designation: "Content Lead", role: "Content Editor" },
  { name: "Harsha Chowdary", email: "harsha", phone: "9000000205", designation: "CRM Executive", role: "CRM Executive" },
];

async function seedRoles() {
  const system = await db.orm.public.AdminRole.where({ name: SUPER_ADMIN_ROLE }).first();
  if (system) {
    // Keeps the system role complete when modules are added later.
    await db.orm.public.AdminRole.where({ id: system.id }).update({ permissions: [...PERMISSIONS], isSystem: true });
  } else {
    await db.orm.public.AdminRole.create({
      name: SUPER_ADMIN_ROLE,
      description: "Full access to every module, including staff and settings.",
      permissions: [...PERMISSIONS],
      isSystem: true,
    });
  }
  for (const role of ROLES) {
    if (!(await db.orm.public.AdminRole.where({ name: role.name }).first())) {
      await db.orm.public.AdminRole.create(role);
    }
  }
}

async function seedSuperAdmin() {
  const email = process.env["ADMIN_EMAIL"]?.trim().toLowerCase();
  if (!email) {
    console.log("ADMIN_EMAIL is not set: no Super Admin created.");
    return;
  }
  if (await db.orm.public.SuperAdmin.where({ email }).first()) {
    console.log(`Super Admin ${email} already exists.`);
    return;
  }
  const given = process.env["ADMIN_PASSWORD"];
  const password = given || `Nx-${randomBytes(12).toString("base64url")}`;
  await db.orm.public.SuperAdmin.create({
    email,
    name: process.env["ADMIN_NAME"]?.trim() || "Super Admin",
    phone: process.env["ADMIN_PHONE"]?.trim() || null,
    passwordHash: await bcrypt.hash(password, 12),
  });
  console.log(`Created Super Admin ${email}.`);
  if (!given) console.log(`Generated password (shown once, change it after signing in): ${password}`);
}

async function seedDemoStaff() {
  if (env.NODE_ENV === "production") throw new Error("--demo is for development databases only.");
  const hash = await bcrypt.hash(DEMO_STAFF_PASSWORD, 12);
  if (!(await db.orm.public.SuperAdmin.where({ email: "admin@demo.noetiq.test" }).first())) {
    await db.orm.public.SuperAdmin.create({ name: "Demo Super Admin", email: "admin@demo.noetiq.test", phone: "9000000200", passwordHash: hash });
  }
  for (const staff of DEMO_STAFF) {
    const email = `${staff.email}@demo.noetiq.test`;
    if (await db.orm.public.Admin.where({ email }).first()) continue;
    const role = await db.orm.public.AdminRole.where({ name: staff.role }).first();
    await db.orm.public.Admin.create({
      name: staff.name,
      email,
      phone: staff.phone,
      designation: staff.designation,
      roleId: role?.id ?? null,
      passwordHash: hash,
    });
  }
  console.log(`Demo staff ready (password ${DEMO_STAFF_PASSWORD}).`);
}

try {
  await seedRoles();
  await seedSuperAdmin();
  if (process.argv.includes("--demo")) await seedDemoStaff();
  console.log("Admin seed complete.");
} finally {
  await db.close();
}
