/**
 * Editorial content for the marketing pages: stock photography and the
 * "top localities" market snapshot. Listings, cities, projects and counts
 * come from the API (lib/api.ts); nothing here is listing data.
 */
import type { Category } from "./types"

const img = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1200&q=70`

export const IMAGE_POOL: Record<Category, string[]> = {
  office: [
    img("1497366216548-37526070297c"),
    img("1497366811353-6870744d04b2"),
    img("1524758631624-e2822e304c36"),
    img("1497215728101-856f4ea42174"),
    img("1486406146926-c627a92ad1ab"),
  ],
  coworking: [img("1504384308090-c894fdcc538d"), img("1527192491265-7e15c55b1ed2")],
  retail: [img("1441986300917-64674bd600d8"), img("1555529669-e69e7aa0ba9a")],
  showroom: [img("1567449303078-57ad995bd329")],
  warehouse: [img("1586528116311-ad8dd3c8310d"), img("1553413077-190dd305871c")],
  industrial: [img("1581091226825-a6a2a5aee158")],
  land: [img("1500382017468-9049fed747ef")],
  hospitality: [img("1566073771259-6a8506099945")],
}

export const HERO_IMAGE = img("1486406146926-c627a92ad1ab")

/** Countries in the header's selector. India is the only market so far; add more here as they open. */
export const COUNTRIES = [{ code: "IN", name: "India" }] as const

/** Indicative rents (₹/sq.ft/month) and year-on-year growth, maintained by the content team. */
export const TOP_LOCALITIES = [
  { name: "Bandra Kurla Complex", city: "Mumbai", avgRent: 310, growth: 5.1, image: IMAGE_POOL.office[3] },
  { name: "Lower Parel", city: "Mumbai", avgRent: 235, growth: 6.2, image: IMAGE_POOL.office[4] },
  { name: "Andheri East", city: "Mumbai", avgRent: 140, growth: 7.4, image: IMAGE_POOL.office[1] },
  { name: "Powai", city: "Mumbai", avgRent: 150, growth: 6.8, image: IMAGE_POOL.office[0] },
  { name: "Airoli", city: "Navi Mumbai", avgRent: 72, growth: 8.9, image: IMAGE_POOL.office[2] },
  { name: "Vashi", city: "Navi Mumbai", avgRent: 95, growth: 7.6, image: IMAGE_POOL.coworking[0] },
]
