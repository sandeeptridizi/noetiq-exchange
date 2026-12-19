"use client"

import { TbGitCompare, TbHeart } from "react-icons/tb"

import { toast } from "@/components/ui/toast"
import { errorMessage } from "@/lib/http"
import { buyer, MAX_COMPARE, useBuyer } from "@/lib/store"
import { cn } from "@/lib/utils"

export function ShortlistButton({
  id,
  className,
  withLabel = false,
}: {
  id: string
  className?: string
  withLabel?: boolean
}) {
  const { shortlist } = useBuyer()
  const active = shortlist.includes(id)

  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={active ? "Remove from shortlist" : "Add to shortlist"}
      onClick={(e) => {
        e.preventDefault()
        e.stopPropagation()
        // The heart flips straight away; the store undoes it if the save fails.
        buyer.toggleShortlist(id).then(
          (on) =>
            toast.add({
              title: on ? "Added to shortlist" : "Removed from shortlist",
              type: on ? "success" : "info",
              timeout: 2500,
            }),
          (error) => toast.add({ title: "Couldn't update your shortlist", description: errorMessage(error), type: "error" })
        )
      }}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-full transition-all active:scale-90",
        withLabel
          ? "h-9 border bg-card px-3.5 text-sm font-medium hover:border-brand/50 hover:bg-brand-soft"
          : "size-9 bg-white/90 text-foreground shadow-sm backdrop-blur hover:bg-white dark:bg-black/50 dark:text-white",
        active && withLabel && "border-brand/40 bg-brand-soft text-brand-ink",
        className
      )}
    >
      <TbHeart
        className={cn("size-4.5", active && "fill-brand text-brand-ink")}
      />
      {withLabel && (active ? "Shortlisted" : "Shortlist")}
    </button>
  )
}

export function CompareToggle({
  id,
  className,
}: {
  id: string
  className?: string
}) {
  const { compare } = useBuyer()
  const active = compare.includes(id)

  return (
    <label
      onClick={(e) => e.stopPropagation()}
      className={cn(
        "inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-muted-foreground select-none hover:text-foreground",
        active && "font-semibold text-brand-ink",
        className
      )}
    >
      <input
        type="checkbox"
        className="size-3.5 accent-[var(--brand-ink)]"
        checked={active}
        onChange={() => {
          const r = buyer.toggleCompare(id)
          if (r === "full") {
            toast.add({
              title: `You can compare up to ${MAX_COMPARE} properties`,
              description: "Remove one from the compare tray to add another.",
              type: "warning",
            })
          }
        }}
      />
      <TbGitCompare className="size-3.5" />
      Compare
    </label>
  )
}
