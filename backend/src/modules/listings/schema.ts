import { z } from "zod";

const count = z.number().int().min(0).max(100_000);
const area = z.number().min(0).max(1_000_000_000);
const amount = z.number().min(0).max(1_000_000_000_000);

/** Drafts may be incomplete; `submissionErrors` applies the publishing rules. */
export const listingSchema = z.object({
  title: z.string().trim().max(90, "Keep the title under 90 characters."),
  category: z.string().min(1).max(40),
  transaction: z.enum(["sale", "lease", "rent"]),
  price: amount,
  negotiable: z.boolean(),
  areaSqft: area,
  carpetSqft: area,
  city: z.string().min(1, "Choose a city.").max(60),
  locality: z.string().trim().max(100),
  address: z.string().trim().max(300),
  landmark: z.string().trim().max(150).optional(),
  projectId: z.uuid().optional(),
  images: z.array(z.string().max(500)).max(20),
  videoUrl: z.url({ protocol: /^https?$/, error: "Enter a full video link." }).max(500).optional(),
  files: z
    .array(
      z.object({
        name: z.string().max(200),
        sizeKb: count.max(20_000),
        kind: z.enum(["brochure", "floor_plan", "document"]),
        url: z.string().max(500),
      }),
    )
    .max(10),
  furnishing: z.enum(["bare_shell", "warm_shell", "unfurnished", "semi_furnished", "fully_furnished", "plug_and_play"]),
  possession: z.enum(["ready_to_move", "under_construction"]),
  possessionDate: z.union([z.literal(""), z.iso.date()]).optional().transform((v) => v || undefined),
  floor: z.string().trim().max(30),
  totalFloors: count.max(300),
  parking: count,
  ageYears: count.max(500),
  ownership: z.enum(["freehold", "leasehold", "power_of_attorney", "cooperative"]),
  maintenancePerSqft: amount.max(100_000).optional(),
  securityDepositMonths: count.max(120).optional(),
  lockInMonths: count.max(600).optional(),
  preLeased: z
    .object({
      tenant: z.string().trim().max(150),
      monthlyRent: amount,
      leaseYears: count.max(99),
      lockInYears: count.max(99),
    })
    .optional(),
  amenities: z.array(z.string().max(60)).max(40),
  highlights: z.array(z.string().trim().min(1).max(120)).max(10),
  description: z.string().trim().max(5000),
});

export type ListingInput = z.infer<typeof listingSchema>;

export function submissionErrors(l: ListingInput) {
  const e: Record<string, string> = {};
  if (l.title.length < 15) e["title"] = "Write a title of at least 15 characters.";
  if (!l.locality) e["locality"] = "Enter the locality.";
  if (l.address.length < 8) e["address"] = "Enter the building name and street.";
  if (l.areaSqft < 50) e["areaSqft"] = "Enter the super built-up / plot area.";
  if (l.carpetSqft > l.areaSqft) e["carpetSqft"] = "Carpet area can't exceed the built-up area.";
  if (l.category !== "land") {
    if (!l.floor) e["floor"] = "Enter the floor.";
    if (!l.totalFloors) e["totalFloors"] = "Enter total floors in the building.";
  }
  if (l.possession === "under_construction" && !l.possessionDate) e["possessionDate"] = "Enter the expected possession date.";
  if (l.price < 1000) e["price"] = "Enter the price.";
  if (l.preLeased && (!l.preLeased.tenant || !l.preLeased.monthlyRent)) e["tenant"] = "Complete the lease details.";
  if (l.images.length < 1) e["images"] = "Add at least one photo.";
  if (l.description.length < 60) e["description"] = "Describe the property in at least 60 characters.";
  return e;
}
