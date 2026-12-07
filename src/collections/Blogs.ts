import type { Access, CollectionConfig, Where } from 'payload'
import { revalidateTag } from 'next/cache'

type AuthUser = {
  collection?: string
  role?: string
}

function isBlogManager(user: AuthUser | null | undefined) {
  return (
    user?.collection === 'admins' || (user?.collection === 'users' && user.role === 'super-admin')
  )
}

const canManageBlogs: Access = ({ req }) => {
  const user = req.user as AuthUser | null
  return isBlogManager(user)
}

const canReadBlogs: Access = ({ req }) => {
  if (isBlogManager(req.user as AuthUser | null)) return true
  return { _status: { equals: 'published' } } satisfies Where
}

export const Blogs: CollectionConfig = {
  slug: 'blogs',
  admin: {
    group: 'Editorial',
    useAsTitle: 'title',
    defaultColumns: ['title', 'category', '_status', 'updatedAt'],
  },
  access: {
    create: canManageBlogs,
    read: canReadBlogs,
    update: canManageBlogs,
    delete: canManageBlogs,
  },
  hooks: {
    afterChange: [
      ({ doc, previousDoc }) => {
        revalidateTag('published-blogs', 'max')
        if (previousDoc?.slug) revalidateTag(`published-blog:${previousDoc.slug}`, 'max')
        if (doc.slug) revalidateTag(`published-blog:${doc.slug}`, 'max')
      },
    ],
    afterDelete: [
      ({ doc }) => {
        revalidateTag('published-blogs', 'max')
        if (doc.slug) revalidateTag(`published-blog:${doc.slug}`, 'max')
      },
    ],
  },
  fields: [
    { name: 'title', type: 'text', required: true },
    { name: 'slug', type: 'slug', useAsSlug: 'title', unique: true, index: true },
    {
      name: 'excerpt',
      type: 'textarea',
      required: true,
      admin: {
        description: 'A concise summary for blog cards and search results.',
      },
    },
    {
      name: 'content',
      type: 'textarea',
      required: true,
      admin: {
        description: 'The complete article body.',
      },
    },
    {
      name: 'category',
      type: 'select',
      required: true,
      defaultValue: 'market-insights',
      options: [
        { label: 'Market Insights', value: 'market-insights' },
        { label: 'Buying Guides', value: 'buying-guides' },
        { label: 'Selling Guides', value: 'selling-guides' },
        { label: 'Investment', value: 'investment' },
        { label: 'Lifestyle', value: 'lifestyle' },
        { label: 'NOETIQ News', value: 'noetiq-news' },
      ],
      admin: { position: 'sidebar' },
    },
    {
      name: 'byline',
      type: 'text',
      defaultValue: 'NOETIQ Editorial',
      admin: { position: 'sidebar' },
    },
    {
      name: 'featuredImage',
      type: 'upload',
      relationTo: 'media',
      admin: { position: 'sidebar' },
    },
  ],
  versions: {
    drafts: true,
    maxPerDoc: 25,
  },
  timestamps: true,
}
