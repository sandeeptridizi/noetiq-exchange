"use client"

import { useState } from "react"
import Link from "next/link"
import { CalendarCheckIcon, ClockIcon, MapPinIcon, UsersIcon, VideoIcon } from "lucide-react"

import { ctaClass, EmptyState, PageTitle } from "@/components/dashboard/dashboard-shell"
import { StatusBadge } from "@/components/dashboard/status-badge"
import { PropertyImage } from "@/components/property/property-image"
import { toast } from "@/components/ui/toast"
import { getPropertySync } from "@/lib/api"
import { buyer, useBuyer } from "@/lib/store"
import type { SiteVisit } from "@/lib/types"
import { cn } from "@/lib/utils"

export default function SiteVisitsPage() {
  const { visits } = useBuyer()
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
          icon={CalendarCheckIcon}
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
              {list.map((v) => (
                <VisitCard key={v.id} v={v} canCancel={isUpcoming(v)} />
              ))}
            </div>
          )}
        </>
      )}
    </>
  )
}

function VisitCard({ v, canCancel }: { v: SiteVisit; canCancel: boolean }) {
  const p = getPropertySync(v.propertyId)
  if (!p) return null
  const d = new Date(v.date)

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
          <li className="flex items-center gap-1.5"><ClockIcon className="size-3.5" /> {v.slot}</li>
          <li className="flex items-center gap-1.5">
            {v.mode === "In person" ? <MapPinIcon className="size-3.5" /> : <VideoIcon className="size-3.5" />}
            {v.mode === "In person" ? `${p.locality}, ${p.city}` : "Video tour (link sent on confirmation)"}
          </li>
          <li className="flex items-center gap-1.5"><UsersIcon className="size-3.5" /> {v.attendees} {v.attendees === 1 ? "person" : "people"}</li>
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
            onClick={() => {
              buyer.cancelVisit(v.id)
              toast.add({ title: "Visit cancelled", description: "The seller has been notified.", type: "info" })
            }}
            className="inline-flex h-9 items-center justify-center rounded-full px-4 text-sm font-medium text-destructive hover:bg-destructive/10"
          >
            Cancel visit
          </button>
        </div>
      )}
    </article>
  )
}
