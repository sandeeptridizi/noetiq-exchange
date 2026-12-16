"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import {
  TbBell,
  TbCalendarCheck,
  TbChecks,
  TbInfoCircle,
  TbMessageDots,
  TbSparkles,
  TbTrendingDown,
} from "react-icons/tb"
import type { IconType } from "react-icons"

import { EmptyState, PageTitle } from "@/components/dashboard/dashboard-shell"
import { ListError, LoadMore } from "@/components/dashboard/list-footer"
import { useCursorList } from "@/hooks/use-cursor-list"
import { getNotifications } from "@/lib/api"
import { attempt } from "@/lib/feedback"
import { timeAgo } from "@/lib/format"
import { buyer, useBuyer } from "@/lib/store"
import type { AppNotification, NotificationKind } from "@/lib/types"
import { cn } from "@/lib/utils"

const KIND: Record<NotificationKind, { icon: IconType; tone: string; label: string }> = {
  match: { icon: TbSparkles, tone: "bg-brand-soft text-brand-ink", label: "New matches" },
  price: { icon: TbTrendingDown, tone: "bg-success-soft text-success", label: "Price alerts" },
  enquiry: { icon: TbMessageDots, tone: "bg-primary/8 text-primary dark:text-foreground", label: "Enquiries" },
  visit: { icon: TbCalendarCheck, tone: "bg-warning-soft text-warning", label: "Site visits" },
  system: { icon: TbInfoCircle, tone: "bg-muted text-muted-foreground", label: "Account" },
}

const PAGE_SIZE = 20

export default function NotificationsPage() {
  const router = useRouter()
  const { summary } = useBuyer()
  const [filter, setFilter] = useState<NotificationKind | "all" | "unread">("all")
  const list = useCursorList(filter, (cursor) =>
    getNotifications({
      unread: filter === "unread",
      kind: filter === "all" || filter === "unread" ? undefined : filter,
      cursor,
      limit: PAGE_SIZE,
    })
  )
  const unread = summary?.notifications.unread ?? 0

  async function markAllRead() {
    if (await attempt(buyer.markAllRead(), "Couldn't mark notifications as read")) {
      list.update((n) => ({ ...n, read: true }))
    }
  }

  function open(n: AppNotification) {
    if (!n.read) {
      list.upsert({ ...n, read: true })
      void buyer.markRead(n)
    }
    if (n.href) router.push(n.href)
  }

  return (
    <>
      <PageTitle
        title="Notifications"
        description={unread ? `${unread} unread` : "You're all caught up"}
        action={
          unread > 0 && (
            <button type="button" onClick={() => void markAllRead()} className="inline-flex h-9 items-center gap-1.5 rounded-full border bg-card px-4 text-sm font-medium hover:bg-muted">
              <TbChecks className="size-4" /> Mark all as read
            </button>
          )
        }
      />
      {!list.ready ? (
        <div className="h-72 animate-pulse rounded-2xl border bg-muted/60" aria-busy="true" aria-label="Loading notifications" />
      ) : filter === "all" && !list.loading && !list.error && list.items.length === 0 ? (
        <EmptyState icon={TbBell} title="No notifications" body="Alerts about new matches, price drops, enquiry replies and visits will appear here." />
      ) : (
        <>
          <div className="no-scrollbar mb-5 flex gap-2 overflow-x-auto">
            {([["all", "All"], ["unread", "Unread"], ...Object.entries(KIND).map(([k, v]) => [k, v.label])] as [typeof filter, string][]).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilter(k)}
                className={cn("shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium", filter === k ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted")}
              >
                {label}
              </button>
            ))}
          </div>
          {list.error ? (
            <ListError what="notifications" message={list.error} onRetry={list.reload} />
          ) : (
            <ul className={cn("divide-y overflow-hidden rounded-2xl border bg-card transition-opacity", list.loading && "opacity-50")}>
              {list.items.map((n) => {
                const k = KIND[n.kind] ?? KIND.system
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => open(n)}
                      className={cn("flex w-full items-start gap-4 p-4 text-left transition-colors hover:bg-muted/50 sm:p-5", !n.read && "bg-primary/[0.03]")}
                    >
                      <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", k.tone)}>
                        <k.icon className="size-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className={cn("text-sm", n.read ? "font-medium" : "font-bold")}>{n.title}</span>
                          {!n.read && <span className="size-2 rounded-full bg-brand" />}
                        </span>
                        <span className="mt-0.5 block text-sm text-muted-foreground">{n.body}</span>
                      </span>
                      <span className="shrink-0 text-xs text-muted-foreground">{timeAgo(n.at)}</span>
                    </button>
                  </li>
                )
              })}
              {!list.loading && list.items.length === 0 && <li className="p-10 text-center text-sm text-muted-foreground">Nothing here.</li>}
            </ul>
          )}
          <LoadMore list={list} noun="notifications" total={filter === "unread" ? unread : undefined} />
        </>
      )}
    </>
  )
}
