import type { CollectionConfig } from 'payload'
import { revalidateTag } from 'next/cache'

import { createFolderField, createTagField } from 'payload'

type AppUser = {
  collection?: string
  role?: 'buyer' | 'seller' | 'super-admin'
}

export const Media: CollectionConfig = {
  slug: 'media',
  access: {
    create: ({ req }) => {
      const user = req.user as AppUser | undefined
      if (user?.collection === 'admins') return true
      return user?.collection === 'users' && ['seller', 'super-admin'].includes(user.role ?? '')
    },
    read: () => true,
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
      required: true,
    },
    createFolderField({ relationTo: 'folders' }),
    createTagField({ relationTo: 'tags' }),
  ],
  hooks: {
    afterChange: [
      () => {
        revalidateTag('public-listings', 'max')
        revalidateTag('published-blogs', 'max')
      },
    ],
    afterDelete: [
      () => {
        revalidateTag('public-listings', 'max')
        revalidateTag('published-blogs', 'max')
      },
    ],
  },
  upload: {
    modifyResponseHeaders: ({ headers }) => {
      headers.set('Cache-Control', 'public, max-age=3600, s-maxage=3600')
      return headers
    },
  },
}
