import { PropertyGrid, PublicPageHero } from '@/components/public-site'
import { getPublicListings } from '@/lib/public-content'

export default async function BuyPropertiesPage() {
  const listings = (await getPublicListings()).filter(
    (listing) => !listing.listingType || listing.listingType === 'Sale',
  )
  return (
    <>
      <PublicPageHero
        eyebrow="Property marketplace"
        title="Buy commercial property with greater clarity."
        copy="Review active opportunities across Indian business districts, with structured property, location, pricing, and ownership information."
      />
      <section className="bg-[#F4F6F8] px-6 py-16 lg:px-12 lg:py-20">
        <div className="mx-auto max-w-[1344px]">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-[#687684]">{listings.length} opportunities available</p>
            <div className="flex gap-2 text-xs font-semibold">
              <span className="rounded-full bg-white px-4 py-2">All India</span>
              <span className="rounded-full bg-[#167D83] px-4 py-2 text-white">For sale</span>
            </div>
          </div>
          <PropertyGrid
            listings={listings}
            emptyTitle="No sale properties are live yet."
            emptyCopy="Commercial properties will appear after seller submission and marketplace review."
          />
        </div>
      </section>
    </>
  )
}
