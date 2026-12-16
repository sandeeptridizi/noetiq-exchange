/**
 * Buyer-site API calls and the translation between the backend's vocabulary
 * (`sale`, `bare_shell`, …) and what the pages display. Works in server and
 * client components; logged-in buyer data lives in lib/store.ts.
 */
import { api, ApiError, assetUrl } from "./http"
import type {
  AccountSummary,
  AppNotification,
  BlogList,
  BlogPost,
  BuyerUser,
  Category,
  CmsPage,
  ContactInput,
  CursorPage,
  Enquiry,
  EnquiryStatus,
  Furnishing,
  Meta,
  NotificationKind,
  Possession,
  PosterType,
  Property,
  SavedSearch,
  SearchFilters,
  SearchResult,
  SiteVisit,
  Transaction,
} from "./types"

// ---------------------------------------------------------------------------
// Vocabulary
// ---------------------------------------------------------------------------
type Dict<K extends string, V extends string> = Record<K, V>

function invert<K extends string, V extends string>(map: Dict<K, V>) {
  return Object.fromEntries(Object.entries(map).map(([k, v]) => [v, k])) as Dict<V, K>
}

const TRANSACTION: Dict<string, Transaction> = { sale: "buy", lease: "lease", rent: "rent" }
const FURNISHING: Dict<string, Furnishing> = {
  bare_shell: "Bare shell",
  warm_shell: "Warm shell",
  unfurnished: "Unfurnished",
  semi_furnished: "Semi furnished",
  fully_furnished: "Fully furnished",
  plug_and_play: "Plug & play",
}
const POSSESSION: Dict<string, Possession> = {
  ready_to_move: "Ready to move",
  under_construction: "Under construction",
}
const POSTER: Dict<string, PosterType> = { owner: "Owner", broker: "Broker", developer: "Developer" }
const BUYER_TYPE: Dict<string, BuyerUser["buyerType"]> = {
  individual: "End user",
  investor: "Investor",
  corporate: "Corporate",
}
const PURPOSE: Dict<string, Enquiry["purpose"]> = { self_use: "Self use", investment: "Investment" }
const ENQUIRY_STATUS: Dict<string, Enquiry["status"]> = { sent: "Sent", responded: "Responded", closed: "Closed" }
const VISIT_STATUS: Dict<string, SiteVisit["status"]> = {
  requested: "Requested",
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
}
const VISIT_MODE: Dict<string, SiteVisit["mode"]> = { in_person: "In person", video: "Video tour" }

const TRANSACTION_API = invert(TRANSACTION)
const FURNISHING_API = invert(FURNISHING)
const POSSESSION_API = invert(POSSESSION)
const POSTER_API = invert(POSTER)
export const BUYER_TYPE_API = invert(BUYER_TYPE)
export const PURPOSE_API = invert(PURPOSE)
export const VISIT_MODE_API = invert(VISIT_MODE)

// ---------------------------------------------------------------------------
// Properties
// ---------------------------------------------------------------------------
interface ApiProperty extends Omit<Property, "category" | "transaction" | "furnishing" | "possession" | "poster"> {
  category: string
  transaction: string
  furnishing: string
  possession: string
  poster: Omit<Property["poster"], "type"> & { type: string }
}

function toProperty(p: ApiProperty): Property {
  return {
    ...p,
    category: p.category as Category,
    transaction: TRANSACTION[p.transaction] ?? "buy",
    furnishing: FURNISHING[p.furnishing] ?? "Bare shell",
    possession: POSSESSION[p.possession] ?? "Ready to move",
    images: p.images.map(assetUrl),
    poster: { ...p.poster, type: POSTER[p.poster.type] ?? "Owner" },
  }
}

/** Filters as the API expects them; also the shape stored for a saved search. */
export function toApiFilters(f: SearchFilters): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  if (f.q?.trim()) out.q = f.q.trim()
  if (f.city) out.city = f.city
  if (f.transaction) out.transaction = TRANSACTION_API[f.transaction]
  if (f.categories?.length) out.categories = f.categories
  if (f.minPrice != null) out.minPrice = f.minPrice
  if (f.maxPrice != null) out.maxPrice = f.maxPrice
  if (f.minArea != null) out.minArea = f.minArea
  if (f.maxArea != null) out.maxArea = f.maxArea
  if (f.furnishing?.length) out.furnishing = f.furnishing.map((x) => FURNISHING_API[x])
  if (f.possession) out.possession = POSSESSION_API[f.possession]
  if (f.postedBy?.length) out.postedBy = f.postedBy.map((x) => POSTER_API[x])
  if (f.verifiedOnly) out.verified = true
  if (f.preLeasedOnly) out.preLeased = true
  if (f.sort && f.sort !== "relevance") out.sort = f.sort
  return out
}

interface ApiFilters {
  q?: string
  city?: string
  transaction?: string
  categories?: string[]
  minPrice?: number
  maxPrice?: number
  minArea?: number
  maxArea?: number
  furnishing?: string[]
  possession?: string
  postedBy?: string[]
  verified?: boolean
  preLeased?: boolean
  sort?: SearchFilters["sort"]
}

function fromApiFilters(f: ApiFilters): SearchFilters {
  return {
    q: f.q,
    city: f.city,
    transaction: f.transaction ? TRANSACTION[f.transaction] : undefined,
    categories: f.categories as Category[] | undefined,
    minPrice: f.minPrice,
    maxPrice: f.maxPrice,
    minArea: f.minArea,
    maxArea: f.maxArea,
    furnishing: f.furnishing?.map((x) => FURNISHING[x]).filter(Boolean),
    possession: f.possession ? POSSESSION[f.possession] : undefined,
    postedBy: f.postedBy?.map((x) => POSTER[x]).filter(Boolean),
    verifiedOnly: f.verified || undefined,
    preLeasedOnly: f.preLeased || undefined,
    sort: f.sort,
  }
}

interface SearchOptions {
  /** `nextCursor` from the previous page. */
  cursor?: string | null
  limit?: number
  /** Only listings with a running Featured promotion. */
  featured?: boolean
  revalidate?: number
}

/** GET /public/properties */
export async function searchProperties(filters: SearchFilters, options: SearchOptions = {}): Promise<SearchResult> {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(toApiFilters(filters))) {
    params.set(key, Array.isArray(value) ? value.join(",") : String(value))
  }
  if (options.featured) params.set("featured", "1")
  if (options.cursor) params.set("cursor", options.cursor)
  if (options.limit) params.set("limit", String(options.limit))
  const result = await api<Omit<SearchResult, "items"> & { items: ApiProperty[] }>(
    "GET",
    `/public/properties?${params}`,
    undefined,
    { revalidate: options.revalidate }
  )
  return { ...result, items: result.items.map(toProperty) }
}

/** GET /public/properties?ids= — in the order asked for; unknown ids are left out. */
export async function getPropertiesByIds(ids: string[]): Promise<Property[]> {
  if (!ids.length) return []
  const { items } = await api<{ items: ApiProperty[] }>("GET", `/public/properties?ids=${ids.join(",")}`)
  return items.map(toProperty)
}

/** GET /public/properties/:id — undefined when there is no such listing. */
export async function getProperty(id: string): Promise<Property | undefined> {
  try {
    return toProperty(await api<ApiProperty>("GET", `/public/properties/${encodeURIComponent(id)}`))
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return undefined
    throw error
  }
}

/** GET /public/properties/:id/similar */
export async function getSimilar(id: string, limit = 4): Promise<Property[]> {
  const items = await api<ApiProperty[]>("GET", `/public/properties/${id}/similar?limit=${limit}`)
  return items.map(toProperty)
}

/** POST /public/properties/:id/view */
export function recordView(id: string) {
  return api("POST", `/public/properties/${id}/view`).catch(() => {})
}

export const EMPTY_META: Meta = { categories: [], cities: [], projects: [], pages: [] }

/** GET /public/meta */
export async function getMeta(): Promise<Meta> {
  const meta = await api<Meta>("GET", "/public/meta", undefined, { revalidate: 60 })
  return {
    ...meta,
    // A cached or not-yet-updated API response may not carry the pages.
    pages: meta.pages ?? [],
    projects: meta.projects.map((p) => ({ ...p, image: p.image && assetUrl(p.image) })),
  }
}

// ---------------------------------------------------------------------------
// Blog, content pages and the contact form
// ---------------------------------------------------------------------------
// Posts and pages are always fetched fresh: Next keeps serving a cached copy
// when revalidation gets a 404, so unpublishing would never take effect.

/** GET /public/posts */
export async function getPosts(options: { category?: string; cursor?: string; before?: string; limit?: number } = {}) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(options)) if (value) params.set(key, String(value))
  const list = await api<BlogList>("GET", `/public/posts?${params}`)
  return { ...list, items: list.items.map((p) => ({ ...p, cover: assetUrl(p.cover) })) }
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** undefined when nothing published has this address. */
async function bySlug<T>(path: string, slug: string): Promise<T | undefined> {
  if (!SLUG.test(slug)) return undefined
  try {
    return await api<T>("GET", `${path}/${slug}`)
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return undefined
    throw error
  }
}

/** GET /public/posts/:slug */
export async function getPost(slug: string) {
  const post = await bySlug<BlogPost>("/public/posts", slug)
  return post && { ...post, cover: assetUrl(post.cover) }
}

/** GET /public/pages/:slug */
export function getPage(slug: string) {
  return bySlug<CmsPage>("/public/pages", slug)
}

/** POST /public/posts/:slug/view */
export function recordPostView(slug: string) {
  return api("POST", `/public/posts/${slug}/view`).catch(() => {})
}

/** POST /public/contact */
export function sendContactMessage(input: ContactInput) {
  return api("POST", "/public/contact", input)
}

// ---------------------------------------------------------------------------
// Buyer data (shapes returned by /buyer/* and /auth/buyer/*)
// ---------------------------------------------------------------------------
export interface ApiBuyer extends Omit<BuyerUser, "buyerType" | "interests"> {
  buyerType: string
  interests: string[]
}

export function toBuyer(b: ApiBuyer): BuyerUser {
  return { ...b, buyerType: BUYER_TYPE[b.buyerType] ?? "End user", interests: b.interests as Category[] }
}

export interface ApiEnquiry extends Omit<Enquiry, "purpose" | "status"> {
  purpose: string
  status: string
}

export function toEnquiry(e: ApiEnquiry): Enquiry {
  return { ...e, purpose: PURPOSE[e.purpose] ?? "Self use", status: ENQUIRY_STATUS[e.status] ?? "Sent" }
}

export interface ApiVisit {
  id: string
  propertyId: string
  at: string
  slot: string
  mode: string
  attendees: number
  notes?: string
  status: string
  createdAt: string
}

/** "11:00 AM" → "11:00 AM – 12:00 PM": visits are booked in one-hour windows. */
export function slotWindow(start: string) {
  const match = /^(\d{1,2}):(\d{2}) (AM|PM)$/.exec(start)
  if (!match) return start
  const hour24 = (Number(match[1]) % 12) + (match[3] === "PM" ? 12 : 0)
  const end = (hour24 + 1) % 24
  return `${start} – ${end % 12 || 12}:${match[2]} ${end >= 12 ? "PM" : "AM"}`
}

export function toVisit(v: ApiVisit): SiteVisit {
  return {
    id: v.id,
    propertyId: v.propertyId,
    date: v.at,
    slot: slotWindow(v.slot),
    mode: VISIT_MODE[v.mode] ?? "In person",
    attendees: v.attendees,
    notes: v.notes,
    status: VISIT_STATUS[v.status] ?? "Requested",
    createdAt: v.createdAt,
  }
}

export interface ApiSavedSearch extends Omit<SavedSearch, "filters"> {
  filters: ApiFilters
}

export function toSavedSearch(s: ApiSavedSearch): SavedSearch {
  return { ...s, filters: fromApiFilters(s.filters) }
}

export type ApiNotification = AppNotification

const ENQUIRY_STATUS_API = invert(ENQUIRY_STATUS)

interface PageOptions {
  /** `nextCursor` from the previous page. */
  cursor?: string | null
  limit?: number
}

function pageParams(options: PageOptions, filters: Record<string, string | undefined> = {}) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value)
  if (options.cursor) params.set("cursor", options.cursor)
  if (options.limit) params.set("limit", String(options.limit))
  return params
}

/** GET /buyer/enquiries — newest first, optionally one status. */
export async function getEnquiries(options: PageOptions & { status?: EnquiryStatus } = {}): Promise<CursorPage<Enquiry>> {
  const params = pageParams(options, { status: options.status && ENQUIRY_STATUS_API[options.status] })
  const page = await api<CursorPage<ApiEnquiry>>("GET", `/buyer/enquiries?${params}`)
  return { ...page, items: page.items.map(toEnquiry) }
}

/** GET /buyer/site-visits — upcoming soonest first; past (and all) latest first. */
export async function getVisits(options: PageOptions & { when?: "upcoming" | "past" } = {}): Promise<CursorPage<SiteVisit>> {
  const params = pageParams(options, { when: options.when })
  const page = await api<CursorPage<ApiVisit>>("GET", `/buyer/site-visits?${params}`)
  return { ...page, items: page.items.map(toVisit) }
}

/** GET /buyer/notifications — newest first, optionally only unread or one kind. */
export function getNotifications(
  options: PageOptions & { unread?: boolean; kind?: NotificationKind } = {}
): Promise<CursorPage<AppNotification>> {
  const params = pageParams(options, { unread: options.unread ? "1" : undefined, kind: options.kind })
  return api<CursorPage<ApiNotification>>("GET", `/buyer/notifications?${params}`)
}

/** GET /buyer/summary */
export function getAccountSummary() {
  return api<AccountSummary>("GET", "/buyer/summary")
}

// ---------------------------------------------------------------------------
// Search URLs
// ---------------------------------------------------------------------------
/** Serialise filters to a /search query string and back. */
export function filtersToQuery(f: SearchFilters): string {
  const params = new URLSearchParams()
  if (f.q) params.set("q", f.q)
  if (f.city) params.set("city", f.city)
  if (f.transaction) params.set("tx", f.transaction)
  if (f.categories?.length) params.set("type", f.categories.join(","))
  if (f.minPrice != null) params.set("minPrice", String(f.minPrice))
  if (f.maxPrice != null) params.set("maxPrice", String(f.maxPrice))
  if (f.minArea != null) params.set("minArea", String(f.minArea))
  if (f.maxArea != null) params.set("maxArea", String(f.maxArea))
  if (f.furnishing?.length) params.set("furnishing", f.furnishing.join(","))
  if (f.possession) params.set("possession", f.possession)
  if (f.postedBy?.length) params.set("postedBy", f.postedBy.join(","))
  if (f.verifiedOnly) params.set("verified", "1")
  if (f.preLeasedOnly) params.set("preLeased", "1")
  if (f.sort && f.sort !== "relevance") params.set("sort", f.sort)
  return params.toString()
}

type RawParams = Record<string, string | string[] | undefined>

const SORTS = ["relevance", "newest", "price-asc", "price-desc", "area-desc"] as const

export function queryToFilters(raw: RawParams): SearchFilters {
  const get = (k: string) => {
    const v = raw[k]
    return Array.isArray(v) ? v[0] : v
  }
  // Values come from the address bar, so anything unrecognised is dropped rather than sent on.
  const list = <T extends string>(k: string, allowed: Record<string, unknown>) => {
    const values = get(k)?.split(",").filter((v) => v in allowed) as T[] | undefined
    return values?.length ? values : undefined
  }
  const num = (k: string) => {
    const v = get(k)
    return v != null && v !== "" && Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : undefined
  }
  const tx = get("tx")
  const possession = get("possession")
  const sort = get("sort") as SearchFilters["sort"]
  return {
    q: get("q"),
    city: get("city"),
    transaction: tx === "buy" || tx === "lease" || tx === "rent" ? tx : undefined,
    categories: get("type")?.split(",").filter(Boolean) as Category[] | undefined,
    minPrice: num("minPrice"),
    maxPrice: num("maxPrice"),
    minArea: num("minArea"),
    maxArea: num("maxArea"),
    furnishing: list<Furnishing>("furnishing", FURNISHING_API),
    possession: possession && possession in POSSESSION_API ? (possession as Possession) : undefined,
    postedBy: list<PosterType>("postedBy", POSTER_API),
    verifiedOnly: get("verified") === "1",
    preLeasedOnly: get("preLeased") === "1",
    sort: sort && SORTS.includes(sort) ? sort : "relevance",
  }
}

export function describeFilters(f: SearchFilters): string {
  const parts: string[] = []
  if (f.categories?.length) parts.push(f.categories.join(", "))
  if (f.transaction) parts.push(`for ${f.transaction}`)
  if (f.q) parts.push(`“${f.q}”`)
  if (f.city) parts.push(`in ${f.city}`)
  if (f.preLeasedOnly) parts.push("pre-leased")
  return parts.length ? parts.join(" ") : "All commercial properties"
}
