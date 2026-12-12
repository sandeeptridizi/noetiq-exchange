"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { TbGitCompare, TbPlus, TbX } from "react-icons/tb"

import { PropertyImage } from "@/components/property/property-image"
import { formatPrice } from "@/lib/format"
import { useProperties } from "@/lib/properties"
import { buyer, MAX_COMPARE, useBuyer } from "@/lib/store"
import { cn } from "@/lib/utils"

/**
 * Publishes the tray's height as `--compare-tray`, so the footer and any
 * bottom-pinned bar can keep clear of it instead of sitting underneath.
 */
function trackHeight(el: HTMLDivElement | null) {
  if (!el) return
  const root = document.documentElement
  const sync = () => root.style.setProperty("--compare-tray", `${el.offsetHeight}px`)
  const observer = new ResizeObserver(sync)
  observer.observe(el)
  sync()
  return () => {
    observer.disconnect()
    root.style.removeProperty("--compare-tray")
  }
}

export function CompareTray() {
  const { compare } = useBuyer()
  const pathname = usePathname()
  const { items } = useProperties(compare)

  if (!compare.length || pathname.startsWith("/compare") || pathname.startsWith("/login") || pathname.startsWith("/register")) {
    return null
  }

  const slots = Array.from({ length: Math.max(0, MAX_COMPARE - compare.length) })

  return (
    <div ref={trackHeight} className="fixed inset-x-0 bottom-0 z-40 px-3 pb-3 animate-in slide-in-from-bottom-4 fade-in-0 sm:px-6 sm:pb-5">
      <div className="mx-auto flex max-w-5xl items-center gap-3 rounded-2xl border bg-card/95 p-3 shadow-2xl shadow-primary/15 backdrop-blur-md">
        <div className="hidden items-center gap-2 pl-1 md:flex">
          <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <TbGitCompare className="size-5" />
          </span>
          <div className="leading-tight">
            <p className="text-sm font-semibold">Compare</p>
            <p className="text-xs text-muted-foreground">
              {compare.length} of {MAX_COMPARE}
            </p>
          </div>
        </div>

        <div className="no-scrollbar flex flex-1 gap-2 overflow-x-auto">
          {items.map((p) => (
            <div
              key={p.id}
              className="relative flex w-44 shrink-0 items-center gap-2 rounded-xl border bg-background p-1.5 pr-6"
            >
              <PropertyImage src={p.images[0]} alt={p.title} className="size-10 shrink-0 rounded-lg" />
              <div className="min-w-0 leading-tight">
                <p className="truncate text-xs font-medium">{p.title}</p>
                <p className="text-xs font-semibold text-primary">{formatPrice(p)}</p>
              </div>
              <button
                type="button"
                aria-label={`Remove ${p.title} from compare`}
                onClick={() => buyer.toggleCompare(p.id)}
                className="absolute top-1 right-1 rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <TbX className="size-3.5" />
              </button>
            </div>
          ))}
          {slots.map((_, i) => (
            <Link
              key={i}
              href="/search"
              className="hidden w-32 shrink-0 items-center justify-center gap-1 rounded-xl border border-dashed text-xs text-muted-foreground hover:border-primary hover:text-primary sm:flex"
            >
              <TbPlus className="size-3.5" /> Add property
            </Link>
          ))}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => buyer.clearCompare()}
            className="hidden text-xs font-medium text-muted-foreground hover:text-foreground sm:block"
          >
            Clear
          </button>
          <Link
            href="/compare"
            aria-disabled={compare.length < 2}
            className={cn(
              "inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90",
              compare.length < 2 && "pointer-events-none opacity-50"
            )}
          >
            Compare {compare.length > 1 ? `(${compare.length})` : ""}
          </Link>
        </div>
      </div>
      {compare.length < 2 && (
        <p className="mx-auto mt-1.5 max-w-5xl text-center text-xs text-muted-foreground">
          Add at least 2 properties to compare
        </p>
      )}
    </div>
  )
}
