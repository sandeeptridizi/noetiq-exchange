import type { BuyerUser, Category, Property, SearchFilters, Transaction } from "./types"

/** Indian-style compact amount: ₹4.25 Cr, ₹85 L, ₹45,000. */
export function formatINR(amount: number): string {
  if (amount >= 1_00_00_000) {
    return `₹${trim(amount / 1_00_00_000)} Cr`
  }
  if (amount >= 1_00_000) {
    return `₹${trim(amount / 1_00_000)} L`
  }
  return `₹${amount.toLocaleString("en-IN")}`
}

function trim(n: number) {
  return n.toFixed(2).replace(/\.?0+$/, "")
}

export function formatPrice(p: Pick<Property, "price" | "transaction">): string {
  const base = formatINR(p.price)
  return p.transaction === "buy" ? base : `${base}/mo`
}

export function pricePerSqft(p: Pick<Property, "price" | "areaSqft" | "transaction">) {
  const v = Math.round(p.price / p.areaSqft)
  return p.transaction === "buy"
    ? `₹${v.toLocaleString("en-IN")}/sq.ft`
    : `₹${v.toLocaleString("en-IN")}/sq.ft/mo`
}

export function formatArea(sqft: number) {
  if (sqft >= 43_560) {
    return `${trim(sqft / 43_560)} acres`
  }
  return `${sqft.toLocaleString("en-IN")} sq.ft`
}

export function formatDate(iso: string, opts?: Intl.DateTimeFormatOptions) {
  return new Date(iso).toLocaleDateString(
    "en-IN",
    opts ?? { day: "numeric", month: "short", year: "numeric" }
  )
}

export function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.round(diff / 60_000)
  if (mins < 1) return "just now"
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.round(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.round(hrs / 24)
  if (days < 30) return `${days}d ago`
  const months = Math.round(days / 30)
  return `${months}mo ago`
}

export const CATEGORY_LABELS: Record<Category, string> = {
  office: "Office Space",
  retail: "Retail Shop",
  warehouse: "Warehouse",
  industrial: "Industrial Shed",
  land: "Commercial Land",
  coworking: "Co-working",
  showroom: "Showroom",
  hospitality: "Hotel & Hospitality",
}

export const TRANSACTION_LABELS: Record<Transaction, string> = {
  buy: "For Sale",
  lease: "For Lease",
  rent: "For Rent",
}

export function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join("")
}

// How each buyer type is shown. "End user" stays the stored value (the API maps it to "individual").
export const BUYER_TYPE_LABELS: Record<BuyerUser["buyerType"], string> = {
  "End user": "Business owner",
  Investor: "Investor",
  Corporate: "Corporate",
}

/** Short chips describing a saved search's filters. */
export function searchTags(f: SearchFilters): string[] {
  const out: string[] = []
  if (f.city) out.push(f.city)
  if (f.transaction) out.push(TRANSACTION_LABELS[f.transaction])
  f.categories?.forEach((c) => out.push(CATEGORY_LABELS[c]))
  if (f.minPrice != null) out.push(`Min ${formatINR(f.minPrice)}`)
  if (f.maxPrice != null) out.push(`Max ${formatINR(f.maxPrice)}`)
  if (f.minArea != null) out.push(`≥ ${f.minArea.toLocaleString("en-IN")} sq.ft`)
  if (f.maxArea != null) out.push(`≤ ${f.maxArea.toLocaleString("en-IN")} sq.ft`)
  f.furnishing?.forEach((x) => out.push(x))
  if (f.possession) out.push(f.possession)
  f.postedBy?.forEach((x) => out.push(`By ${x.toLowerCase()}`))
  if (f.preLeasedOnly) out.push("Pre-leased")
  if (f.verifiedOnly) out.push("Verified only")
  if (f.q) out.push(`“${f.q}”`)
  return out.length ? out : ["All properties"]
}
