export type Category =
  | "office"
  | "retail"
  | "warehouse"
  | "industrial"
  | "land"
  | "coworking"
  | "showroom"
  | "hospitality"

export type Transaction = "buy" | "lease" | "rent"

export type Furnishing =
  | "Bare shell"
  | "Warm shell"
  | "Unfurnished"
  | "Semi furnished"
  | "Fully furnished"
  | "Plug & play"

export type Possession = "Ready to move" | "Under construction"

export type PosterType = "Owner" | "Broker" | "Developer"

export interface Poster {
  id: string
  name: string
  type: PosterType
  company?: string
  verified: boolean
  memberSince: string
  activeListings: number
  /** Share of enquiries the seller has acted on; null until they have received any. */
  responseRate: number | null
}

export interface PreLeased {
  tenant: string
  monthlyRent: number
  roi: number
  leaseYears: number
  lockInYears: number
}

export interface Property {
  id: string
  /** Human-readable listing code, e.g. NX-7K2MQ9A. */
  code: string
  title: string
  category: Category
  transaction: Transaction
  /** Total price for "buy"; monthly rent for "lease" and "rent". */
  price: number
  areaSqft: number
  carpetSqft: number
  city: string
  locality: string
  address: string
  landmark?: string
  projectName?: string
  images: string[]
  furnishing: Furnishing
  possession: Possession
  possessionDate?: string
  floor: string
  totalFloors: number
  parking: number
  ageYears: number
  maintenancePerSqft?: number
  securityDepositMonths?: number
  lockInMonths?: number
  preLeased?: PreLeased
  amenities: string[]
  highlights: string[]
  description: string
  poster: Poster
  postedOn: string
  verified: boolean
  featured: boolean
  views: number
  /** False once the listing is sold, leased, deactivated or expired. */
  available: boolean
}

export interface SearchResult {
  items: Property[]
  /** Counted for the first page only; null on later pages. */
  total: number | null
  /** Pass back as `cursor` for the next page; null when there is none. */
  nextCursor: string | null
}

export interface CityMeta {
  name: string
  listings: number
  localities: string[]
}

export interface ProjectSummary {
  id: string
  name: string
  developer: string
  city: string
  locality: string
  priceFrom?: number
  stage: string
  possessionDate?: string
  units?: string
  image?: string
}

/** Reference data and live listing counts from GET /api/public/meta. */
export interface Meta {
  categories: { slug: Category; name: string; listings: number }[]
  cities: CityMeta[]
  projects: ProjectSummary[]
  /** Published content pages, for the footer. */
  pages: { slug: string; title: string }[]
}

export interface BlogPostSummary {
  slug: string
  title: string
  excerpt: string
  cover: string
  category: string
  author: string
  publishedAt: string
}

export interface BlogPost extends BlogPostSummary {
  body: string
  tags: string[]
  seoTitle: string
  seoDescription: string
}

export interface BlogList {
  items: BlogPostSummary[]
  total: number
  /** Older posts: pass back as `cursor`. Null on the last page. */
  nextCursor: string | null
  /** Newer posts: pass back as `before`. Null on the first page. */
  prevCursor: string | null
  categories: { slug: string; name: string }[]
}

export interface CmsPage {
  slug: string
  title: string
  body: string
  seoTitle: string
  seoDescription: string
  updatedAt: string
}

export interface ContactInput {
  type: "general" | "advertise" | "support" | "partnership" | "feedback"
  name: string
  email: string
  phone: string
  subject: string
  message: string
  /** Honeypot: stays empty unless a bot filled in the form. */
  website: string
}

export interface SearchFilters {
  q?: string
  city?: string
  transaction?: Transaction
  categories?: Category[]
  minPrice?: number
  maxPrice?: number
  minArea?: number
  maxArea?: number
  furnishing?: Furnishing[]
  possession?: Possession
  postedBy?: PosterType[]
  verifiedOnly?: boolean
  preLeasedOnly?: boolean
  sort?: SortKey
}

export type SortKey = "relevance" | "newest" | "price-asc" | "price-desc" | "area-desc"

export interface SavedSearch {
  id: string
  name: string
  filters: SearchFilters
  alerts: boolean
  frequency: "instant" | "daily" | "weekly"
  createdAt: string
  /** Live listings matching right now. */
  matches: number
  /** Matches published since the buyer last opened this search. */
  newMatches: number
}

export type EnquiryStatus = "Sent" | "Responded" | "Closed"

export interface Enquiry {
  id: string
  /** Reference shared with the seller, e.g. LD-4HX9K2M. */
  code: string
  propertyId: string
  message: string
  purpose: "Self use" | "Investment"
  createdAt: string
  status: EnquiryStatus
}

export type VisitStatus = "Requested" | "Confirmed" | "Completed" | "Cancelled"

export interface SiteVisit {
  id: string
  propertyId: string
  /** Start of the visit, ISO timestamp. */
  date: string
  /** One-hour window in India time, e.g. "11:00 AM – 12:00 PM". */
  slot: string
  mode: "In person" | "Video tour"
  attendees: number
  notes?: string
  status: VisitStatus
  createdAt: string
}

export type NotificationKind = "match" | "price" | "enquiry" | "visit" | "system"

export interface AppNotification {
  id: string
  kind: NotificationKind
  title: string
  body: string
  at: string
  read: boolean
  href?: string
}

/** One page of a cursor-paginated list; `nextCursor` is null on the last page. */
export interface CursorPage<T> {
  items: T[]
  nextCursor: string | null
}

/** Counters for the dashboard, counted on the server over every record. */
export interface AccountSummary {
  enquiries: { total: number; sent: number; responded: number; closed: number }
  /** Upcoming: still open and on or after today. */
  visits: { total: number; upcoming: number; past: number }
  notifications: { unread: number }
}

export interface BuyerUser {
  id: string
  name: string
  email: string
  phone: string
  city: string
  buyerType: "End user" | "Investor" | "Corporate"
  company?: string
  interests: Category[]
  budgetMin?: number
  budgetMax?: number
  notifyEmail: boolean
  notifySms: boolean
  notifyWhatsapp: boolean
  joinedAt: string
  /** False for accounts that have only ever logged in by OTP. */
  hasPassword: boolean
}
