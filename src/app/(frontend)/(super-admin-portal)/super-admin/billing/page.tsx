import {
  AdminCard,
  AdminMetric,
  AdminPageHeader,
  AdminStatus,
  EmptyAdminState,
  ModuleList,
  SetupNotice,
} from '@/components/admin-ui'
import { formatINR } from '@/lib/india'

export default function AdminBillingPage() {
  return (
    <>
      <AdminPageHeader
        eyebrow="Commercial operations"
        title="Subscriptions & payments"
        copy="A structured operating view for future plans, packages, transactions, invoices, and promotional coupons."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminMetric
          label="Recorded revenue"
          value={formatINR(0)}
          detail="No payment provider connected"
          tone="navy"
        />
        <AdminMetric label="Transactions" value="0" detail="No transaction collection" />
        <AdminMetric label="Active plans" value="0" detail="No durable plan records" />
        <AdminMetric label="Open invoices" value="0" detail="Invoice workflow not configured" />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.05fr_.95fr]">
        <AdminCard
          title="Package architecture"
          subtitle="Illustrative package structure — not saved or purchasable"
        >
          <div className="grid gap-4 md:grid-cols-3">
            {[
              ['Essential', 'Core listing visibility'],
              ['Professional', 'Expanded portfolio tools'],
              ['Enterprise', 'Team and campaign controls'],
            ].map(([title, copy]) => (
              <div key={title} className="rounded-xl border border-[#E5E9EC] p-4">
                <AdminStatus tone="grey">Draft package</AdminStatus>
                <p className="mt-4 font-semibold">{title}</p>
                <p className="mt-2 text-xs leading-5 text-[#7B8793]">{copy}</p>
                <p className="mt-4 text-xs font-semibold text-[#167D83]">Pricing not configured</p>
              </div>
            ))}
          </div>
        </AdminCard>
        <AdminCard title="Billing capabilities" subtitle="Modules to connect before activation">
          <ModuleList
            items={[
              {
                title: 'Payment gateway',
                copy: 'Secure checkout, settlement, refunds, and webhooks.',
                status: 'Not connected',
              },
              {
                title: 'Invoice engine',
                copy: 'GST-aware numbering, PDFs, and payment status.',
                status: 'Not configured',
              },
              {
                title: 'Coupon rules',
                copy: 'Eligibility, limits, dates, and redemption history.',
                status: 'Not configured',
              },
            ]}
          />
        </AdminCard>
      </div>
      <AdminCard
        title="Transaction ledger"
        subtitle="No financial records are stored in the current data model"
        className="mt-6"
      >
        <EmptyAdminState
          title="No transactions to display"
          copy="Connect a payment provider and add durable transaction records before collecting or reporting revenue."
        />
      </AdminCard>
      <div className="mt-6">
        <SetupNotice title="Financial data status">
          All totals on this screen are truthful zero states. No payments, invoices, subscriptions,
          or coupons are being persisted.
        </SetupNotice>
      </div>
    </>
  )
}
