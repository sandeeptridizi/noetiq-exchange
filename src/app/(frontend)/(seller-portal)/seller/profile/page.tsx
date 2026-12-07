import { getCurrentUser } from '@/lib/app-auth'
import { FormField, SellerCard, SellerPageHeader, StatusBadge } from '@/components/seller-ui'

export default async function SellerProfilePage() {
  const user = await getCurrentUser()
  if (!user) return null
  return (
    <>
      <SellerPageHeader
        eyebrow="Account"
        title="My profile"
        copy="Keep your personal, company, and verification information accurate."
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_.4fr]">
        <div className="space-y-6">
          <SellerCard title="Personal details" subtitle="Information shown to qualified buyers">
            <div className="grid gap-5 md:grid-cols-2">
              <FormField label="Full name" value={user.name ?? ''} />
              <FormField label="Email address" value={user.email} type="email" />
              <FormField
                label="Phone number"
                value={user.phone ?? ''}
                placeholder="+1 555 000 0000"
              />
              <FormField label="Job title" placeholder="Sales director" />
            </div>
            <button className="mt-6 rounded-full bg-[#14283F] px-5 py-2.5 text-sm font-semibold text-white">
              Save personal details
            </button>
          </SellerCard>
          <SellerCard title="Company details" subtitle="Your registered business information">
            <div className="grid gap-5 md:grid-cols-2">
              <FormField
                label="Company name"
                value={user.company ?? ''}
                placeholder="Company name"
              />
              <FormField label="License number" placeholder="BRE-000000" />
              <FormField label="Company website" placeholder="https://company.com" />
              <FormField label="Office location" placeholder="Mumbai, Maharashtra" />
            </div>
          </SellerCard>
        </div>
        <SellerCard title="Documents" subtitle="Verification center">
          <div className="space-y-3">
            {[
              ['Business license', 'Verified'],
              ['Identity document', 'Verified'],
              ['Tax certificate', 'Required'],
            ].map(([name, status]) => (
              <div key={name} className="rounded-xl border border-[#E4E9ED] p-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold">{name}</p>
                  <StatusBadge tone={status === 'Verified' ? 'teal' : 'gold'}>{status}</StatusBadge>
                </div>
                <button className="mt-4 text-xs font-semibold text-[#167D83]">
                  {status === 'Verified' ? 'Replace document' : 'Upload document'}
                </button>
              </div>
            ))}
          </div>
        </SellerCard>
      </div>
    </>
  )
}
