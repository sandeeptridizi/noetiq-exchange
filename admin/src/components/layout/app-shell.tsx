import { useEffect, useState, type ReactNode } from "react"
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from "react-router"
import {
  TbRosetteDiscountCheck,
  TbChartBar,
  TbBell,
  TbBellRinging,
  TbBuildings,
  TbCreditCard,
  TbExternalLink,
  TbFileCertificate,
  TbFileText,
  TbLayoutDashboard,
  TbLock,
  TbLogout,
  TbMapPin,
  TbSpeakerphone,
  TbMenu2,
  TbMoon,
  TbReceipt,
  TbRotate,
  TbSearch,
  TbSettings,
  TbCategory,
  TbShieldCheck,
  TbBuildingStore,
  TbSun,
  TbUserCircle,
  TbUsers,
  TbX,
} from "react-icons/tb"
import type { IconType } from "react-icons"

import { useDismiss } from "@/components/action-menu"
import { Logo } from "@/components/brand/logo"
import { Avatar, btn, EmptyState } from "@/components/shared"
import { useTheme } from "@/components/theme-provider"
import { toast } from "@/components/ui/toast"
import { timeAgo, refOf } from "@/lib/format"
import { SITE_URL } from "@/lib/http"
import { admin, currentAdmin, permissionsOf, useAdmin, type AdminState } from "@/lib/store"
import type { Permission } from "@/lib/types"
import { cn } from "@/lib/utils"

type NavItem = { to: string; label: string; icon: IconType; perm: Permission; count?: number; end?: boolean }

function useNav(s: AdminState): { heading: string; items: NavItem[] }[] {
  const pendingListings = s.listings.filter((l) => l.status === "pending_approval").length
  const pendingKyc = s.sellers.filter((x) => x.verification === "pending").length
  const newLeads = s.leads.filter((l) => l.status === "new").length
  const newMessages = s.messages.filter((m) => m.status === "new").length
  const n = (v: number) => v || undefined
  return [
    {
      heading: "",
      items: [
        { to: "/", label: "Dashboard", icon: TbLayoutDashboard, perm: "dashboard", end: true },
        { to: "/reports", label: "Reports & analytics", icon: TbChartBar, perm: "reports" },
      ],
    },
    {
      heading: "Users",
      items: [
        { to: "/sellers", label: "Sellers", icon: TbBuildingStore, perm: "users" },
        { to: "/verifications", label: "Developer & broker KYC", icon: TbRosetteDiscountCheck, perm: "users", count: n(pendingKyc) },
        { to: "/buyers", label: "Buyers", icon: TbUsers, perm: "users" },
        { to: "/staff", label: "Staff & roles", icon: TbShieldCheck, perm: "settings" },
      ],
    },
    {
      heading: "Properties",
      items: [
        { to: "/listings", label: "Listings & approvals", icon: TbBuildings, perm: "listings", count: n(pendingListings) },
        { to: "/categories", label: "Categories & amenities", icon: TbCategory, perm: "catalog" },
        { to: "/locations", label: "Cities & localities", icon: TbMapPin, perm: "catalog" },
      ],
    },
    {
      heading: "CRM",
      items: [{ to: "/leads", label: "Leads & enquiries", icon: TbUserCircle, perm: "leads", count: n(newLeads) }],
    },
    {
      heading: "Revenue",
      items: [
        { to: "/subscriptions", label: "Plans & subscriptions", icon: TbCreditCard, perm: "billing" },
        { to: "/payments", label: "Payments & invoices", icon: TbReceipt, perm: "billing" },
        { to: "/ads", label: "Advertisements", icon: TbSpeakerphone, perm: "ads" },
      ],
    },
    {
      heading: "Website",
      items: [
        { to: "/content", label: "Content & blog", icon: TbFileText, perm: "content", count: n(newMessages) },
        { to: "/pages", label: "Policy & legal pages", icon: TbFileCertificate, perm: "content" },
        { to: "/notifications", label: "Notifications", icon: TbBellRinging, perm: "notifications" },
      ],
    },
    { heading: "System", items: [{ to: "/settings", label: "Settings & audit", icon: TbSettings, perm: "settings" }] },
  ]
}

function Sidebar({ s, onNavigate }: { s: AdminState; onNavigate?: () => void }) {
  const perms = permissionsOf(s)
  const nav = useNav(s)
    .map((g) => ({ ...g, items: g.items.filter((i) => perms.includes(i.perm)) }))
    .filter((g) => g.items.length)

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 items-center border-b px-5">
        <Logo to="/" tag="Admin" />
      </div>
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Admin panel">
        {nav.map((group) => (
          <div key={group.heading || "main"}>
            {group.heading && <p className="mb-1.5 px-3 text-[0.68rem] font-bold tracking-wider text-muted-foreground/80 uppercase">{group.heading}</p>}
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
                        isActive ? "bg-primary text-primary-foreground shadow-sm" : "text-foreground/75 hover:bg-muted hover:text-foreground"
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <item.icon className="size-4.5 shrink-0" />
                        <span className="flex-1 truncate">{item.label}</span>
                        {item.count !== undefined && (
                          <span className={cn("min-w-5 rounded-full px-1.5 text-center text-xs font-bold tabular-nums", isActive ? "bg-white/20" : "bg-brand text-white")}>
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
      <div className="border-t p-3">
        <div className="rounded-xl bg-gradient-to-br from-primary to-navy p-4 text-white">
          <p className="text-xs font-medium text-white/70">Platform status</p>
          <p className="mt-1 flex items-center gap-2 text-sm font-semibold">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-70" />
              <span className="relative inline-flex size-2 rounded-full bg-success" />
            </span>
            All systems operational
          </p>
          <p className="mt-2 text-xs text-white/70">
            Razorpay · {s.settings.integrations.razorpayMode === "live" ? "Live" : "Test"} mode
          </p>
        </div>
      </div>
    </div>
  )
}

function NotificationsMenu({ s }: { s: AdminState }) {
  const [open, setOpen] = useState(false)
  const ref = useDismiss<HTMLDivElement>(open, () => setOpen(false))
  const navigate = useNavigate()
  const unread = s.notifications.filter((n) => !n.read).length
  return (
    <div className="relative" ref={ref}>
      <button type="button" className={cn(btn.icon, "relative")} aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <TbBell className="size-5!" />
        {unread > 0 && (
          <span className="absolute top-1 right-1 flex size-4 items-center justify-center rounded-full bg-brand text-[0.6rem] font-bold text-white ring-2 ring-card">{unread}</span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-[22rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border bg-popover shadow-xl">
          <div className="flex items-center justify-between border-b px-4 py-3">
            <p className="font-semibold">Alerts</p>
            {unread > 0 && (
              <button type="button" className="text-xs font-semibold text-primary hover:underline dark:text-foreground" onClick={() => admin.markNotificationsRead()}>
                Mark all read
              </button>
            )}
          </div>
          <ul className="max-h-96 divide-y overflow-y-auto">
            {s.notifications.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => {
                    admin.markNotificationsRead([n.id])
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
            {s.notifications.length === 0 && <li className="px-4 py-8 text-center text-sm text-muted-foreground">You're all caught up.</li>}
          </ul>
        </div>
      )}
    </div>
  )
}

function AccountMenu({ s }: { s: AdminState }) {
  const [open, setOpen] = useState(false)
  const ref = useDismiss<HTMLDivElement>(open, () => setOpen(false))
  const navigate = useNavigate()
  const { theme, setTheme } = useTheme()
  const me = currentAdmin(s)!
  const role = s.roles.find((r) => r.id === me.roleId)
  const dark = theme === "dark"
  const item = "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm hover:bg-muted [&_svg]:size-4 [&_svg]:text-muted-foreground"

  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex items-center gap-2.5 rounded-full py-1 pr-1 pl-1 hover:bg-muted sm:pr-3">
        <Avatar name={me.name} className="size-8" />
        <span className="hidden text-left leading-tight sm:block">
          <span className="block max-w-36 truncate text-sm font-semibold">{me.name}</span>
          <span className="block text-[0.7rem] text-muted-foreground">{role?.name}</span>
        </span>
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-xl border bg-popover p-1.5 shadow-xl">
          <div className="px-3 py-2.5">
            <p className="truncate font-semibold">{me.name}</p>
            <p className="truncate text-xs text-muted-foreground">{me.email}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {me.designation}
            </p>
          </div>
          <div className="my-1 h-px bg-border" />
          <a href={SITE_URL} target="_blank" rel="noreferrer" className={item}>
            <TbExternalLink />
            View public website
          </a>
          <button type="button" onClick={() => setTheme(dark ? "light" : "dark")} className={item}>
            {dark ? <TbSun /> : <TbMoon />}
            {dark ? "Light mode" : "Dark mode"}
          </button>
          <button
            type="button"
            className={item}
            onClick={() => {
              setOpen(false)
              void admin.reload().then(() => toast.add({ title: "Data refreshed", type: "info", timeout: 2000 }))
            }}
          >
            <TbRotate />
            Refresh data
          </button>
          <div className="my-1 h-px bg-border" />
          <button
            type="button"
            onClick={() => {
              void admin.logout().then(() => navigate("/login"))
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

function GlobalSearch({ s }: { s: AdminState }) {
  const [q, setQ] = useState("")
  const [open, setOpen] = useState(false)
  const ref = useDismiss<HTMLDivElement>(open, () => setOpen(false))
  const navigate = useNavigate()
  const perms = permissionsOf(s)
  const term = q.trim().toLowerCase()
  const has = (...v: (string | undefined)[]) => v.some((x) => x?.toLowerCase().includes(term))

  const results = term
    ? [
        ...(perms.includes("listings")
          ? s.listings.filter((l) => has(l.title, l.code, l.locality)).slice(0, 4).map((l) => ({ key: l.id, label: l.title, meta: `Listing · ${refOf(l)}`, to: `/listings?id=${l.id}` }))
          : []),
        ...(perms.includes("users")
          ? [
              ...s.sellers.filter((x) => has(x.name, x.company, x.email, x.phone)).slice(0, 3).map((x) => ({ key: x.id, label: x.company || x.name, meta: `Seller · ${x.city}`, to: `/sellers?id=${x.id}` })),
              ...s.buyers.filter((x) => has(x.name, x.email, x.phone)).slice(0, 3).map((x) => ({ key: x.id, label: x.name, meta: `Buyer · ${x.phone}`, to: `/buyers?id=${x.id}` })),
            ]
          : []),
        ...(perms.includes("leads")
          ? s.leads.filter((l) => has(l.name, l.code, l.phone)).slice(0, 3).map((l) => ({ key: l.id, label: l.name, meta: `Lead · ${refOf(l)}`, to: `/leads?id=${l.id}` }))
          : []),
        ...(perms.includes("billing")
          ? s.payments.filter((p) => has(p.razorpayPaymentId, p.orderId, p.description)).slice(0, 3).map((p) => ({ key: p.id, label: p.description, meta: `Payment · ${p.orderId}`, to: `/payments?id=${p.id}` }))
          : []),
      ]
    : []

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
        placeholder="Search users, listings, leads, payment IDs…"
        className="field h-10 rounded-full bg-muted/60 pl-9"
        aria-label="Search"
      />
      {open && term && (
        <div className="absolute inset-x-0 z-50 mt-2 overflow-hidden rounded-xl border bg-popover shadow-xl">
          {results.length ? (
            <ul className="max-h-96 overflow-y-auto py-1">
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
            <p className="px-4 py-6 text-center text-sm text-muted-foreground">Nothing matches “{q}”.</p>
          )}
        </div>
      )}
    </div>
  )
}

export function FullPageSpinner({ inline }: { inline?: boolean }) {
  return (
    <div className={cn("flex items-center justify-center", inline ? "py-32" : "min-h-svh")} role="status" aria-label="Loading">
      <span className="size-8 animate-spin rounded-full border-3 border-primary/20 border-t-primary" />
    </div>
  )
}

/** Hides a module from staff whose role doesn't grant it. */
export function RequirePermission({ perm, children }: { perm: Permission; children: ReactNode }) {
  const s = useAdmin()
  if (permissionsOf(s).includes(perm)) return <>{children}</>
  return (
    <EmptyState
      icon={TbLock}
      title="You don't have access to this module"
      body="Your role doesn't include this section. Ask a Super Admin to update your permissions in Staff & roles."
      action={
        <Link to="/" className={btn.primary}>
          Back to dashboard
        </Link>
      }
    />
  )
}

export function AppShell() {
  const s = useAdmin()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [location.pathname])

  if (s.status === "booting") return <FullPageSpinner />
  if (!currentAdmin(s)) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />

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
          <GlobalSearch s={s} />
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            <NotificationsMenu s={s} />
            <AccountMenu s={s} />
          </div>
        </header>
        <main className="mx-auto w-full max-w-[90rem] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {s.loading ? <FullPageSpinner inline /> : <Outlet />}
        </main>
      </div>
    </div>
  )
}
