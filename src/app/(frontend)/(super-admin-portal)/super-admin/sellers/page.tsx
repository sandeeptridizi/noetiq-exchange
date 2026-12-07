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

export default async function AdminSellersPage() {
  const user = await getCurrentUser()
  if (user?.role !== 'super-admin') {
    return (
      <AdminProtectedPreview
        eyebrow="Supply partnerships"
        title="Seller management"
        copy="Review seller accounts, organisations, account standing, and marketplace supply."
        metrics={['All sellers', 'Active sellers', 'Suspended', 'Seller listings']}
      />
    )
  }

  const payload = await getPayload({ config })
  const [sellers, activeSellers, suspendedSellers, sellerListings, pendingListings] =
    await Promise.all([
      payload.find({
        collection: 'users',
        overrideAccess: false,
        user,
        depth: 0,
        limit: 50,
        sort: '-createdAt',
        where: { role: { equals: 'seller' } },
      }),
      payload.count({
        collection: 'users',
        overrideAccess: false,
        user,
        where: {
          and: [{ role: { equals: 'seller' } }, { status: { equals: 'active' } }],
        },
      }),
      payload.count({
        collection: 'users',
        overrideAccess: false,
        user,
        where: {
          and: [{ role: { equals: 'seller' } }, { status: { equals: 'suspended' } }],
        },
      }),
      payload.count({
        collection: 'listings',
        overrideAccess: false,
        user,
        where: { 'owner.role': { equals: 'seller' } },
      }),
      payload.count({
        collection: 'listings',
        overrideAccess: false,
        user,
        where: {
          and: [{ 'owner.role': { equals: 'seller' } }, { status: { equals: 'pending' } }],
        },
      }),
    ])

  return (
    <>
      <AdminPageHeader
        eyebrow="Supply partnerships"
        title="Seller management"
        copy="Monitor registered sellers, partner organisations, account standing, and the property supply they contribute."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminMetric
          label="All sellers"
          value={String(sellers.totalDocs)}
          detail="Registered supply partners"
        />
        <AdminMetric
          label="Active sellers"
          value={String(activeSellers.totalDocs)}
          detail="Accounts in good standing"
          tone="teal"
        />
        <AdminMetric
          label="Suspended sellers"
          value={String(suspendedSellers.totalDocs)}
          detail="Accounts requiring review"
        />
        <AdminMetric
          label="Seller listings"
          value={String(sellerListings.totalDocs)}
          detail={`${pendingListings.totalDocs} awaiting moderation`}
          tone="navy"
        />
      </div>

      <AdminCard
        title="Seller directory"
        subtitle="Supply-side marketplace accounts ordered by registration date"
        className="mt-6"
      >
        {sellers.docs.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b border-[#E7EBEE] text-[10px] uppercase tracking-[.14em] text-[#84909B]">
                <tr>
                  <th className="pb-3 font-bold">Seller</th>
                  <th className="pb-3 font-bold">Organisation</th>
                  <th className="pb-3 font-bold">Phone</th>
                  <th className="pb-3 font-bold">Account status</th>
                  <th className="pb-3 text-right font-bold">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF0F2]">
                {sellers.docs.map((seller) => (
                  <tr key={seller.id}>
                    <td className="py-4">
                      <p className="font-semibold text-[#14283F]">{seller.name}</p>
                      <p className="mt-1 text-xs text-[#7B8793]">{seller.email}</p>
                    </td>
                    <td className="py-4 text-[#526170]">
                      {seller.company || 'Independent seller'}
                    </td>
                    <td className="py-4 text-[#526170]">{seller.phone || 'Not provided'}</td>
                    <td className="py-4">
                      <AdminStatus tone={seller.status === 'active' ? 'teal' : 'red'}>
                        {seller.status === 'active' ? 'Active' : 'Suspended'}
                      </AdminStatus>
                    </td>
                    <td className="py-4 text-right text-xs text-[#7B8793]">
                      {new Date(seller.createdAt).toLocaleDateString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyAdminState
            title="No seller accounts"
            copy="Approved seller registrations will populate this directory."
          />
        )}
      </AdminCard>

      <div className="mt-6">
        <SetupNotice title="Seller operations">
          This workspace reflects the current seller account and listing models. Detailed KYC,
          seller tiers, teams, and commission workflows are not yet modeled.
        </SetupNotice>
      </div>
    </>
  )
}
