"use client"

import { useEffect, useRef } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  TbBookmark,
  TbBriefcase,
  TbCalendarCheck,
  TbGitCompare,
  TbHeart,
  TbLayoutDashboard,
  TbLock,
  TbMapPin,
  TbMessageDots,
  TbSearch,
  TbUser,
} from "react-icons/tb"
import type { IconType } from "react-icons"

import { BUYER_TYPE_LABELS, initials } from "@/lib/format"
import { buyer, useBuyer, useHydrated } from "@/lib/store"
import { cn } from "@/lib/utils"

type NavItem = { href: string; label: string; icon: IconType; count?: number; alert?: boolean }

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const s = useBuyer()
  const hydrated = useHydrated()

  // Opening the dashboard re-reads the account, so seller replies and visit
  // confirmations show without a page reload. (A no-op while still signing in.)
  useEffect(() => {
    buyer.refresh().catch(() => {})
  }, [])

  // On phones the nav is a strip that scrolls sideways: keep the current page's
  // tab in view. (A no-op on desktop, where it is a column.) The count badges
  // arrive after the account loads and push tabs along, hence `badges`.
  const navRef = useRef<HTMLElement>(null)
  const ready = hydrated && s.status === "ready" && !!s.user
  const counts = s.summary
  const badges = [
    s.shortlist.length,
    s.compare.length,
    s.savedSearches.length,
    counts?.enquiries.total,
    counts?.visits.upcoming,
    // counts?.notifications.unread, // Notifications tab hidden
  ].join()
  useEffect(() => {
    const nav = navRef.current
    const active = nav?.querySelector<HTMLElement>('[aria-current="page"]')
    if (!nav || !active) return
    const strip = nav.getBoundingClientRect()
    const tab = active.getBoundingClientRect()
    if (tab.left >= strip.left + 8 && tab.right <= strip.right - 8) return // already in view
    nav.scrollLeft += tab.left - strip.left - (nav.clientWidth - tab.width) / 2
  }, [pathname, ready, badges])

  if (!hydrated || s.status === "loading") {
    return (
      <div className="container-page grid grid-cols-1 gap-8 py-8 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <div className="hidden h-96 animate-pulse rounded-2xl bg-muted lg:block" />
        <div className="space-y-4">
          <div className="h-8 w-64 animate-pulse rounded-lg bg-muted" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="h-28 animate-pulse rounded-2xl bg-muted" />
            ))}
          </div>
          <div className="h-64 animate-pulse rounded-2xl bg-muted" />
        </div>
      </div>
    )
  }

  if (!s.user) {
    return (
      <div className="container-page flex flex-col items-center py-24 text-center">
        <span className="flex size-16 items-center justify-center rounded-2xl bg-primary/8 text-primary dark:text-foreground">
          <TbLock className="size-7" />
        </span>
        <h1 className="mt-5 text-2xl font-bold">Log in to see your dashboard</h1>
        <p className="mt-2 max-w-md text-muted-foreground">
          Your shortlist, saved searches, enquiries and site visits live here. Log in with your
          mobile number. It takes a few seconds.
        </p>
        <div className="mt-6 flex gap-3">
          <Link href={`/login?next=${encodeURIComponent(pathname)}`} className="inline-flex h-11 items-center rounded-full bg-primary px-6 font-semibold text-primary-foreground hover:bg-primary/90">
            Log in
          </Link>
          <Link href={`/register?next=${encodeURIComponent(pathname)}`} className="inline-flex h-11 items-center rounded-full border px-6 font-semibold hover:bg-muted">
            Create account
          </Link>
        </div>
      </div>
    )
  }

  // Counted on the server, so they cover every record, not just a loaded page.
  const upcoming = counts?.visits.upcoming
  // const unread = counts?.notifications.unread // for the hidden Notifications tab
  const groups: { title?: string; items: NavItem[] }[] = [
    { items: [{ href: "/dashboard", label: "Overview", icon: TbLayoutDashboard }] },
    {
      title: "My search",
      items: [
        { href: "/dashboard/shortlist", label: "Shortlisted", icon: TbHeart, count: s.shortlist.length },
        { href: "/compare", label: "Compare", icon: TbGitCompare, count: s.compare.length },
        { href: "/dashboard/saved-searches", label: "Saved searches", icon: TbBookmark, count: s.savedSearches.length },
      ],
    },
    {
      title: "Activity",
      items: [
        { href: "/dashboard/enquiries", label: "My enquiries", icon: TbMessageDots, count: counts?.enquiries.total },
        { href: "/dashboard/site-visits", label: "Site visits", icon: TbCalendarCheck, count: upcoming },
        // Hidden for now; the page lives in dashboard/_notifications, which Next doesn't route.
        // { href: "/dashboard/notifications", label: "Notifications", icon: TbBell, count: unread, alert: true },
      ],
    },
    { title: "Account", items: [{ href: "/dashboard/profile", label: "Profile & settings", icon: TbUser }] },
  ]
  const isActive = (href: string) => (href === "/dashboard" ? pathname === href : pathname.startsWith(href))

  return (
    <div className="container-page grid grid-cols-1 gap-6 py-6 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8 lg:py-8">
      {/* min-w-0 lets the tab strip scroll inside the page instead of widening it. */}
      <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
        <div className="lg:overflow-hidden lg:rounded-2xl lg:border lg:bg-card lg:shadow-sm">
          {/* Profile header (desktop) */}
          <div className="relative hidden border-b p-4 lg:block">
            <div className="flex items-center gap-3">
              <span className="relative flex size-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand to-brand/80 text-sm font-bold text-brand-foreground shadow-sm ring-4 ring-brand-soft">
                {initials(s.user.name)}
              </span>
              <div className="min-w-0">
                <p className="truncate font-semibold leading-tight">{s.user.name}</p>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">{s.user.email}</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/8 px-2 py-0.5 text-[11px] font-semibold text-primary dark:bg-white/10 dark:text-foreground">
                <TbBriefcase className="size-3" />
                {BUYER_TYPE_LABELS[s.user.buyerType]}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                <TbMapPin className="size-3" />
                {s.user.city}
              </span>
            </div>
          </div>

          <nav
            ref={navRef}
            aria-label="Dashboard"
            className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 lg:mx-0 lg:flex-col lg:gap-0 lg:p-2"
          >
            {groups.map((group, gi) => (
              <div key={gi} className="contents lg:block lg:py-1">
                {group.title && (
                  <p className="hidden px-3 pt-3 pb-1.5 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase lg:block">
                    {group.title}
                  </p>
                )}
                {group.items.map((item) => {
                  const active = isActive(item.href)
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "group relative flex shrink-0 items-center gap-3 rounded-xl px-3 py-2 text-sm whitespace-nowrap transition-colors lg:my-0.5",
                        active
                          ? "bg-primary font-semibold text-primary-foreground shadow-sm lg:bg-primary/8 lg:text-primary lg:shadow-none dark:lg:bg-white/10 dark:lg:text-foreground"
                          : "border bg-card font-medium text-muted-foreground hover:bg-muted hover:text-foreground lg:border-transparent lg:bg-transparent"
                      )}
                    >
                      {active && <span aria-hidden className="absolute top-1/2 -left-2 hidden h-5 w-1 -translate-y-1/2 rounded-r-full bg-primary lg:block dark:bg-foreground" />}
                      <item.icon className={cn("size-4.5 shrink-0", !active && "text-muted-foreground/80 group-hover:text-foreground")} />
                      <span className="flex-1">{item.label}</span>
                      {!!item.count && (
                        <span
                          className={cn(
                            "min-w-5 rounded-full px-1.5 py-px text-center text-[11px] font-semibold tabular-nums",
                            item.alert
                              ? "bg-brand text-brand-foreground"
                              : active
                                ? "bg-white/20 lg:bg-primary/10"
                                : "bg-muted text-muted-foreground"
                          )}
                        >
                          {item.count}
                        </span>
                      )}
                    </Link>
                  )
                })}
              </div>
            ))}
          </nav>

          {/* Quick action (desktop) */}
          <div className="hidden border-t p-3 lg:block">
            <Link
              href="/search"
              className="flex items-center justify-center gap-2 rounded-xl bg-primary px-3 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <TbSearch className="size-4" /> Find properties
            </Link>
          </div>
        </div>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  )
}

export function PageTitle({
  title,
  description,
  action,
}: {
  title: string
  description?: string
  action?: React.ReactNode
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  )
}

export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
}: {
  icon: IconType
  title: string
  body: string
  action?: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed bg-card px-6 py-14 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
        <Icon className="size-7" />
      </span>
      <h2 className="mt-4 text-lg font-bold">{title}</h2>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export const ctaClass =
  "inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
