"use client"

import { TbAlertTriangle } from "react-icons/tb"

import type { CursorList } from "@/hooks/use-cursor-list"
import { attempt } from "@/lib/feedback"

/** "Show more" under a cursor list; renders nothing on the last page. */
export function LoadMore({
  list,
  noun,
  total,
}: {
  list: Pick<CursorList<unknown>, "items" | "hasMore" | "error" | "loadMore" | "loading" | "loadingMore">
  /** Plural, e.g. "enquiries". */
  noun: string
  /** How many there are in all, when known. */
  total?: number
}) {
  if (!list.hasMore || list.error) return null
  return (
    <div className="mt-8 flex flex-col items-center gap-2">
      {total != null && total > list.items.length && (
        <p className="text-xs text-muted-foreground">
          Showing {list.items.length} of {total.toLocaleString("en-IN")}
        </p>
      )}
      <button
        type="button"
        onClick={() => void attempt(list.loadMore(), `Couldn't load more ${noun}`)}
        disabled={list.loadingMore || list.loading}
        className="h-10 rounded-full border bg-card px-6 text-sm font-medium hover:bg-muted disabled:opacity-60"
      >
        {list.loadingMore ? "Loading…" : `Show more ${noun}`}
      </button>
    </div>
  )
}

/** Shown in place of a list whose first page failed to load. */
export function ListError({ message, onRetry, what }: { message: string; onRetry: () => void; what: string }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed bg-card px-6 py-14 text-center">
      <TbAlertTriangle className="size-9 text-muted-foreground" />
      <h2 className="mt-4 text-lg font-semibold">We couldn&apos;t load your {what}</h2>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{message}</p>
      <button type="button" onClick={onRetry} className="mt-5 h-10 rounded-full border px-5 text-sm font-medium hover:bg-muted">
        Try again
      </button>
    </div>
  )
}
