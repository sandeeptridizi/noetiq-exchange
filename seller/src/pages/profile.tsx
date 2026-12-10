import { useRef, useState, type FormEvent } from "react"
import { useSearchParams } from "react-router"
import {
  BadgeCheckIcon,
  BuildingIcon,
  CheckCircle2Icon,
  ClockIcon,
  FileTextIcon,
  GlobeIcon,
  LaptopIcon,
  MailIcon,
  MapPinIcon,
  PhoneIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  SmartphoneIcon,
  UploadIcon,
  XCircleIcon,
} from "lucide-react"

import { btn, Card, CardHeader, Chip, Field, PageHeader, Tabs, Toggle } from "@/components/shared"
import { toast } from "@/components/ui/toast"
import { CATEGORY_LABELS, CITIES, formatDate, initials, maskPhone, SELLER_TYPE_LABELS } from "@/lib/format"
import { seller, useSeller } from "@/lib/store"
import type { Category, KycDocument, SellerProfile, VerificationStatus } from "@/lib/types"
import { cn } from "@/lib/utils"

type Tab = "profile" | "company" | "verification" | "settings"

const DOCS: { kind: KycDocument["kind"]; label: string; hint: string; for: SellerProfile["sellerType"][] }[] = [
  { kind: "pan", label: "PAN card", hint: "Company PAN, or personal PAN for owners", for: ["owner", "broker", "developer"] },
  { kind: "id_proof", label: "Identity proof", hint: "Aadhaar, passport or driving licence", for: ["owner", "broker", "developer"] },
  { kind: "address_proof", label: "Address proof", hint: "Utility bill or bank statement under 3 months old", for: ["owner", "broker", "developer"] },
  { kind: "gst", label: "GST certificate", hint: "Needed for GST invoices on plans", for: ["broker", "developer"] },
  { kind: "rera", label: "RERA registration", hint: "Agent or project RERA certificate", for: ["broker", "developer"] },
  { kind: "company_reg", label: "Company registration", hint: "Certificate of incorporation or partnership deed", for: ["developer"] },
]

const DOC_STATUS: Record<VerificationStatus, { label: string; className: string; icon: typeof ClockIcon }> = {
  not_submitted: { label: "Not uploaded", className: "bg-muted text-muted-foreground", icon: UploadIcon },
  pending: { label: "Under review", className: "bg-warning-soft text-warning", icon: ClockIcon },
  verified: { label: "Verified", className: "bg-success-soft text-success", icon: CheckCircle2Icon },
  rejected: { label: "Rejected", className: "bg-destructive/10 text-destructive", icon: XCircleIcon },
}

export function ProfilePage() {
  const s = useSeller()
  const user = s.user!
  const [params, setParams] = useSearchParams()
  const tab = (params.get("tab") as Tab) || "profile"

  return (
    <>
      <PageHeader title="Profile & company" description="Buyers see these details on your listings and your public seller page." />

      <div className="grid gap-6 xl:grid-cols-[1fr_20rem]">
        <div className="min-w-0">
          <Tabs
            value={tab}
            onChange={(v) => setParams({ tab: v })}
            items={[
              { value: "profile", label: "Personal details" },
              { value: "company", label: user.sellerType === "owner" ? "About you" : "Company" },
              { value: "verification", label: "Verification" },
              { value: "settings", label: "Notifications & security" },
            ]}
            className="mb-6"
          />
          {tab === "profile" && <PersonalTab user={user} />}
          {tab === "company" && <CompanyTab user={user} />}
          {tab === "verification" && <VerificationTab user={user} />}
          {tab === "settings" && <SettingsTab user={user} />}
        </div>

        <aside className="xl:sticky xl:top-24 xl:self-start">
          <p className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Public profile preview</p>
          <Card className="overflow-hidden">
            <div className="h-16 bg-gradient-to-r from-primary to-navy" />
            <div className="-mt-8 px-5 pb-5">
              <span className="flex size-16 items-center justify-center rounded-2xl border-4 border-card bg-brand text-xl font-bold text-white">
                {initials(user.company || user.name)}
              </span>
              <p className="mt-3 flex items-center gap-1.5 font-heading text-lg font-bold">
                {user.company || user.name}
                {user.verification === "verified" && <BadgeCheckIcon className="size-5 text-info" aria-label="Verified seller" />}
              </p>
              <p className="text-sm text-muted-foreground">
                {SELLER_TYPE_LABELS[user.sellerType]} · {user.city}
              </p>
              {user.about && <p className="mt-3 line-clamp-4 text-sm">{user.about}</p>}
              <dl className="mt-4 grid grid-cols-3 gap-2 border-t pt-4 text-center">
                <div>
                  <dd className="font-heading font-bold">{s.listings.filter((l) => l.status === "published").length}</dd>
                  <dt className="text-[0.7rem] text-muted-foreground">Live listings</dt>
                </div>
                <div>
                  <dd className="font-heading font-bold">{s.projects.length}</dd>
                  <dt className="text-[0.7rem] text-muted-foreground">Projects</dt>
                </div>
                <div>
                  <dd className="font-heading font-bold">{user.yearsInBusiness ?? "—"}</dd>
                  <dt className="text-[0.7rem] text-muted-foreground">Years</dt>
                </div>
              </dl>
              {user.reraId && <p className="mt-4 rounded-lg bg-muted px-3 py-2 text-xs">RERA · {user.reraId}</p>}
              <p className="mt-3 text-xs text-muted-foreground">Member since {formatDate(user.memberSince, { month: "long", year: "numeric" })}</p>
            </div>
          </Card>
        </aside>
      </div>
    </>
  )
}

function SaveBar({ dirty, onReset }: { dirty: boolean; onReset: () => void }) {
  return (
    <div className="flex justify-end gap-2 border-t bg-muted/30 px-5 py-4">
      <button type="button" className={btn.ghost} onClick={onReset} disabled={!dirty}>
        Discard
      </button>
      <button type="submit" className={btn.primary} disabled={!dirty}>
        Save changes
      </button>
    </div>
  )
}

function PersonalTab({ user }: { user: SellerProfile }) {
  const init = { name: user.name, email: user.email, designation: user.designation ?? "", city: user.city }
  const [f, setF] = useState(init)
  const [err, setErr] = useState<Record<string, string>>({})
  const dirty = JSON.stringify(f) !== JSON.stringify(init)

  function submit(e: FormEvent) {
    e.preventDefault()
    const er: Record<string, string> = {}
    if (f.name.trim().length < 2) er.name = "Enter your full name."
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) er.email = "Enter a valid email."
    setErr(er)
    if (Object.keys(er).length) return
    seller.updateProfile({ ...f, designation: f.designation || undefined })
    toast.add({ title: "Profile updated", type: "success" })
  }

  return (
    <Card>
      <form onSubmit={submit} noValidate>
        <CardHeader title="Personal details" description="The contact person for your listings" />
        <div className="grid gap-5 p-5 sm:grid-cols-2">
          <Field label="Full name" htmlFor="pname" required error={err.name}>
            <input id="pname" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className="field" aria-invalid={!!err.name} />
          </Field>
          <Field label="Designation" htmlFor="pdes">
            <input id="pdes" value={f.designation} onChange={(e) => setF({ ...f, designation: e.target.value })} className="field" placeholder="e.g. Director, Sales" />
          </Field>
          <Field label="Mobile number" htmlFor="pphone" hint="Verified with OTP. Contact support to change it.">
            <div className="relative">
              <input id="pphone" value={maskPhone(user.phone)} disabled className="field pr-24" />
              <span className="absolute top-1/2 right-3 flex -translate-y-1/2 items-center gap-1 text-xs font-semibold text-success">
                <CheckCircle2Icon className="size-3.5" /> Verified
              </span>
            </div>
          </Field>
          <Field label="Email" htmlFor="pemail" required error={err.email}>
            <input id="pemail" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} className="field" aria-invalid={!!err.email} />
          </Field>
          <Field label="City" htmlFor="pcity">
            <select id="pcity" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} className="field">
              {CITIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field label="Account type" htmlFor="ptype" hint="Change requires re-verification">
            <input id="ptype" value={SELLER_TYPE_LABELS[user.sellerType]} disabled className="field" />
          </Field>
        </div>
        <SaveBar dirty={dirty} onReset={() => setF(init)} />
      </form>
    </Card>
  )
}

function CompanyTab({ user }: { user: SellerProfile }) {
  const init = {
    company: user.company ?? "",
    website: user.website ?? "",
    about: user.about ?? "",
    address: user.address ?? "",
    gstin: user.gstin ?? "",
    pan: user.pan ?? "",
    reraId: user.reraId ?? "",
    yearsInBusiness: user.yearsInBusiness ? String(user.yearsInBusiness) : "",
    operatingCities: user.operatingCities,
    specialisations: user.specialisations,
  }
  const [f, setF] = useState(init)
  const [err, setErr] = useState<Record<string, string>>({})
  const dirty = JSON.stringify(f) !== JSON.stringify(init)
  const business = user.sellerType !== "owner"

  function submit(e: FormEvent) {
    e.preventDefault()
    const er: Record<string, string> = {}
    if (f.gstin && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(f.gstin)) er.gstin = "GSTIN should be 15 characters, e.g. 36AAKCM4821R1Z5."
    if (f.pan && !/^[A-Z]{5}\d{4}[A-Z]$/.test(f.pan)) er.pan = "PAN should look like AAKCM4821R."
    if (f.website && !/^https?:\/\/.+\..+/.test(f.website)) er.website = "Start with https://"
    if (business && !f.company.trim()) er.company = "Enter your company name."
    setErr(er)
    if (Object.keys(er).length) return
    seller.updateProfile({
      ...f,
      company: f.company || undefined,
      website: f.website || undefined,
      gstin: f.gstin || undefined,
      pan: f.pan || undefined,
      reraId: f.reraId || undefined,
      yearsInBusiness: Number(f.yearsInBusiness) || undefined,
    })
    toast.add({ title: "Company details saved", type: "success" })
  }

  const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v])

  return (
    <Card>
      <form onSubmit={submit} noValidate>
        <CardHeader title={business ? "Company details" : "About you"} description="Shown on your public seller page" />
        <div className="grid gap-5 p-5 sm:grid-cols-2">
          {business && (
            <>
              <Field label="Company / firm name" htmlFor="cname" required error={err.company}>
                <input id="cname" value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} className="field" aria-invalid={!!err.company} />
              </Field>
              <Field label="Website" htmlFor="cweb" error={err.website}>
                <div className="relative">
                  <GlobeIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <input id="cweb" value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} className="field pl-9" placeholder="https://" />
                </div>
              </Field>
            </>
          )}
          <Field label="About" htmlFor="cabout" className="sm:col-span-2" hint={`${f.about.length}/600`}>
            <textarea id="cabout" rows={4} maxLength={600} value={f.about} onChange={(e) => setF({ ...f, about: e.target.value })} className="field h-auto py-2" placeholder="Your experience, notable projects and the kind of properties you specialise in." />
          </Field>
          <Field label="Office address" htmlFor="caddr" className="sm:col-span-2">
            <div className="relative">
              <MapPinIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <input id="caddr" value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} className="field pl-9" />
            </div>
          </Field>
          {business && (
            <Field label="GSTIN" htmlFor="cgst" error={err.gstin}>
              <input id="cgst" value={f.gstin} maxLength={15} onChange={(e) => setF({ ...f, gstin: e.target.value.toUpperCase() })} className="field font-mono" aria-invalid={!!err.gstin} />
            </Field>
          )}
          <Field label="PAN" htmlFor="cpan" error={err.pan}>
            <input id="cpan" value={f.pan} maxLength={10} onChange={(e) => setF({ ...f, pan: e.target.value.toUpperCase() })} className="field font-mono" aria-invalid={!!err.pan} />
          </Field>
          {business && (
            <>
              <Field label="RERA registration" htmlFor="crera">
                <input id="crera" value={f.reraId} onChange={(e) => setF({ ...f, reraId: e.target.value.toUpperCase() })} className="field font-mono" />
              </Field>
              <Field label="Years in business" htmlFor="cyears">
                <input id="cyears" inputMode="numeric" value={f.yearsInBusiness} onChange={(e) => setF({ ...f, yearsInBusiness: e.target.value.replace(/\D/g, "") })} className="field" />
              </Field>
            </>
          )}
          <div className="sm:col-span-2">
            <p className="text-sm font-medium">Cities you operate in</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {CITIES.map((c) => (
                <Chip key={c} selected={f.operatingCities.includes(c)} onClick={() => setF({ ...f, operatingCities: toggle(f.operatingCities, c) })}>
                  {c}
                </Chip>
              ))}
            </div>
          </div>
          <div className="sm:col-span-2">
            <p className="text-sm font-medium">Property types you deal in</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {(Object.keys(CATEGORY_LABELS) as Category[]).map((c) => (
                <Chip key={c} selected={f.specialisations.includes(c)} onClick={() => setF({ ...f, specialisations: toggle(f.specialisations, c) })}>
                  {CATEGORY_LABELS[c]}
                </Chip>
              ))}
            </div>
          </div>
        </div>
        <SaveBar dirty={dirty} onReset={() => setF(init)} />
      </form>
    </Card>
  )
}

function VerificationTab({ user }: { user: SellerProfile }) {
  const input = useRef<HTMLInputElement>(null)
  const [target, setTarget] = useState<KycDocument["kind"] | null>(null)
  const docs = DOCS.filter((d) => d.for.includes(user.sellerType))
  const done = docs.filter((d) => user.documents.find((x) => x.kind === d.kind && x.status === "verified")).length

  const banner = {
    verified: { icon: ShieldCheckIcon, title: "You're a Verified Seller", body: "The blue badge appears on all your listings and your seller page.", className: "border-success/30 bg-success-soft text-success" },
    pending: { icon: ClockIcon, title: "Verification in progress", body: "Our team reviews documents within 1 working day.", className: "border-warning/30 bg-warning-soft text-warning" },
    not_submitted: { icon: ShieldAlertIcon, title: "Not verified yet", body: "Upload the documents below to get the Verified Seller badge and up to 2× more enquiries.", className: "border-brand/30 bg-brand-soft text-brand" },
    rejected: { icon: XCircleIcon, title: "Verification needs attention", body: "One or more documents were rejected. Re-upload them below.", className: "border-destructive/30 bg-destructive/5 text-destructive" },
  }[user.verification]

  return (
    <div className="space-y-6">
      <div className={cn("flex items-start gap-4 rounded-xl border p-5", banner.className)}>
        <banner.icon className="size-6 shrink-0" />
        <div className="flex-1">
          <p className="font-semibold">{banner.title}</p>
          <p className="text-sm text-foreground/75">{banner.body}</p>
        </div>
        <span className="font-heading text-lg font-bold">
          {done}/{docs.length}
        </span>
      </div>

      <Card>
        <CardHeader title="KYC documents" description="PDF or image, up to 10 MB. Only our verification team can see these." />
        <ul className="divide-y">
          {docs.map((d) => {
            const doc = user.documents.find((x) => x.kind === d.kind)
            const st = DOC_STATUS[doc?.status ?? "not_submitted"]
            return (
              <li key={d.kind} className="flex flex-wrap items-center gap-4 px-5 py-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                  <FileTextIcon className="size-5 text-muted-foreground" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{d.label}</p>
                  <p className="truncate text-xs text-muted-foreground">{doc?.fileName ?? d.hint}</p>
                  {doc?.note && <p className="text-xs text-destructive">{doc.note}</p>}
                </div>
                <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold", st.className)}>
                  <st.icon className="size-3.5" /> {st.label}
                </span>
                {doc?.status !== "verified" && (
                  <button
                    type="button"
                    onClick={() => {
                      setTarget(d.kind)
                      input.current?.click()
                    }}
                    className={cn(btn.outline, btn.sm)}
                  >
                    <UploadIcon /> {doc?.fileName ? "Replace" : "Upload"}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
        <input
          ref={input}
          type="file"
          accept=".pdf,image/*"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file && target) {
              if (file.size > 10 * 1024 * 1024) {
                toast.add({ title: "File is over 10 MB", type: "error" })
              } else {
                seller.uploadDocument(target, file.name)
                toast.add({ title: "Document uploaded", description: "We'll review it within 1 working day.", type: "success" })
              }
            }
            e.target.value = ""
          }}
        />
      </Card>
    </div>
  )
}

function SettingsTab({ user }: { user: SellerProfile }) {
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" })
  const [pwErr, setPwErr] = useState("")

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Lead alerts" description="How we tell you about new enquiries and site visit requests" />
        <div className="space-y-5 p-5">
          <Toggle checked={user.notifySms} onChange={(v) => seller.updateProfile({ notifySms: v })} label={<span className="flex items-center gap-2"><SmartphoneIcon className="size-4 text-muted-foreground" /> SMS</span>} description={`To ${maskPhone(user.phone)}`} />
          <Toggle checked={user.notifyWhatsapp} onChange={(v) => seller.updateProfile({ notifyWhatsapp: v })} label={<span className="flex items-center gap-2"><PhoneIcon className="size-4 text-muted-foreground" /> WhatsApp</span>} description="Buyer details and a one-tap reply link" />
          <Toggle checked={user.notifyEmail} onChange={(v) => seller.updateProfile({ notifyEmail: v })} label={<span className="flex items-center gap-2"><MailIcon className="size-4 text-muted-foreground" /> Email</span>} description={`To ${user.email}`} />
          <div className="border-t pt-5">
            <p className="text-sm font-medium">Email summary</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {(["instant", "daily", "off"] as const).map((d) => (
                <Chip key={d} selected={user.leadDigest === d} onClick={() => seller.updateProfile({ leadDigest: d })}>
                  {{ instant: "Every lead", daily: "Daily digest", off: "Off" }[d]}
                </Chip>
              ))}
            </div>
          </div>
        </div>
      </Card>

      <Card>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            if (!pw.current) return setPwErr("Enter your current password.")
            if (pw.next.length < 8 || !/\d/.test(pw.next) || !/[A-Za-z]/.test(pw.next)) return setPwErr("Use at least 8 characters with letters and numbers.")
            if (pw.next !== pw.confirm) return setPwErr("New passwords don't match.")
            setPw({ current: "", next: "", confirm: "" })
            setPwErr("")
            toast.add({ title: "Password changed", description: "Other devices have been signed out.", type: "success" })
          }}
        >
          <CardHeader title="Password" description="You can always log in with mobile OTP as well" />
          <div className="grid gap-4 p-5 sm:grid-cols-3">
            {([
              ["current", "Current password", "current-password"],
              ["next", "New password", "new-password"],
              ["confirm", "Confirm new password", "new-password"],
            ] as const).map(([k, label, ac]) => (
              <Field key={k} label={label} htmlFor={`pw-${k}`}>
                <input id={`pw-${k}`} type="password" autoComplete={ac} value={pw[k]} onChange={(e) => { setPw({ ...pw, [k]: e.target.value }); setPwErr("") }} className="field" />
              </Field>
            ))}
            {pwErr && <p className="text-sm font-medium text-destructive sm:col-span-3">{pwErr}</p>}
          </div>
          <div className="flex justify-end border-t bg-muted/30 px-5 py-4">
            <button type="submit" className={btn.primary}>
              Update password
            </button>
          </div>
        </form>
      </Card>

      <Card>
        <CardHeader title="Active sessions" />
        <ul className="divide-y">
          {[
            { icon: LaptopIcon, name: "Chrome on Windows", meta: "Hyderabad · this device", current: true },
            { icon: SmartphoneIcon, name: "NOETIQ app on Android", meta: "Hyderabad · 2 hours ago", current: false },
          ].map((d) => (
            <li key={d.name} className="flex items-center gap-3 px-5 py-3.5">
              <d.icon className="size-5 text-muted-foreground" />
              <span className="flex-1">
                <span className="block text-sm font-medium">{d.name}</span>
                <span className="text-xs text-muted-foreground">{d.meta}</span>
              </span>
              {d.current ? (
                <span className="text-xs font-semibold text-success">Active now</span>
              ) : (
                <button type="button" className={cn(btn.ghost, btn.sm)} onClick={() => toast.add({ title: "Device signed out", type: "info" })}>
                  Sign out
                </button>
              )}
            </li>
          ))}
        </ul>
      </Card>

      <Card className="border-destructive/30">
        <div className="flex flex-wrap items-center gap-4 p-5">
          <BuildingIcon className="size-5 text-destructive" />
          <div className="flex-1">
            <p className="font-semibold">Deactivate seller account</p>
            <p className="text-sm text-muted-foreground">Hides all listings and stops new leads. You can reactivate within 90 days.</p>
          </div>
          <button type="button" className={cn(btn.outline, "border-destructive/40 text-destructive hover:bg-destructive/8")} onClick={() => toast.add({ title: "Contact support to deactivate", description: "support@noetiq.exchange", type: "info" })}>
            Deactivate
          </button>
        </div>
      </Card>
    </div>
  )
}
