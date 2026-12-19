import { TbBuildingSkyscraper, TbGitCompare, TbShieldCheck } from "react-icons/tb"
// import { TbBellRinging } from "react-icons/tb" // for the hidden alerts point

import { Logo } from "@/components/brand/logo"
import { PropertyImage } from "@/components/property/property-image"
import { GoldDivider } from "@/components/site/gold"
import { IMAGE_POOL } from "@/lib/site-content"

const STATS = [
  { value: "12,400+", label: "Verified listings" },
  { value: "850+", label: "Developers & brokers" },
  { value: "6", label: "Metro cities" },
]

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-svh grid-cols-1 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      {/* Brand panel: the home page's onyx, grid and gold. */}
      <div className="relative isolate hidden flex-col justify-between overflow-hidden bg-onyx p-10 text-onyx-foreground lg:flex xl:p-14">
        <PropertyImage src={IMAGE_POOL.office[4]} alt="" className="absolute inset-0 -z-20 size-full opacity-25 motion-safe:animate-ken-burns" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-br from-onyx via-onyx/90 to-onyx/70" />
        <div aria-hidden className="absolute inset-0 -z-10 gold-grid" />
        <div aria-hidden className="absolute -top-40 -right-32 -z-10 size-[30rem] rounded-full bg-gold/20 blur-[120px] motion-safe:animate-aurora" />
        <div aria-hidden className="absolute -bottom-48 -left-32 -z-10 size-[26rem] rounded-full bg-amber-600/15 blur-[110px] motion-safe:animate-aurora-slow" />
        <div aria-hidden className="absolute inset-y-0 right-0 w-px bg-gradient-to-b from-transparent via-gold/50 to-transparent" />

        <Logo inverted />

        <div className="max-w-lg">
          <p className="inline-flex items-center gap-2.5 rounded-full border border-gold/30 bg-gold/10 px-4 py-1.5 text-[0.7rem] font-semibold tracking-[0.2em] text-gold uppercase backdrop-blur-md">
            <TbBuildingSkyscraper className="size-3.5" />
            Your buyer account
          </p>
          <h2 className="mt-6 text-4xl leading-[1.15] font-extrabold text-white xl:text-5xl">
            Your commercial property search,{" "}
            <span className="text-gilt-shine motion-safe:animate-gilt-shimmer">organised.</span>
          </h2>
          <GoldDivider inverted className="mt-6" />
          <ul className="mt-8 space-y-5">
            {[
              { icon: TbShieldCheck, title: "Verified listings", body: "Every property is reviewed before it goes live." },
              { icon: TbGitCompare, title: "Shortlist & compare", body: "Line up to four properties side by side." },
              // Alerts are hidden in the UI for now.
              // { icon: TbBellRinging, title: "Instant alerts", body: "New matches and price drops, the moment they happen." },
            ].map((f) => (
              <li key={f.title} className="flex gap-4">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand gilt shadow-lg shadow-gold/20">
                  <f.icon className="size-5" />
                </span>
                <span>
                  <span className="block font-semibold text-white">{f.title}</span>
                  <span className="text-sm text-white/60">{f.body}</span>
                </span>
              </li>
            ))}
          </ul>

          <dl className="mt-10 grid grid-cols-3 gap-px overflow-hidden rounded-2xl bg-gold/20 ring-1 ring-gold/20">
            {STATS.map((s) => (
              <div key={s.label} className="bg-onyx/90 px-3 py-4 text-center backdrop-blur-sm">
                <dt className="sr-only">{s.label}</dt>
                <dd className="font-heading text-2xl font-extrabold">
                  <span className="text-gilt">{s.value}</span>
                </dd>
                <dd className="mt-1 text-xs text-white/55">{s.label}</dd>
              </div>
            ))}
          </dl>
        </div>

        <p className="text-xs text-white/45">
          © {new Date().getFullYear()} <span className="font-semibold text-gold/80">NOETIQ Exchange</span>
        </p>
      </div>

      {/* Form side, on a champagne wash with a soft gold light. */}
      <div className="relative isolate flex flex-col overflow-hidden bg-champagne/50">
        <div aria-hidden className="absolute -top-32 left-1/2 -z-10 h-64 w-[40rem] -translate-x-1/2 rounded-full bg-brand/15 blur-[100px]" />
        <div className="flex items-center justify-between bg-onyx px-6 py-4 lg:hidden">
          <Logo inverted />
        </div>
        <div className="flex flex-1 items-center justify-center px-5 py-10 sm:px-8">
          <div className="relative w-full max-w-md rounded-3xl border bg-card p-6 shadow-2xl shadow-black/5 sm:p-9">
            <span aria-hidden className="absolute inset-x-10 top-0 h-0.5 rounded-b-full bg-(image:--gilt)" />
            {children}
          </div>
        </div>
      </div>
    </div>
  )
}
