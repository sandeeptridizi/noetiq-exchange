import { Fragment } from "react"
import Link from "next/link"
import {
  TbArrowRight,
  TbArrowUpRight,
  TbBookmark,
  TbBuilding,
  TbCalendarCheck,
  TbGitCompare,
  TbHeartHandshake,
  TbLock,
  TbRosetteDiscountCheck,
  TbSearch,
  TbTrendingUp,
  TbUsers,
} from "react-icons/tb"

import { CountUp } from "@/components/home/count-up"
import { GoldMarquee } from "@/components/home/gold-marquee"
import { HeroBackdrop } from "@/components/home/hero-backdrop"
import { Reveal } from "@/components/home/reveal"
import { RotatingWord } from "@/components/home/rotating-word"
import { PropertyCard } from "@/components/property/property-card"
import { PropertyImage } from "@/components/property/property-image"
import { HeroSearch } from "@/components/search/hero-search"
import { CategoryShowcase } from "@/components/site/category-showcase"
import { ContinueBrowsing } from "@/components/site/continue-browsing"
import { SectionHeading } from "@/components/site/section-heading"
import { EMPTY_META, getMeta, searchProperties } from "@/lib/api"
import { formatINR, formatPrice } from "@/lib/format"
import { TOP_LOCALITIES } from "@/lib/site-content"
import type { Property, SearchFilters } from "@/lib/types"

const STATS = [
  { value: "12,400+", label: "Verified listings" },
  { value: "850+", label: "Developers & brokers" },
  { value: "6", label: "Metro cities" },
  { value: "₹4,200 Cr", label: "Deals enquired" },
]

/** The hero's first line; `{rotating}` marks where the property type cycles. */
const HEADLINE = ["The", "right", "{rotating}", "space,"]
const ROTATING_WORDS = [
  "commercial",
  "office",
  "retail",
  "warehouse",
  "co-working",
]

const STEPS = [
  {
    icon: TbSearch,
    title: "Search & filter",
    body: "Filter by type, budget, area, furnishing, possession and who posted it.",
  },
  {
    icon: TbGitCompare,
    title: "Shortlist & compare",
    body: "Save favourites and compare up to four properties side by side.",
  },
  {
    icon: TbCalendarCheck,
    title: "Enquire & visit",
    body: "Message sellers directly and book in-person or video site visits.",
  },
  {
    icon: TbHeartHandshake,
    title: "Close with confidence",
    body: "Track every enquiry and visit from your buyer dashboard.",
  },
]

/** A home-page shelf; empty (and so hidden) rather than an error page if the API is down. */
async function shelf(
  filters: SearchFilters,
  pageSize: number
): Promise<Property[]> {
  try {
    return (
      await searchProperties(filters, { limit: pageSize, revalidate: 60 })
    ).items
  } catch {
    return []
  }
}

/** Soft gold light for the dark sections. */
function GoldGlow({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute rounded-full bg-gold/15 blur-[110px] ${className ?? ""}`}
    />
  )
}

export default async function HomePage() {
  const [featured, investments, recent, meta] = await Promise.all([
    // Relevance puts promoted listings first, then tops up with the most viewed.
    shelf({}, 8),
    shelf({ preLeasedOnly: true }, 4),
    shelf({ sort: "newest" }, 4),
    getMeta().catch(() => EMPTY_META),
  ])
  const projects = meta.projects.slice(0, 3)

  return (
    <>
      {/* Hero */}
      {/* Only the backdrop clips, so the search dropdowns can overflow the hero. */}
      <section className="relative isolate z-10 bg-onyx pt-[4.25rem] text-onyx-foreground">
        <HeroBackdrop />

        <div className="container-page pt-12 pb-16 sm:pt-16 lg:pt-20 lg:pb-20">
          <div className="mx-auto max-w-6xl text-center">
            <p className="inline-flex items-center gap-2.5 rounded-full border border-gold/30 bg-gold/10 px-4 py-1.5 text-[0.7rem] font-semibold tracking-[0.2em] text-gold uppercase backdrop-blur-md motion-safe:animate-rise sm:text-xs">
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full rounded-full bg-gold opacity-75 motion-safe:animate-ping" />
                <span className="relative inline-flex size-2 rounded-full bg-gold" />
              </span>
              India&apos;s commercial property exchange
            </p>

            <h1 className="mt-7 text-4xl leading-[1.15] font-extrabold text-white sm:text-5xl lg:text-6xl xl:text-7xl">
              {/* Word by word, then the gold line as one piece so its shimmer runs unbroken. */}
              <span className="block lg:whitespace-nowrap">
                {HEADLINE.map((word, i) => (
                  <Fragment key={i}>
                    {i > 0 && " "}
                    <span
                      className="inline-block motion-safe:animate-rise"
                      style={{ animationDelay: `${120 + i * 90}ms` }}
                    >
                      {word === "{rotating}" ? (
                        <RotatingWord words={ROTATING_WORDS} />
                      ) : (
                        word
                      )}
                    </span>
                  </Fragment>
                ))}
              </span>
              <span className="mt-1 block pb-2 motion-safe:animate-rise motion-safe:[animation-delay:520ms] lg:whitespace-nowrap">
                <span className="text-gilt-shine motion-safe:animate-gilt-shimmer">
                  without the runaround.
                </span>
              </span>
            </h1>

            <div
              aria-hidden
              className="mx-auto mt-5 flex items-center justify-center gap-3 motion-safe:animate-rise motion-safe:[animation-delay:640ms]"
            >
              <span className="h-px w-16 bg-gradient-to-r from-transparent to-gold/80" />
              <span className="size-2 rotate-45 border border-gold" />
              <span className="size-1.5 rotate-45 bg-gold" />
              <span className="size-2 rotate-45 border border-gold" />
              <span className="h-px w-16 bg-gradient-to-l from-transparent to-gold/80" />
            </div>

            <p className="mx-auto mt-5 max-w-3xl text-base text-pretty text-white/70 motion-safe:animate-rise motion-safe:[animation-delay:720ms] sm:text-lg">
              Offices, retail, warehouses, land and pre-leased investments
              across India. Search, shortlist, compare and book site visits in
              one place.
            </p>
          </div>

          {/* z-20 keeps the search dropdowns above the chips and stats below. */}
          <div className="relative z-20 mx-auto mt-10 max-w-5xl motion-safe:animate-rise motion-safe:[animation-delay:840ms]">
            <div className="gold-ring rounded-[calc(var(--radius)*2.2+2px)] p-[2px] shadow-[0_40px_120px_-30px] shadow-gold/30">
              <HeroSearch />
            </div>
          </div>

          <div className="relative z-0 mx-auto mt-6 flex max-w-5xl flex-wrap items-center justify-center gap-2 motion-safe:animate-rise motion-safe:[animation-delay:940ms]">
            <span className="mr-1 text-xs font-semibold tracking-[0.18em] text-gold/80 uppercase">
              Popular
            </span>
            {TOP_LOCALITIES.slice(0, 5).map((l) => (
              <Link
                key={l.name}
                href={`/search?city=${encodeURIComponent(l.city)}&q=${encodeURIComponent(l.name)}`}
                className="rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-sm text-white/80 backdrop-blur-md transition-all duration-300 hover:-translate-y-0.5 hover:border-gold/60 hover:bg-gold/15 hover:text-gold"
              >
                {l.name}
              </Link>
            ))}
          </div>

          <dl className="relative z-0 mx-auto mt-12 grid max-w-5xl grid-cols-2 gap-px overflow-hidden rounded-3xl bg-gold/20 ring-1 ring-gold/20 motion-safe:animate-rise motion-safe:[animation-delay:1040ms] sm:grid-cols-4">
            {STATS.map((s) => (
              <div
                key={s.label}
                className="group relative bg-onyx/90 px-4 py-6 text-center backdrop-blur-sm transition-colors duration-500 hover:bg-onyx/60"
              >
                <span
                  aria-hidden
                  className="absolute inset-x-6 top-0 h-px scale-x-0 bg-gradient-to-r from-transparent via-gold to-transparent transition-transform duration-500 group-hover:scale-x-100"
                />
                <dt className="sr-only">{s.label}</dt>
                <dd className="font-heading text-2xl font-extrabold sm:text-4xl">
                  <CountUp value={s.value} className="text-gilt" />
                </dd>
                <dd className="mt-1.5 text-xs tracking-wide text-white/60 sm:text-sm">
                  {s.label}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <GoldMarquee />

      <ContinueBrowsing />

      {/* Categories */}
      <section className="container-page pt-20">
        <Reveal>
          <SectionHeading
            eyebrow="Explore"
            title="Browse by property type"
            description="From a 40-seat managed office to a 2-acre land parcel."
            href="/search"
            linkLabel="Explore all"
          />
        </Reveal>
        <CategoryShowcase />
      </section>

      {/* Featured */}
      {featured.length > 0 && (
        <section className="container-page pt-24">
          <Reveal>
            <SectionHeading
              eyebrow="Handpicked"
              title="Featured properties"
              description="Premium, verified listings from trusted developers and brokers."
              href="/search"
            />
          </Reveal>
          <Reveal
            stagger
            className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4"
          >
            {featured.map((p) => (
              <PropertyCard
                key={p.id}
                property={p}
                showFeatured={false}
                className="hover:border-brand/50 hover:shadow-brand/15"
              />
            ))}
          </Reveal>
        </section>
      )}

      {/* Investments */}
      {investments.length > 0 && (
        <section className="relative isolate mt-24 overflow-hidden bg-onyx py-24 text-white">
          <GoldGlow className="-top-40 -left-40 size-[30rem]" />
          <GoldGlow className="-right-40 -bottom-40 size-[30rem]" />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 -z-10 gold-grid opacity-70"
          />
          <div
            aria-hidden
            className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold/60 to-transparent"
          />
          <div
            aria-hidden
            className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-gold/60 to-transparent"
          />

          <div className="relative container-page">
            <Reveal>
              <SectionHeading
                inverted
                eyebrow="Commercial investments"
                title="Pre-leased assets with steady rental yield"
                description="Properties already let to established tenants: you earn rent from day one."
                href="/search?preLeased=1"
                linkLabel="All investments"
              />
            </Reveal>
            <Reveal stagger className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {investments.map((p) => (
                <Link
                  key={p.id}
                  href={`/property/${p.id}`}
                  className="group flex flex-col overflow-hidden rounded-2xl bg-white/[0.04] ring-1 ring-gold/15 backdrop-blur-sm transition-all duration-500 hover:-translate-y-1 hover:bg-white/[0.07] hover:shadow-2xl hover:shadow-gold/10 hover:ring-gold/50 sm:flex-row"
                >
                  <div className="relative aspect-video w-full overflow-hidden sm:aspect-auto sm:w-56">
                    <PropertyImage
                      src={p.images[0]}
                      alt={p.title}
                      className="size-full transition-transform duration-700 group-hover:scale-110 sm:absolute sm:inset-0"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-onyx/60 to-transparent sm:bg-gradient-to-r sm:from-transparent sm:to-onyx/40" />
                  </div>
                  <div className="flex flex-1 flex-col gap-4 p-5">
                    <div>
                      <p className="text-xs text-white/55">
                        {p.locality}, {p.city}
                      </p>
                      <h3 className="mt-1 font-semibold transition-colors group-hover:text-gold">
                        {p.title}
                      </h3>
                    </div>
                    <dl className="grid grid-cols-3 gap-3">
                      {/* Fixed light greens: the success token is tuned for light surfaces, not onyx. */}
                      <div className="rounded-xl bg-emerald-400/10 p-3 ring-1 ring-emerald-300/20 ring-inset">
                        <dt className="text-[0.7rem] text-emerald-50/80">
                          Rental yield
                        </dt>
                        <dd className="flex items-center gap-1 text-lg font-bold text-emerald-300">
                          <TbTrendingUp className="size-4" /> {p.preLeased!.roi}
                          %
                        </dd>
                      </div>
                      <div className="rounded-xl bg-white/5 p-3 ring-1 ring-white/5 ring-inset">
                        <dt className="text-[0.7rem] text-white/60">
                          Monthly rent
                        </dt>
                        <dd className="text-lg font-bold">
                          {formatINR(p.preLeased!.monthlyRent)}
                        </dd>
                      </div>
                      <div className="rounded-xl bg-white/5 p-3 ring-1 ring-white/5 ring-inset">
                        <dt className="text-[0.7rem] text-white/60">Lock-in</dt>
                        <dd className="flex items-center gap-1 text-lg font-bold">
                          <TbLock className="size-3.5" />{" "}
                          {p.preLeased!.lockInYears} yrs
                        </dd>
                      </div>
                    </dl>
                    <div className="mt-auto flex items-center justify-between gap-3 border-t border-gold/15 pt-3 text-sm">
                      <span className="truncate text-white/60">
                        Tenant: {p.preLeased!.tenant}
                      </span>
                      <span className="shrink-0 text-gilt text-base font-extrabold">
                        {formatPrice(p)}
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </Reveal>
          </div>
        </section>
      )}

      {/* Localities */}
      <section className="container-page pt-24">
        <Reveal>
          <SectionHeading
            eyebrow="Market insights"
            title="Top commercial localities"
            description="Average office rents and year-on-year growth across India's busiest business districts."
          />
        </Reveal>
        <Reveal
          stagger
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {TOP_LOCALITIES.map((l) => (
            <Link
              key={l.name}
              href={`/search?city=${encodeURIComponent(l.city)}&q=${encodeURIComponent(l.name)}`}
              className="group relative isolate flex h-52 flex-col justify-end overflow-hidden rounded-3xl p-5 text-white ring-1 ring-black/5 transition-all duration-500 hover:-translate-y-1 hover:shadow-2xl hover:ring-2 hover:shadow-gold/20 hover:ring-gold/70"
            >
              <PropertyImage
                src={l.image}
                alt=""
                className="absolute inset-0 -z-10 size-full transition-transform duration-700 group-hover:scale-110"
              />
              <div className="absolute inset-0 -z-10 bg-gradient-to-t from-onyx via-onyx/55 to-transparent" />
              <div className="absolute inset-0 -z-10 bg-gradient-to-tr from-gold/25 via-transparent to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
              <span className="absolute top-4 right-4 flex size-9 items-center justify-center rounded-full bg-white/15 ring-1 ring-white/25 backdrop-blur-md transition-all duration-500 group-hover:rotate-45 group-hover:bg-gold group-hover:text-gold-foreground group-hover:ring-gold">
                <TbArrowUpRight className="size-4" />
              </span>
              <p className="text-xs tracking-wider text-gold uppercase">
                {l.city}
              </p>
              <h3 className="text-xl font-bold">{l.name}</h3>
              <div className="mt-2 flex items-center gap-4 text-sm">
                <span>
                  <span className="font-bold text-gold">₹{l.avgRent}</span>
                  <span className="text-white/70">/sq.ft/mo</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-success/90 px-2 py-0.5 text-xs font-semibold">
                  <TbTrendingUp className="size-3" /> {l.growth}% YoY
                </span>
              </div>
            </Link>
          ))}
        </Reveal>
      </section>

      {/* Projects */}
      {projects.length > 0 && (
        <section id="projects" className="container-page scroll-mt-24 pt-24">
          <Reveal>
            <SectionHeading
              eyebrow="New & upcoming"
              title="Commercial projects by top developers"
              description="Business parks and towers with units from 800 to 50,000 sq.ft."
            />
          </Reveal>
          <Reveal stagger className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {projects.map((p) => (
              <Link
                key={p.id}
                href={`/search?city=${encodeURIComponent(p.city)}&q=${encodeURIComponent(p.name)}`}
                className="group overflow-hidden rounded-3xl border bg-card transition-all duration-500 hover:-translate-y-1 hover:border-brand/50 hover:shadow-2xl hover:shadow-brand/15"
              >
                <div className="relative aspect-[16/10] overflow-hidden">
                  <PropertyImage
                    src={p.image}
                    alt={p.name}
                    className="size-full transition-transform duration-700 group-hover:scale-110"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-onyx/50 via-transparent to-transparent" />
                  <span className="absolute top-3 left-3 rounded-full bg-brand gilt px-3 py-1 text-[0.7rem] font-bold tracking-wide uppercase shadow-md">
                    {p.stage}
                  </span>
                </div>
                <div className="p-5">
                  <p className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
                    <TbBuilding className="size-3.5" /> {p.developer}
                    <TbRosetteDiscountCheck className="size-3.5 text-success" />
                  </p>
                  <h3 className="mt-1 text-lg font-bold">{p.name}</h3>
                  <p className="text-sm text-muted-foreground">
                    {p.locality}, {p.city}
                  </p>
                  {p.units && <p className="mt-3 text-sm">{p.units}</p>}
                  <div className="mt-4 flex items-center justify-between border-t pt-4">
                    <span className="text-sm text-muted-foreground">
                      {p.priceFrom ? (
                        <>
                          Starting{" "}
                          <span className="text-base font-bold text-foreground">
                            {formatINR(p.priceFrom)}
                          </span>
                        </>
                      ) : (
                        "Price on request"
                      )}
                    </span>
                    <span className="flex size-8 items-center justify-center rounded-full bg-brand-soft text-brand-ink transition-all duration-300 group-hover:bg-brand group-hover:text-brand-foreground">
                      <TbArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </Reveal>
        </section>
      )}

      {/* Fresh listings */}
      {recent.length > 0 && (
        <section className="container-page pt-24">
          <Reveal>
            <SectionHeading
              eyebrow="Just listed"
              title="Fresh on NOETIQ Exchange"
              href="/search?sort=newest"
            />
          </Reveal>
          <Reveal
            stagger
            className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4"
          >
            {recent.map((p) => (
              <PropertyCard
                key={p.id}
                property={p}
                className="hover:border-brand/50 hover:shadow-brand/15"
              />
            ))}
          </Reveal>
        </section>
      )}

      {/* How it works */}
      <section className="relative isolate mt-24 overflow-hidden bg-champagne py-24">
        <div
          aria-hidden
          className="absolute -top-32 left-1/2 -z-10 h-64 w-[50rem] -translate-x-1/2 rounded-full bg-brand/20 blur-[100px]"
        />
        <div
          aria-hidden
          className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand/60 to-transparent"
        />

        <div className="container-page">
          <Reveal>
            <SectionHeading
              align="center"
              eyebrow="How it works"
              title="From search to site visit in four steps"
            />
          </Reveal>
          <div className="relative mt-12">
            {/* The thread that ties the steps together, behind the medallions. */}
            <div
              aria-hidden
              className="absolute top-8 right-[12.5%] left-[12.5%] hidden h-px bg-gradient-to-r from-brand/0 via-brand to-brand/0 lg:block"
            />
            <Reveal
              as="ol"
              stagger
              className="relative grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6"
            >
              {STEPS.map((s, i) => (
                <li
                  key={s.title}
                  className="group flex flex-col items-center text-center"
                >
                  <span className="relative flex size-16 items-center justify-center rounded-full bg-brand gilt shadow-lg ring-8 shadow-brand/30 ring-champagne transition-transform duration-500 group-hover:-translate-y-1 group-hover:rotate-[8deg]">
                    <s.icon className="size-7" />
                    <span className="absolute -top-1 -right-1 flex size-6 items-center justify-center rounded-full bg-onyx text-[0.65rem] font-bold text-gold ring-2 ring-champagne">
                      {i + 1}
                    </span>
                  </span>
                  <p className="mt-6 text-[0.7rem] font-bold tracking-[0.2em] text-brand-ink uppercase">
                    Step 0{i + 1}
                  </p>
                  <h3 className="mt-1.5 text-lg font-bold">{s.title}</h3>
                  <p className="mt-2 max-w-64 text-sm text-muted-foreground">
                    {s.body}
                  </p>
                </li>
              ))}
            </Reveal>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="container-page pt-24">
        <Reveal stagger className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="group relative isolate overflow-hidden rounded-3xl bg-onyx p-8 text-white ring-1 ring-gold/20 sm:p-10">
            <GoldGlow className="-right-24 -bottom-24 -z-10 size-72 transition-transform duration-700 group-hover:scale-125" />
            <div aria-hidden className="absolute inset-0 -z-10 gold-grid" />
            <span className="flex size-14 items-center justify-center rounded-2xl bg-brand gilt shadow-lg shadow-gold/20 motion-safe:animate-float">
              <TbBookmark className="size-7" />
            </span>
            <h3 className="mt-5 text-2xl font-bold sm:text-3xl">
              Never miss the right property
            </h3>
            <p className="mt-2 max-w-md text-white/65">
              Create a free buyer account to save searches, shortlist properties
              and track every enquiry and site visit.
            </p>
            <Link
              href="/register"
              className="mt-7 inline-flex h-12 items-center gap-2 rounded-full bg-brand gilt px-7 font-semibold shadow-lg shadow-gold/25 hover:bg-brand/90 active:scale-[0.98]"
            >
              Create free account{" "}
              <TbArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
          <div className="group relative isolate overflow-hidden rounded-3xl bg-brand gilt p-8 sm:p-10">
            <div
              aria-hidden
              className="absolute -top-16 -right-16 -z-10 size-56 rounded-full border-[28px] border-white/20 transition-transform duration-700 group-hover:scale-110"
            />
            <div
              aria-hidden
              className="absolute -right-6 -bottom-20 -z-10 size-40 rounded-full border-[18px] border-white/15"
            />
            <span className="flex size-14 items-center justify-center rounded-2xl bg-onyx text-gold shadow-lg motion-safe:animate-float motion-safe:[animation-delay:1.2s]">
              <TbUsers className="size-7" />
            </span>
            <h3 className="mt-5 text-2xl font-bold sm:text-3xl">
              Own or broker commercial property?
            </h3>
            <p className="mt-2 max-w-md opacity-80">
              List with NOETIQ Exchange and reach thousands of verified
              corporate occupiers and investors every month.
            </p>
            <a
              href={
                process.env.NEXT_PUBLIC_SELLER_URL ?? "http://localhost:5173"
              }
              className="mt-7 inline-flex h-12 items-center gap-2 rounded-full bg-onyx px-7 font-semibold text-gold shadow-lg transition-colors hover:bg-onyx/90 active:scale-[0.98]"
            >
              Post your property free{" "}
              <TbArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </a>
          </div>
        </Reveal>
      </section>
    </>
  )
}
