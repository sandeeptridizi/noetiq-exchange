import { FormField, SellerCard, SellerPageHeader } from '@/components/seller-ui'

export default function SellerSettingsPage() {
  return (
    <>
      <SellerPageHeader
        eyebrow="Preferences"
        title="Settings & support"
        copy="Control account security, communication preferences, and support."
      />
      <div className="grid gap-6 xl:grid-cols-2">
        <SellerCard title="Account settings" subtitle="Regional and communication preferences">
          <div className="space-y-5">
            <FormField label="Display language" value="English" />
            <FormField label="Time zone" value="Eastern Time (US & Canada)" />
            {['New lead emails', 'Listing status updates', 'Billing reminders'].map((label) => (
              <label
                key={label}
                className="flex items-center justify-between rounded-xl border border-[#E4E9ED] p-4 text-sm font-medium"
              >
                <span>{label}</span>
                <input type="checkbox" defaultChecked className="size-4 accent-[#167D83]" />
              </label>
            ))}
            <button className="rounded-full bg-[#14283F] px-5 py-2.5 text-sm font-semibold text-white">
              Save preferences
            </button>
          </div>
        </SellerCard>
        <SellerCard title="Password & security" subtitle="Keep your seller account protected">
          <div className="space-y-5">
            <FormField label="Current password" type="password" placeholder="••••••••" />
            <FormField label="New password" type="password" placeholder="At least 8 characters" />
            <FormField
              label="Confirm new password"
              type="password"
              placeholder="Repeat new password"
            />
            <button className="rounded-full border border-[#167D83] px-5 py-2.5 text-sm font-semibold text-[#167D83]">
              Update password
            </button>
          </div>
        </SellerCard>
        <SellerCard
          title="Support center"
          subtitle="We’re here when you need us"
          className="xl:col-span-2"
        >
          <div className="grid gap-4 md:grid-cols-3">
            {[
              ['Help center', 'Browse seller guides and answers'],
              ['Message support', 'Typical response within one day'],
              ['Request a call', 'Schedule time with a specialist'],
            ].map(([title, copy]) => (
              <button
                key={title}
                className="rounded-xl border border-[#E2E7EB] p-5 text-left transition hover:border-[#167D83]"
              >
                <p className="font-semibold">{title}</p>
                <p className="mt-2 text-xs leading-5 text-[#7B8793]">{copy}</p>
              </button>
            ))}
          </div>
        </SellerCard>
      </div>
    </>
  )
}
