import { useEffect, useState } from "react"

import { api } from "./api"
import { toastError } from "./toast-error"
import type { DailyPoint } from "./types"

/** Daily traffic for one listing, or all of them, over the last `days` days. */
export function useAnalytics(days: number, listingId?: string) {
  const [data, setData] = useState<{ series: DailyPoint[]; shortlists: number }>({ series: [], shortlists: 0 })

  useEffect(() => {
    let stale = false
    const query = new URLSearchParams({ days: String(days), ...(listingId ? { listingId } : {}) })
    api<{ series: DailyPoint[]; shortlists: number }>("GET", `/seller/analytics?${query}`).then(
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
