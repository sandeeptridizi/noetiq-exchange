import Link from "next/link"
import {
  TbRosetteDiscountCheck,
  TbCamera,
  TbMapPin,
  TbRuler2,
  TbSofa,
  TbTrendingUp,
  TbKey,
} from "react-icons/tb"

import { CompareToggle, ShortlistButton } from "@/components/property/property-actions"
import { PropertyImage } from "@/components/property/property-image"
import {
  CATEGORY_LABELS,
  TRANSACTION_LABELS,
  formatArea,
  formatPrice,
  pricePerSqft,
  timeAgo,
} from "@/lib/format"
import type { Property } from "@/lib/types"
import { cn } from "@/lib/utils"

function TxBadge({ p }: { p: Property }) {
  return (
    <span
      className={cn(
        "rounded-full px-2.5 py-1 text-[0.7rem] font-semibold tracking-wide uppercase shadow-sm",
        p.transaction === "buy"
          ? "bg-onyx/90 text-gold ring-1 ring-gold/40 backdrop-blur"
          : "bg-white/95 text-foreground dark:bg-black/60 dark:text-white"
      )}
    >
      {TRANSACTION_LABELS[p.transaction]}
    </span>
  )
}

/** A gold hairline that draws across the top of a card on hover. */
function GoldEdge() {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-x-0 top-0 z-10 h-0.5 origin-left scale-x-0 bg-(image:--gilt) transition-transform duration-500 group-hover:scale-x-100"
    />
  )
}

function ImageBadges({ p, showFeatured = true }: { p: Property; showFeatured?: boolean }) {
  return (
    <>
      <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
        <TxBadge p={p} />
        {showFeatured && p.featured && (
          <span className="rounded-full bg-brand gilt px-2.5 py-1 text-[0.7rem] font-semibold tracking-wide uppercase shadow-sm">
            Featured
          </span>
        )}
      </div>
      <div className="absolute right-3 bottom-3 flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[0.7rem] font-medium text-white backdrop-blur">
        <TbCamera className="size-3" />
        {p.images.length}
      </div>
      {p.preLeased && (
        <div className="absolute bottom-3 left-3 flex items-center gap-1 rounded-full bg-success px-2.5 py-1 text-[0.7rem] font-semibold text-white shadow-sm">
          <TbTrendingUp className="size-3" />
          {p.preLeased.roi}% yield
        </div>
      )}
    </>
  )
}

export function PropertyCard({
  property: p,
  className,
  showCompare = true,
  showFeatured = true,
}: {
  property: Property
  className?: string
  showCompare?: boolean
  /** Hide the "Featured" badge, e.g. where the whole section is already featured. */
  showFeatured?: boolean
}) {
  return (
    <article
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-2xl border bg-card shadow-xs transition-all duration-300 hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-xl hover:shadow-brand/10",
        className
      )}
    >
      <GoldEdge />
      <div className="relative aspect-[4/3] overflow-hidden">
        <PropertyImage
          src={p.images[0]}
          alt={p.title}
          className="size-full transition-transform duration-500 group-hover:scale-105"
        />
        <ImageBadges p={p} showFeatured={showFeatured} />
        <ShortlistButton id={p.id} className="absolute top-3 right-3 z-10" />
      </div>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-xl font-bold text-foreground">{formatPrice(p)}</p>
          <p className="text-xs text-muted-foreground">{pricePerSqft(p)}</p>
        </div>
        <h3 className="line-clamp-1 font-semibold">
          <Link href={`/property/${p.id}`} className="after:absolute after:inset-0">
            {p.title}
          </Link>
        </h3>
        <p className="flex items-center gap-1 text-sm text-muted-foreground">
          <TbMapPin className="size-3.5 shrink-0" />
          <span className="truncate">
            {p.locality}, {p.city}
          </span>
        </p>
        <div className="mt-1 flex gap-1.5 overflow-hidden text-xs whitespace-nowrap">
          <span className="rounded-md bg-brand-soft px-2 py-1 font-medium text-brand-ink">{CATEGORY_LABELS[p.category]}</span>
          <span className="rounded-md bg-muted px-2 py-1">{formatArea(p.areaSqft)}</span>
        </div>
        <div className="mt-auto flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            {p.verified && <TbRosetteDiscountCheck className="size-3.5 text-success" />}
            {p.poster.type} · {timeAgo(p.postedOn)}
          </span>
          {showCompare && <CompareToggle id={p.id} className="relative z-10" />}
        </div>
      </div>
    </article>
  )
}

/** Wide result row used on the search page, in the style of portal listings. */
export function PropertyListItem({ property: p }: { property: Property }) {
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border bg-card shadow-xs transition-all duration-300 hover:border-brand/40 hover:shadow-xl hover:shadow-brand/10 sm:flex-row">
      <GoldEdge />
      <div className="relative aspect-[16/10] shrink-0 overflow-hidden sm:aspect-auto sm:w-72 lg:w-80">
        <PropertyImage
          src={p.images[0]}
          alt={p.title}
          className="size-full transition-transform duration-500 group-hover:scale-105 sm:absolute sm:inset-0"
        />
        <ImageBadges p={p} />
        <ShortlistButton id={p.id} className="absolute top-3 right-3 z-10" />
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-3 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 text-xs font-bold tracking-[0.14em] text-brand-ink uppercase">
              <span aria-hidden className="size-1.5 rotate-45 bg-brand" />
              {CATEGORY_LABELS[p.category]}
              {p.projectName ? ` · ${p.projectName}` : ""}
            </p>
            <h3 className="mt-1 text-lg leading-snug font-semibold">
              <Link
                href={`/property/${p.id}`}
                className="transition-colors after:absolute after:inset-0 group-hover:text-brand-ink"
              >
                {p.title}
              </Link>
            </h3>
            <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
              <TbMapPin className="size-3.5 shrink-0" />
              {p.locality}, {p.city}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-xl font-bold whitespace-nowrap sm:text-2xl">{formatPrice(p)}</p>
            <p className="text-xs text-muted-foreground">{pricePerSqft(p)}</p>
          </div>
        </div>

        {/* Values wrap rather than truncate, so "Fully furnished" stays readable on a phone. */}
        <dl className="grid grid-cols-3 divide-x rounded-xl border bg-champagne/60 text-sm">
          <div className="min-w-0 px-2 py-2 sm:px-3">
            <dt className="flex items-center gap-1 text-xs text-muted-foreground">
              <TbRuler2 className="size-3 text-brand-ink" /> Super area
            </dt>
            <dd className="leading-snug font-semibold">{formatArea(p.areaSqft)}</dd>
          </div>
          <div className="min-w-0 px-2 py-2 sm:px-3">
            <dt className="flex items-center gap-1 text-xs text-muted-foreground">
              <TbSofa className="size-3 text-brand-ink" /> Furnishing
            </dt>
            <dd className="leading-snug font-semibold">{p.furnishing}</dd>
          </div>
          <div className="min-w-0 px-2 py-2 sm:px-3">
            <dt className="flex items-center gap-1 text-xs text-muted-foreground">
              <TbKey className="size-3 text-brand-ink" /> Status
            </dt>
            <dd className="leading-snug font-semibold">{p.possession}</dd>
          </div>
        </dl>

        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {p.highlights.map((h) => (
            <li key={h} className="flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-brand" />
              {h}
            </li>
          ))}
        </ul>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t pt-3">
          <div className="flex items-center gap-2 text-sm">
            <span className="flex size-8 items-center justify-center rounded-full bg-onyx text-xs font-bold text-gold ring-2 ring-brand-soft">
              {(p.poster.company ?? p.poster.name).slice(0, 1)}
            </span>
            <span className="leading-tight">
              <span className="flex items-center gap-1 font-medium">
                {p.poster.company ?? p.poster.name}
                {p.poster.verified && <TbRosetteDiscountCheck className="size-3.5 text-success" />}
              </span>
              <span className="text-xs text-muted-foreground">
                {p.poster.type} · Posted {timeAgo(p.postedOn)}
              </span>
            </span>
          </div>
          <div className="relative z-10 flex items-center gap-3">
            <CompareToggle id={p.id} />
            <Link
              href={`/property/${p.id}#contact`}
              className="inline-flex h-9 items-center rounded-full bg-brand gilt px-4 text-sm font-semibold shadow-sm hover:bg-brand/90"
            >
              Contact {p.poster.type}
            </Link>
          </div>
        </div>
      </div>
    </article>
  )
}
