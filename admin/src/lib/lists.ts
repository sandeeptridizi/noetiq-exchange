/**
 * Server-paginated lists. Every large collection (sellers, listings, leads,
 * payments, …) is read a page at a time with a cursor: the API answers
 * `{ items, nextCursor, total? }`, where `total` comes with the first page
 * only, and filters and search run on the server. Nothing loads a whole table.
 *
 * Writes still go through `admin.*` in the store. When one changes a row, the
 * store announces it here: a mounted table puts the new copy in place at once,
 * then re-reads its current page so filters, order and counts catch up.
 */
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"

import { api, ApiError, errorMessage } from "./http"

export type ListKey =
  | "sellers"
  | "buyers"
  | "listings"
  | "leads"
  | "visits"
  | "subscriptions"
  | "coupons"
  | "payments"
  | "invoices"
  | "campaigns"
  | "posts"
  | "messages"
  | "broadcasts"
  | "audit"

export interface CursorPage<T> {
  items: T[]
  nextCursor: string | null
  /** Rows matching the filters; sent with the first page only. */
  total?: number
}

type Row = { id: string }
export type ListParams = Record<string, string | number | boolean | null | undefined>

/* ---------------- Change announcements ---------------- */

type RowEvent = { kind: "put"; row: Row } | { kind: "drop"; id: string } | { kind: "touch" }
const versions = new Map<ListKey, number>()
const listeners = new Map<ListKey, Set<(e: RowEvent) => void>>()
const versionListeners = new Set<() => void>()

function announce(key: ListKey, event: RowEvent) {
  versions.set(key, (versions.get(key) ?? 0) + 1)
  listeners.get(key)?.forEach((l) => l(event))
  versionListeners.forEach((l) => l())
}

/** A row of `key` was created or changed on the server; `row` is the server's copy. */
export const rowChanged = (key: ListKey, row: Row) => announce(key, { kind: "put", row })
/** A row of `key` was deleted. */
export const rowDropped = (key: ListKey, id: string) => announce(key, { kind: "drop", id })
/** Rows of `key` changed in ways we have no copy of (a side effect on the server): re-read. */
export const listTouched = (key: ListKey) => announce(key, { kind: "touch" })

function onRowEvent(key: ListKey, listener: (e: RowEvent) => void) {
  const set = listeners.get(key) ?? new Set()
  set.add(listener)
  listeners.set(key, set)
  return () => void set.delete(listener)
}

/** Increments whenever a row of any of `keys` changes; use it as a dependency to re-read derived data. */
export function useListVersion(...keys: ListKey[]): number {
  const read = () => keys.reduce((a, k) => a + (versions.get(k) ?? 0), 0)
  return useSyncExternalStore(
    (l) => {
      versionListeners.add(l)
      return () => void versionListeners.delete(l)
    },
    read,
    read
  )
}

/* ---------------- Fetching ---------------- */

export function withQuery(path: string, params: ListParams = {}) {
  const query = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "" || v === false || v === "all") continue
    query.set(k, v === true ? "1" : String(v))
  }
  return query.size ? `${path}?${query}` : path
}

/** Every row matching the filters, page by page: for CSV exports. Stops at `max` rows. */
export async function fetchAll<T>(path: string, params: ListParams = {}, max = 10_000): Promise<T[]> {
  const out: T[] = []
  let cursor: string | null = null
  do {
    const page: CursorPage<T> = await api<CursorPage<T>>("GET", withQuery(path, { ...params, limit: 100, cursor }))
    out.push(...page.items)
    cursor = page.nextCursor
  } while (cursor && out.length < max)
  return out
}

/** A GET whose result follows `deps` and the versions of `keys`. `path` null skips the request. */
export function useApi<T>(path: string | null, keys: ListKey[] = []) {
  const version = useListVersion(...keys)
  const [state, setState] = useState<{ path: string | null; data?: T; error?: string }>({ path: null })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!path) return
    let stale = false
    api<T>("GET", path)
      .then((data) => !stale && setState({ path, data }))
      .catch((e) => !stale && setState((s) => ({ path, data: s.path === path ? s.data : undefined, error: errorMessage(e) })))
    return () => {
      stale = true
    }
  }, [path, version, attempt])
  return {
    data: state.path === path ? state.data : undefined,
    error: state.path === path ? state.error : undefined,
    loading: !!path && state.path !== path,
    reload: () => setAttempt((n) => n + 1),
  }
}

/**
 * A server-paginated table: previous/next over cursors, with the filters in
 * `params` (search text is debounced). Changing any filter goes back to the
 * first page. Rows announced by the store are patched in, then the current
 * page is re-read.
 */
export function useCursorTable<T extends Row>(key: ListKey, path: string, params: ListParams = {}, options: { limit?: number; enabled?: boolean } = {}) {
  const { limit = 12, enabled = true } = options
  const debounced = useDebounced(params.q, 250)
  const query = useMemo(() => withQuery(path, { ...params, q: debounced, limit }), [path, debounced, limit, ...Object.entries(params).flat()]) // eslint-disable-line react-hooks/exhaustive-deps

  // cursors[i] reads page i (cursors[0] is null: the first page).
  const [view, setView] = useState<{
    query: string
    cursors: (string | null)[]
    rows: T[]
    next: string | null
    total: number
    error?: string
  } | null>(null)
  const [busy, setBusy] = useState(false)
  const request = useRef(0)

  const read = useCallback(
    async (cursors: (string | null)[], keepTotal?: number) => {
      const id = ++request.current
      setBusy(true)
      try {
        const cursor = cursors[cursors.length - 1] ?? null
        const page = await api<CursorPage<T>>("GET", cursor ? `${query}${query.includes("?") ? "&" : "?"}cursor=${encodeURIComponent(cursor)}` : query)
        if (id !== request.current) return
        // An empty page past the first (its rows were removed): step back one.
        if (!page.items.length && cursors.length > 1) return void read(cursors.slice(0, -1), keepTotal)
        setView({ query, cursors, rows: page.items, next: page.nextCursor, total: page.total ?? keepTotal ?? page.items.length })
      } catch (e) {
        if (id !== request.current) return
        // A cursor the server no longer accepts: start again from the first page.
        if (e instanceof ApiError && e.status === 400 && cursors.length > 1) return void read([null])
        setView((v) => ({ query, cursors, rows: v?.query === query ? v.rows : [], next: null, total: v?.query === query ? v.total : 0, error: errorMessage(e) }))
      } finally {
        if (id === request.current) setBusy(false)
      }
    },
    [query]
  )

  useEffect(() => {
    if (enabled) void read([null])
  }, [read, enabled])

  // Keep the latest view for the change listener without re-subscribing.
  const latest = useRef(view)
  latest.current = view
  useEffect(
    () =>
      onRowEvent(key, (e) => {
        const v = latest.current
        if (!v) return
        if (e.kind === "put") setView({ ...v, rows: v.rows.map((r) => (r.id === e.row.id ? (e.row as T) : r)) })
        if (e.kind === "drop") setView({ ...v, rows: v.rows.filter((r) => r.id !== e.id) })
        // The first page is re-read in full, so its total updates too.
        void read(v.cursors, v.cursors.length > 1 ? v.total : undefined)
      }),
    [key, read]
  )

  const current = view?.query === query ? view : null
  const page = current ? current.cursors.length : 1
  const rows = current?.rows ?? []
  const from = rows.length ? (page - 1) * limit + 1 : 0
  return {
    rows,
    /** True until the first page for these filters has arrived. */
    loading: enabled && !current,
    /** True while any page is being read. */
    busy,
    error: current?.error,
    page,
    limit,
    total: current?.total ?? 0,
    from,
    to: from ? from + rows.length - 1 : 0,
    hasPrev: page > 1,
    hasNext: !!current?.next,
    next: () => current?.next && void read([...current.cursors, current.next], current.total),
    prev: () => current && current.cursors.length > 1 && void read(current.cursors.slice(0, -1), current.total),
    reload: () => void read(current?.cursors ?? [null], current && current.cursors.length > 1 ? current.total : undefined),
    /** The query string the table reads (filters included), e.g. for an export of the same rows. */
    params: { ...params, q: debounced },
  }
}

export type CursorTable<T extends Row = Row> = ReturnType<typeof useCursorTable<T>>

/**
 * A row by id for a detail drawer opened from a link (`?id=`): the copy in
 * `rows` when the current page has it, else read from `${path}/${id}`.
 */
export function useRecord<T extends Row>(key: ListKey, path: string, id: string | null | undefined, rows: T[]) {
  const local = id ? rows.find((r) => r.id === id) : undefined
  const version = useListVersion(key)
  const [fetched, setFetched] = useState<{ id: string; row: T | null } | null>(null)
  useEffect(() => {
    if (!id || local) return
    let stale = false
    api<T>("GET", `${path}/${id}`)
      .then((row) => !stale && setFetched({ id, row }))
      .catch(() => !stale && setFetched({ id, row: null }))
    return () => {
      stale = true
    }
  }, [id, local, path, version])
  if (!id) return undefined
  return local ?? (fetched?.id === id ? (fetched.row ?? undefined) : undefined)
}

export function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}
