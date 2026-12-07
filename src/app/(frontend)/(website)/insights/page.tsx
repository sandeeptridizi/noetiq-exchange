import Image from 'next/image'
import Link from 'next/link'
import { EmptyCollection, PublicPageHero } from '@/components/public-site'
import { getPublishedBlogs } from '@/lib/public-content'
import type { Media } from '@/payload-types'

export default async function InsightsPage() {
  const blogs = await getPublishedBlogs()
  return (
    <>
      <PublicPageHero
        eyebrow="Insights & analysis"
        title="Commercial property perspective for better decisions."
        copy="Read NOETIQ’s view on markets, buying, selling, leasing, investment, and the places shaping Indian business."
      />
      <section className="bg-[#F4F6F8] px-6 py-20 lg:px-12">
        <div className="mx-auto max-w-[1344px]">
          {blogs.length ? (
            <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
              {blogs.map((blog) => {
                const image =
                  typeof blog.featuredImage === 'object' ? (blog.featuredImage as Media) : null
                return (
                  <article key={blog.id} className="overflow-hidden rounded-2xl bg-white shadow-sm">
                    <Link href={`/insights/${blog.slug}`}>
                      <div className="relative h-52 bg-[#14283F]">
                        {image?.url ? (
                          <Image
                            src={image.url}
                            alt={image.alt || blog.title}
                            fill
                            sizes="(max-width: 768px) 100vw, 33vw"
                            className="object-cover"
                          />
                        ) : (
                          <div className="absolute inset-0 bg-[linear-gradient(135deg,#14283F,#167D83_70%,#D2B477)]" />
                        )}
                      </div>
                      <div className="p-6">
                        <p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#167D83]">
                          {blog.category.replaceAll('-', ' ')}
                        </p>
                        <h2 className="mt-3 font-serif text-2xl leading-tight">{blog.title}</h2>
                        <p className="mt-3 line-clamp-3 text-sm leading-7 text-[#687684]">
                          {blog.excerpt}
                        </p>
                        <p className="mt-6 text-xs font-semibold text-[#167D83]">Read insight →</p>
                      </div>
                    </Link>
                  </article>
                )
              })}
            </div>
          ) : (
            <EmptyCollection
              title="The editorial desk is preparing its first insights."
              copy="Published NOETIQ articles will appear here after editorial review."
            />
          )}
        </div>
      </section>
    </>
  )
}
