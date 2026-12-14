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

export interface SiteVisit {
  id: string
  leadId: string
  listingId: string
  sellerId: string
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
  subtotal: number
  tax: number
  /** The IGST part of `tax`; non-zero on inter-state invoices, which carry no CGST/SGST. */
  igst?: number
  total: number
  status: InvoiceStatus
  issuedAt: string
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
  advertiser: string
  sellerId?: string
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
