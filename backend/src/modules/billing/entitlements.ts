/** What a seller's current plan allows. Sellers without a paid term are on the free plan. */
import { notFound } from "../../lib/errors.js";
import { iso } from "../../lib/format.js";
import { db } from "../../prisma/db.js";

export const CYCLE_MONTHS = { monthly: 1, quarterly: 3, yearly: 12 } as const;
export type Cycle = keyof typeof CYCLE_MONTHS;

/** Plan slugs are "<tier>-<cycle>", e.g. "pro-yearly". */
export const tierOf = (slug: string) => slug.slice(0, slug.lastIndexOf("-"));

export async function activeSubscription(sellerId: string) {
  return db.orm.public.Subscription.where({ sellerId, status: "active" })
    .where((s) => s.endsAt.gt(new Date()))
    .orderBy((s) => s.createdAt.desc())
    .include("plan")
    .first();
}

export async function entitlements(sellerId: string) {
  const sub = await activeSubscription(sellerId);
  if (sub) {
    return {
      subscriptionId: sub.id,
      planId: tierOf(sub.plan.slug),
      planName: sub.plan.name,
      cycle: sub.plan.billingCycle as Cycle,
      startedAt: iso(sub.startsAt),
      expiresAt: iso(sub.endsAt),
      autoRenew: sub.autoRenew,
      listingLimit: sub.listingLimit ?? 0,
      featuredLimit: sub.featuredListingLimit,
      featuredUsed: sub.featuredUsed,
      validityDays: sub.listingValidityDays ?? 30,
    };
  }
  const free = await db.orm.public.Plan.where({ slug: "free-monthly" }).first();
  if (!free) throw notFound("Free plan (run pnpm db:seed)");
  return {
    subscriptionId: null,
    planId: "free",
    planName: free.name,
    cycle: "monthly" as Cycle,
    startedAt: undefined,
    expiresAt: undefined,
    autoRenew: false,
    listingLimit: free.listingLimit ?? 0,
    featuredLimit: 0,
    featuredUsed: 0,
    validityDays: free.listingValidityDays ?? 30,
  };
}
