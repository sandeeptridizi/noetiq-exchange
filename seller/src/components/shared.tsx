import { useState, type ReactNode } from "react"
import { TbBuildings, TbLoader2, TbRefresh, TbTrendingDown, TbTrendingUp } from "react-icons/tb"
import type { IconType } from "react-icons"

import {
  INVENTORY_LABELS,
  LEAD_STATUS_LABELS,
  LISTING_STATUS_LABELS,
  PRIORITY_LABELS,
  VISIT_STATUS_LABELS,
} from "@/lib/format"
import type { InventoryStatus, LeadPriority, LeadStatus, ListingStatus, VisitStatus } from "@/lib/types"
import { assetUrl } from "@/lib/api"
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
  sm: "h-8 px-3 text-xs",
  icon: cn(btnBase, "size-9 text-muted-foreground hover:bg-muted hover:text-foreground"),
}

/* ---------- Layout bits ---------- */

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
}: {
  title: string
  description?: ReactNode
  actions?: ReactNode
  eyebrow?: ReactNode
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <div className="mb-1 text-sm text-muted-foreground">{eyebrow}</div>}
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

export function CardHeader({
  title,
  description,
  action,
  className,
}: {
  title: ReactNode
  description?: ReactNode
  action?: ReactNode
  className?: string
}) {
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
  tone?: "primary" | "brand" | "success" | "info"
}) {
  const tones = {
    primary: "bg-primary/8 text-primary dark:text-foreground",
    brand: "bg-brand-soft text-brand",
    success: "bg-success-soft text-success",
    info: "bg-info-soft text-info",
  }
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <span className={cn("flex size-9 items-center justify-center rounded-lg", tones[tone])}>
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

export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
  className,
}: {
  icon: IconType
  title: string
  body: string
  action?: ReactNode
  className?: string
}) {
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

export function Progress({ value, className, tone = "primary" }: { value: number; className?: string; tone?: "primary" | "brand" | "success" | "warning" }) {
  const bar = { primary: "bg-primary", brand: "bg-brand", success: "bg-success", warning: "bg-warning" }[tone]
  return (
    <div className={cn("h-2 overflow-hidden rounded-full bg-muted", className)} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn("h-full rounded-full transition-all", bar)} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  )
}

/* ---------- Status badges ---------- */

const pill = "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap"

const LISTING_TONE: Record<ListingStatus, string> = {
  published: "bg-success-soft text-success",
  pending_approval: "bg-warning-soft text-warning",
  draft: "bg-muted text-muted-foreground",
  rejected: "bg-destructive/10 text-destructive",
  deactivated: "bg-muted text-muted-foreground",
  expired: "bg-brand-soft text-brand",
}

export function ListingStatusBadge({ status, className }: { status: ListingStatus; className?: string }) {
  return (
    <span className={cn(pill, LISTING_TONE[status], className)}>
      <span className="size-1.5 rounded-full bg-current" />
      {LISTING_STATUS_LABELS[status]}
    </span>
  )
}

const LEAD_TONE: Record<LeadStatus, string> = {
  new: "bg-info-soft text-info",
  contacted: "bg-secondary text-secondary-foreground",
  qualified: "bg-primary/10 text-primary dark:text-foreground",
  site_visit_scheduled: "bg-warning-soft text-warning",
  site_visit_done: "bg-warning-soft text-warning",
  negotiation: "bg-brand-soft text-brand",
  converted: "bg-success-soft text-success",
  lost: "bg-muted text-muted-foreground",
}

export function LeadStatusBadge({ status }: { status: LeadStatus }) {
  return <span className={cn(pill, LEAD_TONE[status])}>{LEAD_STATUS_LABELS[status]}</span>
}

const PRIORITY_TONE: Record<LeadPriority, string> = {
  hot: "text-destructive",
  high: "text-brand",
  medium: "text-warning",
  low: "text-muted-foreground",
}

export function PriorityBadge({ priority }: { priority: LeadPriority }) {
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs font-semibold", PRIORITY_TONE[priority])}>
      <span className="flex gap-0.5" aria-hidden>
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className={cn(
              "h-2.5 w-1 rounded-full bg-current",
              i >= { low: 1, medium: 2, high: 3, hot: 3 }[priority] && "opacity-20"
            )}
          />
        ))}
      </span>
      {PRIORITY_LABELS[priority]}
    </span>
  )
}

const VISIT_TONE: Record<VisitStatus, string> = {
  requested: "bg-warning-soft text-warning",
  confirmed: "bg-success-soft text-success",
  rescheduled: "bg-info-soft text-info",
  completed: "bg-secondary text-secondary-foreground",
  cancelled: "bg-destructive/10 text-destructive",
  no_show: "bg-muted text-muted-foreground",
}

export function VisitStatusBadge({ status }: { status: VisitStatus }) {
  return (
    <span className={cn(pill, VISIT_TONE[status])}>
      <span className="size-1.5 rounded-full bg-current" />
      {VISIT_STATUS_LABELS[status]}
    </span>
  )
}

export const INVENTORY_TONE: Record<InventoryStatus, string> = {
  available: "border-success/40 bg-success-soft text-success",
  blocked: "border-warning/40 bg-warning-soft text-warning",
  booked: "border-info/40 bg-info-soft text-info",
  sold: "border-transparent bg-primary text-primary-foreground",
  leased: "border-transparent bg-navy/80 text-white",
}

export function InventoryBadge({ status }: { status: InventoryStatus }) {
  return <span className={cn(pill, "border", INVENTORY_TONE[status])}>{INVENTORY_LABELS[status]}</span>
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
      {error ? (
        <p className="text-xs font-medium text-destructive">{error}</p>
      ) : (
        hint && <p className="text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  )
}

/** Pill-style single/multi choice, like the chips on large property portals. */
export function Chip({
  selected,
  onClick,
  children,
  icon: Icon,
  className,
}: {
  selected: boolean
  onClick: () => void
  children: ReactNode
  icon?: IconType
  className?: string
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition",
        selected
          ? "border-primary bg-primary/8 text-primary dark:border-primary dark:text-foreground"
          : "bg-card text-foreground/80 hover:border-foreground/30",
        className
      )}
    >
      {Icon && <Icon className="size-4" />}
      {children}
    </button>
  )
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: ReactNode
  description?: ReactNode
}) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4">
      <span>
        <span className="block text-sm font-medium">{label}</span>
        {description && <span className="block text-xs text-muted-foreground">{description}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative mt-0.5 inline-flex h-6 w-11 shrink-0 rounded-full transition",
          checked ? "bg-primary" : "bg-input"
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition",
            checked && "translate-x-5"
          )}
        />
      </button>
    </label>
  )
}

/** Simple underline tabs used across list pages. */
export function Tabs<T extends string>({
  value,
  onChange,
  items,
  className,
}: {
  value: T
  onChange: (v: T) => void
  items: { value: T; label: string; count?: number }[]
  className?: string
}) {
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
            <span
              className={cn(
                "rounded-full px-1.5 text-xs tabular-nums",
                value === it.value ? "bg-primary text-primary-foreground" : "bg-muted"
              )}
            >
              {it.count}
            </span>
          )}
          {value === it.value && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-brand" />}
        </button>
      ))}
    </div>
  )
}

/* ---------- Paged lists ---------- */

/** "Load more" under a paged list; nothing once the last page is in. */
export function LoadMore({ list, className }: { list: { hasMore: boolean; loadingMore: boolean; loadMore: () => void }; className?: string }) {
  if (!list.hasMore) return null
  return (
    <div className={cn("flex justify-center p-4", className)}>
      <button type="button" className={btn.outline} onClick={list.loadMore} disabled={list.loadingMore}>
        {list.loadingMore && <TbLoader2 className="animate-spin" />}
        {list.loadingMore ? "Loading…" : "Load more"}
      </button>
    </div>
  )
}

/** Shown in place of a paged list while its first page loads, or when that read failed. */
export function ListNotice({ list, className }: { list: { loading: boolean; error: string | null; reload?: () => void }; className?: string }) {
  if (list.error) {
    return (
      <div className={cn("flex flex-col items-center gap-3 px-6 py-12 text-center text-sm text-muted-foreground", className)}>
        <p>{list.error}</p>
        {list.reload && (
          <button type="button" className={cn(btn.outline, btn.sm)} onClick={list.reload}>
            <TbRefresh /> Try again
          </button>
        )}
      </div>
    )
  }
  if (!list.loading) return null
  return (
    <div className={cn("flex items-center justify-center gap-2 px-6 py-12 text-sm text-muted-foreground", className)} role="status">
      <TbLoader2 className="size-4 animate-spin" /> Loading…
    </div>
  )
}

/* ---------- Media ---------- */

export function PropertyImage({ src, alt, className }: { src?: string; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false)
  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cn("flex items-center justify-center bg-gradient-to-br from-primary/85 to-navy text-white/40", className)}
      >
        <TbBuildings className="size-1/3 max-h-10 max-w-10" />
      </div>
    )
  }
  return <img src={assetUrl(src)} alt={alt} loading="lazy" onError={() => setFailed(true)} className={cn("object-cover", className)} />
}
