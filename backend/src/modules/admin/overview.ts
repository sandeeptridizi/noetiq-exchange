import { or } from "@prisma/orm-postgres/orm-client";
import { Router } from "express";
import { z } from "zod";
import { likeText, searchWords } from "../../lib/cursor.js";
import { parse } from "../../lib/validate.js";
import { adminOf } from "../../middleware/auth.js";
import { db } from "../../prisma/db.js";
import { isUuid } from "./shared.js";

/**
 * Panel-wide reads that used to be worked out from whole tables in the
 * browser: the sidebar badge counts and the header search. Each part is left
 * out (null or empty) when the role can't open that module.
 */
export const overviewRouter = Router();

overviewRouter.get("/counts", async (req, res) => {
  const me = adminOf(req);
  const can = (p: string) => me.permissions.includes(p as never);
  const n = async (run: () => Promise<{ n: number }>) => (await run()).n;
  const [pendingListings, pendingKyc, newLeads, newMessages, unreadNotifications] = await Promise.all([
    can("listings")
      ? n(() =>
          db.orm.public.Property.where({ status: "pending_approval" })
            .where((p) => p.deletedAt.isNull())
            .aggregate((a) => ({ n: a.count() })),
        )
      : null,
    can("users")
      ? n(() =>
          db.orm.public.Seller.where({ verificationStatus: "pending" })
            .where((s) => s.deletedAt.isNull())
            .aggregate((a) => ({ n: a.count() })),
        )
      : null,
    can("leads")
      ? n(() =>
          db.orm.public.Lead.where({ status: "new" })
            .where((l) => l.deletedAt.isNull())
            .aggregate((a) => ({ n: a.count() })),
        )
      : null,
    can("content") ? n(() => db.orm.public.ContactMessage.where({ status: "new" }).aggregate((a) => ({ n: a.count() }))) : null,
    n(() =>
      db.orm.public.Notification.where({ recipientType: me.type, recipientId: me.id, channel: "in_app" })
        .where((x) => x.readAt.isNull())
        .aggregate((a) => ({ n: a.count() })),
    ),
  ]);
  res.json({ pendingListings, pendingKyc, newLeads, newMessages, unreadNotifications });
});

type Hit = { key: string; label: string; meta: string; to: string };

/** The header search: a few matches per kind, every word matching somewhere. */
overviewRouter.get("/search", async (req, res) => {
  const { q } = parse(z.object({ q: z.string().trim().max(100).default("") }), req.query);
  const words = searchWords(q);
  if (!words.length) {
    res.json([]);
    return;
  }
  const can = (p: string) => adminOf(req).permissions.includes(p as never);
  const ref = (id: string) => `#${id.replace(/-/g, "").slice(-6).toUpperCase()}`;

  const listings = async (): Promise<Hit[]> => {
    let query = db.orm.public.Property.where((p) => p.deletedAt.isNull());
    for (const w of words) {
      const like = likeText(w);
      query = query.where((p) => or(p.title.ilike(like), p.listingCode.ilike(like), p.locality.some((l) => l.name.ilike(like))));
    }
    const rows = await query
      .orderBy([(p) => p.updatedAt.desc(), (p) => p.id.desc()])
      .select("id", "title", "listingCode")
      .limit(4)
      .all();
    return rows.map((l) => ({ key: l.id, label: l.title, meta: `Listing · ${l.listingCode}`, to: `/listings?id=${l.id}` }));
  };

  const sellers = async (): Promise<Hit[]> => {
    let query = db.orm.public.Seller.where((s) => s.deletedAt.isNull());
    for (const w of words) {
      const like = likeText(w);
      query = query.where((s) =>
        or(s.name.ilike(like), s.companyName.ilike(like), s.email.ilike(like), s.phone.ilike(like), ...(isUuid(w) ? [s.id.eq(w)] : [])),
      );
    }
    const rows = await query
      .include("city")
      .orderBy([(s) => s.createdAt.desc(), (s) => s.id.desc()])
      .limit(3)
      .all();
    return rows.map((s) => ({ key: s.id, label: s.companyName || s.name, meta: `Seller · ${s.city?.name ?? ref(s.id)}`, to: `/sellers?id=${s.id}` }));
  };

  const buyers = async (): Promise<Hit[]> => {
    let query = db.orm.public.Buyer.where((b) => b.deletedAt.isNull());
    for (const w of words) {
      const like = likeText(w);
      query = query.where((b) => or(b.name.ilike(like), b.email.ilike(like), b.phone.ilike(like), ...(isUuid(w) ? [b.id.eq(w)] : [])));
    }
    const rows = await query
      .orderBy([(b) => b.createdAt.desc(), (b) => b.id.desc()])
      .select("id", "name", "phone")
      .limit(3)
      .all();
    return rows.map((b) => ({ key: b.id, label: b.name || b.phone, meta: `Buyer · ${b.phone}`, to: `/buyers?id=${b.id}` }));
  };

  const leads = async (): Promise<Hit[]> => {
    let query = db.orm.public.Lead.where((l) => l.deletedAt.isNull());
    for (const w of words) {
      const like = likeText(w);
      query = query.where((l) => or(l.name.ilike(like), l.leadCode.ilike(like), l.phone.ilike(like), l.email.ilike(like)));
    }
    const rows = await query
      .orderBy([(l) => l.createdAt.desc(), (l) => l.id.desc()])
      .select("id", "name", "leadCode")
      .limit(3)
      .all();
    return rows.map((l) => ({ key: l.id, label: l.name, meta: `Lead · ${l.leadCode}`, to: `/leads?id=${l.id}` }));
  };

  const payments = async (): Promise<Hit[]> => {
    let query = db.orm.public.Payment.where((p) => p.id.isNotNull());
    for (const w of words) {
      const like = likeText(w);
      query = query.where((p) =>
        or(
          p.razorpayPaymentId.ilike(like),
          p.manualReference.ilike(like),
          p.order.some((o) => or(o.orderNumber.ilike(like), o.items.some((i) => i.description.ilike(like)))),
        ),
      );
    }
    const rows = await query
      .include("order", (o) => o.include("items", (i) => i.orderBy((x) => x.createdAt.asc()).limit(1)))
      .orderBy([(p) => p.createdAt.desc(), (p) => p.id.desc()])
      .limit(3)
      .all();
    return rows.map((p) => ({
      key: p.id,
      label: p.order?.items[0]?.description || p.razorpayPaymentId || "Payment",
      meta: `Payment · ${p.order?.orderNumber ?? ref(p.id)}`,
      to: `/payments?id=${p.id}`,
    }));
  };

  const groups = await Promise.all([
    can("listings") ? listings() : [],
    can("users") ? sellers() : [],
    can("users") ? buyers() : [],
    can("leads") ? leads() : [],
    can("billing") ? payments() : [],
  ]);
  res.json(groups.flat());
});
