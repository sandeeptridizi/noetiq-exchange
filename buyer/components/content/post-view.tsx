"use client"

import { useEffect } from "react"

import { recordPostView } from "@/lib/api"

const counted = new Set<string>()

/** Counts one read per article per visit to the site. */
export function RecordPostView({ slug }: { slug: string }) {
  useEffect(() => {
    if (counted.has(slug)) return
    counted.add(slug)
    void recordPostView(slug)
  }, [slug])
  return null
}
