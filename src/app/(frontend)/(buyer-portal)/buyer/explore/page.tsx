import config from '@payload-config'
import { getPayload } from 'payload'
import { getCurrentUser } from '@/lib/app-auth'
import { BuyerEmptyState, BuyerPageHeader, PropertyCard } from '@/components/buyer-ui'

const journeys = [
  ['Buy', 'Find a primary or second home'],
  ['Lease', 'Explore longer-term opportunities'],
  ['Rent', 'Discover flexible living'],
  ['Invest', 'Review income and growth potential'],
]

export default async function ExplorePropertiesPage() {
  const user = await getCurrentUser()
  if (!user) return null
  const payload = await getPayload({ config })
  const listings = await payload.find({
    collection: 'listings',
    overrideAccess: false,
    user,
    where: { status: { equals: 'active' } },
    depth: 1,
    limit: 24,
    sort: '-featured,-createdAt',
  })

  return (
    <>
      <BuyerPageHeader
        eyebrow="Marketplace"
        title="Explore properties"
        copy="Browse verified opportunities and move from discovery to due diligence with confidence."
        action={{ label: 'Advanced search', href: '/buyer/search' }}
      />
      <div className="mb-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {journeys.map(([title, copy]) => (
          <div key={title} className="rounded-2xl border border-[#E2E7EB] bg-white p-5">
            <p className="text-lg font-semibold">{title}</p>
            <p className="mt-1 text-xs leading-5 text-[#7B8793]">{copy}</p>
          </div>
        ))}
      </div>
      {listings.docs.length ? (
        <>
          <p className="mb-4 text-xs font-semibold text-[#758290]">
            {listings.totalDocs} active properties
          </p>
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {listings.docs.map((listing) => (
              <PropertyCard key={listing.id} listing={listing} />
            ))}
          </div>
        </>
      ) : (
        <BuyerEmptyState
          title="No active properties right now"
          copy="The verified marketplace inventory will appear here as listings are approved."
          action={{ label: 'Refine search', href: '/buyer/search' }}
        />
      )}
    </>
  )
}
