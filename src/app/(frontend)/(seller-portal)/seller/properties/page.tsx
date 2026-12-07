import Link from 'next/link'
import config from '@payload-config'
import { getPayload } from 'payload'
import { getCurrentUser } from '@/lib/app-auth'
import { EmptyState } from '@/components/dashboard-ui'
import { SellerCard, SellerPageHeader, StatusBadge } from '@/components/seller-ui'
import { formatINR } from '@/lib/india'

export default async function SellerPropertiesPage() {
  const user = await getCurrentUser()
  if (!user) return null
  const payload = await getPayload({ config })
  const listings = await payload.find({
    collection: 'listings',
    overrideAccess: false,
    user,
    where: { owner: { equals: user.id } },
    limit: 20,
    sort: '-createdAt',
  })
  return (
    <>
      <SellerPageHeader
        eyebrow="Inventory"
        title="My properties"
        copy="Create, publish, and manage every property listing from one place."
        action={{ label: 'Add new property', href: '/seller/properties/new' }}
      />
      <SellerCard
        title="Property portfolio"
        subtitle={`${listings.totalDocs} total properties`}
        action={
          <div className="flex gap-2">
            <button className="rounded-lg border border-[#DCE2E7] px-3 py-2 text-xs font-semibold">
              Filter
            </button>
            <button className="rounded-lg border border-[#DCE2E7] px-3 py-2 text-xs font-semibold">
              Export
            </button>
          </div>
        }
      >
        {listings.docs.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="text-[10px] uppercase tracking-[.14em] text-[#89949F]">
                <tr>
                  <th className="pb-4">Property</th>
                  <th className="pb-4">Price</th>
                  <th className="pb-4">Status</th>
                  <th className="pb-4">Media</th>
                  <th className="pb-4 text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF0F2]">
                {listings.docs.map((listing) => (
                  <tr key={listing.id}>
                    <td className="py-4">
                      <p className="font-semibold">{listing.title}</p>
                      <p className="mt-1 text-xs text-[#7B8793]">
                        {listing.city} · {listing.propertyType}
                      </p>
                    </td>
                    <td className="py-4 font-semibold">{formatINR(listing.price)}</td>
                    <td className="py-4">
                      <StatusBadge tone={listing.status === 'active' ? 'teal' : 'gold'}>
                        {listing.status}
                      </StatusBadge>
                    </td>
                    <td className="py-4 text-[#687684]">
                      {(listing.images?.length ?? 0) +
                        (listing.videos?.length ?? 0) +
                        (listing.documents?.length ?? 0)}{' '}
                      files
                    </td>
                    <td className="py-4">
                      <div className="flex justify-end gap-3 text-xs font-semibold">
                        <Link
                          href={`/seller/properties/new?edit=${listing.id}`}
                          className="text-[#167D83]"
                        >
                          Edit
                        </Link>
                        {listing.status === 'active' && (
                          <Link href={`/buyer/property/${listing.slug}`}>View</Link>
                        )}
                        <button className="text-red-600">Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="Build your property portfolio"
            copy="Add a property, save it as a draft, and submit it for marketplace review."
            cta="Add first property"
          />
        )}
      </SellerCard>
    </>
  )
}
