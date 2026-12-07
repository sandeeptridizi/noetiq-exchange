import config from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'
import type { Blog, Listing } from '@/payload-types'

export const getPublicListings = unstable_cache(
  async (): Promise<Listing[]> => {
    const payload = await getPayload({ config })
    const result = await payload.find({
      collection: 'listings',
      overrideAccess: false,
      where: { status: { equals: 'active' } },
      sort: '-featured,-createdAt',
      limit: 100,
      depth: 1,
    })
    return result.docs
  },
  ['public-listings'],
  { tags: ['public-listings'] },
)

export async function getPublicListingBySlug(slug: string): Promise<Listing | null> {
  return unstable_cache(
    async () => {
      const payload = await getPayload({ config })
      const result = await payload.find({
        collection: 'listings',
        overrideAccess: false,
        where: { and: [{ slug: { equals: slug } }, { status: { equals: 'active' } }] },
        limit: 1,
        depth: 1,
      })
      return result.docs[0] ?? null
    },
    ['public-listing', slug],
    { tags: ['public-listings', `public-listing:${slug}`] },
  )()
}

export const getPublishedBlogs = unstable_cache(
  async (): Promise<Blog[]> => {
    const payload = await getPayload({ config })
    const result = await payload.find({
      collection: 'blogs',
      overrideAccess: false,
      where: { _status: { equals: 'published' } },
      sort: '-updatedAt',
      limit: 50,
      depth: 1,
    })
    return result.docs
  },
  ['published-blogs'],
  { tags: ['published-blogs'] },
)

export async function getPublishedBlogBySlug(slug: string): Promise<Blog | null> {
  return unstable_cache(
    async () => {
      const payload = await getPayload({ config })
      const result = await payload.find({
        collection: 'blogs',
        overrideAccess: false,
        where: { and: [{ slug: { equals: slug } }, { _status: { equals: 'published' } }] },
        limit: 1,
        depth: 1,
      })
      return result.docs[0] ?? null
    },
    ['published-blog', slug],
    { tags: ['published-blogs', `published-blog:${slug}`] },
  )()
}
