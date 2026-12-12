import { badRequest } from "../../lib/errors.js";
import { shortCode } from "../../lib/format.js";
import { notifySeller } from "../../lib/notify.js";
import { db } from "../../prisma/db.js";
import { bumpCounter, bumpDailyStat } from "./listings.js";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export const PURPOSES = { self_use: "Self use", investment: "Investment" } as const;
export type Purpose = keyof typeof PURPOSES;

export const purposeOf = (requirement: string | null): Purpose =>
  requirement === PURPOSES.investment ? "investment" : "self_use";

export interface EnquiryContact {
  name: string;
  phone: string;
  email?: string | undefined;
}

interface LeadInput extends EnquiryContact {
  propertyId: string;
  buyerId?: string | undefined;
  type: "general" | "site_visit";
  purpose?: Purpose | undefined;
  message?: string | undefined;
  request?: { ip?: string | undefined; userAgent?: string | undefined; pageUrl?: string | undefined };
}

/** A property buyers can act on right now. */
export async function liveProperty(propertyId: string) {
  const property = await db.orm.public.Property.where({ id: propertyId, status: "published", availability: "available" })
    .where((p) => p.deletedAt.isNull())
    .first();
  if (!property || (property.expiresAt && property.expiresAt < new Date())) {
    throw badRequest("This property is no longer available.");
  }
  return property;
}

/**
 * Records a buyer's interest in the seller's CRM: one open lead per person per
 * property, with every enquiry and visit request attached to it.
 */
export async function recordInterest(tx: Tx, property: { id: string; sellerId: string }, input: LeadInput) {
  const buyer = input.buyerId ? await tx.orm.public.Buyer.where({ id: input.buyerId }).first() : null;
  const open = await tx.orm.public.Lead.where({ sellerId: property.sellerId, propertyId: property.id, phone: input.phone })
    .where((l) => l.deletedAt.isNull())
    .where((l) => l.status.notIn(["converted", "lost", "closed"]))
    .orderBy((l) => l.createdAt.desc())
    .first();

  const purpose = input.purpose ? PURPOSES[input.purpose] : null;
  let lead = open;
  if (lead) {
    await tx.orm.public.Lead.where({ id: lead.id }).update({
      buyerId: lead.buyerId ?? input.buyerId ?? null,
      email: lead.email ?? input.email ?? null,
      ...(purpose ? { requirement: purpose } : {}),
    });
  } else {
    lead = await tx.orm.public.Lead.create({
      leadCode: shortCode("LD"),
      sellerId: property.sellerId,
      propertyId: property.id,
      buyerId: input.buyerId ?? null,
      name: input.name,
      phone: input.phone,
      email: input.email ?? null,
      companyName: buyer?.companyName ?? null,
      buyerType: buyer?.buyerType ?? (input.purpose === "investment" ? "investor" : "individual"),
      source: "property_page",
      requirement: purpose,
    });
  }

  const enquiry = await tx.orm.public.Enquiry.create({
    leadId: lead.id,
    sellerId: property.sellerId,
    propertyId: property.id,
    buyerId: input.buyerId ?? null,
    type: input.type,
    source: "property_page",
    name: input.name,
    phone: input.phone,
    email: input.email ?? null,
    message: input.message ?? null,
    pageUrl: input.request?.pageUrl?.slice(0, 500) ?? null,
    ipAddress: input.request?.ip ?? null,
    userAgent: input.request?.userAgent?.slice(0, 300) ?? null,
  });
  await tx.orm.public.LeadActivity.create({
    leadId: lead.id,
    type: "note",
    content: open
      ? `New ${input.type === "site_visit" ? "site visit request" : "enquiry"} from the buyer`
      : "Enquiry received from the website",
    // The seller panel shows the first entry as "Lead created".
    metadata: open ? null : { created: true },
    actorType: input.buyerId ? "buyer" : null,
    actorId: input.buyerId ?? null,
  });
  return { lead, enquiry, isNew: !open };
}

/** A buyer or guest contacting the seller from a property page. */
export async function submitEnquiry(input: LeadInput & { message: string; purpose: Purpose }) {
  const property = await liveProperty(input.propertyId);
  const { lead, enquiry } = await db.transaction((tx) => recordInterest(tx, property, input));

  await bumpCounter(property.id, "enquiries");
  await bumpDailyStat(property.id, "enquiries");
  await db.orm.public.ListingEvent.create({
    propertyId: property.id,
    buyerId: input.buyerId ?? null,
    type: "enquiry",
    userAgent: input.request?.userAgent?.slice(0, 300) ?? null,
  });
  await notifySeller(property.sellerId, {
    kind: "lead",
    title: `New enquiry: ${property.title}`,
    body: `${input.name} sent an enquiry (${PURPOSES[input.purpose].toLowerCase()}). Reply while it's fresh.`,
    href: "/leads",
  });
  return { property, lead, enquiry };
}
