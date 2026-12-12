"use client"

/**
 * Listings looked up by id on the client: the compare tray, recently viewed,
 * shortlist, enquiries and visits all hold ids. Each id is fetched once.
 */
import { useEffect, useMemo, useSyncExternalStore } from "react"

import { getPropertiesByIds } from "./api"
import type { Property } from "./types"

const cache = new Map<string, Property>()
/** Ids the server has no listing for (deleted, or never existed). */
const unknown = new Set<string>()
const pending = new Set<string>()
const listeners = new Set<() => void>()
let version = 0

function changed() {
  version++
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function load(ids: string[]) {
  const wanted = ids.filter((id) => !cache.has(id) && !unknown.has(id) && !pending.has(id))
  if (!wanted.length) return
  const valid = wanted.filter((id) => UUID.test(id))
  wanted.filter((id) => !UUID.test(id)).forEach((id) => unknown.add(id))
  valid.forEach((id) => pending.add(id))
  try {
    const found = valid.length ? await getPropertiesByIds(valid) : []
    found.forEach((p) => cache.set(p.id, p))
    valid.filter((id) => !cache.has(id)).forEach((id) => unknown.add(id))
  } catch {
    // Left out of `unknown` so the next render that needs them tries again.
  } finally {
    valid.forEach((id) => pending.delete(id))
    changed()
  }
}

/** Remember listings a page already has, so lookups by id need no request. */
export function primeProperties(list: Property[]) {
  let added = false
  for (const p of list) {
    if (cache.get(p.id) !== p) {
      cache.set(p.id, p)
      added = true
    }
  }
  if (added) changed()
}

/** Resolves ids to listings, in order. `loading` is true until every id is settled. */
export function useProperties(ids: string[]): { items: Property[]; byId: (id: string) => Property | undefined; loading: boolean } {
  const key = ids.join(",")
  const seen = useSyncExternalStore(subscribe, () => version, () => 0)

  useEffect(() => {
    void load(key ? key.split(",") : [])
  }, [key])

  return useMemo(() => {
    const list = key ? key.split(",") : []
    return {
      items: list.flatMap((id) => cache.get(id) ?? []),
      byId: (id: string) => cache.get(id),
      loading: list.some((id) => !cache.has(id) && !unknown.has(id)),
    }
    // `seen` changes whenever the cache does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, seen])
}
