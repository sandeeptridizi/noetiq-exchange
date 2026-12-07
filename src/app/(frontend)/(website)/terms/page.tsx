import { PublicPageHero } from '@/components/public-site'

export default function TermsPage() {
  const sections = [
    [
      'Marketplace role',
      'NOETIQ provides a digital marketplace for presenting and discovering real estate opportunities. It is not the owner, developer, broker, legal advisor, valuer, lender, or guarantor of a listed property unless expressly stated.',
    ],
    [
      'Account responsibilities',
      'Users must provide accurate information, protect credentials, use the platform lawfully, and avoid misleading listings, unauthorised content, spam, or attempts to bypass marketplace safeguards.',
    ],
    [
      'Property information',
      'Listing information is supplied by sellers and may change. Buyers and occupiers must independently verify title, approvals, measurements, condition, commercial terms, tax, legal, financial, and technical matters.',
    ],
    [
      'Listings and moderation',
      'NOETIQ may review, return, suspend, reject, or remove listings and accounts that are incomplete, inaccurate, risky, unlawful, or inconsistent with marketplace standards.',
    ],
    [
      'No investment advice',
      'Market commentary, expected yield, pricing, and opportunity information are provided for general information and do not constitute investment, tax, legal, or financial advice.',
    ],
    [
      'Changes and availability',
      'Features, policies, routes, pricing, and service availability may change as the marketplace develops. Continued use after an update constitutes acceptance of the revised terms where permitted by law.',
    ],
  ]
  return (
    <>
      <PublicPageHero
        eyebrow="Legal"
        title="Terms & conditions"
        copy="The operating principles for using NOETIQ Exchange as a buyer, seller, or marketplace participant."
      />
      <section className="px-6 py-16 lg:px-12">
        <div className="mx-auto max-w-3xl">
          <p className="text-sm text-[#84909B]">Last updated: 24 March 2026</p>
          <div className="mt-10 space-y-10">
            {sections.map(([title, copy], index) => (
              <section key={title}>
                <p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#167D83]">
                  {String(index + 1).padStart(2, '0')}
                </p>
                <h2 className="mt-2 font-serif text-2xl">{title}</h2>
                <p className="mt-3 text-sm leading-8 text-[#5F6D7A]">{copy}</p>
              </section>
            ))}
          </div>
          <p className="mt-12 rounded-2xl bg-[#F4F6F8] p-6 text-xs leading-6 text-[#687684]">
            These terms are a product-ready draft and should be reviewed by qualified legal counsel
            before commercial launch.
          </p>
        </div>
      </section>
    </>
  )
}
