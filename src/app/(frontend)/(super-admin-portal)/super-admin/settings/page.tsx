import Link from 'next/link'
import {
  AdminCard,
  AdminMetric,
  AdminPageHeader,
  AdminStatus,
  ModuleList,
  SetupNotice,
} from '@/components/admin-ui'

export default function AdminSettingsPage() {
  return (
    <>
      <AdminPageHeader
        eyebrow="Platform governance"
        title="System settings"
        copy="Understand the current role boundary, integration posture, security controls, and future audit requirements."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminMetric label="App roles" value="3" detail="Buyer, seller, super admin" />
        <AdminMetric label="External integrations" value="0" detail="No third-party providers" />
        <AdminMetric
          label="Security posture"
          value="Protected"
          detail="HTTP-only app session"
          tone="navy"
        />
        <AdminMetric label="Activity events" value="0" detail="Audit model not configured" />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <AdminCard title="Roles & permissions" subtitle="Current generated-app authorization model">
          <div className="space-y-3">
            {[
              ['Buyer', 'Explore properties and manage buyer enquiries.'],
              ['Seller', 'Manage owned listings and seller-side enquiries.'],
              ['Super admin', 'Access marketplace control screens and operational records.'],
            ].map(([role, copy]) => (
              <div
                key={role}
                className="flex items-start justify-between gap-4 rounded-xl border border-[#E5E9EC] p-4"
              >
                <div>
                  <p className="text-sm font-semibold">{role}</p>
                  <p className="mt-1 text-xs leading-5 text-[#7B8793]">{copy}</p>
                </div>
                <AdminStatus tone="teal">Active</AdminStatus>
              </div>
            ))}
          </div>
        </AdminCard>
        <AdminCard title="Security controls" subtitle="Current and planned platform safeguards">
          <ModuleList
            items={[
              {
                title: 'App session isolation',
                copy: 'HTTP-only app-session cookie remains separate from Payload Admin.',
                status: 'Active',
              },
              {
                title: 'Role-gated routes',
                copy: 'Portal layouts redirect identities to their authorised workspace.',
                status: 'Active',
              },
              {
                title: 'Granular permissions',
                copy: 'Custom permission sets are not modeled.',
                status: 'Planned',
              },
              {
                title: 'Activity logging',
                copy: 'Append-only audit events are not modeled.',
                status: 'Planned',
              },
            ]}
          />
        </AdminCard>
        <AdminCard title="Integrations" subtitle="External service readiness">
          <ModuleList
            items={[
              {
                title: 'Payments',
                copy: 'Gateway, webhooks, settlements, and refunds.',
                status: 'Not connected',
              },
              {
                title: 'Transactional email',
                copy: 'OTP, recovery, and operational messages.',
                status: 'Not connected',
              },
              {
                title: 'SMS & WhatsApp',
                copy: 'Consent-aware messaging and delivery status.',
                status: 'Not connected',
              },
              {
                title: 'Analytics',
                copy: 'Event taxonomy and reporting destination.',
                status: 'Not connected',
              },
            ]}
          />
        </AdminCard>
        <AdminCard
          title="Administration boundary"
          subtitle="Control-plane access remains intentionally separate"
        >
          <div className="rounded-xl bg-[#F4F6F8] p-5">
            <p className="text-sm font-semibold">Payload CMS administration</p>
            <p className="mt-2 text-xs leading-5 text-[#7B8793]">
              CMS editor access uses platform-managed authentication. App super-admin status does
              not grant CMS privileges.
            </p>
            <Link
              href="/admin"
              className="mt-5 inline-flex rounded-full bg-[#14283F] px-5 py-2.5 text-sm font-semibold text-white"
            >
              Open Payload CMS
            </Link>
          </div>
        </AdminCard>
      </div>
      <div className="mt-6">
        <SetupNotice>
          Settings shown here describe the current system and future modules. They are not editable
          or persisted from this screen.
        </SetupNotice>
      </div>
    </>
  )
}
