"use client"

import Link from "next/link"
import { TbArrowUpRight } from "react-icons/tb"

import { Reveal } from "@/components/home/reveal"
import { CATEGORY_ICONS } from "@/components/property/category-icon"
import { PropertyImage } from "@/components/property/property-image"
import { CATEGORY_LABELS } from "@/lib/format"
import { useMeta } from "@/lib/meta"
import { IMAGE_POOL } from "@/lib/site-content"
import type { Category } from "@/lib/types"
import { cn } from "@/lib/utils"

/** Display copy per category; live listing counts come from the API. */
const META: Record<Category, { blurb: string; image: string }> = {
  office: { blurb: "Grade-A towers, IT parks & business centres", image: IMAGE_POOL.office[4] },
  retail: { blurb: "High-street, mall & main-road shops", image: IMAGE_POOL.retail[0] },
  warehouse: { blurb: "Logistics, 3PL & e-commerce hubs", image: IMAGE_POOL.warehouse[0] },
  industrial: { blurb: "Sheds, factories & manufacturing units", image: IMAGE_POOL.industrial[0] },
  land: { blurb: "Plots for commercial development", image: IMAGE_POOL.land[0] },
  coworking: { blurb: "Managed offices & flexible seats", image: IMAGE_POOL.coworking[0] },
  showroom: { blurb: "Auto, lifestyle & brand flagships", image: IMAGE_POOL.retail[1] },
  hospitality: { blurb: "Hotels, resorts & serviced stays", image: IMAGE_POOL.hospitality[0] },
}

/** Bento order: one hero tile, one wide tile, six standard tiles. */
const LAYOUT: { c: Category; size: "hero" | "wide" | "tile" }[] = [
  { c: "office", size: "hero" },
  { c: "retail", size: "wide" },
  { c: "warehouse", size: "tile" },
  { c: "coworking", size: "tile" },
  { c: "industrial", size: "tile" },
  { c: "land", size: "tile" },
  { c: "showroom", size: "tile" },
  { c: "hospitality", size: "tile" },
]

const TOP_SEARCHES = ["BKC", "Andheri East", "Powai", "Airoli"]

export function CategoryShowcase() {
  const { categories } = useMeta()
  const count = (c: Category) => categories.find((x) => x.slug === c)?.listings ?? 0

  return (
    <Reveal stagger className="grid auto-rows-[11rem] grid-cols-2 gap-3 sm:auto-rows-[12rem] sm:gap-4 lg:grid-cols-4 lg:auto-rows-[13.5rem]">
      {LAYOUT.map(({ c, size }) => {
        const meta = META[c]
        const Icon = CATEGORY_ICONS[c]
        const hero = size === "hero"
        return (
          <Link
            key={c}
            href={`/search?type=${c}`}
            className={cn(
              "group relative isolate flex flex-col justify-between overflow-hidden rounded-3xl p-4 text-white shadow-sm ring-1 ring-black/5 transition-all duration-500 hover:-translate-y-1 hover:shadow-2xl hover:shadow-gold/25 hover:ring-2 hover:ring-gold/70 sm:p-5",
              hero && "col-span-2 row-span-2",
              size === "wide" && "col-span-2"
            )}
          >
            <PropertyImage
              src={meta.image}
              alt=""
              className="absolute inset-0 -z-10 size-full transition-transform duration-700 ease-out group-hover:scale-110"
            />
            <div className="absolute inset-0 -z-10 bg-gradient-to-t from-onyx via-onyx/55 to-onyx/5 transition-opacity duration-300 group-hover:opacity-95" />
            <div className="absolute inset-0 -z-10 bg-gradient-to-tr from-gold/30 via-transparent to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
            <div className="absolute inset-x-0 bottom-0 -z-10 h-1 origin-left scale-x-0 bg-gold transition-transform duration-500 group-hover:scale-x-100" />

            <div className="flex items-start justify-between">
              <span
                className={cn(
                  "flex items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25 backdrop-blur-md transition-colors duration-300 group-hover:bg-gold group-hover:text-gold-foreground group-hover:ring-gold",
                  hero ? "size-14" : "size-11"
                )}
              >
                <Icon className={hero ? "size-7" : "size-5"} />
              </span>
              <span className="flex size-9 items-center justify-center rounded-full bg-gold text-gold-foreground opacity-0 shadow-lg transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100 sm:-translate-x-2">
                <TbArrowUpRight className="size-4.5" />
              </span>
            </div>

            <div>
              {hero && (
                <span className="mb-3 inline-flex items-center rounded-full bg-brand gilt px-2.5 py-1 text-[0.65rem] font-bold tracking-wider uppercase">
                  Most searched
                </span>
              )}
              <h3 className={cn("leading-tight font-bold", hero ? "text-2xl sm:text-3xl" : "text-base sm:text-lg")}>
                {CATEGORY_LABELS[c]}
              </h3>
              <p
                className={cn(
                  "mt-1 text-white/75",
                  hero ? "max-w-sm text-sm sm:text-base" : "hidden truncate text-xs sm:block sm:text-sm"
                )}
              >
                {meta.blurb}
              </p>
              <p className={cn("flex items-center gap-2 font-semibold", hero ? "mt-4 text-sm" : "mt-2 text-xs")}>
                <span className="size-1.5 rounded-full bg-gold" />
                {count(c) ? `${count(c).toLocaleString("en-IN")} ${count(c) === 1 ? "property" : "properties"}` : "Be the first to list"}
              </p>
              {hero && (
                <div className="mt-4 hidden flex-wrap gap-2 sm:flex">
                  {TOP_SEARCHES.map((t) => (
                    <span key={t} className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium ring-1 ring-white/20 backdrop-blur">
                      {t}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </Link>
        )
      })}
    </Reveal>
  )
}
