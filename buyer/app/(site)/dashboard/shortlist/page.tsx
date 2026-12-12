"use client"

import Link from "next/link"
import { TbGitCompare, TbHeart } from "react-icons/tb"

import { ctaClass, EmptyState, PageTitle } from "@/components/dashboard/dashboard-shell"
import { PropertyCard } from "@/components/property/property-card"
import { toast } from "@/components/ui/toast"
import { useProperties } from "@/lib/properties"
import { buyer, MAX_COMPARE, useBuyer } from "@/lib/store"

export default function ShortlistPage() {
  const { shortlist, compare } = useBuyer()
  const { items, loading } = useProperties(shortlist)

  return (
    <>
      <PageTitle
        title="Shortlisted properties"
        description={`${shortlist.length} saved ${shortlist.length === 1 ? "property" : "properties"}`}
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
              <TbGitCompare className="size-4" /> Compare shortlist
            </button>
          )
        }
      />
      {loading && items.length === 0 ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-label="Loading your shortlist">
          {shortlist.slice(0, 6).map((id) => (
            <div key={id} className="h-80 animate-pulse rounded-2xl border bg-muted/60" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={TbHeart}
          title="No shortlisted properties yet"
          body="Tap the heart on any listing to save it here and get alerted about price changes."
          action={<Link href="/search" className={ctaClass}>Explore properties</Link>}
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((p) => (
            <PropertyCard key={p.id} property={p} />
          ))}
        </div>
      )}
    </>
  )
}
