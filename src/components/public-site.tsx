import Image from 'next/image'
import Link from 'next/link'
import type { ReactNode } from 'react'
import type { Listing, Media } from '@/payload-types'
import { formatIndianNumber, formatINR } from '@/lib/india'
import { ArrowIcon, BuildingIcon } from './icons'
import { Brand } from './site-header'

const primaryNavigation = [
  { label: 'Buy', href: '/buy' },
  { label: 'Lease / Rent', href: '/lease-rent' },
  { label: 'Projects', href: '/projects' },
  { label: 'Invest', href: '/investment-opportunities' },
  { label: 'Partners', href: '/developers-brokers' },
  { label: 'Insights', href: '/insights' },
]

export function PublicHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-[#E4E9EC] bg-white/95 backdrop-blur-xl">
      <div className="mx-auto flex h-20 max-w-[1440px] items-center justify-between px-5 lg:px-10">
        <Brand />
        <nav className="hidden items-center gap-6 text-sm font-medium text-[#526170] xl:flex">
          {primaryNavigation.map((item) => (
            <Link key={item.href} href={item.href} className="transition hover:text-[#167D83]">
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Link
            href="/login"
            className="hidden rounded-full px-4 py-2.5 text-sm font-semibold text-[#14283F] sm:block"
          >
            Log in
          </Link>
          <Link
            href="/list-your-property"
            className="rounded-full bg-[#167D83] px-4 py-2.5 text-sm font-semibold text-white sm:px-5"
          >
            List property
          </Link>
          <details className="relative xl:hidden">
            <summary className="grid size-10 cursor-pointer list-none place-items-center rounded-full border border-[#DCE2E7] text-lg">
              <span aria-hidden>≡</span>
              <span className="sr-only">Open navigation</span>
            </summary>
            <nav className="absolute right-0 top-12 w-64 rounded-2xl border border-[#E4E9EC] bg-white p-3 shadow-2xl">
              {[
                ...primaryNavigation,
                { label: 'About', href: '/about' },
                { label: 'Contact', href: '/contact' },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="block rounded-xl px-4 py-3 text-sm font-medium hover:bg-[#F4F6F8]"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </details>
        </div>
      </div>
    </header>
  )
}

export function PublicFooter() {
  return (
    <footer className="bg-[#102337] px-6 pb-8 pt-16 text-white lg:px-12">
      <div className="mx-auto max-w-[1344px]">
        <div className="grid gap-12 border-b border-white/10 pb-12 md:grid-cols-2 xl:grid-cols-4">
          <div className="xl:col-span-2">
            <Brand light />
            <p className="mt-5 max-w-md text-sm leading-7 text-white/55">
              India’s focused exchange for intelligently presented commercial property, investment
              opportunities, and trusted market participation.
            </p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[.16em] text-[#D2B477]">
              Marketplace
            </p>
            <div className="mt-5 grid gap-3 text-sm text-white/65">
              <Link href="/buy">Buy properties</Link>
              <Link href="/lease-rent">Lease / rent</Link>
              <Link href="/projects">Projects</Link>
              <Link href="/investment-opportunities">Investment opportunities</Link>
              <Link href="/developers-brokers">Developers & brokers</Link>
            </div>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[.16em] text-[#D2B477]">Company</p>
            <div className="mt-5 grid gap-3 text-sm text-white/65">
              <Link href="/about">About us</Link>
              <Link href="/contact">Contact us</Link>
              <Link href="/advertise">Advertise with us</Link>
              <Link href="/insights">Insights</Link>
              <Link href="/privacy">Privacy policy</Link>
              <Link href="/terms">Terms & conditions</Link>
            </div>
          </div>
        </div>
        <div className="flex flex-col justify-between gap-3 pt-7 text-xs text-white/40 sm:flex-row">
          <p>© 2026 NOETIQ Exchange. All rights reserved.</p>
          <p>Real estate intelligence, professionally connected.</p>
        </div>
      </div>
    </footer>
  )
}

export function PublicPageHero({
  eyebrow,
  title,
  copy,
  children,
}: {
  eyebrow: string
  title: string
  copy: string
  children?: ReactNode
}) {
  return (
    <section className="relative overflow-hidden bg-[#14283F] px-6 py-20 text-white lg:px-12 lg:py-24">
      <div className="absolute -right-32 -top-32 size-[460px] rounded-full bg-[#167D83]/20 blur-3xl" />
      <div className="absolute bottom-0 right-[18%] h-px w-72 bg-gradient-to-r from-transparent via-[#D2B477] to-transparent" />
      <div className="relative mx-auto max-w-[1344px]">
        <p className="text-[11px] font-bold uppercase tracking-[.2em] text-[#D2B477]">{eyebrow}</p>
        <h1 className="mt-4 max-w-4xl font-serif text-4xl leading-[1.08] tracking-[-.03em] sm:text-5xl lg:text-6xl">
          {title}
        </h1>
        <p className="mt-6 max-w-2xl text-base leading-8 text-white/60">{copy}</p>
        {children && <div className="mt-8">{children}</div>}
      </div>
    </section>
  )
}

export function SectionHeading({
  eyebrow,
  title,
  copy,
}: {
  eyebrow: string
  title: string
  copy?: string
}) {
  return (
    <div className="max-w-3xl">
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="section-title">{title}</h2>
      {copy && <p className="mt-5 text-sm leading-7 text-[#687684] sm:text-base">{copy}</p>}
    </div>
  )
}

function firstImage(listing: Listing) {
  const media = listing.images?.[0]
  return typeof media === 'object' ? (media as Media) : null
}

export function PropertyCard({ listing }: { listing: Listing }) {
  const media = firstImage(listing)
  return (
    <article className="group overflow-hidden rounded-2xl border border-[#E5E9EC] bg-white shadow-[0_8px_30px_rgba(20,40,63,.06)]">
      <Link href={`/properties/${listing.slug}`} className="block">
        <div className="relative h-60 overflow-hidden bg-[#14283F]">
          {media?.url ? (
            <Image
              src={media.url}
              alt={media.alt || listing.title}
              fill
              sizes="(max-width: 768px) 100vw, 33vw"
              className="object-cover transition duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="absolute inset-0 bg-[linear-gradient(135deg,#167D83,#14283F_68%,#D2B477)]" />
          )}
          <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#102337]/70 to-transparent" />
          <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.12em] text-[#14283F]">
            {listing.listingType || 'Sale'}
          </span>
        </div>
        <div className="p-6">
          <p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#167D83]">
            {listing.city} · {listing.propertyType}
          </p>
          <h3 className="mt-2 font-serif text-2xl leading-tight text-[#14283F]">{listing.title}</h3>
          <p className="mt-4 text-lg font-semibold text-[#14283F]">{formatINR(listing.price)}</p>
          <div className="mt-4 flex items-center justify-between border-t border-[#EDF0F2] pt-4 text-xs text-[#788592]">
            <span>{formatIndianNumber(listing.areaSqFt)} sq ft</span>
            <span className="font-semibold text-[#167D83]">View property →</span>
          </div>
        </div>
      </Link>
    </article>
  )
}

export function PropertyGrid({
  listings,
  emptyTitle,
  emptyCopy,
}: {
  listings: Listing[]
  emptyTitle: string
  emptyCopy: string
}) {
  if (!listings.length) return <EmptyCollection title={emptyTitle} copy={emptyCopy} />
  return (
    <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
      {listings.map((listing) => (
        <PropertyCard key={listing.id} listing={listing} />
      ))}
    </div>
  )
}

export function EmptyCollection({ title, copy }: { title: string; copy: string }) {
  return (
    <div className="rounded-3xl border border-dashed border-[#C7D0D7] bg-[#F8FAFB] px-6 py-14 text-center">
      <BuildingIcon className="mx-auto size-10 text-[#167D83]" />
      <h3 className="mt-5 font-serif text-2xl text-[#14283F]">{title}</h3>
      <p className="mx-auto mt-3 max-w-lg text-sm leading-7 text-[#788592]">{copy}</p>
    </div>
  )
}

export function PublicCTA({
  eyebrow,
  title,
  copy,
  label,
  href,
}: {
  eyebrow: string
  title: string
  copy: string
  label: string
  href: string
}) {
  return (
    <section className="bg-[#167D83] px-6 py-16 text-white lg:px-12">
      <div className="mx-auto flex max-w-[1344px] flex-col justify-between gap-8 lg:flex-row lg:items-center">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[.18em] text-white/55">
            {eyebrow}
          </p>
          <h2 className="mt-3 max-w-3xl font-serif text-3xl sm:text-4xl">{title}</h2>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-white/65">{copy}</p>
        </div>
        <Link
          href={href}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#D2B477] px-6 py-3.5 text-sm font-semibold text-[#14283F]"
        >
          {label} <ArrowIcon className="size-4" />
        </Link>
      </div>
    </section>
  )
}
