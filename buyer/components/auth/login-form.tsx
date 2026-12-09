"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { EyeIcon, EyeOffIcon } from "lucide-react"

import { isValidPhone, OtpStep } from "@/components/auth/otp-step"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { toast } from "@/components/ui/toast"
import { buyer } from "@/lib/store"
import type { BuyerUser } from "@/lib/types"
import { cn } from "@/lib/utils"

export function demoUser(patch: Partial<BuyerUser> = {}): BuyerUser {
  return {
    id: "B-1024",
    name: "Aarav Mehta",
    email: "aarav.mehta@example.com",
    phone: "9876543210",
    city: "Hyderabad",
    buyerType: "Corporate",
    company: "Northwind Technologies",
    interests: ["office", "coworking"],
    budgetMin: 5_00_000,
    budgetMax: 15_00_000,
    notifyEmail: true,
    notifySms: true,
    notifyWhatsapp: false,
    joinedAt: new Date().toISOString(),
    ...patch,
  }
}

export function LoginForm({ next }: { next: string }) {
  const router = useRouter()
  const [method, setMethod] = useState<"otp" | "password">("otp")
  const [phone, setPhone] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPw, setShowPw] = useState(false)
  const [error, setError] = useState("")
  const [step, setStep] = useState<"form" | "otp">("form")

  function finish(patch: Partial<BuyerUser>) {
    buyer.login(demoUser(patch))
    toast.add({ title: "Welcome back!", type: "success", timeout: 2500 })
    router.push(next)
  }

  if (step === "otp") {
    return <OtpStep phone={phone} onBack={() => setStep("form")} onVerified={() => finish({ phone })} />
  }

  return (
    <div>
      <h1 className="text-3xl font-bold">Log in</h1>
      <p className="mt-1 text-muted-foreground">Access your shortlist, enquiries and site visits.</p>

      <div className="mt-8 grid grid-cols-2 gap-1 rounded-full bg-muted p-1">
        {(["otp", "password"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => {
              setMethod(m)
              setError("")
            }}
            className={cn("rounded-full py-2 text-sm font-semibold transition", method === m ? "bg-card shadow-sm" : "text-muted-foreground")}
          >
            {m === "otp" ? "Mobile OTP" : "Email & password"}
          </button>
        ))}
      </div>

      {method === "otp" ? (
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            if (!isValidPhone(phone)) return setError("Enter a valid 10-digit Indian mobile number")
            setStep("otp")
          }}
          className="mt-6 space-y-4"
        >
          <div>
            <label htmlFor="phone" className="mb-1.5 block text-sm font-medium">Mobile number</label>
            <div className="flex gap-2">
              <span className="flex h-11 items-center rounded-3xl bg-input/50 px-4 text-sm font-medium">+91</span>
              <Input
                id="phone"
                inputMode="numeric"
                autoComplete="tel-national"
                maxLength={10}
                placeholder="98765 43210"
                value={phone}
                aria-invalid={!!error}
                onChange={(e) => {
                  setPhone(e.target.value.replace(/\D/g, ""))
                  setError("")
                }}
                className="h-11"
              />
            </div>
            {error && <p className="mt-1.5 text-sm text-destructive">{error}</p>}
          </div>
          <Button type="submit" size="lg" className="h-11 w-full">Send OTP</Button>
        </form>
      ) : (
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Enter a valid email")
            if (password.length < 8) return setError("Password must be at least 8 characters")
            finish({ email })
          }}
          className="mt-6 space-y-4"
        >
          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm font-medium">Email</label>
            <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); setError("") }} className="h-11" />
          </div>
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="password" className="text-sm font-medium">Password</label>
              <button type="button" onClick={() => setMethod("otp")} className="text-xs font-medium text-primary hover:underline dark:text-foreground">
                Forgot password? Use OTP
              </button>
            </div>
            <div className="relative">
              <Input id="password" type={showPw ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => { setPassword(e.target.value); setError("") }} className="h-11 pr-11" />
              <button type="button" aria-label={showPw ? "Hide password" : "Show password"} onClick={() => setShowPw((s) => !s)} className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground">
                {showPw ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
              </button>
            </div>
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" size="lg" className="h-11 w-full">Log in</Button>
        </form>
      )}

      <p className="mt-8 text-center text-sm text-muted-foreground">
        New to NOETIQ Exchange?{" "}
        <Link href={`/register?next=${encodeURIComponent(next)}`} className="font-semibold text-primary hover:underline dark:text-foreground">
          Create a free account
        </Link>
      </p>
      <p className="mt-3 text-center text-xs text-muted-foreground">
        <Link href="/" className="hover:text-foreground">← Back to home</Link>
      </p>
    </div>
  )
}
