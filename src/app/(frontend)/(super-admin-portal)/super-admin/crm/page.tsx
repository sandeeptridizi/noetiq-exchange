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

export default async function AdminCrmPage() {
  const user = await getCurrentUser()
  if (user?.role !== 'super-admin') {
    return (
      <AdminProtectedPreview
        eyebrow="Relationship operations"
        title="CRM & lead management"
        copy="Explore enquiry, assignment, follow-up, and reporting workflows."
        metrics={['All enquiries', 'New', 'Contacted', 'Closed']}
      />
    )
  }
  const payload = await getPayload({ config })
  const [inquiries, fresh, contacted, closed] = await Promise.all([
    payload.find({
      collection: 'inquiries',
      overrideAccess: false,
      user,
      depth: 1,
      limit: 30,
      sort: '-createdAt',
    }),
    payload.count({
      collection: 'inquiries',
      overrideAccess: false,
      user,
      where: { status: { equals: 'new' } },
    }),
    payload.count({
      collection: 'inquiries',
      overrideAccess: false,
      user,
      where: { status: { equals: 'contacted' } },
    }),
    payload.count({
      collection: 'inquiries',
      overrideAccess: false,
      user,
      where: { status: { equals: 'closed' } },
    }),
  ])
  return (
    <>
      <AdminPageHeader
        eyebrow="Relationship operations"
        title="CRM & lead management"
        copy="Track buyer enquiries and movement through the current marketplace follow-up lifecycle."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminMetric
          label="All enquiries"
          value={String(inquiries.totalDocs)}
          detail="Total lead records"
        />
        <AdminMetric
          label="New"
          value={String(fresh.totalDocs)}
          detail="Awaiting first response"
          tone="teal"
        />
        <AdminMetric
          label="Contacted"
          value={String(contacted.totalDocs)}
          detail="Follow-up in progress"
        />
        <AdminMetric
          label="Closed"
          value={String(closed.totalDocs)}
          detail="Completed conversations"
        />
      </div>
      <AdminCard
        title="Lead pipeline"
        subtitle="Current enquiry records from buyer activity"
        className="mt-6"
      >
        {inquiries.docs.length ? (
          <div className="divide-y divide-[#EDF0F2]">
            {inquiries.docs.map((inquiry) => {
              const listing = typeof inquiry.listing === 'object' ? inquiry.listing : null
              const buyer = typeof inquiry.buyer === 'object' ? inquiry.buyer : null
              return (
                <div
                  key={inquiry.id}
                  className="grid gap-3 py-4 first:pt-0 last:pb-0 md:grid-cols-[1.2fr_1fr_auto] md:items-center"
                >
                  <div>
                    <p className="text-sm font-semibold">{inquiry.subject}</p>
                    <p className="mt-1 line-clamp-1 text-xs text-[#7B8793]">{inquiry.message}</p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#526170]">
                      {listing?.title ?? 'Property record'}
                    </p>
                    <p className="mt-1 text-xs text-[#84909B]">
                      {buyer?.name ?? 'Buyer'} ·{' '}
                      {new Date(inquiry.createdAt).toLocaleDateString('en-IN')}
                    </p>
                  </div>
                  <AdminStatus
                    tone={
                      inquiry.status === 'new'
                        ? 'gold'
                        : inquiry.status === 'contacted'
                          ? 'teal'
                          : 'grey'
                    }
                  >
                    {inquiry.status}
                  </AdminStatus>
                </div>
              )
            })}
          </div>
        ) : (
          <EmptyAdminState
            title="No enquiries yet"
            copy="Buyer property enquiries will enter this lead pipeline."
          />
        )}
      </AdminCard>
      <div className="mt-6">
        <SetupNotice title="CRM scope">
          Lead assignment, scheduled follow-ups, notes, and exportable reports require additional
          durable fields. This view only presents the current enquiry lifecycle.
        </SetupNotice>
      </div>
    </>
  )
}
