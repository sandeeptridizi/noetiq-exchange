/**
 * Stand-in for the Super Admin review queue until that panel is connected.
 *   pnpm listing:review <listing code> approve
 *   pnpm listing:review <listing code> reject "reason shown to the seller"
 */
import { addDays } from "../lib/format.js";
import { notifySeller } from "../lib/notify.js";
import { entitlements } from "../modules/billing/entitlements.js";
import { db } from "../prisma/db.js";

const [code, decision, reason] = process.argv.slice(2);
const usage = 'Usage: pnpm listing:review <code> approve | reject "reason"';

async function main() {
  if (!code || (decision !== "approve" && decision !== "reject") || (decision === "reject" && !reason)) {
    throw new Error(usage);
  }
  const listing = await db.orm.public.Property.where({ listingCode: code }).first();
  if (!listing || listing.status !== "pending_approval") throw new Error("No listing under review has that code.");

  const approved = decision === "approve";
  const status = approved ? ("published" as const) : ("rejected" as const);
  const now = new Date();
  const { validityDays } = await entitlements(listing.sellerId);
  await db.orm.public.Property.where({ id: listing.id }).update(
    approved
      ? { status, verificationStatus: "verified", approvedAt: now, publishedAt: now, expiresAt: addDays(validityDays), rejectionReason: null }
      : { status, verificationStatus: "rejected", rejectionReason: reason },
  );
  await db.orm.public.ListingStatusLog.create({
    propertyId: listing.id,
    action: approved ? "approved" : "rejected",
    fromStatus: "pending_approval",
    toStatus: status,
    reason: reason ?? null,
  });
  await notifySeller(listing.sellerId, {
    kind: "listing",
    title: `Listing ${approved ? "approved" : "rejected"}: ${listing.title}`,
    body: approved ? "Your property is now live." : reason!,
    href: "/listings",
  });
  console.log(`${code} → ${status}`);
}

try {
  await main();
} finally {
  await db.close();
}
