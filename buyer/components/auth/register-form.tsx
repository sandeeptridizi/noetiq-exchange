"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Building2Icon, CheckIcon, MapPinIcon, StoreIcon, TrendingUpIcon } from "lucide-react"

import { isValidPhone, OtpStep } from "@/components/auth/otp-step"
import { Chip } from "@/components/search/filter-panel"
import { GoldTick } from "@/components/site/gold"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { toast } from "@/components/ui/toast"
import { CATEGORY_LABELS } from "@/lib/format"
import { ApiError, errorMessage } from "@/lib/http"
import { useMeta } from "@/lib/meta"
import { buyer } from "@/lib/store"
import type { BuyerUser, Category } from "@/lib/types"
import { cn } from "@/lib/utils"

// The stored value stays "End user" (the API maps it to "individual"); only the wording changes.
export const BUYER_TYPES = [
  { value: "End user", label: "Business owner", hint: "For my own use", Icon: StoreIcon },
  { value: "Investor", label: "Investor", hint: "For rental returns", Icon: TrendingUpIcon },
  { value: "Corporate", label: "Corporate", hint: "For my company", Icon: Building2Icon },
] as const satisfies readonly { value: BuyerUser["buyerType"]; label: string; hint: string; Icon: unknown }[]

type Errors =Partial<Record<"name" | "email" | "phone" | "terms" | "form", string>>

export function RegisterForm({ next, phone }: { next: string; phone?: string }) {
  const router = useRouter()
  const { cities } = useMeta()
  const [step, setStep] = useState<"form" | "otp">("form")
  const [errors, setErrors] = useState<Errors>({})
  const [terms, setTerms] = useState(false)
  const [busy, setBusy] = useState(false)
  const [devCode, setDevCode] = useState<string>()
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: phone ?? "",
    city: "Mumbai",
    buyerType: "End user" as BuyerUser["buyerType"],
    interests: [] as Category[],
  })

  async function sendCode() {
    setDevCode(await buyer.requestOtp(form.phone, "register"))
  }

  if (step === "otp") {
    return (
      <OtpStep
        phone={form.phone}
        devCode={devCode}
        onBack={() => setStep("form")}
        onResend={sendCode}
        onVerify={async (code) => {
          try {
            await buyer.register({ ...form, name: form.name.trim(), email: form.email.trim(), code })
          } catch (e) {
            // A taken number or email is fixed on the form, not by retyping the code.
            if (e instanceof ApiError && e.status === 409) {
              setErrors({ ...e.fields, form: e.message })
              return setStep("form")
            }
            throw e
          }
          toast.add({ title: "Account created", description: "Welcome to NOETIQ Exchange.", type: "success" })
          router.push(next)
        }}
      />
    )
  }

  return (
    <div>
      <p className="mb-2 flex items-center gap-2.5 text-xs font-bold tracking-[0.18em] text-brand-ink uppercase"><GoldTick /> Free forever</p>
      <h1 className="text-3xl font-bold">Create your buyer account</h1>
      <p className="mt-1 text-muted-foreground">Free forever. Takes under a minute.</p>

      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          const errs: Errors = {}
          if (form.name.trim().length < 2) errs.name = "Enter your full name"
          if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = "Enter a valid email"
          if (!isValidPhone(form.phone)) errs.phone = "Enter a valid 10-digit mobile number"
          if (!terms) errs.terms = "Please accept the terms to continue"
          setErrors(errs)
          if (Object.keys(errs).length) return
          setBusy(true)
          sendCode()
            .then(() => setStep("otp"))
            .catch((error) => setErrors({ form: errorMessage(error) }))
            .finally(() => setBusy(false))
        }}
        className="mt-8 space-y-4"
      >
        <div role="radiogroup" aria-label="I am a">
          <p className="mb-2 text-sm font-medium">I am a</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {BUYER_TYPES.map(({ value, label, hint, Icon }) => {
              const active = form.buyerType === value
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setForm({ ...form, buyerType: value })}
                  className={cn(
                    "group relative flex items-center gap-3 rounded-2xl border bg-card px-3 py-3 text-left transition-all outline-none focus-visible:ring-3 focus-visible:ring-ring/30 sm:flex-col sm:items-start sm:gap-2",
                    active
                      ? "border-brand bg-brand-soft shadow-sm ring-1 ring-brand"
                      : "border-border hover:border-brand/50 hover:bg-muted/50"
                  )}
                >
                  <span
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-xl transition-colors",
                      active ? "bg-brand gilt" : "bg-muted text-muted-foreground group-hover:text-foreground"
                    )}
                  >
                    <Icon className="size-4.5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold leading-tight">{label}</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">{hint}</span>
                  </span>
                  <span
                    className={cn(
                      "absolute top-2.5 right-2.5 flex size-4 items-center justify-center rounded-full border transition-all",
                      active ? "border-onyx bg-onyx text-gold" : "border-border bg-card"
                    )}
                  >
                    {active && <CheckIcon className="size-2.5" strokeWidth={3.5} />}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
        <FieldRow id="name" label="Full name" error={errors.name}>
          <Input id="name" autoComplete="name" value={form.name} aria-invalid={!!errors.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-11 px-4" />
        </FieldRow>
        <FieldRow id="email" label="Work email" error={errors.email}>
          <Input id="email" type="email" autoComplete="email" value={form.email} aria-invalid={!!errors.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="h-11 px-4" />
        </FieldRow>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_11rem]">
          <FieldRow id="phone" label="Mobile number" error={errors.phone}>
            <div className="flex gap-2">
              <span className="flex h-11 shrink-0 items-center rounded-3xl bg-input/50 px-3.5 text-sm font-medium text-muted-foreground">+91</span>
              <Input id="phone" inputMode="numeric" maxLength={10} value={form.phone} aria-invalid={!!errors.phone} onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, "") })} className="h-11 px-4" />
            </div>
          </FieldRow>
          <FieldRow id="city" label="City">
            <Select value={form.city} onValueChange={(v) => v && setForm({ ...form, city: v as string })}>
              <SelectTrigger id="city" className="h-11! w-full gap-2 pr-3.5 pl-3.5 data-popup-open:border-ring data-popup-open:ring-3 data-popup-open:ring-ring/30 [&>svg:last-child]:transition-transform data-popup-open:[&>svg:last-child]:rotate-180">
                <MapPinIcon className="size-4 text-muted-foreground" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false} sideOffset={6} className="max-h-64 p-1.5">
                {(cities.length ? cities : [{ name: form.city }]).map((c) => (
                  <SelectItem key={c.name} value={c.name} className="py-2.5 data-selected:font-semibold data-selected:text-brand-ink">
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FieldRow>
        </div>
        <div>
          <p className="mb-2 text-sm font-medium">
            Interested in <span className="font-normal text-muted-foreground">(optional)</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(CATEGORY_LABELS) as Category[]).map((c) => (
              <Chip
                key={c}
                active={form.interests.includes(c)}
                onClick={() =>
                  setForm({
                    ...form,
                    interests: form.interests.includes(c) ? form.interests.filter((x) => x !== c) : [...form.interests, c],
                  })
                }
              >
                {CATEGORY_LABELS[c]}
              </Chip>
            ))}
          </div>
        </div>
        <div>
          <label className="flex items-start gap-2.5 text-sm text-muted-foreground">
            <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[var(--brand-ink)]" />
            <span>
              I agree to the{" "}
              <a href="/terms" target="_blank" rel="noreferrer" className="font-semibold text-foreground hover:underline">
                Terms of use
              </a>{" "}
              and{" "}
              <a href="/privacy" target="_blank" rel="noreferrer" className="font-semibold text-foreground hover:underline">
                Privacy policy
              </a>
              , and consent to be contacted about properties I enquire on.
            </span>
          </label>
          {errors.terms && <p className="mt-1 text-sm text-destructive">{errors.terms}</p>}
        </div>
        {errors.form && <p role="alert" className="text-sm text-destructive">{errors.form}</p>}
        <Button type="submit" size="lg" variant="gold" className="h-11 w-full" disabled={busy}>{busy ? "Sending code…" : "Continue"}</Button>
      </form>

      <p className="mt-8 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-semibold text-brand-ink hover:underline">
          Log in
        </Link>
      </p>
    </div>
  )
}

function FieldRow({ id, label, error, children }: { id: string; label: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{label}</label>
      {children}
      {error && <p className="mt-1.5 text-sm text-destructive">{error}</p>}
    </div>
  )
}
