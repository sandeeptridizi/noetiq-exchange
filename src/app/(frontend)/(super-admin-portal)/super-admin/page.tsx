import config from '@payload-config'
import Link from 'next/link'
import { getPayload } from 'payload'
import {
  AdminCard,
  AdminMetric,
  AdminPageHeader,
  AdminStatus,
  EmptyAdminState,
  SetupNotice,
} from '@/components/admin-ui'
import { getCurrentUser } from '@/lib/app-auth'
import { formatINR } from '@/lib/india'

const date = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
})

const previewInsights = [
  ['User management', 'Protected', 'Buyer and account oversight', '/super-admin/users'],
  ['Seller management', 'Protected', 'Seller accounts and supply partners', '/super-admin/sellers'],
  [
    'Property management',
    'Protected',
    'Inventory and moderation workflows',
    '/super-admin/properties',
  ],
  ['CRM & leads', 'Protected', 'Buyer enquiry operations', '/super-admin/crm'],
  ['Blogs management', 'Public', 'Draft and published editorial content', '/super-admin/blogs'],
  ['Categories & locations', 'Setup', 'Marketplace taxonomy readiness', '/super-admin/taxonomy'],
  [
    'Subscriptions & payments',
    'Not connected',
    'Commercial infrastructure',
    '/super-admin/billing',
  ],
  [
    'Advertisements',
    'Not configured',
    'Campaign and placement planning',
    '/super-admin/advertisements',
  ],
  ['Reports & analytics', 'Protected', 'Marketplace performance reporting', '/super-admin/reports'],
  ['System settings', 'Setup', 'Governance and platform controls', '/super-admin/settings'],
]

function InsightGrid({ insights }: { insights: Array<[string, string, string, string]> }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
      {insights.map(([title, value, copy, href]) => (
        <Link
          key={href}
          href={href}
          className="group rounded-2xl border border-[#E5E9EC] bg-white p-5 shadow-[0_1px_2px_rgba(20,40,63,.03)] transition hover:-translate-y-0.5 hover:border-[#167D83]/45 hover:shadow-lg"
        >
          <p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#84909B]">{title}</p>
          <p className="mt-3 text-xl font-semibold tracking-[-.03em] text-[#14283F]">{value}</p>
          <p className="mt-2 text-xs leading-5 text-[#7B8793]">{copy}</p>
          <p className="mt-4 text-[10px] font-bold uppercase tracking-[.14em] text-[#167D83]">
            View insight
          </p>
        </Link>
      ))}
    </div>
  )
}

export default async function SuperAdminPage() {
  const user = await getCurrentUser()
  if (user?.role !== 'super-admin') {
    return (
      <>
        <AdminPageHeader
          eyebrow="Platform overview"
          title="Dashboard"
          copy="A concise view of every NOETIQ marketplace workspace and its current operating readiness."
        />
        <SetupNotice title="Read-only public preview">
          Private user, seller, property, enquiry, and reporting totals remain protected. Each
          workspace is available below for interface review.
        </SetupNotice>
        <div className="mt-6">
          <InsightGrid insights={previewInsights as Array<[string, string, string, string]>} />
        </div>
      </>
    )
  }

  const payload = await getPayload({ config })
  const [
    users,
    buyers,
    sellers,
    listings,
    activeListings,
    pendingListings,
    inquiries,
    newInquiries,
    publishedBlogs,
    recentListings,
    recentUsers,
  ] = await Promise.all([
    payload.count({ collection: 'users', overrideAccess: false, user }),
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
    payload.count({ collection: 'listings', overrideAccess: false, user }),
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
      where: { status: { equals: 'pending' } },
    }),
    payload.count({ collection: 'inquiries', overrideAccess: false, user }),
    payload.count({
      collection: 'inquiries',
      overrideAccess: false,
      user,
      where: { status: { equals: 'new' } },
    }),
    payload.count({
      collection: 'blogs',
      overrideAccess: false,
      user,
      where: { _status: { equals: 'published' } },
    }),
    payload.find({
      collection: 'listings',
      overrideAccess: false,
      user,
      depth: 0,
      limit: 5,
      sort: '-createdAt',
    }),
    payload.find({
      collection: 'users',
      overrideAccess: false,
      user,
      depth: 0,
      limit: 5,
      sort: '-createdAt',
    }),
  ])

  const liveInsights: Array<[string, string, string, string]> = [
    [
      'User management',
      String(users.totalDocs),
      `${buyers.totalDocs} registered buyers`,
      '/super-admin/users',
    ],
    [
      'Seller management',
      String(sellers.totalDocs),
      'Registered supply partners',
      '/super-admin/sellers',
    ],
    [
      'Property management',
      String(listings.totalDocs),
      `${activeListings.totalDocs} active listings`,
      '/super-admin/properties',
    ],
    [
      'CRM & leads',
      String(inquiries.totalDocs),
      `${newInquiries.totalDocs} new enquiries`,
      '/super-admin/crm',
    ],
    [
      'Blogs management',
      String(publishedBlogs.totalDocs),
      'Published editorial stories',
      '/super-admin/blogs',
    ],
    ['Categories & locations', 'Setup', 'Taxonomy is presentation-only', '/super-admin/taxonomy'],
    [
      'Subscriptions & payments',
      formatINR(0),
      'Payment provider not connected',
      '/super-admin/billing',
    ],
    ['Advertisements', '0', 'No campaign records configured', '/super-admin/advertisements'],
    ['Reports & analytics', 'Live', 'Operational reporting available', '/super-admin/reports'],
    ['System settings', 'Ready', 'Review platform governance', '/super-admin/settings'],
  ]

  return (
    <>
      <AdminPageHeader
        eyebrow="Platform overview"
        title="Dashboard"
        copy="Short, live insights across every Super Admin workspace, with direct access to the details that need attention."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminMetric
          label="Marketplace accounts"
          value={String(users.totalDocs)}
          detail={`${buyers.totalDocs} buyers · ${sellers.totalDocs} sellers`}
        />
        <AdminMetric
          label="Active properties"
          value={String(activeListings.totalDocs)}
          detail={`${pendingListings.totalDocs} awaiting review`}
          tone="teal"
        />
        <AdminMetric
          label="Buyer enquiries"
          value={String(inquiries.totalDocs)}
          detail={`${newInquiries.totalDocs} require first response`}
        />
        <AdminMetric
          label="Published blogs"
          value={String(publishedBlogs.totalDocs)}
          detail="Reader-visible editorial content"
          tone="navy"
        />
      </div>

      <div className="mt-8">
        <div className="mb-4">
          <h3 className="text-lg font-semibold text-[#14283F]">Workspace insights</h3>
          <p className="mt-1 text-xs text-[#7B8793]">A short status from every control area</p>
        </div>
        <InsightGrid insights={liveInsights} />
      </div>

      <div className="mt-8 grid gap-6 xl:grid-cols-[1.35fr_.65fr]">
        <AdminCard
          title="Latest property activity"
          subtitle="Most recently submitted or updated listing records"
        >
          {recentListings.docs.length ? (
            <div className="divide-y divide-[#EDF0F2]">
              {recentListings.docs.map((listing) => (
                <div
                  key={listing.id}
                  className="flex flex-col justify-between gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="text-sm font-semibold">{listing.title}</p>
                    <p className="mt-1 text-xs text-[#7B8793]">
                      {listing.city} · {formatINR(listing.price)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <AdminStatus
                      tone={
                        listing.status === 'active'
                          ? 'teal'
                          : listing.status === 'rejected'
                            ? 'red'
                            : listing.status === 'pending'
                              ? 'gold'
                              : 'grey'
                      }
                    >
                      {listing.status}
                    </AdminStatus>
                    <span className="text-xs text-[#84909B]">
                      {date.format(new Date(listing.updatedAt))}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyAdminState
              title="No property activity yet"
              copy="Seller submissions will appear here as soon as listings are created."
            />
          )}
        </AdminCard>
        <AdminCard title="Recent account activity" subtitle="Newest marketplace app accounts">
          {recentUsers.docs.length ? (
            <div className="divide-y divide-[#EDF0F2]">
              {recentUsers.docs.map((account) => (
                <div
                  key={account.id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{account.name}</p>
                    <p className="truncate text-xs text-[#7B8793]">{account.email}</p>
                  </div>
                  <AdminStatus tone={account.status === 'active' ? 'teal' : 'red'}>
                    {account.role}
                  </AdminStatus>
                </div>
              ))}
            </div>
          ) : (
            <EmptyAdminState
              title="No accounts yet"
              copy="New buyer and seller registrations will be listed here."
            />
          )}
        </AdminCard>
      </div>
    </>
  )
}
