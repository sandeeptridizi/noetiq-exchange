import Link from 'next/link'
import { PublicCTA, PublicPageHero, SectionHeading } from '@/components/public-site'

export default function DevelopersBrokersPage() {
  return (
    <>
      <PublicPageHero
        eyebrow="Developers & brokers"
        title="A professional marketplace for serious supply partners."
        copy="NOETIQ helps developers, owner representatives, and brokers present commercial property consistently and engage qualified market participants."
      >
        <Link
          href="/seller/register"
          className="inline-flex rounded-full bg-[#D2B477] px-6 py-3.5 text-sm font-semibold text-[#14283F]"
        >
          Join as a seller
        </Link>
      </PublicPageHero>
      <section className="px-6 py-20 lg:px-12">
        <div className="mx-auto max-w-[1344px]">
          <SectionHeading
            eyebrow="Partner value"
            title="Present supply with clarity. Manage response with discipline."
          />
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {[
              [
                'Structured presentation',
                'Capture commercial, location, specification, pricing, amenity, and media details in one listing.',
              ],
              [
                'Qualified conversations',
                'Move buyer interest into a dedicated lead and enquiry workflow.',
              ],
              [
                'Portfolio command',
                'Review property status, media completeness, and marketplace activity from the seller portal.',
              ],
            ].map(([title, copy], index) => (
              <div key={title} className="rounded-3xl border border-[#E5E9EC] p-8">
                <p className="font-serif text-3xl text-[#D2B477]">0{index + 1}</p>
                <h3 className="mt-8 font-serif text-2xl">{title}</h3>
                <p className="mt-4 text-sm leading-7 text-[#687684]">{copy}</p>
              </div>
            ))}
          </div>
          <div className="mt-12 rounded-3xl bg-[#F4F6F8] p-8 sm:p-10">
            <p className="eyebrow">Partner directory</p>
            <h3 className="mt-3 font-serif text-3xl">
              A verified public partner directory is coming next.
            </h3>
            <p className="mt-4 max-w-3xl text-sm leading-7 text-[#687684]">
              Developer and broker profiles are not yet modeled as public records. We do not publish
              invented firms or unverified credentials; registered sellers can begin with property
              listings today.
            </p>
          </div>
        </div>
      </section>
      <PublicCTA
        eyebrow="Supply partnership"
        title="Build your NOETIQ presence one complete listing at a time."
        copy="Register as a seller and submit property for marketplace review."
        label="Open seller account"
        href="/seller/register"
      />
    </>
  )
}
