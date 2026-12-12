"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"

import { isValidPhone, OtpStep } from "@/components/auth/otp-step"
import { Chip } from "@/components/search/filter-panel"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { toast } from "@/components/ui/toast"
import { CATEGORY_LABELS } from "@/lib/format"
import { ApiError, errorMessage } from "@/lib/http"
import { useMeta } from "@/lib/meta"
import { buyer } from "@/lib/store"
import type { BuyerUser, Category } from "@/lib/types"
import { cn } from "@/lib/utils"

type Errors = Partial<Record<"name" | "email" | "phone" | "terms" | "form", string>>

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
    city: "Hyderabad",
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
        <div>
          <p className="mb-1.5 text-sm font-medium">I am a</p>
          <div className="grid grid-cols-3 gap-2">
            {(["End user", "Investor", "Corporate"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setForm({ ...form, buyerType: t })}
                className={cn(
                  "rounded-2xl border px-2 py-2.5 text-sm font-medium transition",
                  form.buyerType === t ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted"
                )}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        <FieldRow id="name" label="Full name" error={errors.name}>
          <Input id="name" autoComplete="name" value={form.name} aria-invalid={!!errors.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-11" />
        </FieldRow>
        <FieldRow id="email" label="Work email" error={errors.email}>
          <Input id="email" type="email" autoComplete="email" value={form.email} aria-invalid={!!errors.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="h-11" />
        </FieldRow>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_10rem]">
          <FieldRow id="phone" label="Mobile number" error={errors.phone}>
            <div className="flex gap-2">
              <span className="flex h-11 items-center rounded-3xl bg-input/50 px-3 text-sm">+91</span>
              <Input id="phone" inputMode="numeric" maxLength={10} value={form.phone} aria-invalid={!!errors.phone} onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, "") })} className="h-11" />
            </div>
          </FieldRow>
          <FieldRow id="city" label="City">
            <select id="city" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="h-11 w-full rounded-3xl bg-input/50 px-3 text-sm outline-none">
              {(cities.length ? cities : [{ name: form.city }]).map((c) => (
                <option key={c.name}>{c.name}</option>
              ))}
            </select>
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
            <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} className="mt-0.5 size-4 accent-[var(--primary)]" />
            I agree to the Terms of use and Privacy policy, and consent to be contacted about properties I enquire on.
          </label>
          {errors.terms && <p className="mt-1 text-sm text-destructive">{errors.terms}</p>}
        </div>
        {errors.form && <p role="alert" className="text-sm text-destructive">{errors.form}</p>}
        <Button type="submit" size="lg" className="h-11 w-full" disabled={busy}>{busy ? "Sending code…" : "Continue"}</Button>
      </form>

      <p className="mt-8 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-semibold text-primary hover:underline dark:text-foreground">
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
