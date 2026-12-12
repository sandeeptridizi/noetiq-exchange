import { z } from "zod";

/** Accepts `a,b` from a query string or `["a","b"]` from JSON. */
const csv = z
  .union([z.string(), z.array(z.string())])
  .transform((v) => (Array.isArray(v) ? v : v.split(",")).map((x) => x.trim()).filter(Boolean));

const flag = z
  .union([z.boolean(), z.enum(["1", "true", "0", "false"])])
  .transform((v) => v === true || v === "1" || v === "true");

const amount = z.coerce.number().min(0).max(1_000_000_000_000);

/**
 * What a buyer can search on. The same shape is stored for saved searches,
 * so a saved search always replays as the query that created it.
 */
export const filterSchema = z.object({
  q: z.string().trim().max(120).optional(),
  city: z.string().trim().max(60).optional(),
  transaction: z.enum(["sale", "lease", "rent"]).optional(),
  categories: csv.pipe(z.array(z.string().max(40)).max(20)).optional(),
  minPrice: amount.optional(),
  maxPrice: amount.optional(),
  minArea: amount.optional(),
  maxArea: amount.optional(),
  furnishing: csv
    .pipe(z.array(z.enum(["bare_shell", "warm_shell", "unfurnished", "semi_furnished", "fully_furnished", "plug_and_play"])).max(6))
    .optional(),
  possession: z.enum(["ready_to_move", "under_construction"]).optional(),
  postedBy: csv.pipe(z.array(z.enum(["owner", "broker", "developer"])).max(3)).optional(),
  verified: flag.optional(),
  preLeased: flag.optional(),
  featured: flag.optional(),
  sort: z.enum(["relevance", "newest", "price-asc", "price-desc", "area-desc"]).optional(),
});

export type ListingFilters = z.output<typeof filterSchema>;

/** Drops empty values so stored filters stay minimal. */
export function compactFilters(f: ListingFilters): ListingFilters {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(f)) {
    if (value == null || value === "" || value === false) continue;
    if (Array.isArray(value) && !value.length) continue;
    if (key === "sort" && value === "relevance") continue;
    out[key] = value;
  }
  return out as ListingFilters;
}
