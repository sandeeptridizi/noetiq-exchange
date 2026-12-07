import { PublicCTA, PublicPageHero, SectionHeading } from '@/components/public-site'

export default function AboutPage() {
  return (
    <>
      <PublicPageHero
        eyebrow="About NOETIQ"
        title="A more intelligent exchange for commercial real estate."
        copy="NOETIQ Exchange is designed to improve how Indian commercial property is presented, discovered, compared, and discussed."
      />
      <section className="px-6 py-20 lg:px-12">
        <div className="mx-auto grid max-w-[1344px] gap-12 lg:grid-cols-[.8fr_1.2fr]">
          <SectionHeading
            eyebrow="Our point of view"
            title="Clarity creates better property decisions."
          />
          <div className="space-y-6 text-base leading-8 text-[#5F6D7A]">
            <p>
              Commercial real estate decisions are complex. Property information is often
              fragmented, terminology inconsistent, and conversations begin before the opportunity
              is properly understood.
            </p>
            <p>
              NOETIQ brings structured property data, focused discovery, and dedicated buyer and
              seller workspaces into one professional marketplace. The objective is not to replace
              legal, financial, or technical diligence—it is to help every participant begin from a
              clearer position.
            </p>
          </div>
        </div>
      </section>
      <section className="bg-[#F4F6F8] px-6 py-20 lg:px-12">
        <div className="mx-auto grid max-w-[1344px] gap-5 md:grid-cols-3">
          {[
            ['Intelligence', 'Information organised around real commercial property decisions.'],
            ['Trust', 'Protected identities, moderated supply, and transparent operating states.'],
            ['Focus', 'An India-first marketplace built for commercial opportunity.'],
          ].map(([title, copy]) => (
            <div key={title} className="rounded-3xl bg-white p-8">
              <div className="size-2 rounded-full bg-[#D2B477]" />
              <h3 className="mt-8 font-serif text-2xl">{title}</h3>
              <p className="mt-3 text-sm leading-7 text-[#687684]">{copy}</p>
            </div>
          ))}
        </div>
      </section>
      <PublicCTA
        eyebrow="Participate"
        title="Explore opportunity from the side of the market that fits you."
        copy="Create a buyer account to enquire, or a seller account to present property."
        label="Join NOETIQ"
        href="/register"
      />
    </>
  )
}
