import config from '@payload-config'
import { getPayload } from 'payload'
import { getCurrentUser } from '@/lib/app-auth'
import { EmptyState } from '@/components/dashboard-ui'
import { SellerCard, SellerPageHeader, StatusBadge } from '@/components/seller-ui'

export default async function SellerLeadsPage() {
  const user = await getCurrentUser()
  if (!user) return null
  const payload = await getPayload({ config })
  const leads = await payload.find({
    collection: 'inquiries',
    overrideAccess: false,
    user,
    limit: 20,
    sort: '-createdAt',
    depth: 1,
  })
  return (
    <>
      <SellerPageHeader
        eyebrow="CRM"
        title="Enquiries & leads"
        copy="Review buyer interest, update lead status, and keep follow-ups on track."
      />
      <SellerCard
        title="Lead inbox"
        subtitle={`${leads.totalDocs} total enquiries`}
        action={
          <button className="rounded-lg border border-[#DCE2E7] px-3 py-2 text-xs font-semibold">
            Filter leads
          </button>
        }
      >
        {leads.docs.length ? (
          <div className="divide-y divide-[#EDF0F2]">
            {leads.docs.map((lead) => (
              <div
                key={lead.id}
                className="grid gap-4 py-5 first:pt-0 md:grid-cols-[1fr_1fr_auto] md:items-center"
              >
                <div>
                  <p className="font-semibold">{lead.subject}</p>
                  <p className="mt-1 line-clamp-1 text-xs text-[#7B8793]">{lead.message}</p>
                </div>
                <div>
                  <p className="text-xs text-[#84909B]">Property</p>
                  <p className="mt-1 text-sm font-medium">
                    {typeof lead.listing === 'object' ? lead.listing.title : 'Property enquiry'}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge tone={lead.status === 'new' ? 'gold' : 'teal'}>
                    {lead.status}
                  </StatusBadge>
                  <button className="text-xs font-semibold text-[#167D83]">View lead</button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            title="Your lead inbox is clear"
            copy="New buyer enquiries and follow-up reminders will appear here."
            cta="View properties"
          />
        )}
      </SellerCard>
    </>
  )
}
