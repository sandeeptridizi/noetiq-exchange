import {
  AdminCard,
  AdminMetric,
  AdminPageHeader,
  AdminStatus,
  EmptyAdminState,
  ModuleList,
  SetupNotice,
} from '@/components/admin-ui'

export default function AdminAdvertisementsPage() {
  return (
    <>
      <AdminPageHeader
        eyebrow="Promotion operations"
        title="Advertisement management"
        copy="Plan inventory for ad slots, creative banners, campaigns, and measurable marketplace performance."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminMetric label="Live campaigns" value="0" detail="No campaign records" tone="teal" />
        <AdminMetric label="Active banners" value="0" detail="No ad creative library" />
        <AdminMetric label="Impressions" value="0" detail="Tracking is not connected" />
        <AdminMetric label="Click-through rate" value="—" detail="No performance events" />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.1fr_.9fr]">
        <AdminCard
          title="Planned ad inventory"
          subtitle="Illustrative slots — not currently sellable"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              ['Homepage marquee', 'Wide brand placement above featured properties'],
              ['Search highlight', 'Contextual promotion within buyer discovery'],
              ['City spotlight', 'Location-led inventory promotion'],
              ['Seller feature', 'Partner profile and portfolio visibility'],
            ].map(([title, copy]) => (
              <div key={title} className="rounded-xl border border-[#E5E9EC] bg-[#F9FAFB] p-4">
                <AdminStatus tone="grey">Planned slot</AdminStatus>
                <p className="mt-4 text-sm font-semibold">{title}</p>
                <p className="mt-2 text-xs leading-5 text-[#7B8793]">{copy}</p>
              </div>
            ))}
          </div>
        </AdminCard>
        <AdminCard title="Campaign workflow" subtitle="Operational stages for a future ad platform">
          <ModuleList
            items={[
              {
                title: 'Creative review',
                copy: 'Validate dimensions, messaging, destinations, and policy.',
                status: 'Blueprint',
              },
              {
                title: 'Schedule & targeting',
                copy: 'Select dates, cities, inventory, and audience rules.',
                status: 'Blueprint',
              },
              {
                title: 'Performance reporting',
                copy: 'Capture impressions, clicks, conversion, and spend.',
                status: 'Blueprint',
              },
            ]}
          />
        </AdminCard>
      </div>
      <AdminCard
        title="Campaign performance"
        subtitle="Performance history will appear after event tracking is implemented"
        className="mt-6"
      >
        <EmptyAdminState
          title="No advertising telemetry"
          copy="Campaign, creative, placement, and event models are required before performance can be measured."
        />
      </AdminCard>
      <div className="mt-6">
        <SetupNotice>
          Seller advertisement screens are currently presentation-only. This admin workspace does
          not imply that ads can be purchased, scheduled, or tracked yet.
        </SetupNotice>
      </div>
    </>
  )
}
