"use client"

import { useState } from "react"
import Link from "next/link"
import { CheckCircle2Icon, SendIcon } from "lucide-react"

import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { buyer, useBuyer } from "@/lib/store"
import type { Enquiry, Property } from "@/lib/types"
import { cn } from "@/lib/utils"

type Errors = Partial<Record<"name" | "phone" | "email" | "message", string>>

export function EnquiryForm({ property }: { property: Property }) {
  const { user } = useBuyer()
  const [sent, setSent] = useState<Enquiry | null>(null)
  const [purpose, setPurpose] = useState<Enquiry["purpose"]>(property.preLeased ? "Investment" : "Self use")
  const [errors, setErrors] = useState<Errors>({})
  const [form, setForm] = useState<{ name: string | null; phone: string | null; email: string | null; message: string }>({
    name: null,
    phone: null,
    email: null,
    message: `Hi, I'm interested in "${property.title}" (${property.id}). Please share more details.`,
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

  if (sent) {
    return (
      <div className="flex flex-col items-center py-4 text-center">
        <CheckCircle2Icon className="size-12 text-success" />
        <h3 className="mt-3 font-bold">Enquiry sent</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Reference <span className="font-mono font-semibold text-foreground">{sent.id}</span>.{" "}
          {property.poster.company ?? property.poster.name} usually responds within 24 hours.
        </p>
        {user ? (
          <Link href="/dashboard/enquiries" className="mt-4 text-sm font-semibold text-primary hover:underline dark:text-foreground">
            Track in My enquiries →
          </Link>
        ) : (
          <Link href="/register" className="mt-4 text-sm font-semibold text-primary hover:underline dark:text-foreground">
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
        const errs = validate()
        setErrors(errs)
        if (Object.keys(errs).length) return
        setSent(buyer.sendEnquiry({ propertyId: property.id, message: values.message.trim(), purpose }))
      }}
      className="space-y-3"
    >
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
        {(["Self use", "Investment"] as const).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPurpose(p)}
            className={cn("rounded-lg py-1.5 text-sm font-medium transition", purpose === p ? "bg-card shadow-sm" : "text-muted-foreground")}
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
      <button type="submit" className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-brand font-semibold text-brand-foreground shadow-md shadow-brand/20 transition hover:bg-brand/90 active:scale-[0.99]">
        <SendIcon className="size-4" /> Send enquiry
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
