import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPublishedBlogBySlug, getPublishedBlogs } from '@/lib/public-content'
import type { Media } from '@/payload-types'

export const dynamic = 'force-static'
export const dynamicParams = true

export async function generateStaticParams() {
  const blogs = await getPublishedBlogs()
  return blogs.length ? blogs.map((blog) => ({ slug: blog.slug })) : [{ slug: '__no-insights__' }]
}

export default async function InsightDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const blog = await getPublishedBlogBySlug(slug)
  if (!blog) notFound()
  const image = typeof blog.featuredImage === 'object' ? (blog.featuredImage as Media) : null

  return (
    <article>
      <header className="bg-[#14283F] px-6 py-20 text-white lg:px-12">
        <div className="mx-auto max-w-4xl">
          <Link href="/insights" className="text-xs font-semibold text-[#D2B477]">
            ← All insights
          </Link>
          <p className="mt-10 text-[10px] font-bold uppercase tracking-[.18em] text-[#D2B477]">
            {blog.category.replaceAll('-', ' ')}
          </p>
          <h1 className="mt-4 font-serif text-4xl leading-tight sm:text-5xl lg:text-6xl">
            {blog.title}
          </h1>
          <p className="mt-6 text-base leading-8 text-white/60">{blog.excerpt}</p>
          <p className="mt-8 text-sm text-white/45">
            {blog.byline || 'NOETIQ Editorial'} ·{' '}
            {new Date(blog.updatedAt).toLocaleDateString('en-IN', {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
          </p>
        </div>
      </header>
      {image?.url && (
        <div className="mx-auto -mt-1 max-w-5xl px-6 pt-10">
          <div className="relative aspect-[16/9] overflow-hidden rounded-3xl">
            <Image
              src={image.url}
              alt={image.alt || blog.title}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 1024px"
              className="object-cover"
            />
          </div>
        </div>
      )}
      <div className="mx-auto max-w-3xl px-6 py-16">
        <div className="whitespace-pre-line text-base leading-9 text-[#455563]">{blog.content}</div>
        <div className="mt-12 border-t border-[#E5E9EC] pt-8">
          <Link href="/insights" className="text-sm font-semibold text-[#167D83]">
            Browse more insights →
          </Link>
        </div>
      </div>
    </article>
  )
}
