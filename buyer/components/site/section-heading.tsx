import Link from "next/link"
import { TbArrowRight } from "react-icons/tb"

import { cn } from "@/lib/utils"

/** A short gold rule ending in a diamond, set beside the eyebrow. */
function Ornament({
  flip = false,
  inverted = false,
}: {
  flip?: boolean
  inverted?: boolean
}) {
  return (
    <span
      aria-hidden
      className={cn("flex items-center", flip && "flex-row-reverse")}
    >
      <span
        className={cn(
          "h-px w-8 bg-gradient-to-r from-transparent",
          inverted ? "to-gold" : "to-brand",
          flip && "rotate-180"
        )}
      />
      <span
        className={cn("size-1.5 rotate-45", inverted ? "bg-gold" : "bg-brand")}
      />
    </span>
  )
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  href,
  linkLabel = "View all",
  inverted = false,
  align = "left",
  className,
}: {
  eyebrow?: string
  title: string
  description?: string
  href?: string
  linkLabel?: string
  inverted?: boolean
  align?: "left" | "center"
  className?: string
}) {
  const center = align === "center"
  return (
    <div
      className={cn(
        "mb-8 flex flex-wrap items-end justify-between gap-4",
        center && "flex-col items-center justify-center text-center",
        className
      )}
    >
      <div className={cn("max-w-2xl", center && "mx-auto")}>
        {eyebrow && (
          <p
            className={cn(
              "mb-3 flex items-center gap-2.5 text-xs font-bold tracking-[0.18em] uppercase",
              inverted ? "text-gold" : "text-brand-ink",
              center && "justify-center"
            )}
          >
            <Ornament inverted={inverted} />
            {eyebrow}
            {center && <Ornament flip inverted={inverted} />}
          </p>
        )}
        <h2
          className={cn(
            "text-2xl font-bold sm:text-3xl lg:text-4xl",
            inverted && "text-white"
          )}
        >
          {title}
        </h2>
        {description && (
          <p
            className={cn(
              "mt-2 text-muted-foreground",
              inverted && "text-white/65"
            )}
          >
            {description}
          </p>
        )}
      </div>
      {href && (
        <Link
          href={href}
          className={cn(
            "group inline-flex h-10 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-all duration-300",
            inverted
              ? "border-gold/30 text-white hover:border-gold hover:bg-gold hover:text-gold-foreground"
              : "border-brand/40 text-foreground hover:border-brand hover:bg-brand hover:text-brand-foreground"
          )}
        >
          {linkLabel}
          <TbArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  )
}
