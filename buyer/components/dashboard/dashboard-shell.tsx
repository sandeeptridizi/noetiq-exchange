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

import { GoldDivider, GoldTick, Medallion } from "@/components/site/gold"
import { PageHero } from "@/components/site/page-hero"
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
      <>
      <div className="h-44 bg-onyx" aria-hidden />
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
      </>
    )
  }

  if (!s.user) {
    return (
      <PageHero
        crumbs={[{ label: "Home", href: "/" }, { label: "Dashboard" }]}
        className="min-h-[calc(100svh-4.25rem)]"
        eyebrow="Buyer dashboard"
        title="Log in to see your"
        highlight="dashboard."
        description="Your shortlist, saved searches, enquiries and site visits live here. Log in with your mobile number. It takes a few seconds."
        aside={<Medallion icon={TbLock} size="lg" className="ring-gold/15" />}
      >
        <div className="flex flex-wrap gap-3">
          <Link href={`/login?next=${encodeURIComponent(pathname)}`} className="inline-flex h-12 items-center rounded-full bg-brand gilt px-7 font-semibold shadow-lg shadow-gold/25">
            Log in
          </Link>
          <Link href={`/register?next=${encodeURIComponent(pathname)}`} className="inline-flex h-12 items-center rounded-full border border-gold/35 px-7 font-semibold text-white transition-colors hover:border-gold hover:bg-gold/10 hover:text-gold">
            Create account
          </Link>
        </div>
      </PageHero>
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
  const current = groups.flatMap((g) => g.items).find((i) => isActive(i.href))
  const hour = new Date().getHours()
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"
  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })

  return (
    <>
    <PageHero
      crumbs={[
        { label: "Home", href: "/" },
        { label: "Dashboard", href: "/dashboard" },
        ...(current && current.href !== "/dashboard" ? [{ label: current.label }] : []),
      ]}
      eyebrow={today}
      title={`${greet},`}
      highlight={s.user.name.split(" ")[0]}
      description="Here's what's happening with your property search."
      aside={
        <div className="flex flex-wrap gap-2">
          <Link
            href="/dashboard/saved-searches"
            className="inline-flex h-11 items-center gap-2 rounded-full border border-gold/35 bg-white/5 px-5 text-sm font-semibold text-white backdrop-blur-md transition-colors hover:border-gold hover:text-gold"
          >
            <TbBookmark className="size-4 text-gold" /> Saved searches
          </Link>
          <Link
            href="/search"
            className="inline-flex h-11 items-center gap-2 rounded-full bg-brand gilt px-5 text-sm font-semibold shadow-lg shadow-gold/20"
          >
            <TbSearch className="size-4" /> Find properties
          </Link>
        </div>
      }
    />
    <div className="container-page grid grid-cols-1 gap-6 py-6 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8 lg:py-10">
      {/* min-w-0 lets the tab strip scroll inside the page instead of widening it. */}
      <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
        <div className="lg:overflow-hidden lg:rounded-3xl lg:border lg:bg-card lg:shadow-lg lg:shadow-black/5">
          {/* Profile header (desktop) */}
          <div className="relative isolate hidden overflow-hidden bg-onyx p-4 text-white lg:block">
            <div aria-hidden className="absolute inset-0 -z-10 gold-grid opacity-70" />
            <div aria-hidden className="absolute -top-12 -right-12 -z-10 size-36 rounded-full bg-gold/20 blur-3xl" />
            <div className="flex items-center gap-3">
              <span className="relative flex size-11 shrink-0 items-center justify-center rounded-full bg-brand gilt text-sm font-bold shadow-lg shadow-gold/20 ring-2 ring-gold/30 ring-offset-2 ring-offset-onyx">
                {initials(s.user.name)}
              </span>
              <div className="min-w-0">
                <p className="truncate leading-tight font-semibold">{s.user.name}</p>
                <p className="mt-0.5 truncate text-xs text-white/55">{s.user.email}</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-gold/15 px-2 py-0.5 text-[11px] font-semibold text-gold ring-1 ring-gold/30">
                <TbBriefcase className="size-3" />
                {BUYER_TYPE_LABELS[s.user.buyerType]}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-medium text-white/75">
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
                  <p className="hidden items-center gap-2 px-3 pt-3 pb-1.5 text-[11px] font-bold tracking-[0.16em] text-brand-ink uppercase lg:flex">
                    <span aria-hidden className="size-1 rotate-45 bg-brand" />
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
                          ? "bg-onyx font-semibold text-gold shadow-sm lg:bg-brand-soft lg:text-brand-ink lg:shadow-none"
                          : "border bg-card font-medium text-muted-foreground hover:bg-muted hover:text-foreground lg:border-transparent lg:bg-transparent"
                      )}
                    >
                      {active && <span aria-hidden className="absolute top-1/2 -left-2 hidden h-6 w-1 -translate-y-1/2 rounded-r-full bg-(image:--gilt) lg:block" />}
                      <item.icon className={cn("size-4.5 shrink-0", !active && "text-muted-foreground/80 group-hover:text-brand-ink")} />
                      <span className="flex-1">{item.label}</span>
                      {!!item.count && (
                        <span
                          className={cn(
                            "min-w-5 rounded-full px-1.5 py-px text-center text-[11px] font-semibold tabular-nums",
                            item.alert
                              ? "bg-brand text-brand-foreground"
                              : active
                                ? "bg-gold/20 lg:bg-brand lg:text-brand-foreground"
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
              className="flex items-center justify-center gap-2 rounded-xl bg-brand gilt px-3 py-2.5 text-sm font-semibold shadow-sm"
            >
              <TbSearch className="size-4" /> Find properties
            </Link>
          </div>
        </div>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
    </>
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
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b pb-5">
      <div>
        <h1 className="flex items-center gap-3 text-2xl font-bold tracking-tight">
          <GoldTick />
          {title}
        </h1>
        {description && <p className="mt-1 pl-9 text-sm text-muted-foreground">{description}</p>}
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
    <div className="relative isolate flex flex-col items-center overflow-hidden rounded-3xl border bg-card px-6 py-16 text-center">
      <div aria-hidden className="absolute -top-24 left-1/2 -z-10 h-48 w-[32rem] -translate-x-1/2 rounded-full bg-brand/15 blur-[80px]" />
      <Medallion icon={Icon} />
      <h2 className="mt-6 text-lg font-bold">{title}</h2>
      <GoldDivider className="mt-3" />
      <p className="mt-3 max-w-sm text-sm text-muted-foreground">{body}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}

export const ctaClass =
  "inline-flex h-10 items-center gap-1.5 rounded-full bg-brand gilt px-5 text-sm font-semibold shadow-md shadow-brand/20"
