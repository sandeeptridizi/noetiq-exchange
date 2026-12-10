import type {
  Category,
  EnquiryType,
  Furnishing,
  InventoryStatus,
  LeadPriority,
  LeadSource,
  LeadStatus,
  Listing,
  ListingStatus,
  Ownership,
  Possession,
  ProjectStage,
  PromotionType,
  SellerType,
  Transaction,
  VisitStatus,
} from "./types"

/** Indian-style compact amount: ₹4.25 Cr, ₹85 L, ₹45,000. */
export function formatINR(amount: number): string {
  if (amount >= 1_00_00_000) return `₹${trim(amount / 1_00_00_000)} Cr`
  if (amount >= 1_00_000) return `₹${trim(amount / 1_00_000)} L`
  return `₹${Math.round(amount).toLocaleString("en-IN")}`
}

/** Full rupee amount with paise, for invoices and checkout. */
export function formatRupees(amount: number): string {
  return `₹${amount.toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`
}

function trim(n: number) {
  return n.toFixed(2).replace(/\.?0+$/, "")
}

export function formatPrice(l: Pick<Listing, "price" | "transaction">): string {
  const base = formatINR(l.price)
  return l.transaction === "sale" ? base : `${base}/mo`
}

export function pricePerSqft(price: number, areaSqft: number, transaction: Transaction) {
  if (!price || !areaSqft) return ""
  const v = Math.round(price / areaSqft)
  return `₹${v.toLocaleString("en-IN")}/sq.ft${transaction === "sale" ? "" : "/mo"}`
}

export function formatArea(sqft: number) {
  if (sqft >= 43_560) return `${trim(sqft / 43_560)} acres`
  return `${sqft.toLocaleString("en-IN")} sq.ft`
}

export function formatNumber(n: number) {
  if (n >= 1_00_000) return `${trim(n / 1_00_000)}L`
  if (n >= 1000) return `${trim(n / 1000)}k`
  return n.toLocaleString("en-IN")
}

export function formatDate(iso: string, opts?: Intl.DateTimeFormatOptions) {
  return new Date(iso).toLocaleDateString(
    "en-IN",
    opts ?? { day: "numeric", month: "short", year: "numeric" }
  )
}

export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  })
}

export function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime()
  const future = diff < 0
  const mins = Math.round(Math.abs(diff) / 60_000)
  const wrap = (s: string) => (future ? `in ${s}` : `${s} ago`)
  if (mins < 1) return "just now"
  if (mins < 60) return wrap(`${mins}m`)
  const hrs = Math.round(mins / 60)
  if (hrs < 24) return wrap(`${hrs}h`)
  const days = Math.round(hrs / 24)
  if (days < 30) return wrap(`${days}d`)
  return wrap(`${Math.round(days / 30)}mo`)
}

/** True if the timestamp is earlier than now + offsetMs (default: already past). */
export function isBefore(iso: string, offsetMs = 0) {
  return new Date(iso).getTime() < Date.now() + offsetMs
}

/** The date `offsetDays` from today. */
export function dayFromToday(offsetDays: number) {
  return new Date(Date.now() + offsetDays * 86_400_000)
}

export function daysUntil(iso: string) {
  return Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000)
}

export function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join("")
}

export function maskPhone(phone: string) {
  return `+91 ${phone.slice(0, 5)} ${phone.slice(5)}`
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
  sale: "Sell",
  lease: "Lease",
  rent: "Rent",
}

export const TRANSACTION_BADGE: Record<Transaction, string> = {
  sale: "For Sale",
  lease: "For Lease",
  rent: "For Rent",
}

export const LISTING_STATUS_LABELS: Record<ListingStatus, string> = {
  draft: "Draft",
  pending_approval: "Under review",
  published: "Live",
  rejected: "Rejected",
  deactivated: "Deactivated",
  expired: "Expired",
}

export const FURNISHING_LABELS: Record<Furnishing, string> = {
  bare_shell: "Bare shell",
  warm_shell: "Warm shell",
  unfurnished: "Unfurnished",
  semi_furnished: "Semi furnished",
  fully_furnished: "Fully furnished",
  plug_and_play: "Plug & play",
}

export const POSSESSION_LABELS: Record<Possession, string> = {
  ready_to_move: "Ready to move",
  under_construction: "Under construction",
}

export const OWNERSHIP_LABELS: Record<Ownership, string> = {
  freehold: "Freehold",
  leasehold: "Leasehold",
  power_of_attorney: "Power of attorney",
  cooperative: "Co-operative society",
}

export const SELLER_TYPE_LABELS: Record<SellerType, string> = {
  owner: "Owner",
  developer: "Developer",
  broker: "Broker / Agent",
}

export const STAGE_LABELS: Record<ProjectStage, string> = {
  upcoming: "Upcoming",
  new_launch: "New launch",
  under_construction: "Under construction",
  ready_to_move: "Ready to move",
  completed: "Completed",
}

export const INVENTORY_LABELS: Record<InventoryStatus, string> = {
  available: "Available",
  blocked: "Blocked",
  booked: "Booked",
  sold: "Sold",
  leased: "Leased",
}

export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  new: "New",
  contacted: "Contacted",
  qualified: "Qualified",
  site_visit_scheduled: "Visit scheduled",
  site_visit_done: "Visit done",
  negotiation: "Negotiation",
  converted: "Converted",
  lost: "Lost",
}

export const LEAD_STATUS_ORDER: LeadStatus[] = [
  "new",
  "contacted",
  "qualified",
  "site_visit_scheduled",
  "site_visit_done",
  "negotiation",
  "converted",
  "lost",
]

export const PRIORITY_LABELS: Record<LeadPriority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  hot: "Hot",
}

export const SOURCE_LABELS: Record<LeadSource, string> = {
  property_page: "Property page",
  project_page: "Project page",
  seller_page: "Profile page",
  advertisement: "Advertisement",
  whatsapp: "WhatsApp",
  phone: "Phone call",
  referral: "Referral",
  manual: "Added manually",
}

export const ENQUIRY_TYPE_LABELS: Record<EnquiryType, string> = {
  general: "General enquiry",
  price: "Price request",
  callback: "Callback request",
  site_visit: "Site visit request",
  brochure_request: "Brochure request",
}

export const VISIT_STATUS_LABELS: Record<VisitStatus, string> = {
  requested: "Requested",
  confirmed: "Confirmed",
  rescheduled: "Rescheduled",
  completed: "Completed",
  cancelled: "Cancelled",
  no_show: "No show",
}

export const PROMOTION_LABELS: Record<PromotionType, string> = {
  featured: "Featured",
  premium: "Premium",
  spotlight: "Spotlight",
}

export const CITIES = [
  "Hyderabad",
  "Bengaluru",
  "Mumbai",
  "Pune",
  "Chennai",
  "Gurugram",
  "Noida",
  "Delhi",
  "Ahmedabad",
  "Kolkata",
]

export const LOCALITIES: Record<string, string[]> = {
  Hyderabad: ["HITEC City", "Gachibowli", "Madhapur", "Kondapur", "Financial District", "Banjara Hills", "Jubilee Hills", "Shamshabad", "Uppal", "Kokapet"],
  Bengaluru: ["Whitefield", "Outer Ring Road", "Koramangala", "Electronic City", "Indiranagar", "MG Road", "Hebbal", "Hoskote"],
  Mumbai: ["Bandra Kurla Complex", "Andheri East", "Lower Parel", "Powai", "Bhiwandi", "Navi Mumbai", "Goregaon"],
  Pune: ["Hinjewadi", "Kharadi", "Baner", "Viman Nagar", "Chakan", "Magarpatta"],
  Chennai: ["OMR", "Guindy", "Anna Salai", "Sriperumbudur", "Ambattur"],
  Gurugram: ["Cyber City", "Golf Course Road", "Sohna Road", "Udyog Vihar", "Manesar"],
  Noida: ["Sector 62", "Sector 18", "Noida Expressway", "Sector 132"],
  Delhi: ["Connaught Place", "Nehru Place", "Okhla", "Saket"],
  Ahmedabad: ["SG Highway", "Prahlad Nagar", "Sanand"],
  Kolkata: ["Salt Lake Sector V", "New Town", "Park Street"],
}

export const AMENITIES = [
  "Power backup",
  "Lift",
  "24x7 security",
  "CCTV",
  "Fire safety",
  "Visitor parking",
  "Cafeteria",
  "Conference room",
  "Central AC",
  "High-speed internet",
  "Reception",
  "Pantry",
  "Washrooms",
  "Loading dock",
  "Truck parking",
  "Grade A building",
  "Gym",
  "ATM",
  "Rainwater harvesting",
  "EV charging",
  "IGBC / LEED certified",
  "Food court",
]
