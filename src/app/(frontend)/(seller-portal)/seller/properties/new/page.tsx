import { SellerListingForm } from '@/components/seller-listing-form'
import { SellerPageHeader } from '@/components/seller-ui'

export default function NewPropertyPage() {
  return (
    <>
      <SellerPageHeader
        eyebrow="Listing editor"
        title="Add commercial property"
        copy="Create a complete commercial listing with location, specifications, pricing, amenities, and media."
      />
      <SellerListingForm />
    </>
  )
}
