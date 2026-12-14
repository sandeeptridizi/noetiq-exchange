import { cache } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { Markdown } from "@/components/content/markdown"
import { getPage } from "@/lib/api"
import { formatDate } from "@/lib/format"

type Params = { params: Promise<{ slug: string }> }

/** One API call per request, shared by the metadata and the page. */
const loadPage = cache(getPage)

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const page = await loadPage((await params).slug)
  if (!page) return { title: "Page not found" }
  return { title: page.seoTitle || page.title, description: page.seoDescription || undefined }
}

/** Pages written in the admin panel: about, terms, privacy and the like. */
export default async function ContentPage({ params }: Params) {
  const page = await loadPage((await params).slug)
  if (!page) notFound()

  return (
    <article className="container-page max-w-3xl py-10">
      <h1 className="text-3xl font-bold break-words sm:text-4xl">{page.title}</h1>
      <p className="mt-3 text-sm text-muted-foreground">Last updated {formatDate(page.updatedAt)}</p>
      <div className="mt-8">
        <Markdown>{page.body}</Markdown>
      </div>
    </article>
  )
}
