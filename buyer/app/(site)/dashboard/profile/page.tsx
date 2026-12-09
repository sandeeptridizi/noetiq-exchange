"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { KeyRoundIcon, LogOutIcon, MonitorSmartphoneIcon } from "lucide-react"

import { PageTitle } from "@/components/dashboard/dashboard-shell"
import { Chip } from "@/components/search/filter-panel"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { toast } from "@/components/ui/toast"
import { CATEGORY_LABELS, formatDate, formatINR, initials } from "@/lib/format"
import { CITIES } from "@/lib/mock-data"
import { buyer, useBuyer } from "@/lib/store"
import type { BuyerUser, Category } from "@/lib/types"
import { cn } from "@/lib/utils"

const BUDGETS = [2_00_000, 5_00_000, 10_00_000, 25_00_000, 1_00_00_000, 5_00_00_000, 10_00_00_000, 25_00_00_000, 50_00_00_000]

export default function ProfilePage() {
  const { user } = useBuyer()
  // The dashboard shell only renders this page for a logged-in buyer.
  return <ProfileForm key={user!.id} user={user!} />
}

function ProfileForm({ user }: { user: BuyerUser }) {
  const router = useRouter()
  const [draft, setDraft] = useState<BuyerUser>(user)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" })
  const dirty = JSON.stringify(draft) !== JSON.stringify(user)
  const set = <K extends keyof BuyerUser>(k: K, v: BuyerUser[K]) => setDraft((d) => ({ ...d, [k]: v }))

  function save() {
    const e: Record<string, string> = {}
    if (draft.name.trim().length < 2) e.name = "Enter your full name"
    if (!/^\S+@\S+\.\S+$/.test(draft.email)) e.email = "Enter a valid email"
    if (!/^[6-9]\d{9}$/.test(draft.phone)) e.phone = "Enter a valid 10-digit mobile number"
    if (draft.budgetMin && draft.budgetMax && draft.budgetMin > draft.budgetMax) e.budget = "Minimum budget is above maximum"
    setErrors(e)
    if (Object.keys(e).length) return
    buyer.updateProfile({ ...draft, name: draft.name.trim() })
    toast.add({ title: "Profile updated", type: "success", timeout: 2500 })
  }

  return (
    <>
      <PageTitle title="Profile & settings" description={`Member since ${formatDate(user.joinedAt)}`} />

      <div className="space-y-6">
        <Section title="Personal details" description="Sellers see your name and contact details when you enquire.">
          <div className="mb-6 flex items-center gap-4">
            <span className="flex size-16 items-center justify-center rounded-full bg-brand text-xl font-bold text-white">{initials(draft.name || "?")}</span>
            <div>
              <p className="font-semibold">{draft.name || "Your name"}</p>
              <p className="text-sm text-muted-foreground">Buyer ID {user.id}</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" error={errors.name}>
              <Input value={draft.name} aria-invalid={!!errors.name} onChange={(e) => set("name", e.target.value)} className="h-11" />
            </Field>
            <Field label="Email" error={errors.email}>
              <Input type="email" value={draft.email} aria-invalid={!!errors.email} onChange={(e) => set("email", e.target.value)} className="h-11" />
            </Field>
            <Field label="Mobile number" error={errors.phone}>
              <div className="flex gap-2">
                <span className="flex h-11 items-center rounded-3xl bg-input/50 px-3 text-sm">+91</span>
                <Input inputMode="numeric" maxLength={10} value={draft.phone} aria-invalid={!!errors.phone} onChange={(e) => set("phone", e.target.value.replace(/\D/g, ""))} className="h-11" />
              </div>
            </Field>
            <Field label="City">
              <select value={draft.city} onChange={(e) => set("city", e.target.value)} className="h-11 w-full rounded-3xl bg-input/50 px-3 text-sm outline-none">
                {CITIES.map((c) => <option key={c.name}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="I am a">
              <div className="grid grid-cols-3 gap-1 rounded-3xl bg-input/50 p-1">
                {(["End user", "Investor", "Corporate"] as const).map((t) => (
                  <button key={t} type="button" onClick={() => set("buyerType", t)} className={cn("rounded-3xl py-2 text-xs font-semibold", draft.buyerType === t ? "bg-card shadow-sm" : "text-muted-foreground")}>
                    {t}
                  </button>
                ))}
              </div>
            </Field>
            <Field label="Company (optional)">
              <Input value={draft.company ?? ""} onChange={(e) => set("company", e.target.value || undefined)} className="h-11" />
            </Field>
          </div>
        </Section>

        <Section title="Property preferences" description="Used for recommendations and new-listing alerts.">
          <p className="mb-2 text-sm font-medium">Property types</p>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(CATEGORY_LABELS) as Category[]).map((c) => (
              <Chip
                key={c}
                active={draft.interests.includes(c)}
                onClick={() => set("interests", draft.interests.includes(c) ? draft.interests.filter((x) => x !== c) : [...draft.interests, c])}
              >
                {CATEGORY_LABELS[c]}
              </Chip>
            ))}
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label="Budget from" error={errors.budget}>
              <BudgetSelect value={draft.budgetMin} onChange={(v) => set("budgetMin", v)} />
            </Field>
            <Field label="Budget up to">
              <BudgetSelect value={draft.budgetMax} onChange={(v) => set("budgetMax", v)} />
            </Field>
          </div>
        </Section>

        <Section title="Notifications" description="Choose how we reach you about alerts, replies and visits.">
          <div className="divide-y">
            {([
              ["notifyEmail", "Email", "Alerts, enquiry replies and weekly digests"],
              ["notifySms", "SMS", "OTP, visit confirmations and urgent updates"],
              ["notifyWhatsapp", "WhatsApp", "Instant alerts for saved searches"],
            ] as const).map(([k, label, hint]) => (
              <div key={k} className="flex items-center justify-between gap-4 py-3">
                <div>
                  <p className="text-sm font-medium">{label}</p>
                  <p className="text-xs text-muted-foreground">{hint}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={draft[k]}
                  aria-label={label}
                  onClick={() => set(k, !draft[k])}
                  className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors", draft[k] ? "bg-primary" : "bg-input")}
                >
                  <span className={cn("absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform", draft[k] && "translate-x-5")} />
                </button>
              </div>
            ))}
          </div>
        </Section>

        <div className="sticky bottom-4 z-10 flex items-center justify-end gap-3 rounded-2xl border bg-card/95 p-3 shadow-lg backdrop-blur">
          <span className="mr-auto pl-2 text-sm text-muted-foreground">{dirty ? "You have unsaved changes" : "All changes saved"}</span>
          <Button variant="ghost" disabled={!dirty} onClick={() => { setDraft(user); setErrors({}) }}>Discard</Button>
          <Button disabled={!dirty} onClick={save}>Save changes</Button>
        </div>

        <Section title="Security" description="Manage your password and signed-in devices.">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (pw.next.length < 8) return toast.add({ title: "Password must be at least 8 characters", type: "error" })
              if (pw.next !== pw.confirm) return toast.add({ title: "Passwords don't match", type: "error" })
              setPw({ current: "", next: "", confirm: "" })
              toast.add({ title: "Password updated", type: "success" })
            }}
            className="grid gap-4 sm:grid-cols-3"
          >
            <Field label="Current password">
              <Input type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} className="h-11" />
            </Field>
            <Field label="New password">
              <Input type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} className="h-11" />
            </Field>
            <Field label="Confirm new password">
              <Input type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} className="h-11" />
            </Field>
            <div className="sm:col-span-3">
              <Button type="submit" variant="outline" disabled={!pw.next}>
                <KeyRoundIcon /> Update password
              </Button>
            </div>
          </form>
          <div className="mt-6 flex items-center gap-3 rounded-xl bg-muted/60 p-3">
            <MonitorSmartphoneIcon className="size-5 text-muted-foreground" />
            <div className="flex-1 text-sm">
              <p className="font-medium">This device</p>
              <p className="text-xs text-muted-foreground">Active now</p>
            </div>
            <Button
              variant="destructive"
              size="sm"
              onClick={() => {
                buyer.logout()
                router.push("/")
              }}
            >
              <LogOutIcon /> Log out
            </Button>
          </div>
        </Section>
      </div>
    </>
  )
}

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border bg-card p-5 sm:p-6">
      <h2 className="font-bold">{title}</h2>
      {description && <p className="mt-0.5 mb-5 text-sm text-muted-foreground">{description}</p>}
      {children}
    </section>
  )
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {children}
      {error && <span className="mt-1 block text-xs text-destructive">{error}</span>}
    </div>
  )
}

function BudgetSelect({ value, onChange }: { value?: number; onChange: (v: number | undefined) => void }) {
  return (
    <select
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value ? Number(e.target.value) : undefined)}
      className="h-11 w-full rounded-3xl bg-input/50 px-3 text-sm outline-none"
    >
      <option value="">No preference</option>
      {BUDGETS.map((b) => (
        <option key={b} value={b}>{formatINR(b)}</option>
      ))}
    </select>
  )
}
