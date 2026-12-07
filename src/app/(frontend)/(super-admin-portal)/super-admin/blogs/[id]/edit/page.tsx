import config from '@payload-config'
import { getPayload } from 'payload'
import { notFound } from 'next/navigation'
import { AdminBlogForm } from '@/components/admin-blog-form'
import { AdminPageHeader, AdminProtectedPreview } from '@/components/admin-ui'
import { getCurrentUser } from '@/lib/app-auth'

export default async function EditAdminBlogPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser()
  if (user?.role !== 'super-admin') {
    return (
      <AdminProtectedPreview
        eyebrow="Editorial workspace"
        title="Edit blog"
        copy="Draft content and editorial controls are available to authenticated Super Admins."
        metrics={['Draft workflow', 'Publish controls', 'Version history', 'Editorial access']}
      />
    )
  }

  const { id } = await params
  const payload = await getPayload({ config })
  let blog
  try {
    blog = await payload.findByID({
      collection: 'blogs',
      id,
      overrideAccess: false,
      user,
      draft: true,
      depth: 0,
    })
  } catch {
    notFound()
  }

  return (
    <>
      <AdminPageHeader
        eyebrow="Editorial workspace"
        title="Edit blog"
        copy="Refine this article, preserve it as a private draft, or publish the latest version."
      />
      <AdminBlogForm
        mode="edit"
        id={String(blog.id)}
        values={{
          title: blog.title,
          slug: blog.slug ?? '',
          excerpt: blog.excerpt,
          content: blog.content,
          category: blog.category,
          byline: blog.byline ?? 'NOETIQ Editorial',
        }}
      />
    </>
  )
}
