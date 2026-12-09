"use client"

import Link from "next/link"
import { GitCompareArrowsIcon, HeartIcon } from "lucide-react"

import { ctaClass, EmptyState, PageTitle } from "@/components/dashboard/dashboard-shell"
import { PropertyCard } from "@/components/property/property-card"
import { toast } from "@/components/ui/toast"
import { getPropertySync } from "@/lib/api"
import { buyer, MAX_COMPARE, useBuyer } from "@/lib/store"

export default function ShortlistPage() {
  const { shortlist, compare } = useBuyer()
  const items = shortlist.map(getPropertySync).filter((p) => p != null)

  return (
    <>
      <PageTitle
        title="Shortlisted properties"
        description={`${items.length} saved ${items.length === 1 ? "property" : "properties"}`}
        action={
          items.length > 1 && (
            <button
              type="button"
              onClick={() => {
                let added = 0
                for (const p of items) {
                  if (compare.length + added >= MAX_COMPARE) break
                  if (!compare.includes(p.id) && buyer.toggleCompare(p.id) === "added") added++
                }
                toast.add({
                  title: added ? `Added ${added} to compare` : "Compare list is full",
                  description: added ? undefined : `You can compare up to ${MAX_COMPARE} properties.`,
                  type: added ? "success" : "warning",
                })
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border bg-card px-4 text-sm font-semibold hover:bg-muted"
            >
              <GitCompareArrowsIcon className="size-4" /> Compare shortlist
            </button>
          )
        }
      />
      {items.length === 0 ? (
        <EmptyState
          icon={HeartIcon}
          title="No shortlisted properties yet"
          body="Tap the heart on any listing to save it here and get alerted about price changes."
          action={<Link href="/search" className={ctaClass}>Explore properties</Link>}
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((p) => (
            <PropertyCard key={p.id} property={p} />
          ))}
        </div>
      )}
    </>
  )
}
