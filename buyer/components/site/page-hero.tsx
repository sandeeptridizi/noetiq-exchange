import { Fragment } from "react"
import Link from "next/link"

import { GoldGlow } from "@/components/site/gold"
import { cn } from "@/lib/utils"

export type Crumb = { label: string; href?: string }

/** Breadcrumb for an onyx surface, with gold diamonds between the steps. */
export function GoldBreadcrumb({ crumbs, className }: { crumbs: Crumb[]; className?: string }) {
  return (
    <nav aria-label="Breadcrumb" className={cn("print:hidden", className)}>
      <ol className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-white/55 sm:text-sm">
        {crumbs.map((c, i) => {
          const last = i === crumbs.length - 1
          return (
            <Fragment key={`${c.label}-${i}`}>
              {i > 0 && <li aria-hidden className="size-1 rotate-45 bg-gold/60" />}
              <li aria-current={last ? "page" : undefined} className={cn("min-w-0 truncate", last && "font-medium text-white/85")}>
                {c.href && !last ? (
                  <Link href={c.href} className="transition-colors hover:text-gold">
                    {c.label}
                  </Link>
                ) : (
                  c.label
                )}
              </li>
            </Fragment>
          )
        })}
      </ol>
    </nav>
  )
}

/** The onyx-and-gold backdrop shared by every page hero: grid, glows and gold hairlines. */
export function OnyxBackdrop({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 -z-10 overflow-hidden print:hidden", className)}>
      <div className="absolute inset-0 gold-grid opacity-60" />
      <GoldGlow className="-top-48 -right-32 size-[32rem] motion-safe:animate-aurora" />
      <GoldGlow className="-bottom-56 -left-40 size-[28rem] bg-amber-600/15 motion-safe:animate-aurora-slow" />
      <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-gold/50 to-transparent" />
    </div>
  )
}

/**
 * The banner at the top of every inner page: onyx with a gold grid, a
 * breadcrumb, an ornamented eyebrow and a title whose last words are gilt.
 * `children` sits under the title (a search bar, filters, actions); `aside`
 * sits to its right on wide screens.
 */
export function PageHero({
  crumbs,
  eyebrow,
  title,
  highlight,
  description,
  aside,
  children,
  overlap = false,
  compact = false,
  className,
}: {
  crumbs?: Crumb[]
  eyebrow?: React.ReactNode
  title: React.ReactNode
  /** Words set after the title in shimmering gold. */
  highlight?: string
  description?: React.ReactNode
  aside?: React.ReactNode
  children?: React.ReactNode
  /** Extra room at the bottom, for content pulled up over the hero with a negative margin. */
  overlap?: boolean
  /** A smaller title, for working pages such as search where the content matters more. */
  compact?: boolean
  className?: string
}) {
  return (
    <section
      className={cn(
        "relative isolate bg-onyx text-onyx-foreground print:bg-transparent print:text-foreground",
        className
      )}
    >
      <OnyxBackdrop />
      <div className={cn("container-page pt-7 sm:pt-9", overlap ? "pb-28 sm:pb-32" : "pb-10 sm:pb-12 lg:pb-14")}>
        {crumbs && <GoldBreadcrumb crumbs={crumbs} />}

        <div className={cn("flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between", crumbs && (compact ? "mt-5" : "mt-6 sm:mt-8"))}>
          <div className="min-w-0 max-w-3xl motion-safe:animate-rise">
            {eyebrow && (
              <p className="mb-3 flex items-center gap-2.5 text-[0.7rem] font-bold tracking-[0.2em] text-gold uppercase sm:text-xs">
                <span aria-hidden className="flex items-center">
                  <span className="h-px w-8 bg-gradient-to-r from-transparent to-gold" />
                  <span className="size-1.5 rotate-45 bg-gold" />
                </span>
                {eyebrow}
              </p>
            )}
            <h1
              className={cn(
                "leading-[1.15] font-extrabold break-words text-white",
                compact ? "text-2xl sm:text-3xl lg:text-4xl" : "text-3xl sm:text-4xl lg:text-5xl"
              )}
            >
              {title}
              {highlight && (
                <>
                  {" "}
                  <span className="text-gilt-shine motion-safe:animate-gilt-shimmer">{highlight}</span>
                </>
              )}
            </h1>
            {description && (
              <div className="mt-3 max-w-2xl text-base text-pretty text-white/65 sm:text-lg">{description}</div>
            )}
          </div>
          {aside && <div className="shrink-0 motion-safe:animate-rise motion-safe:[animation-delay:120ms]">{aside}</div>}
        </div>

        {children && <div className="mt-7 motion-safe:animate-rise motion-safe:[animation-delay:180ms]">{children}</div>}
      </div>
    </section>
  )
}
