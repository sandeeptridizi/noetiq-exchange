import {
  AdminCard,
  AdminMetric,
  AdminPageHeader,
  AdminStatus,
  ModuleList,
  SetupNotice,
} from '@/components/admin-ui'
import { INDIAN_CITIES } from '@/lib/india'

const propertyTypes = ['Apartment', 'Villa', 'Townhouse', 'Penthouse', 'Land']

export default function AdminTaxonomyPage() {
  return (
    <>
      <AdminPageHeader
        eyebrow="Marketplace structure"
        title="Categories & locations"
        copy="Review the classification and geographic allowlists currently enforced by property submission workflows."
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <AdminMetric
          label="Property categories"
          value={String(propertyTypes.length)}
          detail="Current listing type options"
        />
        <AdminMetric
          label="Supported cities"
          value={String(INDIAN_CITIES.length)}
          detail="India-wide location allowlist"
          tone="teal"
        />
        <AdminMetric label="Localities" value="0" detail="Not modeled as records" />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[.8fr_1.2fr]">
        <AdminCard
          title="Property categories"
          subtitle="Current submission options defined in the listing schema"
        >
          <ModuleList
            items={propertyTypes.map((title) => ({
              title,
              copy: 'Top-level property type',
              status: 'Active',
            }))}
          />
        </AdminCard>
        <AdminCard title="Supported cities" subtitle="Current India location allowlist">
          <div className="flex flex-wrap gap-2">
            {INDIAN_CITIES.map((city) => (
              <AdminStatus key={city} tone="navy">
                {city}
              </AdminStatus>
            ))}
          </div>
          <div className="mt-6 border-t border-[#EDF0F2] pt-5">
            <p className="text-sm font-semibold">Subcategories & localities</p>
            <p className="mt-2 text-xs leading-5 text-[#7B8793]">
              No reusable subcategory or locality records are configured. Address remains a
              listing-level text field.
            </p>
          </div>
        </AdminCard>
      </div>
      <div className="mt-6">
        <SetupNotice>
          These values are code-backed allowlists rather than staff-managed records. Editing,
          ordering, and publishing taxonomy from this screen requires dedicated Payload collections.
        </SetupNotice>
      </div>
    </>
  )
}
