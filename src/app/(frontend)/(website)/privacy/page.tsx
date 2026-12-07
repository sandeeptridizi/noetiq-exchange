import { PublicPageHero } from '@/components/public-site'

export default function PrivacyPage() {
  const sections = [
    [
      'Information we collect',
      'NOETIQ may collect account details, contact information, property information, uploaded media, enquiries, and technical usage information needed to operate and secure the marketplace.',
    ],
    [
      'How information is used',
      'Information is used to provide accounts and marketplace features, moderate listings, support qualified enquiries, protect platform integrity, and improve service quality.',
    ],
    [
      'How information is shared',
      'Private account and enquiry information is not displayed publicly. Information may be shared with relevant marketplace participants when a user initiates a qualified workflow, and with service providers needed to operate the platform.',
    ],
    [
      'Data choices and security',
      'Users should keep account credentials secure and provide accurate information. Access, correction, or deletion requests are handled subject to applicable law, platform integrity, and record-retention obligations.',
    ],
    [
      'Policy updates',
      'This policy may be updated as NOETIQ adds providers, communications, payments, or other marketplace capabilities. Material changes will be reflected on this page.',
    ],
  ]
  return (
    <>
      <PublicPageHero
        eyebrow="Legal"
        title="Privacy policy"
        copy="A plain-language overview of how NOETIQ Exchange approaches personal, property, and marketplace information."
      />
      <section className="px-6 py-16 lg:px-12">
        <div className="mx-auto max-w-3xl">
          <p className="text-sm text-[#84909B]">Last updated: 24 March 2026</p>
          <div className="mt-10 space-y-10">
            {sections.map(([title, copy]) => (
              <section key={title}>
                <h2 className="font-serif text-2xl">{title}</h2>
                <p className="mt-3 text-sm leading-8 text-[#5F6D7A]">{copy}</p>
              </section>
            ))}
          </div>
          <p className="mt-12 rounded-2xl bg-[#F4F6F8] p-6 text-xs leading-6 text-[#687684]">
            This public page is a product policy summary and should be reviewed by qualified legal
            counsel before commercial launch.
          </p>
        </div>
      </section>
    </>
  )
}
