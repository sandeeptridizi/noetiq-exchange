import Link from 'next/link'
import config from '@payload-config'
import { getPayload } from 'payload'
import { getCurrentUser } from '@/lib/app-auth'
import { BuyerCard, BuyerEmptyState, BuyerPageHeader, PropertyCard } from '@/components/buyer-ui'
import { MiniMetric } from '@/components/seller-ui'

export default async function BuyerDashboardPage() {
  const user = await getCurrentUser()
  if (!user) return null
  const payload = await getPayload({ config })
  const [listings, inquiries] = await Promise.all([
    payload.find({
      collection: 'listings',
      overrideAccess: false,
      user,
      where: { status: { equals: 'active' } },
      depth: 1,
      limit: 3,
      sort: '-featured,-createdAt',
    }),
    payload.find({
      collection: 'inquiries',
      overrideAccess: false,
      user,
      depth: 1,
      limit: 4,
      sort: '-createdAt',
    }),
  ])

  return (
    <>
      <BuyerPageHeader
        eyebrow="Good to see you"
        title={`Welcome${user.name ? `, ${user.name.split(' ')[0]}` : ''}.`}
        copy="Your focused view of new opportunities, active conversations, and the next steps in your search."
        action={{ label: 'Explore properties', href: '/buyer/explore' }}
      />
      <div className="grid gap-5 sm:grid-cols-3">
        <MiniMetric label="Saved properties" value="0" detail="Create your first shortlist" />
        <MiniMetric
          label="Active enquiries"
          value={String(inquiries.totalDocs)}
          detail="Private conversations"
        />
        <MiniMetric label="Recent searches" value="0" detail="No saved criteria yet" />
      </div>
      <BuyerCard
        title="Recommended properties"
        subtitle="Recently added verified opportunities"
        className="mt-6"
        action={
          <Link href="/buyer/explore" className="text-xs font-semibold text-[#167D83]">
            View all
          </Link>
        }
      >
        {listings.docs.length ? (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {listings.docs.map((listing) => (
              <PropertyCard key={listing.id} listing={listing} />
            ))}
          </div>
        ) : (
          <BuyerEmptyState
            title="Recommendations are on the way"
            copy="New verified properties will appear here as they become available."
            action={{ label: 'Open search', href: '/buyer/search' }}
          />
        )}
      </BuyerCard>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <BuyerCard title="Recent searches" subtitle="Saved search criteria will appear here">
          <BuyerEmptyState
            title="No recent searches"
            copy="Use detailed filters to build a search around your location, budget, and specifications."
            action={{ label: 'Build a search', href: '/buyer/search' }}
          />
        </BuyerCard>
        <BuyerCard title="Recent activity" subtitle="Your latest marketplace conversations">
          {inquiries.docs.length ? (
            <div className="divide-y divide-[#EDF0F2]">
              {inquiries.docs.map((inquiry) => (
                <div key={inquiry.id} className="py-4 first:pt-0 last:pb-0">
                  <p className="text-sm font-semibold">{inquiry.subject}</p>
                  <p className="mt-1 text-xs text-[#7B8793]">
                    {typeof inquiry.listing === 'object'
                      ? inquiry.listing.title
                      : 'Property enquiry'}{' '}
                    · {inquiry.status}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <BuyerEmptyState
              title="No activity yet"
              copy="Property enquiries and site-visit conversations will be collected here."
              action={{ label: 'Browse properties', href: '/buyer/explore' }}
            />
          )}
        </BuyerCard>
      </div>
    </>
  )
}
