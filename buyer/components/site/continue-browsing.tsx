"use client"

import Link from "next/link"
import { ClockIcon, HeartIcon, MapPinIcon } from "lucide-react"

import { PropertyImage } from "@/components/property/property-image"
import { getPropertySync } from "@/lib/api"
import { formatPrice } from "@/lib/format"
import { useBuyer } from "@/lib/store"

/** "Continue browsing" strip, shown only once the buyer has some activity. */
export function ContinueBrowsing() {
  const { recentlyViewed, shortlist, user } = useBuyer()
  const items = recentlyViewed.map(getPropertySync).filter((p) => p != null).slice(0, 6)

  if (!items.length && !shortlist.length) return null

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
            <HeartIcon className="size-4 fill-brand text-brand" />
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
                  <MapPinIcon className="size-3" /> {p.locality}, {p.city}
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-sm font-bold text-primary dark:text-foreground">
                  {formatPrice(p)}
                  <ClockIcon className="ml-1 size-3 text-muted-foreground" />
                  <span className="text-xs font-normal text-muted-foreground">viewed</span>
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  )
}
