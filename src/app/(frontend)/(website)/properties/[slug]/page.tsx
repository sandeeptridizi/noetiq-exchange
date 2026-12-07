import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { PublicCTA } from '@/components/public-site'
import { getPublicListingBySlug, getPublicListings } from '@/lib/public-content'
import { formatIndianNumber, formatINR } from '@/lib/india'
import type { Media } from '@/payload-types'

export const dynamic = 'force-static'
export const dynamicParams = true

export async function generateStaticParams() {
  const listings = await getPublicListings()
  return listings.length
    ? listings.map((listing) => ({ slug: listing.slug }))
    : [{ slug: '__no-properties__' }]
}

export default async function PublicPropertyPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const listing = await getPublicListingBySlug(slug)
  if (!listing) notFound()
  const images = (listing.images ?? []).filter(
    (image): image is Media => typeof image === 'object' && Boolean(image.url),
  )

  const highlights = [
    ['Total area', `${formatIndianNumber(listing.areaSqFt)} sq ft`],
    ['Availability', listing.availability || 'Contact seller'],
    ['Condition', listing.condition || 'Not specified'],
    ['Furnishing', listing.furnishingStatus || 'Not specified'],
    ['Parking', listing.parkingAvailable ? `${listing.parkingSpaces || 0} spaces` : 'Not listed'],
    ['Washrooms', String(listing.washrooms ?? listing.bathrooms)],
  ]

  return (
    <>
      <section className="bg-[#F4F6F8] px-6 py-10 lg:px-12">
        <div className="mx-auto max-w-[1344px]">
          <Link href="/buy" className="text-xs font-semibold text-[#167D83]">
            ← Back to properties
          </Link>
          <div className="mt-6 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#167D83]">
                {listing.city} · {listing.propertyType} · {listing.listingType || 'Sale'}
              </p>
              <h1 className="mt-3 max-w-4xl font-serif text-4xl leading-tight sm:text-5xl">
                {listing.title}
              </h1>
              <p className="mt-4 text-sm text-[#687684]">{listing.address}</p>
            </div>
            <p className="font-serif text-3xl text-[#14283F]">{formatINR(listing.price)}</p>
          </div>
        </div>
      </section>
      <section className="px-6 py-8 lg:px-12">
        <div className="mx-auto grid max-w-[1344px] gap-4 md:grid-cols-2">
          <div className="relative aspect-[16/10] overflow-hidden rounded-3xl bg-[#14283F] md:col-span-2">
            {images[0]?.url ? (
              <Image
                src={images[0].url}
                alt={images[0].alt || listing.title}
                fill
                priority
                sizes="100vw"
                className="object-cover"
              />
            ) : (
              <div className="absolute inset-0 bg-[linear-gradient(135deg,#167D83,#14283F_70%,#D2B477)]" />
            )}
          </div>
          {images.slice(1, 3).map((image) => (
            <div key={image.id} className="relative aspect-[16/9] overflow-hidden rounded-2xl">
              <Image
                src={image.url!}
                alt={image.alt || `${listing.title} property view`}
                fill
                sizes="(max-width: 768px) 100vw, 50vw"
                className="object-cover"
              />
            </div>
          ))}
        </div>
      </section>
      <section className="px-6 pb-20 pt-8 lg:px-12">
        <div className="mx-auto grid max-w-[1344px] gap-8 lg:grid-cols-[1fr_360px]">
          <div className="space-y-6">
            <div className="rounded-3xl border border-[#E5E9EC] bg-white p-7 sm:p-9">
              <h2 className="font-serif text-3xl">Property overview</h2>
              <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {highlights.map(([label, value]) => (
                  <div key={label} className="rounded-2xl bg-[#F4F6F8] p-4">
                    <p className="text-[10px] font-bold uppercase tracking-[.13em] text-[#84909B]">
                      {label}
                    </p>
                    <p className="mt-2 text-sm font-semibold">{value}</p>
                  </div>
                ))}
              </div>
              <p className="mt-8 whitespace-pre-line text-sm leading-8 text-[#5F6D7A]">
                {listing.description}
              </p>
            </div>
            {(listing.amenities?.length ?? 0) > 0 && (
              <div className="rounded-3xl border border-[#E5E9EC] bg-white p-7 sm:p-9">
                <h2 className="font-serif text-3xl">Amenities</h2>
                <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {listing.amenities?.map((amenity) => (
                    <div key={amenity} className="rounded-xl bg-[#F4F6F8] px-4 py-3 text-sm">
                      {amenity}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
          <aside className="h-fit rounded-3xl bg-[#14283F] p-7 text-white lg:sticky lg:top-28">
            <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#D2B477]">
              Qualified enquiry
            </p>
            <h2 className="mt-3 font-serif text-3xl">Interested in this property?</h2>
            <p className="mt-4 text-sm leading-7 text-white/55">
              Sign in to start a private conversation about terms, documents, or a site visit.
            </p>
            <Link
              href="/login"
              className="mt-7 inline-flex w-full justify-center rounded-full bg-[#D2B477] px-5 py-3 text-sm font-semibold text-[#14283F]"
            >
              Log in to enquire
            </Link>
          </aside>
        </div>
      </section>
      <PublicCTA
        eyebrow="Own a commercial property?"
        title="Present it with the same clarity."
        copy="Create a seller account and submit a complete listing for marketplace review."
        label="List your property"
        href="/list-your-property"
      />
    </>
  )
}
