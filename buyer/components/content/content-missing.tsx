import Link from "next/link"
import { TbArrowRight } from "react-icons/tb"

import { GoldDivider } from "@/components/site/gold"
import { OnyxBackdrop } from "@/components/site/page-hero"

export function ContentMissing({ title, href, label }: { title: string; href: string; label: string }) {
  return (
    <section className="relative isolate overflow-hidden bg-onyx text-onyx-foreground">
      <OnyxBackdrop />
      <div className="container-page flex flex-col items-center py-24 text-center sm:py-32">
        <p className="font-heading text-8xl leading-none font-extrabold tracking-tighter motion-safe:animate-rise sm:text-9xl">
          <span className="text-gilt-shine motion-safe:animate-gilt-shimmer">404</span>
        </p>
        <GoldDivider inverted className="mt-4" />
        <h1 className="mt-6 text-2xl font-bold text-white sm:text-3xl">{title}</h1>
        <p className="mt-3 text-white/65">It may have been moved or is no longer published.</p>
        <Link href={href} className="mt-8 inline-flex h-12 items-center gap-2 rounded-full bg-brand gilt px-7 font-semibold shadow-lg shadow-gold/25">
          {label} <TbArrowRight className="size-4" />
        </Link>
      </div>
    </section>
  )
}
