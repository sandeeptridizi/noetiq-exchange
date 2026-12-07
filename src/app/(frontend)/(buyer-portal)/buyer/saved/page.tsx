import { BuyerCard, BuyerEmptyState, BuyerPageHeader } from '@/components/buyer-ui'

export default function SavedPropertiesPage() {
  return (
    <>
      <BuyerPageHeader
        eyebrow="Shortlist"
        title="Saved properties"
        copy="Keep promising opportunities together, compare specifications, and return to your saved criteria."
        action={{ label: 'Explore properties', href: '/buyer/explore' }}
      />
      <div className="grid gap-6 xl:grid-cols-[1.3fr_.7fr]">
        <BuyerCard title="Your shortlist" subtitle="Properties you save will appear here">
          <BuyerEmptyState
            title="Your shortlist is empty"
            copy="Explore active listings and add the strongest opportunities to your shortlist."
            action={{ label: 'Browse properties', href: '/buyer/explore' }}
          />
        </BuyerCard>
        <div className="space-y-6">
          <BuyerCard title="Comparison" subtitle="Review selected properties side by side">
            <BuyerEmptyState
              title="Nothing to compare"
              copy="Comparison becomes available after durable saved properties are enabled."
            />
          </BuyerCard>
          <BuyerCard title="Saved searches" subtitle="Reusable criteria and alerts">
            <BuyerEmptyState
              title="No saved searches"
              copy="Your configured searches will live here when cross-device saving is enabled."
              action={{ label: 'Create search', href: '/buyer/search' }}
            />
          </BuyerCard>
        </div>
      </div>
    </>
  )
}
