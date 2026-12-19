import { cache } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { TbArrowLeft, TbArrowRight, TbCalendarEvent, TbClock, TbTag } from "react-icons/tb"

import { Markdown } from "@/components/content/markdown"
import { RecordPostView } from "@/components/content/post-view"
import { PropertyImage } from "@/components/property/property-image"
import { PageHero } from "@/components/site/page-hero"
import { getPost } from "@/lib/api"
import { formatDate } from "@/lib/format"
import { readingMinutes } from "@/lib/pages"
import { cn } from "@/lib/utils"

type Params = { params: Promise<{ slug: string }> }

/** One API call per request, shared by the metadata and the page. */
const loadPost = cache(getPost)

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const post = await loadPost((await params).slug)
  if (!post) return { title: "Article not found" }
  const title = post.seoTitle || post.title
  const description = post.seoDescription || post.excerpt || undefined
  return {
    title,
    description,
    openGraph: { title, description, type: "article", images: post.cover ? [post.cover] : undefined },
  }
}

export default async function BlogPostPage({ params }: Params) {
  const post = await loadPost((await params).slug)
  if (!post) notFound()

  const minutes = readingMinutes(post.body)

  return (
    <>
      <RecordPostView slug={post.slug} />
      <PageHero
        overlap={!!post.cover}
        crumbs={[{ label: "Home", href: "/" }, { label: "Blog", href: "/blog" }, { label: post.category ?? "Article" }]}
        eyebrow={post.category ?? "Insights"}
        title={post.title}
        description={post.excerpt || undefined}
      >
        <ul className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-white/70">
          {post.author && (
            <li className="inline-flex items-center gap-2.5">
              <span className="flex size-8 items-center justify-center rounded-full bg-brand gilt text-xs font-bold">{post.author.slice(0, 1)}</span>
              <span className="font-medium text-white">{post.author}</span>
            </li>
          )}
          <li className="inline-flex items-center gap-2">
            <TbCalendarEvent className="size-4 text-gold" />
            {formatDate(post.publishedAt)}
          </li>
          <li className="inline-flex items-center gap-2">
            <TbClock className="size-4 text-gold" />
            {minutes} min read
          </li>
        </ul>
      </PageHero>

      <article className={cn("relative container-page max-w-4xl", post.cover ? "-mt-20 sm:-mt-24" : "pt-10")}>
        {post.cover && (
          <div className="rounded-[1.75rem] bg-card p-2 shadow-2xl ring-1 shadow-black/15 ring-gold/25">
            <PropertyImage src={post.cover} alt="" eager className="aspect-[16/9] w-full rounded-[1.4rem]" />
          </div>
        )}

        <div className="relative mt-8 rounded-3xl border bg-card px-5 py-8 shadow-sm sm:px-12 sm:py-12">
          <span aria-hidden className="absolute inset-x-12 top-0 h-0.5 rounded-b-full bg-(image:--gilt)" />
          <Markdown>{post.body}</Markdown>

          {post.tags.length > 0 && (
            <ul className="mt-10 flex flex-wrap items-center gap-2 border-t pt-6">
              <li className="mr-1 inline-flex items-center gap-1.5 text-xs font-bold tracking-[0.16em] text-brand-ink uppercase">
                <TbTag className="size-3.5" /> Tags
              </li>
              {post.tags.map((t) => (
                <li key={t} className="rounded-full border border-brand/30 bg-brand-soft px-3 py-1 text-xs font-semibold text-brand-ink">
                  #{t}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Onward: back to the list, or out to the listings. */}
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <Link
            href="/blog"
            className="group flex items-center gap-4 rounded-2xl border bg-card p-5 transition-all hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-lg hover:shadow-brand/10"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-ink transition-colors group-hover:bg-brand group-hover:text-brand-foreground">
              <TbArrowLeft className="size-5" />
            </span>
            <span>
              <span className="block text-xs font-bold tracking-[0.16em] text-muted-foreground uppercase">Keep reading</span>
              <span className="block font-semibold">All articles</span>
            </span>
          </Link>
          <Link
            href="/search"
            className="group relative isolate flex items-center justify-end gap-4 overflow-hidden rounded-2xl bg-onyx p-5 text-right text-white ring-1 ring-gold/25 transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-gold/15"
          >
            <div aria-hidden className="absolute inset-0 -z-10 gold-grid" />
            <span>
              <span className="block text-xs font-bold tracking-[0.16em] text-gold uppercase">Ready to look?</span>
              <span className="block font-semibold">Browse verified listings</span>
            </span>
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand gilt">
              <TbArrowRight className="size-5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </Link>
        </div>
      </article>
    </>
  )
}
