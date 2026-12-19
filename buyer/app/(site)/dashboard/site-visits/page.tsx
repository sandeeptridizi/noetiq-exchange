"use client"

import { useState } from "react"
import Link from "next/link"
import { TbCalendarCheck, TbClock, TbMapPin, TbUsers, TbVideo } from "react-icons/tb"

import { ctaClass, EmptyState, PageTitle } from "@/components/dashboard/dashboard-shell"
import { ListError, LoadMore } from "@/components/dashboard/list-footer"
import { StatusBadge } from "@/components/dashboard/status-badge"
import { PropertyImage } from "@/components/property/property-image"
import { toast } from "@/components/ui/toast"
import { useCursorList } from "@/hooks/use-cursor-list"
import { getVisits } from "@/lib/api"
import { attempt } from "@/lib/feedback"
import { useProperties } from "@/lib/properties"
import { buyer, useBuyer } from "@/lib/store"
import type { Property, SiteVisit } from "@/lib/types"
import { cn } from "@/lib/utils"

const PAGE_SIZE = 10

export default function SiteVisitsPage() {
  const { summary } = useBuyer()
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming")
  // Upcoming (open, today or later) soonest first; past latest first. The server decides which is which.
  const list = useCursorList(tab, (cursor) => getVisits({ when: tab, cursor, limit: PAGE_SIZE }))
  const { byId, loading } = useProperties([...new Set(list.items.map((v) => v.propertyId))])
  const counts = summary?.visits
  const none = counts?.total === 0 && !list.loading && list.items.length === 0

  // A cancelled visit is no longer upcoming; on the past tab it stays, updated.
  const cancelled = (v: SiteVisit) => (tab === "upcoming" ? list.remove(v.id) : list.upsert(v))

  return (
    <>
      <PageTitle title="Site visits" description="Visits you've requested, and their confirmation status." />
      {!list.ready ? (
        <div className="space-y-4" aria-busy="true" aria-label="Loading site visits">
          {[0, 1].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl border bg-muted/60" />
          ))}
        </div>
      ) : none ? (
        <EmptyState
          icon={TbCalendarCheck}
          title="No site visits yet"
          body="Book an in-person or video tour from any property page. Sellers usually confirm within a few hours."
          action={<Link href="/search" className={ctaClass}>Find properties</Link>}
        />
      ) : (
        <>
          <div className="mb-5 inline-flex rounded-full bg-muted p-1">
            {(["upcoming", "past"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={cn("rounded-full px-5 py-1.5 text-sm font-semibold capitalize", tab === t ? "bg-card shadow-sm" : "text-muted-foreground")}
              >
                {t} {counts && <span className="opacity-60">{counts[t]}</span>}
              </button>
            ))}
          </div>
          {list.error ? (
            <ListError what="site visits" message={list.error} onRetry={list.reload} />
          ) : !list.loading && list.items.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">No {tab} visits.</p>
          ) : (
            <div className={cn("space-y-4 transition-opacity", list.loading && "opacity-50")}>
              {list.items.map((v) => {
                const p = byId(v.propertyId)
                if (p) return <VisitCard key={v.id} v={v} p={p} canCancel={tab === "upcoming"} onCancelled={cancelled} />
                return loading ? <div key={v.id} className="h-32 animate-pulse rounded-2xl border bg-muted/60" /> : null
              })}
            </div>
          )}
          <LoadMore list={list} noun="visits" total={counts?.[tab]} />
        </>
      )}
    </>
  )
}

function VisitCard({
  v,
  p,
  canCancel,
  onCancelled,
}: {
  v: SiteVisit
  p: Property
  canCancel: boolean
  onCancelled: (visit: SiteVisit) => void
}) {
  const [cancelling, setCancelling] = useState(false)
  const d = new Date(v.date)

  async function cancel() {
    setCancelling(true)
    const request = buyer.cancelVisit(v.id)
    if (await attempt(request, "Couldn't cancel the visit")) {
      toast.add({ title: "Visit cancelled", description: "The seller has been notified.", type: "info" })
      onCancelled(await request)
    }
    setCancelling(false)
  }

  return (
    <article className={cn("flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:flex-row sm:items-center", v.status === "Cancelled" && "opacity-70")}>
      <div className="flex w-20 shrink-0 flex-col items-center rounded-2xl bg-onyx py-3 text-gold shadow-md ring-1 ring-gold/30">
        <span className="text-xs font-semibold uppercase opacity-75">{d.toLocaleDateString("en-IN", { month: "short" })}</span>
        <span className="text-3xl leading-none font-extrabold">{d.getDate()}</span>
        <span className="mt-0.5 text-xs opacity-75">{d.toLocaleDateString("en-IN", { weekday: "short" })}</span>
      </div>
      <PropertyImage src={p.images[0]} alt={p.title} className="hidden size-20 shrink-0 rounded-xl md:block" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/property/${p.id}`} className="font-semibold transition-colors hover:text-brand-ink">{p.title}</Link>
          <StatusBadge status={v.status} />
        </div>
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <li className="flex items-center gap-1.5"><TbClock className="size-3.5" /> {v.slot}</li>
          <li className="flex items-center gap-1.5">
            {v.mode === "In person" ? <TbMapPin className="size-3.5" /> : <TbVideo className="size-3.5" />}
            {v.mode === "In person" ? `${p.locality}, ${p.city}` : "Video tour (link sent on confirmation)"}
          </li>
          <li className="flex items-center gap-1.5"><TbUsers className="size-3.5" /> {v.attendees} {v.attendees === 1 ? "person" : "people"}</li>
        </ul>
        {v.notes && <p className="mt-2 text-sm italic text-muted-foreground">“{v.notes}”</p>}
      </div>
      {canCancel && (
        <div className="flex gap-2 sm:flex-col">
          <Link href={`/property/${p.id}#contact`} className="inline-flex h-9 items-center justify-center rounded-full border px-4 text-sm font-medium hover:bg-muted">
            Contact seller
          </Link>
          <button
            type="button"
            disabled={cancelling}
            onClick={() => void cancel()}
            className="inline-flex h-9 items-center justify-center rounded-full px-4 text-sm font-medium text-destructive hover:bg-destructive/10 disabled:opacity-60"
          >
            {cancelling ? "Cancelling…" : "Cancel visit"}
          </button>
        </div>
      )}
    </article>
  )
}
