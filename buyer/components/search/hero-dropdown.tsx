"use client"

import { useEffect, useId, useRef, useState } from "react"
import { ChevronDownIcon } from "lucide-react"

import { cn } from "@/lib/utils"

/**
 * Trigger + floating panel used inside the hero search bar. Closes on outside
 * click and Escape; the panel receives a `close` callback for selections.
 */
export function HeroDropdown({
  icon,
  label,
  value,
  active = false,
  className,
  panelClassName,
  children,
}: {
  icon: React.ReactNode
  label: string
  value: string
  active?: boolean
  className?: string
  panelClassName?: string
  children: (close: () => void) => React.ReactNode
}) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const panelId = useId()

  useEffect(() => {
    if (!open) return
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false)
    }
    document.addEventListener("pointerdown", onPointer)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("pointerdown", onPointer)
      document.removeEventListener("keydown", onKey)
    }
  }, [open])

  return (
    <div ref={root} className={cn("relative", className)}>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "group flex h-12 w-full items-center gap-3 rounded-2xl bg-muted/60 px-3 text-left transition-colors hover:bg-muted md:bg-transparent md:px-4",
          open && "bg-muted md:bg-muted/70"
        )}
      >
        <span
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary/8 text-primary transition-colors dark:text-foreground",
            (open || active) && "bg-primary text-primary-foreground dark:text-primary-foreground"
          )}
        >
          {icon}
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block text-[0.65rem] font-semibold tracking-wider text-muted-foreground uppercase">
            {label}
          </span>
          <span className="block truncate text-sm font-semibold">{value}</span>
        </span>
        <ChevronDownIcon
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
            open && "rotate-180 text-foreground"
          )}
        />
      </button>

      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-label={label}
          className={cn(
            "absolute top-[calc(100%+0.75rem)] left-0 z-40 origin-top-left rounded-2xl border bg-popover p-2 text-popover-foreground shadow-2xl shadow-navy/20 animate-in fade-in-0 zoom-in-95 slide-in-from-top-1",
            panelClassName
          )}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  )
}
