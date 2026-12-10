import { useEffect, useRef, useState, type FormEvent } from "react"
import { Link, Navigate, Outlet, useNavigate, useSearchParams } from "react-router"
import {
  ArrowLeftIcon,
  BadgeCheckIcon,
  BarChart3Icon,
  Building2Icon,
  BriefcaseIcon,
  EyeIcon,
  EyeOffIcon,
  HardHatIcon,
  KeyRoundIcon,
  ShieldCheckIcon,
  UserIcon,
  UsersIcon,
} from "lucide-react"

import { Logo } from "@/components/brand/logo"
import { btn, Field } from "@/components/shared"
import { toast } from "@/components/ui/toast"
import { CITIES } from "@/lib/format"
import { AUTH_IMAGE, demoProfile } from "@/lib/mock-data"
import { seller, useSeller } from "@/lib/store"
import type { SellerType } from "@/lib/types"
import { cn } from "@/lib/utils"

const DEMO_OTP = "123456"
const isPhone = (v: string) => /^[6-9]\d{9}$/.test(v)
const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)

export function AuthLayout() {
  const s = useSeller()
  const [params] = useSearchParams()
  if (s.user) return <Navigate to={params.get("next") || "/"} replace />

  return (
    <div className="grid min-h-svh lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden bg-navy text-white lg:block">
        <img src={AUTH_IMAGE} alt="" className="absolute inset-0 size-full object-cover opacity-30" />
        <div className="absolute inset-0 bg-gradient-to-br from-navy via-navy/85 to-primary/70" />
        <div className="absolute -right-32 -bottom-32 size-[28rem] rounded-full bg-brand/25 blur-3xl" />
        <div className="relative flex h-full flex-col justify-between p-12 xl:p-16">
          <Logo inverted tag="Seller" />
          <div className="max-w-lg">
            <p className="text-sm font-semibold tracking-wider text-brand uppercase">For owners, developers & brokers</p>
            <h1 className="mt-3 text-4xl leading-tight font-extrabold xl:text-5xl">
              Reach serious commercial buyers. <span className="text-brand">Close faster.</span>
            </h1>
            <p className="mt-4 text-lg text-white/75">
              List offices, retail, warehouses, land and pre-leased assets. Every enquiry lands in one lead
              inbox with follow-ups, site visits and performance stats.
            </p>
            <ul className="mt-8 grid gap-4 sm:grid-cols-2">
              {[
                { icon: UsersIcon, title: "Verified buyer leads", body: "OTP-verified phone on every enquiry" },
                { icon: BarChart3Icon, title: "Listing analytics", body: "Views, contacts and conversion per listing" },
                { icon: ShieldCheckIcon, title: "Verified seller badge", body: "RERA, GST and KYC checked by our team" },
                { icon: Building2Icon, title: "Projects & inventory", body: "Track every unit from available to sold" },
              ].map((f) => (
                <li key={f.title} className="flex gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/10">
                    <f.icon className="size-5 text-brand" />
                  </span>
                  <span>
                    <span className="block font-semibold">{f.title}</span>
                    <span className="block text-sm text-white/65">{f.body}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <dl className="grid grid-cols-3 gap-6 border-t border-white/15 pt-8">
            {[
              ["12,400+", "Commercial listings"],
              ["3.2L", "Monthly buyer visits"],
              ["48 hrs", "Avg. first enquiry"],
            ].map(([v, l]) => (
              <div key={l}>
                <dt className="sr-only">{l}</dt>
                <dd className="font-heading text-2xl font-bold">{v}</dd>
                <dd className="text-sm text-white/60">{l}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <div className="flex flex-col bg-card">
        <div className="flex items-center justify-between p-5 lg:hidden">
          <Logo tag="Seller" />
        </div>
        <div className="flex flex-1 items-center justify-center px-5 py-10 sm:px-10">
          <div className="w-full max-w-md">
            <Outlet />
          </div>
        </div>
        <p className="px-5 pb-6 text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} NOETIQ Exchange ·{" "}
          <a href="#" className="hover:underline">
            Terms
          </a>{" "}
          ·{" "}
          <a href="#" className="hover:underline">
            Privacy
          </a>
        </p>
      </div>
    </div>
  )
}

function SegmentedSwitch<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
      {options.map(([v, label]) => (
        <button
          key={v}
          type="button"
          onClick={() => onChange(v)}
          className={cn("rounded-md py-2 text-sm font-semibold transition", value === v ? "bg-card shadow-sm" : "text-muted-foreground hover:text-foreground")}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

function OtpStep({ phone, onBack, onVerified }: { phone: string; onBack: () => void; onVerified: () => void }) {
  const [digits, setDigits] = useState<string[]>(Array(6).fill(""))
  const [error, setError] = useState("")
  const [seconds, setSeconds] = useState(30)
  const refs = useRef<(HTMLInputElement | null)[]>([])

  useEffect(() => {
    refs.current[0]?.focus()
  }, [])

  useEffect(() => {
    if (seconds <= 0) return
    const t = setTimeout(() => setSeconds((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [seconds])

  function verify(code = digits.join("")) {
    if (code.length < 6) return setError("Enter the 6-digit code.")
    if (code !== DEMO_OTP) return setError("That code is incorrect. Try again.")
    onVerified()
  }

  function setAt(i: number, v: string) {
    const clean = v.replace(/\D/g, "")
    if (clean.length > 1) {
      const next = clean.slice(0, 6).split("")
      const filled = [...next, ...Array(6 - next.length).fill("")]
      setDigits(filled)
      refs.current[Math.min(next.length, 5)]?.focus()
      if (next.length === 6) verify(next.join(""))
      return
    }
    const next = [...digits]
    next[i] = clean
    setDigits(next)
    setError("")
    if (clean && i < 5) refs.current[i + 1]?.focus()
    if (next.every(Boolean)) verify(next.join(""))
  }

  return (
    <div>
      <button type="button" onClick={onBack} className="mb-6 inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeftIcon className="size-4" /> Change number
      </button>
      <h1 className="text-3xl font-bold">Verify your mobile</h1>
      <p className="mt-1 text-muted-foreground">
        Enter the 6-digit code sent to <span className="font-semibold text-foreground">+91 {phone}</span>
      </p>
      <form
        className="mt-8"
        onSubmit={(e) => {
          e.preventDefault()
          verify()
        }}
      >
        <div className="flex justify-between gap-2">
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => {
                refs.current[i] = el
              }}
              value={d}
              inputMode="numeric"
              autoComplete={i === 0 ? "one-time-code" : "off"}
              maxLength={6}
              aria-label={`Digit ${i + 1}`}
              aria-invalid={!!error}
              onChange={(e) => setAt(i, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Backspace" && !d && i > 0) refs.current[i - 1]?.focus()
              }}
              className="field h-14 w-full text-center text-xl font-bold"
            />
          ))}
        </div>
        {error && <p className="mt-2 text-sm font-medium text-destructive">{error}</p>}
        <p className="mt-3 rounded-lg bg-info-soft px-3 py-2 text-xs text-info">
          Demo mode: use code <span className="font-bold">{DEMO_OTP}</span>
        </p>
        <button type="submit" className={cn(btn.primary, "mt-6 h-11 w-full")}>
          Verify & continue
        </button>
        <p className="mt-4 text-center text-sm text-muted-foreground">
          {seconds > 0 ? (
            <>Resend code in 0:{String(seconds).padStart(2, "0")}</>
          ) : (
            <button
              type="button"
              className="font-semibold text-primary hover:underline dark:text-foreground"
              onClick={() => {
                setSeconds(30)
                toast.add({ title: "New code sent", type: "info", timeout: 2000 })
              }}
            >
              Resend OTP
            </button>
          )}
        </p>
      </form>
    </div>
  )
}

export function LoginPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = params.get("next") || "/"
  const [method, setMethod] = useState<"otp" | "password">("otp")
  const [phone, setPhone] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPw, setShowPw] = useState(false)
  const [error, setError] = useState("")
  const [step, setStep] = useState<"form" | "otp">("form")

  function finish(patch = {}) {
    seller.login(demoProfile(patch))
    toast.add({ title: "Welcome back, Karthik", type: "success", timeout: 2500 })
    navigate(next, { replace: true })
  }

  if (step === "otp") return <OtpStep phone={phone} onBack={() => setStep("form")} onVerified={() => finish({ phone })} />

  function submit(e: FormEvent) {
    e.preventDefault()
    if (method === "otp") {
      if (!isPhone(phone)) return setError("Enter a valid 10-digit Indian mobile number.")
      setStep("otp")
      toast.add({ title: "OTP sent", description: `Code sent to +91 ${phone}`, type: "info", timeout: 2500 })
    } else {
      if (!isEmail(email)) return setError("Enter a valid email address.")
      if (password.length < 8) return setError("Password must be at least 8 characters.")
      finish({ email })
    }
  }

  return (
    <div>
      <h1 className="text-3xl font-bold">Seller login</h1>
      <p className="mt-1 text-muted-foreground">Manage listings, leads and site visits.</p>

      <div className="mt-8">
        <SegmentedSwitch
          value={method}
          onChange={(m) => {
            setMethod(m)
            setError("")
          }}
          options={[
            ["otp", "Mobile OTP"],
            ["password", "Email & password"],
          ]}
        />
      </div>

      <form noValidate onSubmit={submit} className="mt-6 space-y-4">
        {method === "otp" ? (
          <Field label="Mobile number" htmlFor="phone" error={error}>
            <div className="flex">
              <span className="flex items-center rounded-l-lg border border-r-0 bg-muted px-3 text-sm font-medium text-muted-foreground">+91</span>
              <input
                id="phone"
                inputMode="numeric"
                autoComplete="tel-national"
                value={phone}
                aria-invalid={!!error}
                onChange={(e) => {
                  setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                  setError("")
                }}
                placeholder="98490 12345"
                className="field h-11 rounded-l-none"
              />
            </div>
          </Field>
        ) : (
          <>
            <Field label="Email" htmlFor="email">
              <input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                aria-invalid={!!error && !isEmail(email)}
                onChange={(e) => {
                  setEmail(e.target.value)
                  setError("")
                }}
                placeholder="you@company.com"
                className="field h-11"
              />
            </Field>
            <Field
              label={
                <span className="flex justify-between">
                  Password
                  <a href="#" className="text-xs font-semibold text-primary hover:underline dark:text-foreground">
                    Forgot password?
                  </a>
                </span>
              }
              htmlFor="password"
              error={error}
            >
              <div className="relative">
                <input
                  id="password"
                  type={showPw ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    setError("")
                  }}
                  className="field h-11 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
                  aria-label={showPw ? "Hide password" : "Show password"}
                >
                  {showPw ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
                </button>
              </div>
            </Field>
          </>
        )}
        <button type="submit" className={cn(btn.primary, "h-11 w-full")}>
          {method === "otp" ? "Get OTP" : "Log in"}
        </button>
      </form>

      <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
      </div>
      <button type="button" onClick={() => finish()} className={cn(btn.outline, "h-11 w-full")}>
        <KeyRoundIcon /> Explore with demo account
      </button>

      <p className="mt-8 text-center text-sm text-muted-foreground">
        New to NOETIQ Exchange?{" "}
        <Link to="/register" className="font-semibold text-primary hover:underline dark:text-foreground">
          Register as a seller
        </Link>
      </p>
    </div>
  )
}

const SELLER_TYPES: { value: SellerType; title: string; body: string; icon: typeof UserIcon }[] = [
  { value: "owner", title: "Owner", body: "I own the property I want to sell, lease or rent", icon: UserIcon },
  { value: "broker", title: "Broker / Agent", body: "I represent owners and list on their behalf", icon: BriefcaseIcon },
  { value: "developer", title: "Developer / Builder", body: "I build projects and sell or lease inventory", icon: HardHatIcon },
]

export function RegisterPage() {
  const navigate = useNavigate()
  const [step, setStep] = useState<"type" | "details" | "otp">("type")
  const [type, setType] = useState<SellerType>("owner")
  const [form, setForm] = useState({ name: "", phone: "", email: "", company: "", city: "Hyderabad", reraId: "", agree: false })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const needsCompany = type !== "owner"

  const upd = (k: keyof typeof form, v: string | boolean) => {
    setForm((f) => ({ ...f, [k]: v }))
    setErrors((e) => ({ ...e, [k]: "" }))
  }

  function submitDetails(e: FormEvent) {
    e.preventDefault()
    const err: Record<string, string> = {}
    if (form.name.trim().length < 2) err.name = "Enter your full name."
    if (!isPhone(form.phone)) err.phone = "Enter a valid 10-digit mobile number."
    if (!isEmail(form.email)) err.email = "Enter a valid email address."
    if (needsCompany && !form.company.trim()) err.company = type === "developer" ? "Enter your company name." : "Enter your firm or agency name."
    if (!form.agree) err.agree = "Please accept the terms to continue."
    setErrors(err)
    if (Object.keys(err).length) return
    setStep("otp")
    toast.add({ title: "OTP sent", description: `Code sent to +91 ${form.phone}`, type: "info", timeout: 2500 })
  }

  if (step === "otp") {
    return (
      <OtpStep
        phone={form.phone}
        onBack={() => setStep("details")}
        onVerified={() => {
          seller.login(
            demoProfile({
              id: `S-${Math.floor(3000 + Math.random() * 900)}`,
              name: form.name.trim(),
              phone: form.phone,
              email: form.email,
              sellerType: type,
              company: form.company.trim() || undefined,
              designation: undefined,
              city: form.city,
              reraId: form.reraId || undefined,
              about: undefined,
              website: undefined,
              address: undefined,
              gstin: undefined,
              pan: undefined,
              yearsInBusiness: undefined,
              operatingCities: [form.city],
              specialisations: [],
              verification: "not_submitted",
              documents: [],
              memberSince: new Date().toISOString(),
            }),
            false
          )
          toast.add({ title: "Account created", description: "Post your first property to start getting leads.", type: "success", timeout: 3500 })
          navigate("/", { replace: true })
        }}
      />
    )
  }

  return (
    <div>
      <div className="mb-6 flex items-center gap-2 text-xs font-semibold text-muted-foreground">
        <span className={cn("flex size-6 items-center justify-center rounded-full", step === "type" ? "bg-primary text-primary-foreground" : "bg-success text-white")}>
          {step === "type" ? 1 : <BadgeCheckIcon className="size-4" />}
        </span>
        I am a
        <span className="h-px w-8 bg-border" />
        <span className={cn("flex size-6 items-center justify-center rounded-full", step === "details" ? "bg-primary text-primary-foreground" : "bg-muted")}>2</span>
        Your details
        <span className="h-px w-8 bg-border" />
        <span className="flex size-6 items-center justify-center rounded-full bg-muted">3</span>
        Verify
      </div>

      {step === "type" ? (
        <>
          <h1 className="text-3xl font-bold">Start selling on NOETIQ</h1>
          <p className="mt-1 text-muted-foreground">Post your first property free. Tell us how you'll be listing.</p>
          <div className="mt-8 space-y-3" role="radiogroup" aria-label="Seller type">
            {SELLER_TYPES.map((t) => (
              <button
                key={t.value}
                type="button"
                role="radio"
                aria-checked={type === t.value}
                onClick={() => setType(t.value)}
                className={cn(
                  "flex w-full items-center gap-4 rounded-xl border-2 p-4 text-left transition",
                  type === t.value ? "border-primary bg-primary/5" : "border-border hover:border-foreground/25"
                )}
              >
                <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-xl", type === t.value ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
                  <t.icon className="size-5" />
                </span>
                <span className="flex-1">
                  <span className="block font-semibold">{t.title}</span>
                  <span className="block text-sm text-muted-foreground">{t.body}</span>
                </span>
                <span className={cn("flex size-5 items-center justify-center rounded-full border-2", type === t.value ? "border-primary" : "border-border")}>
                  {type === t.value && <span className="size-2.5 rounded-full bg-primary" />}
                </span>
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setStep("details")} className={cn(btn.primary, "mt-6 h-11 w-full")}>
            Continue
          </button>
        </>
      ) : (
        <>
          <button type="button" onClick={() => setStep("type")} className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground">
            <ArrowLeftIcon className="size-4" /> {SELLER_TYPES.find((t) => t.value === type)!.title}
          </button>
          <h1 className="text-3xl font-bold">Your details</h1>
          <p className="mt-1 text-muted-foreground">Buyers see your name and company on listings.</p>
          <form noValidate onSubmit={submitDetails} className="mt-6 space-y-4">
            <Field label="Full name" htmlFor="name" required error={errors.name}>
              <input id="name" autoComplete="name" value={form.name} aria-invalid={!!errors.name} onChange={(e) => upd("name", e.target.value)} className="field h-11" />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Mobile number" htmlFor="rphone" required error={errors.phone}>
                <input
                  id="rphone"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  value={form.phone}
                  aria-invalid={!!errors.phone}
                  onChange={(e) => upd("phone", e.target.value.replace(/\D/g, "").slice(0, 10))}
                  placeholder="10-digit mobile"
                  className="field h-11"
                />
              </Field>
              <Field label="City" htmlFor="city" required>
                <select id="city" value={form.city} onChange={(e) => upd("city", e.target.value)} className="field h-11">
                  {CITIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Email" htmlFor="remail" required error={errors.email}>
              <input id="remail" type="email" autoComplete="email" value={form.email} aria-invalid={!!errors.email} onChange={(e) => upd("email", e.target.value)} className="field h-11" />
            </Field>
            {needsCompany && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={type === "developer" ? "Company name" : "Firm / agency name"} htmlFor="company" required error={errors.company}>
                  <input id="company" autoComplete="organization" value={form.company} aria-invalid={!!errors.company} onChange={(e) => upd("company", e.target.value)} className="field h-11" />
                </Field>
                <Field label="RERA number" htmlFor="rera" hint="Optional now, needed for verification">
                  <input id="rera" value={form.reraId} onChange={(e) => upd("reraId", e.target.value.toUpperCase())} className="field h-11" />
                </Field>
              </div>
            )}
            <div>
              <label className="flex items-start gap-2.5 text-sm">
                <input type="checkbox" checked={form.agree} onChange={(e) => upd("agree", e.target.checked)} className="mt-0.5 size-4 accent-[var(--primary)]" />
                <span className="text-muted-foreground">
                  I agree to the{" "}
                  <a href="#" className="font-semibold text-foreground hover:underline">
                    Terms of Use
                  </a>{" "}
                  and{" "}
                  <a href="#" className="font-semibold text-foreground hover:underline">
                    Listing Policy
                  </a>
                  , and to be contacted about my listings.
                </span>
              </label>
              {errors.agree && <p className="mt-1 text-xs font-medium text-destructive">{errors.agree}</p>}
            </div>
            <button type="submit" className={cn(btn.primary, "h-11 w-full")}>
              Send OTP
            </button>
          </form>
        </>
      )}

      <p className="mt-8 text-center text-sm text-muted-foreground">
        Already registered?{" "}
        <Link to="/login" className="font-semibold text-primary hover:underline dark:text-foreground">
          Log in
        </Link>
      </p>
    </div>
  )
}
