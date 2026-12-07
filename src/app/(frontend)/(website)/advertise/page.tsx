import Link from 'next/link'
import { PublicPageHero, SectionHeading } from '@/components/public-site'

export default function AdvertisePage() {
  return (
    <>
      <PublicPageHero
        eyebrow="Advertise with us"
        title="Reach a market already thinking about commercial property."
        copy="Plan premium visibility across discovery, city, property, and editorial surfaces as NOETIQ’s advertising platform develops."
      >
        <Link
          href="/contact"
          className="inline-flex rounded-full bg-[#D2B477] px-6 py-3.5 text-sm font-semibold text-[#14283F]"
        >
          Discuss a campaign
        </Link>
      </PublicPageHero>
      <section className="px-6 py-20 lg:px-12">
        <div className="mx-auto max-w-[1344px]">
          <SectionHeading
            eyebrow="Planned inventory"
            title="Contextual visibility, not digital clutter."
            copy="Advertising products are currently in planning and are not yet purchasable."
          />
          <div className="mt-12 grid gap-5 md:grid-cols-2">
            {[
              [
                'Homepage marquee',
                'Premium brand presence within the main marketplace arrival experience.',
              ],
              [
                'Search and city spotlight',
                'Contextual visibility around location and property discovery.',
              ],
              [
                'Property category feature',
                'Reach participants exploring a relevant commercial asset class.',
              ],
              [
                'Editorial partnership',
                'Sponsor useful market intelligence with clear commercial attribution.',
              ],
            ].map(([title, copy]) => (
              <div key={title} className="rounded-3xl border border-[#E5E9EC] p-8">
                <p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#167D83]">
                  Planned placement
                </p>
                <h3 className="mt-4 font-serif text-2xl">{title}</h3>
                <p className="mt-3 text-sm leading-7 text-[#687684]">{copy}</p>
              </div>
            ))}
          </div>
          <div className="mt-10 rounded-2xl border border-[#D2B477]/50 bg-[#D2B477]/10 p-6 text-sm leading-7 text-[#665431]">
            Campaign records, payment, scheduling, targeting, impression tracking, and reporting are
            not yet connected. Contact NOETIQ to discuss future availability rather than placing an
            immediate order.
          </div>
        </div>
      </section>
    </>
  )
}
