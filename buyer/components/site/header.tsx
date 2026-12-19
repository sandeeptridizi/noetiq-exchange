"use client"

import { Suspense, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import {
  TbCheck,
  TbChevronDown,
  TbGitCompare,
  TbHeart,
  TbLayoutDashboard,
  TbLogout,
  TbMenu2,
  TbMessageDots,
  TbCalendarCheck,
  TbUser,
  TbWorld,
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
import { initials } from "@/lib/format"
import { COUNTRIES } from "@/lib/site-content"
import { buyer, useBuyer } from "@/lib/store"
import { cn } from "@/lib/utils"

const SELLER_URL = process.env.NEXT_PUBLIC_SELLER_URL ?? "http://localhost:5173"

/** `match` says which search the link stands for, so it can show as current. */
const NAV: { label: string; href: string; match?: (q: URLSearchParams) => boolean }[] = [
  { label: "Buy", href: "/search?tx=buy", match: (q) => q.get("tx") === "buy" },
  { label: "Lease", href: "/search?tx=lease", match: (q) => q.get("tx") === "lease" },
  { label: "Rent", href: "/search?tx=rent", match: (q) => q.get("tx") === "rent" },
  { label: "Investments", href: "/search?preLeased=1", match: (q) => q.get("preLeased") === "1" && !q.get("tx") },
  { label: "Projects", href: "/#projects" },
]

/** The country the site is browsing; India is the only market so far. */
const COUNTRY = COUNTRIES[0]!

/** Top-bar links. Reads the query string, so it renders inside a Suspense boundary. */
function NavLinks({ inverted, variant, onNavigate }: { inverted: boolean; variant: "bar" | "sheet"; onNavigate?: () => void }) {
  const pathname = usePathname()
  const query = useSearchParams()
  const isActive = (item: (typeof NAV)[number]) => pathname === "/search" && !!item.match?.(query)

  return NAV.map((item) => {
    const active = isActive(item)
    return (
      <Link
        key={item.label}
        href={item.href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={
          variant === "sheet"
            ? cn(
                "rounded-xl px-3 py-2.5 font-medium hover:bg-muted",
                active && "bg-brand-soft font-semibold text-brand-ink hover:bg-brand-soft"
              )
            : cn(
                "relative rounded-full px-2.5 py-2 text-sm font-medium transition-colors xl:px-3.5",
                // A gold bar under the current section, plus a soft pill behind it.
                "after:absolute after:inset-x-3 after:-bottom-0.5 after:h-0.5 after:rounded-full after:bg-brand after:opacity-0 after:transition-opacity",
                active && "font-semibold after:opacity-100",
                inverted
                  ? active
                    ? "bg-white/15 text-white"
                    : "text-white/90 hover:bg-gold/10 hover:text-gold"
                  : active
                    ? "bg-brand-soft text-brand-ink"
                    : "text-foreground/80 hover:bg-muted hover:text-foreground"
              )
        }
      >
        {item.label}
      </Link>
    )
  })
}

export function SiteHeader() {
  const pathname = usePathname()
  const router = useRouter()
  const { user, shortlist } = useBuyer()
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const progress = useRef<HTMLDivElement>(null)
  // A dark, gold-trimmed bar on every page. On the home page it is clear over
  // the hero until scrolled; elsewhere it is onyx from the start.
  const home = pathname === "/"
  const inverted = true
  // const unread = useBuyer().summary?.notifications.unread ?? 0 // for the hidden notifications bell

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24)
      const max = document.documentElement.scrollHeight - window.innerHeight
      progress.current?.style.setProperty("transform", `scaleX(${max > 0 ? window.scrollY / max : 0})`)
    }
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  if (pathname.startsWith("/login") || pathname.startsWith("/register")) return null

  const iconBtn = cn(
    "relative inline-flex size-10 items-center justify-center rounded-full transition-colors",
    inverted ? "text-white hover:bg-white/10" : "text-foreground hover:bg-muted"
  )

  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b transition-all duration-500 print:hidden",
        scrolled
          ? "border-gold/15 bg-onyx/85 shadow-lg shadow-black/25 backdrop-blur-xl backdrop-saturate-150"
          : home
            ? "border-transparent bg-transparent"
            : "border-gold/15 bg-onyx",
        home && "-mb-[4.25rem]"
      )}
    >
      {inverted && (
        <div
          aria-hidden
          className={cn(
            "absolute inset-x-0 -bottom-px h-0.5 transition-opacity duration-500",
            scrolled ? "opacity-100" : "opacity-0"
          )}
        >
          {/* Scaled by the scroll handler; inline, as a `scale-x-*` class would multiply with it. */}
          <div
            ref={progress}
            className="h-full origin-left bg-(image:--gilt) shadow-[0_0_12px] shadow-gold/60"
            style={{ transform: "scaleX(0)" }}
          />
        </div>
      )}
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

        <Logo inverted={inverted} />

        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={`Country: ${COUNTRY.name}`}
            className={cn(
              "ml-2 hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold transition-colors md:inline-flex",
              inverted ? "text-white hover:bg-white/10" : "hover:bg-muted"
            )}
          >
            <TbWorld className={cn("size-4", inverted ? "text-gold" : "text-brand-ink")} />
            {COUNTRY.name}
            <TbChevronDown className="size-4 opacity-60" />
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Choose a country</DropdownMenuLabel>
              {COUNTRIES.map((c) => (
                <DropdownMenuItem key={c.code} onClick={() => router.push("/search")}>
                  <span className="flex-1">{c.name}</span>
                  {c.code === COUNTRY.code && <TbCheck className="text-brand-ink" />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Tighter spacing between lg and xl, where the full bar only just fits. */}
        <nav className="ml-auto hidden items-center gap-0.5 lg:flex xl:gap-1">
          <Suspense fallback={null}>
            <NavLinks inverted={inverted} variant="bar" />
          </Suspense>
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
          {/* Notifications are hidden for now (page moved to dashboard/_notifications).
          {user && (
            <Link href="/dashboard/notifications" aria-label="Notifications" className={cn(iconBtn, "hidden sm:inline-flex")}>
              <TbBell className="size-5" />
              {unread > 0 && (
                <span className="absolute top-2 right-2 size-2 rounded-full bg-brand ring-2 ring-background" />
              )}
            </Link>
          )}
          */}

          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger
                className={cn(
                  "ml-1 flex items-center gap-2 rounded-full p-1 pr-2 transition-colors",
                  inverted ? "text-white hover:bg-white/10" : "hover:bg-muted"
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
                inverted ? "text-white hover:bg-white/10" : "hover:bg-muted"
              )}
            >
              <TbUser className="size-4 max-[359px]:hidden" /> Login
            </Link>
          )}

          {/* Sellers only: a logged-in buyer doesn't need it. */}
          {!user && (
          <a
            href={SELLER_URL}
            className={cn(
              "ml-1 hidden h-10 shrink-0 items-center gap-2 rounded-full border pr-[5px] pl-4 text-sm font-semibold transition-colors sm:inline-flex lg:pr-4 xl:pr-[5px]",
              inverted
                ? "border-transparent bg-brand gilt shadow-lg shadow-gold/20"
                : "border-transparent bg-primary text-primary-foreground hover:bg-primary/90"
            )}
          >
            Post property
            {/* h-7 + 5px right padding: the pill sits 6px from the button edge on every side. */}
            <span
              className={cn(
                "inline-flex h-7 items-center rounded-full px-2.5 text-[0.65rem] font-bold tracking-wide lg:hidden xl:inline-flex",
                inverted ? "bg-onyx text-gold" : "bg-success text-white"
              )}
            >
              FREE
            </span>
          </a>
          )}
        </div>
      </div>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-80 p-0">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <div className="border-b p-5">
            <Logo />
          </div>
          <nav className="flex flex-col p-3">
            <Suspense fallback={null}>
              <NavLinks inverted={false} variant="sheet" onNavigate={() => setMobileOpen(false)} />
            </Suspense>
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
            {!user && (
              <a href={SELLER_URL} className="flex items-center gap-2 rounded-xl px-3 py-2.5 font-medium hover:bg-muted">
                Post property <span className="inline-flex h-5 items-center rounded-full bg-success px-2 text-[0.65rem] font-bold tracking-wide text-white">FREE</span>
              </a>
            )}
          </nav>
          <div className="mt-auto border-t p-5">
            <p className="mb-2 text-xs font-medium text-muted-foreground uppercase">Country</p>
            <div className="flex flex-wrap gap-2">
              {COUNTRIES.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => {
                    setMobileOpen(false)
                    router.push("/search")
                  }}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm",
                    c.code === COUNTRY.code && "border-onyx bg-onyx text-gold"
                  )}
                >
                  <TbWorld className="size-3.5" /> {c.name}
                </button>
              ))}
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </header>
  )
}
