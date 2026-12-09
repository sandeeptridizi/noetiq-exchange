"use client"

import Link from "next/link"
import { CheckIcon, GitCompareArrowsIcon, MinusIcon, PlusIcon, TrophyIcon, XIcon } from "lucide-react"

import { PropertyImage } from "@/components/property/property-image"
import { getPropertySync } from "@/lib/api"
import { CATEGORY_LABELS, TRANSACTION_LABELS, formatArea, formatPrice } from "@/lib/format"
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
      { label: "Carpet area", value: (p) => formatArea(p.carpetSqft) },
      {
        label: "Efficiency",
        value: (p) => `${Math.round((p.carpetSqft / p.areaSqft) * 100)}%`,
        best: (p) => p.carpetSqft / p.areaSqft,
      },
      { label: "Furnishing", value: (p) => p.furnishing },
      { label: "Floor", value: (p) => (p.totalFloors ? `${p.floor} of ${p.totalFloors}` : p.floor) },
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
          p.verified ? <CheckIcon className="mx-auto size-4 text-success" /> : <MinusIcon className="mx-auto size-4 text-muted-foreground" />,
      },
    ],
  },
]

export default function ComparePage() {
  const { compare } = useBuyer()
  const items = compare.map(getPropertySync).filter((p) => p != null)
  const amenities = [...new Set(items.flatMap((p) => p.amenities))]

  if (items.length === 0) {
    return (
      <div className="container-page flex flex-col items-center py-24 text-center">
        <span className="flex size-16 items-center justify-center rounded-2xl bg-primary/8 text-primary dark:text-foreground">
          <GitCompareArrowsIcon className="size-8" />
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

  const cols = `minmax(9rem,12rem) repeat(${items.length + (items.length < MAX_COMPARE ? 1 : 0)}, minmax(13rem,1fr))`

  return (
    <div className="container-page py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">Compare properties</h1>
          <p className="mt-1 text-muted-foreground">
            {items.length} of {MAX_COMPARE} selected ·{" "}
            <span className="inline-flex items-center gap-1">
              <TrophyIcon className="size-3.5 text-brand" /> marks the best value in a row
            </span>
          </p>
        </div>
        <button type="button" onClick={() => buyer.clearCompare()} className="text-sm font-medium text-muted-foreground hover:text-foreground">
          Clear all
        </button>
      </div>

      <div className="mt-6 overflow-x-auto rounded-2xl border bg-card">
        <div className="min-w-fit">
          {/* Header row */}
          <div className="grid border-b" style={{ gridTemplateColumns: cols }}>
            <div className="p-4" />
            {items.map((p) => (
              <div key={p.id} className="relative border-l p-4">
                <button
                  type="button"
                  aria-label={`Remove ${p.title}`}
                  onClick={() => buyer.toggleCompare(p.id)}
                  className="absolute top-6 right-6 z-10 flex size-7 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70"
                >
                  <XIcon className="size-4" />
                </button>
                <PropertyImage src={p.images[0]} alt={p.title} className="aspect-[4/3] w-full rounded-xl" />
                <Link href={`/property/${p.id}`} className="mt-3 line-clamp-2 block font-semibold hover:text-primary">
                  {p.title}
                </Link>
                <p className="mt-1 text-lg font-extrabold">{formatPrice(p)}</p>
                <Link
                  href={`/property/${p.id}#contact`}
                  className="mt-3 inline-flex h-9 w-full items-center justify-center rounded-full bg-brand text-sm font-semibold text-brand-foreground hover:bg-brand/90"
                >
                  Contact {p.poster.type.toLowerCase()}
                </Link>
              </div>
            ))}
            {items.length < MAX_COMPARE && (
              <div className="border-l p-4">
                <Link
                  href="/search"
                  className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed text-sm font-medium text-muted-foreground hover:border-primary hover:text-primary"
                >
                  <PlusIcon className="size-6" /> Add a property
                </Link>
              </div>
            )}
          </div>

          {ROWS.map((g) => (
            <div key={g.group}>
              <div className="bg-muted/60 px-4 py-2 text-xs font-bold tracking-wider text-muted-foreground uppercase">{g.group}</div>
              {g.rows.map((row) => {
                const best = bestIds(row)
                return (
                  <div key={row.label} className="grid border-t text-sm" style={{ gridTemplateColumns: cols }}>
                    <div className="p-4 font-medium text-muted-foreground">{row.label}</div>
                    {items.map((p) => (
                      <div key={p.id} className={cn("flex items-center justify-center gap-1.5 border-l p-4 text-center font-semibold", best.has(p.id) && "bg-success-soft text-success")}>
                        {row.value(p)}
                        {best.has(p.id) && <TrophyIcon className="size-3.5 text-brand" />}
                      </div>
                    ))}
                    {items.length < MAX_COMPARE && <div className="border-l" />}
                  </div>
                )
              })}
            </div>
          ))}

          <div className="bg-muted/60 px-4 py-2 text-xs font-bold tracking-wider text-muted-foreground uppercase">Amenities</div>
          {amenities.map((a) => (
            <div key={a} className="grid border-t text-sm" style={{ gridTemplateColumns: cols }}>
              <div className="p-3 px-4 text-muted-foreground">{a}</div>
              {items.map((p) => (
                <div key={p.id} className="flex items-center justify-center border-l p-3">
                  {p.amenities.includes(a) ? (
                    <CheckIcon className="size-4 text-success" />
                  ) : (
                    <MinusIcon className="size-4 text-muted-foreground/50" />
                  )}
                </div>
              ))}
              {items.length < MAX_COMPARE && <div className="border-l" />}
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
