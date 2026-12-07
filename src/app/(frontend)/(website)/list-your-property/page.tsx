import Link from 'next/link'
import { PublicPageHero, SectionHeading } from '@/components/public-site'

export default function ListYourPropertyPage() {
  return (
    <>
      <PublicPageHero
        eyebrow="For property owners"
        title="List commercial property with the detail serious buyers expect."
        copy="Create a seller account, add structured property and commercial information, upload media, and submit for marketplace review."
      >
        <div className="flex flex-wrap gap-3">
          <Link
            href="/seller/register"
            className="rounded-full bg-[#D2B477] px-6 py-3.5 text-sm font-semibold text-[#14283F]"
          >
            Create seller account
          </Link>
          <Link
            href="/seller/login"
            className="rounded-full border border-white/30 px-6 py-3.5 text-sm font-semibold"
          >
            Seller login
          </Link>
        </div>
      </PublicPageHero>
      <section className="px-6 py-20 lg:px-12">
        <div className="mx-auto max-w-[1344px]">
          <SectionHeading
            eyebrow="Simple workflow"
            title="From property information to marketplace review."
          />
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {[
              [
                '01',
                'Create your profile',
                'Register as a seller and add your organisation and contact details.',
              ],
              [
                '02',
                'Build the listing',
                'Add location, areas, building specifications, commercial terms, amenities, and media.',
              ],
              [
                '03',
                'Submit for review',
                'Your property enters moderation before it becomes visible to public buyers.',
              ],
            ].map(([number, title, copy]) => (
              <div key={number} className="rounded-3xl bg-[#F4F6F8] p-8">
                <p className="font-serif text-3xl text-[#167D83]">{number}</p>
                <h3 className="mt-8 font-serif text-2xl">{title}</h3>
                <p className="mt-4 text-sm leading-7 text-[#687684]">{copy}</p>
              </div>
            ))}
          </div>
          <div className="mt-12 grid gap-8 rounded-3xl bg-[#14283F] p-8 text-white lg:grid-cols-2 lg:p-12">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#D2B477]">
                What to prepare
              </p>
              <h3 className="mt-3 font-serif text-3xl">A complete commercial property record.</h3>
            </div>
            <div className="grid gap-3 text-sm text-white/65 sm:grid-cols-2">
              {[
                'Ownership and availability',
                'Complete Indian address',
                'Area and building details',
                'Sale, lease, or rent terms',
                'Amenities and utilities',
                'Images and documents',
              ].map((item) => (
                <div key={item} className="rounded-xl border border-white/10 px-4 py-3">
                  {item}
                </div>
              ))}
            </div>
          </div>
          <div className="mt-10 text-center">
            <Link
              href="/seller/register"
              className="inline-flex rounded-full bg-[#167D83] px-7 py-3.5 text-sm font-semibold text-white"
            >
              Start listing property
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}
