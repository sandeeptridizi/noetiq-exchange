"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import {
  TbArrowRight,
  TbArrowUpRight,
  TbBookmark,
  TbCalendarCheck,
  TbChevronRight,
  TbClock,
  TbHeart,
  TbMessageDots,
  TbSearch,
  TbSparkles,
} from "react-icons/tb"
import type { IconType } from "react-icons"

import { StatusBadge } from "@/components/dashboard/status-badge"
import { PropertyCard } from "@/components/property/property-card"
import { PropertyImage } from "@/components/property/property-image"
import { useCursorList } from "@/hooks/use-cursor-list"
import { filtersToQuery, getEnquiries, getVisits, searchProperties } from "@/lib/api"
import { formatPrice, timeAgo } from "@/lib/format"
import { primeProperties, useProperties } from "@/lib/properties"
import { useBuyer } from "@/lib/store"
import type { Property } from "@/lib/types"
import { cn } from "@/lib/utils"

export default function DashboardOverview() {
  const s = useBuyer()
  const user = s.user!
  const newMatches = s.savedSearches.reduce((n, x) => n + x.newMatches, 0)
  // Counters cover every record; the panels below read only the first few.
  const enquiryCount = s.summary?.enquiries.total ?? 0
  const replied = s.summary?.enquiries.responded ?? 0
  const upcomingCount = s.summary?.visits.upcoming ?? 0

  const recent = useCursorList("recent", () => getEnquiries({ limit: 4 }))
  const soonest = useCursorList("soonest", () => getVisits({ when: "upcoming", limit: 1 }))
  const recentEnquiries = recent.items
  const nextVisit = soonest.items[0]
  const { byId, items: known } = useProperties([
    ...new Set([
      ...recentEnquiries.map((e) => e.propertyId),
      ...(nextVisit ? [nextVisit.propertyId] : []),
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
      const matched = await searchProperties({ city, categories }, { limit: 9 })
      const { items } = matched.items.length ? matched : await searchProperties({}, { limit: 9 })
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

  // What is still missing from the profile, shown as a checklist.
  const missing = [
    !user.interests.length && "Property interests",
    !user.budgetMax && "Budget range",
    !user.company && "Company name",
  ].filter(Boolean) as string[]
  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">{today}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-[1.75rem]">
            {greet}, {user.name.split(" ")[0]}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">Here&apos;s what&apos;s happening with your property search.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/dashboard/saved-searches" className="inline-flex h-10 items-center gap-1.5 rounded-full border bg-card px-4 text-sm font-semibold transition-colors hover:bg-muted">
            <TbBookmark className="size-4" /> Saved searches
          </Link>
          <Link href={`/search?${preferences}`} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90">
            <TbSearch className="size-4" /> Find properties
          </Link>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard icon={TbHeart} label="Shortlisted" value={s.shortlist.length} href="/dashboard/shortlist" tone="orange" note="Properties you saved" />
        <StatCard icon={TbMessageDots} label="Enquiries" value={enquiryCount} href="/dashboard/enquiries" tone="blue" note={`${replied} replied`} highlight={replied > 0} />
        <StatCard icon={TbCalendarCheck} label="Upcoming visits" value={upcomingCount} href="/dashboard/site-visits" tone="green" note={upcomingCount ? "Requested or confirmed" : "None scheduled"} />
        <StatCard icon={TbBookmark} label="Saved searches" value={s.savedSearches.length} href="/dashboard/saved-searches" tone="violet" note={newMatches ? `${newMatches} new matches` : "No new matches"} highlight={newMatches > 0} />
      </div>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        {/* Recent enquiries */}
        <Panel
          icon={TbMessageDots}
          title="Recent enquiries"
          subtitle={enquiryCount ? `${enquiryCount} total · ${replied} replied` : undefined}
          action={enquiryCount > 0 || recentEnquiries.length > 0 ? <PanelLink href="/dashboard/enquiries">View all</PanelLink> : undefined}
        >
          {!recent.ready ? (
            <PanelSkeleton rows={3} />
          ) : recent.error ? (
            <PanelEmpty icon={TbMessageDots} title="Couldn't load your enquiries" body={recent.error} />
          ) : recentEnquiries.length === 0 ? (
            <PanelEmpty
              icon={TbMessageDots}
              title="No enquiries yet"
              body="Contact a seller from any property page and the conversation will show up here."
              cta={{ href: `/search?${preferences}`, label: "Browse properties" }}
            />
          ) : (
            <ul className="divide-y">
              {recentEnquiries.map((e) => {
                const p = byId(e.propertyId)
                if (!p) return null
                return (
                  <li key={e.id}>
                    <Link href="/dashboard/enquiries" className="group flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-muted/40">
                      <PropertyImage src={p.images[0]} alt={p.title} className="size-14 shrink-0 rounded-xl" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold group-hover:text-primary dark:group-hover:text-foreground">{p.title}</p>
                        <p className="mt-0.5 truncate text-sm text-muted-foreground">{e.message}</p>
                        <span className="mt-1 text-xs text-muted-foreground sm:hidden">{timeAgo(e.createdAt)}</span>
                      </div>
                      <div className="hidden shrink-0 flex-col items-end gap-1.5 sm:flex">
                        <StatusBadge status={e.status} />
                        <span className="text-xs text-muted-foreground">{timeAgo(e.createdAt)}</span>
                      </div>
                      <TbChevronRight className="size-4 shrink-0 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </Panel>

        <div className="space-y-6">
          {/* Next site visit */}
          <Panel
            icon={TbCalendarCheck}
            title="Next site visit"
            action={upcomingCount > 1 ? <PanelLink href="/dashboard/site-visits">+{upcomingCount - 1} more</PanelLink> : undefined}
          >
            {!soonest.ready ? (
              <PanelSkeleton rows={1} />
            ) : soonest.error ? (
              <PanelEmpty compact icon={TbCalendarCheck} title="Couldn't load your visits" body={soonest.error} />
            ) : nextVisit ? (
              (() => {
                const v = nextVisit
                const p = byId(v.propertyId)
                const d = new Date(v.date)
                return (
                  <Link href="/dashboard/site-visits" className="group flex gap-4 p-5 transition-colors hover:bg-muted/40">
                    <div className="flex w-16 shrink-0 flex-col items-center overflow-hidden rounded-xl border bg-card text-center shadow-sm">
                      <span className="w-full bg-primary py-0.5 text-[0.65rem] font-semibold tracking-wide text-primary-foreground uppercase">
                        {d.toLocaleDateString("en-IN", { month: "short" })}
                      </span>
                      <span className="pt-1 text-2xl leading-none font-extrabold">{d.getDate()}</span>
                      <span className="pb-1.5 text-[0.65rem] text-muted-foreground">{d.toLocaleDateString("en-IN", { weekday: "short" })}</span>
                    </div>
                    <div className="min-w-0">
                      <p className="line-clamp-2 text-sm font-semibold group-hover:text-primary dark:group-hover:text-foreground">{p?.title}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{v.slot} · {v.mode}</p>
                      <StatusBadge status={v.status} className="mt-2" />
                    </div>
                  </Link>
                )
              })()
            ) : (
              <PanelEmpty compact icon={TbCalendarCheck} title="No visits scheduled" body="Book a site visit from any property page." />
            )}
          </Panel>

          {/* Profile strength */}
          <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
            <div className="flex items-center gap-4 p-5">
              <ProgressRing value={pct} />
              <div className="min-w-0">
                <h2 className="font-semibold">Profile strength</h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {pct < 100 ? "Complete it for sharper recommendations." : "Your profile is complete."}
                </p>
              </div>
            </div>
            {missing.length > 0 && (
              <>
                <ul className="space-y-2 border-t px-5 py-4">
                  {missing.map((m) => (
                    <li key={m} className="flex items-center gap-2.5 text-sm text-muted-foreground">
                      <span className="flex size-4 items-center justify-center rounded-full border-2 border-dashed border-muted-foreground/40" />
                      Add {m.toLowerCase()}
                    </li>
                  ))}
                </ul>
                <Link
                  href="/dashboard/profile"
                  className="flex items-center justify-between border-t bg-muted/30 px-5 py-3 text-sm font-semibold text-primary transition-colors hover:bg-muted/60 dark:text-foreground"
                >
                  Complete profile <TbArrowRight className="size-4" />
                </Link>
              </>
            )}
          </section>
        </div>
      </div>

      {/* Recommended */}
      <section className="pt-2">
        <SectionHeader
          icon={TbSparkles}
          title="Recommended for you"
          subtitle={`Based on ${user.city}${user.interests.length ? " and your interests" : ""}`}
          action={<PanelLink href={`/search?${preferences}`}>See more</PanelLink>}
        />
        {recommended.length > 0 ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {recommended.map((p) => (
              <PropertyCard key={p.id} property={p} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed bg-card">
            <PanelEmpty icon={TbSparkles} title="No recommendations right now" body="New listings that match your preferences will show up here." />
          </div>
        )}
      </section>

      {viewed.length > 0 && (
        <section className="pt-2">
          <SectionHeader icon={TbClock} title="Recently viewed" />
          <div className="no-scrollbar -mx-1 flex gap-4 overflow-x-auto px-1 pb-2">
            {viewed.map((p) => (
              <Link key={p.id} href={`/property/${p.id}`} className="group w-60 shrink-0 overflow-hidden rounded-2xl border bg-card shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
                <div className="overflow-hidden">
                  <PropertyImage src={p.images[0]} alt={p.title} className="aspect-video w-full transition-transform duration-300 group-hover:scale-105" />
                </div>
                <div className="p-3.5">
                  <p className="truncate text-sm font-semibold">{p.title}</p>
                  <p className="mt-0.5 text-sm font-bold text-primary dark:text-foreground">{formatPrice(p)}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

const TONES = {
  orange: "bg-brand-soft text-brand-ink",
  blue: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
  green: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  violet: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
} as const

function StatCard({
  icon: Icon,
  label,
  value,
  href,
  note,
  tone,
  highlight,
}: {
  icon: IconType
  label: string
  value: number
  href: string
  note: string
  tone: keyof typeof TONES
  highlight?: boolean
}) {
  return (
    <Link
      href={href}
      className="group flex flex-col rounded-2xl border bg-card p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/20 hover:shadow-md sm:p-5"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-xl", TONES[tone])}>
          <Icon className="size-4.5" />
        </span>
      </div>
      <p className="mt-2 text-3xl font-bold tracking-tight tabular-nums">{value}</p>
      <div className="mt-auto flex items-center justify-between gap-2 pt-3">
        <span className={cn("truncate text-xs", highlight ? "font-semibold text-success" : "text-muted-foreground")}>{note}</span>
        <TbArrowUpRight className="size-4 shrink-0 text-muted-foreground/50 transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground" />
      </div>
    </Link>
  )
}

function Panel({
  icon: Icon,
  title,
  subtitle,
  action,
  children,
}: {
  icon: IconType
  title: string
  subtitle?: string
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
      <div className="flex items-center justify-between gap-3 border-b px-5 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
            <Icon className="size-4" />
          </span>
          <div className="min-w-0">
            <h2 className="truncate font-semibold leading-tight">{title}</h2>
            {subtitle && <p className="mt-0.5 truncate text-xs text-muted-foreground">{subtitle}</p>}
          </div>
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

function PanelLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-primary hover:underline dark:text-foreground">
      {children} <TbArrowRight className="size-3.5" />
    </Link>
  )
}

function PanelSkeleton({ rows }: { rows: number }) {
  return (
    <div className="divide-y" aria-busy="true">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-3.5">
          <div className="size-14 shrink-0 animate-pulse rounded-xl bg-muted" />
          <div className="flex-1 space-y-2">
            <div className="h-3.5 w-2/3 animate-pulse rounded bg-muted" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-muted" />
          </div>
        </div>
      ))}
    </div>
  )
}

function PanelEmpty({
  icon: Icon,
  title,
  body,
  cta,
  compact,
}: {
  icon: IconType
  title: string
  body: string
  cta?: { href: string; label: string }
  compact?: boolean
}) {
  return (
    <div className={cn("flex flex-col items-center px-6 text-center", compact ? "py-7" : "py-12")}>
      <span className={cn("flex items-center justify-center rounded-2xl bg-muted text-muted-foreground", compact ? "size-11" : "size-14")}>
        <Icon className={compact ? "size-5" : "size-6"} />
      </span>
      <p className="mt-3 text-sm font-semibold">{title}</p>
      <p className="mt-1 max-w-xs text-sm text-muted-foreground">{body}</p>
      {cta && (
        <Link href={cta.href} className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors hover:bg-muted">
          {cta.label} <TbArrowRight className="size-3.5" />
        </Link>
      )}
    </div>
  )
}

function SectionHeader({ icon: Icon, title, subtitle, action }: { icon: IconType; title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <div className="flex items-center gap-3">
        <span className="flex size-9 items-center justify-center rounded-xl bg-brand-soft text-brand-ink">
          <Icon className="size-4.5" />
        </span>
        <div>
          <h2 className="text-lg leading-tight font-bold">{title}</h2>
          {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  )
}

function ProgressRing({ value }: { value: number }) {
  const r = 22
  const c = 2 * Math.PI * r
  return (
    <div className="relative size-14 shrink-0">
      <svg viewBox="0 0 56 56" className="size-14 -rotate-90">
        <circle cx="28" cy="28" r={r} fill="none" strokeWidth="5" className="stroke-muted" />
        <circle
          cx="28"
          cy="28"
          r={r}
          fill="none"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (c * value) / 100}
          className={cn("transition-[stroke-dashoffset] duration-700", value === 100 ? "stroke-success" : "stroke-brand")}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-xs font-bold tabular-nums">{value}%</span>
    </div>
  )
}
