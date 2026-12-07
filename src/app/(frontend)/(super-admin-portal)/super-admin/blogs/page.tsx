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

const categoryLabels: Record<string, string> = {
  'market-insights': 'Market Insights',
  'buying-guides': 'Buying Guides',
  'selling-guides': 'Selling Guides',
  investment: 'Investment',
  lifestyle: 'Lifestyle',
  'noetiq-news': 'NOETIQ News',
}

export default async function AdminBlogsPage() {
  const user = await getCurrentUser()
  const authorised = user?.role === 'super-admin'
  const payload = await getPayload({ config })
  const blogs = await payload.find({
    collection: 'blogs',
    overrideAccess: false,
    ...(authorised ? { user, draft: true } : {}),
    depth: 0,
    limit: 50,
    sort: '-updatedAt',
  })
  const published = blogs.docs.filter((blog) => blog._status === 'published').length
  const drafts = authorised ? blogs.totalDocs - published : 0

  return (
    <>
      <AdminPageHeader
        eyebrow="Editorial workspace"
        title="Blogs management"
        copy="Create, review, publish, and maintain NOETIQ editorial content from one focused workspace."
        action={authorised ? { label: 'Create blog', href: '/super-admin/blogs/new' } : undefined}
      />
      {!authorised && (
        <div className="mb-6">
          <SetupNotice title="Read-only public preview">
            Published blog records can be reviewed here. Drafts and editorial actions require an
            authenticated Super Admin session.
          </SetupNotice>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        <AdminMetric
          label={authorised ? 'All blogs' : 'Published blogs'}
          value={String(blogs.totalDocs)}
          detail={authorised ? 'Across the editorial workflow' : 'Visible in public queries'}
        />
        <AdminMetric
          label="Published"
          value={String(published)}
          detail="Available to readers"
          tone="teal"
        />
        <AdminMetric
          label="Drafts"
          value={authorised ? String(drafts) : '—'}
          detail={authorised ? 'Private editorial versions' : 'Protected editorial data'}
        />
      </div>
      <AdminCard
        title="Editorial library"
        subtitle="Latest blog records ordered by recent activity"
        className="mt-6"
      >
        {blogs.docs.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-[#E7EBEE] text-[10px] uppercase tracking-[.14em] text-[#84909B]">
                <tr>
                  <th className="pb-3">Article</th>
                  <th className="pb-3">Category</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3">Updated</th>
                  <th className="pb-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF0F2]">
                {blogs.docs.map((blog) => (
                  <tr key={blog.id}>
                    <td className="max-w-lg py-4 pr-6">
                      <p className="font-semibold text-[#14283F]">{blog.title}</p>
                      <p className="mt-1 line-clamp-1 text-xs text-[#7B8793]">{blog.excerpt}</p>
                    </td>
                    <td className="py-4 text-[#526170]">
                      {categoryLabels[blog.category] ?? blog.category}
                    </td>
                    <td className="py-4">
                      <AdminStatus tone={blog._status === 'published' ? 'teal' : 'gold'}>
                        {blog._status === 'published' ? 'Published' : 'Draft'}
                      </AdminStatus>
                    </td>
                    <td className="py-4 text-xs text-[#7B8793]">
                      {new Date(blog.updatedAt).toLocaleDateString('en-IN')}
                    </td>
                    <td className="py-4 text-right">
                      {authorised ? (
                        <Link
                          href={`/super-admin/blogs/${blog.id}/edit`}
                          className="font-semibold text-[#167D83]"
                        >
                          Edit
                        </Link>
                      ) : (
                        <span className="text-xs text-[#98A2AC]">Read only</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyAdminState
            title="No blogs yet"
            copy={
              authorised
                ? 'Create the first NOETIQ article to begin the editorial library.'
                : 'Published NOETIQ articles will appear here.'
            }
          />
        )}
      </AdminCard>
    </>
  )
}
