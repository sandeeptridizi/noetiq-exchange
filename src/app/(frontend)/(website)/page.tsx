import Image from 'next/image'
import Link from 'next/link'
import { PropertyGrid, PublicCTA, SectionHeading } from '@/components/public-site'
import { ArrowIcon, BuildingIcon, SearchIcon, ShieldIcon } from '@/components/icons'
import { getPublicListings, getPublishedBlogs } from '@/lib/public-content'

export default async function HomePage() {
  const [listings, blogs] = await Promise.all([getPublicListings(), getPublishedBlogs()])

  return (
    <>
      <section className="relative min-h-[720px] overflow-hidden bg-[#14283F] text-white">
        <Image
          src="/images/noetiq-commercial-hero.png"
          alt="Contemporary commercial development illuminated at dusk"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center"
        />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(10,28,45,.96)_0%,rgba(20,40,63,.78)_48%,rgba(20,40,63,.18)_82%)]" />
        <div className="relative mx-auto flex min-h-[720px] max-w-[1440px] items-center px-6 py-20 lg:px-12">
          <div className="max-w-3xl">
            <p className="text-[11px] font-bold uppercase tracking-[.22em] text-[#D2B477]">
              India’s commercial property exchange
            </p>
            <h1 className="mt-6 font-serif text-5xl font-medium leading-[1.03] tracking-[-.035em] sm:text-6xl lg:text-[76px]">
              Property opportunity, <span className="italic text-[#D2B477]">made intelligent.</span>
            </h1>
            <p className="mt-7 max-w-2xl text-lg leading-8 text-white/68">
              Discover commercial property to buy, lease, or rent—presented with the detail,
              context, and trust serious decisions deserve.
            </p>
            <div className="mt-10 flex flex-wrap gap-3">
              <Link
                href="/buy"
                className="inline-flex items-center gap-2 rounded-full bg-[#D2B477] px-6 py-3.5 text-sm font-semibold text-[#14283F]"
              >
                Explore properties <ArrowIcon className="size-4" />
              </Link>
              <Link
                href="/list-your-property"
                className="rounded-full border border-white/30 px-6 py-3.5 text-sm font-semibold text-white"
              >
                List your property
              </Link>
            </div>
          </div>
        </div>
        <div className="absolute bottom-0 right-0 hidden w-[48%] border-t border-white/15 bg-[#14283F]/80 px-10 py-6 backdrop-blur-md lg:flex">
          {[
            ['India focused', 'Commercial opportunity'],
            ['Structured data', 'Clearer comparison'],
            ['Verified access', 'Trusted participation'],
          ].map(([value, label]) => (
            <div
              key={value}
              className="flex-1 border-l border-white/15 pl-7 first:border-0 first:pl-0"
            >
              <p className="font-serif text-xl text-[#D2B477]">{value}</p>
              <p className="mt-1 text-xs text-white/50">{label}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-[#F4F6F8] px-6 py-20 lg:px-12 lg:py-24">
        <div className="mx-auto max-w-[1344px]">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <SectionHeading
              eyebrow="Featured opportunities"
              title="Commercial property with purpose."
              copy="Explore active opportunities from verified marketplace sellers."
            />
            <Link href="/buy" className="text-sm font-semibold text-[#167D83]">
              View all properties →
            </Link>
          </div>
          <div className="mt-10">
            <PropertyGrid
              listings={listings.slice(0, 6)}
              emptyTitle="The first opportunities are being prepared."
              emptyCopy="Verified commercial listings will appear here as soon as they complete marketplace review."
            />
          </div>
        </div>
      </section>

      <section className="px-6 py-20 lg:px-12 lg:py-24">
        <div className="mx-auto max-w-[1344px]">
          <SectionHeading
            eyebrow="Navigate the exchange"
            title="A direct path to every property decision."
          />
          <div className="mt-12 grid gap-px overflow-hidden rounded-3xl border border-[#E2E7EB] bg-[#E2E7EB] md:grid-cols-3">
            {[
              [SearchIcon, 'Buy', 'Compare commercial assets available for acquisition.', '/buy'],
              [
                BuildingIcon,
                'Lease or rent',
                'Find business-ready space with terms that fit.',
                '/lease-rent',
              ],
              [
                ShieldIcon,
                'Invest',
                'Review yield-oriented and pre-leased opportunities.',
                '/investment-opportunities',
              ],
            ].map(([Icon, title, copy, href]) => {
              const IconComponent = Icon as typeof SearchIcon
              return (
                <Link key={String(title)} href={String(href)} className="bg-white p-9">
                  <IconComponent className="size-7 text-[#167D83]" />
                  <h3 className="mt-9 font-serif text-2xl">{String(title)}</h3>
                  <p className="mt-3 text-sm leading-7 text-[#788592]">{String(copy)}</p>
                  <p className="mt-6 text-xs font-bold uppercase tracking-[.14em] text-[#167D83]">
                    Explore →
                  </p>
                </Link>
              )
            })}
          </div>
        </div>
      </section>

      <section className="bg-[#14283F] px-6 py-20 text-white lg:px-12">
        <div className="mx-auto grid max-w-[1344px] gap-12 lg:grid-cols-[.8fr_1.2fr] lg:items-center">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[.2em] text-[#D2B477]">
              Market intelligence
            </p>
            <h2 className="mt-4 font-serif text-4xl">Read the market before you move.</h2>
            <p className="mt-5 text-sm leading-7 text-white/55">
              Practical perspective on commercial property, investment, leasing, and India’s
              evolving business districts.
            </p>
            <Link
              href="/insights"
              className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-[#D2B477]"
            >
              Browse all insights <ArrowIcon className="size-4" />
            </Link>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {blogs.slice(0, 4).map((blog) => (
              <Link
                key={blog.id}
                href={`/insights/${blog.slug}`}
                className="rounded-2xl border border-white/10 bg-white/5 p-6 transition hover:bg-white/10"
              >
                <p className="text-[10px] font-bold uppercase tracking-[.14em] text-[#D2B477]">
                  {blog.category.replaceAll('-', ' ')}
                </p>
                <h3 className="mt-3 font-serif text-xl">{blog.title}</h3>
                <p className="mt-3 line-clamp-2 text-xs leading-6 text-white/50">{blog.excerpt}</p>
              </Link>
            ))}
            {!blogs.length && (
              <div className="rounded-2xl border border-dashed border-white/20 p-8 text-sm leading-7 text-white/55 md:col-span-2">
                The NOETIQ editorial desk is preparing its first market insights.
              </div>
            )}
          </div>
        </div>
      </section>

      <PublicCTA
        eyebrow="For owners and advisors"
        title="Bring your commercial property to a more focused market."
        copy="Create a seller account, add complete property information, and submit your listing for marketplace review."
        label="List your property"
        href="/list-your-property"
      />
    </>
  )
}
