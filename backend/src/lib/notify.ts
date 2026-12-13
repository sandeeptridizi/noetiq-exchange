import type { Permission } from "../modules/admin/profile.js";
import { db } from "../prisma/db.js";

export type NotificationKind = "lead" | "listing" | "visit" | "billing" | "system";
export type BuyerNotificationKind = "match" | "price" | "enquiry" | "visit" | "system";
export type StaffNotificationKind = "listing" | "kyc" | "contact" | "system";

type Recipient = "super_admin" | "admin" | "seller" | "buyer";

interface InAppMessage<K extends string> {
  kind: K;
  title: string;
  body: string;
  href?: string;
}

const inAppRow = (recipientType: Recipient, recipientId: string, n: InAppMessage<string>) => ({
  recipientType,
  recipientId,
  key: n.kind,
  channel: "in_app" as const,
  title: n.title,
  body: n.body,
  data: n.href ? { href: n.href } : null,
  status: "sent" as const,
  sentAt: new Date(),
});

const inApp = (recipientType: Recipient, recipientId: string, n: InAppMessage<string>) =>
  db.orm.public.Notification.create(inAppRow(recipientType, recipientId, n));

/** One in-app message to many accounts of one type, in batched inserts. Returns how many were written. */
export async function notifyMany(recipientType: Recipient, ids: readonly string[], n: InAppMessage<string>) {
  let written = 0;
  for (let i = 0; i < ids.length; i += 1000) {
    const rows = ids.slice(i, i + 1000).map((id) => inAppRow(recipientType, id, n));
    written += await db.orm.public.Notification.createAndCount(rows);
  }
  return written;
}

export async function notifySeller(sellerId: string, n: InAppMessage<NotificationKind>) {
  await inApp("seller", sellerId, n);
}

/** `href` is a path inside the buyer site. */
export async function notifyBuyer(buyerId: string, n: InAppMessage<BuyerNotificationKind>) {
  await inApp("buyer", buyerId, n);
}

/**
 * Alerts every active Super Admin, and every active Admin whose role grants `permission`.
 * `href` is a path in the admin panel. Never throws: a failed alert must not undo the
 * seller action that raised it, so callers may fire it without awaiting.
 */
export async function notifyStaff(permission: Permission, n: InAppMessage<StaffNotificationKind>) {
  try {
    const [supers, admins] = await Promise.all([
      db.orm.public.SuperAdmin.where({ status: "active" })
        .where((a) => a.deletedAt.isNull())
        .select("id")
        .all(),
      db.orm.public.Admin.where({ status: "active" })
        .where((a) => a.deletedAt.isNull())
        .include("role")
        .all(),
    ]);
    const granted = admins.filter((a) => a.role?.permissions.includes(permission)).map((a) => a.id);
    await notifyMany("super_admin", supers.map((a) => a.id), n);
    await notifyMany("admin", granted, n);
  } catch (error) {
    console.error(`[notifyStaff ${permission}]`, error);
  }
}
