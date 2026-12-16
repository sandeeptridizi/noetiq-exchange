"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  TbBell,
  TbCheck,
  TbChevronDown,
  TbGitCompare,
  TbHeart,
  TbLayoutDashboard,
  TbLogout,
  TbMapPin,
  TbMenu2,
  TbMessageDots,
  TbCalendarCheck,
  TbUser,
} from "react-icons/tb"

import { Logo } from "@/components/brand/logo"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import { useMeta } from "@/lib/meta"
import { initials } from "@/lib/format"
import { buyer, useBuyer } from "@/lib/store"
import { cn } from "@/lib/utils"

const SELLER_URL = process.env.NEXT_PUBLIC_SELLER_URL ?? "http://localhost:5173"

const NAV = [
  { label: "Buy", href: "/search?tx=buy" },
  { label: "Lease", href: "/search?tx=lease" },
  { label: "Rent", href: "/search?tx=rent" },
  { label: "Investments", href: "/search?preLeased=1" },
  { label: "Projects", href: "/#projects" },
]

export function SiteHeader() {
  const pathname = usePathname()
  const router = useRouter()
  const { user, city, shortlist, summary } = useBuyer()
  const { cities: CITIES } = useMeta()
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const overHero = pathname === "/" && !scrolled
  const unread = summary?.notifications.unread ?? 0

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  if (pathname.startsWith("/login") || pathname.startsWith("/register")) return null

  const iconBtn = cn(
    "relative inline-flex size-10 items-center justify-center rounded-full transition-colors",
    overHero ? "text-white hover:bg-white/10" : "text-foreground hover:bg-muted"
  )

  return (
    <header
      className={cn(
        "sticky top-0 z-40 transition-all duration-300 print:hidden",
        overHero
          ? "border-transparent bg-transparent"
          : "border-b bg-background/90 shadow-xs backdrop-blur-md",
        pathname === "/" && "-mb-[4.25rem]"
      )}
    >
      {/* Below 360px the row is tightened so the menu button keeps its full size. */}
      <div className="container-page flex h-[4.25rem] items-center gap-3 max-[359px]:gap-2">
        <button
          type="button"
          aria-label="Open menu"
          className={cn(iconBtn, "-ml-2 lg:hidden")}
          onClick={() => setMobileOpen(true)}
        >
          <TbMenu2 className="size-5" />
        </button>

        <Logo inverted={overHero} />

        <DropdownMenu>
          <DropdownMenuTrigger
            className={cn(
              "ml-2 hidden items-center gap-1 rounded-full px-3 py-1.5 text-sm font-semibold transition-colors md:inline-flex",
              overHero ? "text-white hover:bg-white/10" : "hover:bg-muted"
            )}
          >
            <TbMapPin className={cn("size-4", overHero ? "text-gold" : "text-brand-ink")} />
            {city}
            <TbChevronDown className="size-4 opacity-60" />
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Choose a city</DropdownMenuLabel>
              {CITIES.map((c) => (
                <DropdownMenuItem
                  key={c.name}
                  onClick={() => {
                    buyer.setCity(c.name)
                    router.push(`/search?city=${encodeURIComponent(c.name)}`)
                  }}
                >
                  <span className="flex-1">{c.name}</span>
                  {c.name === city ? (
                    <TbCheck className="text-primary" />
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      {c.listings.toLocaleString("en-IN")}
                    </span>
                  )}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Tighter spacing between lg and xl, where the full bar only just fits. */}
        <nav className="ml-auto hidden items-center gap-0.5 lg:flex xl:gap-1">
          {NAV.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className={cn(
                "rounded-full px-2.5 py-2 text-sm font-medium transition-colors xl:px-3.5",
                overHero ? "text-white/90 hover:bg-white/10 hover:text-white" : "text-foreground/80 hover:bg-muted hover:text-foreground"
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1 lg:ml-2">
          <Link href="/dashboard/shortlist" aria-label="Shortlist" className={iconBtn}>
            <TbHeart className="size-5" />
            {shortlist.length > 0 && (
              <span className="absolute top-1 right-1 flex min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[0.6rem] leading-4 font-bold text-brand-foreground">
                {shortlist.length}
              </span>
            )}
          </Link>
          {user && (
            <Link href="/dashboard/notifications" aria-label="Notifications" className={cn(iconBtn, "hidden sm:inline-flex")}>
              <TbBell className="size-5" />
              {unread > 0 && (
                <span className="absolute top-2 right-2 size-2 rounded-full bg-brand ring-2 ring-background" />
              )}
            </Link>
          )}

          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger
                className={cn(
                  "ml-1 flex items-center gap-2 rounded-full p-1 pr-2 transition-colors",
                  overHero ? "text-white hover:bg-white/10" : "hover:bg-muted"
                )}
              >
                <span className="flex size-8 items-center justify-center rounded-full bg-brand text-xs font-bold text-brand-foreground">
                  {initials(user.name)}
                </span>
                <TbChevronDown className="size-4 opacity-60" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>
                    <span className="block text-sm font-semibold text-foreground">{user.name}</span>
                    <span className="block truncate">{user.email}</span>
                  </DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                {[
                  { icon: TbLayoutDashboard, label: "Dashboard", href: "/dashboard" },
                  { icon: TbHeart, label: "Shortlisted", href: "/dashboard/shortlist" },
                  { icon: TbGitCompare, label: "Compare", href: "/compare" },
                  { icon: TbMessageDots, label: "My enquiries", href: "/dashboard/enquiries" },
                  { icon: TbCalendarCheck, label: "Site visits", href: "/dashboard/site-visits" },
                  { icon: TbUser, label: "Profile", href: "/dashboard/profile" },
                ].map(({ icon: Icon, label, href }) => (
                  <DropdownMenuItem key={href} onClick={() => router.push(href)}>
                    <Icon /> {label}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  onClick={() => {
                    void buyer.logout()
                    router.push("/")
                  }}
                >
                  <TbLogout /> Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Link
              href={`/login?next=${encodeURIComponent(pathname)}`}
              className={cn(
                "ml-1 inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-colors",
                overHero ? "text-white hover:bg-white/10" : "hover:bg-muted"
              )}
            >
              <TbUser className="size-4 max-[359px]:hidden" /> Login
            </Link>
          )}

          <a
            href={SELLER_URL}
            className={cn(
              "ml-1 hidden h-10 shrink-0 items-center gap-2 rounded-full border pr-[5px] pl-4 text-sm font-semibold transition-colors sm:inline-flex lg:pr-4 xl:pr-[5px]",
              overHero
                ? "border-white/30 bg-white text-primary hover:bg-white/90"
                : "border-border bg-background hover:bg-muted"
            )}
          >
            Post property
            {/* h-7 + 5px right padding: the pill sits 6px from the button edge on every side. */}
            <span className="inline-flex h-7 items-center rounded-full bg-success px-2.5 text-[0.65rem] font-bold tracking-wide text-white lg:hidden xl:inline-flex">
              FREE
            </span>
          </a>
        </div>
      </div>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-80 p-0">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <div className="border-b p-5">
            <Logo />
          </div>
          <nav className="flex flex-col p-3">
            {NAV.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3 py-2.5 font-medium hover:bg-muted"
              >
                {item.label}
              </Link>
            ))}
            <div className="my-2 h-px bg-border" />
            <Link href="/dashboard" onClick={() => setMobileOpen(false)} className="rounded-xl px-3 py-2.5 font-medium hover:bg-muted">
              My dashboard
            </Link>
            <Link href="/compare" onClick={() => setMobileOpen(false)} className="rounded-xl px-3 py-2.5 font-medium hover:bg-muted">
              Compare properties
            </Link>
            <Link href="/blog" onClick={() => setMobileOpen(false)} className="rounded-xl px-3 py-2.5 font-medium hover:bg-muted">
              Blog
            </Link>
            <Link href="/contact" onClick={() => setMobileOpen(false)} className="rounded-xl px-3 py-2.5 font-medium hover:bg-muted">
              Contact us
            </Link>
            <a href={SELLER_URL} className="flex items-center gap-2 rounded-xl px-3 py-2.5 font-medium hover:bg-muted">
              Post property <span className="inline-flex h-5 items-center rounded-full bg-success px-2 text-[0.65rem] font-bold tracking-wide text-white">FREE</span>
            </a>
          </nav>
          <div className="mt-auto border-t p-5">
            <p className="mb-2 text-xs font-medium text-muted-foreground uppercase">City</p>
            <div className="flex flex-wrap gap-2">
              {CITIES.map((c) => (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => {
                    buyer.setCity(c.name)
                    setMobileOpen(false)
                    router.push(`/search?city=${encodeURIComponent(c.name)}`)
                  }}
                  className={cn(
                    "rounded-full border px-3 py-1 text-sm",
                    c.name === city && "border-primary bg-primary text-primary-foreground"
                  )}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </header>
  )
}
