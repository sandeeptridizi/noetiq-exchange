/**
 * Helpers for the content pages written in the admin panel (/[slug]).
 * Headings are read from the Markdown on the server, and their ids must match
 * the ones the Markdown component gives the rendered headings: both go
 * through `headingId`.
 */

/** Slugs of legal documents. They share a layout, a sidebar and the footer's bottom bar. */
export const isLegalPage = (slug: string) => /terms|privacy|disclaimer|policy|refund|cookie/.test(slug)

// The order a reader expects; any other legal page follows, by title.
const LEGAL_ORDER = ["privacy", "terms", "cookie-policy", "refund-policy", "listing-policy", "disclaimer"]

export function sortLegal<T extends { slug: string; title: string }>(pages: T[]) {
  const rank = (slug: string) => {
    const i = LEGAL_ORDER.indexOf(slug)
    return i === -1 ? LEGAL_ORDER.length : i
  }
  return [...pages].sort((a, b) => rank(a.slug) - rank(b.slug) || a.title.localeCompare(b.title))
}

export interface PageHeading {
  id: string
  /** The section number the author wrote ("3" for "## 3. Sharing"), if any. */
  number?: string
  text: string
}

const NUMBERED = /^(\d+(?:\.\d+)*)[.)]\s+(.*)$/

/** Splits "3. How we share data" into its number and its text. */
export function splitNumber(text: string) {
  const match = NUMBERED.exec(text.trim())
  return match ? { number: match[1], text: match[2] } : { number: undefined, text: text.trim() }
}

/** "3. How we share data" → "how-we-share-data". */
export function headingId(text: string) {
  return (
    splitNumber(text)
      .text.toLowerCase()
      .replace(/&/g, " and ")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "section"
  )
}

/** Inline Markdown as the reader sees it: links, emphasis and code reduced to their text. */
function plain(text: string) {
  return text
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_`~]/g, "")
    .trim()
}

/** The page's `## ` headings, for the contents list. Fenced code is skipped. */
export function extractHeadings(markdown: string): PageHeading[] {
  const headings: PageHeading[] = []
  let fenced = false
  for (const line of markdown.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced
    if (fenced) continue
    // `# ` renders as h2 too, because the page already has its h1.
    const match = /^#{1,2}\s+(.+?)\s*#*\s*$/.exec(line)
    if (!match) continue
    const text = plain(match[1])
    headings.push({ id: headingId(text), ...splitNumber(text) })
  }
  return headings
}

/** Minutes to read, at 200 words a minute. */
export function readingMinutes(markdown: string) {
  const words = plain(markdown.replace(/[#>|-]/g, " ")).split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.round(words / 200))
}
