import { db } from "../prisma/db.js";

export type NotificationKind = "lead" | "listing" | "visit" | "billing" | "system";
export type BuyerNotificationKind = "match" | "price" | "enquiry" | "visit" | "system";

interface InAppMessage<K extends string> {
  kind: K;
  title: string;
  body: string;
  href?: string;
}

const inApp = (recipientType: "seller" | "buyer", recipientId: string, n: InAppMessage<string>) =>
  db.orm.public.Notification.create({
    recipientType,
    recipientId,
    key: n.kind,
    channel: "in_app",
    title: n.title,
    body: n.body,
    data: n.href ? { href: n.href } : null,
    status: "sent",
    sentAt: new Date(),
  });

export async function notifySeller(sellerId: string, n: InAppMessage<NotificationKind>) {
  await inApp("seller", sellerId, n);
}

/** `href` is a path inside the buyer site. */
export async function notifyBuyer(buyerId: string, n: InAppMessage<BuyerNotificationKind>) {
  await inApp("buyer", buyerId, n);
}
