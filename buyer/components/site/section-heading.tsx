import Link from "next/link"
import { TbArrowRight } from "react-icons/tb"

import { cn } from "@/lib/utils"

export function SectionHeading({
  eyebrow,
  title,
  description,
  href,
  linkLabel = "View all",
  inverted = false,
  className,
}: {
  eyebrow?: string
  title: string
  description?: string
  href?: string
  linkLabel?: string
  inverted?: boolean
  className?: string
}) {
  return (
    <div className={cn("mb-8 flex flex-wrap items-end justify-between gap-4", className)}>
      <div className="max-w-2xl">
        {eyebrow && (
          <p className={cn("mb-2 text-xs font-bold tracking-[0.18em] uppercase", inverted ? "text-gold" : "text-brand-ink")}>{eyebrow}</p>
        )}
        <h2 className={cn("text-2xl font-bold sm:text-3xl", inverted && "text-white")}>{title}</h2>
        {description && (
          <p className={cn("mt-2 text-muted-foreground", inverted && "text-white/65")}>{description}</p>
        )}
      </div>
      {href && (
        <Link
          href={href}
          className={cn(
            "group inline-flex items-center gap-1.5 text-sm font-semibold text-primary dark:text-foreground",
            inverted && "text-white"
          )}
        >
          {linkLabel}
          <TbArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  )
}
