import Link from 'next/link'
import { PropertyGrid, PublicCTA, PublicPageHero, SectionHeading } from '@/components/public-site'
import { getPublicListings } from '@/lib/public-content'

export default async function ProjectsPage() {
  const listings = (await getPublicListings()).filter(
    (listing) =>
      listing.propertyType === 'Commercial Project' ||
      listing.availability === 'Under Construction' ||
      listing.availability === 'Upcoming',
  )
  return (
    <>
      <PublicPageHero
        eyebrow="Projects & developments"
        title="Track the next generation of commercial destinations."
        copy="Explore upcoming and under-construction business parks, mixed-use developments, and commercial projects across India."
      />
      <section className="px-6 py-20 lg:px-12">
        <div className="mx-auto max-w-[1344px]">
          <SectionHeading
            eyebrow="Development pipeline"
            title="Projects with long-term relevance."
            copy="Only active, marketplace-reviewed project opportunities appear here."
          />
          <div className="mt-10">
            <PropertyGrid
              listings={listings}
              emptyTitle="No public project opportunities yet."
              emptyCopy="Developer-led projects will appear after complete information and marketplace review."
            />
          </div>
          <div className="mt-12 rounded-3xl bg-[#F4F6F8] p-8 sm:p-10">
            <p className="eyebrow">For development partners</p>
            <h3 className="mt-3 font-serif text-3xl">Bring a project to the NOETIQ market.</h3>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-[#687684]">
              Present location, development stage, inventory, commercial terms, and supporting media
              through a structured seller listing.
            </p>
            <Link
              href="/list-your-property"
              className="mt-6 inline-flex font-semibold text-[#167D83]"
            >
              Start a project listing →
            </Link>
          </div>
        </div>
      </section>
      <PublicCTA
        eyebrow="Development visibility"
        title="made a complex project easier to understand."
        copy="Structured presentation helps investors and occupiers assess an opportunity with confidence."
        label="Connect with NOETIQ"
        href="/contact"
      />
    </>
  )
}
