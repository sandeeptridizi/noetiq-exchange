import config from '@payload-config'
import { getPayload } from 'payload'
import { getCurrentUser } from '@/lib/app-auth'
import { BuyerCard, BuyerEmptyState, BuyerPageHeader } from '@/components/buyer-ui'
import { StatusBadge } from '@/components/seller-ui'

export default async function BuyerEnquiriesPage() {
  const user = await getCurrentUser()
  if (!user) return null
  const payload = await getPayload({ config })
  const inquiries = await payload.find({
    collection: 'inquiries',
    overrideAccess: false,
    user,
    depth: 1,
    limit: 30,
    sort: '-createdAt',
  })

  return (
    <>
      <BuyerPageHeader
        eyebrow="Conversations"
        title="My enquiries"
        copy="Track property questions, seller responses, and site-visit discussions in one private record."
        action={{ label: 'Find a property', href: '/buyer/explore' }}
      />
      <BuyerCard title="Enquiry history" subtitle={`${inquiries.totalDocs} total enquiries`}>
        {inquiries.docs.length ? (
          <div className="divide-y divide-[#EDF0F2]">
            {inquiries.docs.map((inquiry) => (
              <article
                key={inquiry.id}
                className="grid gap-4 py-5 first:pt-0 last:pb-0 md:grid-cols-[1fr_.65fr_auto] md:items-center"
              >
                <div>
                  <p className="font-semibold">{inquiry.subject}</p>
                  <p className="mt-1 line-clamp-2 text-xs leading-5 text-[#7B8793]">
                    {inquiry.message}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[.12em] text-[#84909B]">
                    Property
                  </p>
                  <p className="mt-1 text-sm font-medium">
                    {typeof inquiry.listing === 'object'
                      ? inquiry.listing.title
                      : 'Property enquiry'}
                  </p>
                </div>
                <StatusBadge tone={inquiry.status === 'new' ? 'gold' : 'teal'}>
                  {inquiry.status}
                </StatusBadge>
              </article>
            ))}
          </div>
        ) : (
          <BuyerEmptyState
            title="No enquiries yet"
            copy="Ask a verified seller a question or request a site visit from a property detail page."
            action={{ label: 'Explore properties', href: '/buyer/explore' }}
          />
        )}
      </BuyerCard>
      <p className="mt-4 text-xs leading-5 text-[#84909B]">
        Site-visit requests are recorded as enquiry conversations until dedicated scheduling is
        enabled.
      </p>
    </>
  )
}
