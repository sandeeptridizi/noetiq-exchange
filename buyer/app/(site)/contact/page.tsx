import type { Metadata } from "next"
import Link from "next/link"
import { TbArrowUpRight, TbClock, TbMail, TbMapPin, TbPhone, TbSpeakerphone } from "react-icons/tb"

import { ContactForm } from "@/components/content/contact-form"
import { Markdown } from "@/components/content/markdown"
import { GoldTick } from "@/components/site/gold"
import { PageHero } from "@/components/site/page-hero"
import { getPage } from "@/lib/api"

export const metadata: Metadata = {
  title: "Contact us",
  description: "Ask NOETIQ Exchange about listings, advertising, partnerships or your account.",
}

type Props = { searchParams: Promise<{ type?: string | string[] }> }

/** The same channels the footer lists. */
const CHANNELS = [
  { icon: TbPhone, label: "Call us", value: "1800-000-0000 (toll free)", href: "tel:18000000000" },
  { icon: TbMail, label: "Email", value: "support@noetiq.exchange", href: "mailto:support@noetiq.exchange" },
  { icon: TbMapPin, label: "Visit", value: "T-Hub, Knowledge City, Hyderabad" },
  { icon: TbClock, label: "Hours", value: "Mon–Sat, 9:30 AM – 6:30 PM IST" },
]

export default async function ContactPage({ searchParams }: Props) {
  const { type } = await searchParams
  // A published page with the address "contact" supplies the introduction (office, hours and so on).
  const intro = await getPage("contact").catch(() => undefined)

  return (
    <>
      <PageHero
        overlap
        crumbs={[{ label: "Home", href: "/" }, { label: intro?.title ?? "Contact us" }]}
        eyebrow="Get in touch"
        title="Talk to the"
        highlight="NOETIQ team."
        description="Questions about a listing, your account, advertising or a partnership? Send us a message and we'll reply by email."
      />

      <div className="relative container-page -mt-20 grid gap-6 sm:-mt-24 lg:grid-cols-[22rem_minmax(0,1fr)] lg:gap-8">
        {/* The form leads on phones; the channels sit beside it on wide screens. */}
        <aside className="order-last space-y-6 lg:order-first">
          {/* Channels, on onyx */}
          <div className="relative isolate overflow-hidden rounded-3xl bg-onyx p-6 text-white shadow-2xl ring-1 shadow-black/15 ring-gold/25">
            <div aria-hidden className="absolute inset-0 -z-10 gold-grid opacity-70" />
            <div aria-hidden className="absolute -top-20 -right-20 -z-10 size-56 rounded-full bg-gold/20 blur-3xl" />
            <h2 className="flex items-center gap-2.5 text-xs font-bold tracking-[0.2em] text-gold uppercase">
              <span aria-hidden className="flex items-center">
                <span className="h-px w-6 bg-gradient-to-r from-transparent to-gold" />
                <span className="size-1.5 rotate-45 bg-gold" />
              </span>
              Reach us directly
            </h2>
            <ul className="mt-5 space-y-3">
              {CHANNELS.map(({ icon: Icon, label, value, href }) => {
                const body = (
                  <>
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gold/10 text-gold ring-1 ring-gold/25 transition-colors duration-300 group-hover:bg-gold group-hover:text-gold-foreground">
                      <Icon className="size-4.5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[0.7rem] font-semibold tracking-wider text-white/50 uppercase">{label}</span>
                      <span className="block truncate text-sm font-medium text-white/90 transition-colors group-hover:text-gold">{value}</span>
                    </span>
                  </>
                )
                return (
                  <li key={label}>
                    {href ? (
                      <a href={href} className="group flex items-center gap-3 rounded-2xl p-1.5 transition-colors hover:bg-white/5">
                        {body}
                      </a>
                    ) : (
                      <span className="group flex items-center gap-3 p-1.5">{body}</span>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>

          {intro && (
            <div className="rounded-3xl border bg-card p-6 text-sm text-muted-foreground">
              <Markdown>{intro.body}</Markdown>
            </div>
          )}

          <Link
            href="/contact?type=advertise"
            className="group flex items-center gap-4 rounded-3xl border border-brand/30 bg-champagne p-5 transition-all hover:-translate-y-0.5 hover:border-brand hover:shadow-lg hover:shadow-brand/10"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand gilt shadow-sm">
              <TbSpeakerphone className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">Advertise with us</span>
              <span className="block text-sm text-muted-foreground">Reach corporate occupiers and investors.</span>
            </span>
            <TbArrowUpRight className="size-5 shrink-0 text-brand-ink transition-transform group-hover:rotate-45" />
          </Link>
        </aside>

        <div className="relative rounded-3xl border bg-card p-6 shadow-2xl shadow-black/10 sm:p-9">
          <span aria-hidden className="absolute inset-x-10 top-0 h-0.5 rounded-b-full bg-(image:--gilt)" />
          <h2 className="flex items-center gap-3 text-xl font-bold">
            <GoldTick />
            Send us a message
          </h2>
          <p className="mt-1 mb-7 pl-8 text-sm text-muted-foreground">We usually reply within one working day.</p>
          <ContactForm initialType={typeof type === "string" ? type : undefined} />
        </div>
      </div>
    </>
  )
}
