"use client"

import { useState } from "react"
import { TbCircleCheck, TbSend } from "react-icons/tb"

import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { sendContactMessage } from "@/lib/api"
import { ApiError, errorMessage } from "@/lib/http"
import { useBuyer } from "@/lib/store"
import type { ContactInput } from "@/lib/types"
import { cn } from "@/lib/utils"

const TYPES: { value: ContactInput["type"]; label: string }[] = [
  { value: "general", label: "General question" },
  { value: "advertise", label: "Advertise with us" },
  { value: "support", label: "Help with my account" },
  { value: "partnership", label: "Partnership" },
  { value: "feedback", label: "Feedback" },
]

type Errors = Partial<Record<keyof ContactInput, string>>

export function ContactForm({ initialType }: { initialType?: string }) {
  const { user } = useBuyer()
  const [form, setForm] = useState<{
    type: ContactInput["type"]
    name: string | null
    email: string | null
    phone: string | null
    subject: string
    message: string
    website: string
  }>({
    type: TYPES.find((t) => t.value === initialType)?.value ?? "general",
    name: null,
    email: null,
    phone: null,
    subject: "",
    message: "",
    website: "",
  })
  const [errors, setErrors] = useState<Errors>({})
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  // Prefill from the profile without overwriting what the visitor typed.
  const values: ContactInput = {
    ...form,
    name: form.name ?? user?.name ?? "",
    email: form.email ?? user?.email ?? "",
    phone: form.phone ?? user?.phone ?? "",
  }

  function validate(): Errors {
    const e: Errors = {}
    if (values.name.trim().length < 2) e.name = "Enter your name"
    if (!/^\S+@\S+\.\S+$/.test(values.email.trim())) e.email = "Enter a valid email"
    if (values.phone && !/^[6-9]\d{9}$/.test(values.phone)) e.phone = "Enter a 10-digit mobile number, or leave it empty"
    if (values.subject.trim().length < 3) e.subject = "Add a subject"
    if (values.message.trim().length < 10) e.message = "Tell us a little more (10+ characters)"
    return e
  }

  async function submit() {
    const errs = validate()
    setErrors(errs)
    if (Object.keys(errs).length || sending) return
    setSending(true)
    setFailure(null)
    try {
      await sendContactMessage({ ...values, email: values.email.trim() })
      setSent(true)
    } catch (error) {
      if (error instanceof ApiError && error.fields) setErrors(error.fields)
      setFailure(errorMessage(error))
    } finally {
      setSending(false)
    }
  }

  if (sent) {
    return (
      <div role="status" className="flex flex-col items-center py-6 text-center">
        <TbCircleCheck className="size-12 text-success" />
        <h2 className="mt-3 text-lg font-bold">Message sent</h2>
        <p className="mt-1 text-sm break-all text-muted-foreground">We&apos;ll reply to {values.email.trim()}.</p>
        <button
          type="button"
          onClick={() => {
            setForm({ ...form, subject: "", message: "" })
            setSent(false)
          }}
          className="mt-4 text-sm font-semibold text-primary hover:underline dark:text-foreground"
        >
          Send another message
        </button>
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
      className="grid gap-4 sm:grid-cols-2"
    >
      <Field id="contact-type" label="What is it about?" className="sm:col-span-2">
        <select
          id="contact-type"
          value={form.type}
          onChange={(e) => setForm({ ...form, type: e.target.value as ContactInput["type"] })}
          className="h-11 w-full rounded-3xl bg-input/50 px-3 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/30 md:text-sm"
        >
          {TYPES.map((t) => (
            <option key={t.value} value={t.value} className="bg-popover text-popover-foreground">
              {t.label}
            </option>
          ))}
        </select>
      </Field>
      <Field id="contact-name" label="Full name" error={errors.name} className="sm:col-span-2">
        <Input id="contact-name" autoComplete="name" maxLength={100} value={values.name} aria-invalid={!!errors.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-11" />
      </Field>
      <Field id="contact-email" label="Email" error={errors.email}>
        <Input id="contact-email" type="email" autoComplete="email" maxLength={254} value={values.email} aria-invalid={!!errors.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="h-11" />
      </Field>
      <Field id="contact-phone" label="Mobile number (optional)" error={errors.phone}>
        <Input id="contact-phone" inputMode="numeric" autoComplete="tel-national" maxLength={10} value={values.phone} aria-invalid={!!errors.phone} onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, "") })} className="h-11" />
      </Field>
      <Field id="contact-subject" label="Subject" error={errors.subject} className="sm:col-span-2">
        <Input id="contact-subject" maxLength={150} value={form.subject} aria-invalid={!!errors.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="h-11" />
      </Field>
      <Field id="contact-message" label="Message" error={errors.message} className="sm:col-span-2">
        <Textarea id="contact-message" rows={5} maxLength={4000} value={form.message} aria-invalid={!!errors.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
      </Field>
      {/* Hidden from people; bots fill it in and are ignored. */}
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden
        value={form.website}
        onChange={(e) => setForm({ ...form, website: e.target.value })}
        className="hidden"
      />
      {failure && (
        <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive sm:col-span-2">
          {failure}
        </p>
      )}
      <button type="submit" disabled={sending} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-brand font-semibold text-brand-foreground transition hover:bg-brand/90 disabled:opacity-70 sm:col-span-2">
        <TbSend className="size-4" /> {sending ? "Sending…" : "Send message"}
      </button>
    </form>
  )
}

function Field({ id, label, error, className, children }: { id: string; label: string; error?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      {children}
      {error && <p className="mt-1 pl-3 text-xs text-destructive">{error}</p>}
    </div>
  )
}
