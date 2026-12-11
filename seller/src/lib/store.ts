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
  Invoice,
  KycDocument,
  Lead,
  LeadPriority,
  LeadStatus,
  Listing,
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
  listings: Listing[]
  projects: Project[]
  leads: Lead[]
  visits: SiteVisit[]
  subscription: Subscription
  plans: Plan[]
  boosts: BoostPack[]
  /** "test" in development; "unavailable" until a payment gateway is connected. */
  paymentsMode: "test" | "unavailable"
  invoices: Invoice[]
  notifications: AppNotification[]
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

const empty: SellerState = {
  status: "loading",
  user: null,
  meta: { categories: [], cities: [], amenities: [] },
  listings: [],
  projects: [],
  leads: [],
  visits: [],
  subscription: FREE,
  plans: [],
  boosts: [],
  paymentsMode: "unavailable",
  invoices: [],
  notifications: [],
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
  return s.listings.filter((l) => l.status === "published" || l.status === "pending_approval").length
}

/** Message to show for a failed action. */
export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Please try again."
}

const upsert = <T extends { id: string }>(list: T[], item: T) =>
  list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [item, ...list]

const putListing = (listing: Listing) => {
  set((s) => ({ listings: upsert(s.listings, listing) }))
  return listing
}
const putProject = (project: Project) => {
  set((s) => ({ projects: upsert(s.projects, project) }))
  return project
}
const putLead = (lead: Lead) => {
  set((s) => ({ leads: upsert(s.leads, lead) }))
  return lead
}

async function reloadNotifications() {
  set({ notifications: await api<AppNotification[]>("GET", "/seller/notifications") })
}

/** Notifications raised by an action are worth showing, but never worth failing it. */
const refreshNotifications = () => void reloadNotifications().catch(() => {})

async function reloadListings() {
  set({ listings: await api<Listing[]>("GET", "/seller/listings") })
}

async function reloadLead(id: string) {
  putLead(await api<Lead>("GET", `/seller/leads/${id}`))
}

interface Catalogue {
  paymentsMode: SellerState["paymentsMode"]
  plans: Plan[]
  boosts: BoostPack[]
}

async function loadData(user: SellerProfile) {
  const [listings, projects, leads, visits, subscription, catalogue, invoices, notifications] = await Promise.all([
    api<Listing[]>("GET", "/seller/listings"),
    user.sellerType === "owner" ? Promise.resolve<Project[]>([]) : api<Project[]>("GET", "/seller/projects"),
    api<Lead[]>("GET", "/seller/leads"),
    api<SiteVisit[]>("GET", "/seller/site-visits"),
    api<Subscription>("GET", "/seller/billing/subscription"),
    api<Catalogue>("GET", "/seller/billing/plans"),
    api<Invoice[]>("GET", "/seller/billing/invoices"),
    api<AppNotification[]>("GET", "/seller/notifications"),
  ])
  set({ listings, projects, leads, visits, subscription, ...catalogue, invoices, notifications })
}

async function open(session: SessionResponse<SellerProfile>) {
  setAccessToken(session.accessToken)
  await loadData(session.seller)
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

  async saveListing(listing: Listing, submit: boolean) {
    const body = { ...listing, submit }
    const saved = listing.id
      ? await api<Listing>("PUT", `/seller/listings/${listing.id}`, body)
      : await api<Listing>("POST", "/seller/listings", body)
    if (submit) refreshNotifications()
    return putListing(saved)
  },

  async deactivateListing(id: string) {
    putListing(await api<Listing>("POST", `/seller/listings/${id}/deactivate`))
  },

  async renewListing(id: string) {
    return putListing(await api<Listing>("POST", `/seller/listings/${id}/renew`))
  },

  async duplicateListing(id: string) {
    return putListing(await api<Listing>("POST", `/seller/listings/${id}/duplicate`))
  },

  async setAvailability(id: string, availability: Availability) {
    putListing(await api<Listing>("PATCH", `/seller/listings/${id}/availability`, { availability }))
  },

  async deleteListing(id: string) {
    await api("DELETE", `/seller/listings/${id}`)
    set((s) => ({ listings: s.listings.filter((l) => l.id !== id) }))
  },

  /** Spends one of the plan's Featured credits. */
  async featureListing(id: string) {
    putListing(await api<Listing>("POST", `/seller/listings/${id}/feature`))
    set({ subscription: await api<Subscription>("GET", "/seller/billing/subscription") })
  },

  /** Creates the project when `id` is empty, otherwise updates it. */
  async saveProject(project: Omit<Project, "units" | "createdAt" | "amenities">) {
    const { id, image, ...rest } = project
    const body = { ...rest, image: image || undefined }
    return putProject(
      id ? await api<Project>("PUT", `/seller/projects/${id}`, body) : await api<Project>("POST", "/seller/projects", body)
    )
  },

  async setUnitStatus(projectId: string, unitId: string, status: InventoryStatus) {
    putProject(await api<Project>("PATCH", `/seller/projects/${projectId}/units/${unitId}`, { status }))
  },

  async addUnits(projectId: string, units: Omit<InventoryUnit, "id" | "status">[]) {
    return putProject(await api<Project>("POST", `/seller/projects/${projectId}/units`, { units }))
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
    return putLead(await api<Lead>("POST", "/seller/leads", lead))
  },

  async updateLead(id: string, patch: { status?: LeadStatus; priority?: LeadPriority }) {
    putLead(await api<Lead>("PATCH", `/seller/leads/${id}`, patch))
  },

  async logActivity(id: string, type: "note" | "call" | "email" | "whatsapp", text: string) {
    putLead(await api<Lead>("POST", `/seller/leads/${id}/activities`, { type, text }))
  },

  async setFollowUp(id: string, at: string, note: string) {
    putLead(await api<Lead>("PUT", `/seller/leads/${id}/follow-up`, { at, note }))
  },

  async completeFollowUp(id: string) {
    putLead(await api<Lead>("POST", `/seller/leads/${id}/follow-up/complete`))
  },

  async scheduleVisit(visit: { leadId: string; date: string; slot: string; mode: SiteVisit["mode"]; attendees: number }) {
    const created = await api<SiteVisit>("POST", "/seller/site-visits", visit)
    set((s) => ({ visits: upsert(s.visits, created) }))
    await reloadLead(visit.leadId)
  },

  async updateVisit(id: string, patch: { status: Exclude<VisitStatus, "requested">; date?: string; slot?: string }) {
    const updated = await api<SiteVisit>("PATCH", `/seller/site-visits/${id}`, patch)
    set((s) => ({ visits: upsert(s.visits, updated) }))
    if (updated.leadId) await reloadLead(updated.leadId)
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
      api<Invoice[]>("GET", "/seller/billing/invoices").then((invoices) => set({ invoices })),
      reloadListings(),
      reloadNotifications(),
    ]).catch(() => {})
    return paid
  },

  async setAutoRenew(autoRenew: boolean) {
    set({ subscription: await api<Subscription>("PATCH", "/seller/billing/subscription", { autoRenew }) })
  },

  async markNotificationsRead(ids?: string[]) {
    set((s) => ({
      notifications: s.notifications.map((n) => (!ids || ids.includes(n.id) ? { ...n, read: true } : n)),
    }))
    await api("POST", "/seller/notifications/read", { ids }).catch(refreshNotifications)
  },

  async deleteNotification(id: string) {
    await api("DELETE", `/seller/notifications/${id}`)
    set((s) => ({ notifications: s.notifications.filter((n) => n.id !== id) }))
  },
}

export { ApiError }
