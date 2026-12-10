import { useEffect, useRef, useState, type FormEvent } from "react"
import { Navigate, useNavigate, useSearchParams } from "react-router"
import { ArrowLeftIcon, EyeIcon, EyeOffIcon, KeyRoundIcon, LockIcon, ShieldCheckIcon } from "lucide-react"

import { Logo } from "@/components/brand/logo"
import { btn, Field } from "@/components/shared"
import { toast } from "@/components/ui/toast"
import { AUTH_IMAGE } from "@/lib/mock-data"
import { admin, currentAdmin, useAdmin } from "@/lib/store"
import { cn } from "@/lib/utils"

const DEMO_PASSWORD = "Admin@123"
const DEMO_OTP = "123456"

export function LoginPage() {
  const s = useAdmin()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [step, setStep] = useState<"credentials" | "otp">("credentials")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [show, setShow] = useState(false)
  const [error, setError] = useState("")
  const [otp, setOtp] = useState(["", "", "", "", "", ""])
  const [resendIn, setResendIn] = useState(0)
  const otpRefs = useRef<(HTMLInputElement | null)[]>([])

  useEffect(() => {
    if (resendIn <= 0) return
    const t = setTimeout(() => setResendIn((n) => n - 1), 1000)
    return () => clearTimeout(t)
  }, [resendIn])

  if (currentAdmin(s)) return <Navigate to={params.get("next") || "/"} replace />

  const account = admin.findByEmail(email)

  function submitCredentials(e: FormEvent) {
    e.preventDefault()
    if (!account || password !== DEMO_PASSWORD) return setError("Email or password is incorrect.")
    if (account.status !== "active") return setError("This staff account is suspended. Contact a Super Admin.")
    setError("")
    setStep("otp")
    setResendIn(30)
    toast.add({ title: "Verification code sent", description: `OTP sent to +91 ••••• ${account.phone.slice(-5)}`, type: "info", timeout: 2500 })
    setTimeout(() => otpRefs.current[0]?.focus(), 50)
  }

  function verify(code: string) {
    if (code !== DEMO_OTP) {
      setError("That code is incorrect. Try again.")
      setOtp(["", "", "", "", "", ""])
      otpRefs.current[0]?.focus()
      return
    }
    admin.login(account!.id)
    toast.add({ title: `Welcome back, ${account!.name.split(" ")[0]}`, type: "success", timeout: 2500 })
    navigate(params.get("next") || "/", { replace: true })
  }

  function setDigit(i: number, v: string) {
    const digits = v.replace(/\D/g, "")
    if (digits.length > 1) {
      const next = digits.slice(0, 6).split("")
      const filled = [...next, ...Array(6 - next.length).fill("")]
      setOtp(filled)
      if (next.length === 6) verify(next.join(""))
      else otpRefs.current[next.length]?.focus()
      return
    }
    const next = [...otp]
    next[i] = digits
    setOtp(next)
    setError("")
    if (digits && i < 5) otpRefs.current[i + 1]?.focus()
    if (next.every(Boolean)) verify(next.join(""))
  }

  const demoAccounts = s.admins.filter((a) => a.status === "active").slice(0, 7)

  return (
    <div className="grid min-h-svh lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden bg-navy text-white lg:block">
        <img src={AUTH_IMAGE} alt="" className="absolute inset-0 size-full object-cover opacity-25" />
        <div className="absolute inset-0 bg-gradient-to-br from-navy via-navy/90 to-primary/70" />
        <div className="absolute -right-32 -bottom-32 size-[28rem] rounded-full bg-brand/25 blur-3xl" />
        <div className="relative flex h-full flex-col justify-between p-12 xl:p-16">
          <Logo inverted tag="Admin" />
          <div className="max-w-lg">
            <p className="text-sm font-semibold tracking-wider text-brand uppercase">Super Admin console</p>
            <h1 className="mt-3 text-4xl leading-tight font-extrabold xl:text-5xl">
              Run the whole marketplace <span className="text-brand">from one place.</span>
            </h1>
            <p className="mt-4 text-lg text-white/75">
              Approve listings, verify developers and brokers, route leads, manage plans, payments, ads and website content.
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-white/15 bg-white/5 p-4 text-sm text-white/75">
            <ShieldCheckIcon className="size-5 shrink-0 text-brand" />
            Restricted area. Every action is recorded in the audit log with your staff ID.
          </div>
        </div>
      </div>

      <div className="flex flex-col justify-center px-6 py-10 sm:px-12">
        <div className="mx-auto w-full max-w-md">
          <Logo className="mb-10 lg:hidden" tag="Admin" />
          {step === "credentials" ? (
            <>
              <h2 className="text-2xl font-bold">Sign in to the admin panel</h2>
              <p className="mt-1 text-sm text-muted-foreground">Staff accounts only. You'll confirm with a one-time code.</p>
              <form onSubmit={submitCredentials} className="mt-8 space-y-4" noValidate>
                <Field label="Work email" htmlFor="email">
                  <input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className="field" placeholder="you@noetiq.exchange" />
                </Field>
                <Field label="Password" htmlFor="password">
                  <div className="relative">
                    <input
                      id="password"
                      type={show ? "text" : "password"}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="field pr-10"
                    />
                    <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"} className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                      {show ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
                    </button>
                  </div>
                </Field>
                {error && <p className="rounded-lg bg-destructive/8 px-3 py-2 text-sm font-medium text-destructive">{error}</p>}
                <button type="submit" className={cn(btn.primary, "w-full")}>
                  <LockIcon />
                  Continue
                </button>
              </form>

              <div className="mt-8 rounded-xl border border-dashed p-4">
                <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Demo accounts · password {DEMO_PASSWORD}</p>
                <p className="mt-1 text-xs text-muted-foreground">Each role sees only the modules it is allowed to manage.</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {demoAccounts.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => {
                        setEmail(a.email)
                        setPassword(DEMO_PASSWORD)
                        setError("")
                      }}
                      className={cn("rounded-full border px-2.5 py-1 text-xs font-medium hover:bg-muted", email === a.email && "border-primary bg-primary/8")}
                    >
                      {s.roles.find((r) => r.id === a.roleId)?.name} · {a.name.split(" ")[0]}
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              <button type="button" onClick={() => setStep("credentials")} className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
                <ArrowLeftIcon className="size-4" />
                Back
              </button>
              <span className="flex size-12 items-center justify-center rounded-xl bg-primary/8 text-primary dark:text-foreground">
                <KeyRoundIcon className="size-6" />
              </span>
              <h2 className="mt-4 text-2xl font-bold">Enter verification code</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                We sent a 6-digit code to the phone ending {account?.phone.slice(-5)}. <span className="font-medium text-foreground">Demo code: {DEMO_OTP}</span>
              </p>
              <div className="mt-8 flex gap-2 sm:gap-3">
                {otp.map((d, i) => (
                  <input
                    key={i}
                    ref={(el) => {
                      otpRefs.current[i] = el
                    }}
                    value={d}
                    inputMode="numeric"
                    autoComplete={i === 0 ? "one-time-code" : "off"}
                    aria-label={`Digit ${i + 1}`}
                    onChange={(e) => setDigit(i, e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Backspace" && !otp[i] && i > 0) otpRefs.current[i - 1]?.focus()
                    }}
                    className={cn("field h-14 w-full text-center font-heading text-xl font-bold", error && "border-destructive")}
                  />
                ))}
              </div>
              {error && <p className="mt-3 text-sm font-medium text-destructive">{error}</p>}
              <button type="button" className={cn(btn.primary, "mt-6 w-full")} disabled={otp.some((d) => !d)} onClick={() => verify(otp.join(""))}>
                Verify & sign in
              </button>
              <p className="mt-4 text-center text-sm text-muted-foreground">
                {resendIn > 0 ? (
                  `Resend code in ${resendIn}s`
                ) : (
                  <button
                    type="button"
                    className="font-semibold text-primary hover:underline dark:text-foreground"
                    onClick={() => {
                      setResendIn(30)
                      toast.add({ title: "New code sent", type: "info", timeout: 2000 })
                    }}
                  >
                    Resend code
                  </button>
                )}
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
