import { MiniMetric, SellerCard, SellerPageHeader, StatusBadge } from '@/components/seller-ui'

const projects = [
  {
    name: 'Harbour Residences',
    location: 'Mumbai, Maharashtra',
    units: '24 / 48',
    status: 'On sale',
  },
  {
    name: 'The Grove Townhomes',
    location: 'Pune, Maharashtra',
    units: '8 / 20',
    status: 'Pre-launch',
  },
]

export default function SellerProjectsPage() {
  return (
    <>
      <SellerPageHeader
        eyebrow="Developer portfolio"
        title="My projects"
        copy="Manage project details, construction stages, and available inventory."
        action={{ label: 'Add project', href: '/seller/projects' }}
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <MiniMetric label="Active projects" value="2" detail="Across 2 locations" />
        <MiniMetric label="Available units" value="36" detail="Ready for enquiry" />
        <MiniMetric label="Reserved units" value="14" detail="Awaiting completion" />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        {projects.map((project) => (
          <SellerCard
            key={project.name}
            title={project.name}
            subtitle={project.location}
            action={
              <StatusBadge tone={project.status === 'On sale' ? 'teal' : 'gold'}>
                {project.status}
              </StatusBadge>
            }
          >
            <div className="grid grid-cols-3 gap-3">
              <div>
                <p className="text-xs text-[#84909B]">Inventory</p>
                <p className="mt-1 font-semibold">{project.units}</p>
              </div>
              <div>
                <p className="text-xs text-[#84909B]">Enquiries</p>
                <p className="mt-1 font-semibold">18</p>
              </div>
              <div>
                <p className="text-xs text-[#84909B]">Completion</p>
                <p className="mt-1 font-semibold">Q4 2026</p>
              </div>
            </div>
            <div className="mt-6 flex gap-3 border-t border-[#EDF0F2] pt-5">
              <button className="text-xs font-semibold text-[#167D83]">Project details</button>
              <button className="text-xs font-semibold">Manage inventory</button>
            </div>
          </SellerCard>
        ))}
      </div>
    </>
  )
}
