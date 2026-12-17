import { cache } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import {
  TbRosetteDiscountCheck,
  TbCalendar,
  TbCar,
  TbCheck,
  TbChevronRight,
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
} from "react-icons/tb"
import type { IconType } from "react-icons"

import { CompareChip, RecordView, ShareButton } from "@/components/property/detail-client"
import { EnquiryForm } from "@/components/property/enquiry-form"
import { Gallery } from "@/components/property/gallery"
import { PropertyCard } from "@/components/property/property-card"
import { ShortlistButton } from "@/components/property/property-actions"
import { SiteVisitButton } from "@/components/property/site-visit-dialog"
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
    <div className="container-page py-6 lg:py-8">
      <RecordView id={p.id} />

      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
        <Link href="/" className="hover:text-foreground">Home</Link>
        <TbChevronRight className="size-3" />
        <Link href={`/search?city=${encodeURIComponent(p.city)}`} className="hover:text-foreground">{p.city}</Link>
        <TbChevronRight className="size-3" />
        <Link href={`/search?city=${encodeURIComponent(p.city)}&type=${p.category}`} className="hover:text-foreground">
          {CATEGORY_LABELS[p.category]}
        </Link>
        <TbChevronRight className="size-3" />
        <span className="text-foreground">{p.code}</span>
      </nav>

      {/* Title row */}
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="rounded-full bg-primary px-2.5 py-1 text-primary-foreground uppercase">{TRANSACTION_LABELS[p.transaction]}</span>
            {p.verified && (
              <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2.5 py-1 text-success">
                <TbShieldCheck className="size-3.5" /> NOETIQ verified
              </span>
            )}
            {p.preLeased && (
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-1 text-brand-ink">
                <TbTrendingUp className="size-3.5" /> Pre-leased · {p.preLeased.roi}% yield
              </span>
            )}
          </div>
          <h1 className="mt-3 text-2xl leading-tight font-bold sm:text-3xl">{p.title}</h1>
          <p className="mt-2 flex items-center gap-1.5 text-muted-foreground">
            <TbMapPin className="size-4 shrink-0" /> {p.address}
          </p>
        </div>
        <div className="text-left sm:text-right">
          <p className="text-3xl font-extrabold">{formatPrice(p)}</p>
          <p className="text-sm text-muted-foreground">{pricePerSqft(p)}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <ShortlistButton id={p.id} withLabel />
        <CompareChip id={p.id} />
        <ShareButton title={p.title} />
        <span className="ml-auto flex items-center gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1"><TbEye className="size-3.5" /> {p.views.toLocaleString("en-IN")} views</span>
          <span>Posted {timeAgo(p.postedOn)}</span>
          <span className="font-mono">{p.code}</span>
        </span>
      </div>

      {!p.available && (
        <p className="mt-5 flex items-center gap-2 rounded-2xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm font-medium">
          <TbInfoCircle className="size-4.5 shrink-0" />
          This property is no longer available. Browse similar options below.
        </p>
      )}

      {/* Photos lead the left column; the contact card sits beside them and stays in view. */}
      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          <Gallery images={p.images} title={p.title} />

          {/* Key facts strip */}
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border bg-border sm:grid-cols-4">
            {[
              { label: "Price", value: formatPrice(p) },
              { label: "Super area", value: formatArea(p.areaSqft) },
              { label: "Type", value: CATEGORY_LABELS[p.category] },
              { label: "Status", value: p.possession },
            ].map((f) => (
              <div key={f.label} className="bg-card p-4">
                <p className="text-xs text-muted-foreground">{f.label}</p>
                <p className="mt-0.5 font-bold">{f.value}</p>
              </div>
            ))}
          </div>

          {p.preLeased && (
            <Panel title="Investment snapshot">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <Stat label="Rental yield" value={`${p.preLeased.roi}%`} accent />
                <Stat label="Monthly rent" value={formatINR(p.preLeased.monthlyRent)} />
                <Stat label="Lease term" value={`${p.preLeased.leaseYears} years`} />
                <Stat label="Lock-in" value={`${p.preLeased.lockInYears} years`} />
              </div>
              <p className="mt-4 rounded-xl bg-muted p-3 text-sm">
                <span className="font-semibold">Tenant:</span> {p.preLeased.tenant} · Annual rent{" "}
                {formatINR(p.preLeased.monthlyRent * 12)} on a {formatPrice(p)} ticket.
              </p>
            </Panel>
          )}

          <Panel title="Property overview">
            <dl className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2">
              {specs.map((s) => (
                <div key={s.label} className="flex items-start gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                    <s.icon className="size-4" />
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
                <li key={h} className="rounded-xl border border-brand/20 bg-brand-soft p-4 text-sm font-semibold">
                  {h}
                </li>
              ))}
            </ul>
          </Panel>
          )}

          <Panel title="About this property">
            <p className="leading-relaxed text-muted-foreground">{p.description}</p>
            {p.projectName && (
              <p className="mt-3 text-sm">
                <span className="text-muted-foreground">Project:</span>{" "}
                <span className="font-semibold">{p.projectName}</span>
              </p>
            )}
          </Panel>

          {p.amenities.length > 0 && (
          <Panel title="Amenities">
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {p.amenities.map((a) => (
                <li key={a} className="flex items-center gap-2 text-sm">
                  <span className="flex size-6 items-center justify-center rounded-full bg-success-soft text-success">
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
              <div className="relative flex min-h-48 items-center justify-center overflow-hidden rounded-2xl bg-[radial-gradient(circle_at_30%_30%,var(--secondary),var(--muted))]">
                <svg className="absolute inset-0 size-full opacity-40" aria-hidden>
                  <defs>
                    <pattern id="grid" width="28" height="28" patternUnits="userSpaceOnUse">
                      <path d="M28 0H0V28" fill="none" stroke="currentColor" strokeWidth="0.5" className="text-muted-foreground" />
                    </pattern>
                  </defs>
                  <rect width="100%" height="100%" fill="url(#grid)" />
                  <path d="M0 140 Q 120 90 240 130 T 600 100" stroke="var(--brand)" strokeWidth="6" fill="none" opacity="0.5" />
                </svg>
                <div className="relative flex flex-col items-center">
                  <span className="flex size-12 items-center justify-center rounded-full bg-brand text-brand-foreground shadow-xl ring-8 ring-brand/20">
                    <TbMapPin className="size-6" />
                  </span>
                  <span className="mt-2 rounded-full bg-card px-3 py-1 text-xs font-semibold shadow">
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
                    <div key={row.label} className="rounded-xl border p-3">
                      <dt className="text-xs text-muted-foreground">{row.label}</dt>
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
            <div className="rounded-2xl border bg-card p-5 shadow-lg shadow-primary/5">
              <div className="flex items-center gap-3 border-b pb-4">
                <span className="flex size-12 items-center justify-center rounded-2xl bg-primary text-lg font-bold text-primary-foreground">
                  {(p.poster.company ?? p.poster.name).slice(0, 1)}
                </span>
                <div className="min-w-0">
                  <p className="flex items-center gap-1 truncate font-semibold">
                    {p.poster.company ?? p.poster.name}
                    {p.poster.verified && <TbRosetteDiscountCheck className="size-4 shrink-0 text-success" />}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {p.poster.type}
                    {p.poster.company ? ` · ${p.poster.name}` : ""}
                  </p>
                </div>
              </div>
              <dl className="grid grid-cols-3 gap-2 py-4 text-center text-xs">
                <div>
                  <dd className="text-base font-bold">{p.poster.activeListings}</dd>
                  <dt className="text-muted-foreground">Listings</dt>
                </div>
                <div>
                  <dd className="text-base font-bold">{p.poster.responseRate == null ? "New" : `${p.poster.responseRate}%`}</dd>
                  <dt className="text-muted-foreground">Response</dt>
                </div>
                <div>
                  <dd className="text-base font-bold">{new Date(p.poster.memberSince).getFullYear()}</dd>
                  <dt className="text-muted-foreground">Since</dt>
                </div>
              </dl>
              {p.available ? (
                <>
                  <h2 className="mb-3 font-bold">Contact {p.poster.type.toLowerCase()}</h2>
                  <EnquiryForm property={p} />
                </>
              ) : (
                <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">
                  This listing is closed to new enquiries.
                </p>
              )}
            </div>
            {p.available && <SiteVisitButton property={p} className="bg-card" />}
          </div>
        </aside>
      </div>

      {similar.length > 0 && (
        <section className="pt-16">
          <SectionHeading title="Similar properties" description={`More ${CATEGORY_LABELS[p.category].toLowerCase()} options you might like`} href={`/search?type=${p.category}`} />
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {similar.map((s) => (
              <PropertyCard key={s.id} property={s} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border bg-card p-5 sm:p-6">
      <h2 className="mb-4 text-lg font-bold">{title}</h2>
      {children}
    </section>
  )
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className={accent ? "rounded-xl bg-success-soft p-4" : "rounded-xl bg-muted p-4"}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={accent ? "text-xl font-extrabold text-success" : "text-xl font-extrabold"}>{value}</p>
    </div>
  )
}
