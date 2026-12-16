/**
 * Seller-panel state, loaded from the API. Each action calls one endpoint and
 * updates the cached copy from its response; failures reject with ApiError.
 */
import { useSyncExternalStore } from "react"

import { api, ApiError, refreshSession, setAccessToken, setSignedOutHandler, type SessionResponse } from "./api"
import type {
  AppNotification,
  Availability,
  BoostPack,
  InventoryStatus,
  InventoryUnit,
  KycDocument,
  Lead,
  LeadPriority,
  LeadStatus,
  Listing,
  Overview,
  PaymentMethod,
  Plan,
  Project,
  Purchase,
  Quote,
  SellerProfile,
  SellerType,
  SiteVisit,
  Subscription,
  VisitStatus,
} from "./types"

export interface Meta {
  categories: { slug: string; name: string }[]
  cities: { name: string; localities: string[] }[]
  amenities: string[]
}

export interface Session {
  id: string
  userAgent: string | null
  createdAt: string
  current: boolean
}

export interface SellerState {
  /** "loading" until we know whether there is a session and have its data. */
  status: "loading" | "ready" | "error"
  user: SellerProfile | null
  meta: Meta
  /** Counters from the server; lists themselves are paged per screen. */
  overview: Overview
  /** The newest few notifications, for the bell menu. */
  recentNotifications: AppNotification[]
  subscription: Subscription
  plans: Plan[]
  boosts: BoostPack[]
  /** "test" in development; "unavailable" until a payment gateway is connected. */
  paymentsMode: "test" | "unavailable"
}

const FREE: Subscription = {
  planId: "free",
  planName: "Free",
  cycle: "monthly",
  autoRenew: false,
  listingLimit: 0,
  featuredLimit: 0,
  featuredUsed: 0,
  validityDays: 30,
}

const LISTING_ZERO = { draft: 0, pending_approval: 0, published: 0, rejected: 0, deactivated: 0, expired: 0 }
const LEAD_ZERO = {
  new: 0,
  contacted: 0,
  qualified: 0,
  site_visit_scheduled: 0,
  site_visit_done: 0,
  negotiation: 0,
  converted: 0,
  lost: 0,
}

const NO_OVERVIEW: Overview = {
  listings: { total: 0, byStatus: LISTING_ZERO, active: 0, needsAction: 0, expiringSoon: 0, attention: 0 },
  leads: { total: 0, byStatus: LEAD_ZERO, newThisWeek: 0, followUpsDue: 0, followUpsPending: 0 },
  visits: { upcoming: 0, past: 0, next: null },
  projects: 0,
  notifications: { total: 0, unread: 0 },
  invoices: 0,
}

const empty: SellerState = {
  status: "loading",
  user: null,
  meta: { categories: [], cities: [], amenities: [] },
  overview: NO_OVERVIEW,
  recentNotifications: [],
  subscription: FREE,
  plans: [],
  boosts: [],
  paymentsMode: "unavailable",
}

let state: SellerState = empty
const listeners = new Set<() => void>()

function set(next: Partial<SellerState> | ((s: SellerState) => Partial<SellerState>)) {
  const patch = typeof next === "function" ? next(state) : next
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

export function useSeller(): SellerState {
  return useSyncExternalStore(subscribe, () => state)
}

export function currentPlan(s: SellerState): Plan {
  const plan = s.plans.find((p) => p.id === s.subscription.planId)
  // The subscription carries the allowance actually bought, which wins over today's catalogue.
  return {
    id: s.subscription.planId,
    name: s.subscription.planName,
    tagline: plan?.tagline ?? "",
    monthly: plan?.monthly ?? 0,
    prices: plan?.prices ?? { monthly: 0, quarterly: 0, yearly: 0 },
    features: plan?.features ?? [],
    popular: plan?.popular,
    listings: s.subscription.listingLimit,
    featuredCredits: s.subscription.featuredLimit,
    validityDays: s.subscription.validityDays,
  }
}

/** Listings that count against the plan quota. */
export function activeListingCount(s: SellerState) {
  return s.overview.listings.active
}

/** Message to show for a failed action. */
export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Please try again."
}

/** Lists on screen that a write can change; see useCursorList. */
export type Topic = "listings" | "projects" | "leads" | "visits" | "notifications" | "invoices"

export type Change =
  | { type: "upsert"; item: { id: string }; created?: boolean }
  | { type: "remove"; id: string }
  // Method syntax, so a mapper over one row type fits every topic's rows.
  | { type: "map"; map(item: { id: string }): { id: string } }
  | { type: "reload" }

const topicListeners = new Map<Topic, Set<(change: Change) => void>>()

/** Calls `listener` with every write on `topic`; returns the unsubscribe. */
export function onChange(topic: Topic, listener: (change: Change) => void) {
  const set = topicListeners.get(topic) ?? new Set()
  topicListeners.set(topic, set)
  set.add(listener)
  return () => {
    set.delete(listener)
  }
}

function emit(topic: Topic, change: Change) {
  topicListeners.get(topic)?.forEach((l) => l(change))
}

const put = <T extends { id: string }>(topic: Topic, item: T, created = false) => {
  emit(topic, { type: "upsert", item, created })
  return item
}

let overviewing: Promise<void> | null = null
let overviewStale = false

/**
 * Reads the counters and the bell menu again. Calls while a read is running
 * are folded into one more read after it, so the result reflects every write.
 */
function refreshOverview(): Promise<void> {
  if (overviewing) {
    overviewStale = true
    return overviewing
  }
  overviewing = Promise.all([
    api<Overview>("GET", "/seller/overview"),
    api<{ items: AppNotification[] }>("GET", "/seller/notifications?limit=6"),
  ])
    .then(([overview, recent]) => set({ overview, recentNotifications: recent.items }))
    .catch(() => {})
    .finally(() => {
      overviewing = null
      if (overviewStale) {
        overviewStale = false
        void refreshOverview()
      }
    })
  return overviewing
}

/** Counters after a write are worth showing, but never worth failing it. */
const refreshCounts = () => void refreshOverview()

async function reloadLead(id: string) {
  put("leads", await api<Lead>("GET", `/seller/leads/${id}`))
}

interface Catalogue {
  paymentsMode: SellerState["paymentsMode"]
  plans: Plan[]
  boosts: BoostPack[]
}

async function loadData() {
  const [overview, recent, subscription, catalogue] = await Promise.all([
    api<Overview>("GET", "/seller/overview"),
    api<{ items: AppNotification[] }>("GET", "/seller/notifications?limit=6"),
    api<Subscription>("GET", "/seller/billing/subscription"),
    api<Catalogue>("GET", "/seller/billing/plans"),
  ])
  set({ overview, recentNotifications: recent.items, subscription, ...catalogue })
}

async function open(session: SessionResponse<SellerProfile>) {
  setAccessToken(session.accessToken)
  await loadData()
  // Set last, so pages never render against half-loaded data.
  set({ user: session.seller, status: "ready" })
}

function clear() {
  setAccessToken(null)
  set({ ...empty, meta: state.meta, status: "ready" })
}

const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("nx-seller")
// Another tab signing out clears this one; signing in as someone else reloads it.
if (channel) channel.onmessage = (e) => (e.data === "logout" ? clear() : window.location.reload())
setSignedOutHandler(clear)

let booting: Promise<void> | null = null

async function boot() {
  set({ status: "loading" })
  try {
    const [meta, session] = await Promise.all([api<Meta>("GET", "/meta"), refreshSession<SellerProfile>()])
    set({ meta })
    if (session) await open(session)
    else set({ status: "ready" })
  } catch {
    booting = null
    set({ status: "error" })
  }
}

type OtpPurpose = "login" | "register" | "reset_password"

async function start(path: string, body: unknown) {
  await open(await api<SessionResponse<SellerProfile>>("POST", path, body))
  channel?.postMessage("login")
}

export const seller = {
  /** Restores the session on page load. Safe to call more than once. */
  boot() {
    booting ??= boot()
    return booting
  },

  /** In development the response carries the code, since no SMS is sent. */
  requestOtp(phone: string, purpose: OtpPurpose) {
    return api<{ devCode?: string }>("POST", "/auth/seller/otp/request", { phone, purpose })
  },

  loginWithOtp(phone: string, code: string) {
    return start("/auth/seller/otp/verify", { phone, code })
  },

  loginWithPassword(email: string, password: string) {
    return start("/auth/seller/login", { email, password })
  },

  register(body: {
    phone: string
    code: string
    email: string
    name: string
    sellerType: SellerType
    company?: string
    city: string
    reraId?: string
  }) {
    return start("/auth/seller/register", body)
  },

  resetPassword(phone: string, code: string, password: string) {
    return start("/auth/seller/password/reset", { phone, code, password })
  },

  async logout() {
    await api("POST", "/auth/seller/logout").catch(() => {})
    clear()
    channel?.postMessage("logout")
  },

  async updateProfile(patch: Partial<SellerProfile>) {
    // An undefined value means "clear this field", which JSON would otherwise drop.
    const body = Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, v === undefined ? null : v]))
    set({ user: await api<SellerProfile>("PATCH", "/seller/me", body) })
  },

  async uploadDocument(kind: KycDocument["kind"], file: File) {
    const form = new FormData()
    form.append("kind", kind)
    form.append("file", file)
    set({ user: await api<SellerProfile>("POST", "/seller/me/documents", form) })
  },

  changePassword(current: string | undefined, next: string) {
    return api("POST", "/seller/me/password", { current, next })
  },

  sessions() {
    return api<Session[]>("GET", "/seller/me/sessions")
  },

  revokeSession(id: string) {
    return api("DELETE", `/seller/me/sessions/${id}`)
  },

  /** Stores an image or PDF and returns where it is served from. */
  upload(file: Blob, name: string, kind: "image" | "document") {
    const form = new FormData()
    form.append("file", file, name)
    return api<{ url: string; name: string; sizeKb: number }>("POST", `/seller/uploads?kind=${kind}`, form)
  },

  /** Reads the counters again, e.g. when the seller moves to another screen. */
  refreshOverview,

  /** Signed in with the panel's data loaded. */
  ready() {
    return state.status === "ready" && state.user !== null
  },

  getListing(id: string) {
    return api<Listing>("GET", `/seller/listings/${id}`)
  },

  async saveListing(listing: Listing, submit: boolean) {
    const body = { ...listing, submit }
    const saved = listing.id
      ? await api<Listing>("PUT", `/seller/listings/${listing.id}`, body)
      : await api<Listing>("POST", "/seller/listings", body)
    refreshCounts()
    return put("listings", saved, !listing.id)
  },

  async deactivateListing(id: string) {
    const saved = put("listings", await api<Listing>("POST", `/seller/listings/${id}/deactivate`))
    refreshCounts()
    return saved
  },

  async renewListing(id: string) {
    const saved = put("listings", await api<Listing>("POST", `/seller/listings/${id}/renew`))
    refreshCounts()
    return saved
  },

  async duplicateListing(id: string) {
    const copy = put("listings", await api<Listing>("POST", `/seller/listings/${id}/duplicate`), true)
    refreshCounts()
    return copy
  },

  async setAvailability(id: string, availability: Availability) {
    const saved = put("listings", await api<Listing>("PATCH", `/seller/listings/${id}/availability`, { availability }))
    refreshCounts()
    return saved
  },

  async deleteListing(id: string) {
    await api("DELETE", `/seller/listings/${id}`)
    emit("listings", { type: "remove", id })
    refreshCounts()
  },

  /** Spends one of the plan's Featured credits. */
  async featureListing(id: string) {
    put("listings", await api<Listing>("POST", `/seller/listings/${id}/feature`))
    set({ subscription: await api<Subscription>("GET", "/seller/billing/subscription") })
  },

  getProject(id: string) {
    return api<Project>("GET", `/seller/projects/${id}`)
  },

  /** Creates the project when `id` is empty, otherwise updates it. */
  async saveProject(project: Omit<Project, "units" | "createdAt" | "amenities" | "unitCounts" | "unitTotal" | "listingCount" | "leadCount">) {
    const { id, image, ...rest } = project
    const body = { ...rest, image: image || undefined }
    const saved = id ? await api<Project>("PUT", `/seller/projects/${id}`, body) : await api<Project>("POST", "/seller/projects", body)
    if (!id) refreshCounts()
    return put("projects", saved, !id)
  },

  async setUnitStatus(projectId: string, unitId: string, status: InventoryStatus) {
    return put("projects", await api<Project>("PATCH", `/seller/projects/${projectId}/units/${unitId}`, { status }))
  },

  async addUnits(projectId: string, units: Omit<InventoryUnit, "id" | "status">[]) {
    return put("projects", await api<Project>("POST", `/seller/projects/${projectId}/units`, { units }))
  },

  getLead(id: string) {
    return api<Lead>("GET", `/seller/leads/${id}`)
  },

  async addLead(lead: {
    name: string
    phone: string
    email: string
    company?: string
    buyerType: Lead["buyerType"]
    listingId?: string
    projectId?: string
    source: Lead["source"]
    type: Lead["type"]
    priority: LeadPriority
    message: string
    budget?: number
  }) {
    const created = put("leads", await api<Lead>("POST", "/seller/leads", lead), true)
    refreshCounts()
    return created
  },

  async updateLead(id: string, patch: { status?: LeadStatus; priority?: LeadPriority }) {
    const saved = put("leads", await api<Lead>("PATCH", `/seller/leads/${id}`, patch))
    if (patch.status) refreshCounts()
    return saved
  },

  async logActivity(id: string, type: "note" | "call" | "email" | "whatsapp", text: string) {
    const saved = put("leads", await api<Lead>("POST", `/seller/leads/${id}/activities`, { type, text }))
    // Reaching out moves a new lead to contacted.
    if (type !== "note") refreshCounts()
    return saved
  },

  async setFollowUp(id: string, at: string, note: string) {
    const saved = put("leads", await api<Lead>("PUT", `/seller/leads/${id}/follow-up`, { at, note }))
    refreshCounts()
    return saved
  },

  async completeFollowUp(id: string) {
    const saved = put("leads", await api<Lead>("POST", `/seller/leads/${id}/follow-up/complete`))
    refreshCounts()
    return saved
  },

  async scheduleVisit(visit: { leadId: string; date: string; slot: string; mode: SiteVisit["mode"]; attendees: number }) {
    const created = put("visits", await api<SiteVisit>("POST", "/seller/site-visits", visit), true)
    refreshCounts()
    await reloadLead(visit.leadId)
    return created
  },

  async updateVisit(id: string, patch: { status: Exclude<VisitStatus, "requested">; date?: string; slot?: string }) {
    const updated = put("visits", await api<SiteVisit>("PATCH", `/seller/site-visits/${id}`, patch))
    refreshCounts()
    if (updated.leadId) await reloadLead(updated.leadId)
    return updated
  },

  quote(purchase: Purchase, coupon?: string) {
    return api<Quote>("POST", "/seller/billing/quote", { purchase, coupon })
  },

  /** Development test checkout: no money moves. */
  async checkout(purchase: Purchase, coupon: string | undefined, method: PaymentMethod) {
    const order = await api<{ orderId: string }>("POST", "/seller/billing/orders", { purchase, coupon })
    const paid = await api<{ invoiceNumber: string; total: number }>("POST", `/seller/billing/orders/${order.orderId}/test-payment`, { method })
    // The purchase has gone through; a failed refresh must not read as a failed payment.
    await Promise.all([
      api<Subscription>("GET", "/seller/billing/subscription").then((subscription) => set({ subscription })),
      refreshOverview(),
    ]).catch(() => {})
    emit("invoices", { type: "reload" })
    emit("listings", { type: "reload" })
    emit("notifications", { type: "reload" })
    return paid
  },

  async setAutoRenew(autoRenew: boolean) {
    set({ subscription: await api<Subscription>("PATCH", "/seller/billing/subscription", { autoRenew }) })
  },

  async markNotificationsRead(ids?: string[]) {
    const read = (n: AppNotification) => (!ids || ids.includes(n.id) ? { ...n, read: true } : n)
    const fresh = state.recentNotifications.filter((n) => !n.read && (!ids || ids.includes(n.id))).length
    set((s) => ({
      recentNotifications: s.recentNotifications.map(read),
      overview: {
        ...s.overview,
        notifications: { ...s.overview.notifications, unread: ids ? Math.max(0, s.overview.notifications.unread - fresh) : 0 },
      },
    }))
    emit("notifications", { type: "map", map: read })
    await api("POST", "/seller/notifications/read", { ids }).catch(() => {})
    refreshCounts()
  },

  async deleteNotification(id: string) {
    await api("DELETE", `/seller/notifications/${id}`)
    emit("notifications", { type: "remove", id })
    set((s) => ({ recentNotifications: s.recentNotifications.filter((n) => n.id !== id) }))
    refreshCounts()
  },
}

export { ApiError }
