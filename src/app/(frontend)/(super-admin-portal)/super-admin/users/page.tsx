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

export default async function AdminUsersPage() {
  const user = await getCurrentUser()
  if (user?.role !== 'super-admin') {
    return (
      <AdminProtectedPreview
        eyebrow="Identity operations"
        title="User management"
        copy="Explore buyer, seller, developer, broker, and verification workflows."
        metrics={['Buyers', 'Sellers', 'Developers', 'Brokers']}
      />
    )
  }
  const payload = await getPayload({ config })
  const [accounts, buyers, sellers, suspended] = await Promise.all([
    payload.find({
      collection: 'users',
      overrideAccess: false,
      user,
      depth: 0,
      limit: 25,
      sort: '-createdAt',
    }),
    payload.count({
      collection: 'users',
      overrideAccess: false,
      user,
      where: { role: { equals: 'buyer' } },
    }),
    payload.count({
      collection: 'users',
      overrideAccess: false,
      user,
      where: { role: { equals: 'seller' } },
    }),
    payload.count({
      collection: 'users',
      overrideAccess: false,
      user,
      where: { status: { equals: 'suspended' } },
    }),
  ])
  return (
    <>
      <AdminPageHeader
        eyebrow="Identity operations"
        title="User management"
        copy="Review marketplace accounts, seller organisations, and account standing without exposing Payload CMS identities."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminMetric
          label="Buyers"
          value={String(buyers.totalDocs)}
          detail="Registered demand-side users"
        />
        <AdminMetric
          label="Sellers"
          value={String(sellers.totalDocs)}
          detail="Registered supply partners"
          tone="teal"
        />
        <AdminMetric label="Developers" value="0" detail="Role not modeled yet" />
        <AdminMetric label="Brokers" value="0" detail="Role not modeled yet" />
      </div>
      <div className="mt-6">
        <SetupNotice title="Role model status">
          Developer and broker identities are not separate durable roles in the current user schema.
          Verification is represented by account status only; richer KYC workflows require a future
          data model.
        </SetupNotice>
      </div>
      <AdminCard
        title="Account directory"
        subtitle={`${accounts.totalDocs} total app accounts · ${suspended.totalDocs} suspended`}
        className="mt-6"
      >
        {accounts.docs.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-[#E7EBEE] text-[10px] uppercase tracking-[.14em] text-[#84909B]">
                <tr>
                  <th className="pb-3 font-bold">Account</th>
                  <th className="pb-3 font-bold">Role</th>
                  <th className="pb-3 font-bold">Organisation</th>
                  <th className="pb-3 font-bold">Verification</th>
                  <th className="pb-3 text-right font-bold">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF0F2]">
                {accounts.docs.map((account) => (
                  <tr key={account.id}>
                    <td className="py-4">
                      <p className="font-semibold">{account.name}</p>
                      <p className="mt-1 text-xs text-[#7B8793]">{account.email}</p>
                    </td>
                    <td className="py-4">
                      <AdminStatus tone="navy">{account.role}</AdminStatus>
                    </td>
                    <td className="py-4 text-[#526170]">
                      {account.company || 'Independent account'}
                    </td>
                    <td className="py-4">
                      <AdminStatus tone={account.status === 'active' ? 'teal' : 'red'}>
                        {account.status === 'active' ? 'Active' : 'Suspended'}
                      </AdminStatus>
                    </td>
                    <td className="py-4 text-right text-xs text-[#7B8793]">
                      {new Date(account.createdAt).toLocaleDateString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyAdminState
            title="No user accounts"
            copy="Buyer and seller registrations will populate this directory."
          />
        )}
      </AdminCard>
    </>
  )
}
