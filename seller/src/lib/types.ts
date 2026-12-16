/**
 * Seller-panel domain types, matching the REST responses. Enum values mirror
 * backend/src/prisma/contract.prisma.
 */

export type Category =
  | "office"
  | "retail"
  | "warehouse"
  | "industrial"
  | "land"
  | "coworking"
  | "showroom"
  | "hospitality"

export type Transaction = "sale" | "lease" | "rent"

export type ListingStatus =
  | "draft"
  | "pending_approval"
  | "published"
  | "rejected"
  | "deactivated"
  | "expired"

export type Availability = "available" | "sold" | "leased" | "rented" | "unavailable"

export type Furnishing =
  | "bare_shell"
  | "warm_shell"
  | "unfurnished"
  | "semi_furnished"
  | "fully_furnished"
  | "plug_and_play"

export type Possession = "ready_to_move" | "under_construction"

export type Ownership = "freehold" | "leasehold" | "power_of_attorney" | "cooperative"

export type SellerType = "owner" | "developer" | "broker"

export type PromotionType = "featured" | "premium" | "spotlight"

export interface MediaFile {
  id: string
  name: string
  sizeKb: number
  kind: "brochure" | "floor_plan" | "document"
  url: string
}

export interface PreLeased {
  tenant: string
  monthlyRent: number
  leaseYears: number
  lockInYears: number
}

export interface ListingStats {
  views: number
  contactViews: number
  enquiries: number
  shortlists: number
}

export interface Listing {
  /** Empty until the listing is first saved. */
  id: string
  /** Short public reference, e.g. NX-7K3M9QD. */
  code: string
  title: string
  category: Category
  transaction: Transaction
  /** Total price for sale; monthly rent for lease and rent. */
  price: number
  negotiable: boolean
  areaSqft: number
  carpetSqft: number
  city: string
  locality: string
  address: string
  landmark?: string
  projectId?: string
  images: string[]
  videoUrl?: string
  files: MediaFile[]
  furnishing: Furnishing
  possession: Possession
  possessionDate?: string
  floor: string
  totalFloors: number
  parking: number
  ageYears: number
  ownership: Ownership
  maintenancePerSqft?: number
  securityDepositMonths?: number
  lockInMonths?: number
  preLeased?: PreLeased
  amenities: string[]
  highlights: string[]
  description: string
  status: ListingStatus
  availability: Availability
  promotion?: { type: PromotionType; until: string }
  rejectionReason?: string
  createdAt: string
  updatedAt: string
  expiresAt?: string
  stats: ListingStats
  /** Name of the linked project; read-only. */
  projectName?: string
}

export type ProjectStage =
  | "upcoming"
  | "new_launch"
  | "under_construction"
  | "ready_to_move"
  | "completed"

export type InventoryStatus = "available" | "blocked" | "booked" | "sold" | "leased"

export interface InventoryUnit {
  id: string
  tower: string
  floor: number
  unitNo: string
  category: Category
  areaSqft: number
  price: number
  status: InventoryStatus
}

/** A project as the projects list shows it: units are counted, not listed. */
export interface ProjectCard {
  id: string
  name: string
  category: Category
  city: string
  locality: string
  stage: ProjectStage
  reraId: string
  launchDate: string
  possessionDate: string
  landAcres: number
  towers: string[]
  image: string
  description: string
  amenities: string[]
  unitCounts: Record<InventoryStatus, number>
  unitTotal: number
  listingCount: number
  leadCount: number
  createdAt: string
}

/** A project with its whole inventory, for the project page. */
export interface Project extends ProjectCard {
  units: InventoryUnit[]
}

export type LeadSource =
  | "website"
  | "email"
  | "social_media"
  | "other"
  | "property_page"
  | "project_page"
  | "seller_page"
  | "advertisement"
  | "whatsapp"
  | "phone"
  | "referral"
  | "manual"

export type EnquiryType = "general" | "price" | "callback" | "site_visit" | "brochure_request"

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

export type LeadActivityType =
  | "note"
  | "call"
  | "email"
  | "whatsapp"
  | "status_change"
  | "site_visit"
  | "follow_up"
  | "created"

export interface LeadActivity {
  id: string
  type: LeadActivityType
  text: string
  at: string
}

export interface FollowUp {
  at: string
  note: string
  done: boolean
}

export interface Lead {
  id: string
  code: string
  name: string
  phone: string
  email: string
  company?: string
  buyerType: "individual" | "investor" | "corporate"
  listingId?: string
  projectId?: string
  /** Titles of the linked listing / project; read-only. */
  listingTitle?: string
  projectName?: string
  source: LeadSource
  type: EnquiryType
  status: LeadStatus
  priority: LeadPriority
  message: string
  budget?: number
  createdAt: string
  followUp?: FollowUp
  activities: LeadActivity[]
}

export type VisitStatus =
  | "requested"
  | "confirmed"
  | "rescheduled"
  | "completed"
  | "cancelled"
  | "no_show"

export interface SiteVisit {
  id: string
  leadId: string
  leadName: string
  leadPhone: string
  leadCompany?: string
  leadEmail?: string
  listingId?: string
  listingTitle?: string
  projectId?: string
  projectName?: string
  date: string
  slot: string
  mode: "in_person" | "video"
  attendees: number
  notes?: string
  status: VisitStatus
  createdAt: string
}

export type BillingCycle = "monthly" | "quarterly" | "yearly"

export interface Plan {
  id: string
  name: string
  tagline: string
  /** Monthly price in rupees, before GST. 0 = free. */
  monthly: number
  prices: Record<BillingCycle, number>
  listings: number
  featuredCredits: number
  validityDays: number
  features: string[]
  popular?: boolean
}

/** The seller's current allowance; free plans have no start or expiry. */
export interface Subscription {
  planId: string
  planName: string
  cycle: BillingCycle
  startedAt?: string
  expiresAt?: string
  autoRenew: boolean
  listingLimit: number
  featuredLimit: number
  featuredUsed: number
  validityDays: number
}

export interface BoostPack {
  type: PromotionType
  name: string
  days: number
  price: number
  reach: string
  perks: string[]
}

export type InvoiceStatus = "paid" | "failed" | "refunded"

export interface Invoice {
  id: string
  number: string
  date: string
  description: string
  amount: number
  cgst: number
  sgst: number
  igst: number
  gst: number
  discount: number
  status: InvoiceStatus
  method: string
  paymentRef: string
}

export type PaymentMethod = "upi" | "card" | "netbanking"

export type Purchase =
  | { kind: "plan"; planId: string; cycle: BillingCycle }
  | { kind: "boost"; listingId: string; type: PromotionType }

export interface Quote {
  description: string
  amount: number
  discount: number
  gst: number
  total: number
  coupon: { code: string; label: string } | null
}

export type DailyPoint = {
  date: string
  label: string
  views: number
  contacts: number
  enquiries: number
}

export type NotificationKind = "lead" | "listing" | "visit" | "billing" | "system"

export interface AppNotification {
  id: string
  kind: NotificationKind
  title: string
  body: string
  at: string
  read: boolean
  href?: string
}

export type VerificationStatus = "not_submitted" | "pending" | "verified" | "rejected"

export interface KycDocument {
  kind: "pan" | "gst" | "rera" | "id_proof" | "address_proof" | "company_reg"
  fileName?: string
  status: VerificationStatus
  note?: string
}

export interface SellerProfile {
  id: string
  name: string
  email: string
  phone: string
  sellerType: SellerType
  designation?: string
  company?: string
  website?: string
  about?: string
  city: string
  address?: string
  gstin?: string
  pan?: string
  reraId?: string
  yearsInBusiness?: number
  operatingCities: string[]
  specialisations: Category[]
  logo?: string
  verification: VerificationStatus
  documents: KycDocument[]
  hasPassword: boolean
  notifyEmail: boolean
  notifySms: boolean
  notifyWhatsapp: boolean
  leadDigest: "instant" | "daily" | "off"
  memberSince: string
}

/** Every counter the panel shows, from GET /seller/overview. */
export interface Overview {
  listings: {
    total: number
    byStatus: Record<ListingStatus, number>
    /** Counted against the plan's listing limit. */
    active: number
    needsAction: number
    expiringSoon: number
    attention: number
  }
  leads: {
    total: number
    byStatus: Record<LeadStatus, number>
    newThisWeek: number
    followUpsDue: number
    followUpsPending: number
  }
  visits: { upcoming: number; past: number; next: { date: string; slot: string } | null }
  projects: number
  notifications: { total: number; unread: number }
  invoices: number
}
