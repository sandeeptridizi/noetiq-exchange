import { PropertyGrid, PublicPageHero } from '@/components/public-site'
import { getPublicListings } from '@/lib/public-content'

export default async function LeaseRentPropertiesPage() {
  const listings = (await getPublicListings()).filter(
    (listing) => listing.listingType === 'Lease' || listing.listingType === 'Rent',
  )
  return (
    <>
      <PublicPageHero
        eyebrow="Space for business"
        title="Lease or rent space built around your next move."
        copy="Find offices, retail, warehouses, industrial assets, and other commercial property with transparent occupancy and commercial terms."
      />
      <section className="bg-[#F4F6F8] px-6 py-16 lg:px-12 lg:py-20">
        <div className="mx-auto max-w-[1344px]">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-[#687684]">{listings.length} spaces available</p>
            <div className="flex gap-2 text-xs font-semibold">
              <span className="rounded-full bg-[#167D83] px-4 py-2 text-white">Lease</span>
              <span className="rounded-full bg-white px-4 py-2">Rent</span>
            </div>
          </div>
          <PropertyGrid
            listings={listings}
            emptyTitle="No lease or rental properties are live yet."
            emptyCopy="New commercial spaces will appear here after marketplace review."
          />
        </div>
      </section>
    </>
  )
}
