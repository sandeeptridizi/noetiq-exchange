import { getCurrentUser } from '@/lib/app-auth'
import { BuyerCard, BuyerPageHeader } from '@/components/buyer-ui'
import { FormField } from '@/components/seller-ui'

export default async function BuyerProfilePage() {
  const user = await getCurrentUser()
  if (!user) return null

  return (
    <>
      <BuyerPageHeader
        eyebrow="Account"
        title="Profile & settings"
        copy="Review your buyer identity, discovery preferences, notification choices, and support options."
      />
      <div className="grid gap-6 xl:grid-cols-[1.2fr_.8fr]">
        <BuyerCard title="Personal profile" subtitle="Your marketplace account details">
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField label="Full name" value={user.name ?? ''} />
            <FormField label="Email address" value={user.email} type="email" />
            <FormField
              label="Phone number"
              value={user.phone ?? ''}
              placeholder="+1 555 000 0000"
            />
            <FormField label="Preferred location" placeholder="Bengaluru, Karnataka" />
          </div>
          <button
            type="button"
            disabled
            className="mt-6 rounded-full bg-[#14283F] px-5 py-3 text-sm font-semibold text-white opacity-55"
          >
            Save profile
          </button>
          <p className="mt-3 text-xs text-[#84909B]">
            Profile editing will be enabled with validated account update actions.
          </p>
        </BuyerCard>
        <div className="space-y-6">
          <BuyerCard title="Notifications" subtitle="Choose the updates you want">
            <div className="space-y-4">
              {['New matching properties', 'Enquiry replies', 'Price and status changes'].map(
                (label) => (
                  <label key={label} className="flex items-center justify-between gap-4 text-sm">
                    <span>{label}</span>
                    <input type="checkbox" defaultChecked className="size-4 accent-[#167D83]" />
                  </label>
                ),
              )}
            </div>
            <p className="mt-5 text-xs leading-5 text-[#84909B]">
              Preferences shown here are a design preview until durable account preferences are
              enabled.
            </p>
          </BuyerCard>
          <BuyerCard title="Support" subtitle="Help with your search or account">
            <p className="text-sm leading-6 text-[#687684]">
              For listing verification, enquiry, or account support, contact the NOETIQ Exchange
              marketplace team through the public support channel.
            </p>
          </BuyerCard>
        </div>
      </div>
    </>
  )
}
