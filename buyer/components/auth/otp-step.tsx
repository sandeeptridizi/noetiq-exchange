"use client"

import { useEffect, useState } from "react"
import { TbArrowLeft } from "react-icons/tb"

import { Button } from "@/components/ui/button"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import { errorMessage } from "@/lib/http"

/**
 * Second step of OTP auth. `onVerify` submits the code (it rejects with the
 * server's message when the code is wrong); `onResend` asks for a new one.
 */
export function OtpStep({
  phone,
  devCode,
  onBack,
  onVerify,
  onResend,
}: {
  phone: string
  /** Development only: the API returns the code because no SMS provider is connected. */
  devCode?: string
  onBack: () => void
  onVerify: (code: string) => Promise<void>
  onResend: () => Promise<void>
}) {
  const [code, setCode] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [seconds, setSeconds] = useState(30)

  useEffect(() => {
    if (seconds <= 0) return
    const t = setTimeout(() => setSeconds((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [seconds])

  async function verify(value: string) {
    if (busy) return
    setBusy(true)
    try {
      await onVerify(value)
    } catch (e) {
      setError(errorMessage(e))
      setCode("")
      setBusy(false)
    }
  }

  async function resend() {
    setError("")
    try {
      await onResend()
      setSeconds(30)
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  return (
    <div>
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <TbArrowLeft className="size-4" /> Change number
      </button>
      <h1 className="mt-4 text-2xl font-bold">Enter verification code</h1>
      <p className="mt-1 text-muted-foreground">
        Sent by SMS to <span className="font-semibold text-foreground">+91 {phone}</span>
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          void verify(code)
        }}
        className="mt-8 space-y-5"
      >
        <InputOTP
          maxLength={6}
          value={code}
          autoFocus
          disabled={busy}
          onChange={(v) => {
            setCode(v)
            setError("")
            if (v.length === 6) void verify(v)
          }}
        >
          <InputOTPGroup className="w-full justify-between gap-2">
            {Array.from({ length: 6 }, (_, i) => (
              <InputOTPSlot key={i} index={i} aria-invalid={!!error} className="size-12 rounded-2xl border text-lg font-semibold first:rounded-2xl last:rounded-2xl" />
            ))}
          </InputOTPGroup>
        </InputOTP>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {devCode && (
          <p className="rounded-xl bg-warning-soft px-3 py-2 text-xs">
            Development mode (no SMS is sent): your code is <span className="font-mono font-bold">{devCode}</span>
          </p>
        )}
        <Button type="submit" size="lg" className="h-11 w-full" disabled={code.length < 6 || busy}>
          {busy ? "Verifying…" : "Verify & continue"}
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          {seconds > 0 ? (
            <>Resend code in 0:{String(seconds).padStart(2, "0")}</>
          ) : (
            <button type="button" onClick={resend} className="font-semibold text-primary hover:underline dark:text-foreground">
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
