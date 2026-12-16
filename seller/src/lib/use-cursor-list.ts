/**
 * Cursor-paginated lists. The server returns `{ items, nextCursor }`; the hook
 * keeps the pages loaded so far, starts again from the first page whenever the
 * path or a filter changes, and applies writes made elsewhere in the panel
 * (see `onChange` in the store) to the rows already on screen.
 */
import { useCallback, useEffect, useEffectEvent, useState } from "react"

import { api } from "./api"
import { errorMessage, onChange, type Change, type Topic } from "./store"
import { toastError } from "./toast-error"

export interface Page<T> {
  items: T[]
  nextCursor: string | null
}

export type Params = Record<string, string | number | boolean | null | undefined>

/** A stable query string: empty values are dropped and keys sorted. */
export function toQuery(params: Params) {
  const q = new URLSearchParams()
  for (const k of Object.keys(params).sort()) {
    const v = params[k]
    if (v === undefined || v === null || v === "" || v === false) continue
    q.set(k, v === true ? "1" : String(v))
  }
  return q.toString()
}

export interface CursorList<T> {
  items: T[]
  /** True until the first page for the current filters has arrived. */
  loading: boolean
  loadingMore: boolean
  error: string | null
  hasMore: boolean
  loadMore: () => void
  /** Reads the list again from the first page. */
  reload: () => void
  /** Replaces a loaded row, or puts a new one first. */
  upsert: (item: T) => void
  remove: (id: string) => void
}

interface State<T> {
  key: string
  items: T[]
  nextCursor: string | null
  error: string | null
}

export function useCursorList<T extends { id: string }>(
  path: string,
  params: Params = {},
  options: {
    limit?: number
    /** Writes on this topic update the loaded rows. */
    topic?: Topic
    /** Whether a changed row still belongs under the current filters; one that doesn't is dropped. */
    keep?: (item: T) => boolean
    /** Whether a new row goes first in this list. Without it new rows wait for the next read. */
    prepend?: (item: T) => boolean
    enabled?: boolean
  } = {}
): CursorList<T> {
  const { limit = 20, topic, keep, prepend, enabled = true } = options
  const query = toQuery({ ...params, limit })
  const [version, setVersion] = useState(0)
  const key = `${path}?${query}#${version}`
  const [state, setState] = useState<State<T>>({ key: "", items: [], nextCursor: null, error: null })
  const [loadingMore, setLoadingMore] = useState(false)

  useEffect(() => {
    if (!enabled) return
    let live = true
    api<Page<T>>("GET", `${path}?${query}`).then(
      (page) => {
        if (live) setState({ key, items: page.items, nextCursor: page.nextCursor, error: null })
      },
      (error) => {
        if (live) setState({ key, items: [], nextCursor: null, error: errorMessage(error) })
      }
    )
    return () => {
      live = false
    }
  }, [path, query, key, enabled])

  const loadMore = useCallback(() => {
    const cursor = state.nextCursor
    if (!cursor || loadingMore || state.key !== key) return
    setLoadingMore(true)
    api<Page<T>>("GET", `${path}?${toQuery({ ...Object.fromEntries(new URLSearchParams(query)), cursor })}`)
      .then((page) =>
        setState((s) => {
          if (s.key !== key) return s
          // A row written since the first page can be read twice; keep the copy on screen.
          const seen = new Set(s.items.map((x) => x.id))
          return { ...s, items: [...s.items, ...page.items.filter((x) => !seen.has(x.id))], nextCursor: page.nextCursor }
        })
      )
      .catch(toastError)
      .finally(() => setLoadingMore(false))
  }, [state.nextCursor, state.key, loadingMore, key, path, query])

  const upsert = useCallback(
    (item: T) =>
      setState((s) => {
        const at = s.items.findIndex((x) => x.id === item.id)
        if (at >= 0) {
          if (keep && !keep(item)) return { ...s, items: s.items.filter((x) => x.id !== item.id) }
          const items = s.items.slice()
          items[at] = item
          return { ...s, items }
        }
        return prepend?.(item) ? { ...s, items: [item, ...s.items] } : s
      }),
    [keep, prepend]
  )

  const remove = useCallback((id: string) => setState((s) => ({ ...s, items: s.items.filter((x) => x.id !== id) })), [])

  const reload = useCallback(() => setVersion((v) => v + 1), [])

  const apply = useEffectEvent((change: Change) => {
    if (change.type === "upsert") {
      const item = change.item as T
      // Rows not on screen are only added when new; an edit to one is the next read's business.
      if (change.created || state.items.some((x) => x.id === item.id)) upsert(item)
    } else if (change.type === "remove") remove(change.id)
    else if (change.type === "map") setState((s) => ({ ...s, items: s.items.map((x) => change.map(x) as T) }))
    else reload()
  })

  useEffect(() => {
    if (!topic || !enabled) return
    return onChange(topic, apply)
  }, [topic, enabled])

  return {
    items: enabled ? state.items : [],
    loading: enabled && state.key !== key,
    loadingMore,
    error: state.key === key ? state.error : null,
    hasMore: enabled && state.key === key && state.nextCursor !== null,
    loadMore,
    reload,
    upsert,
    remove,
  }
}

/** One record by path, refreshed by writes on `topic`. Null path reads nothing. */
export function useRecord<T extends { id: string }>(path: string | null, topic?: Topic) {
  const [state, setState] = useState<{ path: string | null; data: T | null; error: string | null }>({ path: null, data: null, error: null })

  useEffect(() => {
    if (!path) return
    let live = true
    api<T>("GET", path).then(
      (data) => {
        if (live) setState({ path, data, error: null })
      },
      (error) => {
        if (live) setState({ path, data: null, error: errorMessage(error) })
      }
    )
    return () => {
      live = false
    }
  }, [path])

  const apply = useEffectEvent((change: Change) => {
    setState((s) => {
      if (!s.data) return s
      if (change.type === "upsert" && change.item.id === s.data.id) return { ...s, data: change.item as T }
      if (change.type === "remove" && change.id === s.data.id) return { ...s, data: null, error: "It may have been removed." }
      if (change.type === "map") return { ...s, data: change.map(s.data) as T }
      return s
    })
  })

  useEffect(() => {
    if (!topic || !path) return
    return onChange(topic, apply)
  }, [topic, path])

  const current = path !== null && state.path === path
  return {
    data: current ? state.data : null,
    loading: path !== null && !current,
    error: current ? state.error : null,
    set: (data: T) => setState({ path, data, error: null }),
  }
}

/** A GET read again whenever `path` changes or a write lands on `topic`. Null path reads nothing. */
export function useFetch<T>(path: string | null, topic?: Topic) {
  const [version, setVersion] = useState(0)
  const key = path === null ? null : `${path}#${version}`
  const [state, setState] = useState<{ key: string | null; data: T | null; error: string | null }>({ key: null, data: null, error: null })

  useEffect(() => {
    if (path === null) return
    let live = true
    api<T>("GET", path).then(
      (data) => {
        if (live) setState({ key, data, error: null })
      },
      (error) => {
        if (live) setState((s) => ({ key, data: s.data, error: errorMessage(error) }))
      }
    )
    return () => {
      live = false
    }
  }, [path, key])

  useEffect(() => {
    if (!topic || path === null) return
    return onChange(topic, () => setVersion((v) => v + 1))
  }, [topic, path])

  return {
    /** The last answer, kept while a newer read is on its way. */
    data: path === null ? null : state.data,
    loading: path !== null && state.key !== key,
    error: state.key === key ? state.error : null,
    reload: () => setVersion((v) => v + 1),
  }
}

/** `value`, once it has stopped changing for `ms`. */
export function useDebounced<T>(value: T, ms = 250) {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return settled
}

/** Every page of a list, for an export the seller asked for. Stops at `max` rows. */
export async function fetchAll<T>(path: string, params: Params, max = 5000) {
  const out: T[] = []
  let cursor: string | null = null
  do {
    const page: Page<T> = await api<Page<T>>("GET", `${path}?${toQuery({ ...params, limit: 100, cursor })}`)
    out.push(...page.items)
    cursor = page.nextCursor
  } while (cursor && out.length < max)
  return out
}
