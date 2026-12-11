import { db } from "../prisma/db.js";

export type NotificationKind = "lead" | "listing" | "visit" | "billing" | "system";

export async function notifySeller(
  sellerId: string,
  n: { kind: NotificationKind; title: string; body: string; href?: string },
) {
  await db.orm.public.Notification.create({
    recipientType: "seller",
    recipientId: sellerId,
    key: n.kind,
    channel: "in_app",
    title: n.title,
    body: n.body,
    data: n.href ? { href: n.href } : null,
    status: "sent",
    sentAt: new Date(),
  });
}
