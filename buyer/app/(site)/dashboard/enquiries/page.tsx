"use client"

import { useState } from "react"
import Link from "next/link"
import { TbCheck, TbMessageDots } from "react-icons/tb"

import { ctaClass, EmptyState, PageTitle } from "@/components/dashboard/dashboard-shell"
import { ListError, LoadMore } from "@/components/dashboard/list-footer"
import { StatusBadge } from "@/components/dashboard/status-badge"
import { PropertyImage } from "@/components/property/property-image"
import { SiteVisitButton } from "@/components/property/site-visit-dialog"
import { useCursorList } from "@/hooks/use-cursor-list"
import { getEnquiries } from "@/lib/api"
import { formatDate, formatPrice, timeAgo } from "@/lib/format"
import { useProperties } from "@/lib/properties"
import { useBuyer } from "@/lib/store"
import type { Enquiry, EnquiryStatus, Property } from "@/lib/types"
import { cn } from "@/lib/utils"

const STEPS: EnquiryStatus[] = ["Sent", "Responded"]
const FILTERS = ["All", "Sent", "Responded", "Closed"] as const
const PAGE_SIZE = 10

export default function EnquiriesPage() {
  const { summary, user } = useBuyer()
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All")
  const list = useCursorList(filter, (cursor) =>
    getEnquiries({ status: filter === "All" ? undefined : filter, cursor, limit: PAGE_SIZE })
  )
  const { byId, loading } = useProperties([...new Set(list.items.map((e) => e.propertyId))])
  const counts = summary?.enquiries
  const countOf = (f: (typeof FILTERS)[number]) =>
    counts && (f === "All" ? counts.total : counts[f.toLowerCase() as "sent" | "responded" | "closed"])

  return (
    <>
      <PageTitle title="My enquiries" description="Every enquiry you've sent, and the seller's response." />
      {!list.ready ? (
        <ListSkeleton />
      ) : filter === "All" && !list.loading && !list.error && list.items.length === 0 ? (
        <EmptyState
          icon={TbMessageDots}
          title="No enquiries yet"
          body="Found something interesting? Send the seller an enquiry from the property page and track it here."
          action={<Link href="/search" className={ctaClass}>Find properties</Link>}
        />
      ) : (
        <>
          <div className="no-scrollbar mb-5 flex gap-2 overflow-x-auto">
            {FILTERS.map((f) => {
              const n = countOf(f)
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={cn(
                    "shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium",
                    filter === f ? "border-onyx bg-onyx text-gold shadow-sm" : "bg-card hover:border-brand/50 hover:bg-muted"
                  )}
                >
                  {f} {n != null && <span className="opacity-60">{n}</span>}
                </button>
              )
            })}
          </div>
          {list.error ? (
            <ListError what="enquiries" message={list.error} onRetry={list.reload} />
          ) : (
            <div className={cn("space-y-4 transition-opacity", list.loading && "opacity-50")}>
              {list.items.map((e) => {
                const p = byId(e.propertyId)
                if (p) return <EnquiryCard key={e.id} e={e} p={p} phone={user?.phone} />
                return loading ? <div key={e.id} className="h-56 animate-pulse rounded-2xl border bg-muted/60" /> : null
              })}
              {!list.loading && list.items.length === 0 && (
                <p className="py-10 text-center text-sm text-muted-foreground">No enquiries with this status.</p>
              )}
            </div>
          )}
          <LoadMore list={list} noun="enquiries" total={countOf(filter)} />
        </>
      )}
    </>
  )
}

function ListSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading enquiries">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-56 animate-pulse rounded-2xl border bg-muted/60" />
      ))}
    </div>
  )
}

function EnquiryCard({ e, p, phone }: { e: Enquiry; p: Property; phone?: string }) {
  const seller = p.poster.company ?? p.poster.name
  const reached = STEPS.indexOf(e.status)

  return (
    <article className="overflow-hidden rounded-2xl border bg-card">
      <div className="flex flex-col gap-4 p-5 sm:flex-row">
        <Link href={`/property/${p.id}`} className="shrink-0">
          <PropertyImage src={p.images[0]} alt={p.title} className="aspect-video w-full rounded-xl sm:aspect-square sm:size-24" />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <Link href={`/property/${p.id}`} className="font-semibold transition-colors hover:text-brand-ink">{p.title}</Link>
              <p className="text-sm text-muted-foreground">
                {p.locality}, {p.city} · <span className="font-semibold text-foreground">{formatPrice(p)}</span>
              </p>
            </div>
            <StatusBadge status={e.status} />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            <span className="font-mono">{e.code}</span> · {e.purpose} · Sent {formatDate(e.createdAt)} to {seller}
          </p>

          {/* Progress */}
          {e.status !== "Closed" && (
            <ol className="mt-4 flex items-center">
              {STEPS.map((step, i) => (
                <li key={step} className="flex flex-1 items-center last:flex-none">
                  <span className="flex items-center gap-1.5">
                    <span
                      className={cn(
                        "flex size-5 items-center justify-center rounded-full border-2 text-[0.6rem]",
                        i <= reached ? "border-success bg-success text-white" : "border-border text-muted-foreground"
                      )}
                    >
                      {i <= reached && <TbCheck className="size-3" />}
                    </span>
                    <span className={cn("text-xs font-medium", i <= reached ? "text-foreground" : "text-muted-foreground")}>{step}</span>
                  </span>
                  {i < STEPS.length - 1 && <span className={cn("mx-2 h-0.5 flex-1 rounded", i < reached ? "bg-success" : "bg-border")} />}
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>

      <div className="space-y-3 border-t bg-muted/30 p-5">
        <div className="ml-auto max-w-[85%] rounded-2xl rounded-tr-sm bg-primary px-4 py-2.5 text-sm text-primary-foreground">
          {e.message}
          <p className="mt-1 text-right text-[0.65rem] opacity-70">You · {timeAgo(e.createdAt)}</p>
        </div>
        {e.status === "Responded" ? (
          <div className="max-w-[85%] rounded-2xl rounded-tl-sm border bg-card px-4 py-2.5 text-sm">
            {seller} has picked up your enquiry and will get in touch{phone ? ` on +91 ${phone}` : ""}.
          </div>
        ) : e.status === "Closed" ? (
          <p className="text-xs text-muted-foreground">This enquiry is closed.</p>
        ) : (
          <p className="text-xs text-muted-foreground">
            Waiting for a reply.
            {p.poster.responseRate != null && ` ${seller} responds to ${p.poster.responseRate}% of enquiries.`}
          </p>
        )}
        {p.available && (
          <div className="flex flex-wrap gap-2 pt-1">
            <SiteVisitButton property={p} className="h-9 w-auto border px-4 text-sm" />
          </div>
        )}
      </div>
    </article>
  )
}
