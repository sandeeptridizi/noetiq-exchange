import { AdminBlogForm } from '@/components/admin-blog-form'
import { AdminPageHeader, AdminProtectedPreview } from '@/components/admin-ui'
import { getCurrentUser } from '@/lib/app-auth'

export default async function NewAdminBlogPage() {
  const user = await getCurrentUser()
  if (user?.role !== 'super-admin') {
    return (
      <AdminProtectedPreview
        eyebrow="Editorial workspace"
        title="Create a blog"
        copy="The blog editor is available to authenticated Super Admins."
        metrics={['Draft workflow', 'Publish controls', 'Article fields', 'Editorial access']}
      />
    )
  }

  return (
    <>
      <AdminPageHeader
        eyebrow="Editorial workspace"
        title="Create a blog"
        copy="Develop a new NOETIQ article and save it privately as a draft or publish it immediately."
      />
      <AdminBlogForm mode="create" />
    </>
  )
}
