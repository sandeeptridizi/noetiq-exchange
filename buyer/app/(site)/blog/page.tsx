import type { Metadata } from "next"
import Link from "next/link"

import { PropertyImage } from "@/components/property/property-image"
import { getPosts } from "@/lib/api"
import { formatDate } from "@/lib/format"
import { cn } from "@/lib/utils"

export const metadata: Metadata = {
  title: "Blog",
  description: "Market insights, investment and leasing guides for commercial real estate in India.",
}

type Props = { searchParams: Promise<{ category?: string | string[]; page?: string | string[] }> }

const blogHref = (category?: string, page = 1) => {
  const query = new URLSearchParams()
  if (category) query.set("category", category)
  if (page > 1) query.set("page", String(page))
  return query.size ? `/blog?${query}` : "/blog"
}

export default async function BlogPage({ searchParams }: Props) {
  const params = await searchParams
  const category = typeof params.category === "string" ? params.category.slice(0, 80) : undefined
  const page = Math.min(500, Math.max(1, Math.trunc(Number(params.page)) || 1))
  const list = await getPosts({ category, page })
  const pages = Math.ceil(list.total / list.pageSize)

  return (
    <div className="container-page py-10">
      <h1 className="text-3xl font-bold">Blog</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">
        Market insights, investment and leasing guides for commercial property.
      </p>

      {list.categories.length > 0 && (
        <nav aria-label="Categories" className="mt-6 flex flex-wrap gap-2">
          {[{ slug: undefined, name: "All" }, ...list.categories].map((c) => (
            <Link
              key={c.slug ?? "all"}
              href={blogHref(c.slug)}
              aria-current={c.slug === category ? "page" : undefined}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-sm font-medium hover:bg-muted",
                c.slug === category && "border-primary bg-primary text-primary-foreground hover:bg-primary/90"
              )}
            >
              {c.name}
            </Link>
          ))}
        </nav>
      )}

      {list.items.length === 0 ? (
        <p className="mt-10 rounded-2xl border border-dashed px-6 py-16 text-center text-muted-foreground">
          No articles here yet.
        </p>
      ) : (
        <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {list.items.map((p) => (
            <li key={p.slug} className="relative flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-card transition hover:shadow-md">
              <PropertyImage src={p.cover} alt="" className="aspect-[16/9] w-full" />
              <div className="flex flex-1 flex-col p-5">
                {p.category && <p className="text-xs font-bold tracking-wide text-brand uppercase">{p.category}</p>}
                <h2 className="mt-1.5 text-lg leading-snug font-bold break-words">
                  <Link href={`/blog/${p.slug}`} className="after:absolute after:inset-0">
                    {p.title}
                  </Link>
                </h2>
                {p.excerpt && <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{p.excerpt}</p>}
                <p className="mt-auto pt-4 text-xs text-muted-foreground">
                  {p.author && `${p.author} · `}
                  {formatDate(p.publishedAt)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}

      {pages > 1 && (
        <nav aria-label="Pages" className="mt-10 flex items-center justify-center gap-4 text-sm font-semibold">
          {page > 1 && (
            <Link href={blogHref(category, page - 1)} className="rounded-full border px-4 py-2 hover:bg-muted">
              Newer
            </Link>
          )}
          <span className="font-normal text-muted-foreground">
            Page {page} of {pages}
          </span>
          {page < pages && (
            <Link href={blogHref(category, page + 1)} className="rounded-full border px-4 py-2 hover:bg-muted">
              Older
            </Link>
          )}
        </nav>
      )}
    </div>
  )
}
