"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { TbKey, TbLogout, TbDevices } from "react-icons/tb"

import { BUYER_TYPES } from "@/components/auth/register-form"
import { PageTitle } from "@/components/dashboard/dashboard-shell"
import { Chip } from "@/components/search/filter-panel"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { toast } from "@/components/ui/toast"
import { BUYER_TYPE_LABELS, CATEGORY_LABELS, formatDate, formatINR, initials } from "@/lib/format"
import { errorMessage } from "@/lib/http"
import { useMeta } from "@/lib/meta"
import { buyer, useBuyer } from "@/lib/store"
import type { BuyerUser, Category } from "@/lib/types"
import { cn } from "@/lib/utils"

/** What this page edits; the rest of the profile (phone, joined date…) is read-only. */
const EDITABLE = [
  "name",
  "email",
  "city",
  "buyerType",
  "company",
  "interests",
  "budgetMin",
  "budgetMax",
  "notifyEmail",
  "notifySms",
  "notifyWhatsapp",
] as const satisfies readonly (keyof BuyerUser)[]

const editable = (u: BuyerUser) => JSON.stringify(EDITABLE.map((k) => u[k] ?? null))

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
  const [saving, setSaving] = useState(false)
  const [changingPw, setChangingPw] = useState(false)
  const { cities } = useMeta()
  // The buyer's own city stays selectable even if it has no listings yet.
  const cityNames = [...new Set([...cities.map((c) => c.name), user.city].filter(Boolean))]
  const dirty = editable(draft) !== editable(user)
  const set = <K extends keyof BuyerUser>(k: K, v: BuyerUser[K]) => setDraft((d) => ({ ...d, [k]: v }))

  async function save() {
    const e: Record<string, string> = {}
    if (draft.name.trim().length < 2) e.name = "Enter your full name"
    if (!/^\S+@\S+\.\S+$/.test(draft.email)) e.email = "Enter a valid email"
    if (draft.budgetMin && draft.budgetMax && draft.budgetMin > draft.budgetMax) e.budget = "Minimum budget is above maximum"
    setErrors(e)
    if (Object.keys(e).length || saving) return
    setSaving(true)
    try {
      setDraft(await buyer.updateProfile({ ...draft, name: draft.name.trim(), email: draft.email.trim() }))
      toast.add({ title: "Profile updated", type: "success", timeout: 2500 })
    } catch (error) {
      toast.add({ title: "Couldn't save your profile", description: errorMessage(error), type: "error" })
    } finally {
      setSaving(false)
    }
  }

  async function changePassword() {
    if (pw.next.length < 8) return toast.add({ title: "Password must be at least 8 characters", type: "error" })
    if (pw.next !== pw.confirm) return toast.add({ title: "Passwords don't match", type: "error" })
    if (changingPw) return
    setChangingPw(true)
    try {
      await buyer.changePassword(user.hasPassword ? pw.current : undefined, pw.next)
      setPw({ current: "", next: "", confirm: "" })
      toast.add({
        title: user.hasPassword ? "Password updated" : "Password set",
        description: "Your other devices have been signed out.",
        type: "success",
      })
    } catch (error) {
      toast.add({ title: "Couldn't update your password", description: errorMessage(error), type: "error" })
    } finally {
      setChangingPw(false)
    }
  }

  return (
    <>
      <PageTitle title="Profile & settings" description={`Member since ${formatDate(user.joinedAt)}`} />

      <div className="space-y-6">
        <Section title="Personal details" description="Sellers see your name and contact details when you enquire.">
          <div className="mb-6 flex items-center gap-4">
            <span className="flex size-16 items-center justify-center rounded-full bg-brand text-xl font-bold text-brand-foreground">{initials(draft.name || "?")}</span>
            <div>
              <p className="font-semibold">{draft.name || "Your name"}</p>
              <p className="text-sm text-muted-foreground">{BUYER_TYPE_LABELS[user.buyerType]} · +91 {user.phone}</p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Full name" error={errors.name}>
              <Input value={draft.name} aria-invalid={!!errors.name} onChange={(e) => set("name", e.target.value)} className="h-11" />
            </Field>
            <Field label="Email" error={errors.email}>
              <Input type="email" value={draft.email} aria-invalid={!!errors.email} onChange={(e) => set("email", e.target.value)} className="h-11" />
            </Field>
            <Field label="Mobile number" hint="You log in with this number, so it can't be changed here.">
              <div className="flex gap-2">
                <span className="flex h-11 items-center rounded-3xl bg-input/50 px-3 text-sm">+91</span>
                <Input inputMode="numeric" value={user.phone} readOnly disabled className="h-11" />
              </div>
            </Field>
            <Field label="City">
              <select value={draft.city} onChange={(e) => set("city", e.target.value)} className="h-11 w-full rounded-3xl bg-input/50 px-3 text-sm outline-none">
                {cityNames.map((name) => <option key={name}>{name}</option>)}
              </select>
            </Field>
            <Field label="I am a">
              <div className="grid grid-cols-3 gap-1 rounded-3xl bg-input/50 p-1">
                {BUYER_TYPES.map(({ value, label }) => (
                  <button key={value} type="button" onClick={() => set("buyerType", value)} className={cn("rounded-3xl py-2 text-xs font-semibold", draft.buyerType === value ? "bg-card shadow-sm" : "text-muted-foreground")}>
                    {label}
                  </button>
                ))}
              </div>
            </Field>
            <Field label="Company (optional)">
              <Input value={draft.company ?? ""} onChange={(e) => set("company", e.target.value || undefined)} className="h-11" />
            </Field>
          </div>
        </Section>

        <Section title="Property preferences" description="Used for recommendations.">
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
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Budget from" error={errors.budget}>
              <BudgetSelect value={draft.budgetMin} onChange={(v) => set("budgetMin", v)} />
            </Field>
            <Field label="Budget up to">
              <BudgetSelect value={draft.budgetMax} onChange={(v) => set("budgetMax", v)} />
            </Field>
          </div>
        </Section>

        {/* Notification channels are hidden in the UI for now; the saved values are kept.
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
        */}

        {/* Pinned above the compare tray when that is showing. */}
        <div className="sticky bottom-[calc(1rem+var(--compare-tray,0px))] z-10 flex items-center justify-end gap-3 rounded-2xl border bg-card/95 p-3 shadow-lg backdrop-blur">
          <span className="mr-auto min-w-0 pl-2 text-xs leading-tight text-muted-foreground sm:text-sm">
            {/* The short form keeps the bar on one row on a phone. */}
            <span className="sm:hidden">{dirty ? "Unsaved changes" : "Saved"}</span>
            <span className="hidden sm:inline">{dirty ? "You have unsaved changes" : "All changes saved"}</span>
          </span>
          <Button variant="ghost" disabled={!dirty || saving} onClick={() => { setDraft(user); setErrors({}) }}>Discard</Button>
          <Button disabled={!dirty || saving} onClick={() => void save()}>{saving ? "Saving…" : "Save changes"}</Button>
        </div>

        <Section title="Security" description="Manage your password and signed-in devices.">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void changePassword()
            }}
            className="grid grid-cols-1 gap-4 sm:grid-cols-3"
          >
            {user.hasPassword && (
              <Field label="Current password">
                <Input type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} className="h-11" />
              </Field>
            )}
            <Field label="New password">
              <Input type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} className="h-11" />
            </Field>
            <Field label="Confirm new password">
              <Input type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} className="h-11" />
            </Field>
            <div className="sm:col-span-3">
              <Button type="submit" variant="outline" disabled={!pw.next || changingPw || (user.hasPassword && !pw.current)}>
                <TbKey /> {changingPw ? "Saving…" : user.hasPassword ? "Update password" : "Set a password"}
              </Button>
              {!user.hasPassword && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Optional: a password lets you log in with your email as well as OTP.
                </p>
              )}
            </div>
          </form>
          <div className="mt-6 flex items-center gap-3 rounded-xl bg-muted/60 p-3">
            <TbDevices className="size-5 text-muted-foreground" />
            <div className="flex-1 text-sm">
              <p className="font-medium">This device</p>
              <p className="text-xs text-muted-foreground">Active now</p>
            </div>
            <Button
              variant="destructive"
              size="sm"
              onClick={async () => {
                await buyer.logout()
                router.push("/")
              }}
            >
              <TbLogout /> Log out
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

function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {children}
      {error ? (
        <span className="mt-1 block text-xs text-destructive">{error}</span>
      ) : (
        hint && <span className="mt-1 block text-xs text-muted-foreground">{hint}</span>
      )}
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
