"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import {
  ChevronRightIcon,
  LayoutGridIcon,
  ListIcon,
  SearchIcon,
  SearchXIcon,
  SlidersHorizontalIcon,
  XIcon,
} from "lucide-react"

import { PropertyCard, PropertyListItem } from "@/components/property/property-card"
import { FilterPanel } from "@/components/search/filter-panel"
import { SaveSearchButton } from "@/components/search/save-search-dialog"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import { filterProperties, filtersToQuery, queryToFilters } from "@/lib/api"
import { CATEGORY_LABELS, formatINR, TRANSACTION_LABELS } from "@/lib/format"
import { CITIES } from "@/lib/mock-data"
import type { SearchFilters, SortKey } from "@/lib/types"
import { cn } from "@/lib/utils"

const SORTS: { value: SortKey; label: string }[] = [
  { value: "relevance", label: "Relevance" },
  { value: "newest", label: "Newest first" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "area-desc", label: "Largest area" },
]

export function SearchView() {
  const pathname = usePathname()
  const params = useSearchParams()
  // The URL is the source of truth, so results are shareable and survive refresh.
  const filters = useMemo(() => queryToFilters(Object.fromEntries(params.entries())), [params])
  const [view, setView] = useState<"list" | "grid">("list")
  const [mobileFilters, setMobileFilters] = useState(false)
  const [q, setQ] = useState(filters.q ?? "")

  const results = useMemo(() => filterProperties(filters), [filters])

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
  const heading = [
    filters.categories?.length === 1 ? CATEGORY_LABELS[filters.categories[0]] : "Commercial properties",
    filters.transaction ? TRANSACTION_LABELS[filters.transaction].toLowerCase() : null,
    filters.city ? `in ${filters.city}` : "across India",
  ]
    .filter(Boolean)
    .join(" ")

  return (
    <div className="container-page py-6 lg:py-8">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-muted-foreground">
        <Link href="/" className="hover:text-foreground">Home</Link>
        <ChevronRightIcon className="size-3" />
        <span>{filters.city ?? "India"}</span>
        <ChevronRightIcon className="size-3" />
        <span className="text-foreground">Search</span>
      </nav>

      {/* Search bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          update({ q: q.trim() || undefined })
        }}
        className="mt-4 flex flex-col gap-2 rounded-2xl border bg-card p-2 shadow-xs sm:flex-row"
      >
        <select
          aria-label="City"
          value={filters.city ?? ""}
          onChange={(e) => update({ city: e.target.value || undefined })}
          className="h-11 cursor-pointer rounded-xl bg-muted px-3 text-sm font-medium outline-none sm:w-44"
        >
          <option value="">All cities</option>
          {CITIES.map((c) => (
            <option key={c.name} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>
        <div className="flex flex-1 items-center gap-2 px-2">
          <SearchIcon className="size-4.5 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Locality, project, landmark or developer"
            aria-label="Search"
            className="h-11 w-full bg-transparent outline-none placeholder:text-muted-foreground"
          />
        </div>
        <button type="submit" className="h-11 rounded-xl bg-brand px-6 font-semibold text-brand-foreground hover:bg-brand/90">
          Search
        </button>
      </form>

      <div className="mt-6 grid gap-8 lg:grid-cols-[17.5rem_1fr]">
        <aside className="hidden lg:block">
          <div className="sticky top-24 max-h-[calc(100svh-7rem)] overflow-y-auto rounded-2xl border bg-card p-5">
            <FilterPanel filters={filters} onChange={update} onReset={reset} />
          </div>
        </aside>

        <div className="min-w-0">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold sm:text-2xl">{heading}</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {results.length} {results.length === 1 ? "property" : "properties"} found
                {filters.q ? ` for “${filters.q}”` : ""}
              </p>
            </div>
            <SaveSearchButton filters={filters} />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileFilters(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border bg-card px-3.5 text-sm font-medium lg:hidden"
            >
              <SlidersHorizontalIcon className="size-4" /> Filters
              {chips.length > 0 && (
                <span className="rounded-full bg-primary px-1.5 text-xs text-primary-foreground">{chips.length}</span>
              )}
            </button>
            {chips.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={c.clear}
                className="inline-flex h-8 items-center gap-1 rounded-full bg-primary/8 px-3 text-xs font-medium text-primary hover:bg-primary/15 dark:text-foreground"
              >
                {c.label} <XIcon className="size-3" />
              </button>
            ))}
            <div className="ml-auto flex items-center gap-2">
              <select
                aria-label="Sort by"
                value={filters.sort ?? "relevance"}
                onChange={(e) => update({ sort: e.target.value as SortKey })}
                className="h-9 cursor-pointer rounded-full border bg-card px-3 text-sm outline-none"
              >
                {SORTS.map((s) => (
                  <option key={s.value} value={s.value}>
                    Sort: {s.label}
                  </option>
                ))}
              </select>
              <div className="hidden rounded-full border bg-card p-0.5 sm:flex">
                {(["list", "grid"] as const).map((v) => {
                  const Icon = v === "list" ? ListIcon : LayoutGridIcon
                  return (
                    <button
                      key={v}
                      type="button"
                      aria-label={`${v} view`}
                      aria-pressed={view === v}
                      onClick={() => setView(v)}
                      className={cn(
                        "flex size-8 items-center justify-center rounded-full text-muted-foreground",
                        view === v && "bg-primary text-primary-foreground"
                      )}
                    >
                      <Icon className="size-4" />
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          {results.length === 0 ? (
            <div className="mt-8 flex flex-col items-center rounded-2xl border border-dashed bg-card px-6 py-16 text-center">
              <span className="flex size-14 items-center justify-center rounded-2xl bg-muted">
                <SearchXIcon className="size-7 text-muted-foreground" />
              </span>
              <h2 className="mt-4 text-lg font-bold">No properties match these filters</h2>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                Try widening your budget or area, or save this search and we&apos;ll alert you when
                a matching property is listed.
              </p>
              <div className="mt-5 flex gap-2">
                <button type="button" onClick={reset} className="h-10 rounded-full border px-5 text-sm font-medium hover:bg-muted">
                  Clear filters
                </button>
                <SaveSearchButton filters={filters} />
              </div>
            </div>
          ) : view === "list" ? (
            <div className="mt-5 flex flex-col gap-4">
              {results.map((p) => (
                <PropertyListItem key={p.id} property={p} />
              ))}
            </div>
          ) : (
            <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {results.map((p) => (
                <PropertyCard key={p.id} property={p} />
              ))}
            </div>
          )}
        </div>
      </div>

      <Sheet open={mobileFilters} onOpenChange={setMobileFilters}>
        <SheetContent side="left" className="w-[22rem] overflow-y-auto p-5">
          <SheetTitle className="sr-only">Filters</SheetTitle>
          <FilterPanel filters={filters} onChange={update} onReset={reset} />
          <button
            type="button"
            onClick={() => setMobileFilters(false)}
            className="sticky bottom-0 mt-4 h-11 rounded-full bg-primary font-semibold text-primary-foreground"
          >
            Show {results.length} properties
          </button>
        </SheetContent>
      </Sheet>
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
