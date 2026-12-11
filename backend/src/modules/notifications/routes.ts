import { Router } from "express";
import { z } from "zod";
import { notFound } from "../../lib/errors.js";
import { iso } from "../../lib/format.js";
import { idParam, parse } from "../../lib/validate.js";
import { sellerOf } from "../../middleware/auth.js";
import { db } from "../../prisma/db.js";

export const notificationRouter = Router();

const inbox = (sellerId: string) =>
  db.orm.public.Notification.where({ recipientType: "seller", recipientId: sellerId, channel: "in_app" });

notificationRouter.get("/", async (req, res) => {
  const rows = await inbox(sellerOf(req).sellerId).orderBy((n) => n.createdAt.desc()).limit(100).all();
  res.json(
    rows.map((n) => ({
      id: n.id,
      kind: n.key,
      title: n.title,
      body: n.body ?? "",
      at: iso(n.createdAt)!,
      read: Boolean(n.readAt),
      href: (n.data as { href?: string } | null)?.href,
    })),
  );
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
