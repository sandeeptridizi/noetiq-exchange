import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { BuyerCard, BuyerPageHeader } from '@/components/buyer-ui'
import { ShieldIcon } from '@/components/icons'
import { findBySlug } from '@/lib/payload'
import { formatIndianNumber, formatINR } from '@/lib/india'
import type { Media } from '@/payload-types'

export default async function BuyerPropertyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const listing = await findBySlug('listings', slug, { depth: 1 })
  if (!listing) notFound()
  const images = (listing.images ?? []).filter(
    (image): image is Media => typeof image === 'object' && Boolean(image.url),
  )
  const videos = (listing.videos ?? []).filter(
    (video): video is Media => typeof video === 'object' && Boolean(video.url),
  )
  const documents = (listing.documents ?? []).filter(
    (document): document is Media => typeof document === 'object' && Boolean(document.url),
  )

  return (
    <>
      <BuyerPageHeader
        eyebrow={`${listing.propertyType} · ${listing.city}`}
        title={listing.title}
        copy={listing.address}
        action={{ label: 'Back to explore', href: '/buyer/explore' }}
      />
      <div className="grid gap-4 md:grid-cols-2">
        <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-[#E5EBEE] md:col-span-2">
          {images[0]?.url ? (
            <Image
              src={images[0].url}
              alt={images[0].alt || listing.title}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 75vw"
              className="object-cover"
            />
          ) : (
            <div className="grid h-full place-items-center text-sm font-semibold text-[#7B8793]">
              Property imagery will appear when supplied by the seller.
            </div>
          )}
        </div>
        {images.slice(1, 3).map((image) => (
          <div
            key={image.id}
            className="relative aspect-[16/9] overflow-hidden rounded-2xl bg-[#E5EBEE]"
          >
            <Image
              src={image.url!}
              alt={image.alt || `${listing.title} property view`}
              fill
              sizes="(max-width: 768px) 100vw, 38vw"
              className="object-cover"
            />
          </div>
        ))}
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.3fr_.7fr]">
        <div className="space-y-6">
          <BuyerCard title="Property overview" subtitle="Verified listing information">
            <p className="text-3xl font-semibold tracking-[-.03em]">{formatINR(listing.price)}</p>
            <div className="mt-6 grid grid-cols-2 gap-4 border-y border-[#EDF0F2] py-5 sm:grid-cols-4">
              {[
                ['Bedrooms', listing.bedrooms],
                ['Bathrooms', listing.bathrooms],
                ['Area', `${formatIndianNumber(listing.areaSqFt)} sq ft`],
                ['Category', listing.propertyType],
              ].map(([label, value]) => (
                <div key={label}>
                  <p className="text-[10px] font-bold uppercase tracking-[.12em] text-[#84909B]">
                    {label}
                  </p>
                  <p className="mt-1 text-sm font-semibold">{value}</p>
                </div>
              ))}
            </div>
            <p className="mt-6 whitespace-pre-line text-sm leading-7 text-[#5F6D7A]">
              {listing.description}
            </p>
          </BuyerCard>
          <BuyerCard title="Videos & documents" subtitle="Seller-supplied due-diligence materials">
            {videos.length || documents.length ? (
              <div className="space-y-6">
                {videos.length > 0 && (
                  <div className="grid gap-4 md:grid-cols-2">
                    {videos.map((video) => (
                      <figure key={video.id}>
                        <video
                          controls
                          preload="metadata"
                          className="aspect-video w-full rounded-xl bg-[#14283F]"
                        >
                          <source src={video.url!} type={video.mimeType ?? 'video/mp4'} />
                          Your browser does not support embedded video.
                        </video>
                        <figcaption className="mt-2 text-xs text-[#758290]">{video.alt}</figcaption>
                      </figure>
                    ))}
                  </div>
                )}
                {documents.length > 0 && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {documents.map((document) => (
                      <a
                        key={document.id}
                        href={document.url!}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-xl border border-[#DCE2E7] px-4 py-3 text-sm font-semibold text-[#167D83]"
                      >
                        {document.alt}
                        <span className="mt-1 block text-xs font-normal text-[#84909B]">
                          Open PDF document
                        </span>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm leading-6 text-[#758290]">
                Video tours, floor plans, and supporting documents will appear here when supplied by
                the seller.
              </p>
            )}
          </BuyerCard>
        </div>
        <div className="space-y-6">
          <BuyerCard title="Verified seller" subtitle="Marketplace participant">
            <div className="flex gap-4">
              <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#167D83]/10 text-[#167D83]">
                <ShieldIcon className="size-5" />
              </div>
              <div>
                <p className="font-semibold">Verified marketplace seller</p>
                <p className="mt-1 text-xs leading-5 text-[#7B8793]">
                  Seller contact details stay private until you start a qualified enquiry.
                </p>
              </div>
            </div>
          </BuyerCard>
          <BuyerCard title="Interested in this property?" subtitle="Start a private conversation">
            <p className="text-sm leading-6 text-[#687684]">
              Ask about availability, documents, commercial terms, or a site visit.
            </p>
            <Link
              href="/buyer/enquiries"
              className="mt-5 inline-flex w-full justify-center rounded-full bg-[#167D83] px-5 py-3 text-sm font-semibold text-white"
            >
              View my enquiries
            </Link>
            <p className="mt-3 text-center text-xs text-[#84909B]">
              New enquiry submission will be enabled with a validated buyer action.
            </p>
          </BuyerCard>
        </div>
      </div>
    </>
  )
}
