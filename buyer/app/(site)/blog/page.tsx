import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { TbArrowLeft, TbArrowRight, TbArrowUpRight, TbCalendarEvent, TbNews } from "react-icons/tb"

import { PropertyImage } from "@/components/property/property-image"
import { GoldDivider, Medallion } from "@/components/site/gold"
import { PageHero } from "@/components/site/page-hero"
import { getPosts } from "@/lib/api"
import { ApiError } from "@/lib/http"
import { formatDate } from "@/lib/format"
import { cn } from "@/lib/utils"

export const metadata: Metadata = {
  title: "Blog",
  description: "Market insights, investment and leasing guides for commercial real estate in India.",
}

type Props = {
  searchParams: Promise<{ category?: string | string[]; cursor?: string | string[]; before?: string | string[] }>
}

/** `cursor` pages to older posts, `before` to newer ones; both come from the API as is. */
const blogHref = (category?: string, at?: { cursor?: string; before?: string }) => {
  const query = new URLSearchParams()
  if (category) query.set("category", category)
  if (at?.cursor) query.set("cursor", at.cursor)
  if (at?.before) query.set("before", at.before)
  return query.size ? `/blog?${query}` : "/blog"
}

const one = (v: string | string[] | undefined, max: number) => (typeof v === "string" && v.length <= max ? v : undefined)

export default async function BlogPage({ searchParams }: Props) {
  const params = await searchParams
  const category = typeof params.category === "string" ? params.category.slice(0, 80) : undefined
  const cursor = one(params.cursor, 1024)
  const before = cursor ? undefined : one(params.before, 1024)
  const list = await getPosts({ category, cursor, before }).catch((error) => {
    // A cursor from an old link that no longer reads: start from the newest posts.
    if ((cursor || before) && error instanceof ApiError && error.status === 400) redirect(blogHref(category))
    throw error
  })

  // The newest article leads the first page as a feature; the rest form the grid.
  const firstPage = !cursor && !before
  const [lead, ...rest] = firstPage ? list.items : [undefined, ...list.items]
  const categoryName = list.categories.find((c) => c.slug === category)?.name

  return (
    <>
      <PageHero
        crumbs={[{ label: "Home", href: "/" }, { label: "Blog", href: category ? "/blog" : undefined }, ...(categoryName ? [{ label: categoryName }] : [])]}
        eyebrow="Insights & guides"
        title="Commercial real estate,"
        highlight="decoded."
        description="Market insights, investment and leasing guides for commercial property in India."
        aside={
          <p className="inline-flex items-center gap-2 rounded-full border border-gold/30 bg-white/5 px-4 py-2 text-sm text-white/75 backdrop-blur-md">
            <TbNews className="size-4 text-gold" />
            <span className="font-semibold text-gold">{list.total.toLocaleString("en-IN")}</span>
            {list.total === 1 ? "article" : "articles"}
          </p>
        }
      >
        {list.categories.length > 0 && (
          <nav aria-label="Categories" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
            {[{ slug: undefined, name: "All" }, ...list.categories].map((c) => {
              const active = c.slug === category
              return (
                <Link
                  key={c.slug ?? "all"}
                  href={blogHref(c.slug)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium transition-all duration-300",
                    active
                      ? "border-transparent bg-brand gilt font-semibold shadow-lg shadow-gold/20"
                      : "border-white/15 bg-white/5 text-white/80 backdrop-blur-md hover:-translate-y-0.5 hover:border-gold/60 hover:bg-gold/15 hover:text-gold"
                  )}
                >
                  {c.name}
                </Link>
              )
            })}
          </nav>
        )}
      </PageHero>

      <div className="container-page pt-12">
        {list.items.length === 0 ? (
          <div className="flex flex-col items-center rounded-3xl border bg-card px-6 py-20 text-center">
            <Medallion icon={TbNews} />
            <h2 className="mt-6 text-xl font-bold">No articles here yet</h2>
            <GoldDivider className="mt-3" />
            <p className="mt-3 max-w-sm text-sm text-muted-foreground">New guides and market notes are on the way. Check back soon.</p>
            {category && (
              <Link href="/blog" className="mt-6 inline-flex h-10 items-center rounded-full bg-brand gilt px-5 text-sm font-semibold">
                See all articles
              </Link>
            )}
          </div>
        ) : (
          <>
            {lead && (
              <article className="group relative isolate grid overflow-hidden rounded-3xl border bg-card shadow-sm transition-all duration-500 hover:border-brand/50 hover:shadow-2xl hover:shadow-brand/15 lg:grid-cols-[1.2fr_1fr]">
                <div className="relative aspect-[16/9] overflow-hidden lg:aspect-auto lg:min-h-[22rem]">
                  <PropertyImage src={lead.cover} alt="" eager className="size-full transition-transform duration-700 group-hover:scale-105 lg:absolute lg:inset-0" />
                  <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-onyx/60 via-transparent to-transparent lg:bg-gradient-to-r lg:from-transparent lg:to-onyx/10" />
                  <span className="absolute top-4 left-4 rounded-full bg-brand gilt px-3 py-1 text-[0.7rem] font-bold tracking-[0.14em] uppercase shadow-md">
                    Latest
                  </span>
                </div>
                <div className="flex flex-col justify-center p-6 sm:p-10">
                  {lead.category && (
                    <p className="flex items-center gap-2.5 text-xs font-bold tracking-[0.18em] text-brand-ink uppercase">
                      <span aria-hidden className="flex items-center">
                        <span className="h-px w-6 bg-gradient-to-r from-transparent to-brand" />
                        <span className="size-1.5 rotate-45 bg-brand" />
                      </span>
                      {lead.category}
                    </p>
                  )}
                  <h2 className="mt-3 text-2xl leading-tight font-bold break-words sm:text-3xl">
                    <Link href={`/blog/${lead.slug}`} className="transition-colors after:absolute after:inset-0 group-hover:text-brand-ink">
                      {lead.title}
                    </Link>
                  </h2>
                  {lead.excerpt && <p className="mt-4 line-clamp-4 leading-relaxed text-muted-foreground">{lead.excerpt}</p>}
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t pt-5">
                    <Byline author={lead.author} date={lead.publishedAt} />
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-brand-ink">
                      Read article <TbArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                    </span>
                  </div>
                </div>
              </article>
            )}

            {rest.length > 0 && (
              <ul className={cn("grid gap-6 sm:grid-cols-2 lg:grid-cols-3", lead && "mt-8")}>
                {rest.map((p) =>
                  p ? (
                    <li
                      key={p.slug}
                      className="group relative flex min-w-0 flex-col overflow-hidden rounded-3xl border bg-card shadow-xs transition-all duration-500 hover:-translate-y-1 hover:border-brand/50 hover:shadow-xl hover:shadow-brand/15"
                    >
                      <div className="relative overflow-hidden">
                        <PropertyImage src={p.cover} alt="" className="aspect-[16/9] w-full transition-transform duration-700 group-hover:scale-105" />
                        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-onyx/40 to-transparent" />
                        {p.category && (
                          <span className="absolute bottom-3 left-3 rounded-full bg-onyx/85 px-3 py-1 text-[0.65rem] font-bold tracking-[0.14em] text-gold uppercase ring-1 ring-gold/40 backdrop-blur">
                            {p.category}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-1 flex-col p-5 sm:p-6">
                        <h2 className="text-lg leading-snug font-bold break-words">
                          <Link href={`/blog/${p.slug}`} className="transition-colors after:absolute after:inset-0 group-hover:text-brand-ink">
                            {p.title}
                          </Link>
                        </h2>
                        {p.excerpt && <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{p.excerpt}</p>}
                        <div className="mt-auto pt-5">
                          <div className="flex items-center justify-between gap-3 border-t pt-4">
                            <Byline author={p.author} date={p.publishedAt} />
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-ink transition-all duration-300 group-hover:rotate-45 group-hover:bg-brand group-hover:text-brand-foreground">
                              <TbArrowUpRight className="size-4" />
                            </span>
                          </div>
                        </div>
                      </div>
                    </li>
                  ) : null
                )}
              </ul>
            )}
          </>
        )}

        {(list.prevCursor || list.nextCursor) && (
          <nav aria-label="Pages" className="mt-12 flex flex-col items-center gap-4">
            <GoldDivider />
            <div className="flex items-center gap-3 text-sm font-semibold">
              {list.prevCursor && (
                <Link
                  href={blogHref(category, { before: list.prevCursor })}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full border border-brand/50 bg-card px-5 transition-colors hover:bg-brand hover:text-brand-foreground"
                >
                  <TbArrowLeft className="size-4" /> Newer
                </Link>
              )}
              {list.nextCursor && (
                <Link
                  href={blogHref(category, { cursor: list.nextCursor })}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full bg-brand gilt px-5 shadow-md shadow-brand/20"
                >
                  Older <TbArrowRight className="size-4" />
                </Link>
              )}
            </div>
          </nav>
        )}
      </div>
    </>
  )
}

function Byline({ author, date }: { author?: string | null; date: string }) {
  return (
    <p className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
      {author && (
        <>
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-onyx text-[0.6rem] font-bold text-gold">
            {author.slice(0, 1)}
          </span>
          <span className="truncate font-medium text-foreground">{author}</span>
          <span aria-hidden className="size-1 rotate-45 bg-brand" />
        </>
      )}
      <TbCalendarEvent className="size-3.5 shrink-0 text-brand-ink" />
      <span className="shrink-0">{formatDate(date)}</span>
    </p>
  )
}
