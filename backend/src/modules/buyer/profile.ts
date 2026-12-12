import { notFound } from "../../lib/errors.js";
import { iso, num } from "../../lib/format.js";
import { db } from "../../prisma/db.js";

/** Panel-only settings kept in `Buyer.preferences`. */
export interface BuyerPreferences {
  city?: string;
  /** Category slugs the buyer is interested in. */
  interests?: string[];
  notifyEmail?: boolean;
  notifySms?: boolean;
  notifyWhatsapp?: boolean;
}

export const preferencesOf = (value: unknown) => (value ?? {}) as BuyerPreferences;

export async function buyerProfile(buyerId: string) {
  const buyer = await db.orm.public.Buyer.where({ id: buyerId }).first();
  if (!buyer) throw notFound("Account");
  const prefs = preferencesOf(buyer.preferences);

  return {
    id: buyer.id,
    name: buyer.name ?? "",
    email: buyer.email ?? "",
    phone: buyer.phone,
    city: prefs.city ?? "",
    buyerType: buyer.buyerType,
    company: buyer.companyName ?? undefined,
    interests: prefs.interests ?? [],
    budgetMin: num(buyer.budgetMin),
    budgetMax: num(buyer.budgetMax),
    notifyEmail: prefs.notifyEmail ?? true,
    notifySms: prefs.notifySms ?? true,
    notifyWhatsapp: prefs.notifyWhatsapp ?? false,
    joinedAt: iso(buyer.createdAt)!,
    hasPassword: Boolean(buyer.passwordHash),
  };
}
