/**
 * Demo data for the super admin panel. Every read and write goes through
 * lib/store.ts, so this file is swapped for REST calls once the API is live.
 * Generated from a fixed seed so the demo looks the same on every load.
 */
import { LOCALITY_SEED } from "./locations"
import type {
  AdminNotification,
  AdminRole,
  AdminUser,
  AdSlot,
  Amenity,
  AuditEntry,
  BlogPost,
  Broadcast,
  Buyer,
  Campaign,
  Category,
  City,
  CmsPage,
  ContactMessage,
  Coupon,
  Invoice,
  Lead,
  LeadPriority,
  LeadSource,
  LeadStatus,
  Listing,
  ListingStatus,
  NotificationTemplate,
  Payment,
  PaymentMethod,
  PaymentStatus,
  Plan,
  PlatformSettings,
  Seller,
  SellerDocument,
  SellerType,
  SiteVisit,
  Subscription,
  VisitStatus,
} from "./types"

const img = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1200&q=70`

export const AUTH_IMAGE = img("1486406146926-c627a92ad1ab")

const IMAGES: Record<string, string[]> = {
  office: [img("1497366216548-37526070297c"), img("1497366811353-6870744d04b2"), img("1524758631624-e2822e304c36"), img("1497215728101-856f4ea42174")],
  coworking: [img("1504384308090-c894fdcc538d"), img("1527192491265-7e15c55b1ed2"), img("1556761175-b413da4baf72")],
  retail: [img("1441986300917-64674bd600d8"), img("1555529669-e69e7aa0ba9a"), img("1604719312566-8912e9227c6a")],
  showroom: [img("1567449303078-57ad995bd329"), img("1441986300917-64674bd600d8")],
  warehouse: [img("1586528116311-ad8dd3c8310d"), img("1553413077-190dd305871c"), img("1565793298595-6a879b1d9492")],
  industrial: [img("1581091226825-a6a2a5aee158"), img("1565793298595-6a879b1d9492")],
  land: [img("1500382017468-9049fed747ef"), img("1628624747186-a941c476b7ef")],
  hospitality: [img("1566073771259-6a8506099945"), img("1551882547-ff40c63fe5fa")],
}

const DAY = 86_400_000
export const ago = (days: number, hours = 0) => new Date(Date.now() - days * DAY - hours * 3_600_000).toISOString()
export const ahead = (days: number, hours = 0) => new Date(Date.now() + days * DAY + hours * 3_600_000).toISOString()

/** Deterministic pseudo-random so demo charts look the same on every load. */
export function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 9301 + 49297) % 233280
    return s / 233280
  }
}

const rand = seeded(42)
const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)]
const int = (min: number, max: number) => Math.floor(min + rand() * (max - min + 1))
const pad = (n: number, w = 4) => String(n).padStart(w, "0")
const weighted = <T extends string>(w: Record<T, number>): T => {
  const total = Object.values<number>(w).reduce((a, b) => a + b, 0)
  let r = rand() * total
  for (const [k, v] of Object.entries<number>(w)) {
    r -= v
    if (r <= 0) return k as T
  }
  return Object.keys(w)[0] as T
}

const FIRST = ["Aarav", "Priya", "Rahul", "Sneha", "Vikram", "Ananya", "Arjun", "Kavya", "Rohan", "Meera", "Siddharth", "Divya", "Karthik", "Neha", "Aditya", "Pooja", "Harsha", "Lakshmi", "Nikhil", "Isha", "Varun", "Swathi", "Manoj", "Ritu", "Sanjay", "Tanvi", "Imran", "Fatima", "Gurpreet", "Joseph"]
const LAST = ["Reddy", "Sharma", "Iyer", "Patel", "Rao", "Gupta", "Nair", "Mehta", "Kumar", "Singh", "Menon", "Joshi", "Khan", "Desai", "Chowdary", "Agarwal", "Pillai", "Bose", "Varma", "Shetty"]
const person = () => `${pick(FIRST)} ${pick(LAST)}`
const emailOf = (name: string, domain = "gmail.com") => `${name.toLowerCase().replace(/[^a-z]+/g, ".")}@${domain}`
const phone = () => `${pick(["98", "99", "97", "91", "88", "79", "70"])}${int(10000000, 99999999)}`

/* ---------------- Staff & roles ---------------- */

export const DEMO_ROLES: AdminRole[] = [
  { id: "role-super", name: "Super Admin", description: "Full access to every module, including staff and settings.", permissions: ["dashboard", "users", "listings", "catalog", "leads", "billing", "ads", "content", "reports", "notifications", "settings"], isSystem: true },
  { id: "role-ops", name: "Operations Manager", description: "Runs listings, users and leads day to day.", permissions: ["dashboard", "users", "listings", "catalog", "leads", "reports", "notifications"], isSystem: false },
  { id: "role-mod", name: "Listing Moderator", description: "Reviews and approves property listings and KYC.", permissions: ["dashboard", "listings", "users"], isSystem: false },
  { id: "role-sales", name: "Sales & Accounts", description: "Plans, payments, invoices and advertisement sales.", permissions: ["dashboard", "billing", "ads", "reports"], isSystem: false },
  { id: "role-content", name: "Content Editor", description: "Blog, CMS pages and the contact inbox.", permissions: ["dashboard", "content"], isSystem: false },
  { id: "role-crm", name: "CRM Executive", description: "Qualifies and routes buyer enquiries.", permissions: ["dashboard", "leads"], isSystem: false },
]

export const DEMO_ADMIN_ID = "ADM-001"

export const DEMO_ADMINS: AdminUser[] = [
  { id: DEMO_ADMIN_ID, name: "Rajesh Varma", email: "rajesh@noetiq.exchange", phone: "9848022338", designation: "Founder & CEO", roleId: "role-super", status: "active", lastLoginAt: ago(0, 1), createdAt: ago(400) },
  { id: "ADM-002", name: "Swathi Menon", email: "swathi@noetiq.exchange", phone: "9866012345", designation: "Head of Operations", roleId: "role-ops", status: "active", lastLoginAt: ago(0, 3), createdAt: ago(300) },
  { id: "ADM-003", name: "Imran Khan", email: "imran@noetiq.exchange", phone: "9900112233", designation: "Listing Moderator", roleId: "role-mod", status: "active", lastLoginAt: ago(0, 5), createdAt: ago(210) },
  { id: "ADM-004", name: "Divya Pillai", email: "divya@noetiq.exchange", phone: "9790011223", designation: "Listing Moderator", roleId: "role-mod", status: "active", lastLoginAt: ago(1), createdAt: ago(180) },
  { id: "ADM-005", name: "Varun Agarwal", email: "varun@noetiq.exchange", phone: "9811122334", designation: "Sales Manager", roleId: "role-sales", status: "active", lastLoginAt: ago(0, 7), createdAt: ago(160) },
  { id: "ADM-006", name: "Tanvi Joshi", email: "tanvi@noetiq.exchange", phone: "9822233445", designation: "Content Lead", roleId: "role-content", status: "active", lastLoginAt: ago(2), createdAt: ago(120) },
  { id: "ADM-007", name: "Harsha Chowdary", email: "harsha@noetiq.exchange", phone: "9833344556", designation: "CRM Executive", roleId: "role-crm", status: "active", lastLoginAt: ago(0, 2), createdAt: ago(90) },
  { id: "ADM-008", name: "Neha Desai", email: "neha@noetiq.exchange", phone: "9844455667", designation: "CRM Executive", roleId: "role-crm", status: "active", lastLoginAt: ago(0, 4), createdAt: ago(60) },
  { id: "ADM-009", name: "Sanjay Bose", email: "sanjay@noetiq.exchange", phone: "9855566778", designation: "Intern, Operations", roleId: "role-ops", status: "suspended", lastLoginAt: ago(21), createdAt: ago(45) },
]

const CRM_TEAM = ["ADM-007", "ADM-008", "ADM-002"]

/* ---------------- Catalog ---------------- */

export const DEMO_CATEGORIES: Category[] = [
  { id: "office", name: "Office Space", slug: "office-space", description: "Bare-shell, furnished and managed offices.", attributes: ["Seats", "Cabins", "Meeting rooms", "Floor", "Car parks", "Pantry"], active: true, showOnHome: true, sortOrder: 1 },
  { id: "coworking", name: "Co-working", slug: "co-working", parentId: "office", description: "Desks, private cabins and managed suites.", attributes: ["Desks", "Lock-in months", "Day passes"], active: true, showOnHome: true, sortOrder: 2 },
  { id: "retail", name: "Retail Shop", slug: "retail-shop", description: "High-street and mall retail units.", attributes: ["Frontage (ft)", "Floor", "Footfall", "Washroom"], active: true, showOnHome: true, sortOrder: 3 },
  { id: "showroom", name: "Showroom", slug: "showroom", parentId: "retail", description: "Large-format display spaces on main roads.", attributes: ["Frontage (ft)", "Ceiling height", "Floors"], active: true, showOnHome: false, sortOrder: 4 },
  { id: "warehouse", name: "Warehouse", slug: "warehouse", description: "Grade A/B warehousing and logistics parks.", attributes: ["Clear height (ft)", "Docks", "Floor load (t/sqm)", "Truck access"], active: true, showOnHome: true, sortOrder: 5 },
  { id: "industrial", name: "Industrial Shed", slug: "industrial-shed", description: "Manufacturing sheds and industrial plots.", attributes: ["Power (kVA)", "Crane", "Clear height (ft)", "Zone"], active: true, showOnHome: true, sortOrder: 6 },
  { id: "land", name: "Commercial Land", slug: "commercial-land", description: "Plots for commercial and mixed-use development.", attributes: ["Plot area", "Road width (ft)", "Zoning", "FSI"], active: true, showOnHome: true, sortOrder: 7 },
  { id: "hospitality", name: "Hotel & Hospitality", slug: "hotel-hospitality", description: "Hotels, resorts and serviced apartments.", attributes: ["Keys", "Star rating", "Banquet capacity"], active: true, showOnHome: false, sortOrder: 8 },
  { id: "preleased", name: "Pre-leased Asset", slug: "pre-leased", parentId: "office", description: "Tenanted assets sold with a running lease.", attributes: ["Tenant", "Rental yield (%)", "Lease expiry", "Lock-in"], active: true, showOnHome: true, sortOrder: 9 },
  { id: "datacenter", name: "Data Centre", slug: "data-centre", description: "Powered shells and colocation space.", attributes: ["IT load (MW)", "Tier", "Redundancy"], active: false, showOnHome: false, sortOrder: 10 },
]

export const DEMO_AMENITIES: Amenity[] = [
  "Power backup", "Lift", "24x7 security", "CCTV", "Fire safety", "Visitor parking", "Cafeteria", "Conference room", "Central AC", "High-speed internet", "Reception", "Pantry", "Loading dock", "Truck parking", "Grade A building", "Gym", "ATM", "EV charging", "IGBC / LEED certified", "Food court",
].map((name, i) => ({ id: `am-${i + 1}`, name, active: i !== 16 }))

export const DEMO_CITIES: City[] = LOCALITY_SEED.map((c, ci) => ({
  id: `city-${ci + 1}`,
  name: c.name,
  state: c.state,
  active: c.name !== "Kolkata",
  popular: ci < 6,
  localities: c.localities.map((l, li) => ({ id: `loc-${ci + 1}-${li + 1}`, name: l, pincode: String(c.pin + li * 3), active: true, popular: li < 3 })),
}))

/* ---------------- Plans ---------------- */

export const DEMO_PLANS: Plan[] = [
  { id: "free", name: "Starter", type: "subscription", cycle: "monthly", price: 0, listingLimit: 2, featuredCredits: 0, validityDays: 30, features: ["2 active listings", "Basic lead inbox", "Email support"], audience: ["owner", "broker"], active: true, highlight: false },
  { id: "basic", name: "Basic", type: "subscription", cycle: "quarterly", price: 4999, listingLimit: 10, featuredCredits: 1, validityDays: 90, features: ["10 active listings", "1 featured credit", "Lead CRM", "Listing analytics"], audience: ["owner", "broker", "developer"], active: true, highlight: false },
  { id: "pro", name: "Professional", type: "subscription", cycle: "half_yearly", price: 14999, listingLimit: 40, featuredCredits: 5, validityDays: 180, features: ["40 active listings", "5 featured credits", "Verified badge", "Priority approval", "WhatsApp lead alerts"], audience: ["broker", "developer"], active: true, highlight: true },
  { id: "enterprise", name: "Enterprise", type: "subscription", cycle: "yearly", price: 49999, listingLimit: 200, featuredCredits: 25, validityDays: 365, features: ["200 active listings", "Projects & inventory", "25 featured credits", "Dedicated manager", "Homepage developer spotlight"], audience: ["developer"], active: true, highlight: false },
  { id: "pack-5", name: "5 Listing Pack", type: "listing_package", cycle: "one_time", price: 2499, listingLimit: 5, featuredCredits: 0, validityDays: 60, features: ["5 extra listings for 60 days"], audience: ["owner", "broker", "developer"], active: true, highlight: false },
  { id: "pack-20", name: "20 Listing Pack", type: "listing_package", cycle: "one_time", price: 7999, listingLimit: 20, featuredCredits: 2, validityDays: 90, features: ["20 extra listings", "2 featured credits"], audience: ["broker", "developer"], active: true, highlight: false },
  { id: "boost-featured", name: "Featured Boost", type: "promotion", cycle: "one_time", price: 1499, listingLimit: 0, featuredCredits: 1, validityDays: 15, features: ["Featured tag for 15 days", "Top of category results"], audience: ["owner", "broker", "developer"], active: true, highlight: false },
  { id: "boost-premium", name: "Premium Spotlight", type: "promotion", cycle: "one_time", price: 3999, listingLimit: 0, featuredCredits: 1, validityDays: 30, features: ["Homepage spotlight for 30 days", "Search top slot"], audience: ["broker", "developer"], active: true, highlight: false },
]

/* ---------------- Sellers ---------------- */

const COMPANIES: Record<SellerType, string[]> = {
  developer: ["Meridian Infra", "Aparna Commercial", "Skyline Estates", "Prestige Realty Partners", "Vertex Developers", "Greenfield Spaces", "Horizon Business Parks", "Lodha Commercial Ventures"],
  broker: ["PropEdge Advisors", "Square Yards Commercial", "CBD Realty", "Keystone Brokers", "UrbanNest Consultants", "Landmark Leasing", "OfficeHub Realty"],
  owner: [],
}

const DOCS_FOR: Record<SellerType, SellerDocument["kind"][]> = {
  developer: ["PAN card", "GST certificate", "RERA certificate", "Incorporation certificate"],
  broker: ["PAN card", "GST certificate", "Broker licence"],
  owner: ["PAN card", "Aadhaar"],
}

function makeSeller(i: number): Seller {
  const type = weighted<SellerType>({ developer: 3, broker: 4, owner: 4 })
  const name = person()
  const company = type === "owner" ? undefined : COMPANIES[type][i % COMPANIES[type].length]
  const verification = i % 7 === 3 ? "pending" : i % 13 === 5 ? "rejected" : "verified"
  const status = verification === "pending" ? "pending_verification" : i % 17 === 8 ? "suspended" : i === 19 ? "blocked" : "active"
  const joined = int(4, 380)
  const domain = company ? `${company.toLowerCase().replace(/[^a-z]+/g, "")}.in` : "gmail.com"
  return {
    id: `SLR-${pad(2000 + i * 7)}`,
    name,
    company,
    type,
    email: emailOf(name, domain),
    phone: phone(),
    city: pick(LOCALITY_SEED).name,
    status,
    verification,
    reraNumber: type === "developer" ? `P0240${int(1000000, 9999999)}` : undefined,
    gstNumber: type === "owner" ? undefined : `36AAB${pick(["C", "F", "P"])}${int(1000, 9999)}${pick(["K", "M", "R"])}1Z${int(1, 9)}`,
    featured: type === "developer" && i % 3 === 0,
    joinedAt: ago(joined),
    lastLoginAt: ago(int(0, 20), int(0, 20)),
    planId: type === "developer" ? pick(["pro", "enterprise", "enterprise"]) : type === "broker" ? pick(["basic", "pro", "pro"]) : pick(["free", "free", "basic"]),
    documents: DOCS_FOR[type].map((kind, di) => ({
      id: `DOC-${i}-${di}`,
      kind,
      fileName: `${kind.toLowerCase().replace(/[^a-z]+/g, "_")}.pdf`,
      status: verification === "verified" ? "verified" : verification === "rejected" && di === 0 ? "rejected" : di === 0 && verification === "pending" ? "verified" : "pending",
      uploadedAt: ago(Math.max(0, joined - 1)),
      note: verification === "rejected" && di === 0 ? "Name on PAN does not match account name" : undefined,
    })),
    leadsReceived: 0,
  }
}

export const DEMO_SELLERS: Seller[] = Array.from({ length: 28 }, (_, i) => makeSeller(i))

/* ---------------- Buyers ---------------- */

export const DEMO_BUYERS: Buyer[] = Array.from({ length: 42 }, (_, i) => {
  const name = person()
  const type = weighted({ individual: 5, investor: 3, corporate: 2 } as const)
  return {
    id: `BYR-${pad(5000 + i * 11)}`,
    name,
    type,
    company: type === "corporate" ? pick(["Infosys", "Zeta Fintech", "Swiggy", "Darwinbox", "Cred", "Myntra", "Freshworks", "Zoho"]) : undefined,
    email: emailOf(name),
    phone: phone(),
    city: pick(LOCALITY_SEED).name,
    status: i % 19 === 7 ? "blocked" : i % 11 === 4 ? "suspended" : i % 9 === 2 ? "pending_verification" : "active",
    joinedAt: ago(int(1, 300)),
    lastLoginAt: ago(int(0, 30), int(0, 20)),
    enquiries: int(0, 14),
    shortlisted: int(0, 22),
    savedSearches: int(0, 5),
    siteVisits: int(0, 4),
  }
})

/* ---------------- Listings ---------------- */

const TITLES: Record<string, string[]> = {
  office: ["Grade A office floor", "Furnished office with 120 seats", "Bare-shell office in IT park", "Corner office suite with city view"],
  coworking: ["Managed office for 60 seats", "Co-working floor with 200 desks"],
  retail: ["High-street retail shop", "Ground-floor shop in busy market", "Mall retail unit with frontage"],
  showroom: ["Double-height car showroom", "Main-road showroom on 2 floors"],
  warehouse: ["Grade A warehouse with 6 docks", "Logistics warehouse near highway", "Cold-storage ready warehouse"],
  industrial: ["Industrial shed with 500 kVA power", "Manufacturing unit in SEZ"],
  land: ["Commercial plot on main road", "Corner land parcel for mixed use"],
  hospitality: ["Boutique hotel with 40 keys", "Serviced apartment block"],
  preleased: ["Pre-leased office to MNC tenant", "Pre-leased bank branch"],
}

const STATUS_WEIGHTS: Record<ListingStatus, number> = { pending_approval: 7, published: 14, rejected: 3, deactivated: 2, expired: 2, draft: 1 }

function makeListing(i: number): Listing {
  const cat = pick(["office", "office", "office", "coworking", "retail", "retail", "showroom", "warehouse", "warehouse", "industrial", "land", "hospitality", "preleased"])
  const seller = DEMO_SELLERS[i % DEMO_SELLERS.length]
  const city = LOCALITY_SEED.find((c) => c.name === seller.city) ?? LOCALITY_SEED[0]
  const transaction = cat === "land" || cat === "preleased" ? "sale" : pick(["sale", "lease", "lease", "rent"] as const)
  const area = cat === "land" ? int(20000, 180000) : cat === "warehouse" || cat === "industrial" ? int(15000, 120000) : cat === "retail" ? int(400, 3500) : int(1500, 45000)
  const rate = transaction === "sale" ? int(5500, 16000) : int(45, 140)
  const status = i < 9 ? "pending_approval" : weighted(STATUS_WEIGHTS)
  const created = int(1, 120)
  const submitted = Math.max(0, created - int(0, 2))
  const base = IMAGES[cat === "preleased" ? "office" : cat]
  const imageCount = i % 6 === 2 ? 1 : int(3, 6)
  const log: Listing["log"] = [
    { at: ago(created), action: "Created", by: seller.name },
    { at: ago(submitted, 1), action: "Submitted for review", by: seller.name },
  ]
  if (status === "published" || status === "expired" || status === "deactivated")
    log.push({ at: ago(Math.max(0, submitted - 1)), action: "Approved & published", by: pick(["Imran Khan", "Divya Pillai"]) })
  if (status === "rejected")
    log.push({ at: ago(Math.max(0, submitted - 1)), action: "Rejected", by: "Divya Pillai", note: "Photos are low quality, watermarked or not of the actual property" })
  if (status === "deactivated") log.push({ at: ago(2), action: "Deactivated", by: seller.name, note: "Marked leased offline" })
  if (status === "expired") log.push({ at: ago(3), action: "Expired", by: "System" })
  return {
    id: `PR-${pad(10400 + i * 3, 5)}`,
    title: `${pick(TITLES[cat])} in ${pick(city.localities)}`,
    sellerId: seller.id,
    categoryId: cat,
    transaction,
    city: city.name,
    locality: pick(city.localities),
    price: transaction === "sale" ? area * rate : area * rate,
    areaSqft: area,
    furnishing: pick(["Bare shell", "Warm shell", "Semi furnished", "Fully furnished", "Plug & play"]),
    possession: rand() > 0.2 ? "ready_to_move" : "under_construction",
    description:
      "Well-located commercial asset with excellent road connectivity, ample parking and 100% power backup. Suitable for corporates, retail brands and logistics operators. Documents are clear and available for due diligence.",
    images: Array.from({ length: imageCount }, (_, k) => base[(i + k) % base.length]),
    hasVideo: rand() > 0.6,
    hasBrochure: rand() > 0.5,
    status,
    availability: status === "deactivated" ? "leased" : "available",
    promotion: status === "published" && i % 5 === 0 ? pick(["featured", "premium", "spotlight"] as const) : undefined,
    reraNumber: seller.type === "developer" && i % 4 !== 1 ? seller.reraNumber : undefined,
    createdAt: ago(created),
    submittedAt: ago(submitted, int(0, 20)),
    updatedAt: ago(Math.max(0, submitted - 1)),
    expiresAt: status === "published" ? ahead(int(3, 85)) : status === "expired" ? ago(3) : undefined,
    views: status === "published" || status === "expired" || status === "deactivated" ? int(120, 5400) : 0,
    enquiries: 0,
    rejectionReason: status === "rejected" ? "Photos are low quality, watermarked or not of the actual property" : undefined,
    reportedCount: i % 11 === 6 ? int(1, 4) : 0,
    log,
  }
}

export const DEMO_LISTINGS: Listing[] = Array.from({ length: 48 }, (_, i) => makeListing(i))

/* ---------------- Leads & visits ---------------- */

const LEAD_STATUS_W: Record<LeadStatus, number> = { new: 6, contacted: 5, qualified: 4, site_visit_scheduled: 3, site_visit_done: 2, negotiation: 2, converted: 2, lost: 3 }
const SOURCE_W: Record<LeadSource, number> = { property_page: 9, project_page: 3, website: 3, seller_page: 1, advertisement: 3, whatsapp: 3, phone: 2, email: 1, social_media: 2, referral: 1, manual: 1 }
const MESSAGES = [
  "Looking for 10,000 sq.ft for our new development centre. Please share best price and availability.",
  "Is the rent negotiable? We need possession within 2 months.",
  "Please share brochure and floor plans.",
  "Interested in a site visit this weekend.",
  "What is the lock-in period and escalation?",
  "Need a warehouse near the ORR with at least 4 docks.",
  "Please call back after 5 PM.",
]

const live = DEMO_LISTINGS.filter((l) => l.status === "published" || l.status === "expired" || l.status === "deactivated")

export const DEMO_LEADS: Lead[] = Array.from({ length: 72 }, (_, i) => {
  const listing = live[i % live.length]
  const name = person()
  const status = weighted(LEAD_STATUS_W)
  const createdDays = int(0, 88)
  const source = weighted(SOURCE_W)
  const assigned = i % 4 === 0 ? undefined : pick(CRM_TEAM)
  listing.enquiries += 1
  const activities: Lead["activities"] = [{ id: `ACT-${i}-0`, type: "note", text: "Enquiry captured from website", by: "System", at: ago(createdDays) }]
  if (assigned) activities.unshift({ id: `ACT-${i}-1`, type: "assignment", text: `Assigned to ${DEMO_ADMINS.find((a) => a.id === assigned)?.name}`, by: "Auto-assign", at: ago(createdDays, -1) })
  if (status !== "new") activities.unshift({ id: `ACT-${i}-2`, type: "call", text: "Spoke to buyer, requirement confirmed", by: "Harsha Chowdary", at: ago(Math.max(0, createdDays - 1)) })
  return {
    id: `LD-${pad(26000 + i * 13, 5)}`,
    name,
    phone: phone(),
    email: emailOf(name),
    buyerId: i % 3 === 0 ? DEMO_BUYERS[i % DEMO_BUYERS.length].id : undefined,
    listingId: listing.id,
    sellerId: listing.sellerId,
    source,
    enquiryType: pick(["general", "price", "callback", "site_visit", "brochure_request"] as const),
    message: pick(MESSAGES),
    status,
    priority: weighted<LeadPriority>({ low: 2, medium: 4, high: 3, hot: 1 }),
    assignedTo: assigned,
    createdAt: ago(createdDays, int(0, 12)),
    nextFollowUpAt: status === "converted" || status === "lost" ? undefined : i % 3 === 0 ? ago(0, -int(2, 30)) : i % 5 === 0 ? ago(int(1, 3)) : undefined,
    utm:
      source === "advertisement" || source === "social_media"
        ? { source: source === "advertisement" ? "google" : pick(["facebook", "instagram", "linkedin"]), medium: "cpc", campaign: pick(["hyd-office-q4", "warehouse-south", "preleased-investors"]) }
        : undefined,
    activities,
  }
})

DEMO_SELLERS.forEach((s) => (s.leadsReceived = DEMO_LEADS.filter((l) => l.sellerId === s.id).length))

export const DEMO_VISITS: SiteVisit[] = DEMO_LEADS.filter((l) => ["site_visit_scheduled", "site_visit_done", "negotiation", "converted"].includes(l.status))
  .slice(0, 22)
  .map((l, i) => {
    const status: VisitStatus = l.status === "site_visit_scheduled" ? pick(["requested", "confirmed", "rescheduled"] as const) : i % 6 === 0 ? "no_show" : "completed"
    return {
      id: `SV-${pad(700 + i)}`,
      leadId: l.id,
      listingId: l.listingId,
      sellerId: l.sellerId,
      buyerName: l.name,
      buyerPhone: l.phone,
      scheduledAt: status === "completed" || status === "no_show" ? ago(int(1, 30)) : ahead(int(0, 10), int(1, 8)),
      status,
      feedback: status === "completed" ? pick(["Liked the location, checking budget", "Wants 10% lower rent", "Shortlisted, second visit planned"]) : undefined,
    }
  })

/* ---------------- Subscriptions, payments, invoices ---------------- */

export const DEMO_SUBSCRIPTIONS: Subscription[] = DEMO_SELLERS.map((s, i) => {
  const plan = DEMO_PLANS.find((p) => p.id === s.planId)!
  const started = int(5, plan.validityDays + 20)
  const expires = plan.validityDays - started
  return {
    id: `SUB-${pad(300 + i)}`,
    sellerId: s.id,
    planId: plan.id,
    status: s.status === "suspended" ? "cancelled" : expires < 0 ? "expired" : "active",
    startedAt: ago(started),
    expiresAt: ahead(expires),
    autoRenew: i % 3 !== 0,
    amount: plan.price,
  }
})

const METHODS: Record<PaymentMethod, number> = { upi: 6, card: 3, netbanking: 2, wallet: 1, manual: 1 }

export const DEMO_PAYMENTS: Payment[] = []
export const DEMO_INVOICES: Invoice[] = []

for (let i = 0; i < 64; i++) {
  const seller = DEMO_SELLERS[i % DEMO_SELLERS.length]
  const plan = pick(DEMO_PLANS.filter((p) => p.price > 0))
  const status: PaymentStatus = weighted({ captured: 14, failed: 2, refunded: 1, partially_refunded: 1, created: 1 })
  const discount = i % 6 === 0 ? Math.round(plan.price * 0.1) : 0
  const net = plan.price - discount
  const tax = Math.round(net * 0.18)
  const at = ago(int(0, 175), int(0, 20))
  const id = `pay_${(0x1a2b3c + i * 7919).toString(36).toUpperCase()}${pad(i, 2)}`
  const fy = new Date(at).getMonth() >= 3 ? new Date(at).getFullYear() : new Date(at).getFullYear() - 1
  const paid = status === "captured" || status === "refunded" || status === "partially_refunded"
  const inv = paid ? `INV-${pad(i + 1)}` : undefined
  DEMO_PAYMENTS.push({
    id,
    orderId: `order_${(0x9f00 + i * 131).toString(36).toUpperCase()}`,
    razorpayPaymentId: status === "created" ? undefined : id,
    sellerId: seller.id,
    itemType: plan.type === "subscription" ? "subscription" : plan.type === "listing_package" ? "listing_package" : "listing_promotion",
    description: `${plan.name} · ${plan.type === "subscription" ? "subscription" : plan.type === "listing_package" ? "listing package" : "promotion"}`,
    amount: net + tax,
    tax,
    method: status === "created" ? "upi" : weighted(METHODS),
    status,
    couponCode: discount ? "FESTIVE10" : undefined,
    discount,
    refundedAmount: status === "refunded" ? net + tax : status === "partially_refunded" ? Math.round((net + tax) / 2) : 0,
    failureReason: status === "failed" ? pick(["Bank declined the transaction", "UPI request expired", "Insufficient funds"]) : undefined,
    createdAt: at,
    invoiceId: inv,
  })
  if (inv) {
    DEMO_INVOICES.push({
      id: inv,
      number: `NQX/${fy}-${String(fy + 1).slice(2)}/${pad(i + 1)}`,
      type: "invoice",
      paymentId: id,
      sellerId: seller.id,
      subtotal: net,
      tax,
      total: net + tax,
      status: "paid",
      issuedAt: at,
    })
    if (status === "refunded")
      DEMO_INVOICES.push({ id: `CN-${pad(i + 1)}`, number: `NQX/CN/${fy}-${String(fy + 1).slice(2)}/${pad(i + 1)}`, type: "credit_note", paymentId: id, sellerId: seller.id, subtotal: net, tax, total: net + tax, status: "issued", issuedAt: ago(int(0, 5)) })
  }
}
DEMO_PAYMENTS.sort((a, b) => b.createdAt.localeCompare(a.createdAt))

export const DEMO_COUPONS: Coupon[] = [
  { id: "cp-1", code: "FESTIVE10", description: "10% off any subscription during the festive season", discountType: "percentage", value: 10, maxDiscount: 5000, usageLimit: 500, used: 132, validFrom: ago(40), validTo: ahead(20), planIds: ["basic", "pro", "enterprise"], active: true },
  { id: "cp-2", code: "BROKER2K", description: "Flat ₹2,000 off Professional for brokers", discountType: "flat", value: 2000, usageLimit: 200, used: 47, validFrom: ago(10), validTo: ahead(50), planIds: ["pro"], active: true },
  { id: "cp-3", code: "LAUNCH50", description: "Launch offer, half price first quarter", discountType: "percentage", value: 50, maxDiscount: 2500, usageLimit: 1000, used: 1000, validFrom: ago(200), validTo: ago(100), planIds: ["basic"], active: false },
  { id: "cp-4", code: "BOOST20", description: "20% off promotion boosts", discountType: "percentage", value: 20, usageLimit: 300, used: 18, validFrom: ago(3), validTo: ahead(27), planIds: ["boost-featured", "boost-premium"], active: true },
]

/* ---------------- Advertising ---------------- */

export const DEMO_SLOTS: AdSlot[] = [
  { id: "slot-1", placement: "home_hero", name: "Homepage hero carousel", size: "1600 × 600", pricePerDay: 6000, maxActive: 4, active: true },
  { id: "slot-2", placement: "home_banner", name: "Homepage mid banner", size: "1200 × 200", pricePerDay: 2500, maxActive: 3, active: true },
  { id: "slot-3", placement: "search_top", name: "Search results top banner", size: "970 × 120", pricePerDay: 3000, maxActive: 2, active: true },
  { id: "slot-4", placement: "search_sidebar", name: "Search sidebar", size: "300 × 600", pricePerDay: 1500, maxActive: 3, active: true },
  { id: "slot-5", placement: "search_inline", name: "In-feed sponsored card", size: "Native card", pricePerDay: 1800, maxActive: 6, active: true },
  { id: "slot-6", placement: "property_detail", name: "Property page sidebar", size: "300 × 250", pricePerDay: 1200, maxActive: 4, active: true },
  { id: "slot-7", placement: "project_detail", name: "Project page banner", size: "728 × 90", pricePerDay: 1000, maxActive: 2, active: false },
  { id: "slot-8", placement: "blog", name: "Blog in-article", size: "728 × 90", pricePerDay: 600, maxActive: 3, active: true },
]

const developers = DEMO_SELLERS.filter((s) => s.type === "developer")

export const DEMO_CAMPAIGNS: Campaign[] = [
  { name: "Skyline Towers launch", placement: "home_hero", status: "active", days: [-12, 18], cities: ["Hyderabad"], cats: ["office"], budget: 180000 },
  { name: "Warehouse South push", placement: "search_top", status: "active", days: [-6, 24], cities: ["Chennai", "Bengaluru"], cats: ["warehouse"], budget: 90000 },
  { name: "Pre-leased investor series", placement: "search_inline", status: "active", days: [-20, 10], cities: ["Mumbai", "Pune"], cats: ["preleased"], budget: 54000 },
  { name: "Diwali retail spotlight", placement: "home_banner", status: "completed", days: [-60, -30], cities: [], cats: ["retail"], budget: 75000 },
  { name: "Horizon Business Park", placement: "property_detail", status: "paused", days: [-15, 15], cities: ["Gurugram"], cats: ["office"], budget: 36000 },
  { name: "New year co-working", placement: "search_sidebar", status: "scheduled", days: [5, 35], cities: ["Bengaluru"], cats: ["coworking"], budget: 45000 },
  { name: "Industrial corridor guide", placement: "blog", status: "draft", days: [10, 40], cities: [], cats: ["industrial"], budget: 18000 },
].map((c, i) => {
  const running = c.status === "active" || c.status === "completed" || c.status === "paused"
  const impressions = running ? int(40000, 380000) : 0
  const clicks = Math.round(impressions * (0.006 + rand() * 0.018))
  const dev = developers[i % developers.length]
  return {
    id: `CMP-${pad(100 + i, 3)}`,
    name: c.name,
    advertiser: dev?.company ?? "Direct advertiser",
    sellerId: dev?.id,
    placement: c.placement as Campaign["placement"],
    cities: c.cities,
    categoryIds: c.cats,
    status: c.status as Campaign["status"],
    startAt: ahead(c.days[0]),
    endAt: ahead(c.days[1]),
    budget: c.budget,
    impressions,
    clicks,
    leads: Math.round(clicks * (0.04 + rand() * 0.05)),
    image: IMAGES.office[i % IMAGES.office.length],
    targetUrl: `https://noetiq.exchange/projects/${c.name.toLowerCase().replace(/[^a-z]+/g, "-")}`,
    utmCampaign: c.name.toLowerCase().replace(/[^a-z]+/g, "_"),
  }
})

/* ---------------- Content ---------------- */

export const BLOG_CATEGORIES = ["Market insights", "Investment", "Leasing guides", "Legal & compliance", "Company news"]

export const DEMO_POSTS: BlogPost[] = [
  ["Hyderabad office absorption hits record high in 2026", "Market insights"],
  ["Pre-leased assets: a beginner's guide to rental yield", "Investment"],
  ["Warehouse leasing checklist for e-commerce brands", "Leasing guides"],
  ["RERA for commercial projects: what buyers must verify", "Legal & compliance"],
  ["How to negotiate lock-in and escalation clauses", "Leasing guides"],
  ["Top 10 micro-markets for retail in Bengaluru", "Market insights"],
  ["NOETIQ Exchange crosses 12,000 verified listings", "Company news"],
  ["Stamp duty on commercial property: state-wise rates", "Legal & compliance"],
].map(([title, category], i) => ({
  id: `post-${i + 1}`,
  title,
  slug: title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-$/, ""),
  category,
  excerpt: "A practical, data-backed look at what's moving India's commercial real estate market and what it means for you.",
  body: "Commercial real estate in India continued its strong run this year...\n\nIn this article we break down the numbers, the micro-markets to watch and the questions to ask before you sign.",
  author: pick(["Tanvi Joshi", "Rajesh Varma", "Swathi Menon"]),
  cover: IMAGES.office[i % IMAGES.office.length],
  status: i === 5 ? "draft" : i === 7 ? "archived" : "published",
  tags: ["commercial", category.toLowerCase().split(" ")[0]],
  seoTitle: title,
  seoDescription: "Insights for commercial property buyers, investors and occupiers in India.",
  publishedAt: i === 5 ? undefined : ago(i * 9 + 2),
  updatedAt: ago(i * 5 + 1),
  views: i === 5 ? 0 : int(400, 9800),
}))

export const DEMO_PAGES: CmsPage[] = [
  ["About us", "about"],
  ["Contact us", "contact"],
  ["Advertise with us", "advertise"],
  ["Pricing & plans", "pricing"],
  ["Terms of use", "terms"],
  ["Privacy policy", "privacy"],
  ["Refund & cancellation policy", "refund-policy"],
  ["Listing guidelines", "listing-guidelines"],
  ["FAQs", "faqs"],
].map(([title, slug], i) => ({
  id: `page-${i + 1}`,
  title,
  slug,
  body: `# ${title}\n\nThis page is managed from the Super Admin panel. Edit the content and publish to update the public website.`,
  status: i === 8 ? "draft" : "published",
  updatedAt: ago(i * 7 + 3),
  updatedBy: pick(["Tanvi Joshi", "Rajesh Varma"]),
}))

export const DEMO_MESSAGES: ContactMessage[] = Array.from({ length: 14 }, (_, i) => {
  const name = person()
  const type = pick(["general", "advertise", "advertise", "support", "partnership", "feedback"] as const)
  const subjects = {
    general: "Question about listing verification",
    advertise: "Banner ads for our new project launch",
    support: "Unable to upload brochure PDF",
    partnership: "Channel partnership for Pune market",
    feedback: "Search filters suggestion",
  }
  return {
    id: `MSG-${pad(400 + i)}`,
    name,
    email: emailOf(name),
    phone: phone(),
    type,
    subject: subjects[type],
    message: "Hi team, I'd like to know more about this. Please get in touch at the earliest. Thanks!",
    status: i < 4 ? "new" : i < 7 ? "in_progress" : i === 12 ? "spam" : "resolved",
    createdAt: ago(Math.floor(i * 1.6), int(0, 20)),
  }
})

/* ---------------- Notifications ---------------- */

export const DEMO_TEMPLATES: NotificationTemplate[] = [
  { id: "tpl-1", key: "otp.login", name: "Login OTP", channel: "sms", subject: "", body: "{{otp}} is your NOETIQ Exchange login code. Valid for 10 minutes. Do not share it.", active: true },
  { id: "tpl-2", key: "listing.approved", name: "Listing approved", channel: "email", subject: "Your listing {{listing_title}} is live", body: "Hi {{name}},\n\nGood news! Your listing {{listing_id}} has been approved and is now visible to buyers.", active: true },
  { id: "tpl-3", key: "listing.rejected", name: "Listing rejected", channel: "email", subject: "Action needed on {{listing_title}}", body: "Hi {{name}},\n\nYour listing could not be approved: {{reason}}. Edit and resubmit from your seller panel.", active: true },
  { id: "tpl-4", key: "lead.new", name: "New lead alert", channel: "whatsapp", subject: "", body: "New enquiry {{lead_id}} from {{buyer_name}} for {{listing_title}}. Reply fast to win the deal!", active: true },
  { id: "tpl-5", key: "visit.confirmed", name: "Site visit confirmed", channel: "sms", subject: "", body: "Your site visit for {{listing_title}} is confirmed on {{date}}. Contact: {{seller_phone}}", active: true },
  { id: "tpl-6", key: "subscription.expiring", name: "Plan expiring", channel: "email", subject: "Your {{plan}} plan expires in {{days}} days", body: "Renew now to keep your listings live and leads flowing.", active: true },
  { id: "tpl-7", key: "payment.success", name: "Payment receipt", channel: "email", subject: "Payment received · {{invoice_no}}", body: "We've received {{amount}}. Your invoice is attached.", active: true },
  { id: "tpl-8", key: "followup.reminder", name: "Follow-up reminder", channel: "in_app", subject: "Follow-up due", body: "Follow up with {{buyer_name}} on lead {{lead_id}}.", active: false },
]

export const DEMO_BROADCASTS: Broadcast[] = [
  { id: "bc-1", title: "Festive offer: 10% off all plans", body: "Use code FESTIVE10 at checkout. Valid till month end.", audience: "sellers", channels: ["email", "in_app"], status: "sent", sendAt: ago(12), recipients: 1840, createdBy: "Varun Agarwal" },
  { id: "bc-2", title: "New: compare up to 4 properties", body: "Shortlist and compare commercial properties side by side.", audience: "buyers", channels: ["email", "in_app"], status: "sent", sendAt: ago(25), recipients: 9620, createdBy: "Swathi Menon" },
  { id: "bc-3", title: "Scheduled maintenance on Sunday", body: "The platform will be unavailable from 2–4 AM IST.", audience: "all", channels: ["in_app", "email"], status: "scheduled", sendAt: ahead(3), recipients: 11460, createdBy: "Rajesh Varma" },
]

export const DEMO_NOTIFICATIONS: AdminNotification[] = [
  { id: "n1", title: "9 listings waiting for approval", body: "Oldest submitted over 2 days ago.", at: ago(0, 1), read: false, href: "/listings" },
  { id: "n2", title: "New developer KYC submitted", body: "Vertex Developers uploaded a RERA certificate.", at: ago(0, 3), read: false, href: "/verifications" },
  { id: "n3", title: "Payment failed", body: "UPI request expired for an Enterprise renewal.", at: ago(0, 6), read: false, href: "/payments" },
  { id: "n4", title: "Listing reported 3 times", body: "Buyers flagged a retail listing as already leased.", at: ago(1), read: true, href: "/listings" },
  { id: "n5", title: "Advertise enquiry received", body: "A developer wants homepage hero slots for January.", at: ago(2), read: true, href: "/content" },
]

export const DEMO_AUDIT: AuditEntry[] = [
  { actor: "Imran Khan", action: "Approved listing", target: DEMO_LISTINGS[12].id, module: "listings", h: 1 },
  { actor: "Divya Pillai", action: "Rejected listing", target: DEMO_LISTINGS[20].id, module: "listings", h: 3 },
  { actor: "Swathi Menon", action: "Suspended seller", target: DEMO_SELLERS[8].id, module: "users", h: 5 },
  { actor: "Varun Agarwal", action: "Created coupon", target: "BOOST20", module: "billing", h: 26 },
  { actor: "Harsha Chowdary", action: "Reassigned lead", target: DEMO_LEADS[4].id, module: "leads", h: 28 },
  { actor: "Tanvi Joshi", action: "Published blog post", target: DEMO_POSTS[0].slug, module: "content", h: 50 },
  { actor: "Rajesh Varma", action: "Updated role permissions", target: "Operations Manager", module: "settings", h: 72 },
  { actor: "Varun Agarwal", action: "Launched campaign", target: "CMP-101", module: "ads", h: 140 },
].map((a, i) => ({ id: `AU-${i}`, at: ago(0, a.h), actor: a.actor, action: a.action, target: a.target, module: a.module as AuditEntry["module"] }))

export const DEMO_SETTINGS: PlatformSettings = {
  siteName: "NOETIQ Exchange",
  supportEmail: "support@noetiq.exchange",
  supportPhone: "8019570144",
  listingValidityDays: 90,
  autoApproveVerified: false,
  requireRera: true,
  maxImages: 20,
  leadAutoAssign: true,
  followUpReminderHours: 24,
  gstRate: 18,
  gstin: "36AAWFT8899G1Z5",
  integrations: {
    razorpayKeyId: "rzp_test_9Hc2kQx7Lm1Pz",
    razorpayMode: "test",
    ga4Id: "G-NQX4C7B2T9",
    gtmId: "GTM-5KQ7XRT",
    metaPixelId: "880214667305512",
    searchConsoleVerified: true,
    smsProvider: "MSG91",
    smsSenderId: "NOETIQ",
    whatsappEnabled: false,
    emailFrom: "NOETIQ Exchange <no-reply@noetiq.exchange>",
  },
}

/* ---------------- Time series for dashboard & reports ---------------- */

const series = seeded(7)
/** Last `n` months, oldest first, with a seeded upward trend. */
export function monthlySeries(n = 12) {
  const now = new Date()
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (n - 1 - i), 1)
    const growth = 1 + i * 0.08
    return {
      label: d.toLocaleDateString("en-IN", { month: "short" }),
      revenue: Math.round((180000 + series() * 120000) * growth),
      leads: Math.round((380 + series() * 220) * growth),
      listings: Math.round((140 + series() * 90) * growth),
      sellers: Math.round((40 + series() * 30) * growth),
      buyers: Math.round((260 + series() * 180) * growth),
      converted: Math.round((22 + series() * 18) * growth),
    }
  })
}

/** Last `n` days, oldest first. */
export function dailySeries(n = 30) {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.now() - (n - 1 - i) * DAY)
    const weekend = d.getDay() === 0 || d.getDay() === 6
    return {
      label: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
      visits: Math.round((9000 + series() * 4000) * (weekend ? 0.7 : 1) * (1 + i * 0.01)),
      leads: Math.round((18 + series() * 14) * (weekend ? 0.6 : 1)),
      signups: Math.round((14 + series() * 12) * (weekend ? 0.7 : 1)),
    }
  })
}

/** Headline platform totals beyond the sample rows held in the demo store. */
export const PLATFORM_TOTALS = {
  sellers: 1842,
  buyers: 9618,
  listings: 12436,
  monthlyVisits: 320000,
}
