import { useEffect, useRef, useState, type ReactNode } from "react"
import { TbDots } from "react-icons/tb"
import type { IconType } from "react-icons"

import { btn } from "@/components/shared"
import { cn } from "@/lib/utils"

/** Closes a popover on outside click or Escape. */
export function useDismiss<T extends HTMLElement>(open: boolean, close: () => void) {
  const ref = useRef<T>(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close()
    }
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close()
    document.addEventListener("mousedown", onDown)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("mousedown", onDown)
      document.removeEventListener("keydown", onKey)
    }
  }, [open, close])
  return ref
}

export type MenuAction =
  | { label: string; icon?: IconType; onSelect: () => void; danger?: boolean; disabled?: boolean }
  | "separator"

export function ActionMenu({
  actions,
  label = "More actions",
  trigger,
  align = "right",
}: {
  actions: MenuAction[]
  label?: string
  trigger?: ReactNode
  align?: "left" | "right"
}) {
  const [open, setOpen] = useState(false)
  const ref = useDismiss<HTMLDivElement>(open, () => setOpen(false))
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={trigger ? undefined : cn(btn.icon, "size-8")}
      >
        {trigger ?? <TbDots />}
      </button>
      {open && (
        <div
          role="menu"
          className={cn(
            "absolute z-40 mt-1 min-w-52 overflow-hidden rounded-xl border bg-popover p-1 shadow-xl",
            align === "right" ? "right-0" : "left-0"
          )}
        >
          {actions.map((a, i) =>
            a === "separator" ? (
              <div key={`sep-${i}`} className="my-1 h-px bg-border" />
            ) : (
              <button
                key={a.label}
                type="button"
                role="menuitem"
                disabled={a.disabled}
                onClick={() => {
                  setOpen(false)
                  a.onSelect()
                }}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm disabled:opacity-40",
                  a.danger ? "text-destructive hover:bg-destructive/8" : "hover:bg-muted"
                )}
              >
                {a.icon && <a.icon className={cn("size-4", !a.danger && "text-muted-foreground")} />}
                {a.label}
              </button>
            )
          )}
        </div>
      )}
    </div>
  )
}
