"use client"

import Link from "next/link"
import { TbMail, TbMapPin, TbPhone } from "react-icons/tb"

import { Logo } from "@/components/brand/logo"
import { CATEGORY_LABELS } from "@/lib/format"
import { useMeta } from "@/lib/meta"
import { isLegalPage, sortLegal } from "@/lib/pages"
import type { Category } from "@/lib/types"

const CATEGORIES = Object.keys(CATEGORY_LABELS) as Category[]

export function SiteFooter() {
  // Cities with the most live listings first.
  const meta = useMeta()
  const cities = [...meta.cities].sort((a, b) => b.listings - a.listings).slice(0, 6)
  // Legal pages sit in the bottom bar, the rest under "Company". "contact" is the contact form's intro.
  const legal = sortLegal(meta.pages.filter((p) => isLegalPage(p.slug)))
  const company = meta.pages.filter((p) => !legal.includes(p) && p.slug !== "contact")

  return (
    <footer className="mt-24 bg-navy text-navy-foreground print:hidden">
      <div className="container-page grid grid-cols-1 gap-10 py-14 md:grid-cols-2 lg:grid-cols-6">
        <div className="lg:col-span-2">
          <Logo inverted />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/65">
            India&apos;s marketplace for commercial real estate. Discover verified
            offices, retail, warehouses and investment-grade assets, then shortlist,
            compare and enquire in one place.
          </p>
          <ul className="mt-6 space-y-2 text-sm text-white/70">
            <li className="flex items-center gap-2">
              <TbMapPin className="size-4 text-brand" /> T-Hub, Knowledge City, Hyderabad
            </li>
            <li className="flex items-center gap-2">
              <TbPhone className="size-4 text-brand" /> 1800-000-0000 (toll free)
            </li>
            <li className="flex items-center gap-2">
              <TbMail className="size-4 text-brand" /> support@noetiq.exchange
            </li>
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
          <FooterLink href="/dashboard/saved-searches">Saved searches & alerts</FooterLink>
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
      <div className="border-t border-white/10">
        <div className="container-page flex flex-col gap-2 py-5 text-xs text-white/50 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} NOETIQ Exchange. All rights reserved.</p>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {legal.map((p) => (
              <Link key={p.slug} href={`/${p.slug}`} className="hover:text-white">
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
      <h4 className="text-sm font-semibold text-white">{title}</h4>
      <ul className="mt-4 space-y-2.5 text-sm">{children}</ul>
    </div>
  )
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="text-white/60 transition-colors hover:text-white">
        {children}
      </Link>
    </li>
  )
}
