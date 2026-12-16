import { useEffect, useEffectEvent, useState } from "react"
import { TbChevronDown, TbLoader2, TbSearch, TbX } from "react-icons/tb"

import { useDismiss } from "@/components/action-menu"
import { api } from "@/lib/api"
import { toQuery, useDebounced, type Page } from "@/lib/use-cursor-list"
import type { Lead, Listing, ProjectCard } from "@/lib/types"
import { cn } from "@/lib/utils"

export interface PickerOption {
  id: string
  label: string
  meta?: string
  kind: "listing" | "project" | "lead"
  /** The row the option was made from, when the caller needs more than the label. */
  project?: ProjectCard
}

const PICK_LIMIT = 8

export async function searchListings(q: string, params: Record<string, string> = {}): Promise<PickerOption[]> {
  const page = await api<Page<Listing>>("GET", `/seller/listings?${toQuery({ ...params, q, limit: PICK_LIMIT })}`)
  return page.items.map((l) => ({ id: l.id, label: l.title || "Untitled listing", meta: [l.code, l.locality].filter(Boolean).join(" · "), kind: "listing" }))
}

export async function searchProjects(q: string): Promise<PickerOption[]> {
  const page = await api<Page<ProjectCard>>("GET", `/seller/projects?${toQuery({ q, limit: PICK_LIMIT })}`)
  return page.items.map((p) => ({ id: p.id, label: p.name, meta: `Project · ${p.locality}`, kind: "project", project: p }))
}

export async function searchLeads(q: string, params: Record<string, string> = {}): Promise<PickerOption[]> {
  const page = await api<Page<Lead>>("GET", `/seller/leads?${toQuery({ ...params, q, limit: PICK_LIMIT })}`)
  return page.items.map((l) => ({ id: l.id, label: l.name, meta: l.code, kind: "lead" }))
}

/**
 * A search-as-you-type picker over a server list, for choices too many to put
 * in a <select>. `search` is asked again (debounced) as the seller types.
 */
export function SearchPicker({
  id,
  value,
  onChange,
  search,
  placeholder,
  emptyLabel,
  ariaLabel,
  className,
}: {
  id?: string
  value: PickerOption | null
  onChange: (option: PickerOption | null) => void
  search: (q: string) => Promise<PickerOption[]>
  placeholder: string
  /** Shown when nothing is chosen, e.g. "All properties". */
  emptyLabel: string
  ariaLabel?: string
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState("")
  const term = useDebounced(q.trim(), 250)
  const [found, setFound] = useState<{ term: string | null; options: PickerOption[]; error: boolean }>({ term: null, options: [], error: false })
  const ref = useDismiss<HTMLDivElement>(open, () => setOpen(false))

  const run = useEffectEvent((t: string, done: (options: PickerOption[] | null) => void) => {
    search(t).then(done, () => done(null))
  })

  useEffect(() => {
    if (!open) return
    let live = true
    run(term, (options) => {
      if (live) setFound({ term, options: options ?? [], error: options === null })
    })
    return () => {
      live = false
    }
  }, [open, term])

  const loading = open && found.term !== term
  const pick = (option: PickerOption | null) => {
    onChange(option)
    setOpen(false)
    setQ("")
  }

  return (
    <div ref={ref} className={cn("relative", className)}>
      <button
        id={id}
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="field flex items-center gap-2 text-left"
      >
        <span className={cn("min-w-0 flex-1 truncate", !value && "text-muted-foreground")}>{value ? value.label : emptyLabel}</span>
        {value ? (
          <span
            role="button"
            tabIndex={0}
            aria-label="Clear"
            onClick={(e) => {
              e.stopPropagation()
              pick(null)
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault()
                e.stopPropagation()
                pick(null)
              }
            }}
            className="-mr-1 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <TbX className="size-4" />
          </span>
        ) : (
          <TbChevronDown className="size-4 shrink-0 text-muted-foreground" />
        )}
      </button>
      {open && (
        <div className="absolute inset-x-0 z-50 mt-1 min-w-64 overflow-hidden rounded-xl border bg-popover shadow-xl">
          <div className="relative border-b p-2">
            <TbSearch className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
              placeholder={placeholder}
              className="field h-9 pl-8"
              aria-label={placeholder}
            />
          </div>
          <ul className="max-h-64 overflow-y-auto py-1" role="listbox">
            <li>
              <button type="button" onClick={() => pick(null)} className="w-full px-4 py-2 text-left text-sm text-muted-foreground hover:bg-muted">
                {emptyLabel}
              </button>
            </li>
            {found.options.map((o) => (
              <li key={`${o.kind}-${o.id}`} role="option" aria-selected={value?.id === o.id}>
                <button
                  type="button"
                  onClick={() => pick(o)}
                  className={cn("flex w-full flex-col px-4 py-2 text-left hover:bg-muted", value?.id === o.id && "bg-primary/5")}
                >
                  <span className="truncate text-sm font-medium">{o.label}</span>
                  {o.meta && <span className="truncate text-xs text-muted-foreground">{o.meta}</span>}
                </button>
              </li>
            ))}
            {loading && (
              <li className="flex items-center gap-2 px-4 py-2 text-sm text-muted-foreground">
                <TbLoader2 className="size-4 animate-spin" /> Searching…
              </li>
            )}
            {!loading && found.error && <li className="px-4 py-2 text-sm text-destructive">Couldn't load. Try again.</li>}
            {!loading && !found.error && !found.options.length && (
              <li className="px-4 py-2 text-sm text-muted-foreground">{term ? `Nothing matches “${term}”.` : "Nothing to choose yet."}</li>
            )}
          </ul>
        </div>
      )}
    </div>
  )
}
