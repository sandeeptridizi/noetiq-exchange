'use client'

import { useActionState, useState } from 'react'
import {
  createListingAction,
  type ListingState,
} from '@/app/(frontend)/(seller-portal)/seller/properties/new/actions'
import {
  AREA_UNITS,
  COMMERCIAL_AMENITIES,
  COMMERCIAL_CATEGORIES,
  COMMERCIAL_SUBCATEGORIES,
  DURATION_UNITS,
  FURNISHING_STATUSES,
  INDIAN_STATES,
  LISTING_TYPES,
  MAINTENANCE_FREQUENCIES,
  OWNERSHIP_TYPES,
  PROPERTY_AVAILABILITY,
  PROPERTY_CONDITIONS,
  PROPERTY_FACING,
} from '@/lib/commercial-property'
import { INDIAN_CITIES } from '@/lib/india'
import { SellerCard } from './seller-ui'

const initialState: ListingState = {}
const inputClass =
  'w-full rounded-xl border border-[#DCE2E7] bg-white px-4 py-3 text-sm text-[#14283F] outline-none transition focus:border-[#167D83] focus:ring-3 focus:ring-[#167D83]/10'

function Field({
  label,
  name,
  type = 'text',
  placeholder,
}: {
  label: string
  name: string
  type?: string
  placeholder?: string
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-semibold text-[#526170]">{label}</span>
      <input name={name} type={type} placeholder={placeholder} className={inputClass} />
    </label>
  )
}

function SelectField({
  label,
  name,
  options,
  placeholder = 'Select an option',
  defaultValue = '',
}: {
  label: string
  name: string
  options: readonly string[]
  placeholder?: string
  defaultValue?: string
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-semibold text-[#526170]">{label}</span>
      <select name={name} className={inputClass} defaultValue={defaultValue}>
        {!defaultValue && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  )
}

function YesNoField({ label, name }: { label: string; name: string }) {
  return (
    <SelectField
      label={label}
      name={name}
      options={['yes', 'no']}
      defaultValue="no"
      placeholder=""
    />
  )
}

function MediaPicker({
  name,
  label,
  help,
  multiple = true,
}: {
  name: string
  label: string
  help: string
  multiple?: boolean
}) {
  const [selected, setSelected] = useState<string[]>([])
  return (
    <label className="block rounded-2xl border-2 border-dashed border-[#C9D2D9] bg-[#F8FAFB] px-5 py-7 text-center">
      <span className="block font-semibold">{label}</span>
      <span className="mt-2 block text-xs leading-5 text-[#84909B]">{help}</span>
      <span className="mt-4 inline-flex rounded-full border border-[#D2B477] px-4 py-2 text-xs font-semibold text-[#80642E]">
        Choose files
      </span>
      <input
        name={name}
        type="file"
        multiple={multiple}
        className="sr-only"
        onChange={(event) =>
          setSelected(Array.from(event.currentTarget.files ?? []).map((file) => file.name))
        }
      />
      {selected.length > 0 && (
        <span className="mt-4 block text-xs font-medium text-[#167D83]">
          {selected.length} selected: {selected.join(', ')}
        </span>
      )}
    </label>
  )
}

export function SellerListingForm() {
  const [state, formAction, pending] = useActionState(createListingAction, initialState)
  const [category, setCategory] = useState<(typeof COMMERCIAL_CATEGORIES)[number]>('Office Space')
  const [listingType, setListingType] = useState<(typeof LISTING_TYPES)[number]>('Sale')

  return (
    <form action={formAction} noValidate className="grid gap-6 xl:grid-cols-[1fr_320px]">
      <div className="space-y-6">
        <SellerCard title="1. Basic property information" subtitle="How the property is positioned">
          <div className="grid gap-5 md:grid-cols-2">
            <div className="md:col-span-2">
              <Field
                label="Property title"
                name="title"
                placeholder="e.g. Grade A office in Bandra Kurla Complex"
              />
            </div>
            <label className="block">
              <span className="mb-2 block text-xs font-semibold text-[#526170]">
                Property category
              </span>
              <select
                name="propertyType"
                value={category}
                onChange={(event) =>
                  setCategory(event.target.value as (typeof COMMERCIAL_CATEGORIES)[number])
                }
                className={inputClass}
              >
                {COMMERCIAL_CATEGORIES.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            </label>
            <SelectField
              key={category}
              label="Property subcategory"
              name="propertySubcategory"
              options={COMMERCIAL_SUBCATEGORIES[category]}
              defaultValue={COMMERCIAL_SUBCATEGORIES[category][0]}
            />
            <label className="block">
              <span className="mb-2 block text-xs font-semibold text-[#526170]">Listing type</span>
              <select
                name="listingType"
                value={listingType}
                onChange={(event) =>
                  setListingType(event.target.value as (typeof LISTING_TYPES)[number])
                }
                className={inputClass}
              >
                {LISTING_TYPES.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            </label>
            <SelectField
              label="Property availability"
              name="availability"
              options={PROPERTY_AVAILABILITY}
            />
            <SelectField
              label="Property condition"
              name="condition"
              options={PROPERTY_CONDITIONS}
            />
            <SelectField label="Ownership type" name="ownershipType" options={OWNERSHIP_TYPES} />
            <label className="block md:col-span-2">
              <span className="mb-2 block text-xs font-semibold text-[#526170]">
                Property description
              </span>
              <textarea
                name="description"
                rows={6}
                className={inputClass}
                placeholder="Describe the property, ideal business use, access, and standout details…"
              />
            </label>
          </div>
        </SellerCard>

        <SellerCard title="2. Property location" subtitle="India-focused address and map details">
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            <SelectField label="Country" name="country" options={['India']} defaultValue="India" />
            <SelectField label="State" name="state" options={INDIAN_STATES} />
            <SelectField label="City" name="city" options={INDIAN_CITIES} />
            <Field label="Locality / area" name="locality" placeholder="e.g. Whitefield" />
            <Field label="Micro market" name="microMarket" placeholder="e.g. ORR East" />
            <Field label="PIN code" name="pinCode" type="number" placeholder="560066" />
            <Field label="Landmark" name="landmark" placeholder="Nearest known landmark" />
            <div className="md:col-span-2">
              <Field
                label="Google Maps location"
                name="mapLocationUrl"
                type="url"
                placeholder="Paste a Google Maps or location URL"
              />
            </div>
            <label className="block md:col-span-2 lg:col-span-3">
              <span className="mb-2 block text-xs font-semibold text-[#526170]">
                Complete address
              </span>
              <textarea
                name="address"
                rows={3}
                className={inputClass}
                placeholder="Building, street, locality, city, and state"
              />
            </label>
          </div>
        </SellerCard>

        <SellerCard
          title="3. Property specifications"
          subtitle="Area, building, and utility details"
        >
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            <Field
              label="Total property area"
              name="totalPropertyArea"
              type="number"
              placeholder="5000"
            />
            <SelectField label="Area unit" name="areaUnit" options={AREA_UNITS} />
            <Field label="Carpet area" name="carpetArea" type="number" placeholder="3500" />
            <Field label="Built-up area" name="builtUpArea" type="number" placeholder="4200" />
            <Field
              label="Super built-up area"
              name="superBuiltUpArea"
              type="number"
              placeholder="5000"
            />
            <Field label="Land area" name="landArea" type="number" placeholder="0" />
            <Field label="Floor number" name="floorNumber" type="number" placeholder="4" />
            <Field label="Total floors" name="totalFloors" type="number" placeholder="12" />
            <Field label="Building name" name="buildingName" placeholder="Business park or tower" />
            <SelectField label="Property facing" name="propertyFacing" options={PROPERTY_FACING} />
            <SelectField
              label="Furnishing status"
              name="furnishingStatus"
              options={FURNISHING_STATUSES}
            />
            <Field label="Washrooms" name="washrooms" type="number" placeholder="4" />
            <YesNoField label="Parking availability" name="parkingAvailable" />
            <Field
              label="Number of parking spaces"
              name="parkingSpaces"
              type="number"
              placeholder="6"
            />
            <YesNoField label="Power backup" name="powerBackup" />
            <YesNoField label="Lift availability" name="liftAvailable" />
          </div>
        </SellerCard>

        <SellerCard
          title="4. Pricing & commercial details"
          subtitle={`Showing fields relevant to ${listingType.toLowerCase()}`}
        >
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {listingType === 'Sale' ? (
              <Field
                label="Expected sale price (₹)"
                name="expectedSalePrice"
                type="number"
                placeholder="25000000"
              />
            ) : (
              <Field
                label={`Expected ${listingType.toLowerCase()} amount (₹)`}
                name="expectedRentAmount"
                type="number"
                placeholder="250000"
              />
            )}
            <Field
              label="Price per sq. ft. (₹)"
              name="pricePerSqFt"
              type="number"
              placeholder="12500"
            />
            {listingType !== 'Sale' && (
              <Field
                label="Security deposit (₹)"
                name="securityDeposit"
                type="number"
                placeholder="750000"
              />
            )}
            <Field
              label="Maintenance charges (₹)"
              name="maintenanceCharges"
              type="number"
              placeholder="25000"
            />
            <SelectField
              label="Maintenance frequency"
              name="maintenanceFrequency"
              options={MAINTENANCE_FREQUENCIES}
            />
            <YesNoField label="Negotiable" name="negotiable" />
            <Field label="Available from" name="availableFrom" type="date" />
            {listingType === 'Lease' && (
              <>
                <Field label="Lease duration" name="leaseDuration" type="number" placeholder="5" />
                <SelectField
                  label="Lease duration unit"
                  name="leaseDurationUnit"
                  options={DURATION_UNITS}
                  defaultValue="Years"
                />
                <Field label="Lock-in period" name="lockInPeriod" type="number" placeholder="3" />
                <SelectField
                  label="Lock-in period unit"
                  name="lockInPeriodUnit"
                  options={DURATION_UNITS}
                  defaultValue="Years"
                />
                <Field
                  label="Escalation clause (%)"
                  name="escalationClause"
                  type="number"
                  placeholder="5"
                />
              </>
            )}
            {listingType !== 'Rent' && (
              <Field
                label="Expected rental yield (%)"
                name="expectedRentalYield"
                type="number"
                placeholder="7.5"
              />
            )}
          </div>
        </SellerCard>

        <SellerCard title="5. Amenities & property media" subtitle="Select features and add files">
          <div>
            <p className="mb-3 text-xs font-semibold text-[#526170]">Amenities</p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {COMMERCIAL_AMENITIES.map((amenity) => (
                <label
                  key={amenity}
                  className="flex items-center gap-3 rounded-xl border border-[#E2E7EB] bg-[#FAFBFC] px-4 py-3 text-sm text-[#526170]"
                >
                  <input
                    type="checkbox"
                    name="amenities"
                    value={amenity}
                    className="size-4 accent-[#167D83]"
                  />
                  {amenity}
                </label>
              ))}
            </div>
          </div>
          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <MediaPicker
              name="images"
              label="Property images"
              help="JPG, PNG, or WebP · up to 12 files · 10 MB each"
            />
            <MediaPicker
              name="videos"
              label="Video tours"
              help="MP4, WebM, or MOV · up to 3 files · 100 MB each"
            />
            <div className="lg:col-span-2">
              <MediaPicker
                name="documents"
                label="Property documents"
                help="PDF floor plans and supporting documents · up to 6 files · 20 MB each"
              />
            </div>
          </div>
        </SellerCard>
      </div>

      <aside className="space-y-4 xl:sticky xl:top-28 xl:self-start">
        <div className="rounded-2xl bg-[#14283F] p-6 text-white">
          <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#D2B477]">
            Commercial listing
          </p>
          <h3 className="mt-3 font-serif text-2xl">Simple, complete, review-ready</h3>
          <ol className="mt-5 space-y-3 text-sm text-white/65">
            <li>1. Basic information</li>
            <li>2. Location</li>
            <li>3. Specifications</li>
            <li>4. Commercial terms</li>
            <li>5. Amenities & media</li>
          </ol>
        </div>
        {state.error && (
          <p className="rounded-xl bg-red-50 px-4 py-3 text-sm leading-6 text-red-700">
            {state.error}
          </p>
        )}
        <button
          disabled={pending}
          className="w-full rounded-xl bg-[#167D83] py-3 text-sm font-semibold text-white disabled:opacity-60"
        >
          {pending ? 'Uploading and saving…' : 'Submit for review'}
        </button>
        <p className="text-center text-xs leading-5 text-[#84909B]">
          New commercial properties enter the moderation queue before going live.
        </p>
      </aside>
    </form>
  )
}
