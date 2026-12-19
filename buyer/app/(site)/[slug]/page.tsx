import { cache } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { TbArrowLeft, TbArrowRight, TbBuildingSkyscraper, TbCalendarEvent, TbClock, TbFileText, TbHeadset, TbListNumbers, TbMail, TbShieldCheck } from "react-icons/tb"

import { Markdown } from "@/components/content/markdown"
import { PageActions } from "@/components/content/page-actions"
import { MobileToc, PageToc } from "@/components/content/page-toc"
import { GoldDivider } from "@/components/site/gold"
import { GoldBreadcrumb, OnyxBackdrop } from "@/components/site/page-hero"
import { EMPTY_META, getMeta, getPage } from "@/lib/api"
import { formatDate } from "@/lib/format"
import { extractHeadings, isLegalPage, readingMinutes, sortLegal } from "@/lib/pages"
import { cn } from "@/lib/utils"

type Params = { params: Promise<{ slug: string }> }

/** One API call per request, shared by the metadata and the page. */
const loadPage = cache(getPage)

const ARTICLE_ID = "page-body"

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const page = await loadPage((await params).slug)
  if (!page) return { title: "Page not found" }
  const title = page.seoTitle || page.title
  const description = page.seoDescription || undefined
  return { title, description, openGraph: { title, description, type: "article" }, alternates: { canonical: `/${page.slug}` } }
}

/** Pages written in the admin panel: privacy, terms, about and the like. */
export default async function ContentPage({ params }: Params) {
  const { slug } = await params
  const [page, meta] = await Promise.all([loadPage(slug), getMeta().catch(() => EMPTY_META)])
  if (!page) notFound()

  const legal = isLegalPage(page.slug)
  const headings = extractHeadings(page.body)
  const minutes = readingMinutes(page.body)
  const documents = legal ? sortLegal(meta.pages.filter((p) => isLegalPage(p.slug))) : []
  const index = documents.findIndex((p) => p.slug === page.slug)
  const previous = index > 0 ? documents[index - 1] : undefined
  const next = index >= 0 && index < documents.length - 1 ? documents[index + 1] : undefined
  const hasSidebar = headings.length > 1 || documents.length > 1

  return (
    <>
      <Hero
        title={page.title}
        summary={page.seoDescription}
        legal={legal}
        updatedAt={page.updatedAt}
        minutes={minutes}
        sections={headings.length}
      />

      <div className={cn("container-page py-10 lg:py-14", hasSidebar ? "grid gap-10 lg:grid-cols-[16.5rem_minmax(0,1fr)] xl:gap-14" : "max-w-4xl")}>
        {hasSidebar && (
          <aside className="hidden lg:block print:hidden">
            <div className="no-scrollbar sticky top-24 max-h-[calc(100svh-7rem)] space-y-8 overflow-y-auto pb-6">
              {headings.length > 1 && <PageToc headings={headings} articleId={ARTICLE_ID} />}
              {documents.length > 1 && <DocumentNav documents={documents} current={page.slug} />}
            </div>
          </aside>
        )}

        <div className="min-w-0">
          {headings.length > 1 && <MobileToc headings={headings} />}

          <article id={ARTICLE_ID} className="rounded-3xl border bg-card px-5 py-8 text-[0.97rem] shadow-[0_1px_2px_rgb(0_0_0/0.03),0_8px_24px_-12px_rgb(0_0_0/0.08)] sm:px-10 sm:py-12 print:border-0 print:p-0 print:shadow-none">
            <Markdown anchors>{page.body}</Markdown>
            <p className="mt-12 flex items-center gap-2 border-t pt-6 text-xs text-muted-foreground">
              <TbCalendarEvent className="size-4" />
              This version was last updated on {formatDate(page.updatedAt)}.
            </p>
          </article>

          <HelpCard legal={legal} />

          {(previous || next) && (
            <nav aria-label="More legal documents" className="mt-6 grid gap-4 sm:grid-cols-2 print:hidden">
              {previous ? <Sibling page={previous} direction="previous" /> : <span className="hidden sm:block" />}
              {next && <Sibling page={next} direction="next" />}
            </nav>
          )}
        </div>
      </div>
    </>
  )
}

function Hero({ title, summary, legal, updatedAt, minutes, sections }: { title: string; summary: string; legal: boolean; updatedAt: string; minutes: number; sections: number }) {
  const Badge = legal ? TbShieldCheck : TbBuildingSkyscraper
  return (
    <section className="relative isolate overflow-hidden bg-onyx text-onyx-foreground print:bg-transparent print:text-foreground">
      <OnyxBackdrop />

      <div className="container-page py-12 sm:py-16 lg:py-20">
        <GoldBreadcrumb
          className="mb-7"
          crumbs={[{ label: "Home", href: "/" }, { label: legal ? "Legal" : "Company" }, { label: title }]}
        />

        <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-gold/10 px-3.5 py-1.5 text-xs font-semibold tracking-[0.16em] text-gold uppercase backdrop-blur-md motion-safe:animate-rise print:hidden">
          <Badge className="size-3.5" />
          {legal ? "Legal & policies" : "NOETIQ Exchange"}
        </span>
        <h1 className="mt-5 max-w-4xl text-4xl font-extrabold break-words text-white motion-safe:animate-rise sm:text-5xl print:text-foreground">{title}</h1>
        <GoldDivider inverted className="mt-5 print:hidden" />
        {summary && <p className="mt-5 max-w-3xl text-base leading-relaxed text-white/70 sm:text-lg print:text-muted-foreground">{summary}</p>}

        <div className="mt-8 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/65 print:text-muted-foreground">
            <li className="inline-flex items-center gap-2">
              <TbCalendarEvent className="size-4 text-gold" />
              Last updated {formatDate(updatedAt)}
            </li>
            <li className="inline-flex items-center gap-2">
              <TbClock className="size-4 text-gold" />
              {minutes} min read
            </li>
            {sections > 1 && (
              <li className="inline-flex items-center gap-2">
                <TbListNumbers className="size-4 text-gold" />
                {sections} sections
              </li>
            )}
          </ul>
          <PageActions />
        </div>
      </div>
    </section>
  )
}

function DocumentNav({ documents, current }: { documents: { slug: string; title: string }[]; current: string }) {
  return (
    <nav aria-label="Legal documents">
      <p className="mb-3 flex items-center gap-2 text-xs font-bold tracking-[0.16em] text-brand-ink uppercase">
        <span aria-hidden className="size-1.5 rotate-45 bg-brand" />
        Legal documents
      </p>
      <ul className="space-y-1">
        {documents.map((d) => {
          const active = d.slug === current
          return (
            <li key={d.slug}>
              <Link
                href={`/${d.slug}`}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm transition-colors",
                  active ? "bg-onyx font-semibold text-white shadow-sm" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <TbFileText className={cn("size-4 shrink-0", active ? "text-gold" : "text-muted-foreground/70")} />
                <span className="truncate">{d.title}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

function HelpCard({ legal }: { legal: boolean }) {
  return (
    <section className="mt-6 flex flex-col gap-5 rounded-3xl border bg-gradient-to-br from-brand-soft/80 via-card to-card p-6 sm:flex-row sm:items-center sm:p-8 print:hidden">
      <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand gilt shadow-sm">
        <TbHeadset className="size-6" />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="text-lg font-bold">{legal ? "Questions about this policy?" : "Have a question?"}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {legal
            ? "Our team replies within two working days. To request your data or raise a privacy complaint, write to our Grievance Officer."
            : "Our team is here to help with listings, your account or advertising."}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Link href="/contact?type=support" className="inline-flex h-10 items-center rounded-full bg-onyx px-5 text-sm font-semibold text-gold transition-colors hover:bg-onyx/90">
          Contact us
        </Link>
        {legal && (
          <a href="mailto:grievance@noetiq.exchange" className="inline-flex h-10 items-center gap-2 rounded-full border bg-card px-5 text-sm font-semibold hover:bg-muted">
            <TbMail className="size-4" />
            Grievance Officer
          </a>
        )}
      </div>
    </section>
  )
}

function Sibling({ page, direction }: { page: { slug: string; title: string }; direction: "previous" | "next" }) {
  const next = direction === "next"
  return (
    <Link
      href={`/${page.slug}`}
      className={cn("group flex items-center gap-4 rounded-2xl border bg-card p-5 transition-all hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-md", next && "flex-row-reverse text-right sm:col-start-2")}
    >
      <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground transition-colors group-hover:bg-brand group-hover:text-brand-foreground">
        {next ? <TbArrowRight className="size-5" /> : <TbArrowLeft className="size-5" />}
      </span>
      <span className="min-w-0">
        <span className="block text-xs font-semibold tracking-wide text-muted-foreground uppercase">{next ? "Next" : "Previous"}</span>
        <span className="block truncate font-semibold">{page.title}</span>
      </span>
    </Link>
  )
}
