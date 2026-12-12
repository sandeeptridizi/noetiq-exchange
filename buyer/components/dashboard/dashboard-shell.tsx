"use client"

import { useEffect, useRef } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  TbBell,
  TbBookmark,
  TbCalendarCheck,
  TbGitCompare,
  TbHeart,
  TbLayoutDashboard,
  TbLock,
  TbMessageDots,
  TbUser,
} from "react-icons/tb"
import type { IconType } from "react-icons"

import { initials } from "@/lib/format"
import { buyer, useBuyer, useHydrated } from "@/lib/store"
import { cn } from "@/lib/utils"

type NavItem = { href: string; label: string; icon: IconType; count?: number }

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
  const badges = [s.shortlist, s.compare, s.savedSearches, s.enquiries, s.visits, s.notifications]
    .map((list) => list.length)
    .join()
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

  const upcoming = s.visits.filter((v) => v.status === "Requested" || v.status === "Confirmed").length
  const unread = s.notifications.filter((n) => !n.read).length
  const nav: NavItem[] = [
    { href: "/dashboard", label: "Overview", icon: TbLayoutDashboard },
    { href: "/dashboard/shortlist", label: "Shortlisted", icon: TbHeart, count: s.shortlist.length },
    { href: "/compare", label: "Compare", icon: TbGitCompare, count: s.compare.length },
    { href: "/dashboard/saved-searches", label: "Saved searches", icon: TbBookmark, count: s.savedSearches.length },
    { href: "/dashboard/enquiries", label: "My enquiries", icon: TbMessageDots, count: s.enquiries.length },
    { href: "/dashboard/site-visits", label: "Site visits", icon: TbCalendarCheck, count: upcoming },
    { href: "/dashboard/notifications", label: "Notifications", icon: TbBell, count: unread },
    { href: "/dashboard/profile", label: "Profile & settings", icon: TbUser },
  ]
  const isActive = (href: string) => (href === "/dashboard" ? pathname === href : pathname.startsWith(href))

  return (
    <div className="container-page grid grid-cols-1 gap-8 py-8 lg:grid-cols-[16rem_minmax(0,1fr)]">
      {/* min-w-0 lets the tab strip scroll inside the page instead of widening it. */}
      <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
        <div className="hidden items-center gap-3 rounded-2xl border bg-card p-4 lg:flex">
          <span className="flex size-11 items-center justify-center rounded-full bg-brand font-bold text-white">
            {initials(s.user.name)}
          </span>
          <div className="min-w-0">
            <p className="truncate font-semibold">{s.user.name}</p>
            <p className="text-xs text-muted-foreground">{s.user.buyerType} · {s.user.city}</p>
          </div>
        </div>
        <nav
          ref={navRef}
          aria-label="Dashboard"
          className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 lg:mx-0 lg:mt-3 lg:flex-col lg:px-0"
        >
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? "page" : undefined}
              className={cn(
                "flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors",
                isActive(item.href)
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <item.icon className="size-4.5" />
              <span className="flex-1">{item.label}</span>
              {!!item.count && (
                <span
                  className={cn(
                    "rounded-full px-1.5 text-xs font-semibold",
                    isActive(item.href) ? "bg-white/20" : item.href.endsWith("notifications") ? "bg-brand text-white" : "bg-muted"
                  )}
                >
                  {item.count}
                </span>
              )}
            </Link>
          ))}
        </nav>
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
        <h1 className="text-2xl font-bold">{title}</h1>
        {description && <p className="mt-1 text-muted-foreground">{description}</p>}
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
