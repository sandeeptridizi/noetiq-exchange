"use client"

import { useState } from "react"
import Link from "next/link"
import { TbCalendarCheck, TbClock, TbMapPin, TbUsers, TbVideo } from "react-icons/tb"

import { ctaClass, EmptyState, PageTitle } from "@/components/dashboard/dashboard-shell"
import { StatusBadge } from "@/components/dashboard/status-badge"
import { PropertyImage } from "@/components/property/property-image"
import { toast } from "@/components/ui/toast"
import { attempt } from "@/lib/feedback"
import { useProperties } from "@/lib/properties"
import { buyer, useBuyer } from "@/lib/store"
import type { Property, SiteVisit } from "@/lib/types"
import { cn } from "@/lib/utils"

export default function SiteVisitsPage() {
  const { visits } = useBuyer()
  const { byId, loading } = useProperties([...new Set(visits.map((v) => v.propertyId))])
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming")
  const isUpcoming = (v: SiteVisit) => (v.status === "Requested" || v.status === "Confirmed") && new Date(v.date) >= new Date(new Date().toDateString())
  const list = visits
    .filter((v) => (tab === "upcoming" ? isUpcoming(v) : !isUpcoming(v)))
    .sort((a, b) => (tab === "upcoming" ? 1 : -1) * (+new Date(a.date) - +new Date(b.date)))

  return (
    <>
      <PageTitle title="Site visits" description="Visits you've requested, and their confirmation status." />
      {visits.length === 0 ? (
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
                {t} <span className="opacity-60">{visits.filter((v) => (t === "upcoming" ? isUpcoming(v) : !isUpcoming(v))).length}</span>
              </button>
            ))}
          </div>
          {list.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">No {tab} visits.</p>
          ) : (
            <div className="space-y-4">
              {list.map((v) => {
                const p = byId(v.propertyId)
                if (p) return <VisitCard key={v.id} v={v} p={p} canCancel={isUpcoming(v)} />
                return loading ? <div key={v.id} className="h-32 animate-pulse rounded-2xl border bg-muted/60" /> : null
              })}
            </div>
          )}
        </>
      )}
    </>
  )
}

function VisitCard({ v, p, canCancel }: { v: SiteVisit; p: Property; canCancel: boolean }) {
  const [cancelling, setCancelling] = useState(false)
  const d = new Date(v.date)

  async function cancel() {
    setCancelling(true)
    if (await attempt(buyer.cancelVisit(v.id), "Couldn't cancel the visit")) {
      toast.add({ title: "Visit cancelled", description: "The seller has been notified.", type: "info" })
    }
    setCancelling(false)
  }

  return (
    <article className={cn("flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:flex-row sm:items-center", v.status === "Cancelled" && "opacity-70")}>
      <div className="flex w-20 shrink-0 flex-col items-center rounded-2xl bg-primary py-3 text-primary-foreground">
        <span className="text-xs font-semibold uppercase opacity-75">{d.toLocaleDateString("en-IN", { month: "short" })}</span>
        <span className="text-3xl leading-none font-extrabold">{d.getDate()}</span>
        <span className="mt-0.5 text-xs opacity-75">{d.toLocaleDateString("en-IN", { weekday: "short" })}</span>
      </div>
      <PropertyImage src={p.images[0]} alt={p.title} className="hidden size-20 shrink-0 rounded-xl md:block" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/property/${p.id}`} className="font-semibold hover:text-primary">{p.title}</Link>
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
