"use client"

/**
 * Buyer state. The session, shortlist, saved searches and the dashboard's
 * counters come from the API; the chosen city, compare list and recently viewed
 * stay in this browser, as does a guest's shortlist until they log in (it is
 * then merged into their account). Enquiries, site visits and notifications are
 * not held here: each page reads them a page at a time (hooks/use-cursor-list).
 */
import { useSyncExternalStore } from "react"

import {
  type ApiBuyer,
  type ApiEnquiry,
  type ApiSavedSearch,
  type ApiVisit,
  BUYER_TYPE_API,
  getAccountSummary,
  PURPOSE_API,
  recordView,
  toApiFilters,
  toBuyer,
  toEnquiry,
  toSavedSearch,
  toVisit,
  VISIT_MODE_API,
} from "./api"
import { api, refreshSession, setAccessToken, setSignedOutHandler, type SessionResponse } from "./http"
import type {
  AccountSummary,
  AppNotification,
  BuyerUser,
  Category,
  Enquiry,
  SavedSearch,
  SearchFilters,
  SiteVisit,
} from "./types"

export const MAX_COMPARE = 4

export interface BuyerState {
  /** "loading" until we know whether this browser has a session. */
  status: "loading" | "ready"
  user: BuyerUser | null
  city: string
  shortlist: string[]
  compare: string[]
  recentlyViewed: string[]
  savedSearches: SavedSearch[]
  /** Enquiry, visit and unread counts; null until first loaded. */
  summary: AccountSummary | null
}

/** What survives a reload without the server. */
interface Local {
  city: string
  compare: string[]
  recentlyViewed: string[]
  guestShortlist: string[]
  /** Set while logged in, so anonymous visitors never trigger a refresh call. */
  signedIn: boolean
}

const LOCAL: Local = { city: "Hyderabad", compare: [], recentlyViewed: [], guestShortlist: [], signedIn: false }

const INITIAL: BuyerState = {
  status: "loading",
  user: null,
  city: LOCAL.city,
  shortlist: [],
  compare: [],
  recentlyViewed: [],
  savedSearches: [],
  summary: null,
}

const KEY = "noetiq-buyer-v2"
let local: Local = LOCAL
let state: BuyerState = INITIAL
let booted = false
const listeners = new Set<() => void>()

function readLocal(): Local {
  try {
    const raw = window.localStorage.getItem(KEY)
    return raw ? { ...LOCAL, ...JSON.parse(raw) } : LOCAL
  } catch {
    return LOCAL
  }
}

function emit(next: BuyerState) {
  state = next
  listeners.forEach((l) => l())
}

const set = (patch: Partial<BuyerState>) => emit({ ...state, ...patch })

function setLocal(patch: Partial<Local>) {
  local = { ...local, ...patch }
  try {
    window.localStorage.setItem(KEY, JSON.stringify(local))
  } catch {
    /* storage full or disabled: keep in memory */
  }
  const { city, compare, recentlyViewed, guestShortlist } = local
  emit({ ...state, city, compare, recentlyViewed, ...(state.user ? {} : { shortlist: guestShortlist }) })
}

const EMPTY_ACCOUNT = { user: null, savedSearches: [], summary: null }

function signedOut() {
  setAccessToken(null)
  emit({ ...state, ...EMPTY_ACCOUNT, status: "ready", shortlist: local.guestShortlist })
  setLocal({ signedIn: false })
}

/** Loads the shortlist, saved searches and counters. Each fails on its own, keeping the last copy. */
async function loadAccount() {
  const keep = <T,>(request: Promise<T>) => request.catch(() => undefined)
  const [shortlist, searches, summary] = await Promise.all([
    keep(api<string[]>("GET", "/buyer/shortlist")),
    keep(api<ApiSavedSearch[]>("GET", "/buyer/saved-searches")),
    keep(getAccountSummary()),
  ])
  if (!state.user) return
  set({
    ...(shortlist ? { shortlist } : {}),
    ...(searches ? { savedSearches: searches.map(toSavedSearch) } : {}),
    ...(summary ? { summary } : {}),
  })
}

/** Re-reads the counters after something changed them. */
async function loadSummary() {
  const summary = await getAccountSummary().catch(() => undefined)
  if (summary && state.user) set({ summary })
}

async function adopt(session: SessionResponse<ApiBuyer>) {
  setAccessToken(session.accessToken)
  const user = toBuyer(session.buyer)
  const guest = local.guestShortlist
  emit({ ...state, status: "ready", user, shortlist: guest })
  setLocal({ signedIn: true, guestShortlist: [], ...(user.city ? { city: user.city } : {}) })
  if (guest.length) await api("POST", "/buyer/shortlist/merge", { ids: guest }).catch(() => {})
  await loadAccount()
}

function boot() {
  if (booted || typeof window === "undefined") return
  booted = true
  local = readLocal()
  const { city, compare, recentlyViewed, guestShortlist, signedIn } = local
  state = { ...INITIAL, status: signedIn ? "loading" : "ready", city, compare, recentlyViewed, shortlist: guestShortlist }
  setSignedOutHandler(signedOut)
  if (signedIn) {
    refreshSession<ApiBuyer>()
      .then((session) => (session ? adopt(session) : signedOut()))
      // Offline or the API is down: show the site as a guest rather than a spinner.
      .catch(() => set({ status: "ready" }))
  }
}

function subscribe(listener: () => void) {
  boot()
  listeners.add(listener)
  // Compare list and city follow changes made in another tab.
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return
    const next = readLocal()
    if (next.signedIn !== local.signedIn) return window.location.reload()
    local = next
    const { city, compare, recentlyViewed, guestShortlist } = next
    emit({ ...state, city, compare, recentlyViewed, ...(state.user ? {} : { shortlist: guestShortlist }) })
  }
  window.addEventListener("storage", onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener("storage", onStorage)
  }
}

function getSnapshot() {
  boot()
  return state
}

export function useBuyer(): BuyerState {
  return useSyncExternalStore(subscribe, getSnapshot, () => INITIAL)
}

const noop = () => () => {}

/** False during SSR and hydration, true once client state is readable. */
export function useHydrated(): boolean {
  return useSyncExternalStore(noop, () => true, () => false)
}

const viewedThisVisit = new Set<string>()

/** Local calendar day as YYYY-MM-DD (toISOString would shift it across midnight in IST). */
function dayOf(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export interface RegisterInput {
  phone: string
  code: string
  name: string
  email: string
  city: string
  buyerType: BuyerUser["buyerType"]
  interests: Category[]
}

export interface EnquiryInput {
  propertyId: string
  name: string
  phone: string
  email: string
  message: string
  purpose: Enquiry["purpose"]
}

export interface VisitInput {
  propertyId: string
  /** The chosen day (any time on it, local). */
  date: Date
  /** A window such as "11:00 AM – 12:00 PM". */
  slot: string
  mode: SiteVisit["mode"]
  attendees: number
  notes?: string
}

/** Every action calls one endpoint and rejects with ApiError on failure. */
export const buyer = {
  // -- Session ---------------------------------------------------------------
  /** POST /auth/buyer/otp/request. In development the code comes back for display. */
  async requestOtp(phone: string, purpose: "login" | "register") {
    const { devCode } = await api<{ devCode?: string }>("POST", "/auth/buyer/otp/request", { phone, purpose })
    return devCode
  },
  /** POST /auth/buyer/otp/verify */
  async loginWithOtp(phone: string, code: string) {
    await adopt(await api<SessionResponse<ApiBuyer>>("POST", "/auth/buyer/otp/verify", { phone, code }))
  },
  /** POST /auth/buyer/login */
  async loginWithPassword(email: string, password: string) {
    await adopt(await api<SessionResponse<ApiBuyer>>("POST", "/auth/buyer/login", { email, password }))
  },
  /** POST /auth/buyer/register */
  async register(input: RegisterInput) {
    await adopt(
      await api<SessionResponse<ApiBuyer>>("POST", "/auth/buyer/register", {
        ...input,
        buyerType: BUYER_TYPE_API[input.buyerType],
      })
    )
  },
  /** POST /auth/buyer/logout */
  async logout() {
    await api("POST", "/auth/buyer/logout").catch(() => {})
    signedOut()
  },
  /** Re-reads the account, e.g. when the dashboard opens, to pick up seller replies. */
  refresh() {
    return state.user ? loadAccount() : Promise.resolve()
  },
  /** Re-reads only the counters. */
  refreshSummary() {
    return state.user ? loadSummary() : Promise.resolve()
  },

  // -- Profile ---------------------------------------------------------------
  /** PATCH /buyer/me */
  async updateProfile(patch: Partial<BuyerUser>) {
    const { buyerType, company, budgetMin, budgetMax, ...rest } = patch
    const body = {
      name: rest.name,
      email: rest.email,
      city: rest.city,
      interests: rest.interests,
      notifyEmail: rest.notifyEmail,
      notifySms: rest.notifySms,
      notifyWhatsapp: rest.notifyWhatsapp,
      ...(buyerType ? { buyerType: BUYER_TYPE_API[buyerType] } : {}),
      // null clears a value; undefined leaves it alone.
      ...("company" in patch ? { company: company ?? null } : {}),
      ...("budgetMin" in patch ? { budgetMin: budgetMin ?? null } : {}),
      ...("budgetMax" in patch ? { budgetMax: budgetMax ?? null } : {}),
    }
    const user = toBuyer(await api<ApiBuyer>("PATCH", "/buyer/me", body))
    set({ user })
    if (user.city) setLocal({ city: user.city })
    return user
  },
  /** PUT /buyer/me/password */
  async changePassword(current: string | undefined, next: string) {
    await api("PUT", "/buyer/me/password", { current: current || undefined, next })
    if (state.user) set({ user: { ...state.user, hasPassword: true } })
  },

  setCity(city: string) {
    setLocal({ city })
  },

  // -- Shortlist -------------------------------------------------------------
  /** PUT|DELETE /buyer/shortlist/:id. Resolves to true when now shortlisted. */
  async toggleShortlist(id: string): Promise<boolean> {
    const on = !state.shortlist.includes(id)
    const next = on ? [id, ...state.shortlist] : state.shortlist.filter((x) => x !== id)
    if (!state.user) {
      setLocal({ guestShortlist: next })
      return on
    }
    const before = state.shortlist
    set({ shortlist: next }) // shown at once, undone if the server refuses
    try {
      set({ shortlist: await api<string[]>(on ? "PUT" : "DELETE", `/buyer/shortlist/${id}`) })
      return on
    } catch (error) {
      set({ shortlist: before })
      throw error
    }
  },

  // -- Compare & history (this browser only) ----------------------------------
  /** Returns "added" | "removed" | "full". */
  toggleCompare(id: string): "added" | "removed" | "full" {
    if (local.compare.includes(id)) {
      setLocal({ compare: local.compare.filter((x) => x !== id) })
      return "removed"
    }
    if (local.compare.length >= MAX_COMPARE) return "full"
    setLocal({ compare: [...local.compare, id] })
    return "added"
  },
  clearCompare() {
    setLocal({ compare: [] })
  },
  /** Remembers the listing locally and counts the view once per page load. */
  viewed(id: string) {
    boot()
    if (!viewedThisVisit.has(id)) {
      viewedThisVisit.add(id)
      void recordView(id)
    }
    if (local.recentlyViewed[0] === id) return
    setLocal({ recentlyViewed: [id, ...local.recentlyViewed.filter((x) => x !== id)].slice(0, 12) })
  },

  // -- Saved searches --------------------------------------------------------
  /** POST /buyer/saved-searches */
  async saveSearch(name: string, filters: SearchFilters) {
    const created = await api<ApiSavedSearch>("POST", "/buyer/saved-searches", { name, filters: toApiFilters(filters) })
    set({ savedSearches: [toSavedSearch(created), ...state.savedSearches] })
  },
  /** PATCH /buyer/saved-searches/:id. `seen` clears the "new matches" count. */
  async updateSavedSearch(id: string, patch: { alerts?: boolean; frequency?: SavedSearch["frequency"]; seen?: true }) {
    const updated = toSavedSearch(await api<ApiSavedSearch>("PATCH", `/buyer/saved-searches/${id}`, patch))
    set({ savedSearches: state.savedSearches.map((x) => (x.id === id ? updated : x)) })
  },
  /** DELETE /buyer/saved-searches/:id */
  async removeSavedSearch(id: string) {
    await api("DELETE", `/buyer/saved-searches/${id}`)
    set({ savedSearches: state.savedSearches.filter((x) => x.id !== id) })
  },

  // -- Enquiries & visits ----------------------------------------------------
  /** POST /public/enquiries. Guests can enquire; only a logged-in buyer's is tracked. */
  async sendEnquiry(input: EnquiryInput): Promise<Enquiry> {
    const enquiry = toEnquiry(
      await api<ApiEnquiry>("POST", "/public/enquiries", { ...input, purpose: PURPOSE_API[input.purpose] })
    )
    if (state.user) void loadSummary()
    return enquiry
  },
  /** POST /buyer/site-visits */
  async requestVisit(input: VisitInput): Promise<SiteVisit> {
    const visit = toVisit(
      await api<ApiVisit>("POST", "/buyer/site-visits", {
        propertyId: input.propertyId,
        date: dayOf(input.date),
        slot: input.slot.split(" – ")[0],
        mode: VISIT_MODE_API[input.mode],
        attendees: input.attendees,
        notes: input.notes,
      })
    )
    void loadSummary()
    return visit
  },
  /** POST /buyer/site-visits/:id/cancel. Resolves to the visit as it is now. */
  async cancelVisit(id: string): Promise<SiteVisit> {
    const updated = toVisit(await api<ApiVisit>("POST", `/buyer/site-visits/${id}/cancel`))
    void loadSummary()
    return updated
  },

  // -- Notifications ---------------------------------------------------------
  /** POST /buyer/notifications/read. The unread count drops at once. */
  async markRead(notification: AppNotification) {
    if (notification.read) return
    if (state.summary) {
      const unread = Math.max(0, state.summary.notifications.unread - 1)
      set({ summary: { ...state.summary, notifications: { unread } } })
    }
    await api("POST", "/buyer/notifications/read", { ids: [notification.id] }).catch(() => {})
    void loadSummary()
  },
  /** POST /buyer/notifications/read with no ids: every notification. */
  async markAllRead() {
    await api("POST", "/buyer/notifications/read", {})
    if (state.summary) set({ summary: { ...state.summary, notifications: { unread: 0 } } })
  },
}
