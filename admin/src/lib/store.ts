/**
 * Super-admin state, persisted to localStorage. Each action maps to one REST
 * call of the future Express API (noted beside it), so swapping in fetch() is
 * local to this file. Every write is recorded in the audit log, as the backend will.
 */
import { useSyncExternalStore } from "react"

import {
  ago,
  ahead,
  DEMO_ADMINS,
  DEMO_AMENITIES,
  DEMO_AUDIT,
  DEMO_BROADCASTS,
  DEMO_BUYERS,
  DEMO_CAMPAIGNS,
  DEMO_CATEGORIES,
  DEMO_CITIES,
  DEMO_COUPONS,
  DEMO_INVOICES,
  DEMO_LEADS,
  DEMO_LISTINGS,
  DEMO_MESSAGES,
  DEMO_NOTIFICATIONS,
  DEMO_PAGES,
  DEMO_PAYMENTS,
  DEMO_PLANS,
  DEMO_POSTS,
  DEMO_ROLES,
  DEMO_SELLERS,
  DEMO_SETTINGS,
  DEMO_SLOTS,
  DEMO_SUBSCRIPTIONS,
  DEMO_TEMPLATES,
  DEMO_VISITS,
} from "./mock-data"
import { LEAD_STATUS_LABELS, LISTING_STATUS_LABELS, VISIT_STATUS_LABELS } from "./format"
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
  PromotionType,
  Seller,
  SiteVisit,
  Subscription,
  VerificationStatus,
  VisitStatus,
} from "./types"

export interface AdminState {
  sessionId: string | null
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
  templates: NotificationTemplate[]
  broadcasts: Broadcast[]
  notifications: AdminNotification[]
  audit: AuditEntry[]
  settings: PlatformSettings
}

const KEY = "noetiq-admin-v1"

function seed(): AdminState {
  return structuredClone({
    sessionId: null,
    admins: DEMO_ADMINS,
    roles: DEMO_ROLES,
    sellers: DEMO_SELLERS,
    buyers: DEMO_BUYERS,
    listings: DEMO_LISTINGS,
    categories: DEMO_CATEGORIES,
    amenities: DEMO_AMENITIES,
    cities: DEMO_CITIES,
    leads: DEMO_LEADS,
    visits: DEMO_VISITS,
    plans: DEMO_PLANS,
    subscriptions: DEMO_SUBSCRIPTIONS,
    coupons: DEMO_COUPONS,
    payments: DEMO_PAYMENTS,
    invoices: DEMO_INVOICES,
    slots: DEMO_SLOTS,
    campaigns: DEMO_CAMPAIGNS,
    posts: DEMO_POSTS,
    pages: DEMO_PAGES,
    messages: DEMO_MESSAGES,
    templates: DEMO_TEMPLATES,
    broadcasts: DEMO_BROADCASTS,
    notifications: DEMO_NOTIFICATIONS,
    audit: DEMO_AUDIT,
    settings: DEMO_SETTINGS,
  })
}

function load(): AdminState {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? { ...seed(), ...(JSON.parse(raw) as AdminState) } : seed()
  } catch {
    return seed()
  }
}

let state: AdminState = load()
const listeners = new Set<() => void>()

function set(next: Partial<AdminState> | ((s: AdminState) => Partial<AdminState>)) {
  const patch = typeof next === "function" ? next(state) : next
  state = { ...state, ...patch }
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    // Storage full: state still lives in memory for this session.
  }
  listeners.forEach((l) => l())
}

function subscribe(l: () => void) {
  listeners.add(l)
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      state = load()
      l()
    }
  }
  window.addEventListener("storage", onStorage)
  return () => {
    listeners.delete(l)
    window.removeEventListener("storage", onStorage)
  }
}

export function useAdmin(): AdminState {
  return useSyncExternalStore(subscribe, () => state, () => state)
}

export const uid = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`
const now = () => new Date().toISOString()

/* ---------------- Selectors ---------------- */

export function currentAdmin(s: AdminState) {
  return s.admins.find((a) => a.id === s.sessionId) ?? null
}

export function permissionsOf(s: AdminState): Permission[] {
  const me = currentAdmin(s)
  return s.roles.find((r) => r.id === me?.roleId)?.permissions ?? []
}

export const byId = <T extends { id: string }>(rows: T[], id?: string) => rows.find((r) => r.id === id)

export function sellerName(s: AdminState, id?: string) {
  const x = byId(s.sellers, id)
  return x ? x.company || x.name : "—"
}

export function adminName(s: AdminState, id?: string) {
  return byId(s.admins, id)?.name ?? "Unassigned"
}

/* ---------------- Internals ---------------- */

function actor() {
  return currentAdmin(state)?.name ?? "System"
}

function log(module: Permission, action: string, target: string) {
  set((s) => ({ audit: [{ id: uid("AU"), at: now(), actor: actor(), action, target, module }, ...s.audit].slice(0, 300) }))
}

function patchRow<K extends keyof AdminState>(key: K, id: string, patch: object | ((row: never) => object)) {
  set((s) => ({
    [key]: (s[key] as unknown as { id: string }[]).map((r) =>
      r.id === id ? { ...r, ...(typeof patch === "function" ? (patch as (row: unknown) => object)(r) : patch) } : r
    ),
  }))
}

type RowOf<K extends keyof AdminState> = AdminState[K] extends (infer R)[] ? R : never

function upsert<K extends keyof AdminState>(key: K, row: RowOf<K> & { id: string }) {
  set((s) => {
    const rows = s[key] as unknown as { id: string }[]
    return { [key]: rows.some((r) => r.id === row.id) ? rows.map((r) => (r.id === row.id ? row : r)) : [row, ...rows] }
  })
}

function remove<K extends keyof AdminState>(key: K, id: string) {
  set((s) => ({ [key]: (s[key] as unknown as { id: string }[]).filter((r) => r.id !== id) }))
}

function leadActivity(type: LeadActivity["type"], text: string): LeadActivity {
  return { id: uid("ACT"), type, text, by: actor(), at: now() }
}

/* ---------------- Actions ---------------- */

export const admin = {
  /* Auth — POST /api/admin/auth/login, POST /api/admin/auth/verify-otp */
  findByEmail(email: string) {
    return state.admins.find((a) => a.email.toLowerCase() === email.trim().toLowerCase())
  },
  login(id: string) {
    set({ sessionId: id })
    patchRow("admins", id, { lastLoginAt: now() })
  },
  logout() {
    set({ sessionId: null })
  },
  resetDemo() {
    const session = state.sessionId
    state = { ...seed(), sessionId: session }
    set({})
  },

  /* Sellers — PATCH /api/admin/sellers/:id */
  setSellerStatus(id: string, status: AccountStatus, reason?: string) {
    patchRow("sellers", id, { status })
    if (status === "suspended" || status === "blocked") {
      // Hidden from buyers while the account is restricted.
      set((s) => ({ listings: s.listings.map((l) => (l.sellerId === id && l.status === "published" ? { ...l, status: "deactivated" as const } : l)) }))
    }
    log("users", `Set seller ${status.replace("_", " ")}${reason ? ` (${reason})` : ""}`, id)
  },
  /* PATCH /api/admin/sellers/:id/documents/:docId */
  reviewDocument(sellerId: string, docId: string, status: VerificationStatus, note?: string) {
    patchRow("sellers", sellerId, (sl: Seller) => ({ documents: sl.documents.map((d) => (d.id === docId ? { ...d, status, note } : d)) }))
    log("users", `Marked document ${status}`, `${sellerId}/${docId}`)
  },
  /* POST /api/admin/sellers/:id/verification */
  setSellerVerification(id: string, verification: VerificationStatus) {
    patchRow("sellers", id, (sl: Seller) => ({
      verification,
      status: verification === "verified" && sl.status === "pending_verification" ? "active" : sl.status,
      documents: verification === "verified" ? sl.documents.map((d) => ({ ...d, status: "verified" as const })) : sl.documents,
    }))
    log("users", verification === "verified" ? "Verified seller KYC" : `Set KYC ${verification}`, id)
  },
  toggleFeaturedSeller(id: string) {
    patchRow("sellers", id, (sl: Seller) => ({ featured: !sl.featured }))
    log("users", "Toggled featured developer", id)
  },

  /* Buyers — PATCH /api/admin/buyers/:id */
  setBuyerStatus(id: string, status: AccountStatus) {
    patchRow("buyers", id, { status })
    log("users", `Set buyer ${status.replace("_", " ")}`, id)
  },

  /* Staff — POST/PATCH /api/admin/staff, /api/admin/roles */
  saveAdmin(a: AdminUser) {
    upsert("admins", a)
    log("settings", "Saved staff account", a.email)
  },
  setAdminStatus(id: string, status: AccountStatus) {
    patchRow("admins", id, { status })
    log("settings", `Set staff ${status}`, id)
  },
  saveRole(r: AdminRole) {
    upsert("roles", r)
    log("settings", "Saved role", r.name)
  },
  deleteRole(id: string) {
    remove("roles", id)
    log("settings", "Deleted role", id)
  },

  /* Listings — POST /api/admin/listings/:id/approve | /reject, PATCH /api/admin/listings/:id */
  approveListings(ids: string[]) {
    const validity = state.settings.listingValidityDays
    set((s) => ({
      listings: s.listings.map((l) =>
        ids.includes(l.id)
          ? {
              ...l,
              status: "published" as const,
              rejectionReason: undefined,
              updatedAt: now(),
              expiresAt: ahead(validity),
              log: [...l.log, { at: now(), action: "Approved & published", by: actor() }],
            }
          : l
      ),
    }))
    ids.forEach((id) => log("listings", "Approved listing", id))
  },
  rejectListing(id: string, reason: string) {
    patchRow("listings", id, (l: Listing) => ({
      status: "rejected",
      rejectionReason: reason,
      updatedAt: now(),
      log: [...l.log, { at: now(), action: "Rejected", by: actor(), note: reason }],
    }))
    log("listings", "Rejected listing", id)
  },
  setListingStatus(id: string, status: ListingStatus, note?: string) {
    patchRow("listings", id, (l: Listing) => ({
      status,
      updatedAt: now(),
      expiresAt: status === "published" ? (l.expiresAt && new Date(l.expiresAt) > new Date() ? l.expiresAt : ahead(state.settings.listingValidityDays)) : l.expiresAt,
      log: [...l.log, { at: now(), action: LISTING_STATUS_LABELS[status], by: actor(), note }],
    }))
    log("listings", `Set listing ${LISTING_STATUS_LABELS[status].toLowerCase()}`, id)
  },
  setPromotion(id: string, promotion?: PromotionType) {
    patchRow("listings", id, (l: Listing) => ({
      promotion,
      log: [...l.log, { at: now(), action: promotion ? `Marked ${promotion}` : "Promotion removed", by: actor() }],
    }))
    log("listings", promotion ? `Marked ${promotion}` : "Removed promotion", id)
  },
  extendListing(id: string, days: number) {
    patchRow("listings", id, (l: Listing) => ({
      status: l.status === "expired" ? "published" : l.status,
      expiresAt: ahead(Math.max(0, l.expiresAt ? Math.ceil((new Date(l.expiresAt).getTime() - Date.now()) / 86_400_000) : 0) + days),
      log: [...l.log, { at: now(), action: `Validity extended by ${days} days`, by: actor() }],
    }))
    log("listings", `Extended validity ${days}d`, id)
  },

  /* Catalog — /api/admin/categories, /amenities, /cities, /localities */
  saveCategory(c: Category) {
    upsert("categories", c)
    log("catalog", "Saved category", c.name)
  },
  deleteCategory(id: string) {
    set((s) => ({ categories: s.categories.filter((c) => c.id !== id).map((c) => (c.parentId === id ? { ...c, parentId: undefined } : c)) }))
    log("catalog", "Deleted category", id)
  },
  saveAmenity(a: Amenity) {
    upsert("amenities", a)
    log("catalog", "Saved amenity", a.name)
  },
  deleteAmenity(id: string) {
    remove("amenities", id)
    log("catalog", "Deleted amenity", id)
  },
  saveCity(c: City) {
    upsert("cities", c)
    log("catalog", "Saved city", c.name)
  },
  saveLocality(cityId: string, loc: Locality) {
    patchRow("cities", cityId, (c: City) => ({
      localities: c.localities.some((l) => l.id === loc.id) ? c.localities.map((l) => (l.id === loc.id ? loc : l)) : [...c.localities, loc],
    }))
    log("catalog", "Saved locality", loc.name)
  },
  deleteLocality(cityId: string, locId: string) {
    patchRow("cities", cityId, (c: City) => ({ localities: c.localities.filter((l) => l.id !== locId) }))
    log("catalog", "Deleted locality", locId)
  },

  /* Leads — PATCH /api/admin/leads/:id, POST /api/admin/leads/assign */
  assignLeads(ids: string[], adminId: string) {
    const name = byId(state.admins, adminId)?.name ?? adminId
    set((s) => ({
      leads: s.leads.map((l) => (ids.includes(l.id) ? { ...l, assignedTo: adminId, activities: [leadActivity("assignment", `Assigned to ${name}`), ...l.activities] } : l)),
    }))
    log("leads", `Assigned ${ids.length} lead${ids.length > 1 ? "s" : ""} to ${name}`, ids.join(", "))
  },
  setLeadStatus(id: string, status: LeadStatus) {
    patchRow("leads", id, (l: Lead) => ({
      status,
      nextFollowUpAt: status === "converted" || status === "lost" ? undefined : l.nextFollowUpAt,
      activities: [leadActivity("status_change", `Status changed to ${LEAD_STATUS_LABELS[status]}`), ...l.activities],
    }))
    log("leads", `Lead → ${LEAD_STATUS_LABELS[status]}`, id)
  },
  setLeadPriority(id: string, priority: LeadPriority) {
    patchRow("leads", id, { priority })
  },
  addLeadActivity(id: string, type: LeadActivity["type"], text: string) {
    patchRow("leads", id, (l: Lead) => ({ activities: [leadActivity(type, text), ...l.activities] }))
  },
  setFollowUp(id: string, at?: string) {
    patchRow("leads", id, (l: Lead) => ({
      nextFollowUpAt: at,
      activities: at ? [leadActivity("follow_up", `Follow-up set for ${new Date(at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}`), ...l.activities] : l.activities,
    }))
  },
  setVisitStatus(id: string, status: VisitStatus, feedback?: string) {
    patchRow("visits", id, { status, ...(feedback !== undefined ? { feedback } : {}) })
    const v = byId(state.visits, id)
    if (v) admin.addLeadActivity(v.leadId, "site_visit", `Site visit ${VISIT_STATUS_LABELS[status].toLowerCase()}`)
    log("leads", `Site visit → ${VISIT_STATUS_LABELS[status]}`, id)
  },

  /* Billing — /api/admin/plans, /coupons, /subscriptions, /payments/:id/refund */
  savePlan(p: Plan) {
    upsert("plans", p)
    log("billing", "Saved plan", p.name)
  },
  saveCoupon(c: Coupon) {
    upsert("coupons", c)
    log("billing", "Saved coupon", c.code)
  },
  deleteCoupon(id: string) {
    remove("coupons", id)
    log("billing", "Deleted coupon", id)
  },
  updateSubscription(id: string, patch: Partial<Subscription>, note: string) {
    patchRow("subscriptions", id, patch)
    log("billing", note, id)
  },
  refundPayment(id: string, amount: number, reason: string) {
    const p = byId(state.payments, id)
    if (!p) return
    const refunded = Math.min(p.amount, p.refundedAmount + amount)
    patchRow("payments", id, { refundedAmount: refunded, status: refunded >= p.amount ? "refunded" : "partially_refunded" })
    const inv = byId(state.invoices, p.invoiceId)
    const tax = Math.round((amount * 18) / 118)
    const n = state.invoices.filter((i) => i.type === "credit_note").length + 1
    upsert("invoices", {
      id: uid("CN"),
      number: `NQX/CN/${inv?.number.split("/")[1] ?? "2026-27"}/${String(n).padStart(4, "0")}`,
      type: "credit_note",
      paymentId: id,
      sellerId: p.sellerId,
      subtotal: amount - tax,
      tax,
      total: amount,
      status: "issued",
      issuedAt: now(),
    } satisfies Invoice)
    log("billing", `Refunded ₹${amount.toLocaleString("en-IN")} (${reason})`, id)
  },
  recordManualPayment(p: Payment) {
    upsert("payments", p)
    if (p.invoiceId) {
      const n = state.invoices.filter((i) => i.type === "invoice").length + 1
      const d = new Date()
      const fy = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1
      upsert("invoices", {
        id: p.invoiceId,
        number: `NQX/${fy}-${String(fy + 1).slice(2)}/${String(n).padStart(4, "0")}`,
        type: "invoice",
        paymentId: p.id,
        sellerId: p.sellerId,
        subtotal: p.amount - p.tax,
        tax: p.tax,
        total: p.amount,
        status: "paid",
        issuedAt: p.createdAt,
      } satisfies Invoice)
    }
    log("billing", "Recorded offline payment", p.id)
  },

  /* Ads — /api/admin/ad-slots, /api/admin/campaigns */
  saveCampaign(c: Campaign) {
    upsert("campaigns", c)
    log("ads", "Saved campaign", c.name)
  },
  setCampaignStatus(id: string, status: CampaignStatus) {
    patchRow("campaigns", id, { status })
    log("ads", `Campaign → ${status}`, id)
  },
  saveSlot(sl: AdSlot) {
    upsert("slots", sl)
    log("ads", "Saved ad slot", sl.name)
  },

  /* Content — /api/admin/blog, /api/admin/pages, /api/admin/contact-messages */
  savePost(p: BlogPost) {
    upsert("posts", { ...p, updatedAt: now(), publishedAt: p.status === "published" ? (p.publishedAt ?? now()) : p.publishedAt })
    log("content", "Saved blog post", p.slug)
  },
  setPostStatus(id: string, status: ContentStatus) {
    patchRow("posts", id, (p: BlogPost) => ({ status, updatedAt: now(), publishedAt: status === "published" ? (p.publishedAt ?? now()) : p.publishedAt }))
    log("content", `Post → ${status}`, id)
  },
  deletePost(id: string) {
    remove("posts", id)
    log("content", "Deleted blog post", id)
  },
  savePage(p: CmsPage) {
    upsert("pages", { ...p, updatedAt: now(), updatedBy: actor() })
    log("content", "Saved page", p.slug)
  },
  setMessageStatus(id: string, status: ContactMessageStatus) {
    patchRow("messages", id, { status })
  },

  /* Notifications — POST /api/admin/broadcasts, PATCH /api/admin/templates/:id */
  sendBroadcast(b: Omit<Broadcast, "id" | "createdBy">) {
    upsert("broadcasts", { ...b, id: uid("BC"), createdBy: actor() } satisfies Broadcast)
    log("notifications", b.status === "sent" ? "Sent broadcast" : "Scheduled broadcast", b.title)
  },
  saveTemplate(t: NotificationTemplate) {
    upsert("templates", t)
    log("notifications", "Saved template", t.key)
  },
  markNotificationsRead(ids?: string[]) {
    set((s) => ({ notifications: s.notifications.map((n) => (!ids || ids.includes(n.id) ? { ...n, read: true } : n)) }))
  },

  /* Settings — PUT /api/admin/settings */
  saveSettings(settings: PlatformSettings) {
    set({ settings })
    log("settings", "Updated platform settings", "settings")
  },
}

export { ago, ahead }
