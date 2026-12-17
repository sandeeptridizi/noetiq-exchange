import { TbGitCompare, TbShieldCheck } from "react-icons/tb"
// import { TbBellRinging } from "react-icons/tb" // for the hidden alerts point

import { Logo } from "@/components/brand/logo"
import { PropertyImage } from "@/components/property/property-image"
import { IMAGE_POOL } from "@/lib/site-content"

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 min-h-svh lg:grid-cols-2">
      <div className="relative isolate hidden flex-col justify-between overflow-hidden bg-navy p-10 text-white lg:flex">
        <PropertyImage src={IMAGE_POOL.office[4]} alt="" className="absolute inset-0 -z-10 size-full opacity-30" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-br from-navy via-navy/85 to-primary/70" />
        <Logo inverted />
        <div>
          <h2 className="max-w-md text-4xl leading-tight font-extrabold">
            Your commercial property search, <span className="text-gold">organised.</span>
          </h2>
          <ul className="mt-8 space-y-5">
            {[
              { icon: TbShieldCheck, title: "Verified listings", body: "Every property is reviewed before it goes live." },
              { icon: TbGitCompare, title: "Shortlist & compare", body: "Line up to four properties side by side." },
              // Alerts are hidden in the UI for now.
              // { icon: TbBellRinging, title: "Instant alerts", body: "New matches and price drops, the moment they happen." },
            ].map((f) => (
              <li key={f.title} className="flex gap-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-gold">
                  <f.icon className="size-5" />
                </span>
                <span>
                  <span className="block font-semibold">{f.title}</span>
                  <span className="text-sm text-white/65">{f.body}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-white/50">© {new Date().getFullYear()} NOETIQ Exchange</p>
      </div>
      <div className="flex flex-col">
        <div className="p-6 lg:hidden">
          <Logo />
        </div>
        <div className="flex flex-1 items-center justify-center px-6 py-10">
          <div className="w-full max-w-md">{children}</div>
        </div>
      </div>
    </div>
  )
}
