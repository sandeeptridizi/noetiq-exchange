import config from '@payload-config'
import { getPayload } from 'payload'
import {
  AdminCard,
  AdminMetric,
  AdminPageHeader,
  AdminProtectedPreview,
  EmptyAdminState,
  ModuleList,
  SetupNotice,
} from '@/components/admin-ui'
import { getCurrentUser } from '@/lib/app-auth'
import { formatINR } from '@/lib/india'

export default async function AdminReportsPage() {
  const user = await getCurrentUser()
  if (user?.role !== 'super-admin') {
    return (
      <AdminProtectedPreview
        eyebrow="Decision intelligence"
        title="Reports & analytics"
        copy="Explore user, property, lead, revenue, and advertising reporting coverage."
        metrics={['Users', 'Properties', 'Leads', 'Revenue']}
      />
    )
  }
  const payload = await getPayload({ config })
  const [users, listings, inquiries, activeListings] = await Promise.all([
    payload.count({ collection: 'users', overrideAccess: false, user }),
    payload.count({ collection: 'listings', overrideAccess: false, user }),
    payload.count({ collection: 'inquiries', overrideAccess: false, user }),
    payload.count({
      collection: 'listings',
      overrideAccess: false,
      user,
      where: { status: { equals: 'active' } },
    }),
  ])
  const enquiryRate = activeListings.totalDocs
    ? Math.round((inquiries.totalDocs / activeListings.totalDocs) * 100)
    : 0
  return (
    <>
      <AdminPageHeader
        eyebrow="Decision intelligence"
        title="Reports & analytics"
        copy="Compare live user, property, and lead volumes while keeping unsupported financial and advertising metrics visibly unconnected."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <AdminMetric label="Users" value={String(users.totalDocs)} detail="Live account count" />
        <AdminMetric
          label="Properties"
          value={String(listings.totalDocs)}
          detail="All listing records"
        />
        <AdminMetric
          label="Leads"
          value={String(inquiries.totalDocs)}
          detail="All enquiry records"
          tone="teal"
        />
        <AdminMetric
          label="Leads / live listing"
          value={`${enquiryRate}%`}
          detail="Directional marketplace ratio"
        />
        <AdminMetric
          label="Revenue"
          value={formatINR(0)}
          detail="Payments not connected"
          tone="navy"
        />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.1fr_.9fr]">
        <AdminCard
          title="Live report coverage"
          subtitle="Metrics available from current Payload collections"
        >
          <ModuleList
            items={[
              {
                title: 'User growth',
                copy: 'Account totals and role distribution.',
                status: 'Available',
              },
              {
                title: 'Property supply',
                copy: 'Listing volume and moderation status.',
                status: 'Available',
              },
              {
                title: 'Lead activity',
                copy: 'Enquiry totals and lifecycle status.',
                status: 'Available',
              },
              {
                title: 'Revenue performance',
                copy: 'Requires transactions, invoices, and settlements.',
                status: 'Unavailable',
              },
              {
                title: 'Advertisement performance',
                copy: 'Requires campaigns and event telemetry.',
                status: 'Unavailable',
              },
            ]}
          />
        </AdminCard>
        <AdminCard title="Export centre" subtitle="Reporting exports are not configured">
          <EmptyAdminState
            title="No generated reports"
            copy="Add scoped reporting queries, date filters, and export jobs before producing downloadable files."
          />
        </AdminCard>
      </div>
      <div className="mt-6">
        <SetupNotice>
          Counts are live request-time reads. Revenue, ad performance, cohort trends, and
          time-series charts remain unavailable until their source records exist.
        </SetupNotice>
      </div>
    </>
  )
}
