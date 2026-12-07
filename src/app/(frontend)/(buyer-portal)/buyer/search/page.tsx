import { BuyerCard, BuyerPageHeader } from '@/components/buyer-ui'
import { INDIAN_CITIES } from '@/lib/india'

const propertyTypes = ['Apartment', 'Villa', 'Townhouse', 'Penthouse', 'Land']
const amenities = ['Parking', 'Pool', 'Balcony', 'Garden', 'Furnished', 'Security']

export default function BuyerSearchPage() {
  return (
    <>
      <BuyerPageHeader
        eyebrow="Discovery"
        title="Search & filters"
        copy="Define the opportunity you want by location, budget, area, and the specifications that matter."
      />
      <form action="/buyer/explore" method="get" noValidate>
        <BuyerCard title="Search criteria" subtitle="Build a precise property brief">
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            <label className="block">
              <span className="mb-2 block text-xs font-semibold text-[#526170]">Location</span>
              <select name="location" className="auth-input" defaultValue="">
                <option value="">Any Indian city</option>
                {INDIAN_CITIES.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-2 block text-xs font-semibold text-[#526170]">Transaction</span>
              <select name="transaction" className="auth-input">
                <option>Buy</option>
                <option>Lease</option>
                <option>Rent</option>
                <option>Investment</option>
              </select>
            </label>
            <label className="block">
              <span className="mb-2 block text-xs font-semibold text-[#526170]">
                Property category
              </span>
              <select name="category" className="auth-input">
                <option value="">Any category</option>
                {propertyTypes.map((type) => (
                  <option key={type}>{type}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-2 block text-xs font-semibold text-[#526170]">
                Minimum budget
              </span>
              <input
                name="minPrice"
                type="number"
                className="auth-input"
                placeholder="₹25,00,000"
              />
            </label>
            <label className="block">
              <span className="mb-2 block text-xs font-semibold text-[#526170]">
                Maximum budget
              </span>
              <input
                name="maxPrice"
                type="number"
                className="auth-input"
                placeholder="₹2,00,00,000"
              />
            </label>
            <label className="block">
              <span className="mb-2 block text-xs font-semibold text-[#526170]">Minimum area</span>
              <input name="area" type="number" className="auth-input" placeholder="1,200 sq ft" />
            </label>
            <label className="block">
              <span className="mb-2 block text-xs font-semibold text-[#526170]">Bedrooms</span>
              <select name="bedrooms" className="auth-input">
                <option value="">Any</option>
                {[1, 2, 3, 4, 5].map((count) => (
                  <option key={count} value={count}>
                    {count}+
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-2 block text-xs font-semibold text-[#526170]">Bathrooms</span>
              <select name="bathrooms" className="auth-input">
                <option value="">Any</option>
                {[1, 2, 3, 4].map((count) => (
                  <option key={count} value={count}>
                    {count}+
                  </option>
                ))}
              </select>
            </label>
          </div>
          <fieldset className="mt-7">
            <legend className="text-xs font-semibold text-[#526170]">
              Specifications & amenities
            </legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {amenities.map((amenity) => (
                <label
                  key={amenity}
                  className="rounded-full border border-[#DCE2E7] px-4 py-2 text-xs font-medium text-[#526170]"
                >
                  <input
                    type="checkbox"
                    name="amenity"
                    value={amenity}
                    className="mr-2 accent-[#167D83]"
                  />
                  {amenity}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-[#EDF0F2] pt-6">
            <button className="rounded-full bg-[#167D83] px-6 py-3 text-sm font-semibold text-white">
              Show matching properties
            </button>
            <span className="text-xs text-[#84909B]">
              Saving searches across devices will be available when shortlist persistence is
              enabled.
            </span>
          </div>
        </BuyerCard>
      </form>
    </>
  )
}
