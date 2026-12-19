import type { IconType } from "react-icons"

import { cn } from "@/lib/utils"

/** Soft gold light, for onyx surfaces. Position it with `className`. */
export function GoldGlow({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn("pointer-events-none absolute rounded-full bg-gold/15 blur-[110px]", className)}
    />
  )
}

/** The home page's rule: hairlines either side of three gold diamonds. */
export function GoldDivider({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  const tone = inverted ? "gold" : "brand"
  return (
    <div aria-hidden className={cn("flex items-center gap-3", className)}>
      <span className={cn("h-px w-12 bg-gradient-to-r from-transparent", tone === "gold" ? "to-gold/80" : "to-brand")} />
      <span className={cn("size-2 rotate-45 border", tone === "gold" ? "border-gold" : "border-brand")} />
      <span className={cn("size-1.5 rotate-45", tone === "gold" ? "bg-gold" : "bg-brand")} />
      <span className={cn("size-2 rotate-45 border", tone === "gold" ? "border-gold" : "border-brand")} />
      <span className={cn("h-px w-12 bg-gradient-to-l from-transparent", tone === "gold" ? "to-gold/80" : "to-brand")} />
    </div>
  )
}

/** A short gold rule ending in a diamond, set before a small heading. */
export function GoldTick({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("flex items-center", className)}>
      <span className="h-px w-5 bg-gradient-to-r from-transparent to-brand" />
      <span className="size-1.5 rotate-45 bg-brand" />
    </span>
  )
}

/**
 * A round gilt badge holding an icon, with a soft halo: the lead image of
 * empty, error and success states.
 */
export function Medallion({
  icon: Icon,
  size = "md",
  tone = "gilt",
  className,
}: {
  icon: IconType
  size?: "sm" | "md" | "lg"
  /** `muted` for states that need no attention, such as an error. */
  tone?: "gilt" | "onyx" | "muted"
  className?: string
}) {
  return (
    <span
      className={cn(
        "relative flex shrink-0 items-center justify-center rounded-full",
        size === "sm" && "size-11",
        size === "md" && "size-16",
        size === "lg" && "size-20",
        tone === "gilt" && "bg-brand gilt shadow-lg shadow-brand/25 ring-8 ring-brand-soft",
        tone === "onyx" && "bg-onyx text-gold shadow-lg ring-8 ring-brand-soft",
        tone === "muted" && "bg-muted text-muted-foreground ring-8 ring-muted/50",
        className
      )}
    >
      <Icon className={cn(size === "sm" ? "size-5" : size === "md" ? "size-7" : "size-9")} />
    </span>
  )
}
