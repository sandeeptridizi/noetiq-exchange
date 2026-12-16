"use client"

/**
 * A list read from the API a page at a time with cursors ("load more"). The
 * first page is fetched again whenever `key` changes, so pass a key that
 * stands for every filter `fetchPage` uses.
 */
import { useCallback, useEffect, useRef, useState } from "react"

import { errorMessage } from "@/lib/http"
import type { CursorPage } from "@/lib/types"

interface Loaded<T> {
  /** The request this answers: the key plus a reload counter. */
  request: string
  items: T[]
  nextCursor: string | null
  error?: string
}

export interface CursorList<T> {
  items: T[]
  /** True until the first page for the current key arrives (earlier items stay meanwhile). */
  loading: boolean
  /** True once any page has arrived, for any key. */
  ready: boolean
  loadingMore: boolean
  /** Why the first page failed to load. */
  error?: string
  hasMore: boolean
  /** Appends the next page. Rejects if it fails, leaving the list as it was. */
  loadMore: () => Promise<void>
  /** Fetches the first page again. */
  reload: () => void
  /** Replaces the item with the same id, or adds it at the top. */
  upsert: (item: T) => void
  remove: (id: string) => void
  /** Rewrites every loaded item, e.g. to mark them all read. */
  update: (fn: (item: T) => T) => void
}

export function useCursorList<T extends { id: string }>(
  key: string,
  fetchPage: (cursor: string | null) => Promise<CursorPage<T>>
): CursorList<T> {
  // The latest fetcher, so callers can pass an inline function.
  const fetcher = useRef(fetchPage)
  useEffect(() => {
    fetcher.current = fetchPage
  })

  const [attempt, setAttempt] = useState(0)
  const request = `${attempt}:${key}`
  const [loaded, setLoaded] = useState<Loaded<T> | null>(null)
  const [loadingMore, setLoadingMore] = useState(false)

  useEffect(() => {
    let stale = false
    fetcher
      .current(null)
      .then((page) => {
        if (!stale) setLoaded({ request, items: page.items, nextCursor: page.nextCursor })
      })
      .catch((error) => {
        if (!stale) setLoaded({ request, items: [], nextCursor: null, error: errorMessage(error) })
      })
    return () => {
      stale = true
    }
  }, [request])

  const loading = loaded?.request !== request
  const cursor = loading ? null : (loaded?.nextCursor ?? null)

  const loadMore = useCallback(async () => {
    if (!cursor || loadingMore) return
    setLoadingMore(true)
    try {
      const page = await fetcher.current(cursor)
      setLoaded((current) => {
        if (!current || current.request !== request) return current
        // A row can be seen twice if it changed while the buyer paged; show it once.
        const seen = new Set(current.items.map((item) => item.id))
        return {
          ...current,
          items: [...current.items, ...page.items.filter((item) => !seen.has(item.id))],
          nextCursor: page.nextCursor,
        }
      })
    } finally {
      setLoadingMore(false)
    }
  }, [cursor, loadingMore, request])

  const reload = useCallback(() => setAttempt((n) => n + 1), [])

  const edit = useCallback((fn: (items: T[]) => T[]) => {
    setLoaded((current) => current && { ...current, items: fn(current.items) })
  }, [])

  const upsert = useCallback(
    (item: T) =>
      edit((items) =>
        items.some((x) => x.id === item.id) ? items.map((x) => (x.id === item.id ? item : x)) : [item, ...items]
      ),
    [edit]
  )
  const remove = useCallback((id: string) => edit((items) => items.filter((x) => x.id !== id)), [edit])
  const update = useCallback((fn: (item: T) => T) => edit((items) => items.map(fn)), [edit])

  return {
    items: loaded?.items ?? [],
    loading,
    ready: loaded !== null,
    loadingMore,
    error: loading ? undefined : loaded?.error,
    hasMore: !!cursor,
    loadMore,
    reload,
    upsert,
    remove,
    update,
  }
}
