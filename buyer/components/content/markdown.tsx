import type { ComponentPropsWithoutRef } from "react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"

import { assetUrl } from "@/lib/http"
import { cn } from "@/lib/utils"

type Tag = "h2" | "h3" | "h4" | "p" | "ul" | "ol" | "a" | "blockquote" | "th" | "td" | "pre" | "hr"

/** An element with the site's classes. `node` is react-markdown's, not an HTML attribute. */
function styled<T extends Tag>(tag: T, className: string) {
  return function Styled({ node, ...props }: ComponentPropsWithoutRef<T> & { node?: unknown }) {
    const Element = tag as React.ElementType
    void node
    return <Element {...props} className={cn(className)} />
  }
}

// The page already has its h1, so headings in the text start at h2.
const h2 = styled("h2", "mt-10 mb-3 text-2xl font-bold")

const components = {
  h1: h2,
  h2,
  h3: styled("h3", "mt-8 mb-2 text-xl font-bold"),
  h4: styled("h4", "mt-6 mb-2 font-bold"),
  p: styled("p", "my-4"),
  ul: styled("ul", "my-4 list-disc space-y-1.5 pl-6"),
  ol: styled("ol", "my-4 list-decimal space-y-1.5 pl-6"),
  a: styled("a", "font-medium text-primary underline underline-offset-4 dark:text-foreground"),
  blockquote: styled("blockquote", "my-6 border-l-4 border-brand pl-4 text-muted-foreground"),
  th: styled("th", "border bg-muted px-3 py-2 text-left font-semibold"),
  td: styled("td", "border px-3 py-2 align-top"),
  pre: styled("pre", "my-6 overflow-x-auto rounded-xl bg-muted p-4 font-mono text-sm"),
  hr: styled("hr", "my-8"),
}

/** Blog and page text written in the admin panel. Raw HTML in it is not rendered. */
export function Markdown({ children }: { children: string }) {
  return (
    <div className="leading-7 break-words [&>:first-child]:mt-0">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          ...components,
          img: ({ src, alt }) => (
            // eslint-disable-next-line @next/next/no-img-element -- author-supplied URLs from any host
            <img className="my-6 h-auto max-w-full rounded-xl" src={typeof src === "string" ? assetUrl(src) : src} alt={alt ?? ""} loading="lazy" />
          ),
          table: ({ children }) => (
            <div className="my-6 overflow-x-auto">
              <table className="w-full border-collapse text-sm">{children}</table>
            </div>
          ),
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  )
}
