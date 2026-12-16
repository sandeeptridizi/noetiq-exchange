import { useState, type ReactNode } from "react"
import {
  TbBuildings,
  TbChevronLeft,
  TbChevronRight,
  TbSearch,
  TbTrendingDown,
  TbTrendingUp,
  TbX,
} from "react-icons/tb"
import type { IconType } from "react-icons"

import { initials } from "@/lib/format"
import { assetUrl } from "@/lib/http"
import type { CursorTable } from "@/lib/lists"
import { cn } from "@/lib/utils"

/* ---------- Buttons (class helpers so <a>, <Link> and <button> share one look) ---------- */

const btnBase =
  "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg text-sm font-semibold whitespace-nowrap transition outline-none focus-visible:ring-3 focus-visible:ring-ring/30 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0"

export const btn = {
  primary: cn(btnBase, "h-10 bg-primary px-4 text-primary-foreground hover:bg-primary/90"),
  brand: cn(btnBase, "h-10 bg-brand px-4 text-brand-foreground shadow-sm shadow-brand/20 hover:bg-brand/90"),
  outline: cn(btnBase, "h-10 border bg-card px-4 hover:bg-muted"),
  ghost: cn(btnBase, "h-10 px-3 text-muted-foreground hover:bg-muted hover:text-foreground"),
  danger: cn(btnBase, "h-10 bg-destructive px-4 text-white hover:bg-destructive/90"),
  success: cn(btnBase, "h-10 bg-success px-4 text-white hover:bg-success/90"),
  sm: "h-8 px-3 text-xs",
  icon: cn(btnBase, "size-9 text-muted-foreground hover:bg-muted hover:text-foreground"),
}

/* ---------- Layout bits ---------- */

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold sm:text-[1.65rem]">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Card({ className, children, ...props }: React.ComponentProps<"div">) {
  return (
    <div className={cn("rounded-xl border bg-card text-card-foreground shadow-xs", className)} {...props}>
      {children}
    </div>
  )
}

export function CardHeader({ title, description, action, className }: { title: ReactNode; description?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-start justify-between gap-3 border-b px-5 py-4", className)}>
      <div className="min-w-0">
        <h2 className="text-base font-bold">{title}</h2>
        {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  )
}

export type Tone = "primary" | "brand" | "success" | "info" | "warning" | "danger" | "muted"

const TONE_SOFT: Record<Tone, string> = {
  primary: "bg-primary/8 text-primary dark:text-foreground",
  brand: "bg-brand-soft text-brand",
  success: "bg-success-soft text-success",
  info: "bg-info-soft text-info",
  warning: "bg-warning-soft text-warning",
  danger: "bg-destructive/10 text-destructive",
  muted: "bg-muted text-muted-foreground",
}

export function StatCard({
  label,
  value,
  icon: Icon,
  delta,
  hint,
  tone = "primary",
}: {
  label: string
  value: ReactNode
  icon: IconType
  delta?: number
  hint?: ReactNode
  tone?: Tone
}) {
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <span className={cn("flex size-9 items-center justify-center rounded-lg", TONE_SOFT[tone])}>
          <Icon className="size-4.5" />
        </span>
      </div>
      <p className="mt-1 font-heading text-2xl font-bold tabular-nums">{value}</p>
      <div className="mt-1 flex items-center gap-1.5 text-xs">
        {delta !== undefined && (
          <span className={cn("inline-flex items-center gap-0.5 font-semibold", delta >= 0 ? "text-success" : "text-destructive")}>
            {delta >= 0 ? <TbTrendingUp className="size-3.5" /> : <TbTrendingDown className="size-3.5" />}
            {Math.abs(delta)}%
          </span>
        )}
        {hint && <span className="text-muted-foreground">{hint}</span>}
      </div>
    </Card>
  )
}

/** Small inline metric used inside tab headers and drawers. */
export function MiniStat({ label, value, className }: { label: string; value: ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-lg border bg-card px-3 py-2.5", className)}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-0.5 font-heading text-lg font-bold tabular-nums">{value}</p>
    </div>
  )
}

export function EmptyState({ icon: Icon, title, body, action, className }: { icon: IconType; title: string; body: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center rounded-xl border border-dashed bg-card px-6 py-14 text-center", className)}>
      <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
        <Icon className="size-7" />
      </span>
      <h2 className="mt-4 text-lg font-bold">{title}</h2>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function Progress({ value, className, tone = "primary" }: { value: number; className?: string; tone?: "primary" | "brand" | "success" | "warning" | "info" }) {
  const bar = { primary: "bg-primary", brand: "bg-brand", success: "bg-success", warning: "bg-warning", info: "bg-info" }[tone]
  return (
    <div className={cn("h-2 overflow-hidden rounded-full bg-muted", className)} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn("h-full rounded-full transition-all", bar)} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  )
}

/** Detail row for drawers: label on the left, value on the right. */
export function DL({ items, className }: { items: [ReactNode, ReactNode][]; className?: string }) {
  return (
    <dl className={cn("divide-y rounded-lg border text-sm", className)}>
      {items.map(([k, v], i) => (
        <div key={i} className="flex items-start justify-between gap-4 px-3.5 py-2.5">
          <dt className="shrink-0 text-muted-foreground">{k}</dt>
          <dd className="min-w-0 text-right font-medium break-words">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2.5 flex items-center justify-between gap-2">
      <h3 className="text-xs font-bold tracking-wider text-muted-foreground uppercase">{children}</h3>
      {action}
    </div>
  )
}

/* ---------- Badges ---------- */

/** One pill for every status in the panel; each page maps its enum to a tone. */
export function StatusPill({ tone, children, dot = true, className }: { tone: Tone; children: ReactNode; dot?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", TONE_SOFT[tone], className)}>
      {dot && <span className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  )
}

export function Tag({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("inline-flex items-center rounded-md border bg-muted/50 px-1.5 py-0.5 text-[0.7rem] font-medium text-muted-foreground", className)}>{children}</span>
}

const AVATAR_TONES = ["bg-primary", "bg-brand", "bg-success", "bg-info", "bg-navy", "bg-warning"]

export function Avatar({ name, className }: { name: string; className?: string }) {
  const tone = AVATAR_TONES[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_TONES.length]
  return <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white", tone, className)}>{initials(name)}</span>
}

/** Name + secondary line, the first column of most tables. */
export function Identity({ name, sub, className }: { name: ReactNode; sub?: ReactNode; className?: string }) {
  const text = typeof name === "string" ? name : "?"
  return (
    <div className={cn("flex min-w-0 items-center gap-3", className)}>
      <Avatar name={text} />
      <div className="min-w-0">
        <p className="truncate font-semibold">{name}</p>
        {sub && <p className="truncate text-xs text-muted-foreground">{sub}</p>}
      </div>
    </div>
  )
}

/* ---------- Forms ---------- */

export function Field({
  label,
  htmlFor,
  required,
  hint,
  error,
  children,
  className,
}: {
  label: ReactNode
  htmlFor?: string
  required?: boolean
  hint?: ReactNode
  error?: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={htmlFor} className="block text-sm font-medium">
        {label}
        {required && <span className="ml-0.5 text-destructive">*</span>}
      </label>
      {children}
      {error ? <p className="text-xs font-medium text-destructive">{error}</p> : hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

export function Chip({ selected, onClick, children, icon: Icon, className }: { selected: boolean; onClick: () => void; children: ReactNode; icon?: IconType; className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-medium transition",
        selected ? "border-primary bg-primary/8 text-primary dark:border-primary dark:text-foreground" : "bg-card text-foreground/80 hover:border-foreground/30",
        className
      )}
    >
      {Icon && <Icon className="size-4" />}
      {children}
    </button>
  )
}

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label?: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn("relative inline-flex h-6 w-11 shrink-0 rounded-full transition disabled:opacity-50", checked ? "bg-success" : "bg-input")}
    >
      <span className={cn("absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition", checked && "translate-x-5")} />
    </button>
  )
}

export function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; description?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span>
        <span className="block text-sm font-medium">{label}</span>
        {description && <span className="block text-xs text-muted-foreground">{description}</span>}
      </span>
      <Switch checked={checked} onChange={onChange} label={typeof label === "string" ? label : undefined} />
    </div>
  )
}

export function Checkbox({ checked, indeterminate, onChange, label }: { checked: boolean; indeterminate?: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <input
      type="checkbox"
      aria-label={label}
      checked={checked}
      ref={(el) => {
        if (el) el.indeterminate = !!indeterminate && !checked
      }}
      onChange={(e) => onChange(e.target.checked)}
      onClick={(e) => e.stopPropagation()}
      className="size-4 cursor-pointer rounded border-input accent-primary"
    />
  )
}

/** Simple underline tabs. */
export function Tabs<T extends string>({ value, onChange, items, className }: { value: T; onChange: (v: T) => void; items: { value: T; label: string; count?: number }[]; className?: string }) {
  return (
    <div className={cn("no-scrollbar flex gap-1 overflow-x-auto border-b", className)} role="tablist">
      {items.map((it) => (
        <button
          key={it.value}
          role="tab"
          type="button"
          aria-selected={value === it.value}
          onClick={() => onChange(it.value)}
          className={cn(
            "relative flex shrink-0 items-center gap-1.5 px-3 pt-1 pb-3 text-sm font-semibold whitespace-nowrap transition",
            value === it.value ? "text-primary dark:text-foreground" : "text-muted-foreground hover:text-foreground"
          )}
        >
          {it.label}
          {it.count !== undefined && (
            <span className={cn("rounded-full px-1.5 text-xs tabular-nums", value === it.value ? "bg-primary text-primary-foreground" : "bg-muted")}>{it.count}</span>
          )}
          {value === it.value && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-brand" />}
        </button>
      ))}
    </div>
  )
}

/* ---------- Table toolkit ---------- */

export function SearchInput({ value, onChange, placeholder, className }: { value: string; onChange: (v: string) => void; placeholder: string; className?: string }) {
  return (
    <div className={cn("relative w-full sm:w-72", className)}>
      <TbSearch className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="field pr-8 pl-9" />
      {value && (
        <button type="button" onClick={() => onChange("")} aria-label="Clear search" className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground">
          <TbX className="size-4" />
        </button>
      )}
    </div>
  )
}

export function FilterSelect<T extends string>({ value, onChange, options, label, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string; className?: string }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value as T)} aria-label={label} className={cn("field w-auto min-w-36 pr-8", className)}>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
}

export function Toolbar({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("flex flex-wrap items-center gap-2 border-b p-3 sm:px-4", className)}>{children}</div>
}

/** Bar that replaces the toolbar while rows are selected. */
export function BulkBar({ count, onClear, children }: { count: number; onClear: () => void; children: ReactNode }) {
  if (!count) return null
  return (
    <div className="flex flex-wrap items-center gap-2 border-b bg-primary/5 px-4 py-2.5 text-sm">
      <span className="font-semibold">{count} selected</span>
      <button type="button" onClick={onClear} className="text-xs font-semibold text-muted-foreground hover:text-foreground">
        Clear
      </button>
      <div className="ml-auto flex flex-wrap gap-2">{children}</div>
    </div>
  )
}

/** Previous/next for a server-paginated table (useCursorTable): "Showing 13–24 of 340". */
export function CursorPagination({ table }: { table: Pick<CursorTable, "page" | "limit" | "total" | "from" | "to" | "hasPrev" | "hasNext" | "prev" | "next" | "busy" | "error" | "reload"> }) {
  const { page, limit, total, from, to, hasPrev, hasNext, prev, next, busy, error, reload } = table
  const pages = Math.max(page, Math.ceil(total / limit))
  return (
    <div className="flex items-center justify-between gap-3 border-t px-4 py-3 text-sm text-muted-foreground">
      {error ? (
        <span className="text-destructive">
          {error}{" "}
          <button type="button" className="font-semibold underline" onClick={reload}>
            Retry
          </button>
        </span>
      ) : (
        <span className="tabular-nums">{total ? `Showing ${from}–${to} of ${total.toLocaleString("en-IN")}` : busy ? "Loading…" : "No results"}</span>
      )}
      <div className="flex items-center gap-1">
        <button type="button" className={cn(btn.icon, "size-8")} disabled={!hasPrev || busy} onClick={prev} aria-label="Previous page">
          <TbChevronLeft />
        </button>
        <span className="px-2 font-medium text-foreground tabular-nums">{hasNext || hasPrev ? `${page} / ${pages}` : page}</span>
        <button type="button" className={cn(btn.icon, "size-8")} disabled={!hasNext || busy} onClick={next} aria-label="Next page">
          <TbChevronRight />
        </button>
      </div>
    </div>
  )
}

/** Row selection over the visible ids, for bulk actions. */
export function useSelection(visibleIds: string[]) {
  const [sel, setSel] = useState<string[]>([])
  const all = visibleIds.length > 0 && visibleIds.every((id) => sel.includes(id))
  const some = visibleIds.some((id) => sel.includes(id))
  return {
    selected: sel,
    has: (id: string) => sel.includes(id),
    toggle: (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id])),
    toggleAll: () => setSel((s) => (all ? s.filter((x) => !visibleIds.includes(x)) : [...new Set([...s, ...visibleIds])])),
    clear: () => setSel([]),
    all,
    some,
  }
}

/** Plain table shell with sticky-ish header styling shared by every list page. */
export function Table({ head, children, className }: { head: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-x-auto", className)}>
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-left text-xs font-semibold text-muted-foreground [&_th]:px-4 [&_th]:py-2.5 [&_th]:whitespace-nowrap">
          <tr>{head}</tr>
        </thead>
        <tbody className="divide-y [&_td]:px-4 [&_td]:py-3">{children}</tbody>
      </table>
    </div>
  )
}

/** Placeholder rows while a server-paginated table reads its first page. */
export function TableLoading({ cols, rows = 4 }: { cols: number; rows?: number }) {
  return (
    <>
      {Array.from({ length: rows }, (_, i) => (
        <tr key={i} aria-hidden>
          <td colSpan={cols} className="py-3">
            <div className="h-5 animate-pulse rounded bg-muted" />
          </td>
        </tr>
      ))}
    </>
  )
}

export function TableEmpty({ cols, text = "Nothing matches these filters." }: { cols: number; text?: string }) {
  return (
    <tr>
      <td colSpan={cols} className="py-14! text-center text-sm text-muted-foreground">
        {text}
      </td>
    </tr>
  )
}

/* ---------- Media ---------- */

export function PropertyImage({ src, alt, className }: { src?: string; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false)
  if (!src || failed) {
    return (
      <div role="img" aria-label={alt} className={cn("flex items-center justify-center bg-gradient-to-br from-primary/85 to-navy text-white/40", className)}>
        <TbBuildings className="size-1/3 max-h-10 max-w-10" />
      </div>
    )
  }
  return <img src={assetUrl(src)} alt={alt} loading="lazy" onError={() => setFailed(true)} className={cn("object-cover", className)} />
}
