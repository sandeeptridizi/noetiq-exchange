import { useEffect, useState } from "react"
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from "react-router"
import {
  TbChartBar,
  TbBell,
  TbBuildings,
  TbCalendarCheck,
  TbCreditCard,
  TbExternalLink,
  TbHeadset,
  TbLayoutDashboard,
  TbStack2,
  TbLogout,
  TbMenu2,
  TbMoon,
  TbPlus,
  TbSearch,
  TbSun,
  TbUserCog,
  TbUsers,
  TbX,
} from "react-icons/tb"
import type { IconType } from "react-icons"

import { useDismiss } from "@/components/action-menu"
import { Logo } from "@/components/brand/logo"
import { SessionGate } from "@/components/session-gate"
import { btn, Progress } from "@/components/shared"
import { useTheme } from "@/components/theme-provider"
import { api, SITE_URL } from "@/lib/api"
import { daysUntil, initials, SELLER_TYPE_LABELS, timeAgo } from "@/lib/format"
import { activeListingCount, currentPlan, seller, useSeller, type SellerState } from "@/lib/store"
import type { Lead, Listing } from "@/lib/types"
import { toQuery, useDebounced, type Page } from "@/lib/use-cursor-list"
import { cn } from "@/lib/utils"

type NavItem = { to: string; label: string; icon: IconType; count?: number; alert?: boolean; end?: boolean }

function useNav(s: SellerState): { heading: string; items: NavItem[] }[] {
  const newLeads = s.overview.leads.byStatus.new
  const upcoming = s.overview.visits.upcoming
  const needsAction = s.overview.listings.needsAction
  return [
    { heading: "", items: [{ to: "/", label: "Dashboard", icon: TbLayoutDashboard, end: true }] },
    {
      heading: "Properties",
      items: [
        { to: "/listings", label: "My listings", icon: TbBuildings, count: needsAction || undefined, alert: needsAction > 0 },
        ...(s.user?.sellerType !== "owner" ? [{ to: "/projects", label: "Projects & inventory", icon: TbStack2 }] : []),
      ],
    },
    {
      heading: "Leads",
      items: [
        { to: "/leads", label: "Leads & enquiries", icon: TbUsers, count: newLeads || undefined, alert: newLeads > 0 },
        { to: "/site-visits", label: "Site visits", icon: TbCalendarCheck, count: upcoming || undefined },
      ],
    },
    { heading: "Insights", items: [{ to: "/analytics", label: "Performance", icon: TbChartBar }] },
    {
      heading: "Account",
      items: [
        { to: "/subscription", label: "Plans & billing", icon: TbCreditCard },
        { to: "/profile", label: "Profile & company", icon: TbUserCog },
      ],
    },
  ]
}

function Sidebar({ s, onNavigate }: { s: SellerState; onNavigate?: () => void }) {
  const nav = useNav(s)
  const plan = currentPlan(s)
  const used = activeListingCount(s)
  const { expiresAt } = s.subscription
  const days = expiresAt ? daysUntil(expiresAt) : null

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 items-center border-b px-5">
        <Logo to="/" tag="Seller" />
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Seller panel">
        {nav.map((group) => (
          <div key={group.heading || "main"}>
            {group.heading && (
              <p className="mb-1.5 px-3 text-[0.68rem] font-bold tracking-wider text-muted-foreground/80 uppercase">
                {group.heading}
              </p>
            )}
            <ul className="space-y-0.5">
              {group.items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        "group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                        isActive
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "text-foreground/75 hover:bg-muted hover:text-foreground"
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <item.icon className="size-4.5 shrink-0" />
                        <span className="flex-1">{item.label}</span>
                        {item.count !== undefined && (
                          <span
                            className={cn(
                              "min-w-5 rounded-full px-1.5 text-center text-xs font-bold tabular-nums",
                              isActive ? "bg-white/20" : item.alert ? "bg-brand text-white" : "bg-muted"
                            )}
                          >
                            {item.count}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="space-y-3 border-t p-3">
        <div className="rounded-xl bg-gradient-to-br from-primary to-navy p-4 text-white">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-white/70">Current plan</p>
            {days !== null && (
              <span className={cn("rounded-full px-2 py-0.5 text-[0.65rem] font-bold", days <= 7 ? "bg-brand" : "bg-white/15")}>
                {days > 0 ? `${days} days left` : "Expired"}
              </span>
            )}
          </div>
          <p className="mt-0.5 font-heading text-lg font-bold">{plan.name}</p>
          <div className="mt-3 flex justify-between text-xs text-white/80">
            <span>Active listings</span>
            <span className="font-semibold text-white tabular-nums">
              {used}/{plan.listings}
            </span>
          </div>
          <Progress value={(used / plan.listings) * 100} tone="brand" className="mt-1.5 h-1.5 bg-white/15" />
          <Link
            to="/subscription"
            onClick={onNavigate}
            className="mt-3 flex h-8 items-center justify-center rounded-lg bg-white text-xs font-bold text-primary hover:bg-white/90"
          >
            {plan.id === "enterprise" ? "Manage plan" : "Upgrade plan"}
          </Link>
        </div>
        <a
          href="mailto:support@noetiq.exchange"
          className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <TbHeadset className="size-4" />
          Seller support · Mon–Sat
        </a>
      </div>
    </div>
  )
}

function NotificationsMenu({ s }: { s: SellerState }) {
  const [open, setOpen] = useState(false)
  const ref = useDismiss<HTMLDivElement>(open, () => setOpen(false))
  const navigate = useNavigate()
  const unread = s.overview.notifications.unread

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        className={cn(btn.icon, "relative")}
        aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <TbBell className="size-5!" />
        {unread > 0 && (
          <span className="absolute top-1 right-1 flex size-4 items-center justify-center rounded-full bg-brand text-[0.6rem] font-bold text-white ring-2 ring-card">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-[22rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border bg-popover shadow-xl">
          <div className="flex items-center justify-between border-b px-4 py-3">
            <p className="font-semibold">Notifications</p>
            {unread > 0 && (
              <button type="button" className="text-xs font-semibold text-primary hover:underline dark:text-foreground" onClick={() => seller.markNotificationsRead()}>
                Mark all read
              </button>
            )}
          </div>
          <ul className="max-h-96 divide-y overflow-y-auto">
            {s.recentNotifications.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => {
                    seller.markNotificationsRead([n.id])
                    setOpen(false)
                    if (n.href) navigate(n.href)
                  }}
                  className={cn("flex w-full gap-3 px-4 py-3 text-left hover:bg-muted", !n.read && "bg-brand-soft/40")}
                >
                  <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-brand")} />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{n.title}</span>
                    <span className="line-clamp-2 block text-xs text-muted-foreground">{n.body}</span>
                    <span className="mt-1 block text-[0.7rem] text-muted-foreground">{timeAgo(n.at)}</span>
                  </span>
                </button>
              </li>
            ))}
            {s.recentNotifications.length === 0 && <li className="px-4 py-8 text-center text-sm text-muted-foreground">You're all caught up.</li>}
          </ul>
          <Link to="/notifications" onClick={() => setOpen(false)} className="block border-t py-2.5 text-center text-sm font-semibold text-primary hover:bg-muted dark:text-foreground">
            View all notifications
          </Link>
        </div>
      )}
    </div>
  )
}

function AccountMenu({ s }: { s: SellerState }) {
  const [open, setOpen] = useState(false)
  const ref = useDismiss<HTMLDivElement>(open, () => setOpen(false))
  const navigate = useNavigate()
  const { theme, setTheme } = useTheme()
  const user = s.user!
  const dark = theme === "dark"

  const items = [
    { to: "/profile", label: "Profile & company", icon: TbUserCog },
    { to: "/subscription", label: "Plans & billing", icon: TbCreditCard },
    { to: "/notifications", label: "Notifications", icon: TbBell },
  ]

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex items-center gap-2.5 rounded-full py-1 pr-1 pl-1 hover:bg-muted sm:pr-3"
      >
        <span className="flex size-8 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">
          {initials(user.name)}
        </span>
        <span className="hidden text-left leading-tight sm:block">
          <span className="block max-w-36 truncate text-sm font-semibold">{user.name}</span>
          <span className="block text-[0.7rem] text-muted-foreground">{SELLER_TYPE_LABELS[user.sellerType]}</span>
        </span>
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-xl border bg-popover p-1.5 shadow-xl">
          <div className="px-3 py-2.5">
            <p className="truncate font-semibold">{user.company || user.name}</p>
            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
            <p className="mt-1 truncate text-xs text-muted-foreground">Seller ID · {user.id.slice(0, 8).toUpperCase()}</p>
          </div>
          <div className="my-1 h-px bg-border" />
          {items.map((it) => (
            <button
              key={it.to}
              type="button"
              onClick={() => {
                setOpen(false)
                navigate(it.to)
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm hover:bg-muted"
            >
              <it.icon className="size-4 text-muted-foreground" />
              {it.label}
            </button>
          ))}
          <a
            href={SITE_URL}
            target="_blank"
            rel="noreferrer"
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm hover:bg-muted"
          >
            <TbExternalLink className="size-4 text-muted-foreground" />
            View public website
          </a>
          <button
            type="button"
            onClick={() => setTheme(dark ? "light" : "dark")}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm hover:bg-muted"
          >
            {dark ? <TbSun className="size-4 text-muted-foreground" /> : <TbMoon className="size-4 text-muted-foreground" />}
            {dark ? "Light mode" : "Dark mode"}
          </button>
          <div className="my-1 h-px bg-border" />
          <button
            type="button"
            onClick={async () => {
              await seller.logout()
              navigate("/login")
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-destructive hover:bg-destructive/8"
          >
            <TbLogout className="size-4" />
            Log out
          </button>
        </div>
      )}
    </div>
  )
}

type SearchResult = { key: string; label: string; meta: string; to: string }

/** Listings and leads matching the box, searched on the server. */
function GlobalSearch() {
  const [q, setQ] = useState("")
  const [open, setOpen] = useState(false)
  const ref = useDismiss<HTMLDivElement>(open, () => setOpen(false))
  const navigate = useNavigate()
  const term = useDebounced(q.trim(), 250)
  const [found, setFound] = useState<{ term: string; results: SearchResult[] }>({ term: "", results: [] })

  useEffect(() => {
    if (!term) return
    let live = true
    const query = toQuery({ q: term, limit: 4 })
    Promise.all([api<Page<Listing>>("GET", `/seller/listings?${query}`), api<Page<Lead>>("GET", `/seller/leads?${query}`)]).then(
      ([listings, leads]) => {
        if (!live) return
        setFound({
          term,
          results: [
            ...listings.items.map((l) => ({ key: l.id, label: l.title || "Untitled listing", meta: `Listing · ${l.code}`, to: `/listings/${l.id}/edit` })),
            ...leads.items.map((l) => ({ key: l.id, label: l.name, meta: `Lead · ${l.code}`, to: `/leads?lead=${l.id}` })),
          ],
        })
      },
      () => {
        if (live) setFound({ term, results: [] })
      }
    )
    return () => {
      live = false
    }
  }, [term])

  const searching = q.trim() !== found.term
  const results = found.term && found.term === term ? found.results : []

  return (
    <div ref={ref} className="relative hidden w-full max-w-md md:block">
      <TbSearch className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <input
        value={q}
        onChange={(e) => {
          setQ(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        placeholder="Search listings, leads, IDs or phone numbers"
        className="field h-10 rounded-full bg-muted/60 pl-9"
        aria-label="Search"
      />
      {open && q.trim() && (
        <div className="absolute inset-x-0 z-50 mt-2 overflow-hidden rounded-xl border bg-popover shadow-xl">
          {searching ? (
            <p className="px-4 py-6 text-center text-sm text-muted-foreground">Searching…</p>
          ) : results.length ? (
            <ul className="py-1">
              {results.map((r) => (
                <li key={r.key}>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false)
                      setQ("")
                      navigate(r.to)
                    }}
                    className="flex w-full flex-col px-4 py-2 text-left hover:bg-muted"
                  >
                    <span className="truncate text-sm font-medium">{r.label}</span>
                    <span className="text-xs text-muted-foreground">{r.meta}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-4 py-6 text-center text-sm text-muted-foreground">No listings or leads match “{q}”.</p>
          )}
        </div>
      )}
    </div>
  )
}

export function AppShell() {
  const s = useSeller()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    window.scrollTo(0, 0)
    // Badges and plan usage follow the seller around the panel.
    if (seller.ready()) void seller.refreshOverview()
  }, [location.pathname])

  if (s.status !== "ready") return <SessionGate />

  if (!s.user) {
    return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />
  }

  return (
    <div className="min-h-svh lg:grid lg:grid-cols-[16.5rem_1fr]">
      <aside className="sticky top-0 hidden h-svh border-r bg-sidebar lg:block">
        <Sidebar s={s} />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-sidebar shadow-2xl animate-in slide-in-from-left">
            <button type="button" className={cn(btn.icon, "absolute top-3.5 right-3")} onClick={() => setMobileOpen(false)} aria-label="Close menu">
              <TbX />
            </button>
            <Sidebar s={s} onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-40 flex h-16 items-center gap-3 border-b bg-card/90 px-4 backdrop-blur sm:px-6">
          <button type="button" className={cn(btn.icon, "lg:hidden")} onClick={() => setMobileOpen(true)} aria-label="Open menu">
            <TbMenu2 className="size-5!" />
          </button>
          <Logo to="/" className="lg:hidden [&_svg]:size-7 [&>span:nth-child(2)]:hidden sm:[&>span:nth-child(2)]:flex" />
          <GlobalSearch />
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            <Link to="/listings/new" className={cn(btn.brand, "h-9 rounded-full px-3 sm:px-4")}>
              <TbPlus />
              <span className="hidden sm:inline">Post property</span>
              <span className="hidden rounded bg-white/25 px-1 text-[0.6rem] font-bold tracking-wide uppercase md:inline">Free</span>
            </Link>
            <NotificationsMenu s={s} />
            <AccountMenu s={s} />
          </div>
        </header>

        <main className="mx-auto w-full max-w-[90rem] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
