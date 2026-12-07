import type { ReactNode } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import type { Listing, Media } from '@/payload-types'
import { formatIndianNumber, formatINR } from '@/lib/india'
import { ArrowIcon, BuildingIcon } from './icons'

export function BuyerPageHeader({
  eyebrow,
  title,
  copy,
  action,
}: {
  eyebrow: string
  title: string
  copy: string
  action?: { label: string; href: string }
}) {
  return (
    <div className="mb-7 flex flex-col justify-between gap-5 md:flex-row md:items-end">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[.18em] text-[#167D83]">{eyebrow}</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-[-.03em] text-[#14283F]">{title}</h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#758290]">{copy}</p>
      </div>
      {action && (
        <Link
          href={action.href}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#167D83] px-5 py-3 text-sm font-semibold text-white"
        >
          {action.label}
          <ArrowIcon className="size-4" />
        </Link>
      )}
    </div>
  )
}

export function BuyerCard({
  title,
  subtitle,
  action,
  children,
  className = '',
}: {
  title: string
  subtitle?: string
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section
      className={`overflow-hidden rounded-2xl border border-[#E5E9EC] bg-white shadow-[0_1px_2px_rgba(20,40,63,.03)] ${className}`}
    >
      <div className="flex items-center justify-between gap-4 border-b border-[#F0F2F4] px-5 py-4.5 sm:px-6">
        <div>
          <h3 className="text-base font-semibold">{title}</h3>
          {subtitle && <p className="mt-1 text-xs text-[#7B8793]">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div className="p-5 sm:p-6">{children}</div>
    </section>
  )
}

export function PropertyCard({ listing }: { listing: Listing }) {
  const firstImage = listing.images?.find(
    (image): image is Media => typeof image === 'object' && Boolean(image.url),
  )

  return (
    <article className="group overflow-hidden rounded-2xl border border-[#E1E7EB] bg-white">
      <div className="relative aspect-[4/3] overflow-hidden bg-[#E9EEF1]">
        {firstImage?.url ? (
          <Image
            src={firstImage.url}
            alt={firstImage.alt || listing.title}
            fill
            sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
            className="object-cover transition duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="grid h-full place-items-center bg-[linear-gradient(145deg,#EDF2F3,#DCE7E8)] text-[#167D83]">
            <BuildingIcon className="size-10" />
          </div>
        )}
        {listing.featured && (
          <span className="absolute left-4 top-4 rounded-full bg-[#D2B477] px-3 py-1 text-[10px] font-bold uppercase tracking-[.12em] text-[#14283F]">
            Featured
          </span>
        )}
      </div>
      <div className="p-5">
        <p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#167D83]">
          {listing.propertyType} · {listing.city}
        </p>
        <h3 className="mt-2 line-clamp-1 text-lg font-semibold">{listing.title}</h3>
        <p className="mt-2 text-xl font-semibold text-[#14283F]">{formatINR(listing.price)}</p>
        <div className="mt-4 flex gap-4 border-t border-[#EDF0F2] pt-4 text-xs text-[#687684]">
          <span>{listing.bedrooms} beds</span>
          <span>{listing.bathrooms} baths</span>
          <span>{formatIndianNumber(listing.areaSqFt)} sq ft</span>
        </div>
        <Link
          href={`/buyer/property/${listing.slug}`}
          className="mt-5 flex items-center justify-between text-sm font-semibold text-[#167D83]"
        >
          View property
          <ArrowIcon className="size-4" />
        </Link>
      </div>
    </article>
  )
}

export function BuyerEmptyState({
  title,
  copy,
  action,
}: {
  title: string
  copy: string
  action?: { label: string; href: string }
}) {
  return (
    <div className="rounded-2xl border border-dashed border-[#C9D1D8] bg-[#F9FAFB] px-6 py-10 text-center">
      <div className="mx-auto mb-4 size-10 rounded-full bg-[#D2B477]/25" />
      <h3 className="font-semibold">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#788592]">{copy}</p>
      {action && (
        <Link
          href={action.href}
          className="mt-5 inline-flex rounded-full bg-[#14283F] px-5 py-2.5 text-sm font-semibold text-white"
        >
          {action.label}
        </Link>
      )}
    </div>
  )
}
