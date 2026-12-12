"use client"

import Link from "next/link"
import { TbCheck, TbGitCompare, TbMinus, TbPlus, TbTrophy, TbX } from "react-icons/tb"

import { PropertyImage } from "@/components/property/property-image"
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

  if (loading && items.length === 0) {
    return (
      <div className="container-page py-8" aria-busy="true" aria-label="Loading comparison">
        <div className="h-9 w-64 animate-pulse rounded-lg bg-muted" />
        <div className="mt-6 h-[32rem] animate-pulse rounded-2xl bg-muted" />
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="container-page flex flex-col items-center py-24 text-center">
        <span className="flex size-16 items-center justify-center rounded-2xl bg-primary/8 text-primary dark:text-foreground">
          <TbGitCompare className="size-8" />
        </span>
        <h1 className="mt-5 text-2xl font-bold">Compare properties side by side</h1>
        <p className="mt-2 max-w-md text-muted-foreground">
          Tick <strong>Compare</strong> on up to {MAX_COMPARE} listings to see price, area,
          efficiency, terms and amenities next to each other.
        </p>
        <Link href="/search" className="mt-6 inline-flex h-11 items-center rounded-full bg-brand px-6 font-semibold text-brand-foreground hover:bg-brand/90">
          Browse properties
        </Link>
      </div>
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
    <div className="container-page py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">Compare properties</h1>
          <p className="mt-1 text-muted-foreground">
            {items.length} of {MAX_COMPARE} selected ·{" "}
            <span className="inline-flex items-center gap-1">
              <TbTrophy className="size-3.5 text-brand" /> marks the best value in a row
            </span>
          </p>
        </div>
        <div className="flex items-center gap-4">
          {canAdd && (
            <Link href="/search" className="inline-flex items-center gap-1 text-sm font-semibold text-primary sm:hidden dark:text-foreground">
              <TbPlus className="size-4" /> Add property
            </Link>
          )}
          <button type="button" onClick={() => buyer.clearCompare()} className="text-sm font-medium text-muted-foreground hover:text-foreground">
            Clear all
          </button>
        </div>
      </div>
      {items.length > 2 && (
        <p className="mt-2 text-xs text-muted-foreground sm:hidden">Swipe sideways to see every property.</p>
      )}

      <div className="mt-6 overflow-x-auto rounded-2xl border bg-card">
        <div className="min-w-fit [--add:0px] [--col:7.4rem] [--label:5.5rem] sm:[--add:minmax(13rem,1fr)] sm:[--col:13rem] sm:[--label:9rem]">
          {/* Header row */}
          <div className="grid border-b" style={{ gridTemplateColumns: cols }}>
            <div className={cn("p-2.5 sm:p-4", labelCell)} />
            {items.map((p) => (
              <div key={p.id} className="relative min-w-0 border-l p-2 sm:p-4">
                <button
                  type="button"
                  aria-label={`Remove ${p.title}`}
                  onClick={() => buyer.toggleCompare(p.id)}
                  className="absolute top-3.5 right-3.5 z-10 flex size-7 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70 sm:top-6 sm:right-6"
                >
                  <TbX className="size-4" />
                </button>
                <PropertyImage src={p.images[0]} alt={p.title} className="aspect-[4/3] w-full rounded-xl" />
                <Link href={`/property/${p.id}`} className="mt-2 line-clamp-3 block text-sm leading-snug font-semibold hover:text-primary sm:mt-3 sm:line-clamp-2 sm:text-base">
                  {p.title}
                </Link>
                <p className="mt-1 text-base font-extrabold sm:text-lg">{formatPrice(p)}</p>
                <Link
                  href={`/property/${p.id}#contact`}
                  className="mt-2 inline-flex h-9 w-full items-center justify-center rounded-full bg-brand text-sm font-semibold text-brand-foreground hover:bg-brand/90 sm:mt-3"
                >
                  Contact<span className="hidden sm:inline">&nbsp;{p.poster.type.toLowerCase()}</span>
                </Link>
              </div>
            ))}
            {canAdd && (
              <div className="hidden border-l p-4 sm:block">
                <Link
                  href="/search"
                  className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed text-sm font-medium text-muted-foreground hover:border-primary hover:text-primary"
                >
                  <TbPlus className="size-6" /> Add a property
                </Link>
              </div>
            )}
          </div>

          {ROWS.map((g) => (
            <div key={g.group}>
              <div className="bg-muted/60 px-2.5 py-2 text-xs font-bold tracking-wider text-muted-foreground uppercase sm:px-4">
                <span className="sticky left-2.5 inline-block sm:left-4">{g.group}</span>
              </div>
              {g.rows.map((row) => {
                const best = bestIds(row)
                return (
                  <div key={row.label} className="grid border-t text-sm" style={{ gridTemplateColumns: cols }}>
                    <div className={cn("flex items-center p-2.5 text-xs font-medium text-muted-foreground sm:p-4 sm:text-sm", labelCell)}>{row.label}</div>
                    {items.map((p) => (
                      <div key={p.id} className={cn("flex min-w-0 items-center justify-center gap-1.5 border-l p-2.5 text-center text-[0.8125rem] leading-snug font-semibold sm:p-4 sm:text-sm", best.has(p.id) && "bg-success-soft text-success")}>
                        {row.value(p)}
                        {best.has(p.id) && <TbTrophy className="size-3.5 shrink-0 text-brand" />}
                      </div>
                    ))}
                    {canAdd && <div className="hidden border-l sm:block" />}
                  </div>
                )
              })}
            </div>
          ))}

          <div className="bg-muted/60 px-2.5 py-2 text-xs font-bold tracking-wider text-muted-foreground uppercase sm:px-4">
            <span className="sticky left-2.5 inline-block sm:left-4">Amenities</span>
          </div>
          {amenities.map((a) => (
            <div key={a} className="grid border-t text-sm" style={{ gridTemplateColumns: cols }}>
              <div className={cn("flex items-center p-2.5 text-xs text-muted-foreground sm:px-4 sm:py-3 sm:text-sm", labelCell)}>{a}</div>
              {items.map((p) => (
                <div key={p.id} className="flex items-center justify-center border-l p-3">
                  {p.amenities.includes(a) ? (
                    <TbCheck className="size-4 text-success" />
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
      <p className="mt-3 text-xs text-muted-foreground">
        Annual rent on pre-leased assets is shown as yield on asking price. Figures are as listed by sellers; verify details during your site visit.
      </p>
    </div>
  )
}
