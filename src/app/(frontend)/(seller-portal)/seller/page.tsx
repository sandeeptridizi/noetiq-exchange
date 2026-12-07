import config from '@payload-config'
import { getPayload } from 'payload'
import { getCurrentUser } from '@/lib/app-auth'
import { EmptyState } from '@/components/dashboard-ui'
import { MiniMetric, SellerCard, SellerPageHeader, StatusBadge } from '@/components/seller-ui'

export default async function SellerDashboardPage() {
  const user = await getCurrentUser()
  if (!user) return null
  const payload = await getPayload({ config })
  const [listings, inquiries] = await Promise.all([
    payload.find({
      collection: 'listings',
      overrideAccess: false,
      user,
      where: { owner: { equals: user.id } },
      limit: 4,
      sort: '-createdAt',
    }),
    payload.find({
      collection: 'inquiries',
      overrideAccess: false,
      user,
      limit: 4,
      sort: '-createdAt',
    }),
  ])

  return (
    <>
      <SellerPageHeader
        eyebrow="Dashboard"
        title={`Good morning, ${user.name?.split(' ')[0] ?? 'Partner'}`}
        copy="Here’s what is happening across your properties, leads, and subscription."
        action={{ label: 'Add property', href: '/seller/properties/new' }}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MiniMetric
          label="Total properties"
          value={String(listings.totalDocs)}
          detail="Across all listing statuses"
        />
        <MiniMetric
          label="Active enquiries"
          value={String(inquiries.totalDocs)}
          detail="Buyer conversations"
        />
        <MiniMetric label="Profile views" value="1,284" detail="+12.5% this month" />
        <MiniMetric label="Current plan" value="Pro" detail="Renews 28 Jun 2026" />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.35fr_.65fr]">
        <SellerCard title="Property performance" subtitle="Your most recent listings">
          {listings.docs.length ? (
            <div className="divide-y divide-[#EDF0F2]">
              {listings.docs.map((listing) => (
                <div
                  key={listing.id}
                  className="flex items-center justify-between gap-4 py-4 first:pt-0 last:pb-0"
                >
                  <div>
                    <p className="font-semibold">{listing.title}</p>
                    <p className="mt-1 text-xs text-[#7B8793]">
                      {listing.city} · {listing.propertyType}
                    </p>
                  </div>
                  <StatusBadge tone={listing.status === 'active' ? 'teal' : 'gold'}>
                    {listing.status}
                  </StatusBadge>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="No properties yet"
              copy="Add your first property to begin building your seller portfolio."
              cta="Add property"
            />
          )}
        </SellerCard>
        <SellerCard title="Subscription" subtitle="Professional plan">
          <div className="rounded-2xl bg-[#14283F] p-6 text-white">
            <div className="flex items-center justify-between">
              <p className="font-serif text-2xl">NOETIQ Professional</p>
              <StatusBadge tone="gold">Active</StatusBadge>
            </div>
            <p className="mt-4 text-sm leading-6 text-white/55">
              12 active listings, lead insights, and priority placement.
            </p>
            <div className="mt-6 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-1/3 rounded-full bg-[#D2B477]" />
            </div>
            <p className="mt-2 text-xs text-white/45">{listings.totalDocs} of 12 listings used</p>
          </div>
        </SellerCard>
      </div>
    </>
  )
}
