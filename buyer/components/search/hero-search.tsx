"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import {
  TbBuildings,
  TbCheck,
  TbLayoutGrid,
  TbCurrentLocation,
  TbMapPin,
  TbSearch,
  TbWallet,
} from "react-icons/tb"

import { CategoryIcon } from "@/components/property/category-icon"
import { HeroDropdown } from "@/components/search/hero-dropdown"
import { filtersToQuery } from "@/lib/api"
import { CATEGORY_LABELS } from "@/lib/format"
import { useMeta } from "@/lib/meta"
import { useBuyer } from "@/lib/store"
import type { Category, SearchFilters } from "@/lib/types"
import { cn } from "@/lib/utils"

type Tab = "buy" | "lease" | "rent" | "invest"

const TABS: { value: Tab; label: string }[] = [
  { value: "buy", label: "Buy" },
  { value: "lease", label: "Lease" },
  { value: "rent", label: "Rent" },
  { value: "invest", label: "Pre-leased" },
]

const BUDGETS: Record<Tab, { label: string; max?: number }[]> = {
  buy: [
    { label: "Any budget" },
    { label: "Under ₹1 Cr", max: 1_00_00_000 },
    { label: "Under ₹5 Cr", max: 5_00_00_000 },
    { label: "Under ₹10 Cr", max: 10_00_00_000 },
    { label: "Under ₹25 Cr", max: 25_00_00_000 },
  ],
  invest: [
    { label: "Any budget" },
    { label: "Under ₹5 Cr", max: 5_00_00_000 },
    { label: "Under ₹10 Cr", max: 10_00_00_000 },
    { label: "Under ₹20 Cr", max: 20_00_00_000 },
  ],
  lease: [
    { label: "Any budget" },
    { label: "Under ₹2 L/mo", max: 2_00_000 },
    { label: "Under ₹5 L/mo", max: 5_00_000 },
    { label: "Under ₹10 L/mo", max: 10_00_000 },
    { label: "Under ₹25 L/mo", max: 25_00_000 },
  ],
  rent: [
    { label: "Any budget" },
    { label: "Under ₹1 L/mo", max: 1_00_000 },
    { label: "Under ₹3 L/mo", max: 3_00_000 },
    { label: "Under ₹7 L/mo", max: 7_00_000 },
  ],
}

type Suggestion = { kind: "locality" | "city" | "project"; label: string; sub: string; city?: string }


export function HeroSearch() {
  const router = useRouter()
  // The header picks a country, so a plain search covers all of it; only the
  // locate button narrows to the buyer's own city from their profile.
  const { user } = useBuyer()
  const homeCity = user?.city || undefined
  const meta = useMeta()
  const [tab, setTab] = useState<Tab>("buy")
  const [category, setCategory] = useState<Category | "">("")
  const [budget, setBudget] = useState(0)
  const [q, setQ] = useState("")
  const [focused, setFocused] = useState(false)

  const matches = useMemo(() => {
    const term = q.trim().toLowerCase()
    if (!term) return []
    const suggestions: Suggestion[] = [
      ...meta.cities.map((c) => ({
        kind: "city" as const,
        label: c.name,
        sub: `${c.listings.toLocaleString("en-IN")} ${c.listings === 1 ? "listing" : "listings"}`,
      })),
      ...meta.cities.flatMap((c) =>
        c.localities.map((l) => ({ kind: "locality" as const, label: l, sub: c.name, city: c.name }))
      ),
      ...meta.projects.map((p) => ({ kind: "project" as const, label: p.name, sub: p.developer })),
    ]
    return suggestions.filter((s) => s.label.toLowerCase().includes(term)).slice(0, 6)
  }, [q, meta])

  function go(overrides: Partial<SearchFilters> = {}) {
    const f: SearchFilters = {
      transaction: tab === "invest" ? "buy" : tab,
      preLeasedOnly: tab === "invest" || undefined,
      categories: category ? [category] : undefined,
      maxPrice: BUDGETS[tab][budget]?.max,
      q: q.trim() || undefined,
      ...overrides,
    }
    router.push(`/search?${filtersToQuery(f)}`)
  }

  function pick(s: Suggestion) {
    setFocused(false)
    if (s.kind === "city") {
      setQ("")
      go({ city: s.label, q: undefined })
    } else if (s.kind === "locality") {
      setQ(s.label)
      go({ city: s.city, q: s.label })
    } else {
      setQ(s.label)
      go({ q: s.label, city: undefined })
    }
  }

  return (
    <div className="w-full rounded-3xl bg-card text-card-foreground shadow-2xl shadow-black/40">
      <div role="tablist" aria-label="Search type" className="no-scrollbar flex gap-1 overflow-x-auto border-b px-3 sm:px-5">
        {TABS.map((t) => (
          <button
            key={t.value}
            role="tab"
            type="button"
            aria-selected={tab === t.value}
            onClick={() => {
              setTab(t.value)
              setBudget(0)
            }}
            className={cn(
              "relative px-4 py-4 text-sm font-semibold whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground sm:px-5 sm:text-[0.95rem]",
              // The gold underline grows out from the centre of the chosen tab.
              "after:absolute after:inset-x-3 after:bottom-0 after:h-[3px] after:scale-x-0 after:rounded-full after:bg-(image:--gilt) after:transition-transform after:duration-300",
              tab === t.value && "text-foreground after:scale-x-100"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          setFocused(false)
          go()
        }}
        className="flex flex-col gap-2 p-3 md:flex-row md:items-center md:gap-0 md:p-2"
      >
        <HeroDropdown
          icon={category ? <CategoryIcon category={category} className="size-4" /> : <TbLayoutGrid className="size-4" />}
          label="Property type"
          value={category ? CATEGORY_LABELS[category] : "All commercial"}
          active={!!category}
          className="md:w-56"
          panelClassName="right-0 md:right-auto md:w-[30rem]"
        >
          {(close) => (
            <>
              <p className="px-2 pt-1 pb-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                What are you looking for?
              </p>
              <button
                type="button"
                onClick={() => {
                  setCategory("")
                  close()
                }}
                className={cn(
                  "mb-1.5 flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition-colors hover:bg-muted",
                  !category && "bg-brand-soft ring-1 ring-brand/50"
                )}
              >
                <span className="flex size-9 items-center justify-center rounded-lg bg-brand-soft text-brand-ink">
                  <TbLayoutGrid className="size-4.5" />
                </span>
                <span className="flex-1">
                  <span className="block text-sm font-semibold">All commercial</span>
                  <span className="block text-xs text-muted-foreground">Every property type</span>
                </span>
                {!category && <TbCheck className="size-4 text-brand-ink" />}
              </button>
              <div className="grid grid-cols-2 gap-1">
                {(Object.keys(CATEGORY_LABELS) as Category[]).map((c) => {
                  const selected = category === c
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        setCategory(c)
                        close()
                      }}
                      className={cn(
                        "group/opt flex items-center gap-2.5 rounded-xl p-2 text-left transition-colors hover:bg-muted",
                        selected && "bg-brand-soft ring-1 ring-brand/50"
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground transition-colors group-hover/opt:bg-brand group-hover/opt:text-brand-foreground",
                          selected && "bg-brand text-brand-foreground"
                        )}
                      >
                        <CategoryIcon category={c} className="size-4.5" />
                      </span>
                      <span className="min-w-0 flex-1 truncate text-sm font-medium">{CATEGORY_LABELS[c]}</span>
                      {selected && <TbCheck className="size-4 shrink-0 text-brand-ink" />}
                    </button>
                  )
                })}
              </div>
            </>
          )}
        </HeroDropdown>

        <div className="relative flex flex-1 items-center gap-2 rounded-2xl bg-muted/60 px-3 md:rounded-none md:border-x md:bg-transparent md:px-4">
          <TbSearch className="size-4.5 shrink-0 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setTimeout(() => setFocused(false), 150)}
            placeholder="City, locality, project or landmark"
            aria-label="Search location"
            className="h-12 w-full bg-transparent text-[0.95rem] outline-none placeholder:text-muted-foreground"
          />
          {homeCity && (
          <button
            type="button"
            title={`Search in ${homeCity}`}
            aria-label={`Search in ${homeCity}`}
            onClick={() => go({ q: undefined, city: homeCity })}
            className="hidden size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-ink hover:bg-brand/30 sm:flex"
          >
            <TbCurrentLocation className="size-4.5" />
          </button>
          )}

          {focused && matches.length > 0 && (
            <ul className="absolute top-full right-0 left-0 z-30 mt-2 overflow-hidden rounded-2xl border bg-popover py-1.5 shadow-xl">
              {matches.map((s) => (
                <li key={`${s.kind}-${s.label}`}>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pick(s)}
                    className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-muted"
                  >
                    <span className="flex size-8 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                      {s.kind === "project" ? <TbBuildings className="size-4" /> : <TbMapPin className="size-4" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">{s.label}</span>
                      <span className="block text-xs text-muted-foreground">{s.sub}</span>
                    </span>
                    <span className="text-[0.65rem] font-semibold tracking-wide text-muted-foreground uppercase">
                      {s.kind}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <HeroDropdown
          icon={<TbWallet className="size-4" />}
          label="Budget"
          value={BUDGETS[tab][budget]?.label ?? "Any budget"}
          active={budget > 0}
          className="md:w-52"
          panelClassName="right-0 left-0 md:left-auto md:w-72"
        >
          {(close) => (
            <>
              <p className="px-2 pt-1 pb-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                {tab === "lease" || tab === "rent" ? "Rent per month" : "Total price"}
              </p>
              <ul className="space-y-0.5">
                {BUDGETS[tab].map((b, i) => {
                  const selected = budget === i
                  return (
                    <li key={b.label}>
                      <button
                        type="button"
                        onClick={() => {
                          setBudget(i)
                          close()
                        }}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors hover:bg-muted",
                          selected && "bg-brand-soft font-semibold text-brand-ink"
                        )}
                      >
                        <span
                          className={cn(
                            "flex size-4.5 shrink-0 items-center justify-center rounded-full border-2 border-border transition-colors",
                            selected && "border-brand bg-brand text-brand-foreground"
                          )}
                        >
                          {selected && <TbCheck className="size-3" strokeWidth={3} />}
                        </span>
                        <span className="flex-1">{b.label}</span>
                        {b.max && (
                          <span className="h-1.5 w-12 overflow-hidden rounded-full bg-muted">
                            <span
                              className="block h-full rounded-full bg-gradient-to-r from-brand/70 to-brand"
                              style={{ width: `${(i / (BUDGETS[tab].length - 1)) * 100}%` }}
                            />
                          </span>
                        )}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </HeroDropdown>

        <button
          type="submit"
          className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-brand gilt px-7 text-[0.95rem] font-semibold shadow-lg shadow-brand/30 hover:-translate-y-px hover:shadow-xl hover:shadow-brand/40 active:scale-[0.98] md:ml-2"
        >
          <TbSearch className="size-4.5" /> Search
        </button>
      </form>
    </div>
  )
}
