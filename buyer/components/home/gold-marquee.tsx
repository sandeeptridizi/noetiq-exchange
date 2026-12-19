import Link from "next/link"
import { TbDiamond } from "react-icons/tb"

import { CATEGORY_LABELS } from "@/lib/format"
import type { Category } from "@/lib/types"

const ITEMS: { label: string; href: string }[] = [
  ...(Object.keys(CATEGORY_LABELS) as Category[]).map((c) => ({
    label: CATEGORY_LABELS[c],
    href: `/search?type=${c}`,
  })),
  { label: "Pre-leased investments", href: "/search?preLeased=1" },
]

/** A brushed-gold band of property types that scrolls sideways; pauses on hover. */
export function GoldMarquee() {
  return (
    <div className="group relative overflow-hidden bg-brand gilt py-3.5">
      {/* The words fade out at either edge; the gold band itself runs full width. */}
      <div className="[mask-image:linear-gradient(to_right,transparent,#000_8%,#000_92%,transparent)]">
        <div className="flex w-max group-hover:[animation-play-state:paused] motion-safe:animate-marquee">
          {[0, 1].map((copy) => (
            // The second copy only makes the loop seamless, so it is hidden from assistive tech and the tab order.
            <ul
              key={copy}
              aria-hidden={copy === 1 || undefined}
              className="flex shrink-0 items-center"
            >
              {ITEMS.map((item) => (
                <li key={item.label} className="flex items-center">
                  <Link
                    href={item.href}
                    tabIndex={copy === 1 ? -1 : undefined}
                    className="px-6 text-sm font-bold tracking-[0.18em] whitespace-nowrap uppercase transition-opacity hover:opacity-70"
                  >
                    {item.label}
                  </Link>
                  <TbDiamond className="size-3.5 opacity-60" />
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
    </div>
  )
}
