import Link from "next/link"
import { TbArrowRight, TbSearch } from "react-icons/tb"

import { Logo } from "@/components/brand/logo"
import { GoldDivider } from "@/components/site/gold"
import { OnyxBackdrop } from "@/components/site/page-hero"

export default function NotFound() {
  return (
    <div className="relative isolate flex min-h-svh flex-col items-center justify-center overflow-hidden bg-onyx px-6 text-center text-onyx-foreground">
      <OnyxBackdrop />
      <Logo inverted />
      <p className="mt-10 font-heading text-[7rem] leading-none font-extrabold tracking-tighter motion-safe:animate-rise sm:text-[10rem]">
        <span className="text-gilt-shine motion-safe:animate-gilt-shimmer">404</span>
      </p>
      <GoldDivider inverted className="mt-4" />
      <h1 className="mt-6 text-2xl font-bold text-white sm:text-3xl">This property isn&apos;t on the market</h1>
      <p className="mt-3 max-w-md text-white/65">
        The listing may have been sold, leased or removed by the seller. Try a fresh search.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/search" className="inline-flex h-12 items-center gap-2 rounded-full bg-brand gilt px-7 font-semibold shadow-lg shadow-gold/25">
          <TbSearch className="size-4" /> Search properties
        </Link>
        <Link
          href="/"
          className="inline-flex h-12 items-center gap-2 rounded-full border border-gold/35 px-7 font-semibold text-white transition-colors hover:border-gold hover:text-gold"
        >
          Go home <TbArrowRight className="size-4" />
        </Link>
      </div>
    </div>
  )
}
