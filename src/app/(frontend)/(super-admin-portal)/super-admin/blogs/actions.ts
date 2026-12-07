'use server'

import config from '@payload-config'
import { getPayload } from 'payload'
import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/app-auth'

const categories = [
  'market-insights',
  'buying-guides',
  'selling-guides',
  'investment',
  'lifestyle',
  'noetiq-news',
] as const

type BlogCategory = (typeof categories)[number]
type BlogField = 'title' | 'slug' | 'excerpt' | 'content' | 'category' | 'byline'

export type BlogActionState = {
  error?: string
  fieldErrors?: Partial<Record<BlogField, string>>
}

const text = (formData: FormData, key: BlogField) => String(formData.get(key) ?? '').trim()

function validateBlog(formData: FormData) {
  const values = {
    title: text(formData, 'title'),
    slug: text(formData, 'slug').toLowerCase(),
    excerpt: text(formData, 'excerpt'),
    content: text(formData, 'content'),
    category: text(formData, 'category'),
    byline: text(formData, 'byline'),
  }
  const fieldErrors: BlogActionState['fieldErrors'] = {}

  if (values.title.length < 4) fieldErrors.title = 'Enter a title of at least 4 characters.'
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(values.slug)) {
    fieldErrors.slug = 'Use lowercase letters, numbers, and single hyphens only.'
  }
  if (values.excerpt.length < 20) {
    fieldErrors.excerpt = 'Add a summary of at least 20 characters.'
  }
  if (values.content.length < 80) {
    fieldErrors.content = 'Add an article body of at least 80 characters.'
  }
  if (!categories.includes(values.category as BlogCategory)) {
    fieldErrors.category = 'Choose a valid blog category.'
  }
  if (!values.byline) fieldErrors.byline = 'Add an author or editorial byline.'

  return {
    values: { ...values, category: values.category as BlogCategory },
    fieldErrors,
    valid: Object.keys(fieldErrors).length === 0,
  }
}

async function requireSuperAdmin() {
  const user = await getCurrentUser()
  if (!user || user.role !== 'super-admin') return null
  return user
}

export async function createBlogAction(
  _state: BlogActionState,
  formData: FormData,
): Promise<BlogActionState> {
  const user = await requireSuperAdmin()
  if (!user) return { error: 'An authenticated Super Admin session is required.' }

  const { values, fieldErrors, valid } = validateBlog(formData)
  if (!valid) return { fieldErrors, error: 'Review the highlighted blog details.' }

  try {
    const payload = await getPayload({ config })
    await payload.create({
      collection: 'blogs',
      overrideAccess: false,
      user,
      draft: formData.get('intent') !== 'publish',
      data: values,
    })
  } catch {
    return {
      error: 'The blog could not be saved. Check that the slug is unique, then try again.',
    }
  }

  redirect('/super-admin/blogs')
}

export async function updateBlogAction(
  id: string,
  _state: BlogActionState,
  formData: FormData,
): Promise<BlogActionState> {
  const user = await requireSuperAdmin()
  if (!user) return { error: 'An authenticated Super Admin session is required.' }

  const { values, fieldErrors, valid } = validateBlog(formData)
  if (!valid) return { fieldErrors, error: 'Review the highlighted blog details.' }

  try {
    const payload = await getPayload({ config })
    await payload.update({
      collection: 'blogs',
      id,
      overrideAccess: false,
      user,
      draft: formData.get('intent') !== 'publish',
      data: values,
    })
  } catch {
    return {
      error: 'The blog could not be updated. Check that the slug is unique, then try again.',
    }
  }

  redirect('/super-admin/blogs')
}

export async function deleteBlogAction(
  id: string,
  _state: BlogActionState,
): Promise<BlogActionState> {
  const user = await requireSuperAdmin()
  if (!user) return { error: 'An authenticated Super Admin session is required.' }

  try {
    const payload = await getPayload({ config })
    await payload.delete({
      collection: 'blogs',
      id,
      overrideAccess: false,
      user,
    })
  } catch {
    return { error: 'The blog could not be deleted. Please try again.' }
  }

  redirect('/super-admin/blogs')
}
