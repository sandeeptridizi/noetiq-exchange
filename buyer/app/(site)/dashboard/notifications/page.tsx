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
import { attempt } from "@/lib/feedback"
import { timeAgo } from "@/lib/format"
import { buyer, useBuyer } from "@/lib/store"
import type { NotificationKind } from "@/lib/types"
import { cn } from "@/lib/utils"

const KIND: Record<NotificationKind, { icon: IconType; tone: string; label: string }> = {
  match: { icon: TbSparkles, tone: "bg-brand-soft text-brand", label: "New matches" },
  price: { icon: TbTrendingDown, tone: "bg-success-soft text-success", label: "Price alerts" },
  enquiry: { icon: TbMessageDots, tone: "bg-primary/8 text-primary dark:text-foreground", label: "Enquiries" },
  visit: { icon: TbCalendarCheck, tone: "bg-warning-soft text-warning", label: "Site visits" },
  system: { icon: TbInfoCircle, tone: "bg-muted text-muted-foreground", label: "Account" },
}

export default function NotificationsPage() {
  const router = useRouter()
  const { notifications } = useBuyer()
  const [filter, setFilter] = useState<NotificationKind | "all" | "unread">("all")
  const unread = notifications.filter((n) => !n.read).length
  const list = notifications.filter((n) => (filter === "all" ? true : filter === "unread" ? !n.read : n.kind === filter))

  return (
    <>
      <PageTitle
        title="Notifications"
        description={unread ? `${unread} unread` : "You're all caught up"}
        action={
          unread > 0 && (
            <button type="button" onClick={() => void attempt(buyer.markAllRead(), "Couldn't mark notifications as read")} className="inline-flex h-9 items-center gap-1.5 rounded-full border bg-card px-4 text-sm font-medium hover:bg-muted">
              <TbChecks className="size-4" /> Mark all as read
            </button>
          )
        }
      />
      {notifications.length === 0 ? (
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
          <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
            {list.map((n) => {
              const k = KIND[n.kind] ?? KIND.system
              return (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => {
                      void buyer.markRead(n.id)
                      if (n.href) router.push(n.href)
                    }}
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
            {list.length === 0 && <li className="p-10 text-center text-sm text-muted-foreground">Nothing here.</li>}
          </ul>
        </>
      )}
    </>
  )
}
