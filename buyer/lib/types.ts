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

export type Furnishing = "Bare shell" | "Warm shell" | "Fully furnished"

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
  responseRate: number
}

export interface PreLeased {
  tenant: string
  monthlyRent: number
  roi: number
  leaseYears: number
  lockInYears: number
}

export interface Landmark {
  label: string
  distance: string
  kind: "metro" | "airport" | "highway" | "hub" | "hospital" | "railway"
}

export interface Property {
  id: string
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
  landmarks: Landmark[]
  poster: Poster
  postedOn: string
  verified: boolean
  featured: boolean
  views: number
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
  newMatches: number
}

export type EnquiryStatus = "Sent" | "Viewed" | "Responded" | "Closed"

export interface Enquiry {
  id: string
  propertyId: string
  message: string
  purpose: "Self use" | "Investment"
  createdAt: string
  status: EnquiryStatus
  reply?: { from: string; message: string; at: string }
}

export type VisitStatus = "Requested" | "Confirmed" | "Completed" | "Cancelled"

export interface SiteVisit {
  id: string
  propertyId: string
  date: string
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
}
