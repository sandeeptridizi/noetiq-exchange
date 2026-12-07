import config from '@payload-config'
import { getPayload } from 'payload'
import {
  AdminCard,
  AdminMetric,
  AdminPageHeader,
  AdminProtectedPreview,
  AdminStatus,
  EmptyAdminState,
  SetupNotice,
} from '@/components/admin-ui'
import { getCurrentUser } from '@/lib/app-auth'
import { formatINR } from '@/lib/india'

export default async function AdminPropertiesPage() {
  const user = await getCurrentUser()
  if (user?.role !== 'super-admin') {
    return (
      <AdminProtectedPreview
        eyebrow="Supply governance"
        title="Property management"
        copy="Explore approvals, rejected listings, live inventory, and project workflows."
        metrics={['All listings', 'Awaiting approval', 'Live inventory', 'Rejected']}
      />
    )
  }
  const payload = await getPayload({ config })
  const [listings, pending, active, rejected] = await Promise.all([
    payload.find({
      collection: 'listings',
      overrideAccess: false,
      user,
      depth: 0,
      limit: 30,
      sort: '-updatedAt',
    }),
    payload.count({
      collection: 'listings',
      overrideAccess: false,
      user,
      where: { status: { equals: 'pending' } },
    }),
    payload.count({
      collection: 'listings',
      overrideAccess: false,
      user,
      where: { status: { equals: 'active' } },
    }),
    payload.count({
      collection: 'listings',
      overrideAccess: false,
      user,
      where: { status: { equals: 'rejected' } },
    }),
  ])
  return (
    <>
      <AdminPageHeader
        eyebrow="Supply governance"
        title="Property management"
        copy="Monitor approvals, active inventory, rejected submissions, and project readiness across the marketplace."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminMetric
          label="All listings"
          value={String(listings.totalDocs)}
          detail="Every property workflow"
        />
        <AdminMetric
          label="Awaiting approval"
          value={String(pending.totalDocs)}
          detail="Requires moderation"
          tone="teal"
        />
        <AdminMetric
          label="Live inventory"
          value={String(active.totalDocs)}
          detail="Visible to buyers"
        />
        <AdminMetric
          label="Rejected"
          value={String(rejected.totalDocs)}
          detail="Returned for correction"
        />
      </div>
      <AdminCard
        title="Moderation inventory"
        subtitle="Live listing records ordered by recent activity"
        className="mt-6"
      >
        {listings.docs.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b border-[#E7EBEE] text-[10px] uppercase tracking-[.14em] text-[#84909B]">
                <tr>
                  <th className="pb-3">Property</th>
                  <th className="pb-3">Type</th>
                  <th className="pb-3">City</th>
                  <th className="pb-3">Price</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3 text-right">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF0F2]">
                {listings.docs.map((listing) => (
                  <tr key={listing.id}>
                    <td className="py-4 font-semibold">{listing.title}</td>
                    <td className="py-4 text-[#526170]">{listing.propertyType}</td>
                    <td className="py-4 text-[#526170]">{listing.city}</td>
                    <td className="py-4 font-medium">{formatINR(listing.price)}</td>
                    <td className="py-4">
                      <AdminStatus
                        tone={
                          listing.status === 'active'
                            ? 'teal'
                            : listing.status === 'pending'
                              ? 'gold'
                              : listing.status === 'rejected'
                                ? 'red'
                                : 'grey'
                        }
                      >
                        {listing.status}
                      </AdminStatus>
                    </td>
                    <td className="py-4 text-right text-xs text-[#7B8793]">
                      {new Date(listing.updatedAt).toLocaleDateString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyAdminState
            title="No listings to moderate"
            copy="New seller submissions will appear in this inventory."
          />
        )}
      </AdminCard>
      <div className="mt-6">
        <SetupNotice title="Project management status">
          Properties are durable listing records today. A separate developer-project model,
          construction stages, and approval workflow are not yet configured.
        </SetupNotice>
      </div>
    </>
  )
}
