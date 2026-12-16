import { Router } from "express";
import { sellerOf } from "../../middleware/auth.js";
import { db } from "../../prisma/db.js";
import { filteredLeads, STATUS_LABELS } from "../leads/service.js";
import { expireListings, expiringBy, LISTING_STATUSES } from "../listings/service.js";
import { toDateAndSlot } from "../visits/time.js";
import { visitsWhen } from "../visits/routes.js";

/**
 * Every counter the seller panel shows (sidebar badges, dashboard cards, tab
 * counts, plan usage), counted in the database in one round trip so no page
 * needs a whole list to count it.
 */
export const overviewRouter = Router();

const zeros = <K extends string>(keys: readonly K[]) => Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>;
const total = (r: { n: number }) => r.n;

overviewRouter.get("/", async (req, res) => {
  const { sellerId } = sellerOf(req);
  await expireListings(sellerId);

  const now = Date.now();
  const listings = () => db.orm.public.Property.where({ sellerId }).where((p) => p.deletedAt.isNull());
  const notifications = () =>
    db.orm.public.Notification.where({ recipientType: "seller", recipientId: sellerId, channel: "in_app" });
  const soon = expiringBy();
  const weekAgo = new Date(now - 7 * 86_400_000);
  const dueBy = new Date(now + 86_400_000);

  const [listingGroups, expiringSoon, leadGroups, newThisWeek, followUpsDue, followUpsPending, upcoming, past, next, projects, unread, notificationTotal, invoices] =
    await Promise.all([
      listings().groupBy("status").aggregate((a) => ({ n: a.count() })),
      listings().where({ status: "published" }).where((p) => p.expiresAt.lte(soon)).aggregate((a) => ({ n: a.count() })).then(total),
      filteredLeads(sellerId).groupBy("status").aggregate((a) => ({ n: a.count() })),
      filteredLeads(sellerId).where((l) => l.createdAt.gte(weekAgo)).aggregate((a) => ({ n: a.count() })).then(total),
      filteredLeads(sellerId).where((l) => l.nextFollowUpAt.lte(dueBy)).aggregate((a) => ({ n: a.count() })).then(total),
      filteredLeads(sellerId).where((l) => l.nextFollowUpAt.isNotNull()).aggregate((a) => ({ n: a.count() })).then(total),
      visitsWhen(sellerId, "upcoming").aggregate((a) => ({ n: a.count() })).then(total),
      visitsWhen(sellerId, "past").aggregate((a) => ({ n: a.count() })).then(total),
      visitsWhen(sellerId, "upcoming")
        .orderBy([(v) => v.preferredAt.asc(), (v) => v.id.asc()])
        .select("scheduledAt", "preferredAt")
        .first(),
      db.orm.public.Project.where({ sellerId }).where((p) => p.deletedAt.isNull()).aggregate((a) => ({ n: a.count() })).then(total),
      notifications().where((n) => n.readAt.isNull()).aggregate((a) => ({ n: a.count() })).then(total),
      notifications().aggregate((a) => ({ n: a.count() })).then(total),
      db.orm.public.Invoice.where({ sellerId }).aggregate((a) => ({ n: a.count() })).then(total),
    ]);

  const listingStatus = zeros(LISTING_STATUSES);
  for (const g of listingGroups) listingStatus[g.status] = g.n;
  const leadStatus = zeros(Object.keys(STATUS_LABELS) as (keyof typeof STATUS_LABELS)[]);
  // "Closed" is shown to sellers as lost.
  for (const g of leadGroups) leadStatus[g.status === "closed" ? "lost" : g.status] += g.n;

  res.json({
    listings: {
      total: listingGroups.reduce((a, g) => a + g.n, 0),
      byStatus: listingStatus,
      /** Counted against the plan's listing limit. */
      active: listingStatus.published + listingStatus.pending_approval,
      /** Rejected or expired: the sidebar badge. */
      needsAction: listingStatus.rejected + listingStatus.expired,
      expiringSoon,
      /** What the listings `attention=1` filter returns. */
      attention: listingStatus.rejected + listingStatus.expired + listingStatus.draft + expiringSoon,
    },
    leads: {
      total: leadGroups.reduce((a, g) => a + g.n, 0),
      byStatus: leadStatus,
      newThisWeek,
      /** Pending follow-ups due within a day, or overdue. */
      followUpsDue,
      followUpsPending,
    },
    visits: {
      upcoming,
      past,
      next: next ? toDateAndSlot(next.scheduledAt ?? next.preferredAt) : null,
    },
    projects,
    notifications: { total: notificationTotal, unread },
    invoices,
  });
});
