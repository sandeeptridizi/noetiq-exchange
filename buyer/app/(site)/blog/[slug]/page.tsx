import { cache } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { Markdown } from "@/components/content/markdown"
import { RecordPostView } from "@/components/content/post-view"
import { PropertyImage } from "@/components/property/property-image"
import { getPost } from "@/lib/api"
import { formatDate } from "@/lib/format"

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

  return (
    <article className="container-page max-w-3xl py-10">
      <RecordPostView slug={post.slug} />
      <Link href="/blog" className="text-sm font-semibold text-primary hover:underline dark:text-foreground">
        ← All articles
      </Link>
      {post.category && <p className="mt-6 text-xs font-bold tracking-wide text-brand-ink uppercase">{post.category}</p>}
      <h1 className="mt-2 text-3xl font-bold break-words sm:text-4xl">{post.title}</h1>
      <p className="mt-3 text-sm text-muted-foreground">
        {post.author && `${post.author} · `}
        {formatDate(post.publishedAt)}
      </p>
      {post.cover && <PropertyImage src={post.cover} alt="" eager className="mt-6 aspect-[16/9] w-full rounded-2xl" />}
      <div className="mt-8">
        <Markdown>{post.body}</Markdown>
      </div>
      {post.tags.length > 0 && (
        <ul className="mt-10 flex flex-wrap gap-2 border-t pt-6">
          {post.tags.map((t) => (
            <li key={t} className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
              #{t}
            </li>
          ))}
        </ul>
      )}
    </article>
  )
}
