import { or } from "@prisma/orm-postgres/orm-client";
import { likeText, searchWords } from "../../lib/cursor.js";
import { notFound } from "../../lib/errors.js";
import { iso, num } from "../../lib/format.js";
import { notifyBuyer } from "../../lib/notify.js";
import { db } from "../../prisma/db.js";

export type LeadActivityType = "note" | "call" | "email" | "whatsapp" | "status_change" | "site_visit" | "follow_up";

export const STATUS_LABELS = {
  new: "New",
  contacted: "Contacted",
  qualified: "Qualified",
  site_visit_scheduled: "Visit scheduled",
  site_visit_done: "Visit done",
  negotiation: "Negotiation",
  converted: "Converted",
  lost: "Lost",
} as const;

export type LeadStatusKey = keyof typeof STATUS_LABELS;

export const LEAD_SOURCES = [
  "website",
  "property_page",
  "project_page",
  "seller_page",
  "advertisement",
  "whatsapp",
  "phone",
  "email",
  "social_media",
  "referral",
  "manual",
  "other",
] as const;

export interface LeadFilters {
  status?: LeadStatusKey | undefined;
  source?: (typeof LEAD_SOURCES)[number] | undefined;
  priority?: "low" | "medium" | "high" | "hot" | undefined;
  listingId?: string | undefined;
  /** Leads on the project itself or on one of its listings. */
  projectId?: string | undefined;
  q?: string | undefined;
}

/** The seller's live leads narrowed by the list filters, without the related rows. */
export function filteredLeads(sellerId: string, f: LeadFilters = {}) {
  let query = db.orm.public.Lead.where({ sellerId }).where((l) => l.deletedAt.isNull());
  // "Closed" is shown to sellers as lost.
  if (f.status) query = query.where((l) => l.status.in(f.status === "lost" ? ["lost", "closed"] : [f.status!]));
  if (f.source) query = query.where({ source: f.source });
  if (f.priority) query = query.where({ priority: f.priority });
  if (f.listingId) query = query.where({ propertyId: f.listingId });
  if (f.projectId) {
    const projectId = f.projectId;
    query = query.where((l) => or(l.projectId.eq(projectId), l.property.some((p) => p.projectId.eq(projectId))));
  }
  for (const word of searchWords(f.q)) {
    const like = likeText(word);
    query = query.where((l) =>
      or(l.name.ilike(like), l.leadCode.ilike(like), l.phone.ilike(like), l.email.ilike(like), l.companyName.ilike(like)),
    );
  }
  return query;
}

/** Adds what the panel shows for a lead. */
export const withLeadDetails = (query: ReturnType<typeof filteredLeads>) =>
  query
    .include("property")
    .include("project")
    .include("enquiries", (e) => e.orderBy((x) => x.createdAt.asc()))
    .include("activities", (a) => a.orderBy((x) => x.createdAt.asc()))
    .include("followUps", (f) => f.orderBy((x) => x.createdAt.desc()));

export const sellerLeads = (sellerId: string) => withLeadDetails(filteredLeads(sellerId));

type LeadRow = NonNullable<Awaited<ReturnType<ReturnType<typeof sellerLeads>["first"]>>>;

export function toLead(l: LeadRow) {
  const enquiry = l.enquiries[0];
  const followUp = l.followUps.find((f) => f.status !== "cancelled");
  return {
    id: l.id,
    code: l.leadCode,
    name: l.name,
    phone: l.phone,
    email: l.email ?? "",
    company: l.companyName ?? undefined,
    buyerType: l.buyerType,
    listingId: l.propertyId ?? undefined,
    projectId: l.projectId ?? undefined,
    listingTitle: l.property?.title,
    projectName: l.project?.name,
    source: l.source,
    type: enquiry?.type ?? "general",
    status: l.status === "closed" ? ("lost" as const) : l.status,
    priority: l.priority,
    message: enquiry?.message ?? l.requirement ?? "",
    budget: num(l.budget),
    createdAt: iso(l.createdAt)!,
    followUp: followUp
      ? { at: iso(followUp.dueAt)!, note: followUp.note ?? "Follow up", done: followUp.status === "completed" }
      : undefined,
    activities: l.activities.map((a) => ({
      id: a.id,
      type: (a.metadata as { created?: boolean } | null)?.created ? ("created" as const) : a.type,
      text: a.content ?? "",
      at: iso(a.createdAt)!,
    })),
  };
}

export async function getLead(sellerId: string, id: string) {
  const row = await sellerLeads(sellerId).where({ id }).first();
  if (!row) throw notFound("Lead");
  return toLead(row);
}

export async function ownedLead(sellerId: string, id: string) {
  const lead = await db.orm.public.Lead.where({ id, sellerId })
    .where((l) => l.deletedAt.isNull())
    .first();
  if (!lead) throw notFound("Lead");
  return lead;
}

export const logActivity = (sellerId: string, leadId: string, type: LeadActivityType, content: string) =>
  db.orm.public.LeadActivity.create({ leadId, type, content, actorType: "seller", actorId: sellerId });

export async function setLeadStatus(sellerId: string, leadId: string, status: keyof typeof STATUS_LABELS) {
  const lead = await db.orm.public.Lead.where({ id: leadId }).update({
    status,
    ...(status === "converted" ? { convertedAt: new Date() } : {}),
  });
  await logActivity(sellerId, leadId, "status_change", `Status changed to ${STATUS_LABELS[status]}`);
  // The buyer's own enquiry list shows this as "Responded".
  if (status === "contacted" && lead?.buyerId) {
    await notifyBuyer(lead.buyerId, {
      kind: "enquiry",
      title: "A seller responded to your enquiry",
      body: `Your enquiry ${lead.leadCode} has been picked up. Expect a call or email from the seller.`,
      href: "/dashboard/enquiries",
    });
  }
}
