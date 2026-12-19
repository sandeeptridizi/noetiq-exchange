"use client"

import { TbAdjustmentsHorizontal, TbCheck, TbPlus } from "react-icons/tb"

import { CATEGORY_LABELS, formatINR } from "@/lib/format"
import type {
  Category,
  Furnishing,
  Possession,
  PosterType,
  SearchFilters,
  Transaction,
} from "@/lib/types"
import { cn } from "@/lib/utils"

const CATEGORIES = Object.keys(CATEGORY_LABELS) as Category[]
const FURNISHING: Furnishing[] = [
  "Bare shell",
  "Warm shell",
  "Unfurnished",
  "Semi furnished",
  "Fully furnished",
  "Plug & play",
]
const POSSESSION: Possession[] = ["Ready to move", "Under construction"]
const POSTERS: PosterType[] = ["Owner", "Broker", "Developer"]

export const BUDGET_STEPS: Record<"buy" | "monthly", number[]> = {
  buy: [50_00_000, 1_00_00_000, 2_00_00_000, 5_00_00_000, 10_00_00_000, 20_00_00_000, 50_00_00_000],
  monthly: [50_000, 1_00_000, 2_00_000, 5_00_000, 10_00_000, 20_00_000, 30_00_000],
}

export const AREA_STEPS = [500, 1_000, 2_500, 5_000, 10_000, 25_000, 50_000, 1_00_000]

function toggle<T>(list: T[] | undefined, v: T): T[] | undefined {
  const next = list?.includes(v) ? list.filter((x) => x !== v) : [...(list ?? []), v]
  return next.length ? next : undefined
}

export function FilterPanel({
  filters,
  onChange,
  onReset,
}: {
  filters: SearchFilters
  onChange: (patch: Partial<SearchFilters>) => void
  onReset: () => void
}) {
  const steps = filters.transaction && filters.transaction !== "buy" ? BUDGET_STEPS.monthly : BUDGET_STEPS.buy
  const suffix = filters.transaction && filters.transaction !== "buy" ? "/mo" : ""

  return (
    <div className="flex flex-col divide-y">
      <div className="flex items-center justify-between pb-4">
        <h2 className="flex items-center gap-2.5 font-bold">
          <span className="flex size-8 items-center justify-center rounded-xl bg-onyx text-gold">
            <TbAdjustmentsHorizontal className="size-4" />
          </span>
          Filters
        </h2>
        <button type="button" onClick={onReset} className="text-sm font-semibold text-brand-ink underline-offset-4 hover:underline">
          Clear all
        </button>
      </div>

      <Group title="Looking to">
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1 ring-1 ring-border/60 ring-inset">
          {(["buy", "lease", "rent"] as Transaction[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() =>
                onChange({
                  transaction: filters.transaction === t ? undefined : t,
                  minPrice: undefined,
                  maxPrice: undefined,
                })
              }
              className={cn(
                "rounded-lg py-1.5 text-sm font-medium capitalize transition-all",
                filters.transaction === t ? "bg-brand gilt font-semibold shadow-sm" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {t}
            </button>
          ))}
        </div>
      </Group>

      <Group title="Property type">
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <Chip
              key={c}
              active={!!filters.categories?.includes(c)}
              onClick={() => onChange({ categories: toggle(filters.categories, c) })}
            >
              {CATEGORY_LABELS[c]}
            </Chip>
          ))}
        </div>
      </Group>

      <Group title={`Budget${suffix ? " (monthly)" : ""}`}>
        <div className="grid grid-cols-2 gap-2">
          <RangeSelect
            label="Min"
            value={filters.minPrice}
            options={steps}
            format={(v) => formatINR(v) + suffix}
            onChange={(v) => onChange({ minPrice: v })}
          />
          <RangeSelect
            label="Max"
            value={filters.maxPrice}
            options={steps}
            format={(v) => formatINR(v) + suffix}
            onChange={(v) => onChange({ maxPrice: v })}
          />
        </div>
      </Group>

      <Group title="Super area (sq.ft)">
        <div className="grid grid-cols-2 gap-2">
          <RangeSelect
            label="Min"
            value={filters.minArea}
            options={AREA_STEPS}
            format={(v) => v.toLocaleString("en-IN")}
            onChange={(v) => onChange({ minArea: v })}
          />
          <RangeSelect
            label="Max"
            value={filters.maxArea}
            options={AREA_STEPS}
            format={(v) => v.toLocaleString("en-IN")}
            onChange={(v) => onChange({ maxArea: v })}
          />
        </div>
      </Group>

      <Group title="Furnishing">
        <div className="flex flex-wrap gap-2">
          {FURNISHING.map((f) => (
            <Chip key={f} active={!!filters.furnishing?.includes(f)} onClick={() => onChange({ furnishing: toggle(filters.furnishing, f) })}>
              {f}
            </Chip>
          ))}
        </div>
      </Group>

      <Group title="Possession status">
        <div className="flex flex-wrap gap-2">
          {POSSESSION.map((p) => (
            <Chip
              key={p}
              active={filters.possession === p}
              onClick={() => onChange({ possession: filters.possession === p ? undefined : p })}
            >
              {p}
            </Chip>
          ))}
        </div>
      </Group>

      <Group title="Posted by">
        <div className="flex flex-wrap gap-2">
          {POSTERS.map((p) => (
            <Chip key={p} active={!!filters.postedBy?.includes(p)} onClick={() => onChange({ postedBy: toggle(filters.postedBy, p) })}>
              {p}
            </Chip>
          ))}
        </div>
      </Group>

      <Group title="More">
        <div className="space-y-3">
          <ToggleRow
            label="Verified properties only"
            checked={!!filters.verifiedOnly}
            onChange={(v) => onChange({ verifiedOnly: v || undefined })}
          />
          <ToggleRow
            label="Pre-leased (investment) only"
            checked={!!filters.preLeasedOnly}
            onChange={(v) => onChange({ preLeasedOnly: v || undefined })}
          />
        </div>
      </Group>
    </div>
  )
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="py-5">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <span aria-hidden className="size-1.5 rotate-45 bg-brand" />
        {title}
      </h3>
      {children}
    </section>
  )
}

export function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
        active
          ? "border-brand bg-brand-soft font-semibold text-brand-ink"
          : "text-muted-foreground hover:border-brand/50 hover:text-foreground"
      )}
    >
      {active ? <TbCheck className="size-3" /> : <TbPlus className="size-3" />}
      {children}
    </button>
  )
}

function RangeSelect({
  label,
  value,
  options,
  format,
  onChange,
}: {
  label: string
  value?: number
  options: number[]
  format: (v: number) => string
  onChange: (v: number | undefined) => void
}) {
  return (
    <select
      aria-label={label}
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value ? Number(e.target.value) : undefined)}
      className={cn(
        "h-10 w-full cursor-pointer rounded-xl border bg-background px-3 text-sm outline-none transition-colors hover:border-brand/50 focus-visible:ring-3 focus-visible:ring-ring/30",
        value != null && "border-brand/60 bg-brand-soft font-semibold text-brand-ink"
      )}
    >
      <option value="">{label}</option>
      {options.map((o) => (
        <option key={o} value={o}>
          {format(o)}
        </option>
      ))}
    </select>
  )
}

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 text-sm">
      {label}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative h-5 w-9 shrink-0 rounded-full transition-colors",
          checked ? "bg-brand" : "bg-input"
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow transition-transform",
            checked && "translate-x-4"
          )}
        />
      </button>
    </label>
  )
}
