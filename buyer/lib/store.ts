"use client"

/**
 * Buyer state: session, shortlist, compare list, saved searches, enquiries,
 * site visits and notifications. Persisted to localStorage until the backend
 * endpoints exist; each action marks where its API call will go.
 */
import { useSyncExternalStore } from "react"
import type {
  AppNotification,
  BuyerUser,
  Enquiry,
  SavedSearch,
  SearchFilters,
  SiteVisit,
} from "./types"

export const MAX_COMPARE = 4

export interface BuyerState {
  user: BuyerUser | null
  city: string
  shortlist: string[]
  compare: string[]
  recentlyViewed: string[]
  savedSearches: SavedSearch[]
  enquiries: Enquiry[]
  visits: SiteVisit[]
  notifications: AppNotification[]
}

const INITIAL: BuyerState = {
  user: null,
  city: "Hyderabad",
  shortlist: [],
  compare: [],
  recentlyViewed: [],
  savedSearches: [],
  enquiries: [],
  visits: [],
  notifications: [],
}

const KEY = "noetiq-buyer-v1"
let state: BuyerState = INITIAL
let loaded = false
const listeners = new Set<() => void>()

function load() {
  if (loaded || typeof window === "undefined") return
  loaded = true
  try {
    const raw = window.localStorage.getItem(KEY)
    if (raw) state = { ...INITIAL, ...JSON.parse(raw) }
  } catch {
    state = INITIAL
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      loaded = false
      load()
      listener()
    }
  }
  window.addEventListener("storage", onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener("storage", onStorage)
  }
}

function getSnapshot() {
  load()
  return state
}

function getServerSnapshot() {
  return INITIAL
}

function set(updater: (s: BuyerState) => BuyerState) {
  load()
  state = updater(state)
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    /* storage full or disabled: keep in memory */
  }
  listeners.forEach((l) => l())
}

export function useBuyer(): BuyerState {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}

const noop = () => () => {}

/** False during SSR and hydration, true once client state is readable. */
export function useHydrated(): boolean {
  return useSyncExternalStore(noop, () => true, () => false)
}

const uid = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.toUpperCase()

const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString()
const daysAhead = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString()

function notify(s: BuyerState, n: Omit<AppNotification, "id" | "at" | "read">): BuyerState {
  return {
    ...s,
    notifications: [
      { ...n, id: uid("N"), at: new Date().toISOString(), read: false },
      ...s.notifications,
    ],
  }
}

/** Demo history so a fresh account's dashboard isn't empty. */
function seedFor(s: BuyerState): BuyerState {
  if (s.enquiries.length || s.visits.length || s.notifications.length) return s
  return {
    ...s,
    shortlist: s.shortlist.length ? s.shortlist : ["NX-1002", "NX-1007", "NX-1015"],
    enquiries: [
      {
        id: "ENQ-24A1",
        propertyId: "NX-1002",
        message: "Interested in the pre-leased unit. Please share the lease deed summary and tenant details.",
        purpose: "Investment",
        createdAt: hoursAgo(30),
        status: "Responded",
        reply: {
          from: "Meridian Estates",
          message: "Thank you for your interest. We have emailed the lease summary. Happy to arrange a site visit this week.",
          at: hoursAgo(20),
        },
      },
      {
        id: "ENQ-24A2",
        propertyId: "NX-1007",
        message: "Looking for ~10,000 sq.ft for a 120-seat team. Is fit-out support available?",
        purpose: "Self use",
        createdAt: hoursAgo(6),
        status: "Viewed",
      },
    ],
    visits: [
      {
        id: "VIS-11B3",
        propertyId: "NX-1002",
        date: daysAhead(3),
        slot: "11:00 AM – 12:00 PM",
        mode: "In person",
        attendees: 2,
        status: "Confirmed",
        createdAt: hoursAgo(18),
      },
    ],
    savedSearches: s.savedSearches.length
      ? s.savedSearches
      : [
          {
            id: "SS-01",
            name: "Office for lease in Hyderabad",
            filters: { city: "Hyderabad", transaction: "lease", categories: ["office"] },
            alerts: true,
            frequency: "daily",
            createdAt: hoursAgo(120),
            newMatches: 3,
          },
          {
            id: "SS-02",
            name: "Pre-leased investments under ₹20 Cr",
            filters: { preLeasedOnly: true, maxPrice: 20_00_00_000 },
            alerts: true,
            frequency: "weekly",
            createdAt: hoursAgo(300),
            newMatches: 1,
          },
        ],
    notifications: [
      {
        id: "N-1",
        kind: "visit",
        title: "Site visit confirmed",
        body: "Meridian Estates confirmed your visit to Meridian One, Financial District.",
        at: hoursAgo(17),
        read: false,
        href: "/dashboard/site-visits",
      },
      {
        id: "N-2",
        kind: "enquiry",
        title: "New reply to your enquiry",
        body: "Meridian Estates replied to your enquiry on NX-1002.",
        at: hoursAgo(20),
        read: false,
        href: "/dashboard/enquiries",
      },
      {
        id: "N-3",
        kind: "match",
        title: "3 new matches for a saved search",
        body: "New office spaces for lease in Hyderabad match “Office for lease in Hyderabad”.",
        at: hoursAgo(26),
        read: false,
        href: "/search?city=Hyderabad&tx=lease&type=office",
      },
      {
        id: "N-4",
        kind: "price",
        title: "Price drop on a shortlisted property",
        body: "Bare-shell office on ORR, Bellandur dropped by 4% to ₹9.6 L/mo.",
        at: hoursAgo(50),
        read: true,
        href: "/property/NX-1007",
      },
      {
        id: "N-5",
        kind: "system",
        title: "Welcome to NOETIQ Exchange",
        body: "Complete your profile to get better property recommendations.",
        at: hoursAgo(130),
        read: true,
        href: "/dashboard/profile",
      },
    ],
  }
}

export const buyer = {
  /** POST /auth/otp/verify */
  login(user: BuyerUser) {
    set((s) => seedFor({ ...s, user }))
  },
  setCity(city: string) {
    set((s) => ({ ...s, city }))
  },
  logout() {
    set((s) => ({ ...s, user: null }))
  },
  /** PATCH /me */
  updateProfile(patch: Partial<BuyerUser>) {
    set((s) => (s.user ? { ...s, user: { ...s.user, ...patch } } : s))
  },

  /** POST|DELETE /me/shortlist/:id — returns true when now shortlisted. */
  toggleShortlist(id: string): boolean {
    const on = !getSnapshot().shortlist.includes(id)
    set((s) => ({
      ...s,
      shortlist: on ? [id, ...s.shortlist] : s.shortlist.filter((x) => x !== id),
    }))
    return on
  },

  /** Returns "added" | "removed" | "full". */
  toggleCompare(id: string): "added" | "removed" | "full" {
    const current = getSnapshot().compare
    if (current.includes(id)) {
      set((s) => ({ ...s, compare: s.compare.filter((x) => x !== id) }))
      return "removed"
    }
    if (current.length >= MAX_COMPARE) return "full"
    set((s) => ({ ...s, compare: [...s.compare, id] }))
    return "added"
  },
  clearCompare() {
    set((s) => ({ ...s, compare: [] }))
  },

  viewed(id: string) {
    if (getSnapshot().recentlyViewed[0] === id) return
    set((s) => ({
      ...s,
      recentlyViewed: [id, ...s.recentlyViewed.filter((x) => x !== id)].slice(0, 12),
    }))
  },

  /** POST /me/saved-searches */
  saveSearch(name: string, filters: SearchFilters) {
    set((s) => ({
      ...s,
      savedSearches: [
        {
          id: uid("SS"),
          name,
          filters,
          alerts: true,
          frequency: "daily",
          createdAt: new Date().toISOString(),
          newMatches: 0,
        },
        ...s.savedSearches,
      ],
    }))
  },
  updateSavedSearch(id: string, patch: Partial<SavedSearch>) {
    set((s) => ({
      ...s,
      savedSearches: s.savedSearches.map((x) => (x.id === id ? { ...x, ...patch } : x)),
    }))
  },
  removeSavedSearch(id: string) {
    set((s) => ({ ...s, savedSearches: s.savedSearches.filter((x) => x.id !== id) }))
  },

  /** POST /enquiries */
  sendEnquiry(input: Pick<Enquiry, "propertyId" | "message" | "purpose">): Enquiry {
    const enquiry: Enquiry = {
      ...input,
      id: uid("ENQ"),
      createdAt: new Date().toISOString(),
      status: "Sent",
    }
    set((s) =>
      notify(
        { ...s, enquiries: [enquiry, ...s.enquiries] },
        {
          kind: "enquiry",
          title: "Enquiry sent",
          body: `Your enquiry ${enquiry.id} was sent. Sellers usually respond within 24 hours.`,
          href: "/dashboard/enquiries",
        }
      )
    )
    return enquiry
  },

  /** POST /site-visits */
  requestVisit(input: Omit<SiteVisit, "id" | "status" | "createdAt">): SiteVisit {
    const visit: SiteVisit = {
      ...input,
      id: uid("VIS"),
      status: "Requested",
      createdAt: new Date().toISOString(),
    }
    set((s) =>
      notify(
        { ...s, visits: [visit, ...s.visits] },
        {
          kind: "visit",
          title: "Site visit requested",
          body: `We've asked the seller to confirm your ${input.mode.toLowerCase()} on ${new Date(input.date).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}.`,
          href: "/dashboard/site-visits",
        }
      )
    )
    return visit
  },
  cancelVisit(id: string) {
    set((s) => ({
      ...s,
      visits: s.visits.map((v) => (v.id === id ? { ...v, status: "Cancelled" } : v)),
    }))
  },

  markRead(id: string) {
    set((s) => ({
      ...s,
      notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }))
  },
  markAllRead() {
    set((s) => ({
      ...s,
      notifications: s.notifications.map((n) => ({ ...n, read: true })),
    }))
  },
  clearNotifications() {
    set((s) => ({ ...s, notifications: [] }))
  },
}
