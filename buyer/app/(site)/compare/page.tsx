"use client"

import Link from "next/link"
import { TbArrowRight, TbCheck, TbGitCompare, TbMinus, TbPlus, TbTrash, TbTrophy, TbX } from "react-icons/tb"

import { PropertyImage } from "@/components/property/property-image"
import { Medallion } from "@/components/site/gold"
import { PageHero } from "@/components/site/page-hero"
import { CATEGORY_LABELS, TRANSACTION_LABELS, formatArea, formatPrice } from "@/lib/format"
import { useProperties } from "@/lib/properties"
import { buyer, MAX_COMPARE, useBuyer } from "@/lib/store"
import type { Property } from "@/lib/types"
import { cn } from "@/lib/utils"

type Row = {
  label: string
  value: (p: Property) => React.ReactNode
  /** Numeric score; the highest gets the "best" highlight. */
  best?: (p: Property) => number | undefined
}

const perSqft = (p: Property) => p.price / p.areaSqft

const ROWS: { group: string; rows: Row[] }[] = [
  {
    group: "Price",
    rows: [
      { label: "Price", value: (p) => formatPrice(p) },
      {
        label: "Price per sq.ft",
        value: (p) => `₹${Math.round(perSqft(p)).toLocaleString("en-IN")}${p.transaction === "buy" ? "" : "/mo"}`,
        best: (p) => -perSqft(p),
      },
      { label: "Maintenance", value: (p) => (p.maintenancePerSqft ? `₹${p.maintenancePerSqft}/sq.ft` : "—") },
      { label: "Security deposit", value: (p) => (p.securityDepositMonths ? `${p.securityDepositMonths} months` : "—") },
      { label: "Rental yield", value: (p) => (p.preLeased ? `${p.preLeased.roi}%` : "—"), best: (p) => p.preLeased?.roi },
    ],
  },
  {
    group: "Space",
    rows: [
      { label: "Type", value: (p) => CATEGORY_LABELS[p.category] },
      { label: "Transaction", value: (p) => TRANSACTION_LABELS[p.transaction] },
      { label: "Super area", value: (p) => formatArea(p.areaSqft), best: (p) => p.areaSqft },
      { label: "Carpet area", value: (p) => (p.carpetSqft ? formatArea(p.carpetSqft) : "—") },
      {
        label: "Efficiency",
        value: (p) => (p.carpetSqft ? `${Math.round((p.carpetSqft / p.areaSqft) * 100)}%` : "—"),
        best: (p) => (p.carpetSqft ? p.carpetSqft / p.areaSqft : undefined),
      },
      { label: "Furnishing", value: (p) => p.furnishing },
      { label: "Floor", value: (p) => (p.floor ? (p.totalFloors ? `${p.floor} of ${p.totalFloors}` : p.floor) : "—") },
      { label: "Parking", value: (p) => p.parking || "—", best: (p) => p.parking },
    ],
  },
  {
    group: "Status & terms",
    rows: [
      { label: "Possession", value: (p) => p.possession },
      { label: "Property age", value: (p) => (p.ageYears ? `${p.ageYears} yrs` : "New") },
      { label: "Lock-in", value: (p) => (p.lockInMonths ? `${p.lockInMonths} months` : p.preLeased ? `${p.preLeased.lockInYears} yrs (tenant)` : "—") },
      { label: "Location", value: (p) => `${p.locality}, ${p.city}` },
      { label: "Posted by", value: (p) => `${p.poster.company ?? p.poster.name} (${p.poster.type})` },
      {
        label: "Verified",
        value: (p) =>
          p.verified ? <TbCheck className="mx-auto size-4 text-success" /> : <TbMinus className="mx-auto size-4 text-muted-foreground" />,
      },
    ],
  },
]

export default function ComparePage() {
  const { compare } = useBuyer()
  const { items, loading } = useProperties(compare)
  const amenities = [...new Set(items.flatMap((p) => p.amenities))]

  const crumbs = [{ label: "Home", href: "/" }, { label: "Compare" }]

  if (loading && items.length === 0) {
    return (
      <>
        <PageHero compact crumbs={crumbs} eyebrow="Side by side" title="Compare" highlight="properties" />
        <div className="container-page py-10" aria-busy="true" aria-label="Loading comparison">
          <div className="h-[32rem] animate-pulse rounded-3xl bg-muted" />
        </div>
      </>
    )
  }

  if (items.length === 0) {
    return (
      <>
        <PageHero
          crumbs={crumbs}
          eyebrow="Side by side"
          title="Compare properties"
          highlight="side by side."
          description={
            <>
              Tick <strong className="font-semibold text-gold">Compare</strong> on up to {MAX_COMPARE} listings to see price, area,
              efficiency, terms and amenities next to each other.
            </>
          }
          aside={<Medallion icon={TbGitCompare} size="lg" className="ring-gold/15" />}
        >
          <Link href="/search" className="inline-flex h-12 items-center gap-2 rounded-full bg-brand gilt px-7 font-semibold shadow-lg shadow-gold/25">
            Browse properties <TbArrowRight className="size-4" />
          </Link>
        </PageHero>

        <ol className="container-page grid gap-4 pt-12 sm:grid-cols-3">
          {[
            { title: "Tick Compare", body: "On any listing card or property page." },
            { title: `Pick up to ${MAX_COMPARE}`, body: "They wait in the tray at the bottom of the screen." },
            { title: "See the winner", body: "The best value in each row is marked in gold." },
          ].map((s, i) => (
            <li key={s.title} className="flex items-start gap-4 rounded-3xl border bg-card p-5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-onyx font-heading font-bold text-gold">{i + 1}</span>
              <span>
                <span className="block font-semibold">{s.title}</span>
                <span className="block text-sm text-muted-foreground">{s.body}</span>
              </span>
            </li>
          ))}
        </ol>
      </>
    )
  }

  const bestIds = (row: Row) => {
    if (!row.best || items.length < 2) return new Set<string>()
    const scored = items.map((p) => ({ id: p.id, s: row.best!(p) })).filter((x) => x.s != null && x.s !== 0)
    if (scored.length < 2) return new Set<string>()
    const top = Math.max(...scored.map((x) => x.s!))
    return new Set(scored.filter((x) => x.s === top).map((x) => x.id))
  }

  const canAdd = items.length < MAX_COMPARE
  // A label column, then one column per property and a trailing "add" column.
  // The widths come from CSS variables set on the table: on a phone the columns
  // are narrow enough for two properties to sit side by side and the "add"
  // column is dropped (--add is 0 below `sm`).
  const cols = `minmax(var(--label),12rem) repeat(${items.length}, minmax(var(--col),1fr))${canAdd ? " var(--add)" : ""}`
  // The label column stays put while the properties scroll sideways under it.
  const labelCell = "sticky left-0 z-20 bg-card shadow-[1px_0_0_var(--border)]"

  return (
    <>
    <PageHero
      compact
      crumbs={crumbs}
      eyebrow={`${items.length} of ${MAX_COMPARE} selected`}
      title="Compare"
      highlight="properties"
      description={
        <p className="inline-flex items-center gap-2 text-base">
          <span className="flex size-6 items-center justify-center rounded-full bg-brand gilt">
            <TbTrophy className="size-3.5" />
          </span>
          marks the best value in each row
        </p>
      }
      aside={
        <div className="flex flex-wrap items-center gap-2">
          {canAdd && (
            <Link href="/search" className="inline-flex h-10 items-center gap-1.5 rounded-full bg-brand gilt px-4 text-sm font-semibold shadow-lg shadow-gold/20">
              <TbPlus className="size-4" /> Add property
            </Link>
          )}
          <button
            type="button"
            onClick={() => buyer.clearCompare()}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-gold/30 px-4 text-sm font-medium text-white/80 transition-colors hover:border-gold hover:text-gold"
          >
            <TbTrash className="size-4" /> Clear all
          </button>
        </div>
      }
    />
    <div className="container-page pt-10">
      {items.length > 2 && (
        <p className="mb-3 text-xs text-muted-foreground sm:hidden">Swipe sideways to see every property.</p>
      )}

      <div className="overflow-x-auto rounded-3xl border bg-card shadow-sm">
        <div className="min-w-fit [--add:0px] [--col:7.4rem] [--label:5.5rem] sm:[--add:minmax(13rem,1fr)] sm:[--col:13rem] sm:[--label:9rem]">
          {/* Header row */}
          <div className="grid" style={{ gridTemplateColumns: cols }}>
            <div className={cn("p-2.5 sm:p-4", labelCell)} />
            {items.map((p) => (
              <div key={p.id} className="relative min-w-0 border-l p-2 sm:p-4">
                <button
                  type="button"
                  aria-label={`Remove ${p.title}`}
                  onClick={() => buyer.toggleCompare(p.id)}
                  className="absolute top-3.5 right-3.5 z-10 flex size-7 items-center justify-center rounded-full bg-onyx/70 text-white ring-1 ring-gold/30 backdrop-blur transition-colors hover:bg-onyx hover:text-gold sm:top-6 sm:right-6"
                >
                  <TbX className="size-4" />
                </button>
                <PropertyImage src={p.images[0]} alt={p.title} className="aspect-[4/3] w-full rounded-xl ring-1 ring-black/5" />
                <Link href={`/property/${p.id}`} className="mt-2 line-clamp-3 block text-sm leading-snug font-semibold transition-colors hover:text-brand-ink sm:mt-3 sm:line-clamp-2 sm:text-base">
                  {p.title}
                </Link>
                <p className="mt-1 font-heading text-base font-extrabold sm:text-lg">{formatPrice(p)}</p>
                <Link
                  href={`/property/${p.id}#contact`}
                  className="mt-2 inline-flex h-9 w-full items-center justify-center rounded-full bg-brand gilt text-sm font-semibold hover:bg-brand/90 sm:mt-3"
                >
                  Contact<span className="hidden sm:inline">&nbsp;{p.poster.type.toLowerCase()}</span>
                </Link>
              </div>
            ))}
            {canAdd && (
              <div className="hidden border-l p-4 sm:block">
                <Link
                  href="/search"
                  className="group flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-brand/40 bg-champagne/50 text-sm font-medium text-muted-foreground transition-colors hover:border-brand hover:bg-brand-soft hover:text-brand-ink"
                >
                  <span className="flex size-11 items-center justify-center rounded-full bg-brand gilt transition-transform group-hover:rotate-90">
                    <TbPlus className="size-5" />
                  </span>
                  Add a property
                </Link>
              </div>
            )}
          </div>

          {ROWS.map((g) => (
            <div key={g.group}>
              <GroupRow label={g.group} />
              {g.rows.map((row) => {
                const best = bestIds(row)
                return (
                  <div key={row.label} className="grid border-t text-sm" style={{ gridTemplateColumns: cols }}>
                    <div className={cn("flex items-center p-2.5 text-xs font-medium text-muted-foreground sm:p-4 sm:text-sm", labelCell)}>{row.label}</div>
                    {items.map((p) => (
                      <div key={p.id} className={cn("flex min-w-0 items-center justify-center gap-1.5 border-l p-2.5 text-center text-[0.8125rem] leading-snug font-semibold sm:p-4 sm:text-sm", best.has(p.id) && "bg-brand-soft text-brand-ink")}>
                        {row.value(p)}
                        {best.has(p.id) && (
                          <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-brand gilt">
                            <TbTrophy className="size-3" />
                          </span>
                        )}
                      </div>
                    ))}
                    {canAdd && <div className="hidden border-l sm:block" />}
                  </div>
                )
              })}
            </div>
          ))}

          <GroupRow label="Amenities" />
          {amenities.map((a) => (
            <div key={a} className="grid border-t text-sm" style={{ gridTemplateColumns: cols }}>
              <div className={cn("flex items-center p-2.5 text-xs text-muted-foreground sm:px-4 sm:py-3 sm:text-sm", labelCell)}>{a}</div>
              {items.map((p) => (
                <div key={p.id} className="flex items-center justify-center border-l p-3">
                  {p.amenities.includes(a) ? (
                    <span className="flex size-6 items-center justify-center rounded-full bg-brand-soft text-brand-ink ring-1 ring-brand/30">
                      <TbCheck className="size-3.5" />
                    </span>
                  ) : (
                    <TbMinus className="size-4 text-muted-foreground/50" />
                  )}
                </div>
              ))}
              {canAdd && <div className="hidden border-l sm:block" />}
            </div>
          ))}
        </div>
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        Annual rent on pre-leased assets is shown as yield on asking price. Figures are as listed by sellers; verify details during your site visit.
      </p>
    </div>
    </>
  )
}

/** A band naming a group of rows; the label stays put while the table scrolls sideways. */
function GroupRow({ label }: { label: string }) {
  return (
    <div className="border-t bg-champagne px-2.5 py-2.5 text-xs font-bold tracking-[0.16em] text-brand-ink uppercase sm:px-4">
      <span className="sticky left-2.5 inline-flex items-center gap-2 sm:left-4">
        <span aria-hidden className="size-1.5 rotate-45 bg-brand" />
        {label}
      </span>
    </div>
  )
}
