/**
 * API facade for the buyer panel. Each function mirrors a REST endpoint the
 * Express backend will expose; today they resolve against mock data. Swap the
 * bodies for `fetch(`${API_URL}/...`)` calls without touching any page.
 */
import { PROPERTIES } from "./mock-data"
import type { Property, SearchFilters } from "./types"

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000"

/** GET /properties?… — pure so the search page can re-filter instantly. */
export function filterProperties(
  filters: SearchFilters,
  source: Property[] = PROPERTIES
): Property[] {
  const q = filters.q?.trim().toLowerCase()
  const result = source.filter((p) => {
    if (filters.city && p.city !== filters.city) return false
    if (filters.transaction && p.transaction !== filters.transaction) return false
    if (filters.categories?.length && !filters.categories.includes(p.category)) return false
    if (filters.minPrice != null && p.price < filters.minPrice) return false
    if (filters.maxPrice != null && p.price > filters.maxPrice) return false
    if (filters.minArea != null && p.areaSqft < filters.minArea) return false
    if (filters.maxArea != null && p.areaSqft > filters.maxArea) return false
    if (filters.furnishing?.length && !filters.furnishing.includes(p.furnishing)) return false
    if (filters.possession && p.possession !== filters.possession) return false
    if (filters.postedBy?.length && !filters.postedBy.includes(p.poster.type)) return false
    if (filters.verifiedOnly && !p.verified) return false
    if (filters.preLeasedOnly && !p.preLeased) return false
    if (q) {
      const hay = [p.title, p.locality, p.city, p.projectName, p.poster.company, p.address]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
      if (!q.split(/\s+/).every((word) => hay.includes(word))) return false
    }
    return true
  })

  switch (filters.sort) {
    case "newest":
      return result.sort((a, b) => +new Date(b.postedOn) - +new Date(a.postedOn))
    case "price-asc":
      return result.sort((a, b) => a.price - b.price)
    case "price-desc":
      return result.sort((a, b) => b.price - a.price)
    case "area-desc":
      return result.sort((a, b) => b.areaSqft - a.areaSqft)
    default:
      return result.sort((a, b) => Number(b.featured) - Number(a.featured) || b.views - a.views)
  }
}

/** GET /properties/:id */
export async function getProperty(id: string): Promise<Property | undefined> {
  return PROPERTIES.find((p) => p.id === id)
}

export function getPropertySync(id: string): Property | undefined {
  return PROPERTIES.find((p) => p.id === id)
}

/** GET /properties/:id/similar */
export async function getSimilar(p: Property, limit = 4): Promise<Property[]> {
  return PROPERTIES.filter((x) => x.id !== p.id)
    .map((x) => ({
      x,
      score:
        (x.category === p.category ? 3 : 0) +
        (x.city === p.city ? 2 : 0) +
        (x.transaction === p.transaction ? 1 : 0),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ x }) => x)
}

/** GET /properties?featured=true */
export async function getFeatured(): Promise<Property[]> {
  return PROPERTIES.filter((p) => p.featured)
}

/** GET /properties?preLeased=true */
export async function getInvestments(): Promise<Property[]> {
  return PROPERTIES.filter((p) => p.preLeased)
}

export async function getRecent(limit = 8): Promise<Property[]> {
  return filterProperties({ sort: "newest" }).slice(0, limit)
}

export function countByCategory() {
  const counts: Record<string, number> = {}
  for (const p of PROPERTIES) counts[p.category] = (counts[p.category] ?? 0) + 1
  return counts
}

/** Serialise filters to a /search query string and back. */
export function filtersToQuery(f: SearchFilters): string {
  const params = new URLSearchParams()
  if (f.q) params.set("q", f.q)
  if (f.city) params.set("city", f.city)
  if (f.transaction) params.set("tx", f.transaction)
  if (f.categories?.length) params.set("type", f.categories.join(","))
  if (f.minPrice != null) params.set("minPrice", String(f.minPrice))
  if (f.maxPrice != null) params.set("maxPrice", String(f.maxPrice))
  if (f.minArea != null) params.set("minArea", String(f.minArea))
  if (f.maxArea != null) params.set("maxArea", String(f.maxArea))
  if (f.furnishing?.length) params.set("furnishing", f.furnishing.join(","))
  if (f.possession) params.set("possession", f.possession)
  if (f.postedBy?.length) params.set("postedBy", f.postedBy.join(","))
  if (f.verifiedOnly) params.set("verified", "1")
  if (f.preLeasedOnly) params.set("preLeased", "1")
  if (f.sort && f.sort !== "relevance") params.set("sort", f.sort)
  return params.toString()
}

type RawParams = Record<string, string | string[] | undefined>

export function queryToFilters(raw: RawParams): SearchFilters {
  const get = (k: string) => {
    const v = raw[k]
    return Array.isArray(v) ? v[0] : v
  }
  const list = <T extends string>(k: string) =>
    get(k)?.split(",").filter(Boolean) as T[] | undefined
  const num = (k: string) => {
    const v = get(k)
    return v != null && v !== "" && !Number.isNaN(Number(v)) ? Number(v) : undefined
  }
  const tx = get("tx")
  return {
    q: get("q"),
    city: get("city"),
    transaction: tx === "buy" || tx === "lease" || tx === "rent" ? tx : undefined,
    categories: list("type"),
    minPrice: num("minPrice"),
    maxPrice: num("maxPrice"),
    minArea: num("minArea"),
    maxArea: num("maxArea"),
    furnishing: list("furnishing"),
    possession: get("possession") as SearchFilters["possession"],
    postedBy: list("postedBy"),
    verifiedOnly: get("verified") === "1",
    preLeasedOnly: get("preLeased") === "1",
    sort: (get("sort") as SearchFilters["sort"]) ?? "relevance",
  }
}

export function describeFilters(f: SearchFilters): string {
  const parts: string[] = []
  if (f.categories?.length) parts.push(f.categories.join(", "))
  if (f.transaction) parts.push(`for ${f.transaction}`)
  if (f.q) parts.push(`“${f.q}”`)
  if (f.city) parts.push(`in ${f.city}`)
  if (f.preLeasedOnly) parts.push("pre-leased")
  return parts.length ? parts.join(" ") : "All commercial properties"
}
