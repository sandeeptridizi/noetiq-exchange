import Link from 'next/link'
import { PublicPageHero, SectionHeading } from '@/components/public-site'

export default function ContactPage() {
  return (
    <>
      <PublicPageHero
        eyebrow="Contact us"
        title="Start the right property conversation."
        copy="Choose the most relevant path for property enquiries, seller support, partnerships, or advertising."
      />
      <section className="px-6 py-20 lg:px-12">
        <div className="mx-auto max-w-[1344px]">
          <SectionHeading
            eyebrow="How can we help?"
            title="Direct your enquiry to the right workspace."
          />
          <div className="mt-12 grid gap-5 md:grid-cols-2">
            {[
              [
                'Looking for property',
                'Explore active listings and sign in to start a qualified enquiry.',
                '/buy',
                'Explore properties',
              ],
              [
                'Listing a property',
                'Create a seller account and submit complete property information for review.',
                '/list-your-property',
                'Start listing',
              ],
              [
                'Developer or broker partnership',
                'Understand how professional supply partners can participate.',
                '/developers-brokers',
                'View partner path',
              ],
              [
                'Advertising enquiry',
                'Discuss planned marketplace and editorial visibility.',
                '/advertise',
                'Explore advertising',
              ],
            ].map(([title, copy, href, label]) => (
              <div key={title} className="rounded-3xl border border-[#E5E9EC] p-8">
                <h3 className="font-serif text-2xl">{title}</h3>
                <p className="mt-3 text-sm leading-7 text-[#687684]">{copy}</p>
                <Link href={href} className="mt-6 inline-flex text-sm font-semibold text-[#167D83]">
                  {label} →
                </Link>
              </div>
            ))}
          </div>
          <div className="mt-10 rounded-3xl bg-[#14283F] p-8 text-white sm:p-10">
            <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#D2B477]">
              Support status
            </p>
            <h3 className="mt-3 font-serif text-3xl">
              Use your NOETIQ portal for account-specific support.
            </h3>
            <p className="mt-4 max-w-3xl text-sm leading-7 text-white/55">
              A durable public contact-submission workflow and transactional email provider are not
              currently connected. Logging in keeps account and property context protected.
            </p>
            <Link
              href="/login"
              className="mt-6 inline-flex rounded-full bg-[#D2B477] px-6 py-3 text-sm font-semibold text-[#14283F]"
            >
              Go to login
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}
