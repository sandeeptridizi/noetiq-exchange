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

/** Indicative rents (₹/sq.ft/month) and year-on-year growth, maintained by the content team. */
export const TOP_LOCALITIES = [
  { name: "HITEC City", city: "Hyderabad", avgRent: 78, growth: 9.2, image: IMAGE_POOL.office[4] },
  { name: "Outer Ring Road", city: "Bengaluru", avgRent: 96, growth: 7.4, image: IMAGE_POOL.office[1] },
  { name: "BKC", city: "Mumbai", avgRent: 310, growth: 5.1, image: IMAGE_POOL.office[3] },
  { name: "Cyber City", city: "Gurugram", avgRent: 124, growth: 6.3, image: IMAGE_POOL.office[0] },
  { name: "Hinjewadi", city: "Pune", avgRent: 68, growth: 8.1, image: IMAGE_POOL.office[2] },
  { name: "OMR", city: "Chennai", avgRent: 64, growth: 6.8, image: IMAGE_POOL.coworking[0] },
]
