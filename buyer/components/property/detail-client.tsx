"use client"

import { useEffect } from "react"
import { Share2Icon } from "lucide-react"

import { CompareToggle } from "@/components/property/property-actions"
import { toast } from "@/components/ui/toast"
import { buyer } from "@/lib/store"

/** Records the view for "Continue browsing" and Recently viewed. */
export function RecordView({ id }: { id: string }) {
  useEffect(() => {
    buyer.viewed(id)
  }, [id])
  return null
}

export function ShareButton({ title }: { title: string }) {
  return (
    <button
      type="button"
      onClick={async () => {
        const url = window.location.href
        if (navigator.share) {
          await navigator.share({ title, url }).catch(() => {})
        } else {
          await navigator.clipboard.writeText(url)
          toast.add({ title: "Link copied", type: "success", timeout: 2000 })
        }
      }}
      className="inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium hover:bg-muted"
    >
      <Share2Icon className="size-4" /> Share
    </button>
  )
}

export function CompareChip({ id }: { id: string }) {
  return (
    <span className="inline-flex h-9 items-center rounded-full border px-3.5 hover:bg-muted">
      <CompareToggle id={id} className="text-sm text-foreground" />
    </span>
  )
}
