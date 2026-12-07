import { SellerCard, SellerPageHeader, StatusBadge } from '@/components/seller-ui'

export default function SellerAdvertisementsPage() {
  return (
    <>
      <SellerPageHeader
        eyebrow="Promote"
        title="Advertisements"
        copy="Reach more qualified buyers through premium marketplace placements."
        action={{ label: 'Create campaign', href: '/seller/advertisements' }}
      />
      <div className="grid gap-5 md:grid-cols-3">
        {[
          [
            'Featured property',
            'Place a listing at the top of relevant search results.',
            '₹6,499 / 7 days',
          ],
          [
            'Homepage showcase',
            'Feature your property in the curated homepage collection.',
            '₹19,999 / 7 days',
          ],
          [
            'Project spotlight',
            'A branded campaign for your complete development.',
            'From ₹39,999',
          ],
        ].map(([title, copy, price], index) => (
          <div
            key={title}
            className={`rounded-2xl border p-6 ${index === 1 ? 'border-[#D2B477] bg-[#FFFCF5]' : 'border-[#E2E7EB] bg-white'}`}
          >
            <StatusBadge tone={index === 1 ? 'gold' : 'teal'}>
              {index === 1 ? 'Most visible' : 'Available'}
            </StatusBadge>
            <h3 className="mt-5 font-serif text-2xl">{title}</h3>
            <p className="mt-3 min-h-16 text-sm leading-6 text-[#758290]">{copy}</p>
            <p className="mt-6 font-semibold text-[#14283F]">{price}</p>
            <button className="mt-5 w-full rounded-xl border border-[#167D83] py-2.5 text-sm font-semibold text-[#167D83]">
              Select placement
            </button>
          </div>
        ))}
      </div>
      <SellerCard
        title="Campaigns"
        subtitle="Track active and previous promotions"
        className="mt-6"
      >
        <div className="rounded-xl border border-dashed border-[#CDD5DC] bg-[#F9FAFB] p-10 text-center">
          <p className="font-semibold">No active campaigns</p>
          <p className="mt-2 text-sm text-[#7B8793]">
            Select an advertising opportunity to reach more buyers.
          </p>
        </div>
      </SellerCard>
    </>
  )
}
