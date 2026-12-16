"use client"

import { useEffect, useState } from "react"
import { TbChevronDown, TbListDetails } from "react-icons/tb"

import type { PageHeading } from "@/lib/pages"
import { cn } from "@/lib/utils"

/** The id of the section being read: the last heading scrolled past the header. */
function useActiveHeading(ids: string[]) {
  const [active, setActive] = useState(ids[0])
  useEffect(() => {
    if (!ids.length) return
    const update = () => {
      // Below the sticky header, with some room to spare.
      const line = 140
      let current = ids[0]
      for (const id of ids) {
        const el = document.getElementById(id)
        if (el && el.getBoundingClientRect().top <= line) current = id
      }
      // At the very bottom the last section is current, however short it is.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) current = ids[ids.length - 1]
      setActive(current)
    }
    update()
    window.addEventListener("scroll", update, { passive: true })
    window.addEventListener("resize", update)
    return () => {
      window.removeEventListener("scroll", update)
      window.removeEventListener("resize", update)
    }
  }, [ids])
  return active
}

/** How far through the article the reader is, 0–1. */
function useProgress(targetId: string) {
  const [progress, setProgress] = useState(0)
  useEffect(() => {
    const update = () => {
      const el = document.getElementById(targetId)
      if (!el) return
      const rect = el.getBoundingClientRect()
      const total = rect.height - window.innerHeight + 160
      setProgress(total <= 0 ? 1 : Math.min(1, Math.max(0, (160 - rect.top) / total)))
    }
    update()
    window.addEventListener("scroll", update, { passive: true })
    window.addEventListener("resize", update)
    return () => {
      window.removeEventListener("scroll", update)
      window.removeEventListener("resize", update)
    }
  }, [targetId])
  return progress
}

function Entries({ headings, active, onPick }: { headings: PageHeading[]; active?: string; onPick?: () => void }) {
  return (
    <ol className="relative space-y-0.5 border-l">
      {headings.map((h) => {
        const current = h.id === active
        return (
          <li key={h.id}>
            <a
              href={`#${h.id}`}
              onClick={onPick}
              aria-current={current ? "location" : undefined}
              className={cn(
                "-ml-px flex gap-2 border-l-2 py-1.5 pr-2 pl-3.5 text-[0.84rem] leading-snug transition-colors",
                current ? "border-brand font-semibold text-foreground" : "border-transparent text-muted-foreground hover:border-border hover:text-foreground"
              )}
            >
              {h.number && <span className={cn("w-4 shrink-0 tabular-nums", current ? "text-brand-ink" : "text-muted-foreground/70")}>{h.number}</span>}
              <span className="min-w-0">{h.text}</span>
            </a>
          </li>
        )
      })}
    </ol>
  )
}

/** "On this page", beside the article on large screens. */
export function PageToc({ headings, articleId }: { headings: PageHeading[]; articleId: string }) {
  const active = useActiveHeading(headings.map((h) => h.id))
  const progress = useProgress(articleId)
  return (
    <nav aria-label="On this page">
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-xs font-bold tracking-wider text-muted-foreground uppercase">On this page</p>
        <span className="text-xs text-muted-foreground tabular-nums">{Math.round(progress * 100)}%</span>
      </div>
      <div className="mb-4 h-1 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-brand transition-[width] duration-150" style={{ width: `${progress * 100}%` }} />
      </div>
      <Entries headings={headings} active={active} />
    </nav>
  )
}

/** The same list, folded above the article on small screens. */
export function MobileToc({ headings }: { headings: PageHeading[] }) {
  const [open, setOpen] = useState(false)
  return (
    <nav aria-label="On this page" className="mb-6 rounded-2xl border bg-card lg:hidden print:hidden">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-semibold">
        <TbListDetails className="size-4.5 text-brand-ink" />
        <span className="flex-1">On this page</span>
        <span className="text-xs font-normal text-muted-foreground">{headings.length} sections</span>
        <TbChevronDown className={cn("size-4 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="border-t px-4 py-3">
          <Entries headings={headings} onPick={() => setOpen(false)} />
        </div>
      )}
    </nav>
  )
}
