import { cache } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import {
  TbRosetteDiscountCheck,
  TbCalendar,
  TbCar,
  TbCheck,
  TbEye,
  TbInfoCircle,
  TbKey,
  TbStack2,
  TbLock,
  TbMapPin,
  TbRuler2,
  TbShieldCheck,
  TbSofa,
  TbTrendingUp,
  TbWallet,
  TbClock,
  TbHash,
} from "react-icons/tb"
import type { IconType } from "react-icons"

import { CompareChip, RecordView, ShareButton } from "@/components/property/detail-client"
import { EnquiryForm } from "@/components/property/enquiry-form"
import { Gallery } from "@/components/property/gallery"
import { PropertyCard } from "@/components/property/property-card"
import { ShortlistButton } from "@/components/property/property-actions"
import { SiteVisitButton } from "@/components/property/site-visit-dialog"
import { GoldTick } from "@/components/site/gold"
import { PageHero } from "@/components/site/page-hero"
import { SectionHeading } from "@/components/site/section-heading"
import { getProperty, getSimilar } from "@/lib/api"
import {
  CATEGORY_LABELS,
  TRANSACTION_LABELS,
  formatArea,
  formatDate,
  formatINR,
  formatPrice,
  pricePerSqft,
  timeAgo,
} from "@/lib/format"

type Params = { params: Promise<{ id: string }> }

/** One API call per request, shared by the metadata and the page. */
const loadProperty = cache(getProperty)

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const p = await loadProperty((await params).id)
  if (!p) return { title: "Property not found" }
  return {
    title: `${p.title} · ${formatPrice(p)}`,
    description: p.description.slice(0, 160),
  }
}

export default async function PropertyPage({ params }: Params) {
  const { id } = await params
  const p = await loadProperty(id)
  if (!p) notFound()
  const similar = await getSimilar(p.id).catch(() => [])
  const seller = p.poster.company ?? p.poster.name

  const specs: { icon: IconType; label: string; value: string }[] = [
    { icon: TbRuler2, label: "Super built-up area", value: formatArea(p.areaSqft) },
    { icon: TbRuler2, label: "Carpet area", value: p.carpetSqft ? formatArea(p.carpetSqft) : "—" },
    { icon: TbSofa, label: "Furnishing", value: p.furnishing },
    { icon: TbKey, label: "Possession", value: p.possessionDate ? `${p.possession} · ${formatDate(p.possessionDate, { month: "short", year: "numeric" })}` : p.possession },
    { icon: TbStack2, label: "Floor", value: p.floor ? (p.totalFloors ? `${p.floor} of ${p.totalFloors}` : p.floor) : "—" },
    { icon: TbCar, label: "Parking", value: p.parking ? `${p.parking} slots` : "—" },
    { icon: TbCalendar, label: "Property age", value: p.ageYears ? `${p.ageYears} years` : "New" },
    { icon: TbWallet, label: "Maintenance", value: p.maintenancePerSqft ? `₹${p.maintenancePerSqft}/sq.ft/mo` : "—" },
  ]
  if (p.transaction !== "buy") {
    specs.push(
      { icon: TbLock, label: "Lock-in period", value: p.lockInMonths ? `${p.lockInMonths} months` : "—" },
      { icon: TbWallet, label: "Security deposit", value: p.securityDepositMonths ? `${p.securityDepositMonths} months' rent` : "—" }
    )
  }

  return (
    <>
      <RecordView id={p.id} />

      <PageHero
        overlap
        crumbs={[
          { label: "Home", href: "/" },
          { label: p.city, href: `/search?city=${encodeURIComponent(p.city)}` },
          { label: CATEGORY_LABELS[p.category], href: `/search?city=${encodeURIComponent(p.city)}&type=${p.category}` },
          { label: p.code },
        ]}
        eyebrow={`${CATEGORY_LABELS[p.category]} · ${p.locality}`}
        title={p.title}
        description={
          <p className="flex items-start gap-2 text-base">
            <TbMapPin className="mt-1 size-4 shrink-0 text-gold" /> {p.address}
          </p>
        }
        aside={
          <div className="rounded-2xl border border-gold/25 bg-white/[0.04] px-5 py-4 backdrop-blur-md lg:min-w-64 lg:text-right">
            <p className="text-[0.7rem] font-bold tracking-[0.2em] text-gold/80 uppercase">
              {p.transaction === "buy" ? "Asking price" : "Monthly rent"}
            </p>
            <p className="mt-1 font-heading text-3xl font-extrabold sm:text-4xl">
              <span className="text-gilt">{formatPrice(p)}</span>
            </p>
            <p className="mt-0.5 text-sm text-white/60">{pricePerSqft(p)}</p>
          </div>
        }
      >
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span className="rounded-full bg-brand gilt px-3 py-1.5 tracking-wide uppercase">{TRANSACTION_LABELS[p.transaction]}</span>
          {p.verified && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/10 px-3 py-1.5 text-emerald-300 ring-1 ring-emerald-300/25">
              <TbShieldCheck className="size-3.5" /> NOETIQ verified
            </span>
          )}
          {p.preLeased && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gold/10 px-3 py-1.5 text-gold ring-1 ring-gold/30">
              <TbTrendingUp className="size-3.5" /> Pre-leased · {p.preLeased.roi}% yield
            </span>
          )}
          <span className="inline-flex items-center gap-4 text-white/55 sm:ml-3">
            <span className="flex items-center gap-1.5"><TbEye className="size-3.5 text-gold/80" /> {p.views.toLocaleString("en-IN")} views</span>
            <span className="flex items-center gap-1.5"><TbClock className="size-3.5 text-gold/80" /> Posted {timeAgo(p.postedOn)}</span>
          </span>
        </div>
      </PageHero>

      {/* Photos and the contact card are pulled up over the hero. */}
      <div className="relative container-page -mt-20 sm:-mt-24">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_23rem]">
          <div className="min-w-0 space-y-6">
            <div className="rounded-[1.75rem] bg-card p-2 shadow-2xl ring-1 shadow-black/15 ring-gold/25">
              <Gallery images={p.images} title={p.title} />
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <ShortlistButton id={p.id} withLabel />
              <CompareChip id={p.id} />
              <ShareButton title={p.title} />
              <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1.5 font-mono text-xs text-muted-foreground">
                <TbHash className="size-3.5 text-brand-ink" /> {p.code}
              </span>
            </div>

            {!p.available && (
              <p className="flex items-center gap-2 rounded-2xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm font-medium">
                <TbInfoCircle className="size-4.5 shrink-0" />
                This property is no longer available. Browse similar options below.
              </p>
            )}

            {/* Key facts, on onyx with gilt figures like the home page's stats */}
            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-gold/20 ring-1 ring-gold/20 sm:grid-cols-4">
              {[
                { label: "Price", value: formatPrice(p) },
                { label: "Super area", value: formatArea(p.areaSqft) },
                { label: "Type", value: CATEGORY_LABELS[p.category] },
                { label: "Status", value: p.possession },
              ].map((f) => (
                <div key={f.label} className="bg-onyx px-4 py-4 sm:px-5">
                  <dt className="text-[0.7rem] font-semibold tracking-[0.16em] text-white/55 uppercase">{f.label}</dt>
                  <dd className="mt-1 font-heading text-lg font-bold sm:text-xl">
                    <span className="text-gilt">{f.value}</span>
                  </dd>
                </div>
              ))}
            </dl>

            {p.preLeased && (
              <section className="relative isolate overflow-hidden rounded-3xl bg-onyx p-5 text-white ring-1 ring-gold/20 sm:p-7">
                <div aria-hidden className="absolute inset-0 -z-10 gold-grid opacity-60" />
                <div aria-hidden className="absolute -top-24 -right-24 -z-10 size-72 rounded-full bg-gold/15 blur-[90px]" />
                <h2 className="mb-5 flex items-center gap-3 text-lg font-bold">
                  <span aria-hidden className="flex items-center">
                    <span className="h-px w-5 bg-gradient-to-r from-transparent to-gold" />
                    <span className="size-1.5 rotate-45 bg-gold" />
                  </span>
                  Investment snapshot
                </h2>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <Stat label="Rental yield" value={`${p.preLeased.roi}%`} accent />
                  <Stat label="Monthly rent" value={formatINR(p.preLeased.monthlyRent)} />
                  <Stat label="Lease term" value={`${p.preLeased.leaseYears} years`} />
                  <Stat label="Lock-in" value={`${p.preLeased.lockInYears} years`} />
                </div>
                <p className="mt-5 border-t border-gold/15 pt-4 text-sm text-white/70">
                  <span className="font-semibold text-gold">Tenant:</span> {p.preLeased.tenant} · Annual rent{" "}
                  {formatINR(p.preLeased.monthlyRent * 12)} on a {formatPrice(p)} ticket.
                </p>
              </section>
            )}

            <Panel title="Property overview">
              <dl className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2">
                {specs.map((s) => (
                  <div key={s.label} className="flex items-start gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-ink ring-1 ring-brand/20">
                      <s.icon className="size-4.5" />
                    </span>
                    <div>
                      <dt className="text-xs text-muted-foreground">{s.label}</dt>
                      <dd className="font-semibold">{s.value}</dd>
                    </div>
                  </div>
                ))}
              </dl>
            </Panel>

            {p.highlights.length > 0 && (
              <Panel title="Highlights">
                <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {p.highlights.map((h) => (
                    <li key={h} className="relative overflow-hidden rounded-2xl border border-brand/25 bg-champagne p-4 pl-5 text-sm font-semibold">
                      <span aria-hidden className="absolute inset-y-3 left-0 w-1 rounded-r-full bg-(image:--gilt)" />
                      {h}
                    </li>
                  ))}
                </ul>
              </Panel>
            )}

            <Panel title="About this property">
              <p className="leading-relaxed text-muted-foreground">{p.description}</p>
              {p.projectName && (
                <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-brand-soft px-3.5 py-1.5 text-sm">
                  <span className="text-muted-foreground">Project</span>
                  <span className="font-semibold text-brand-ink">{p.projectName}</span>
                </p>
              )}
            </Panel>

            {p.amenities.length > 0 && (
              <Panel title="Amenities">
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {p.amenities.map((a) => (
                    <li key={a} className="flex items-center gap-2.5 rounded-xl border bg-background px-3 py-2.5 text-sm">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand gilt">
                        <TbCheck className="size-3.5" />
                      </span>
                      {a}
                    </li>
                  ))}
                </ul>
              </Panel>
            )}

            <Panel title="Location">
              <div className="grid grid-cols-1 gap-5 md:grid-cols-[1fr_16rem]">
                <div className="relative isolate flex min-h-52 items-center justify-center overflow-hidden rounded-2xl bg-onyx">
                  <div aria-hidden className="absolute inset-0 -z-10 gold-grid opacity-80" />
                  <svg className="absolute inset-0 -z-10 size-full" aria-hidden>
                    <path d="M0 150 Q 120 90 240 130 T 600 100" stroke="var(--gold)" strokeWidth="5" fill="none" opacity="0.45" />
                    <path d="M80 0 Q 140 120 260 260" stroke="var(--gold)" strokeWidth="2" fill="none" opacity="0.25" />
                  </svg>
                  <div className="relative flex flex-col items-center">
                    <span className="relative flex size-12 items-center justify-center rounded-full bg-brand gilt shadow-xl ring-8 ring-gold/20">
                      <span className="absolute inset-0 rounded-full bg-gold/40 motion-safe:animate-ping" />
                      <TbMapPin className="relative size-6" />
                    </span>
                    <span className="mt-3 rounded-full bg-white/10 px-3.5 py-1 text-xs font-semibold text-white ring-1 ring-gold/30 backdrop-blur">
                      {p.locality}, {p.city}
                    </span>
                  </div>
                </div>
                <dl className="space-y-2">
                  {[
                    { label: "Address", value: p.address },
                    { label: "Landmark", value: p.landmark },
                    { label: "Locality", value: `${p.locality}, ${p.city}` },
                  ]
                    .filter((row) => row.value)
                    .map((row) => (
                      <div key={row.label} className="rounded-xl border bg-background p-3">
                        <dt className="text-[0.7rem] font-semibold tracking-wider text-brand-ink uppercase">{row.label}</dt>
                        <dd className="mt-0.5 text-sm font-medium">{row.value}</dd>
                      </div>
                    ))}
                </dl>
              </div>
            </Panel>
          </div>

          {/* Contact sidebar */}
          <aside id="contact" className="scroll-mt-24">
            <div className="sticky top-24 space-y-4">
              <div className="overflow-hidden rounded-3xl border bg-card shadow-2xl shadow-black/10">
                <div className="relative isolate overflow-hidden bg-onyx p-5 text-white">
                  <div aria-hidden className="absolute inset-0 -z-10 gold-grid opacity-60" />
                  <div aria-hidden className="absolute -top-16 -right-16 -z-10 size-48 rounded-full bg-gold/20 blur-3xl" />
                  <div className="flex items-center gap-3">
                    <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand gilt text-lg font-extrabold shadow-lg shadow-gold/20">
                      {seller.slice(0, 1)}
                    </span>
                    <div className="min-w-0">
                      <p className="flex items-center gap-1 truncate font-semibold">
                        {seller}
                        {p.poster.verified && <TbRosetteDiscountCheck className="size-4 shrink-0 text-emerald-300" />}
                      </p>
                      <p className="text-xs text-white/60">
                        {p.poster.type}
                        {p.poster.company ? ` · ${p.poster.name}` : ""}
                      </p>
                    </div>
                  </div>
                  <dl className="mt-4 grid grid-cols-3 gap-px overflow-hidden rounded-xl bg-gold/20 text-center text-xs">
                    {[
                      { label: "Listings", value: String(p.poster.activeListings) },
                      { label: "Response", value: p.poster.responseRate == null ? "New" : `${p.poster.responseRate}%` },
                      { label: "Since", value: String(new Date(p.poster.memberSince).getFullYear()) },
                    ].map((s) => (
                      <div key={s.label} className="flex flex-col-reverse bg-onyx/95 py-2.5">
                        <dt className="text-white/55">{s.label}</dt>
                        <dd className="font-heading text-base font-bold"><span className="text-gilt">{s.value}</span></dd>
                      </div>
                    ))}
                  </dl>
                </div>
                <div className="p-5">
                  {p.available ? (
                    <>
                      <h2 className="mb-4 flex items-center gap-2.5 font-bold">
                        <GoldTick /> Contact {p.poster.type.toLowerCase()}
                      </h2>
                      <EnquiryForm property={p} />
                    </>
                  ) : (
                    <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">
                      This listing is closed to new enquiries.
                    </p>
                  )}
                </div>
              </div>
              {p.available && <SiteVisitButton property={p} className="bg-card" />}
            </div>
          </aside>
        </div>

        {similar.length > 0 && (
          <section className="pt-20">
            <SectionHeading
              eyebrow="You may also like"
              title="Similar properties"
              description={`More ${CATEGORY_LABELS[p.category].toLowerCase()} options you might like`}
              href={`/search?type=${p.category}`}
            />
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {similar.map((s) => (
                <PropertyCard key={s.id} property={s} />
              ))}
            </div>
          </section>
        )}
      </div>
    </>
  )
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border bg-card p-5 shadow-xs sm:p-7">
      <h2 className="mb-5 flex items-center gap-3 text-lg font-bold">
        <GoldTick />
        {title}
      </h2>
      {children}
    </section>
  )
}

/** A figure in the onyx investment panel. */
function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div
      className={
        accent
          ? "rounded-xl bg-emerald-400/10 p-4 ring-1 ring-emerald-300/20 ring-inset"
          : "rounded-xl bg-white/5 p-4 ring-1 ring-white/5 ring-inset"
      }
    >
      <p className={accent ? "text-xs text-emerald-50/80" : "text-xs text-white/60"}>{label}</p>
      <p className={accent ? "mt-0.5 text-xl font-extrabold text-emerald-300" : "mt-0.5 text-xl font-extrabold"}>{value}</p>
    </div>
  )
}
