import { PropertyGrid, PublicCTA, PublicPageHero, SectionHeading } from '@/components/public-site'
import { getPublicListings } from '@/lib/public-content'

export default async function InvestmentOpportunitiesPage() {
  const listings = (await getPublicListings()).filter(
    (listing) =>
      listing.propertyType === 'Pre-leased Property' ||
      Boolean(listing.expectedRentalYield) ||
      listing.listingType === 'Sale',
  )
  return (
    <>
      <PublicPageHero
        eyebrow="Investment opportunities"
        title="Commercial assets considered through an investment lens."
        copy="Review acquisition opportunities with structured pricing, occupancy, lease, escalation, and expected yield information where supplied."
      />
      <section className="bg-[#F4F6F8] px-6 py-20 lg:px-12">
        <div className="mx-auto max-w-[1344px]">
          <SectionHeading
            eyebrow="Available assets"
            title="Opportunities for considered capital."
            copy="NOETIQ presents seller-supplied information for comparison; buyers should complete independent legal, financial, and technical due diligence."
          />
          <div className="mt-10">
            <PropertyGrid
              listings={listings}
              emptyTitle="No investment opportunities are live yet."
              emptyCopy="Pre-leased and yield-oriented assets will appear after marketplace review."
            />
          </div>
        </div>
      </section>
      <section className="px-6 py-20 lg:px-12">
        <div className="mx-auto grid max-w-[1344px] gap-5 md:grid-cols-3">
          {[
            [
              'Income context',
              'Review rent, lease duration, lock-in, and escalation when provided.',
            ],
            [
              'Asset context',
              'Compare location, area, condition, parking, and building infrastructure.',
            ],
            [
              'Decision discipline',
              'Use structured information as a starting point for professional diligence.',
            ],
          ].map(([title, copy]) => (
            <div key={title} className="rounded-2xl border border-[#E5E9EC] p-7">
              <div className="size-2 rounded-full bg-[#D2B477]" />
              <h3 className="mt-7 font-serif text-2xl">{title}</h3>
              <p className="mt-3 text-sm leading-7 text-[#687684]">{copy}</p>
            </div>
          ))}
        </div>
      </section>
      <PublicCTA
        eyebrow="Investor access"
        title="Build a focused watchlist of commercial opportunity."
        copy="Join NOETIQ to manage saved properties and qualified enquiries in one workspace."
        label="Create buyer account"
        href="/register"
      />
    </>
  )
}
