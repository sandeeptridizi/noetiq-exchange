import { Children, isValidElement, type ComponentPropsWithoutRef, type ReactNode } from "react"
import ReactMarkdown, { type Components } from "react-markdown"
import remarkGfm from "remark-gfm"

import { assetUrl } from "@/lib/http"
import { headingId, splitNumber } from "@/lib/pages"
import { cn } from "@/lib/utils"

type Tag = "h3" | "h4" | "p" | "ul" | "ol" | "a" | "blockquote" | "th" | "td" | "pre" | "hr" | "strong"

/** An element with the site's classes. `node` is react-markdown's, not an HTML attribute. */
function styled<T extends Tag>(tag: T, className: string) {
  return function Styled({ node, ...props }: ComponentPropsWithoutRef<T> & { node?: unknown }) {
    const Element = tag as React.ElementType
    void node
    return <Element {...props} className={cn(className)} />
  }
}

/** The text of rendered children, for heading ids. */
function textOf(children: ReactNode): string {
  return Children.toArray(children)
    .map((child) => {
      if (typeof child === "string" || typeof child === "number") return String(child)
      if (isValidElement<{ children?: ReactNode }>(child)) return textOf(child.props.children)
      return ""
    })
    .join("")
}

type HeadingProps = ComponentPropsWithoutRef<"h2"> & { node?: unknown }

// The page already has its h1, so headings in the text start at h2.
function Heading2({ node, children, ...props }: HeadingProps) {
  void node
  return (
    <h2 {...props} className="mt-12 mb-4 text-2xl font-bold">
      {children}
    </h2>
  )
}

/**
 * A section heading the contents list links to. A leading "3." becomes a
 * numbered badge, and a # link appears on hover for sharing the section.
 */
function AnchoredHeading2({ node, children, ...props }: HeadingProps) {
  void node
  const text = textOf(children)
  const id = headingId(text)
  const { number, text: title } = splitNumber(text)
  return (
    <h2 {...props} id={id} className="group mt-14 mb-4 flex scroll-mt-28 items-start gap-3 text-xl font-bold sm:text-2xl">
      {number && (
        <span aria-hidden className="mt-0.5 inline-flex h-7 min-w-7 shrink-0 items-center justify-center rounded-lg bg-primary/8 px-1.5 text-sm font-bold text-primary tabular-nums sm:mt-1 dark:bg-white/10 dark:text-foreground">
          {number}
        </span>
      )}
      <span className="min-w-0">
        {number ? title : children}
        <a href={`#${id}`} aria-label={`Link to “${title}”`} className="ml-2 text-muted-foreground/50 no-underline opacity-0 transition-opacity group-hover:opacity-100 hover:text-brand-ink focus-visible:opacity-100 print:hidden">
          #
        </a>
      </span>
    </h2>
  )
}

function AnchoredHeading3({ node, children, ...props }: ComponentPropsWithoutRef<"h3"> & { node?: unknown }) {
  void node
  return (
    <h3 {...props} id={headingId(textOf(children))} className="mt-8 mb-3 scroll-mt-28 text-lg font-bold">
      {children}
    </h3>
  )
}

const components: Components = {
  h3: styled("h3", "mt-8 mb-3 text-xl font-bold"),
  h4: styled("h4", "mt-6 mb-2 font-bold"),
  p: styled("p", "my-4"),
  ul: styled("ul", "my-4 list-disc space-y-2 pl-6 marker:text-brand-ink"),
  ol: styled("ol", "my-4 list-decimal space-y-2 pl-6 marker:font-semibold marker:text-muted-foreground"),
  a: styled("a", "font-medium text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-primary dark:text-foreground dark:decoration-foreground/40"),
  strong: styled("strong", "font-semibold text-foreground"),
  // A quote is used as a highlighted summary or note box.
  blockquote: styled(
    "blockquote",
    "my-8 rounded-2xl border border-l-4 border-brand/25 border-l-brand bg-brand-soft/60 px-5 py-4 text-[0.95rem] text-foreground sm:px-6 [&>p]:my-2 [&>p:first-child]:mt-0 [&>p:last-child]:mb-0"
  ),
  th: styled("th", "border-b bg-muted/70 px-4 py-3 text-left text-xs font-semibold tracking-wide text-muted-foreground uppercase"),
  td: styled("td", "border-b px-4 py-3 align-top"),
  pre: styled("pre", "my-6 overflow-x-auto rounded-xl bg-muted p-4 font-mono text-sm"),
  hr: styled("hr", "my-10"),
  img: ({ src, alt }) => (
    // eslint-disable-next-line @next/next/no-img-element -- author-supplied URLs from any host
    <img className="my-6 h-auto max-w-full rounded-xl" src={typeof src === "string" ? assetUrl(src) : src} alt={alt ?? ""} loading="lazy" />
  ),
  table: ({ children }) => (
    <div className="my-6 overflow-x-auto rounded-xl border">
      <table className="w-full border-collapse text-sm [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr:nth-child(even)]:bg-muted/30">{children}</table>
    </div>
  ),
}

/**
 * Blog and page text written in the admin panel. Raw HTML in it is not rendered.
 * With `anchors`, sections get ids for a contents list (see lib/pages.ts).
 */
export function Markdown({ children, anchors = false }: { children: string; anchors?: boolean }) {
  const h2 = anchors ? AnchoredHeading2 : Heading2
  return (
    <div className="leading-7 break-words [&>:first-child]:mt-0">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={{ ...components, h1: h2, h2, ...(anchors ? { h3: AnchoredHeading3 } : {}) }}>
        {children}
      </ReactMarkdown>
    </div>
  )
}
