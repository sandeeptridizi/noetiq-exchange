"use client"

import { Fragment, useEffect, useMemo, useState } from "react"
import { usePathname, useSearchParams } from "next/navigation"
import type { IconType } from "react-icons"
import {
  TbAdjustmentsHorizontal,
  TbArrowsSort,
  TbChevronDown,
  TbLayoutGrid,
  TbList,
  TbMapPin,
  TbPlugConnectedX,
  TbRefresh,
  TbSearch,
  TbSearchOff,
  TbSparkles,
  TbWorld,
  TbX,
} from "react-icons/tb"

import { PropertyCard, PropertyListItem } from "@/components/property/property-card"
import { FilterPanel } from "@/components/search/filter-panel"
import { SaveSearchButton } from "@/components/search/save-search-dialog"
import { GoldDivider, Medallion } from "@/components/site/gold"
import { PageHero } from "@/components/site/page-hero"
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import { toast } from "@/components/ui/toast"
import { filtersToQuery, queryToFilters, searchProperties } from "@/lib/api"
import { CATEGORY_LABELS, formatINR, TRANSACTION_LABELS } from "@/lib/format"
import { errorMessage } from "@/lib/http"
import { useMeta } from "@/lib/meta"
import { primeProperties } from "@/lib/properties"
import type { Property, SearchFilters, SortKey } from "@/lib/types"
import { cn } from "@/lib/utils"

const SORTS: { value: SortKey; label: string }[] = [
  { value: "relevance", label: "Relevance" },
  { value: "newest", label: "Newest first" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "area-desc", label: "Largest area" },
]

const PAGE_SIZE = 12
// Stands for "no city filter" in the city dropdown; never sent to the API.
const ALL_CITIES = "__all"

/** What the API last returned, tagged with the query it answers. */
interface Loaded {
  key: string
  items: Property[]
  total: number
  nextCursor: string | null
  error?: string
}

export function SearchView() {
  const pathname = usePathname()
  const params = useSearchParams()
  // The URL is the source of truth, so results are shareable and survive refresh.
  const filters = useMemo(() => queryToFilters(Object.fromEntries(params.entries())), [params])
  const [view, setView] = useState<"list" | "grid">("list")
  const [mobileFilters, setMobileFilters] = useState(false)
  const [q, setQ] = useState(filters.q ?? "")

  const { cities } = useMeta()
  const cityItems = useMemo(
    () => [{ value: ALL_CITIES, label: "All cities" }, ...cities.map((c) => ({ value: c.name, label: c.name }))],
    [cities]
  )

  const key = useMemo(() => filtersToQuery(filters), [filters])
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let stale = false
    // A short pause so dragging through filters doesn't fire a request per step.
    const timer = setTimeout(() => {
      searchProperties(queryToFilters(Object.fromEntries(new URLSearchParams(key))), { limit: PAGE_SIZE })
        .then((r) => {
          if (stale) return
          primeProperties(r.items)
          setLoaded({ key, items: r.items, total: r.total ?? r.items.length, nextCursor: r.nextCursor })
        })
        .catch((error) => {
          if (!stale) setLoaded({ key, items: [], total: 0, nextCursor: null, error: errorMessage(error) })
        })
    }, 150)
    return () => {
      stale = true
      clearTimeout(timer)
    }
  }, [key, attempt])

  // While a new query is in flight the previous results stay on screen, dimmed.
  const loading = loaded?.key !== key
  const results = loaded?.items ?? []
  const total = loaded?.total ?? 0
  const error = !loading ? loaded?.error : undefined

  async function loadMore() {
    if (!loaded?.nextCursor || loading || loadingMore) return
    setLoadingMore(true)
    try {
      const next = await searchProperties(filters, { limit: PAGE_SIZE, cursor: loaded.nextCursor })
      primeProperties(next.items)
      setLoaded((current) => {
        if (!current || current.key !== loaded.key) return current
        // A listing can move across the cursor while someone pages (its views or
        // promotion changed); show it once.
        const seen = new Set(current.items.map((p) => p.id))
        const items = [...current.items, ...next.items.filter((p) => !seen.has(p.id))]
        return {
          ...current,
          items,
          total: Math.max(current.total, items.length),
          nextCursor: next.nextCursor,
        }
      })
    } catch (e) {
      toast.add({ title: "Couldn't load more properties", description: errorMessage(e), type: "error" })
    } finally {
      setLoadingMore(false)
    }
  }

  function update(patch: Partial<SearchFilters>) {
    const qs = filtersToQuery({ ...filters, ...patch })
    window.history.replaceState(null, "", qs ? `${pathname}?${qs}` : pathname)
  }

  function reset() {
    setQ("")
    update({
      q: undefined,
      transaction: undefined,
      categories: undefined,
      minPrice: undefined,
      maxPrice: undefined,
      minArea: undefined,
      maxArea: undefined,
      furnishing: undefined,
      possession: undefined,
      postedBy: undefined,
      verifiedOnly: undefined,
      preLeasedOnly: undefined,
    })
  }

  const chips = activeChips(filters, update)
  // "Office Space for sale" in white, then "in Pune" in gold.
  const subject = [
    filters.categories?.length === 1 ? CATEGORY_LABELS[filters.categories[0]] : "Commercial properties",
    filters.transaction ? TRANSACTION_LABELS[filters.transaction].toLowerCase() : null,
  ]
    .filter(Boolean)
    .join(" ")
  const place = filters.city ? `in ${filters.city}` : "across India"

  return (
    <>
      <PageHero
        compact
        crumbs={[
          { label: "Home", href: "/" },
          { label: filters.city ?? "India", href: filters.city ? `/search?city=${encodeURIComponent(filters.city)}` : "/search" },
          { label: "Search" },
        ]}
        eyebrow="Property search"
        title={subject}
        highlight={place}
        description={
          <p aria-live="polite">
            {!loaded ? (
              "Searching verified listings…"
            ) : (
              <>
                <span className="font-semibold text-gold">{total.toLocaleString("en-IN")}</span>{" "}
                {total === 1 ? "property" : "properties"} found
                {filters.q ? (
                  <>
                    {" "}for <span className="font-medium text-white">“{filters.q}”</span>
                  </>
                ) : null}
              </>
            )}
          </p>
        }
        aside={<SaveSearchButton filters={filters} inverted />}
      >
        {/* Search bar, in a fine gold frame */}
        <div className="rounded-[calc(var(--radius)*1.8+1px)] bg-gradient-to-r from-gold/60 via-gold/20 to-gold/60 p-px shadow-[0_30px_80px_-30px] shadow-gold/35">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              update({ q: q.trim() || undefined })
            }}
            className="flex flex-col gap-2 rounded-[calc(var(--radius)*1.8)] bg-card p-2 text-foreground sm:flex-row"
          >
        <Select
          items={cityItems}
          value={filters.city ?? ALL_CITIES}
          onValueChange={(v) => update({ city: !v || v === ALL_CITIES ? undefined : (v as string) })}
        >
          <SelectTrigger
            aria-label="City"
            className="h-11! w-full cursor-pointer gap-2 rounded-xl bg-muted px-3.5 font-medium hover:bg-muted/80 sm:w-48 data-popup-open:ring-3 data-popup-open:ring-ring/30 [&>svg:last-child]:transition-transform data-popup-open:[&>svg:last-child]:rotate-180"
          >
            <TbMapPin className="size-4 text-brand-ink" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false} align="start" sideOffset={6} className="max-h-72 min-w-52 rounded-2xl p-1.5">
            {cityItems.map((c, i) => (
              <Fragment key={c.value}>
                <SelectItem value={c.value} className="rounded-xl py-2.5 data-selected:font-semibold data-selected:text-brand-ink">
                  {c.value === ALL_CITIES ? <TbWorld className="size-4 text-muted-foreground" /> : <TbMapPin className="size-4 text-muted-foreground" />}
                  {c.label}
                </SelectItem>
                {i === 0 && cityItems.length > 1 && <SelectSeparator className="mx-1" />}
              </Fragment>
            ))}
          </SelectContent>
        </Select>
        <div className="flex flex-1 items-center gap-2 px-2">
          <TbSearch className="size-4.5 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Locality, project, landmark or developer"
            aria-label="Search"
            className="h-11 w-full bg-transparent outline-none placeholder:text-muted-foreground"
          />
        </div>
            <button
              type="submit"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand gilt px-6 font-semibold shadow-md shadow-brand/25"
            >
              <TbSearch className="size-4" /> Search
            </button>
          </form>
        </div>
      </PageHero>

      <div className="container-page grid grid-cols-1 gap-8 py-8 lg:grid-cols-[17.5rem_1fr] lg:py-10">
        <aside className="hidden lg:block">
          {/* The gold rule along the top marks the panel as the page's controls. */}
          <div className="sticky top-24 max-h-[calc(100svh-7rem)] overflow-y-auto rounded-2xl border border-t-2 border-t-brand bg-card p-5 shadow-sm">
            <FilterPanel filters={filters} onChange={update} onReset={reset} />
          </div>
        </aside>

        <div className="min-w-0">
          {/* Toolbar: active filters on the left, sort and layout on the right. */}
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border bg-card p-2 shadow-xs">
            <button
              type="button"
              onClick={() => setMobileFilters(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-onyx px-3.5 text-sm font-semibold text-gold lg:hidden"
            >
              <TbAdjustmentsHorizontal className="size-4" /> Filters
              {chips.length > 0 && (
                <span className="rounded-full bg-gold px-1.5 text-xs text-gold-foreground">{chips.length}</span>
              )}
            </button>
            {chips.length === 0 ? (
              <span className="hidden items-center gap-2 px-2 text-sm text-muted-foreground sm:inline-flex">
                <TbSparkles className="size-4 text-brand-ink" /> Showing all listings
              </span>
            ) : (
              chips.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={c.clear}
                  aria-label={`Remove filter: ${c.label}`}
                  className="group inline-flex h-8 items-center gap-1.5 rounded-full border border-brand/30 bg-brand-soft pr-1.5 pl-3 text-xs font-semibold text-brand-ink transition-colors hover:border-brand hover:bg-brand/25"
                >
                  {c.label}
                  <span className="flex size-5 items-center justify-center rounded-full bg-brand/25 transition-colors group-hover:bg-onyx group-hover:text-gold">
                    <TbX className="size-3" />
                  </span>
                </button>
              ))
            )}
            {chips.length > 1 && (
              <button type="button" onClick={reset} className="px-1.5 text-xs font-semibold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                Clear all
              </button>
            )}
            <div className="ml-auto flex items-center gap-2">
              <Select items={SORTS} value={filters.sort ?? "relevance"} onValueChange={(v) => v && update({ sort: v as SortKey })}>
                <SelectTrigger
                  aria-label="Sort by"
                  className="h-9! cursor-pointer gap-2 rounded-full border-border bg-background pr-3 pl-3.5 hover:border-brand/50 data-popup-open:border-ring data-popup-open:ring-3 data-popup-open:ring-ring/30 [&>svg:last-child]:transition-transform data-popup-open:[&>svg:last-child]:rotate-180"
                >
                  <TbArrowsSort className="size-4 text-brand-ink" />
                  <span className="text-muted-foreground">Sort:</span>
                  <SelectValue className="font-semibold" />
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false} align="end" sideOffset={6} className="min-w-52 rounded-2xl p-1.5">
                  {SORTS.map((s) => (
                    <SelectItem key={s.value} value={s.value} className="rounded-xl py-2.5 data-selected:font-semibold data-selected:text-brand-ink">
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="hidden rounded-full border bg-background p-0.5 sm:flex">
                {(["list", "grid"] as const).map((v) => {
                  const Icon = v === "list" ? TbList : TbLayoutGrid
                  return (
                    <button
                      key={v}
                      type="button"
                      aria-label={`${v} view`}
                      aria-pressed={view === v}
                      onClick={() => setView(v)}
                      className={cn(
                        "flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground",
                        view === v && "bg-onyx text-gold hover:text-gold"
                      )}
                    >
                      <Icon className="size-4" />
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          {!loaded ? (
            <div className="mt-5 flex flex-col gap-4" aria-busy="true" aria-label="Loading properties">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-48 animate-pulse rounded-2xl border bg-muted/60" />
              ))}
            </div>
          ) : error ? (
            <StateCard
              icon={TbPlugConnectedX}
              tone="onyx"
              title="We couldn't load properties"
              body={error}
              actions={
                <button
                  type="button"
                  onClick={() => {
                    setLoaded(null)
                    setAttempt((n) => n + 1)
                  }}
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-brand gilt px-6 text-sm font-semibold shadow-md shadow-brand/20"
                >
                  <TbRefresh className="size-4" /> Try again
                </button>
              }
            />
          ) : results.length === 0 ? (
            <StateCard
              icon={TbSearchOff}
              title="No properties match these filters"
              body="Try widening your budget or area, or save this search to check back later."
              actions={
                <>
                  <button type="button" onClick={reset} className="inline-flex h-10 items-center rounded-full bg-brand gilt px-5 text-sm font-semibold">
                    Clear filters
                  </button>
                  <SaveSearchButton filters={filters} />
                </>
              }
            />
          ) : view === "list" ? (
            <div className={cn("mt-5 flex flex-col gap-4 transition-opacity", loading && "opacity-50")}>
              {results.map((p) => (
                <PropertyListItem key={p.id} property={p} />
              ))}
            </div>
          ) : (
            <div className={cn("mt-5 grid grid-cols-1 gap-5 transition-opacity sm:grid-cols-2 xl:grid-cols-3", loading && "opacity-50")}>
              {results.map((p) => (
                <PropertyCard key={p.id} property={p} className="hover:border-brand/50 hover:shadow-brand/15" />
              ))}
            </div>
          )}

          {loaded && !error && loaded.nextCursor && (
            <div className="mt-10 flex flex-col items-center gap-3">
              <GoldDivider />
              <p className="text-xs text-muted-foreground">
                Showing <span className="font-semibold text-foreground">{results.length}</span> of{" "}
                {total.toLocaleString("en-IN")}
              </p>
              {/* How far through the results the buyer is. */}
              <div aria-hidden className="h-1 w-48 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-(image:--gilt)" style={{ width: `${Math.min(100, (results.length / Math.max(total, 1)) * 100)}%` }} />
              </div>
              <button
                type="button"
                onClick={loadMore}
                disabled={loadingMore || loading}
                className="mt-1 inline-flex h-11 items-center gap-2 rounded-full border border-brand/50 bg-card px-6 text-sm font-semibold transition-colors hover:border-brand hover:bg-brand hover:text-brand-foreground disabled:opacity-60"
              >
                {loadingMore ? "Loading…" : "Show more properties"}
                <TbChevronDown className="size-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      <Sheet open={mobileFilters} onOpenChange={setMobileFilters}>
        {/* No corner close button: it would sit on top of the panel's "Clear all". The footer button closes the sheet. */}
        <SheetContent side="left" showCloseButton={false} className="overflow-y-auto p-5">
          <SheetTitle className="sr-only">Filters</SheetTitle>
          <FilterPanel filters={filters} onChange={update} onReset={reset} />
          {/* -bottom-5 and -mb-5 cancel the sheet's padding, so the bar sits flush with its bottom edge. */}
          <div className="sticky -bottom-5 -mx-5 mt-4 -mb-5 shrink-0 border-t bg-popover p-3">
            <button
              type="button"
              onClick={() => setMobileFilters(false)}
              className="h-11 w-full rounded-full bg-brand gilt font-semibold"
            >
              {loading ? "Searching…" : `Show ${total.toLocaleString("en-IN")} ${total === 1 ? "property" : "properties"}`}
            </button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}

/** The empty and error states: a gold medallion over a short message. */
function StateCard({
  icon,
  tone = "gilt",
  title,
  body,
  actions,
}: {
  icon: IconType
  tone?: "gilt" | "onyx"
  title: string
  body: string
  actions: React.ReactNode
}) {
  return (
    <div className="relative isolate mt-5 flex flex-col items-center overflow-hidden rounded-3xl border bg-card px-6 py-16 text-center sm:py-20">
      <div aria-hidden className="absolute -top-24 left-1/2 -z-10 h-48 w-[36rem] -translate-x-1/2 rounded-full bg-brand/15 blur-[80px]" />
      <Medallion icon={icon} tone={tone} />
      <h2 className="mt-6 text-xl font-bold">{title}</h2>
      <GoldDivider className="mt-3" />
      <p className="mt-3 max-w-sm text-sm text-muted-foreground">{body}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">{actions}</div>
    </div>
  )
}

function activeChips(f: SearchFilters, update: (p: Partial<SearchFilters>) => void) {
  const chips: { key: string; label: string; clear: () => void }[] = []
  const suffix = f.transaction && f.transaction !== "buy" ? "/mo" : ""
  if (f.transaction) chips.push({ key: "tx", label: TRANSACTION_LABELS[f.transaction], clear: () => update({ transaction: undefined }) })
  f.categories?.forEach((c) =>
    chips.push({
      key: `c-${c}`,
      label: CATEGORY_LABELS[c],
      clear: () => update({ categories: f.categories!.filter((x) => x !== c).length ? f.categories!.filter((x) => x !== c) : undefined }),
    })
  )
  if (f.minPrice != null) chips.push({ key: "minP", label: `Min ${formatINR(f.minPrice)}${suffix}`, clear: () => update({ minPrice: undefined }) })
  if (f.maxPrice != null) chips.push({ key: "maxP", label: `Max ${formatINR(f.maxPrice)}${suffix}`, clear: () => update({ maxPrice: undefined }) })
  if (f.minArea != null) chips.push({ key: "minA", label: `≥ ${f.minArea.toLocaleString("en-IN")} sq.ft`, clear: () => update({ minArea: undefined }) })
  if (f.maxArea != null) chips.push({ key: "maxA", label: `≤ ${f.maxArea.toLocaleString("en-IN")} sq.ft`, clear: () => update({ maxArea: undefined }) })
  f.furnishing?.forEach((x) =>
    chips.push({ key: `f-${x}`, label: x, clear: () => update({ furnishing: f.furnishing!.filter((y) => y !== x).length ? f.furnishing!.filter((y) => y !== x) : undefined }) })
  )
  if (f.possession) chips.push({ key: "pos", label: f.possession, clear: () => update({ possession: undefined }) })
  f.postedBy?.forEach((x) =>
    chips.push({ key: `p-${x}`, label: `By ${x}`, clear: () => update({ postedBy: f.postedBy!.filter((y) => y !== x).length ? f.postedBy!.filter((y) => y !== x) : undefined }) })
  )
  if (f.verifiedOnly) chips.push({ key: "ver", label: "Verified", clear: () => update({ verifiedOnly: undefined }) })
  if (f.preLeasedOnly) chips.push({ key: "pre", label: "Pre-leased", clear: () => update({ preLeasedOnly: undefined }) })
  return chips
}
