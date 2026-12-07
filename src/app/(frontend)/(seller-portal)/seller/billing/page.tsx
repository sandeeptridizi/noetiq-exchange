import { SellerCard, SellerPageHeader, StatusBadge } from '@/components/seller-ui'

export default function SellerBillingPage() {
  return (
    <>
      <SellerPageHeader
        eyebrow="Subscription"
        title="Plans & payments"
        copy="Manage your plan, payment method, billing history, and invoices."
      />
      <div className="grid gap-6 xl:grid-cols-[.75fr_1.25fr]">
        <div className="rounded-2xl bg-[#14283F] p-7 text-white">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-[.16em] text-[#D2B477]">
              Current plan
            </p>
            <StatusBadge tone="gold">Active</StatusBadge>
          </div>
          <h3 className="mt-5 font-serif text-3xl">Professional</h3>
          <p className="mt-2 text-sm text-white/50">₹12,499 billed monthly</p>
          <ul className="mt-7 space-y-3 text-sm text-white/70">
            <li>12 active listings</li>
            <li>Unlimited buyer enquiries</li>
            <li>Performance insights</li>
            <li>Priority support</li>
          </ul>
          <button className="mt-8 w-full rounded-xl bg-[#D2B477] py-3 text-sm font-semibold text-[#14283F]">
            Upgrade plan
          </button>
        </div>
        <SellerCard title="Payment method" subtitle="Used for your recurring subscription">
          <div className="flex items-center justify-between rounded-xl border border-[#E2E7EB] p-4">
            <div>
              <p className="text-sm font-semibold">Visa ending in 4824</p>
              <p className="mt-1 text-xs text-[#7B8793]">Expires 08/28</p>
            </div>
            <button className="text-xs font-semibold text-[#167D83]">Update</button>
          </div>
        </SellerCard>
      </div>
      <SellerCard
        title="Payment history"
        subtitle="Download invoices for your records"
        className="mt-6"
      >
        <div className="divide-y divide-[#EDF0F2]">
          {[
            ['28 May 2026', 'Professional plan', '₹12,499'],
            ['28 Apr 2026', 'Professional plan', '₹12,499'],
            ['28 Mar 2026', 'Professional plan', '₹12,499'],
          ].map(([date, item, amount]) => (
            <div
              key={date}
              className="grid grid-cols-[1fr_1fr_auto_auto] items-center gap-4 py-4 text-sm"
            >
              <span className="text-[#687684]">{date}</span>
              <span className="font-medium">{item}</span>
              <span className="font-semibold">{amount}</span>
              <button className="text-xs font-semibold text-[#167D83]">Invoice</button>
            </div>
          ))}
        </div>
      </SellerCard>
    </>
  )
}
