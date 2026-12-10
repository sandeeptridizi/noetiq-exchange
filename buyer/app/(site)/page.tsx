import Link from "next/link"
import {
  ArrowRightIcon,
  BadgeCheckIcon,
  BellRingIcon,
  BuildingIcon,
  CalendarCheckIcon,
  GitCompareArrowsIcon,
  HandshakeIcon,
  LockIcon,
  SearchIcon,
  TrendingUpIcon,
  UsersIcon,
} from "lucide-react"

import { PropertyCard } from "@/components/property/property-card"
import { PropertyImage } from "@/components/property/property-image"
import { HeroSearch } from "@/components/search/hero-search"
import { CategoryShowcase } from "@/components/site/category-showcase"
import { ContinueBrowsing } from "@/components/site/continue-browsing"
import { SectionHeading } from "@/components/site/section-heading"
import { filterProperties, getInvestments, getRecent } from "@/lib/api"
import { formatINR, formatPrice } from "@/lib/format"
import { HERO_IMAGE, PROJECTS, TOP_LOCALITIES } from "@/lib/mock-data"

const STATS = [
  { value: "12,400+", label: "Verified listings" },
  { value: "850+", label: "Developers & brokers" },
  { value: "6", label: "Metro cities" },
  { value: "₹4,200 Cr", label: "Deals enquired" },
]

export default async function HomePage() {
  const [investments, recent] = await Promise.all([getInvestments(), getRecent(4)])
  // Featured first, topped up with the most viewed so the grid is always full.
  const featured = filterProperties({}).slice(0, 8)

  return (
    <>
      {/* Hero */}
      {/* Only the backdrop clips, so the search dropdowns can overflow the hero. */}
      <section className="relative isolate z-10 bg-navy pt-[4.25rem]">
        <div className="absolute inset-0 -z-10 overflow-hidden">
          <PropertyImage src={HERO_IMAGE} alt="" eager className="absolute inset-0 size-full opacity-45" />
          <div className="absolute inset-0 bg-gradient-to-b from-navy/70 via-navy/60 to-navy" />
          <div className="absolute -top-40 -right-40 size-[32rem] rounded-full bg-brand/20 blur-3xl" />
        </div>

        <div className="container-page pt-14 pb-20 sm:pt-20 lg:pt-24 lg:pb-28">
          <div className="mx-auto max-w-6xl text-center">
            <h1 className="text-4xl leading-[1.1] font-extrabold text-balance text-white sm:text-5xl lg:text-6xl">
              <span className="lg:whitespace-nowrap">The right commercial space,</span>{" "}
              <span className="block text-brand lg:whitespace-nowrap">without the runaround.</span>
            </h1>
            <p className="mx-auto mt-5 text-base text-pretty text-white/75 sm:text-lg xl:whitespace-nowrap">
              Offices, retail, warehouses, land and pre-leased investments across India.
              Search, shortlist, compare and book site visits in one place.
            </p>
          </div>

          <div className="mx-auto mt-10 max-w-5xl">
            <HeroSearch />
          </div>

          <dl className="mx-auto mt-12 grid max-w-4xl grid-cols-2 gap-6 text-center sm:grid-cols-4">
            {STATS.map((s) => (
              <div key={s.label}>
                <dt className="sr-only">{s.label}</dt>
                <dd className="font-heading text-2xl font-extrabold text-white sm:text-3xl">{s.value}</dd>
                <dd className="mt-1 text-xs text-white/60 sm:text-sm">{s.label}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <ContinueBrowsing />

      {/* Categories */}
      <section className="container-page pt-16">
        <SectionHeading
          eyebrow="Explore"
          title="Browse by property type"
          description="From a 40-seat managed office to a 2-acre land parcel."
          href="/search"
          linkLabel="Explore all"
        />
        <CategoryShowcase />
      </section>

      {/* Featured */}
      <section className="container-page pt-20">
        <SectionHeading
          eyebrow="Handpicked"
          title="Featured properties"
          description="Premium, verified listings from trusted developers and brokers."
          href="/search"
        />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {featured.map((p) => (
            <PropertyCard key={p.id} property={p} />
          ))}
        </div>
      </section>

      {/* Investments */}
      <section className="mt-20 bg-navy py-20 text-white">
        <div className="container-page">
          <SectionHeading
            inverted
            eyebrow="Commercial investments"
            title="Pre-leased assets with steady rental yield"
            description="Properties already let to established tenants: you earn rent from day one."
            href="/search?preLeased=1"
            linkLabel="All investments"
          />
          <div className="grid gap-5 lg:grid-cols-2">
            {investments.map((p) => (
              <Link
                key={p.id}
                href={`/property/${p.id}`}
                className="group flex flex-col overflow-hidden rounded-2xl bg-white/5 ring-1 ring-white/10 transition-colors hover:bg-white/10 sm:flex-row"
              >
                <PropertyImage
                  src={p.images[0]}
                  alt={p.title}
                  className="aspect-video w-full sm:aspect-auto sm:w-56"
                />
                <div className="flex flex-1 flex-col gap-4 p-5">
                  <div>
                    <p className="text-xs text-white/55">
                      {p.locality}, {p.city}
                    </p>
                    <h3 className="mt-1 font-semibold">{p.title}</h3>
                  </div>
                  <dl className="grid grid-cols-3 gap-3">
                    <div className="rounded-xl bg-success/15 p-3">
                      <dt className="text-[0.7rem] text-white/60">Rental yield</dt>
                      <dd className="flex items-center gap-1 text-lg font-bold text-success">
                        <TrendingUpIcon className="size-4" /> {p.preLeased!.roi}%
                      </dd>
                    </div>
                    <div className="rounded-xl bg-white/5 p-3">
                      <dt className="text-[0.7rem] text-white/60">Monthly rent</dt>
                      <dd className="text-lg font-bold">{formatINR(p.preLeased!.monthlyRent)}</dd>
                    </div>
                    <div className="rounded-xl bg-white/5 p-3">
                      <dt className="text-[0.7rem] text-white/60">Lock-in</dt>
                      <dd className="flex items-center gap-1 text-lg font-bold">
                        <LockIcon className="size-3.5" /> {p.preLeased!.lockInYears} yrs
                      </dd>
                    </div>
                  </dl>
                  <div className="mt-auto flex items-center justify-between border-t border-white/10 pt-3 text-sm">
                    <span className="text-white/60">Tenant: {p.preLeased!.tenant}</span>
                    <span className="font-bold text-brand">{formatPrice(p)}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Localities */}
      <section className="container-page pt-20">
        <SectionHeading
          eyebrow="Market insights"
          title="Top commercial localities"
          description="Average office rents and year-on-year growth across India's busiest business districts."
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TOP_LOCALITIES.map((l) => (
            <Link
              key={l.name}
              href={`/search?city=${encodeURIComponent(l.city)}&q=${encodeURIComponent(l.name)}`}
              className="group relative isolate flex h-48 flex-col justify-end overflow-hidden rounded-2xl p-5 text-white"
            >
              <PropertyImage
                src={l.image}
                alt=""
                className="absolute inset-0 -z-10 size-full transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 -z-10 bg-gradient-to-t from-navy via-navy/50 to-transparent" />
              <p className="text-xs text-white/70">{l.city}</p>
              <h3 className="text-xl font-bold">{l.name}</h3>
              <div className="mt-2 flex items-center gap-4 text-sm">
                <span>
                  <span className="font-bold">₹{l.avgRent}</span>
                  <span className="text-white/70">/sq.ft/mo</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-success/90 px-2 py-0.5 text-xs font-semibold">
                  <TrendingUpIcon className="size-3" /> {l.growth}% YoY
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Projects */}
      <section id="projects" className="container-page scroll-mt-24 pt-20">
        <SectionHeading
          eyebrow="New & upcoming"
          title="Commercial projects by top developers"
          description="Business parks and towers with units from 800 to 50,000 sq.ft."
        />
        <div className="grid gap-5 md:grid-cols-3">
          {PROJECTS.map((p) => (
            <Link
              key={p.id}
              href={`/search?q=${encodeURIComponent(p.q)}`}
              className="group overflow-hidden rounded-2xl border bg-card transition-shadow hover:shadow-xl hover:shadow-primary/5"
            >
              <div className="relative aspect-[16/10] overflow-hidden">
                <PropertyImage
                  src={p.image}
                  alt={p.name}
                  className="size-full transition-transform duration-500 group-hover:scale-105"
                />
                <span className="absolute top-3 left-3 rounded-full bg-white/95 px-2.5 py-1 text-[0.7rem] font-semibold text-primary">
                  {p.status}
                </span>
              </div>
              <div className="p-5">
                <p className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
                  <BuildingIcon className="size-3.5" /> {p.developer}
                  <BadgeCheckIcon className="size-3.5 text-success" />
                </p>
                <h3 className="mt-1 text-lg font-bold">{p.name}</h3>
                <p className="text-sm text-muted-foreground">{p.locality}</p>
                <p className="mt-3 text-sm">{p.units}</p>
                <div className="mt-4 flex items-center justify-between border-t pt-4">
                  <span className="text-sm text-muted-foreground">
                    Starting <span className="text-base font-bold text-foreground">{formatINR(p.priceFrom)}</span>
                  </span>
                  <ArrowRightIcon className="size-4 text-primary transition-transform group-hover:translate-x-1 dark:text-foreground" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Fresh listings */}
      <section className="container-page pt-20">
        <SectionHeading
          eyebrow="Just listed"
          title="Fresh on NOETIQ Exchange"
          href="/search?sort=newest"
        />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {recent.map((p) => (
            <PropertyCard key={p.id} property={p} />
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="container-page pt-20">
        <SectionHeading
          eyebrow="How it works"
          title="From search to site visit in four steps"
          className="justify-center text-center [&>div]:mx-auto"
        />
        <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: SearchIcon, title: "Search & filter", body: "Filter by type, budget, area, furnishing, possession and who posted it." },
            { icon: GitCompareArrowsIcon, title: "Shortlist & compare", body: "Save favourites and compare up to four properties side by side." },
            { icon: CalendarCheckIcon, title: "Enquire & visit", body: "Message sellers directly and book in-person or video site visits." },
            { icon: HandshakeIcon, title: "Close with confidence", body: "Track every enquiry and visit from your buyer dashboard." },
          ].map((s, i) => (
            <li key={s.title} className="relative rounded-2xl border bg-card p-6">
              <span className="absolute top-5 right-5 font-heading text-4xl font-extrabold text-muted/80 dark:text-muted">
                0{i + 1}
              </span>
              <span className="flex size-11 items-center justify-center rounded-xl bg-brand-soft text-brand">
                <s.icon className="size-5" />
              </span>
              <h3 className="mt-4 font-bold">{s.title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* CTA */}
      <section className="container-page pt-20">
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="relative overflow-hidden rounded-3xl bg-primary p-8 text-primary-foreground sm:p-10">
            <div className="absolute -right-10 -bottom-10 size-48 rounded-full bg-white/10" />
            <BellRingIcon className="size-8 text-brand" />
            <h3 className="mt-4 text-2xl font-bold">Never miss the right property</h3>
            <p className="mt-2 max-w-md text-primary-foreground/75">
              Create a free buyer account to save searches, get instant alerts for new matches
              and price drops, and track every enquiry.
            </p>
            <Link
              href="/register"
              className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-brand px-6 font-semibold text-brand-foreground hover:bg-brand/90"
            >
              Create free account <ArrowRightIcon className="size-4" />
            </Link>
          </div>
          <div className="relative overflow-hidden rounded-3xl border bg-brand-soft p-8 sm:p-10">
            <UsersIcon className="size-8 text-brand" />
            <h3 className="mt-4 text-2xl font-bold">Own or broker commercial property?</h3>
            <p className="mt-2 max-w-md text-muted-foreground">
              List with NOETIQ Exchange and reach thousands of verified corporate occupiers and
              investors every month.
            </p>
            <a
              href={process.env.NEXT_PUBLIC_SELLER_URL ?? "http://localhost:5173"}
              className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-foreground px-6 font-semibold text-background hover:bg-foreground/90"
            >
              Post your property free <ArrowRightIcon className="size-4" />
            </a>
          </div>
        </div>
      </section>
    </>
  )
}
