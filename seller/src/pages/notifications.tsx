import { useState } from "react"
import { Link, useNavigate } from "react-router"
import {
  TbBell,
  TbBuildings,
  TbCalendarCheck,
  TbChecks,
  TbCreditCard,
  TbInfoCircle,
  TbTrash,
  TbUsers,
} from "react-icons/tb"
import type { IconType } from "react-icons"

import { btn, Card, EmptyState, ListNotice, LoadMore, PageHeader, Tabs } from "@/components/shared"
import { formatDateTime, timeAgo } from "@/lib/format"
import { seller, useSeller } from "@/lib/store"
import { toastError } from "@/lib/toast-error"
import type { AppNotification, NotificationKind } from "@/lib/types"
import { useCursorList } from "@/lib/use-cursor-list"
import { cn } from "@/lib/utils"

const KIND: Record<NotificationKind, { icon: IconType; className: string; label: string }> = {
  lead: { icon: TbUsers, className: "bg-brand-soft text-brand", label: "Leads" },
  listing: { icon: TbBuildings, className: "bg-primary/8 text-primary dark:text-foreground", label: "Listings" },
  visit: { icon: TbCalendarCheck, className: "bg-success-soft text-success", label: "Site visits" },
  billing: { icon: TbCreditCard, className: "bg-info-soft text-info", label: "Billing" },
  system: { icon: TbInfoCircle, className: "bg-muted text-muted-foreground", label: "Account" },
}

export function NotificationsPage() {
  const s = useSeller()
  const navigate = useNavigate()
  const [tab, setTab] = useState<"all" | "unread" | NotificationKind>("all")
  const { unread, total } = s.overview.notifications
  // Filtered on the server; a notification read here stays on the Unread tab until the next visit.
  const notifications = useCursorList<AppNotification>(
    "/seller/notifications",
    { unread: tab === "unread", kind: tab !== "all" && tab !== "unread" ? tab : undefined },
    { topic: "notifications" }
  )
  const list = notifications.items

  return (
    <>
      <PageHeader
        title="Notifications"
        description="Lead alerts, listing reviews, site visits and billing updates."
        actions={
          <>
            <button type="button" className={btn.outline} onClick={() => seller.markNotificationsRead()} disabled={!unread}>
              <TbChecks /> Mark all read
            </button>
            <Link to="/profile?tab=settings" className={btn.ghost}>
              Alert settings
            </Link>
          </>
        }
      />
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: "all", label: "All", count: total },
          { value: "unread", label: "Unread", count: unread },
          ...(Object.keys(KIND) as NotificationKind[]).map((k) => ({ value: k, label: KIND[k].label })),
        ]}
        className="mb-5"
      />
      {list.length === 0 && (notifications.loading || notifications.error) ? (
        <ListNotice list={notifications} />
      ) : list.length === 0 ? (
        <EmptyState icon={TbBell} title="Nothing here" body="New notifications will appear as buyers engage with your listings." />
      ) : (
        <Card>
          <ul className="divide-y">
            {list.map((n) => {
              const k = KIND[n.kind]
              return (
                <li key={n.id} className={cn("group flex items-start gap-4 px-5 py-4", !n.read && "bg-brand-soft/30")}>
                  <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", k.className)}>
                    <k.icon className="size-5" />
                  </span>
                  <button
                    type="button"
                    className="min-w-0 flex-1 text-left"
                    onClick={() => {
                      seller.markNotificationsRead([n.id])
                      if (n.href) navigate(n.href)
                    }}
                  >
                    <span className="flex items-center gap-2">
                      {!n.read && <span className="size-2 shrink-0 rounded-full bg-brand" aria-label="Unread" />}
                      <span className="font-semibold">{n.title}</span>
                    </span>
                    <span className="mt-0.5 block text-sm text-muted-foreground">{n.body}</span>
                    <span className="mt-1 block text-xs text-muted-foreground" title={formatDateTime(n.at)}>
                      {timeAgo(n.at)}
                    </span>
                  </button>
                  <button type="button" onClick={() => void seller.deleteNotification(n.id).catch(toastError)} className={cn(btn.icon, "opacity-60 group-hover:opacity-100")} aria-label="Delete notification">
                    <TbTrash />
                  </button>
                </li>
              )
            })}
          </ul>
          <LoadMore list={notifications} className="border-t" />
        </Card>
      )}
    </>
  )
}
