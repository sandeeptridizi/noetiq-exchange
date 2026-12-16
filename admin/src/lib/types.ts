/**
 * Admin-panel domain types. Enum values match backend/src/prisma/contract.prisma
 * so API responses can be dropped in without mapping.
 */

export type AccountStatus = "pending_verification" | "active" | "suspended" | "blocked" | "deactivated"
export type SellerType = "owner" | "developer" | "broker"
export type BuyerType = "individual" | "investor" | "corporate"
export type VerificationStatus = "pending" | "verified" | "rejected"
export type Transaction = "sale" | "lease" | "rent"
export type ListingStatus = "draft" | "pending_approval" | "published" | "rejected" | "deactivated" | "expired"
export type Availability = "available" | "sold" | "leased" | "rented" | "unavailable"
export type PromotionType = "featured" | "premium" | "spotlight"
export type LeadSource =
  | "website"
  | "property_page"
  | "project_page"
  | "seller_page"
  | "advertisement"
  | "whatsapp"
  | "phone"
  | "email"
  | "social_media"
  | "referral"
  | "manual"
export type LeadStatus =
  | "new"
  | "contacted"
  | "qualified"
  | "site_visit_scheduled"
  | "site_visit_done"
  | "negotiation"
  | "converted"
  | "lost"
export type LeadPriority = "low" | "medium" | "high" | "hot"
export type EnquiryType = "general" | "price" | "callback" | "site_visit" | "brochure_request"
export type VisitStatus = "requested" | "confirmed" | "rescheduled" | "completed" | "cancelled" | "no_show"
export type PlanType = "subscription" | "listing_package" | "promotion"
export type BillingCycle = "one_time" | "monthly" | "quarterly" | "half_yearly" | "yearly"
export type SubscriptionStatus = "pending" | "active" | "expired" | "cancelled"
export type PaymentStatus = "created" | "authorized" | "captured" | "failed" | "partially_refunded" | "refunded"
export type PaymentMethod = "upi" | "card" | "netbanking" | "wallet" | "manual"
export type OrderItemType = "subscription" | "listing_package" | "listing_promotion" | "advertisement"
export type InvoiceType = "invoice" | "credit_note"
export type InvoiceStatus = "draft" | "issued" | "paid" | "cancelled"
export type AdPlacement =
  | "home_hero"
  | "home_banner"
  | "search_top"
  | "search_sidebar"
  | "search_inline"
  | "property_detail"
  | "project_detail"
  | "blog"
  | "footer"
export type CampaignStatus = "draft" | "scheduled" | "active" | "paused" | "completed" | "cancelled"
export type ContentStatus = "draft" | "published" | "archived"
export type ContactMessageType = "general" | "advertise" | "support" | "partnership" | "feedback"
export type ContactMessageStatus = "new" | "in_progress" | "resolved" | "spam"
export type NotificationChannel = "in_app" | "email" | "sms" | "whatsapp"
export type Audience = "all" | "sellers" | "buyers" | "developers" | "brokers" | "owners"

/** Admin-panel modules a role can be granted. Super admins hold all of them. */
export type Permission =
  | "dashboard"
  | "users"
  | "listings"
  | "catalog"
  | "leads"
  | "billing"
  | "ads"
  | "content"
  | "reports"
  | "notifications"
  | "settings"

export interface AdminRole {
  id: string
  name: string
  description: string
  permissions: Permission[]
  isSystem: boolean
}

export interface AdminUser {
  id: string
  name: string
  email: string
  phone: string
  designation: string
  roleId: string
  status: AccountStatus
  lastLoginAt?: string
  createdAt: string
  /** Super Admin accounts are managed on the server, not from the panel. */
  isSuperAdmin?: boolean
}

export interface SellerDocument {
  id: string
  kind: "PAN card" | "GST certificate" | "RERA certificate" | "Aadhaar" | "Incorporation certificate" | "Broker licence"
  fileName: string
  status: VerificationStatus
  uploadedAt: string
  note?: string
}

export interface Seller {
  id: string
  name: string
  company?: string
  type: SellerType
  email: string
  phone: string
  city: string
  status: AccountStatus
  verification: VerificationStatus
  reraNumber?: string
  gstNumber?: string
  featured: boolean
  joinedAt: string
  lastLoginAt: string
  planId: string
  documents: SellerDocument[]
  leadsReceived: number
  /** All listings, and those live (published). */
  listings: { total: number; live: number }
}

/** A seller as a row of another list shows them (rows carry it as `seller`). */
export interface SellerBrief {
  id: string
  name: string
  type: SellerType
  city: string
}

/** GET /admin/sellers/summary: counts for the sellers page and the KYC tabs. */
export interface SellerSummary {
  total: number
  byType: Record<SellerType, number>
  byVerification: Record<VerificationStatus, number>
}

/** GET /admin/sellers/:id/overview: what the seller drawer shows beyond the row. */
export interface SellerOverview {
  listings: { total: number; live: number }
  recentListings: { id: string; title: string; code: string; status: ListingStatus }[]
  subscription: Subscription | null
  spent: number
}

export interface Buyer {
  id: string
  name: string
  type: BuyerType
  company?: string
  email: string
  phone: string
  city: string
  status: AccountStatus
  joinedAt: string
  lastLoginAt: string
  enquiries: number
  shortlisted: number
  savedSearches: number
  siteVisits: number
}

/** GET /admin/buyers/summary: the buyers page's stat cards and type tabs. */
export interface BuyerSummary {
  total: number
  activeThisWeek: number
  enquiries: number
  siteVisits: number
  byType: Record<BuyerType, number>
}

/** A row of GET /admin/buyers/:id/leads, the buyer drawer's enquiry history (a subset of Lead). */
export type BuyerLead = Pick<Lead, "id" | "code" | "status" | "createdAt" | "listing">

/** A listing as a row of another list shows it (rows carry it as `listing`). */
export interface ListingBrief {
  id: string
  title: string
  code: string
}

export interface ListingLog {
  at: string
  action: string
  by: string
  note?: string
}

export interface Listing {
  id: string
  /** Listing code shown to people, e.g. NX-7K2M9QA. */
  code?: string
  title: string
  sellerId: string
  /** The seller as the row shows it, with KYC for the moderation checks. */
  seller: SellerBrief & { verification: VerificationStatus }
  categoryId: string
  transaction: Transaction
  city: string
  locality: string
  price: number
  areaSqft: number
  furnishing: string
  possession: "ready_to_move" | "under_construction"
  description: string
  images: string[]
  hasVideo: boolean
  hasBrochure: boolean
  status: ListingStatus
  availability: Availability
  promotion?: PromotionType
  reraNumber?: string
  createdAt: string
  submittedAt: string
  updatedAt: string
  expiresAt?: string
  views: number
  enquiries: number
  rejectionReason?: string
  reportedCount: number
  log: ListingLog[]
}

/** GET /admin/listings/summary: counts for the listings page tabs. */
export interface ListingSummary {
  total: number
  byStatus: Record<ListingStatus, number>
  reported: number
}

/** GET /admin/catalog/listing-counts: listings per category, city and locality, by id. */
export interface CatalogListingCounts {
  categories: Record<string, number>
  cities: Record<string, number>
  localities: Record<string, number>
}

export interface Category {
  id: string
  name: string
  slug: string
  parentId?: string
  description: string
  attributes: string[]
  active: boolean
  showOnHome: boolean
  sortOrder: number
}

export interface Amenity {
  id: string
  name: string
  active: boolean
}

export interface Locality {
  id: string
  name: string
  pincode: string
  active: boolean
  popular: boolean
}

export interface City {
  id: string
  name: string
  state: string
  active: boolean
  popular: boolean
  localities: Locality[]
}

export interface LeadActivity {
  id: string
  type: "note" | "call" | "email" | "whatsapp" | "status_change" | "assignment" | "site_visit" | "follow_up"
  text: string
  by: string
  at: string
}

export interface Lead {
  id: string
  /** Lead code shown to people. */
  code?: string
  name: string
  phone: string
  email: string
  buyerId?: string
  listingId: string
  sellerId: string
  listing: ListingBrief | null
  seller: SellerBrief | null
  /** The latest site visit on this lead. */
  visit: { id: string; status: VisitStatus } | null
  source: LeadSource
  enquiryType: EnquiryType
  message: string
  status: LeadStatus
  priority: LeadPriority
  assignedTo?: string
  createdAt: string
  nextFollowUpAt?: string
  utm?: { source: string; medium: string; campaign: string }
  activities: LeadActivity[]
}

/** GET /admin/leads/summary: the pipeline strip, tab counts and follow-up columns. */
export interface LeadSummary {
  total: number
  byStatus: Record<LeadStatus, number>
  followUps: { total: number; overdue: number; today: number; upcoming: number }
  visits: { total: number; byStatus: Record<VisitStatus, number> }
}

export interface SiteVisit {
  id: string
  leadId: string
  listingId: string
  sellerId: string
  listing: ListingBrief | null
  seller: SellerBrief | null
  buyerName: string
  buyerPhone: string
  scheduledAt: string
  status: VisitStatus
  feedback?: string
}

export interface Plan {
  id: string
  name: string
  type: PlanType
  cycle: BillingCycle
  price: number
  listingLimit: number
  featuredCredits: number
  validityDays: number
  features: string[]
  audience: SellerType[]
  active: boolean
  highlight: boolean
}

export interface Subscription {
  id: string
  sellerId: string
  planId: string
  status: SubscriptionStatus
  startedAt: string
  expiresAt: string
  autoRenew: boolean
  amount: number
}

/** A row of GET /admin/subscriptions: the seller and their published listings come with it. */
export interface SubscriptionRow extends Subscription {
  seller: SellerBrief | null
  listingsUsed: number
}

/** GET /admin/subscriptions/summary: stat cards and tab counts for the plans page. */
export interface SubscriptionSummary {
  active: number
  /** Monthly recurring revenue of the active subscriptions. */
  mrr: number
  expiring: number
  /** Active subscriptions with auto-renew on. */
  autoRenew: number
  /** Active subscriptions by plan id. */
  byPlan: Record<string, number>
  total: number
  coupons: number
}

export interface Coupon {
  id: string
  code: string
  description: string
  discountType: "percentage" | "flat"
  value: number
  maxDiscount?: number
  usageLimit: number
  used: number
  validFrom: string
  validTo: string
  planIds: string[]
  active: boolean
}

export interface Payment {
  id: string
  orderId: string
  razorpayPaymentId?: string
  sellerId: string
  seller: SellerBrief | null
  itemType: OrderItemType
  description: string
  amount: number
  tax: number
  method: PaymentMethod
  status: PaymentStatus
  couponCode?: string
  discount: number
  refundedAmount: number
  failureReason?: string
  createdAt: string
  invoiceId?: string
}

export interface Invoice {
  id: string
  number: string
  type: InvoiceType
  paymentId: string
  sellerId: string
  seller: SellerBrief | null
  /** Billing details as they were when the document was issued. */
  billedTo: { name: string; email: string; address: string; gstin?: string }
  /** The order's number and first line, and how the payment was made. */
  orderId: string
  description: string
  method?: PaymentMethod
  razorpayPaymentId?: string
  subtotal: number
  tax: number
  /** The IGST part of `tax`; non-zero on inter-state invoices, which carry no CGST/SGST. */
  igst?: number
  total: number
  status: InvoiceStatus
  issuedAt: string
}

/** GET /admin/payments/summary: stat cards for the chosen period, and the tab counts (all time). */
export interface PaymentSummary {
  collected: number
  refunded: number
  /** Payments with any amount refunded. */
  refunds: number
  failed: number
  attempts: number
  payments: number
  invoices: number
}

export interface AdSlot {
  id: string
  placement: AdPlacement
  name: string
  size: string
  pricePerDay: number
  maxActive: number
  active: boolean
}

export interface Campaign {
  id: string
  name: string
  /** The seller's name when `seller` is set, else an external brand. */
  advertiser: string
  sellerId?: string
  /** The advertising seller, when the advertiser is on the platform. */
  seller?: SellerBrief
  placement: AdPlacement
  cities: string[]
  categoryIds: string[]
  status: CampaignStatus
  startAt: string
  endAt: string
  budget: number
  impressions: number
  clicks: number
  leads: number
  image: string
  targetUrl: string
  utmCampaign: string
}

/** GET /admin/campaigns/summary: totals for the ads page. */
export interface CampaignSummary {
  total: number
  byStatus: Record<CampaignStatus, number>
  /** Budgets of every campaign past draft and not cancelled. */
  revenue: number
  impressions: number
  clicks: number
  leads: number
  /** Running campaigns per placement, for slot occupancy. */
  activeByPlacement: Partial<Record<AdPlacement, number>>
  /** The campaigns with the most clicks, for the performance chart. */
  top: { id: string; name: string; clicks: number; leads: number }[]
}

export interface BlogPost {
  id: string
  title: string
  slug: string
  category: string
  excerpt: string
  body: string
  author: string
  cover: string
  status: ContentStatus
  tags: string[]
  seoTitle: string
  seoDescription: string
  publishedAt?: string
  updatedAt: string
  views: number
}

/** GET /admin/posts/summary */
export interface PostSummary {
  total: number
  byStatus: Record<ContentStatus, number>
}

export interface CmsPage {
  id: string
  title: string
  slug: string
  body: string
  status: ContentStatus
  seoTitle: string
  seoDescription: string
  updatedAt: string
  updatedBy: string
}
export interface ContactMessage {
  id: string
  name: string
  email: string
  phone: string
  type: ContactMessageType
  subject: string
  message: string
  status: ContactMessageStatus
  createdAt: string
}

/** GET /admin/messages/summary */
export interface MessageSummary {
  total: number
  byStatus: Record<ContactMessageStatus, number>
  byType: Record<ContactMessageType, number>
}

export interface NotificationTemplate {
  id: string
  key: string
  name: string
  channel: NotificationChannel
  subject: string
  body: string
  active: boolean
}

export interface Broadcast {
  id: string
  title: string
  body: string
  audience: Audience
  channels: NotificationChannel[]
  status: "sent" | "scheduled"
  sendAt: string
  recipients: number
  createdBy: string
}

/** GET /admin/broadcasts/audience: active accounts each audience reaches. */
export type AudienceCounts = Record<Audience, number>

export interface AdminNotification {
  id: string
  title: string
  body: string
  at: string
  read: boolean
  href?: string
}

export interface AuditEntry {
  id: string
  at: string
  actor: string
  action: string
  target: string
  module: Permission
}

/** GET /admin/audit/summary */
export interface AuditSummary {
  total: number
  byModule: Partial<Record<Permission, number>>
}

export interface PlatformSettings {
  siteName: string
  supportEmail: string
  supportPhone: string
  listingValidityDays: number
  autoApproveVerified: boolean
  requireRera: boolean
  maxImages: number
  leadAutoAssign: boolean
  followUpReminderHours: number
  gstRate: number
  gstin: string
  integrations: {
    razorpayKeyId: string
    razorpayMode: "test" | "live"
    ga4Id: string
    gtmId: string
    metaPixelId: string
    searchConsoleVerified: boolean
    smsProvider: string
    smsSenderId: string
    whatsappEnabled: boolean
    emailFrom: string
  }
}

/** GET /api/admin/stats: headline totals and the series behind the dashboard and reports. */
export interface PlatformStats {
  totals: { sellers: number; buyers: number; listings: number; monthlyVisits: number }
  /** Oldest first, one entry per calendar month. */
  monthly: { label: string; revenue: number; leads: number; listings: number; sellers: number; buyers: number; converted: number }[]
  /** The last 30 days, oldest first. */
  daily: { label: string; visits: number; leads: number; signups: number }[]
}

/** GET /api/admin/dashboard: work queues, short lists and breakdowns. Null parts: the role lacks that module. */
export interface DashboardData {
  queue: {
    pendingListings: number
    pendingKyc: number | null
    reportedListings: number
    unassignedLeads: number | null
    overdueFollowUps: number | null
    failedPayments: number | null
  }
  /** The five oldest submissions waiting for approval. */
  pending: { id: string; title: string; image?: string; seller: string; locality: string; city: string; status: ListingStatus; submittedAt: string }[]
  activeSubscriptions: number | null
  /** All statuses; child categories count toward their parent. Largest first. */
  listingsByCategory: { label: string; value: number }[]
  /** Live listings per city, largest first. */
  liveListingsByCity: { label: string; value: number }[]
  /** The top five lead sources. */
  leadSources: { source: LeadSource; count: number }[] | null
  recentPayments: { id: string; seller: string; description: string; amount: number; status: PaymentStatus }[] | null
  newestSellers: { id: string; name: string; type: SellerType; city: string; joinedAt: string }[]
  recentActivity: { id: string; at: string; actor: string; action: string; target: string }[] | null
  ads: { running: number; impressions: number; clicks: number; top: string | null } | null
}

/** GET /api/admin/reports: all-time breakdowns behind the reports screen. Null parts: the role lacks that module. */
export interface ReportsData {
  /** Captured payments by what was bought; advertisement includes active and completed campaign budgets. */
  revenueByType: Record<OrderItemType, number> | null
  leadsByStatus: Partial<Record<LeadStatus, number>> | null
  /** Largest first. */
  leadSources: { source: LeadSource; total: number; converted: number }[] | null
  /** Leads with UTM tags, by source and campaign; the 50 largest. */
  utmCampaigns: { source: string; campaign: string; leads: number; converted: number }[] | null
  /** Leads assigned per staff member, most first. */
  staff: { id: string; name: string; total: number; open: number; converted: number }[] | null
  listingsByCity: { label: string; value: number }[]
  listingsByCategory: { label: string; value: number }[]
}
