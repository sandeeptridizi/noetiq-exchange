"use client"

import Link from "next/link"
import { TbBookmark, TbSearch, TbTrash } from "react-icons/tb"
// import { TbBell, TbBellOff } from "react-icons/tb" // for the hidden alerts controls

import { ctaClass, EmptyState, PageTitle } from "@/components/dashboard/dashboard-shell"
import { toast } from "@/components/ui/toast"
import { filtersToQuery } from "@/lib/api"
import { formatDate, searchTags } from "@/lib/format"
import { attempt } from "@/lib/feedback"
import { buyer, useBuyer } from "@/lib/store"
import type { SavedSearch } from "@/lib/types"
// import { cn } from "@/lib/utils" // for the hidden alerts controls

export default function SavedSearchesPage() {
  const { savedSearches } = useBuyer()

  return (
    <>
      <PageTitle
        title="Saved searches"
        description="Searches you saved, ready to run again."
        action={<Link href="/search" className={ctaClass}><TbSearch className="size-4" /> New search</Link>}
      />
      {savedSearches.length === 0 ? (
        <EmptyState
          icon={TbBookmark}
          title="No saved searches"
          body="Run a search and tap “Save search” to come back to it in one click."
          action={<Link href="/search" className={ctaClass}>Start searching</Link>}
        />
      ) : (
        <div className="space-y-4">
          {savedSearches.map((s) => (
            <SavedSearchCard key={s.id} s={s} />
          ))}
        </div>
      )}
    </>
  )
}

function SavedSearchCard({ s }: { s: SavedSearch }) {

  return (
    <div className="rounded-2xl border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="font-bold">{s.name}</h2>
            {s.newMatches > 0 && (
              <span className="rounded-full bg-brand px-2 py-0.5 text-xs font-bold text-brand-foreground">{s.newMatches} new</span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">Saved {formatDate(s.createdAt)} · {s.matches.toLocaleString("en-IN")} matching now</p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={`/search?${filtersToQuery(s.filters)}`}
            onClick={() => {
              // Opening the results marks the new matches as seen.
              if (s.newMatches > 0) buyer.updateSavedSearch(s.id, { seen: true }).catch(() => {})
            }}
            className="inline-flex h-9 items-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            View results
          </Link>
          <button
            type="button"
            aria-label="Delete saved search"
            onClick={async () => {
              if (await attempt(buyer.removeSavedSearch(s.id), "Couldn't delete this search")) {
                toast.add({ title: "Saved search deleted", type: "info", timeout: 2000 })
              }
            }}
            className="flex size-9 items-center justify-center rounded-full border text-muted-foreground hover:border-destructive/40 hover:text-destructive"
          >
            <TbTrash className="size-4" />
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {searchTags(s.filters).map((t) => (
          <span key={t} className="rounded-md bg-muted px-2 py-1 text-xs">{t}</span>
        ))}
      </div>

      {/* Alerts are off for now: saved searches are just saved searches.
      <div className="mt-4 flex flex-wrap items-center gap-3 border-t pt-4">
        <button
          type="button"
          onClick={() => void attempt(buyer.updateSavedSearch(s.id, { alerts: !s.alerts }), "Couldn't update alerts")}
          className={cn(
            "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition",
            s.alerts ? "bg-success-soft text-success" : "bg-muted text-muted-foreground"
          )}
        >
          {s.alerts ? <TbBell className="size-3.5" /> : <TbBellOff className="size-3.5" />}
          Alerts {s.alerts ? "on" : "off"}
        </button>
        {s.alerts && (
          <div className="flex items-center gap-1 rounded-full bg-muted p-0.5 text-xs">
            {(["instant", "daily", "weekly"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => void attempt(buyer.updateSavedSearch(s.id, { frequency: f }), "Couldn't update alerts")}
                className={cn("rounded-full px-3 py-1 font-medium capitalize", s.frequency === f ? "bg-card shadow-sm" : "text-muted-foreground")}
              >
                {f}
              </button>
            ))}
          </div>
        )}
      </div>
      */}
    </div>
  )
}
