/**
 * Seller-panel state, persisted to localStorage. Each action maps to one REST
 * call of the future API (noted beside it), so swapping in fetch() is local.
 */
import { useSyncExternalStore } from "react"

import {
  BOOST_PACKS,
  CYCLE_DISCOUNT,
  CYCLE_MONTHS,
  DEMO_INVOICES,
  DEMO_LEADS,
  DEMO_LISTINGS,
  DEMO_NOTIFICATIONS,
  DEMO_PROJECTS,
  DEMO_SUBSCRIPTION,
  DEMO_VISITS,
  PLANS,
} from "./mock-data"
import type {
  AppNotification,
  Availability,
  BillingCycle,
  InventoryStatus,
  InventoryUnit,
  Invoice,
  Lead,
  LeadActivity,
  LeadActivityType,
  Listing,
  ListingStatus,
  Project,
  PromotionType,
  SellerProfile,
  SiteVisit,
  Subscription,
  VisitStatus,
} from "./types"
import { LEAD_STATUS_LABELS, VISIT_STATUS_LABELS } from "./format"

export interface SellerState {
  user: SellerProfile | null
  listings: Listing[]
  projects: Project[]
  leads: Lead[]
  visits: SiteVisit[]
  subscription: Subscription
  invoices: Invoice[]
  notifications: AppNotification[]
}

const KEY = "noetiq-seller-v1"

const empty: SellerState = {
  user: null,
  listings: [],
  projects: [],
  leads: [],
  visits: [],
  subscription: DEMO_SUBSCRIPTION,
  invoices: [],
  notifications: [],
}

function load(): SellerState {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? { ...empty, ...(JSON.parse(raw) as SellerState) } : empty
  } catch {
    return empty
  }
}

let state: SellerState = load()
const listeners = new Set<() => void>()

function set(next: Partial<SellerState> | ((s: SellerState) => Partial<SellerState>)) {
  const patch = typeof next === "function" ? next(state) : next
  state = { ...state, ...patch }
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    // Quota exceeded (large photos). State still lives in memory for this session.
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

export function useSeller(): SellerState {
  return useSyncExternalStore(subscribe, () => state)
}

export const uid = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`
const now = () => new Date().toISOString()
const addDays = (days: number, from = Date.now()) => new Date(from + days * 86_400_000).toISOString()

function activity(type: LeadActivityType, text: string): LeadActivity {
  return { id: uid("ACT"), type, text, at: now() }
}

function notify(n: Omit<AppNotification, "id" | "at" | "read">) {
  set((s) => ({ notifications: [{ ...n, id: uid("N"), at: now(), read: false }, ...s.notifications] }))
}

export function currentPlan(s: SellerState) {
  return PLANS.find((p) => p.id === s.subscription.planId) ?? PLANS[0]
}

/** Listings that count against the plan quota. */
export function activeListingCount(s: SellerState) {
  return s.listings.filter((l) => l.status === "published" || l.status === "pending_approval").length
}

export function planPrice(monthly: number, cycle: BillingCycle) {
  const gross = monthly * CYCLE_MONTHS[cycle]
  return Math.round(gross * (1 - CYCLE_DISCOUNT[cycle]))
}

export const COUPONS: Record<string, { pct: number; label: string }> = {
  NOETIQ10: { pct: 0.1, label: "10% off launch offer" },
  WELCOME20: { pct: 0.2, label: "20% off first purchase" },
}

export const seller = {
  // POST /auth/otp/verify → session; GET /seller/me + dashboard data
  login(user: SellerProfile, withDemoData = true) {
    set({
      user,
      listings: withDemoData ? DEMO_LISTINGS : [],
      projects: withDemoData && user.sellerType !== "owner" ? DEMO_PROJECTS : [],
      leads: withDemoData ? DEMO_LEADS : [],
      visits: withDemoData ? DEMO_VISITS : [],
      subscription: withDemoData
        ? DEMO_SUBSCRIPTION
        : { planId: "free", cycle: "monthly", startedAt: now(), expiresAt: addDays(30), featuredUsed: 0, autoRenew: false },
      invoices: withDemoData ? DEMO_INVOICES : [],
      notifications: withDemoData
        ? DEMO_NOTIFICATIONS
        : [
            {
              id: uid("N"),
              kind: "system",
              title: "Welcome to NOETIQ Exchange",
              body: "Complete your profile and upload KYC documents to get the Verified Seller badge.",
              at: now(),
              read: false,
              href: "/profile?tab=verification",
            },
          ],
    })
  },

  logout() {
    set(empty)
  },

  // PATCH /seller/me
  updateProfile(patch: Partial<SellerProfile>) {
    set((s) => (s.user ? { user: { ...s.user, ...patch } } : {}))
  },

  // POST /seller/me/documents
  uploadDocument(kind: SellerProfile["documents"][number]["kind"], fileName: string) {
    set((s) => {
      if (!s.user) return {}
      const docs = s.user.documents.some((d) => d.kind === kind)
        ? s.user.documents.map((d) => (d.kind === kind ? { ...d, fileName, status: "pending" as const, note: undefined } : d))
        : [...s.user.documents, { kind, fileName, status: "pending" as const }]
      const verification = s.user.verification === "verified" ? "verified" : "pending"
      return { user: { ...s.user, documents: docs, verification } }
    })
  },

  // POST /listings or PUT /listings/:id
  saveListing(listing: Listing, submit: boolean): Listing {
    const existing = state.listings.find((l) => l.id === listing.id)
    const status: ListingStatus = submit ? "pending_approval" : "draft"
    const saved: Listing = { ...listing, status, rejectionReason: undefined, updatedAt: now(), createdAt: existing?.createdAt ?? now() }
    set((s) => ({
      listings: existing ? s.listings.map((l) => (l.id === listing.id ? saved : l)) : [saved, ...s.listings],
    }))
    if (submit) {
      notify({
        kind: "listing",
        title: "Listing submitted for review",
        body: `${saved.title} is being verified. This usually takes under 24 hours.`,
        href: "/listings",
      })
    }
    return saved
  },

  // PATCH /listings/:id/status
  setListingStatus(id: string, status: ListingStatus) {
    set((s) => ({
      listings: s.listings.map((l) =>
        l.id === id
          ? { ...l, status, updatedAt: now(), expiresAt: status === "published" ? addDays(currentPlan(s).validityDays) : l.expiresAt }
          : l
      ),
    }))
  },

  // PATCH /listings/:id/availability
  setAvailability(id: string, availability: Availability) {
    set((s) => ({
      listings: s.listings.map((l) =>
        l.id === id
          ? { ...l, availability, status: availability === "available" ? l.status : "deactivated", updatedAt: now() }
          : l
      ),
    }))
  },

  // POST /listings/:id/renew
  renewListing(id: string) {
    set((s) => ({
      listings: s.listings.map((l) =>
        l.id === id
          ? { ...l, status: "published", availability: "available", expiresAt: addDays(currentPlan(s).validityDays), updatedAt: now() }
          : l
      ),
    }))
  },

  // DELETE /listings/:id
  deleteListing(id: string) {
    set((s) => ({ listings: s.listings.filter((l) => l.id !== id) }))
  },

  // POST /listings/:id/promotions (uses plan credit or a paid order)
  promoteListing(id: string, type: PromotionType, days: number, useCredit: boolean) {
    set((s) => ({
      listings: s.listings.map((l) => (l.id === id ? { ...l, promotion: { type, until: addDays(days) } } : l)),
      subscription: useCredit ? { ...s.subscription, featuredUsed: s.subscription.featuredUsed + 1 } : s.subscription,
    }))
  },

  // POST /projects | PUT /projects/:id
  saveProject(project: Project) {
    set((s) => ({
      projects: s.projects.some((p) => p.id === project.id)
        ? s.projects.map((p) => (p.id === project.id ? project : p))
        : [project, ...s.projects],
    }))
  },

  // PATCH /projects/:id/units/:unitId
  setUnitStatus(projectId: string, unitId: string, status: InventoryStatus) {
    set((s) => ({
      projects: s.projects.map((p) =>
        p.id === projectId ? { ...p, units: p.units.map((u) => (u.id === unitId ? { ...u, status } : u)) } : p
      ),
    }))
  },

  // POST /projects/:id/units
  addUnits(projectId: string, units: InventoryUnit[]) {
    set((s) => ({
      projects: s.projects.map((p) => (p.id === projectId ? { ...p, units: [...p.units, ...units] } : p)),
    }))
  },

  // POST /leads (manual entry)
  addLead(lead: Omit<Lead, "id" | "createdAt" | "activities">) {
    const created: Lead = {
      ...lead,
      id: `LD-26-0${1850 + state.leads.length}`,
      createdAt: now(),
      activities: [activity("created", "Lead added manually")],
    }
    set((s) => ({ leads: [created, ...s.leads] }))
    return created
  },

  // PATCH /leads/:id
  updateLead(id: string, patch: Partial<Lead>, log?: { type: LeadActivityType; text: string }) {
    set((s) => ({
      leads: s.leads.map((l) => {
        if (l.id !== id) return l
        const acts = [...l.activities]
        if (patch.status && patch.status !== l.status) {
          acts.push(activity("status_change", `Status changed to ${LEAD_STATUS_LABELS[patch.status]}`))
        }
        if (log) acts.push(activity(log.type, log.text))
        return { ...l, ...patch, activities: acts }
      }),
    }))
  },

  // POST /site-visits
  scheduleVisit(visit: Omit<SiteVisit, "id" | "createdAt" | "status">) {
    const v: SiteVisit = { ...visit, id: uid("SV"), status: "confirmed", createdAt: now() }
    set((s) => ({ visits: [v, ...s.visits] }))
    seller.updateLead(
      visit.leadId,
      { status: "site_visit_scheduled" },
      { type: "site_visit", text: `Site visit scheduled for ${new Date(visit.date).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}, ${visit.slot}` }
    )
  },

  // PATCH /site-visits/:id
  updateVisit(id: string, patch: Partial<SiteVisit>) {
    const visit = state.visits.find((v) => v.id === id)
    set((s) => ({ visits: s.visits.map((v) => (v.id === id ? { ...v, ...patch } : v)) }))
    if (visit && patch.status && patch.status !== visit.status) {
      const leadPatch: Partial<Lead> = patch.status === "completed" ? { status: "site_visit_done" } : {}
      seller.updateLead(visit.leadId, leadPatch, {
        type: "site_visit",
        text: `Site visit ${VISIT_STATUS_LABELS[patch.status as VisitStatus].toLowerCase()}${patch.date ? ` · ${patch.date} ${patch.slot ?? ""}` : ""}`,
      })
    }
  },

  // POST /orders → Razorpay checkout → POST /payments/verify
  completePurchase(order: {
    description: string
    amount: number
    discount: number
    method: string
    planId?: string
    cycle?: BillingCycle
    boost?: { listingId: string; type: PromotionType }
  }) {
    const taxable = order.amount - order.discount
    const gst = Math.round(taxable * 0.18 * 100) / 100
    const seq = 600 + state.invoices.length
    const invoice: Invoice = {
      id: uid("INV"),
      number: `NX/25-26/00${seq}`,
      date: now(),
      description: order.description,
      amount: order.amount,
      gst,
      discount: order.discount,
      status: "paid",
      method: order.method,
      razorpayId: `pay_${Math.random().toString(36).slice(2, 13)}`,
    }
    set((s) => ({
      invoices: [invoice, ...s.invoices],
      subscription:
        order.planId && order.cycle
          ? {
              planId: order.planId,
              cycle: order.cycle,
              startedAt: now(),
              expiresAt: addDays(CYCLE_MONTHS[order.cycle] * 30),
              featuredUsed: 0,
              autoRenew: true,
            }
          : s.subscription,
    }))
    if (order.boost) {
      const pack = BOOST_PACKS.find((b) => b.type === order.boost!.type)!
      seller.promoteListing(order.boost.listingId, order.boost.type, pack.days, false)
    }
    notify({ kind: "billing", title: "Payment successful", body: `${order.description} · Invoice ${invoice.number}`, href: "/subscription?tab=billing" })
    return invoice
  },

  setAutoRenew(autoRenew: boolean) {
    set((s) => ({ subscription: { ...s.subscription, autoRenew } }))
  },

  markNotificationsRead(ids?: string[]) {
    set((s) => ({
      notifications: s.notifications.map((n) => (!ids || ids.includes(n.id) ? { ...n, read: true } : n)),
    }))
  },

  deleteNotification(id: string) {
    set((s) => ({ notifications: s.notifications.filter((n) => n.id !== id) }))
  },
}
