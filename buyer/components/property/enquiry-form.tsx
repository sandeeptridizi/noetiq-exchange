"use client"

import { useState } from "react"
import Link from "next/link"
import { TbCircleCheck, TbSend } from "react-icons/tb"

import { Medallion } from "@/components/site/gold"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { errorMessage } from "@/lib/http"
import { buyer, useBuyer } from "@/lib/store"
import type { Enquiry, Property } from "@/lib/types"
import { cn } from "@/lib/utils"

type Errors = Partial<Record<"name" | "phone" | "email" | "message", string>>

export function EnquiryForm({ property }: { property: Property }) {
  const { user } = useBuyer()
  const [sent, setSent] = useState<Enquiry | null>(null)
  const [purpose, setPurpose] = useState<Enquiry["purpose"]>(property.preLeased ? "Investment" : "Self use")
  const [errors, setErrors] = useState<Errors>({})
  const [sending, setSending] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [form, setForm] = useState<{ name: string | null; phone: string | null; email: string | null; message: string }>({
    name: null,
    phone: null,
    email: null,
    message: `Hi, I'm interested in "${property.title}" (${property.code}). Please share more details.`,
  })
  // Prefill from the profile without overwriting what the buyer typed.
  const values = {
    name: form.name ?? user?.name ?? "",
    phone: form.phone ?? user?.phone ?? "",
    email: form.email ?? user?.email ?? "",
    message: form.message,
  }

  function validate(): Errors {
    const e: Errors = {}
    if (values.name.trim().length < 2) e.name = "Enter your name"
    if (!/^[6-9]\d{9}$/.test(values.phone.replace(/\D/g, "").slice(-10))) e.phone = "Enter a valid 10-digit mobile number"
    if (!/^\S+@\S+\.\S+$/.test(values.email)) e.email = "Enter a valid email"
    if (values.message.trim().length < 10) e.message = "Tell the seller a little more (10+ characters)"
    return e
  }

  async function submit() {
    const errs = validate()
    setErrors(errs)
    if (Object.keys(errs).length || sending) return
    setSending(true)
    setFailure(null)
    try {
      setSent(
        await buyer.sendEnquiry({
          propertyId: property.id,
          name: values.name.trim(),
          phone: values.phone.replace(/\D/g, "").slice(-10),
          email: values.email.trim(),
          message: values.message.trim(),
          purpose,
        })
      )
    } catch (error) {
      setFailure(errorMessage(error))
    } finally {
      setSending(false)
    }
  }

  if (sent) {
    return (
      <div className="flex flex-col items-center py-4 text-center">
        <Medallion icon={TbCircleCheck} />
        <h3 className="mt-5 font-bold">Enquiry sent</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Reference <span className="font-mono font-semibold text-foreground">{sent.code}</span>.{" "}
          {property.poster.company ?? property.poster.name} usually responds within 24 hours.
        </p>
        {user ? (
          <Link href="/dashboard/enquiries" className="mt-4 text-sm font-semibold text-brand-ink hover:underline">
            Track in My enquiries →
          </Link>
        ) : (
          <Link href="/register" className="mt-4 text-sm font-semibold text-brand-ink hover:underline">
            Create an account to track replies →
          </Link>
        )}
      </div>
    )
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
      className="space-y-3"
    >
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
        {(["Self use", "Investment"] as const).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPurpose(p)}
            className={cn("rounded-lg py-1.5 text-sm font-medium transition", purpose === p ? "bg-onyx font-semibold text-gold shadow-sm" : "text-muted-foreground hover:text-foreground")}
          >
            {p}
          </button>
        ))}
      </div>
      <Field error={errors.name}>
        <Input placeholder="Full name" value={values.name} aria-invalid={!!errors.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-11" />
      </Field>
      <Field error={errors.phone}>
        <div className="flex gap-2">
          <span className="flex h-11 items-center rounded-3xl bg-input/50 px-3 text-sm text-muted-foreground">+91</span>
          <Input inputMode="numeric" maxLength={10} placeholder="Mobile number" value={values.phone} aria-invalid={!!errors.phone} onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, "") })} className="h-11" />
        </div>
      </Field>
      <Field error={errors.email}>
        <Input type="email" placeholder="Email" value={values.email} aria-invalid={!!errors.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="h-11" />
      </Field>
      <Field error={errors.message}>
        <Textarea rows={3} value={values.message} aria-invalid={!!errors.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
      </Field>
      {failure && (
        <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {failure}
        </p>
      )}
      <button type="submit" disabled={sending} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-brand gilt font-semibold shadow-md shadow-brand/20 hover:bg-brand/90 active:scale-[0.99] disabled:opacity-70">
        <TbSend className="size-4" /> {sending ? "Sending…" : "Send enquiry"}
      </button>
      <p className="text-center text-[0.7rem] text-muted-foreground">
        By sending, you agree to be contacted by the seller and NOETIQ Exchange about this property.
      </p>
    </form>
  )
}

function Field({ error, children }: { error?: string; children: React.ReactNode }) {
  return (
    <div>
      {children}
      {error && <p className="mt-1 pl-3 text-xs text-destructive">{error}</p>}
    </div>
  )
}
