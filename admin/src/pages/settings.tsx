import { useState, type ReactNode } from "react"
import {
  TbChartBar,
  TbCircleCheck,
  TbCircleDashed,
  TbCreditCard,
  TbDownload,
  TbMail,
  TbMessageCircle,
  TbDeviceFloppy,
  TbDeviceMobile,
} from "react-icons/tb"

import { btn, Card, CardHeader, CursorPagination, Field, FilterSelect, PageHeader, SearchInput, Table, TableEmpty, TableLoading, Tabs, Toggle, Toolbar } from "@/components/shared"
import { toast } from "@/components/ui/toast"
import { downloadCsv, formatDateTime, PERMISSION_LABELS } from "@/lib/format"
import { errorMessage } from "@/lib/http"
import { fetchAll, useApi, useCursorTable } from "@/lib/lists"
import { admin, permissionsOf, useAdmin } from "@/lib/store"
import type { AuditEntry, AuditSummary, Permission, PlatformSettings } from "@/lib/types"
import { cn } from "@/lib/utils"

type Tab = "general" | "listings" | "billing" | "integrations" | "audit"

export function SettingsPage() {
  const s = useAdmin()
  const [tab, setTab] = useState<Tab>("general")
  const [f, setF] = useState<PlatformSettings>(s.settings)
  // The audit trail needs the settings permission; other staff only read the settings.
  const canAudit = permissionsOf(s).includes("settings")
  const audit = useApi<AuditSummary>(canAudit ? "/admin/audit/summary" : null, ["audit"]).data
  const dirty = JSON.stringify(f) !== JSON.stringify(s.settings)
  const i = f.integrations
  const setI = (patch: Partial<PlatformSettings["integrations"]>) => setF({ ...f, integrations: { ...i, ...patch } })

  const save = () => {
    void admin.saveSettings(f).then((ok) => ok && toast.add({ title: "Settings saved", type: "success", timeout: 1800 }))
  }

  return (
    <>
      <PageHeader
        title="Settings & audit"
        description="Platform rules, billing details, third-party integrations and the admin audit trail."
        actions={
          tab !== "audit" && (
            <>
              {dirty && (
                <button type="button" className={btn.ghost} onClick={() => setF(s.settings)}>
                  Discard
                </button>
              )}
              <button type="button" className={btn.primary} disabled={!dirty} onClick={save}>
                <TbDeviceFloppy />
                Save changes
              </button>
            </>
          )
        }
      />
      <Tabs
        className="mb-6"
        value={tab}
        onChange={setTab}
        items={[
          { value: "general", label: "General" },
          { value: "listings", label: "Listings & CRM" },
          { value: "billing", label: "Billing & tax" },
          { value: "integrations", label: "Integrations" },
          { value: "audit", label: "Audit log", count: audit?.total },
        ]}
      />

      {tab === "general" && (
        <Card className="max-w-3xl">
          <CardHeader title="Brand & support" description="Shown in emails, invoices and the website footer." />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field label="Platform name" htmlFor="st-name">
              <input id="st-name" className="field" value={f.siteName} onChange={(e) => setF({ ...f, siteName: e.target.value })} />
            </Field>
            <Field label="Support email" htmlFor="st-mail">
              <input id="st-mail" type="email" className="field" value={f.supportEmail} onChange={(e) => setF({ ...f, supportEmail: e.target.value })} />
            </Field>
            <Field label="Support phone" htmlFor="st-phone">
              <input id="st-phone" className="field" value={f.supportPhone} onChange={(e) => setF({ ...f, supportPhone: e.target.value.replace(/\D/g, "").slice(0, 10) })} />
            </Field>
            <Field label="Sender for system emails" htmlFor="st-from">
              <input id="st-from" className="field" value={i.emailFrom} onChange={(e) => setI({ emailFrom: e.target.value })} />
            </Field>
          </div>
        </Card>
      )}

      {tab === "listings" && (
        <div className="grid max-w-3xl gap-6">
          <Card>
            <CardHeader title="Listing rules" />
            <div className="space-y-5 p-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Listing validity (days)" htmlFor="st-valid" hint="Live listings expire after this and must be renewed.">
                  <input id="st-valid" type="number" min={7} className="field" value={f.listingValidityDays} onChange={(e) => setF({ ...f, listingValidityDays: Number(e.target.value) })} />
                </Field>
                <Field label="Max photos per listing" htmlFor="st-img">
                  <input id="st-img" type="number" min={1} className="field" value={f.maxImages} onChange={(e) => setF({ ...f, maxImages: Number(e.target.value) })} />
                </Field>
              </div>
              <Toggle
                checked={f.autoApproveVerified}
                onChange={(v) => setF({ ...f, autoApproveVerified: v })}
                label="Auto-approve listings from KYC-verified sellers"
                description="Skips the approval queue. Listings can still be reported and taken down."
              />
              <Toggle checked={f.requireRera} onChange={(v) => setF({ ...f, requireRera: v })} label="Require RERA number for developer projects" description="Flags developer listings without RERA in the moderation checklist." />
            </div>
          </Card>
          <Card>
            <CardHeader title="CRM" />
            <div className="space-y-5 p-5">
              <Toggle checked={f.leadAutoAssign} onChange={(v) => setF({ ...f, leadAutoAssign: v })} label="Auto-assign new leads" description="Round-robin between active staff with CRM access." />
              <Field label="Follow-up reminder (hours after lead)" htmlFor="st-fu" className="max-w-xs">
                <input id="st-fu" type="number" min={1} className="field" value={f.followUpReminderHours} onChange={(e) => setF({ ...f, followUpReminderHours: Number(e.target.value) })} />
              </Field>
            </div>
          </Card>
        </div>
      )}

      {tab === "billing" && (
        <Card className="max-w-3xl">
          <CardHeader title="Tax & invoicing" description="Used on every invoice and credit note." />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field label="GSTIN" htmlFor="st-gstin">
              <input id="st-gstin" className="field font-mono uppercase" value={f.gstin} onChange={(e) => setF({ ...f, gstin: e.target.value.toUpperCase() })} />
            </Field>
            <Field label="GST rate (%)" htmlFor="st-gst" hint="Split as CGST + SGST for intra-state sales.">
              <input id="st-gst" type="number" min={0} max={28} className="field" value={f.gstRate} onChange={(e) => setF({ ...f, gstRate: Number(e.target.value) })} />
            </Field>
          </div>
        </Card>
      )}

      {tab === "integrations" && (
        <div className="grid gap-6 xl:grid-cols-2">
          <Integration icon={TbCreditCard} title="Razorpay" description="Payment gateway for plans, boosts and ads." connected={!!i.razorpayKeyId}>
            <Field label="Key ID" htmlFor="rz-key">
              <input id="rz-key" className="field font-mono text-xs" value={i.razorpayKeyId} onChange={(e) => setI({ razorpayKeyId: e.target.value })} />
            </Field>
            <Field label="Key secret" htmlFor="rz-secret" hint="Stored encrypted on the server; never shown again.">
              <input id="rz-secret" type="password" className="field" placeholder="••••••••••••••••" autoComplete="off" />
            </Field>
            <Field label="Mode" htmlFor="rz-mode">
              <select id="rz-mode" className="field" value={i.razorpayMode} onChange={(e) => setI({ razorpayMode: e.target.value as "test" | "live" })}>
                <option value="test">Test</option>
                <option value="live">Live</option>
              </select>
            </Field>
          </Integration>
          <Integration icon={TbDeviceMobile} title="SMS & OTP" description="Login OTPs and lead alerts." connected={!!i.smsProvider}>
            <Field label="Provider" htmlFor="sms-prov">
              <select id="sms-prov" className="field" value={i.smsProvider} onChange={(e) => setI({ smsProvider: e.target.value })}>
                <option value="">Not connected</option>
                {["MSG91", "Twilio", "Gupshup", "Kaleyra"].map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </Field>
            <Field label="DLT sender ID" htmlFor="sms-sender">
              <input id="sms-sender" maxLength={6} className="field font-mono uppercase" value={i.smsSenderId} onChange={(e) => setI({ smsSenderId: e.target.value.toUpperCase() })} />
            </Field>
          </Integration>
          <Integration icon={TbMessageCircle} title="WhatsApp Business API" description="Lead alerts and visit reminders, subject to Meta approval." connected={i.whatsappEnabled}>
            <Toggle checked={i.whatsappEnabled} onChange={(v) => setI({ whatsappEnabled: v })} label="Enable WhatsApp notifications" description="Requires an approved WhatsApp Business number and templates." />
          </Integration>
          <Integration icon={TbMail} title="Email" description="Transactional email delivery." connected={!!i.emailFrom}>
            <Field label="From address" htmlFor="em-from">
              <input id="em-from" className="field" value={i.emailFrom} onChange={(e) => setI({ emailFrom: e.target.value })} />
            </Field>
          </Integration>
          <Integration icon={TbChartBar} title="Analytics & tracking" description="Google Analytics 4, Tag Manager, Meta Pixel and Search Console." connected={!!i.ga4Id && !!i.gtmId} className="xl:col-span-2">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="GA4 measurement ID" htmlFor="an-ga4">
                <input id="an-ga4" className="field font-mono text-xs" value={i.ga4Id} onChange={(e) => setI({ ga4Id: e.target.value })} placeholder="G-XXXXXXX" />
              </Field>
              <Field label="GTM container ID" htmlFor="an-gtm">
                <input id="an-gtm" className="field font-mono text-xs" value={i.gtmId} onChange={(e) => setI({ gtmId: e.target.value })} placeholder="GTM-XXXXXX" />
              </Field>
              <Field label="Meta Pixel ID" htmlFor="an-px">
                <input id="an-px" className="field font-mono text-xs" value={i.metaPixelId} onChange={(e) => setI({ metaPixelId: e.target.value })} />
              </Field>
            </div>
            <Toggle checked={i.searchConsoleVerified} onChange={(v) => setI({ searchConsoleVerified: v })} label="Google Search Console verified" description="Verification meta tag is served on the public website." />
          </Integration>
        </div>
      )}

      {tab === "audit" && <AuditLog enabled={canAudit} />}
    </>
  )
}

function Integration({ icon: Icon, title, description, connected, children, className }: { icon: typeof TbMail; title: string; description: string; connected: boolean; children: ReactNode; className?: string }) {
  return (
    <Card className={className}>
      <div className="flex items-start gap-3 border-b px-5 py-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/8 text-primary dark:text-foreground">
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-bold">{title}</h2>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
        <span className={cn("inline-flex items-center gap-1 text-xs font-semibold", connected ? "text-success" : "text-muted-foreground")}>
          {connected ? <TbCircleCheck className="size-3.5" /> : <TbCircleDashed className="size-3.5" />}
          {connected ? "Connected" : "Not set up"}
        </span>
      </div>
      <div className="space-y-4 p-5">{children}</div>
    </Card>
  )
}

function AuditLog({ enabled }: { enabled: boolean }) {
  const [q, setQ] = useState("")
  const [mod, setMod] = useState<"all" | Permission>("all")
  const table = useCursorTable<AuditEntry>("audit", "/admin/audit", { module: mod, q }, { limit: 15, enabled })
  const [exporting, setExporting] = useState(false)
  return (
    <Card>
      <Toolbar>
        <SearchInput value={q} onChange={setQ} placeholder="Search staff, action or record" />
        <FilterSelect label="Module" value={mod} onChange={setMod} options={[{ value: "all", label: "All modules" }, ...Object.entries(PERMISSION_LABELS).map(([v, l]) => ({ value: v as Permission, label: l.label }))]} />
        <button
          type="button"
          className={cn(btn.outline, "ml-auto")}
          disabled={exporting}
          onClick={async () => {
            setExporting(true)
            try {
              // Every entry matching the current filters, read page by page.
              const rows = await fetchAll<AuditEntry>("/admin/audit", table.params)
              downloadCsv("audit-log.csv", [["Time", "Staff", "Action", "Record", "Module"], ...rows.map((a) => [formatDateTime(a.at), a.actor, a.action, a.target, a.module])])
            } catch (e) {
              toast.add({ title: "Export failed", description: errorMessage(e), type: "error" })
            } finally {
              setExporting(false)
            }
          }}
        >
          <TbDownload />
          {exporting ? "Exporting…" : "Export"}
        </button>
      </Toolbar>
      <Table
        head={
          <>
            <th>Time</th>
            <th>Staff</th>
            <th>Action</th>
            <th>Record</th>
            <th>Module</th>
          </>
        }
      >
        {table.rows.map((a) => (
          <tr key={a.id}>
            <td className="text-xs whitespace-nowrap text-muted-foreground">{formatDateTime(a.at)}</td>
            <td className="font-medium whitespace-nowrap">{a.actor}</td>
            <td>{a.action}</td>
            <td className="max-w-64 truncate font-mono text-xs">{a.target}</td>
            <td className="text-xs whitespace-nowrap">{PERMISSION_LABELS[a.module].label}</td>
          </tr>
        ))}
        {table.loading && <TableLoading cols={5} />}
        {!table.loading && table.rows.length === 0 && <TableEmpty cols={5} />}
      </Table>
      <CursorPagination table={table} />
    </Card>
  )
}
