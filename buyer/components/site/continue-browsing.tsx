"use client"

import Link from "next/link"
import { TbArrowRight, TbBookmark, TbClock, TbHeart, TbMapPin } from "react-icons/tb"

import { PropertyImage } from "@/components/property/property-image"
import { filtersToQuery } from "@/lib/api"
import { formatPrice, searchTags } from "@/lib/format"
import { useProperties } from "@/lib/properties"
import { buyer, useBuyer } from "@/lib/store"
import type { SavedSearch } from "@/lib/types"

/** "Continue browsing" strip (recently viewed, then saved searches), shown only once the buyer has some activity. */
export function ContinueBrowsing() {
  const { recentlyViewed, shortlist, savedSearches, user } = useBuyer()
  const { items } = useProperties(recentlyViewed.slice(0, 6))
  const searches = user ? savedSearches : []

  if (!items.length && !shortlist.length && !searches.length) return null

  return (
    <section className="container-page pt-14">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold">
          {user ? `Welcome back, ${user.name.split(" ")[0]}` : "Continue browsing"}
        </h2>
        {shortlist.length > 0 && (
          <Link
            href="/dashboard/shortlist"
            className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3.5 py-1.5 text-sm font-medium hover:bg-muted"
          >
            <TbHeart className="size-4 fill-brand text-brand-ink" />
            {shortlist.length} shortlisted
          </Link>
        )}
      </div>
      {items.length > 0 && (
        <div className="no-scrollbar mt-4 flex gap-3 overflow-x-auto pb-1">
          {items.map((p) => (
            <Link
              key={p.id}
              href={`/property/${p.id}`}
              className="flex w-72 shrink-0 items-center gap-3 rounded-2xl border bg-card p-2 pr-4 transition-shadow hover:shadow-md"
            >
              <PropertyImage src={p.images[0]} alt={p.title} className="size-16 shrink-0 rounded-xl" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{p.title}</p>
                <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                  <TbMapPin className="size-3" /> {p.locality}, {p.city}
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-sm font-bold text-primary dark:text-foreground">
                  {formatPrice(p)}
                  <TbClock className="ml-1 size-3 text-muted-foreground" />
                  <span className="text-xs font-normal text-muted-foreground">viewed</span>
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
      {searches.length > 0 && (
        <div className={items.length > 0 ? "mt-8" : "mt-4"}>
          <div className="flex items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
              <TbBookmark className="size-4 text-brand-ink" /> Your saved searches
            </h3>
            <Link href="/dashboard/saved-searches" className="text-sm font-semibold text-brand-ink hover:underline">
              Manage
            </Link>
          </div>
          <div className="no-scrollbar mt-3 flex gap-3 overflow-x-auto pb-1">
            {searches.map((s) => (
              <SavedSearchCard key={s.id} search={s} />
            ))}
          </div>
        </div>
      )}
    </section>
  )
}

function SavedSearchCard({ search: s }: { search: SavedSearch }) {
  const tags = searchTags(s.filters)
  return (
    <Link
      href={`/search?${filtersToQuery(s.filters)}`}
      onClick={() => {
        // Opening the results marks the new matches as seen.
        if (s.newMatches > 0) buyer.updateSavedSearch(s.id, { seen: true }).catch(() => {})
      }}
      className="group flex w-72 shrink-0 flex-col rounded-2xl border bg-card p-4 transition-shadow hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 truncate text-sm font-semibold">{s.name}</p>
        {s.newMatches > 0 && (
          <span className="shrink-0 rounded-full bg-brand px-2 py-0.5 text-[0.7rem] font-bold text-brand-foreground">
            {s.newMatches} new
          </span>
        )}
      </div>
      <div className="mt-2 flex flex-wrap gap-1">
        {tags.slice(0, 3).map((t) => (
          <span key={t} className="max-w-full truncate rounded-md bg-muted px-1.5 py-0.5 text-xs">
            {t}
          </span>
        ))}
        {tags.length > 3 && <span className="rounded-md px-1 py-0.5 text-xs text-muted-foreground">+{tags.length - 3}</span>}
      </div>
      <p className="mt-auto flex items-center justify-between pt-3 text-xs text-muted-foreground">
        {s.matches.toLocaleString("en-IN")} matching now
        <TbArrowRight className="size-4 text-primary transition-transform group-hover:translate-x-1 dark:text-foreground" />
      </p>
    </Link>
  )
}
