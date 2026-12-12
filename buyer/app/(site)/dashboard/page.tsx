"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import {
  TbArrowRight,
  TbBookmark,
  TbCalendarCheck,
  TbHeart,
  TbMessageDots,
  TbSparkles,
} from "react-icons/tb"
import type { IconType } from "react-icons"

import { PageTitle } from "@/components/dashboard/dashboard-shell"
import { StatusBadge } from "@/components/dashboard/status-badge"
import { PropertyCard } from "@/components/property/property-card"
import { PropertyImage } from "@/components/property/property-image"
import { filtersToQuery, searchProperties } from "@/lib/api"
import { formatPrice, timeAgo } from "@/lib/format"
import { primeProperties, useProperties } from "@/lib/properties"
import { useBuyer } from "@/lib/store"
import type { Property } from "@/lib/types"

export default function DashboardOverview() {
  const s = useBuyer()
  const user = s.user!
  const upcoming = s.visits
    .filter((v) => v.status === "Requested" || v.status === "Confirmed")
    .sort((a, b) => +new Date(a.date) - +new Date(b.date))
  const newMatches = s.savedSearches.reduce((n, x) => n + x.newMatches, 0)

  const recentEnquiries = s.enquiries.slice(0, 4)
  const { byId, items: known } = useProperties([
    ...new Set([
      ...recentEnquiries.map((e) => e.propertyId),
      ...(upcoming[0] ? [upcoming[0].propertyId] : []),
      ...s.recentlyViewed,
    ]),
  ])
  const viewed = s.recentlyViewed.flatMap((id) => byId(id) ?? [])
  // `known` is only read so this re-renders when the lookups above resolve.
  void known

  // Listings matching the buyer's city and interests, or the most popular if none do.
  const preferences = filtersToQuery({ city: user.city, categories: user.interests.length ? user.interests : undefined })
  const [suggested, setSuggested] = useState<Property[]>([])
  useEffect(() => {
    let stale = false
    const find = async () => {
      const [city, categories] = [user.city, user.interests.length ? user.interests : undefined]
      const matched = await searchProperties({ city, categories }, { pageSize: 9 })
      const { items } = matched.items.length ? matched : await searchProperties({}, { pageSize: 9 })
      if (stale) return
      primeProperties(items)
      setSuggested(items)
    }
    find().catch(() => {})
    return () => {
      stale = true
    }
    // `preferences` stands for the city and interests it is built from.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preferences])
  const recommended = suggested.filter((p) => !s.shortlist.includes(p.id)).slice(0, 3)

  const completeness = [user.name, user.email, user.phone, user.city, user.interests.length, user.budgetMax, user.company].filter(Boolean).length
  const pct = Math.round((completeness / 7) * 100)
  const hour = new Date().getHours()
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"

  return (
    <div className="space-y-8">
      <PageTitle title={`${greet}, ${user.name.split(" ")[0]}`} description="Here's what's happening with your property search." />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard icon={TbHeart} label="Shortlisted" value={s.shortlist.length} href="/dashboard/shortlist" tone="brand" />
        <StatCard icon={TbMessageDots} label="Enquiries" value={s.enquiries.length} href="/dashboard/enquiries" note={`${s.enquiries.filter((e) => e.status === "Responded").length} replied`} />
        <StatCard icon={TbCalendarCheck} label="Upcoming visits" value={upcoming.length} href="/dashboard/site-visits" />
        <StatCard icon={TbBookmark} label="Saved searches" value={s.savedSearches.length} href="/dashboard/saved-searches" note={newMatches ? `${newMatches} new matches` : undefined} />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <section className="rounded-2xl border bg-card">
          <div className="flex items-center justify-between border-b p-5">
            <h2 className="font-bold">Recent enquiries</h2>
            <Link href="/dashboard/enquiries" className="text-sm font-semibold text-primary dark:text-foreground">View all</Link>
          </div>
          {s.enquiries.length === 0 ? (
            <p className="p-5 text-sm text-muted-foreground">No enquiries yet. Contact a seller from any property page.</p>
          ) : (
            <ul className="divide-y">
              {recentEnquiries.map((e) => {
                const p = byId(e.propertyId)
                if (!p) return null
                return (
                  <li key={e.id}>
                    <Link href="/dashboard/enquiries" className="flex items-center gap-4 p-4 hover:bg-muted/50">
                      <PropertyImage src={p.images[0]} alt={p.title} className="size-14 shrink-0 rounded-xl" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{p.title}</p>
                        <p className="truncate text-sm text-muted-foreground">{e.message}</p>
                      </div>
                      <div className="hidden shrink-0 flex-col items-end gap-1 sm:flex">
                        <StatusBadge status={e.status} />
                        <span className="text-xs text-muted-foreground">{timeAgo(e.createdAt)}</span>
                      </div>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <div className="space-y-6">
          <section className="rounded-2xl border bg-card p-5">
            <h2 className="font-bold">Next site visit</h2>
            {upcoming[0] ? (
              (() => {
                const v = upcoming[0]
                const p = byId(v.propertyId)
                const d = new Date(v.date)
                return (
                  <Link href="/dashboard/site-visits" className="mt-4 flex gap-4">
                    <div className="flex w-16 shrink-0 flex-col items-center rounded-2xl bg-primary py-2 text-primary-foreground">
                      <span className="text-[0.65rem] font-semibold uppercase opacity-75">{d.toLocaleDateString("en-IN", { month: "short" })}</span>
                      <span className="text-2xl font-extrabold">{d.getDate()}</span>
                      <span className="text-[0.65rem] opacity-75">{d.toLocaleDateString("en-IN", { weekday: "short" })}</span>
                    </div>
                    <div className="min-w-0">
                      <p className="line-clamp-2 text-sm font-semibold">{p?.title}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{v.slot} · {v.mode}</p>
                      <StatusBadge status={v.status} className="mt-2" />
                    </div>
                  </Link>
                )
              })()
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">No visits scheduled. Book one from a property page.</p>
            )}
          </section>

          <section className="rounded-2xl border bg-card p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-bold">Profile strength</h2>
              <span className="text-sm font-bold text-primary dark:text-foreground">{pct}%</span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-gradient-to-r from-brand to-primary" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-3 text-sm text-muted-foreground">
              {pct < 100 ? "Add your budget and interests for sharper recommendations." : "Your profile is complete."}
            </p>
            {pct < 100 && (
              <Link href="/dashboard/profile" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary dark:text-foreground">
                Complete profile <TbArrowRight className="size-3.5" />
              </Link>
            )}
          </section>
        </div>
      </div>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <TbSparkles className="size-5 text-brand" /> Recommended for you
          </h2>
          <Link
            href={`/search?${preferences}`}
            className="text-sm font-semibold text-primary dark:text-foreground"
          >
            See more
          </Link>
        </div>
        {recommended.length > 0 ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {recommended.map((p) => (
              <PropertyCard key={p.id} property={p} />
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed bg-card p-6 text-sm text-muted-foreground">
            No recommendations right now. New listings that match your preferences will show up here.
          </p>
        )}
      </section>

      {viewed.length > 0 && (
        <section>
          <h2 className="mb-4 text-lg font-bold">Recently viewed</h2>
          <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
            {viewed.map((p) => (
              <Link key={p.id} href={`/property/${p.id}`} className="w-56 shrink-0 overflow-hidden rounded-2xl border bg-card hover:shadow-md">
                <PropertyImage src={p.images[0]} alt={p.title} className="aspect-video w-full" />
                <div className="p-3">
                  <p className="truncate text-sm font-semibold">{p.title}</p>
                  <p className="text-sm font-bold text-primary dark:text-foreground">{formatPrice(p)}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function StatCard({
  icon: Icon,
  label,
  value,
  href,
  note,
  tone,
}: {
  icon: IconType
  label: string
  value: number
  href: string
  note?: string
  tone?: "brand"
}) {
  return (
    <Link href={href} className="group rounded-2xl border bg-card p-5 transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-primary/5">
      <span className={tone === "brand" ? "flex size-10 items-center justify-center rounded-xl bg-brand-soft text-brand" : "flex size-10 items-center justify-center rounded-xl bg-primary/8 text-primary dark:text-foreground"}>
        <Icon className="size-5" />
      </span>
      <p className="mt-4 text-3xl font-extrabold">{value}</p>
      <p className="text-sm text-muted-foreground">{label}</p>
      {note && <p className="mt-1 text-xs font-semibold text-success">{note}</p>}
    </Link>
  )
}
