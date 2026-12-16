import { useEffect, useState } from "react"

import { api } from "./api"
import { toastError } from "./toast-error"
import type { Category, DailyPoint, LeadSource } from "./types"

export interface Analytics {
  series: DailyPoint[]
  shortlists: number
  /** Leads per source (for the listing, when one is chosen), most first. */
  sources: { source: LeadSource; count: number }[]
  /** Lifetime enquiries per property type, over listings that have been viewed. */
  byCategory: { category: Category; enquiries: number }[]
}

/** Daily traffic for one listing, or all of them, over the last `days` days. */
export function useAnalytics(days: number, listingId?: string) {
  const [data, setData] = useState<Analytics>({ series: [], shortlists: 0, sources: [], byCategory: [] })

  useEffect(() => {
    let stale = false
    const query = new URLSearchParams({ days: String(days), ...(listingId ? { listingId } : {}) })
    api<Analytics>("GET", `/seller/analytics?${query}`).then(
      (next) => {
        if (!stale) setData(next)
      },
      (error) => {
        if (!stale) toastError(error)
      }
    )
    return () => {
      stale = true
    }
  }, [days, listingId])

  return data
}
