/**
 * Super-admin state, loaded from the NOETIQ API (backend/src/modules/admin).
 * Pages read it with useAdmin() and change it only through `admin.*`, which
 * calls the API and then puts the server's copy of each changed row into the
 * state. Actions never throw: a failure shows an error toast and resolves to
 * a falsy value, so a form can stay open when its save did not go through.
 */
import { useSyncExternalStore } from "react"

import { toast } from "@/components/ui/toast"
import {
  api,
  ApiError,
  errorMessage,
  refreshSession,
  setAccessToken,
  setSignedOutHandler,
} from "./http"
import type {
  AccountStatus,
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
  CampaignStatus,
  Category,
  City,
  CmsPage,
  ContactMessage,
  ContactMessageStatus,
  ContentStatus,
  Coupon,
  Invoice,
  Lead,
  LeadActivity,
  LeadPriority,
  LeadStatus,
  Listing,
  ListingStatus,
  Locality,
  NotificationTemplate,
  Payment,
  Permission,
  Plan,
  PlatformSettings,
  PlatformStats,
  PromotionType,
  Seller,
  SiteVisit,
  Subscription,
  VerificationStatus,
  VisitStatus,
} from "./types"

/** The signed-in staff member, with what their role allows. */
export type Me = AdminUser & { permissions: Permission[] }

interface Collections {
  admins: AdminUser[]
  roles: AdminRole[]
  sellers: Seller[]
  buyers: Buyer[]
  listings: Listing[]
  categories: Category[]
  amenities: Amenity[]
  cities: City[]
  leads: Lead[]
  visits: SiteVisit[]
  plans: Plan[]
  subscriptions: Subscription[]
  coupons: Coupon[]
  payments: Payment[]
  invoices: Invoice[]
  slots: AdSlot[]
  campaigns: Campaign[]
  posts: BlogPost[]
  pages: CmsPage[]
  messages: ContactMessage[]
  blogCategories: string[]
  templates: NotificationTemplate[]
  broadcasts: Broadcast[]
  notifications: AdminNotification[]
  audit: AuditEntry[]
}

export interface AdminState extends Collections {
  /** booting: checking for a saved session. */
  status: "booting" | "signed_out" | "ready"
  /** True until the first load after sign-in has finished. */
  loading: boolean
  me: Me | null
  settings: PlatformSettings
  stats: PlatformStats | null
}

type Key = keyof Collections

/**
 * Where each collection comes from. Without `perm`, any staff member can read
 * it (most screens show seller, listing and staff names). With it, the
 * collection is only loaded for roles holding one of those modules.
 */
const SOURCES: Record<Key, { path: string; perm?: Permission[] }> = {
  admins: { path: "/admin/staff" },
  roles: { path: "/admin/roles" },
  sellers: { path: "/admin/sellers" },
  buyers: { path: "/admin/buyers" },
  listings: { path: "/admin/listings" },
  categories: { path: "/admin/categories" },
  amenities: { path: "/admin/amenities" },
  cities: { path: "/admin/cities" },
  plans: { path: "/admin/plans" },
  notifications: { path: "/admin/notifications" },
  leads: { path: "/admin/leads", perm: ["leads"] },
  visits: { path: "/admin/site-visits", perm: ["leads"] },
  subscriptions: { path: "/admin/subscriptions", perm: ["billing"] },
  coupons: { path: "/admin/coupons", perm: ["billing"] },
  payments: { path: "/admin/payments", perm: ["billing"] },
  invoices: { path: "/admin/invoices", perm: ["billing"] },
  slots: { path: "/admin/ad-slots", perm: ["ads"] },
  campaigns: { path: "/admin/campaigns", perm: ["ads"] },
  posts: { path: "/admin/posts", perm: ["content"] },
  pages: { path: "/admin/pages", perm: ["content"] },
  messages: { path: "/admin/messages", perm: ["content"] },
  blogCategories: { path: "/admin/blog-categories", perm: ["content"] },
  templates: { path: "/admin/templates", perm: ["notifications"] },
  broadcasts: { path: "/admin/broadcasts", perm: ["notifications"] },
  audit: { path: "/admin/audit", perm: ["settings"] },
}

const ALL_KEYS = Object.keys(SOURCES) as Key[]
const STATS_PERMS: Permission[] = ["dashboard", "reports", "notifications"]

/** Shown until the server's settings arrive. */
const DEFAULT_SETTINGS: PlatformSettings = {
  siteName: "NOETIQ Exchange",
  supportEmail: "",
  supportPhone: "",
  listingValidityDays: 90,
  autoApproveVerified: false,
  requireRera: true,
  maxImages: 20,
  leadAutoAssign: false,
  followUpReminderHours: 24,
  gstRate: 18,
  gstin: "",
  integrations: {
    razorpayKeyId: "",
    razorpayMode: "test",
    ga4Id: "",
    gtmId: "",
    metaPixelId: "",
    searchConsoleVerified: false,
    smsProvider: "",
    smsSenderId: "",
    whatsappEnabled: false,
    emailFrom: "",
  },
}

function empty(): AdminState {
  return {
    status: "booting",
    loading: false,
    me: null,
    settings: DEFAULT_SETTINGS,
    stats: null,
    ...(Object.fromEntries(
      ALL_KEYS.map((k) => [k, []])
    ) as unknown as Collections),
  }
}

let state: AdminState = empty()
const listeners = new Set<() => void>()

function set(
  next: Partial<AdminState> | ((s: AdminState) => Partial<AdminState>)
) {
  const patch = typeof next === "function" ? next(state) : next
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useAdmin(): AdminState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => state
  )
}

/** Temporary id for a row the server has not stored yet (the server assigns a UUID). */
export const uid = (prefix: string) =>
  `${prefix}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const isStored = (id: string) => UUID.test(id)

const DAY = 86_400_000
export const ago = (days: number, hours = 0) =>
  new Date(Date.now() - days * DAY - hours * 3_600_000).toISOString()
export const ahead = (days: number, hours = 0) =>
  new Date(Date.now() + days * DAY + hours * 3_600_000).toISOString()

/* ---------------- Selectors ---------------- */

export function currentAdmin(s: AdminState) {
  return s.me
}

export function permissionsOf(s: AdminState): Permission[] {
  return s.me?.permissions ?? []
}

const can = (perms?: Permission[]) =>
  !perms || perms.some((p) => permissionsOf(state).includes(p))

export const byId = <T extends { id: string }>(rows: T[], id?: string) =>
  rows.find((r) => r.id === id)

export function sellerName(s: AdminState, id?: string) {
  const x = byId(s.sellers, id)
  return x ? x.company || x.name : "—"
}

export function adminName(s: AdminState, id?: string) {
  return byId(s.admins, id)?.name ?? "Unassigned"
}

/* ---------------- Loading ---------------- */

const stopToastFor = new Set<string>()

/** Reloads the given collections (default: everything this role can read). */
async function load(keys: Key[] = ALL_KEYS, withStats = keys === ALL_KEYS) {
  const wanted = keys.filter((k) => can(SOURCES[k].perm))
  const failures: unknown[] = []
  await Promise.all([
    ...wanted.map(async (key) => {
      try {
        const rows = await api<unknown[]>("GET", SOURCES[key].path)
        set({ [key]: rows } as Partial<AdminState>)
      } catch (error) {
        failures.push(error)
      }
    }),
    (async () => {
      if (keys !== ALL_KEYS) return
      try {
        set({ settings: await api<PlatformSettings>("GET", "/admin/settings") })
      } catch (error) {
        failures.push(error)
      }
    })(),
    (async () => {
      if (!withStats || !can(STATS_PERMS)) return
      try {
        set({
          stats: await api<PlatformStats>("GET", "/admin/stats?months=24"),
        })
      } catch (error) {
        failures.push(error)
      }
    })(),
  ])
  const first = failures.find(
    (e) => !(e instanceof ApiError && e.status === 401)
  )
  if (first && !stopToastFor.has(errorMessage(first))) {
    const message = errorMessage(first)
    stopToastFor.add(message)
    setTimeout(() => stopToastFor.delete(message), 5000)
    toast.add({
      title: "Some data couldn't be loaded",
      description: message,
      type: "error",
    })
  }
}

async function signIn(me: Me) {
  set({ me, status: "ready", loading: true })
  await load()
  set({ loading: false })
}

function signOut() {
  setAccessToken(null)
  state = { ...empty(), status: "signed_out" }
  listeners.forEach((l) => l())
}

setSignedOutHandler(() => {
  if (state.status === "ready")
    toast.add({
      title: "Your session ended",
      description: "Sign in again to continue.",
      type: "info",
    })
  signOut()
})

async function boot() {
  try {
    const session = await refreshSession<Me>()
    if (session) return void (await signIn(session.admin))
  } catch {
    // Server unreachable: show the sign-in page, which reports it on submit.
  }
  set({ status: "signed_out" })
}

if (typeof window !== "undefined") void boot()

/* ---------------- Write helpers ---------------- */

async function attempt<T>(work: () => Promise<T>): Promise<T | null> {
  try {
    const result = await work()
    auditSoon()
    return result
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 401)) {
      toast.add({
        title: "That didn't go through",
        description: errorMessage(error),
        type: "error",
      })
    }
    return null
  }
}

let auditTimer: ReturnType<typeof setTimeout> | undefined
/** The server writes the audit log; refresh our copy shortly after a burst of changes. */
function auditSoon() {
  if (!can(SOURCES.audit.perm)) return
  clearTimeout(auditTimer)
  auditTimer = setTimeout(() => void load(["audit"]), 800)
}

type Row = { id: string }

/** Puts the server's row in place of the one with `id` (or `replaces`, a temporary id), or adds it first. */
function put<K extends Key>(key: K, row: Row, replaces?: string) {
  set((s) => {
    const rows = s[key] as unknown as Row[]
    const match = (r: Row) =>
      r.id === row.id || (replaces !== undefined && r.id === replaces)
    return {
      [key]: rows.some(match)
        ? rows.map((r) => (match(r) ? row : r))
        : [row, ...rows],
    } as Partial<AdminState>
  })
}

function putAll<K extends Key>(key: K, rows: Row[]) {
  rows.forEach((r) => put(key, r))
}

function drop<K extends Key>(key: K, id: string) {
  set(
    (s) =>
      ({
        [key]: (s[key] as unknown as Row[]).filter((r) => r.id !== id),
      }) as Partial<AdminState>
  )
}

/** POST for a new row, PUT for a stored one; the saved row replaces the draft. */
async function save<K extends Key, T extends Row>(
  key: K,
  path: string,
  row: T
) {
  const saved = await attempt(() =>
    isStored(row.id)
      ? api<T>("PUT", `${path}/${row.id}`, row)
      : api<T>("POST", path, row)
  )
  if (saved) put(key, saved, row.id)
  return saved
}

/* ---------------- Actions ---------------- */

export const admin = {
  /* Auth — /api/auth/admin */
  /** Step one: checks the password and sends the one-time code. Throws ApiError for the form to show. */
  startLogin(email: string, password: string) {
    return api<{ phoneHint: string | null; devCode?: string }>(
      "POST",
      "/auth/admin/login",
      { email, password }
    )
  },
  /** Step two. Throws ApiError for the form to show. */
  async verifyLogin(email: string, code: string) {
    const session = await api<{ accessToken: string; admin: Me }>(
      "POST",
      "/auth/admin/otp/verify",
      { email, code }
    )
    setAccessToken(session.accessToken)
    void signIn(session.admin)
    return session.admin
  },
  async logout() {
    await api("POST", "/auth/admin/logout").catch(() => {})
    signOut()
  },
  /** Reloads everything from the server. */
  async reload() {
    set({ loading: true })
    await load()
    set({ loading: false })
  },

  /* Sellers */
  async setSellerStatus(id: string, status: AccountStatus, reason?: string) {
    const row = await attempt(() =>
      api<Seller>("PATCH", `/admin/sellers/${id}`, { status, reason })
    )
    if (!row) return false
    put("sellers", row)
    // Restricting a seller takes their live listings down.
    if (status === "suspended" || status === "blocked") void load(["listings"])
    return true
  },
  async reviewDocument(
    sellerId: string,
    docId: string,
    status: VerificationStatus,
    note?: string
  ) {
    const row = await attempt(() =>
      api<Seller>("PATCH", `/admin/sellers/${sellerId}/documents/${docId}`, {
        status,
        note,
      })
    )
    if (row) put("sellers", row)
    return Boolean(row)
  },
  async setSellerVerification(
    id: string,
    verification: VerificationStatus,
    reason?: string
  ) {
    const row = await attempt(() =>
      api<Seller>("POST", `/admin/sellers/${id}/verification`, {
        status: verification,
        reason,
      })
    )
    if (row) put("sellers", row)
    return Boolean(row)
  },
  async toggleFeaturedSeller(id: string) {
    const current = byId(state.sellers, id)
    const row = await attempt(() =>
      api<Seller>("PATCH", `/admin/sellers/${id}`, {
        featured: !current?.featured,
      })
    )
    if (row) put("sellers", row)
    return Boolean(row)
  },

  /* Buyers */
  async setBuyerStatus(id: string, status: AccountStatus) {
    const row = await attempt(() =>
      api<Buyer>("PATCH", `/admin/buyers/${id}`, { status })
    )
    if (row) put("buyers", row)
    return Boolean(row)
  },

  /* Staff & roles */
  /** Resolves to the one-time password for a new account, `true` for an edit, or null on failure. */
  async saveAdmin(a: AdminUser): Promise<string | true | null> {
    if (isStored(a.id)) {
      const row = await attempt(() =>
        api<AdminUser>("PUT", `/admin/staff/${a.id}`, a)
      )
      if (row) put("admins", row)
      return row ? true : null
    }
    const created = await attempt(() =>
      api<{ admin: AdminUser; temporaryPassword: string }>(
        "POST",
        "/admin/staff",
        a
      )
    )
    if (!created) return null
    put("admins", created.admin, a.id)
    return created.temporaryPassword
  },
  async setAdminStatus(id: string, status: AccountStatus) {
    const row = await attempt(() =>
      api<AdminUser>("PATCH", `/admin/staff/${id}`, { status })
    )
    if (row) put("admins", row)
    return Boolean(row)
  },
  saveRole(r: AdminRole) {
    return save("roles", "/admin/roles", r)
  },
  async deleteRole(id: string) {
    const ok = await attempt(() => api("DELETE", `/admin/roles/${id}`))
    if (ok !== null) drop("roles", id)
    return ok !== null
  },

  /* Listings */
  async approveListings(ids: string[]) {
    const rows = await attempt(() =>
      api<Listing[]>("POST", "/admin/listings/approve", { ids })
    )
    if (rows) putAll("listings", rows)
    return Boolean(rows)
  },
  async rejectListing(id: string, reason: string) {
    const row = await attempt(() =>
      api<Listing>("POST", `/admin/listings/${id}/reject`, { reason })
    )
    if (row) put("listings", row)
    return Boolean(row)
  },
  async setListingStatus(id: string, status: ListingStatus, note?: string) {
    const row = await attempt(() =>
      api<Listing>("PATCH", `/admin/listings/${id}`, { status, note })
    )
    if (row) put("listings", row)
    return Boolean(row)
  },
  async setPromotion(id: string, promotion?: PromotionType) {
    const row = await attempt(() =>
      api<Listing>("POST", `/admin/listings/${id}/promotion`, {
        type: promotion ?? null,
      })
    )
    if (row) put("listings", row)
    return Boolean(row)
  },
  async extendListing(id: string, days: number) {
    const row = await attempt(() =>
      api<Listing>("POST", `/admin/listings/${id}/extend`, { days })
    )
    if (row) put("listings", row)
    return Boolean(row)
  },

  /* Catalog */
  saveCategory(c: Category) {
    return save("categories", "/admin/categories", c)
  },
  async deleteCategory(id: string) {
    const ok = await attempt(() => api("DELETE", `/admin/categories/${id}`))
    if (ok === null) return false
    // Child categories move to the top level on the server.
    void load(["categories"])
    return true
  },
  saveAmenity(a: Amenity) {
    return save("amenities", "/admin/amenities", a)
  },
  async deleteAmenity(id: string) {
    const ok = await attempt(() => api("DELETE", `/admin/amenities/${id}`))
    if (ok !== null) drop("amenities", id)
    return ok !== null
  },
  saveCity(c: City) {
    return save("cities", "/admin/cities", c)
  },
  async saveLocality(cityId: string, loc: Locality) {
    const base = `/admin/cities/${cityId}/localities`
    const city = await attempt(() =>
      isStored(loc.id)
        ? api<City>("PUT", `${base}/${loc.id}`, loc)
        : api<City>("POST", base, loc)
    )
    if (city) put("cities", city)
    return Boolean(city)
  },
  async deleteLocality(cityId: string, locId: string) {
    const city = await attempt(() =>
      api<City>("DELETE", `/admin/cities/${cityId}/localities/${locId}`)
    )
    if (city) put("cities", city)
    return Boolean(city)
  },

  /* Leads */
  async assignLeads(ids: string[], adminId: string) {
    const rows = await attempt(() =>
      api<Lead[]>("POST", "/admin/leads/assign", { ids, adminId })
    )
    if (rows) putAll("leads", rows)
    return Boolean(rows)
  },
  async setLeadStatus(id: string, status: LeadStatus) {
    const row = await attempt(() =>
      api<Lead>("PATCH", `/admin/leads/${id}`, { status })
    )
    if (row) put("leads", row)
    return Boolean(row)
  },
  async setLeadPriority(id: string, priority: LeadPriority) {
    const row = await attempt(() =>
      api<Lead>("PATCH", `/admin/leads/${id}`, { priority })
    )
    if (row) put("leads", row)
    return Boolean(row)
  },
  async addLeadActivity(id: string, type: LeadActivity["type"], text: string) {
    const row = await attempt(() =>
      api<Lead>("POST", `/admin/leads/${id}/activities`, { type, text })
    )
    if (row) put("leads", row)
    return Boolean(row)
  },
  async setFollowUp(id: string, at?: string) {
    const row = await attempt(() =>
      api<Lead>("PATCH", `/admin/leads/${id}`, { nextFollowUpAt: at ?? null })
    )
    if (row) put("leads", row)
    return Boolean(row)
  },
  async setVisitStatus(id: string, status: VisitStatus, feedback?: string) {
    const row = await attempt(() =>
      api<SiteVisit>("PATCH", `/admin/site-visits/${id}`, { status, feedback })
    )
    if (!row) return false
    put("visits", row)
    // The visit is logged on its lead's timeline.
    void load(["leads"])
    return true
  },

  /* Billing */
  savePlan(p: Plan) {
    return save("plans", "/admin/plans", p)
  },
  saveCoupon(c: Coupon) {
    return save("coupons", "/admin/coupons", c)
  },
  /** A coupon that has been redeemed is deactivated instead of deleted. */
  async deleteCoupon(id: string) {
    const kept = await attempt(() =>
      api<Coupon | undefined>("DELETE", `/admin/coupons/${id}`)
    )
    if (kept === null) return false
    if (kept) put("coupons", kept)
    else drop("coupons", id)
    return true
  },
  async updateSubscription(
    id: string,
    patch: Partial<Subscription>,
    note: string
  ) {
    const row = await attempt(() =>
      api<Subscription>("PATCH", `/admin/subscriptions/${id}`, {
        ...patch,
        note,
      })
    )
    if (!row) return false
    put("subscriptions", row)
    void load(["sellers"])
    return true
  },
  async refundPayment(id: string, amount: number, reason: string) {
    const result = await attempt(() =>
      api<{ payment: Payment; invoice: Invoice }>(
        "POST",
        `/admin/payments/${id}/refund`,
        { amount, reason }
      )
    )
    if (!result) return false
    put("payments", result.payment)
    put("invoices", result.invoice)
    void load(["subscriptions", "sellers"])
    return true
  },
  /** An offline NEFT/cheque payment for a plan; the server prices it, activates the plan and issues the invoice. */
  async recordManualPayment(input: {
    sellerId: string
    planId: string
    reference: string
  }) {
    const result = await attempt(() =>
      api<{ payment: Payment; invoice: Invoice }>(
        "POST",
        "/admin/payments/manual",
        input
      )
    )
    if (!result) return null
    put("payments", result.payment)
    put("invoices", result.invoice)
    void load(["subscriptions", "sellers"])
    return result.payment
  },

  /* Ads */
  saveCampaign(c: Campaign) {
    return save("campaigns", "/admin/campaigns", c)
  },
  async setCampaignStatus(id: string, status: CampaignStatus) {
    const row = await attempt(() =>
      api<Campaign>("PATCH", `/admin/campaigns/${id}`, { status })
    )
    if (row) put("campaigns", row)
    return Boolean(row)
  },
  saveSlot(sl: AdSlot) {
    return save("slots", "/admin/ad-slots", sl)
  },

  /* Content */
  async savePost(p: BlogPost) {
    const saved = await save("posts", "/admin/posts", p)
    if (saved && !state.blogCategories.includes(saved.category))
      void load(["blogCategories"])
    return saved
  },
  async setPostStatus(id: string, status: ContentStatus) {
    const row = await attempt(() =>
      api<BlogPost>("PATCH", `/admin/posts/${id}`, { status })
    )
    if (row) put("posts", row)
    return Boolean(row)
  },
  async deletePost(id: string) {
    const ok = await attempt(() => api("DELETE", `/admin/posts/${id}`))
    if (ok !== null) drop("posts", id)
    return ok !== null
  },
  /** The inbox fills from the public site, so it is re-read when the screen opens. */
  refreshMessages() {
    return load(["messages"])
  },
  savePage(p: CmsPage) {
    return save("pages", "/admin/pages", p)
  },
  async setPageStatus(id: string, status: ContentStatus) {
    const row = await attempt(() =>
      api<CmsPage>("PATCH", `/admin/pages/${id}`, { status })
    )
    if (row) put("pages", row)
    return Boolean(row)
  },
  async deletePage(id: string) {
    const ok = await attempt(() => api("DELETE", `/admin/pages/${id}`))
    if (ok !== null) drop("pages", id)
    return ok !== null
  },
  async setMessageStatus(id: string, status: ContactMessageStatus) {
    const row = await attempt(() =>
      api<ContactMessage>("PATCH", `/admin/messages/${id}`, { status })
    )
    if (row) put("messages", row)
    return Boolean(row)
  },

  /* Notifications */
  async sendBroadcast(
    b: Omit<Broadcast, "id" | "createdBy" | "recipients"> & {
      recipients?: number
    }
  ) {
    const row = await attempt(() =>
      api<Broadcast>("POST", "/admin/broadcasts", b)
    )
    if (row) put("broadcasts", row)
    return row
  },
  saveTemplate(t: NotificationTemplate) {
    return save("templates", "/admin/templates", t)
  },
  async markNotificationsRead(ids?: string[]) {
    // Local first: the bell badge should clear the moment it is clicked.
    set((s) => ({
      notifications: s.notifications.map((n) =>
        !ids || ids.includes(n.id) ? { ...n, read: true } : n
      ),
    }))
    await api("POST", "/admin/notifications/read", ids ? { ids } : {}).catch(
      () => {}
    )
  },

  /* Settings */
  async saveSettings(settings: PlatformSettings) {
    const saved = await attempt(() =>
      api<PlatformSettings | undefined>("PUT", "/admin/settings", settings)
    )
    if (saved === null) return false
    set({ settings: saved ?? settings })
    return true
  },
}
