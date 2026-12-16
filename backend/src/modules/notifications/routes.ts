import { Router } from "express";
import { z } from "zod";
import { cut, decodeCursor, pageQuery } from "../../lib/cursor.js";
import { notFound } from "../../lib/errors.js";
import { iso } from "../../lib/format.js";
import { idParam, parse } from "../../lib/validate.js";
import { sellerOf } from "../../middleware/auth.js";
import { db } from "../../prisma/db.js";

export const notificationRouter = Router();

const inbox = (sellerId: string) =>
  db.orm.public.Notification.where({ recipientType: "seller", recipientId: sellerId, channel: "in_app" });

const NOTIFICATION_CURSOR = { createdAt: "date", id: "string" } as const;

/**
 * One page of the inbox, newest first: `{ items, nextCursor }`. `unread=1`
 * keeps unread ones; `kind` keeps one kind (lead, listing, visit, billing, system).
 */
notificationRouter.get("/", async (req, res) => {
  const { cursor, limit, unread, kind } = parse(
    pageQuery(20, 100).extend({
      unread: z.enum(["1", "true"]).optional().transform(Boolean),
      kind: z.string().max(40).optional(),
    }),
    req.query,
  );
  let query = inbox(sellerOf(req).sellerId);
  if (unread) query = query.where((n) => n.readAt.isNull());
  if (kind) query = query.where({ key: kind });
  const after = decodeCursor(cursor, NOTIFICATION_CURSOR);
  const ordered = query.orderBy([(n) => n.createdAt.desc(), (n) => n.id.desc()]);
  const { rows, nextCursor } = cut(await (after ? ordered.cursor(after) : ordered).limit(limit + 1).all(), limit, (n) => ({
    createdAt: n.createdAt,
    id: n.id,
  }));
  res.json({
    nextCursor,
    items: rows.map((n) => ({
      id: n.id,
      kind: n.key,
      title: n.title,
      body: n.body ?? "",
      at: iso(n.createdAt)!,
      read: Boolean(n.readAt),
      href: (n.data as { href?: string } | null)?.href,
    })),
  });
});

/** Without ids, marks everything read. */
notificationRouter.post("/read", async (req, res) => {
  const { sellerId } = sellerOf(req);
  const { ids } = parse(z.object({ ids: z.array(z.uuid()).max(100).optional() }), req.body);
  let query = inbox(sellerId).where((n) => n.readAt.isNull());
  if (ids) query = query.where((n) => n.id.in(ids));
  await query.updateAll({ readAt: new Date(), status: "read" });
  res.status(204).end();
});

notificationRouter.delete("/:id", async (req, res) => {
  const id = idParam(req.params["id"], "Notification");
  const deleted = await inbox(sellerOf(req).sellerId).where({ id }).delete();
  if (!deleted) throw notFound("Notification");
  res.status(204).end();
});
