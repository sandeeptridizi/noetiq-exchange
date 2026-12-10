import type { Listing } from "./types"

/** Completeness checks shown in the posting wizard and on each listing row. */
export function listingChecks(l: Partial<Listing>) {
  return [
    { label: "Title and category", done: !!l.title && l.title.length >= 15 && !!l.category, weight: 10 },
    { label: "Full address", done: !!l.locality && !!l.address && l.address.length > 8, weight: 10 },
    { label: "Price", done: !!l.price && l.price > 0, weight: 10 },
    { label: "Built-up and carpet area", done: !!l.areaSqft && !!l.carpetSqft, weight: 10 },
    { label: "At least 5 photos", done: (l.images?.length ?? 0) >= 5, weight: 20, partial: Math.min(1, (l.images?.length ?? 0) / 5) },
    { label: "Video walkthrough", done: !!l.videoUrl, weight: 5 },
    { label: "Brochure or floor plan", done: (l.files?.length ?? 0) > 0, weight: 5 },
    { label: "4+ amenities", done: (l.amenities?.length ?? 0) >= 4, weight: 10 },
    { label: "Description of 150+ characters", done: (l.description?.length ?? 0) >= 150, weight: 15, partial: Math.min(1, (l.description?.length ?? 0) / 150) },
    { label: "Key highlights", done: (l.highlights?.length ?? 0) >= 2, weight: 5 },
  ]
}

export function listingScore(l: Partial<Listing>) {
  return Math.round(
    listingChecks(l).reduce((a, c) => a + (c.done ? c.weight : (c.partial ?? 0) * c.weight), 0)
  )
}

export function scoreTone(score: number) {
  if (score >= 80) return { label: "Excellent", className: "text-success", tone: "success" as const }
  if (score >= 60) return { label: "Good", className: "text-primary dark:text-foreground", tone: "primary" as const }
  return { label: "Needs work", className: "text-brand", tone: "brand" as const }
}
