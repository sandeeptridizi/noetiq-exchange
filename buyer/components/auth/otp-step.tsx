"use client"

import { useEffect, useState } from "react"
import { ArrowLeftIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"

export const DEMO_OTP = "123456"

/** Second step of OTP auth: POST /auth/otp/verify in the real backend. */
export function OtpStep({
  phone,
  onBack,
  onVerified,
}: {
  phone: string
  onBack: () => void
  onVerified: () => void
}) {
  const [code, setCode] = useState("")
  const [error, setError] = useState("")
  const [seconds, setSeconds] = useState(30)

  useEffect(() => {
    if (seconds <= 0) return
    const t = setTimeout(() => setSeconds((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [seconds])

  function verify(value: string) {
    if (value === DEMO_OTP) {
      onVerified()
    } else {
      setError("That code doesn't match. Try again.")
    }
  }

  return (
    <div>
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeftIcon className="size-4" /> Change number
      </button>
      <h1 className="mt-4 text-2xl font-bold">Enter verification code</h1>
      <p className="mt-1 text-muted-foreground">
        Sent by SMS to <span className="font-semibold text-foreground">+91 {phone}</span>
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          verify(code)
        }}
        className="mt-8 space-y-5"
      >
        <InputOTP
          maxLength={6}
          value={code}
          autoFocus
          onChange={(v) => {
            setCode(v)
            setError("")
            if (v.length === 6) verify(v)
          }}
        >
          <InputOTPGroup className="w-full justify-between gap-2">
            {Array.from({ length: 6 }, (_, i) => (
              <InputOTPSlot key={i} index={i} aria-invalid={!!error} className="size-12 rounded-2xl border text-lg font-semibold first:rounded-2xl last:rounded-2xl" />
            ))}
          </InputOTPGroup>
        </InputOTP>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <p className="rounded-xl bg-warning-soft px-3 py-2 text-xs">
          Demo mode: use code <span className="font-mono font-bold">{DEMO_OTP}</span>
        </p>
        <Button type="submit" size="lg" className="h-11 w-full" disabled={code.length < 6}>
          Verify & continue
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          {seconds > 0 ? (
            <>Resend code in 0:{String(seconds).padStart(2, "0")}</>
          ) : (
            <button type="button" onClick={() => setSeconds(30)} className="font-semibold text-primary hover:underline dark:text-foreground">
              Resend code
            </button>
          )}
        </p>
      </form>
    </div>
  )
}

export function isValidPhone(v: string) {
  return /^[6-9]\d{9}$/.test(v)
}
