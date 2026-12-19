"use client"

import Link from "next/link"
import { TbArrowUp, TbMail, TbMapPin, TbPhone } from "react-icons/tb"

import { Logo } from "@/components/brand/logo"
import { CATEGORY_LABELS } from "@/lib/format"
import { useMeta } from "@/lib/meta"
import { isLegalPage, sortLegal } from "@/lib/pages"
import type { Category } from "@/lib/types"

const CATEGORIES = Object.keys(CATEGORY_LABELS) as Category[]

const CONTACT = [
  { icon: TbMapPin, label: "T-Hub, Knowledge City, Hyderabad" },
  { icon: TbPhone, label: "1800-000-0000 (toll free)", href: "tel:18000000000" },
  { icon: TbMail, label: "support@noetiq.exchange", href: "mailto:support@noetiq.exchange" },
]

export function SiteFooter() {
  // Cities with the most live listings first.
  const meta = useMeta()
  const cities = [...meta.cities].sort((a, b) => b.listings - a.listings).slice(0, 6)
  // Legal pages sit in the bottom bar, the rest under "Company". "contact" is the contact form's intro.
  const legal = sortLegal(meta.pages.filter((p) => isLegalPage(p.slug)))
  const company = meta.pages.filter((p) => !legal.includes(p) && p.slug !== "contact")

  return (
    <footer className="relative isolate mt-24 overflow-hidden bg-onyx text-onyx-foreground print:hidden">
      {/* The home page's onyx-and-gold dressing: hairline, grid, glows and a gilt watermark. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold/70 to-transparent" />
        <div className="absolute inset-0 gold-grid opacity-70" />
        <div className="absolute -top-48 -left-40 size-[30rem] rounded-full bg-gold/15 blur-[120px] motion-safe:animate-aurora" />
        <div className="absolute -right-40 -bottom-56 size-[34rem] rounded-full bg-amber-600/15 blur-[120px] motion-safe:animate-aurora-slow" />
        <p className="absolute inset-x-0 -bottom-[0.18em] text-center font-heading text-[19vw] leading-none font-extrabold tracking-tighter whitespace-nowrap select-none">
          <span className="bg-gradient-to-b from-gold/15 to-gold/0 bg-clip-text text-transparent">NOETIQ</span>
        </p>
      </div>

      {/* Ornament + back to top, straddling the gold hairline. */}
      <div className="container-page relative flex items-center justify-center pt-10">
        <div aria-hidden className="flex items-center gap-3">
          <span className="h-px w-16 bg-gradient-to-r from-transparent to-gold/70 sm:w-28" />
          <span className="size-2 rotate-45 border border-gold" />
          <span className="size-1.5 rotate-45 bg-gold" />
          <span className="size-2 rotate-45 border border-gold" />
          <span className="h-px w-16 bg-gradient-to-l from-transparent to-gold/70 sm:w-28" />
        </div>
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Back to top"
          className="group absolute right-4 flex size-11 items-center justify-center rounded-full bg-brand gilt shadow-lg shadow-gold/20 hover:-translate-y-1 sm:right-6 lg:right-8"
        >
          <TbArrowUp className="size-5 transition-transform duration-300 group-hover:-translate-y-0.5" />
        </button>
      </div>

      <div className="container-page grid grid-cols-1 gap-10 pt-10 pb-16 md:grid-cols-2 lg:grid-cols-6">
        <div className="lg:col-span-2">
          <Logo inverted />
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-white/60">
            India&apos;s marketplace for commercial real estate. Discover verified
            offices, retail, warehouses and investment-grade assets, then shortlist,
            compare and enquire in one place.
          </p>
          <ul className="mt-7 space-y-3 text-sm text-white/75">
            {CONTACT.map(({ icon: Icon, label, href }) => {
              const body = (
                <>
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gold/10 text-gold ring-1 ring-gold/25 transition-colors duration-300 group-hover:bg-gold group-hover:text-gold-foreground">
                    <Icon className="size-4" />
                  </span>
                  {label}
                </>
              )
              return (
                <li key={label}>
                  {href ? (
                    <a href={href} className="group flex items-center gap-3 transition-colors hover:text-gold">
                      {body}
                    </a>
                  ) : (
                    <span className="group flex items-center gap-3">{body}</span>
                  )}
                </li>
              )
            })}
          </ul>
        </div>

        <FooterCol title="Property types">
          {CATEGORIES.map((c) => (
            <FooterLink key={c} href={`/search?type=${c}`}>
              {CATEGORY_LABELS[c]}
            </FooterLink>
          ))}
        </FooterCol>

        <FooterCol title="Top cities">
          {cities.map((c) => (
            <FooterLink key={c.name} href={`/search?city=${encodeURIComponent(c.name)}`}>
              Commercial property in {c.name}
            </FooterLink>
          ))}
        </FooterCol>

        <FooterCol title="For buyers">
          <FooterLink href="/dashboard">Buyer dashboard</FooterLink>
          <FooterLink href="/dashboard/shortlist">Shortlisted properties</FooterLink>
          <FooterLink href="/compare">Compare properties</FooterLink>
          <FooterLink href="/dashboard/saved-searches">Saved searches</FooterLink>
          <FooterLink href="/search?preLeased=1">Pre-leased investments</FooterLink>
          <FooterLink href="/register">Create a free account</FooterLink>
        </FooterCol>

        <FooterCol title="Company">
          {company.map((p) => (
            <FooterLink key={p.slug} href={`/${p.slug}`}>
              {p.title}
            </FooterLink>
          ))}
          <FooterLink href="/blog">Blog</FooterLink>
          <FooterLink href="/contact">Contact us</FooterLink>
          <FooterLink href="/contact?type=advertise">Advertise with us</FooterLink>
        </FooterCol>
      </div>

      <div className="relative border-t border-gold/15 bg-onyx/60 backdrop-blur-sm">
        <div className="container-page flex flex-col gap-3 py-5 text-xs text-white/50 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} <span className="font-semibold text-gold/90">NOETIQ Exchange</span>. All rights
            reserved.
          </p>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {legal.map((p) => (
              <Link key={p.slug} href={`/${p.slug}`} className="transition-colors hover:text-gold">
                {p.title}
              </Link>
            ))}
          </div>
        </div>
      </div>
      {/* Room for the compare tray, so it never covers the last row. */}
      <div aria-hidden className="h-(--compare-tray,0px)" />
    </footer>
  )
}

function FooterCol({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h4 className="flex items-center gap-2 text-sm font-bold tracking-[0.14em] text-white uppercase">
        <span aria-hidden className="size-1.5 rotate-45 bg-gold" />
        {title}
      </h4>
      <span aria-hidden className="mt-3 block h-px w-10 bg-gradient-to-r from-gold to-transparent" />
      <ul className="mt-5 space-y-2.5 text-sm">{children}</ul>
    </div>
  )
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="group inline-flex items-start text-white/60 transition-colors duration-300 hover:text-gold">
        {/* A short gold dash slides in ahead of the hovered link. */}
        <span
          aria-hidden
          className="mt-[0.6em] h-px w-0 shrink-0 bg-gold transition-all duration-300 group-hover:mr-2 group-hover:w-3"
        />
        <span>{children}</span>
      </Link>
    </li>
  )
}
