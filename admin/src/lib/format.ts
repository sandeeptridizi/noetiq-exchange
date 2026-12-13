import type {
  AccountStatus,
  AdPlacement,
  Audience,
  BillingCycle,
  BuyerType,
  CampaignStatus,
  ContactMessageStatus,
  ContactMessageType,
  ContentStatus,
  EnquiryType,
  LeadPriority,
  LeadSource,
  LeadStatus,
  ListingStatus,
  NotificationChannel,
  OrderItemType,
  PaymentMethod,
  PaymentStatus,
  Permission,
  PlanType,
  PromotionType,
  SellerType,
  SubscriptionStatus,
  Transaction,
  VerificationStatus,
  VisitStatus,
} from "./types"

/** Indian-style compact amount: ₹4.25 Cr, ₹85 L, ₹45,000. */
export function formatINR(amount: number): string {
  if (amount >= 1_00_00_000) return `₹${trim(amount / 1_00_00_000)} Cr`
  if (amount >= 1_00_000) return `₹${trim(amount / 1_00_000)} L`
  return `₹${Math.round(amount).toLocaleString("en-IN")}`
}

/** Full rupee amount, for invoices and payments. */
export function formatRupees(amount: number): string {
  return `₹${amount.toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`
}

function trim(n: number) {
  return n.toFixed(2).replace(/\.?0+$/, "")
}

export function formatPrice(price: number, transaction: Transaction): string {
  return transaction === "sale" ? formatINR(price) : `${formatINR(price)}/mo`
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

export function formatPercent(n: number, digits = 1) {
  return `${Number.isFinite(n) ? n.toFixed(digits) : "0"}%`
}

export function formatDate(iso: string, opts?: Intl.DateTimeFormatOptions) {
  return new Date(iso).toLocaleDateString("en-IN", opts ?? { day: "numeric", month: "short", year: "numeric" })
}

export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })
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

/** Milliseconds elapsed since the timestamp. */
export function msSince(iso: string) {
  return Date.now() - new Date(iso).getTime()
}

/** Epoch ms for `days` ago, for date-range filters. */
export function daysAgoMs(days: number) {
  return Date.now() - days * 86_400_000
}

export function daysUntil(iso: string) {
  return Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000)
}

/** yyyy-mm-dd for <input type="date">. */
export function toDateInput(iso: string) {
  return iso.slice(0, 10)
}

export function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join("")
}

export function formatPhone(phone: string) {
  return `+91 ${phone.slice(0, 5)} ${phone.slice(5)}`
}

export function slugify(s: string) {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

/** Download rows as a CSV file (reports and table exports). */
export function downloadCsv(filename: string, rows: (string | number)[][]) {
  const esc = (v: string | number) => {
    const s = String(v ?? "")
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const blob = new Blob([rows.map((r) => r.map(esc).join(",")).join("\n")], { type: "text/csv;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export const ACCOUNT_STATUS_LABELS: Record<AccountStatus, string> = {
  pending_verification: "Pending verification",
  active: "Active",
  suspended: "Suspended",
  blocked: "Blocked",
  deactivated: "Deactivated",
}

export const SELLER_TYPE_LABELS: Record<SellerType, string> = {
  owner: "Owner",
  developer: "Developer",
  broker: "Broker / Agent",
}

export const BUYER_TYPE_LABELS: Record<BuyerType, string> = {
  individual: "Individual",
  investor: "Investor",
  corporate: "Corporate",
}

export const VERIFICATION_LABELS: Record<VerificationStatus, string> = {
  pending: "Pending",
  verified: "Verified",
  rejected: "Rejected",
}

export const TRANSACTION_LABELS: Record<Transaction, string> = {
  sale: "Sale",
  lease: "Lease",
  rent: "Rent",
}

export const LISTING_STATUS_LABELS: Record<ListingStatus, string> = {
  draft: "Draft",
  pending_approval: "Pending approval",
  published: "Live",
  rejected: "Rejected",
  deactivated: "Deactivated",
  expired: "Expired",
}

export const PROMOTION_LABELS: Record<PromotionType, string> = {
  featured: "Featured",
  premium: "Premium",
  spotlight: "Spotlight",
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

export const PRIORITY_LABELS: Record<LeadPriority, string> = { low: "Low", medium: "Medium", high: "High", hot: "Hot" }

export const SOURCE_LABELS: Record<LeadSource, string> = {
  website: "Website",
  property_page: "Property page",
  project_page: "Project page",
  seller_page: "Seller profile",
  advertisement: "Advertisement",
  whatsapp: "WhatsApp",
  phone: "Phone call",
  email: "Email",
  social_media: "Social media",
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

export const PLAN_TYPE_LABELS: Record<PlanType, string> = {
  subscription: "Subscription",
  listing_package: "Listing package",
  promotion: "Promotion",
}

export const CYCLE_LABELS: Record<BillingCycle, string> = {
  one_time: "One-time",
  monthly: "Monthly",
  quarterly: "Quarterly",
  half_yearly: "Half-yearly",
  yearly: "Yearly",
}

export const SUBSCRIPTION_STATUS_LABELS: Record<SubscriptionStatus, string> = {
  pending: "Pending",
  active: "Active",
  expired: "Expired",
  cancelled: "Cancelled",
}

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  created: "Created",
  authorized: "Authorized",
  captured: "Captured",
  failed: "Failed",
  partially_refunded: "Part refunded",
  refunded: "Refunded",
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  upi: "UPI",
  card: "Card",
  netbanking: "Net banking",
  wallet: "Wallet",
  manual: "Manual / bank transfer",
}

export const ITEM_TYPE_LABELS: Record<OrderItemType, string> = {
  subscription: "Subscription",
  listing_package: "Listing package",
  listing_promotion: "Listing promotion",
  advertisement: "Advertisement",
}

export const PLACEMENT_LABELS: Record<AdPlacement, string> = {
  home_hero: "Home · Hero carousel",
  home_banner: "Home · Banner strip",
  search_top: "Search · Top banner",
  search_sidebar: "Search · Sidebar",
  search_inline: "Search · In-feed card",
  property_detail: "Property detail page",
  project_detail: "Project detail page",
  blog: "Blog pages",
  footer: "Footer strip",
}

export const CAMPAIGN_STATUS_LABELS: Record<CampaignStatus, string> = {
  draft: "Draft",
  scheduled: "Scheduled",
  active: "Running",
  paused: "Paused",
  completed: "Completed",
  cancelled: "Cancelled",
}

export const CONTENT_STATUS_LABELS: Record<ContentStatus, string> = {
  draft: "Draft",
  published: "Published",
  archived: "Archived",
}

export const MESSAGE_TYPE_LABELS: Record<ContactMessageType, string> = {
  general: "General",
  advertise: "Advertise with us",
  support: "Support",
  partnership: "Partnership",
  feedback: "Feedback",
}

export const MESSAGE_STATUS_LABELS: Record<ContactMessageStatus, string> = {
  new: "New",
  in_progress: "In progress",
  resolved: "Resolved",
  spam: "Spam",
}

export const CHANNEL_LABELS: Record<NotificationChannel, string> = {
  in_app: "In-app",
  email: "Email",
  sms: "SMS",
  whatsapp: "WhatsApp",
}

export const AUDIENCE_LABELS: Record<Audience, string> = {
  all: "Everyone",
  sellers: "All sellers",
  buyers: "All buyers",
  developers: "Developers",
  brokers: "Brokers",
  owners: "Owners",
}

export const PERMISSION_LABELS: Record<Permission, { label: string; hint: string }> = {
  dashboard: { label: "Dashboard", hint: "Platform overview and KPIs" },
  users: { label: "Users", hint: "Sellers, buyers, KYC and staff" },
  listings: { label: "Listings", hint: "Approve, reject and moderate properties" },
  catalog: { label: "Categories & locations", hint: "Property types, amenities, cities" },
  leads: { label: "Leads & CRM", hint: "Enquiries, assignment, site visits" },
  billing: { label: "Plans & payments", hint: "Plans, coupons, payments, invoices" },
  ads: { label: "Advertisements", hint: "Ad slots, banners and campaigns" },
  content: { label: "Website content", hint: "Blog, CMS pages, contact inbox" },
  reports: { label: "Reports", hint: "Analytics and exports" },
  notifications: { label: "Notifications", hint: "Broadcasts and templates" },
  settings: { label: "Settings", hint: "Platform config and integrations" },
}

export const ALL_PERMISSIONS = Object.keys(PERMISSION_LABELS) as Permission[]


export const REJECTION_REASONS = [
  "Photos are low quality, watermarked or not of the actual property",
  "Price looks incorrect or is missing",
  "Duplicate of an existing listing",
  "RERA number missing or invalid",
  "Address or locality does not match the map pin",
  "Contact details placed in description or images",
  "Property type does not match the selected category",
]

export const FURNISHING_LABELS: Record<string, string> = {
  bare_shell: "Bare shell",
  warm_shell: "Warm shell",
  unfurnished: "Unfurnished",
  semi_furnished: "Semi furnished",
  fully_furnished: "Fully furnished",
  plug_and_play: "Plug & play",
}

/** Percent change from `before` to `now`, to one decimal; undefined when there is nothing to compare with. */
export function percentChange(now: number, before: number) {
  if (!before) return undefined
  return Math.round(((now - before) / before) * 1000) / 10
}

/** Short reference shown for a row: its listing/lead code when it has one, else the tail of its UUID. */
export function refOf(row: { id: string; code?: string }) {
  return row.code ?? `#${row.id.replace(/-/g, "").slice(-6).toUpperCase()}`
}
