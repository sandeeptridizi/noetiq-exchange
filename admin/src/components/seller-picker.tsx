import { useState } from "react"
import { TbSearch, TbX } from "react-icons/tb"

import { useDismiss } from "@/components/action-menu"
import { SELLER_TYPE_LABELS } from "@/lib/format"
import { useApi, useDebounced, withQuery, type CursorPage } from "@/lib/lists"
import type { Seller, SellerBrief } from "@/lib/types"
import { cn } from "@/lib/utils"

/**
 * Chooses a seller by searching the server (name, company, email, phone), so
 * a form never needs every seller in memory. `filters` narrows the search,
 * e.g. `{ status: "active" }`. The results list sits in the flow rather than
 * floating, so the scrolling body of a modal or drawer never clips it.
 */
export function SellerPicker({
  id,
  value,
  onChange,
  filters,
  placeholder = "Search sellers by name, company, phone",
  className,
}: {
  id?: string
  value: SellerBrief | null
  onChange: (seller: SellerBrief | null) => void
  filters?: Record<string, string>
  placeholder?: string
  className?: string
}) {
  const [q, setQ] = useState("")
  const [open, setOpen] = useState(false)
  const ref = useDismiss<HTMLDivElement>(open, () => setOpen(false))
  const term = useDebounced(q.trim(), 200)
  const found = useApi<CursorPage<Seller>>(open ? withQuery("/admin/sellers", { ...filters, q: term, limit: 8 }) : null)
  const options = (found.data?.items ?? []).map((x): SellerBrief => ({ id: x.id, name: x.company || x.name, type: x.type, city: x.city }))

  if (value && !open) {
    return (
      <div className={cn("field flex items-center justify-between gap-2", className)}>
        <span className="min-w-0 truncate">
          <span className="font-medium">{value.name}</span>
          <span className="text-muted-foreground"> · {SELLER_TYPE_LABELS[value.type]}{value.city && ` · ${value.city}`}</span>
        </span>
        <button
          type="button"
          className="shrink-0 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          onClick={() => {
            onChange(null)
            setOpen(true)
          }}
          aria-label="Change seller"
        >
          <TbX className="size-4" />
        </button>
      </div>
    )
  }

  return (
    <div ref={ref} className={cn("relative", className)}>
      <TbSearch className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <input
        id={id}
        value={q}
        onChange={(e) => {
          setQ(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        placeholder={placeholder}
        className="field pl-9"
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
        autoComplete="off"
      />
      {open && (
        <ul role="listbox" className="mt-1 max-h-56 overflow-y-auto rounded-lg border bg-popover py-1 shadow-sm">
          {options.map((o) => (
            <li key={o.id} role="option" aria-selected={value?.id === o.id}>
              <button
                type="button"
                className="flex w-full flex-col px-3 py-2 text-left hover:bg-muted"
                onClick={() => {
                  onChange(o)
                  setQ("")
                  setOpen(false)
                }}
              >
                <span className="truncate text-sm font-medium">{o.name}</span>
                <span className="text-xs text-muted-foreground">
                  {SELLER_TYPE_LABELS[o.type]}
                  {o.city && ` · ${o.city}`}
                </span>
              </button>
            </li>
          ))}
          {!found.data && <li className="px-3 py-3 text-sm text-muted-foreground">Searching…</li>}
          {found.data && !options.length && <li className="px-3 py-3 text-sm text-muted-foreground">No sellers match.</li>}
        </ul>
      )}
    </div>
  )
}
