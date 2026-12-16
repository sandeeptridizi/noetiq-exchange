import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { Link, useNavigate, useParams } from "react-router"
import {
  TbAlertCircle,
  TbArrowLeft,
  TbArrowRight,
  TbBed,
  TbBriefcase2,
  TbBuildings,
  TbCheck,
  TbCircle,
  TbBuildingFactory2,
  TbFileText,
  TbPhotoPlus,
  TbBuildingBank,
  TbLayoutSidebar,
  TbBulb,
  TbMap,
  TbMapPin,
  TbPencil,
  TbDeviceFloppy,
  TbSend,
  TbStar,
  TbBuildingStore,
  TbTrash,
  TbUpload,
  TbUsers,
  TbVideo,
  TbWand,
  TbBuildingWarehouse,
  TbX,
} from "react-icons/tb"
import type { IconType } from "react-icons"

import { SearchPicker, searchProjects } from "@/components/search-picker"
import { btn, Card, Chip, EmptyState, Field, ListNotice, Progress, PropertyImage } from "@/components/shared"
import { toast } from "@/components/ui/toast"
import {
  CATEGORY_LABELS,
  formatArea,
  formatINR,
  FURNISHING_LABELS,
  OWNERSHIP_LABELS,
  POSSESSION_LABELS,
  pricePerSqft,
  TRANSACTION_LABELS,
} from "@/lib/format"
import { SITE_URL } from "@/lib/api"
import { compressImage } from "@/lib/image"
import { listingChecks, listingScore, scoreTone } from "@/lib/listing-score"
import { activeListingCount, ApiError, currentPlan, seller, useSeller } from "@/lib/store"
import { toastError } from "@/lib/toast-error"
import type { Category, Furnishing, Listing, MediaFile, Ownership, Possession, Transaction } from "@/lib/types"
import { useRecord } from "@/lib/use-cursor-list"
import { cn } from "@/lib/utils"

const STEPS = [
  { key: "basic", title: "Basic details", hint: "Type and purpose" },
  { key: "location", title: "Location", hint: "City and address" },
  { key: "details", title: "Property profile", hint: "Area, floor, possession" },
  { key: "pricing", title: "Price & terms", hint: "Price, deposit, lease" },
  { key: "media", title: "Photos & documents", hint: "Photos, video, brochure" },
  { key: "amenities", title: "Amenities & description", hint: "Features buyers search for" },
  { key: "review", title: "Review & submit", hint: "Check and publish" },
] as const

const CATEGORY_ICONS: Record<Category, IconType> = {
  office: TbBuildings,
  retail: TbBuildingStore,
  warehouse: TbBuildingWarehouse,
  industrial: TbBuildingFactory2,
  land: TbMap,
  coworking: TbUsers,
  showroom: TbLayoutSidebar,
  hospitality: TbBed,
}

const TX_ICONS: Record<Transaction, IconType> = { sale: TbBuildingBank, lease: TbBriefcase2, rent: TbFileText }

function blankListing(city: string): Listing {
  const now = new Date().toISOString()
  return {
    id: "",
    code: "",
    title: "",
    category: "office",
    transaction: "lease",
    price: 0,
    negotiable: true,
    areaSqft: 0,
    carpetSqft: 0,
    city,
    locality: "",
    address: "",
    images: [],
    files: [],
    furnishing: "bare_shell",
    possession: "ready_to_move",
    floor: "",
    totalFloors: 0,
    parking: 0,
    ageYears: 0,
    ownership: "freehold",
    amenities: [],
    highlights: [],
    description: "",
    status: "draft",
    availability: "available",
    createdAt: now,
    updatedAt: now,
    stats: { views: 0, contactViews: 0, enquiries: 0, shortlists: 0 },
  }
}

type Errors = Partial<Record<string, string>>

/** Which step shows a field the server rejected. */
const FIELD_STEPS: Record<string, number> = {
  title: 0,
  city: 1,
  locality: 1,
  address: 1,
  areaSqft: 2,
  carpetSqft: 2,
  floor: 2,
  totalFloors: 2,
  possessionDate: 2,
  price: 3,
  tenant: 3,
  monthlyRent: 3,
  images: 4,
  videoUrl: 4,
  description: 5,
}

function validate(step: number, f: Listing): Errors {
  const e: Errors = {}
  if (step === 0) {
    if (f.title.trim().length < 15) e.title = "Write a title of at least 15 characters, e.g. “Furnished office near HITEC City metro”."
    if (f.title.length > 90) e.title = "Keep the title under 90 characters."
  }
  if (step === 1) {
    if (!f.city) e.city = "Choose a city."
    if (!f.locality.trim()) e.locality = "Enter the locality."
    if (f.address.trim().length < 8) e.address = "Enter the building name and street."
  }
  if (step === 2) {
    if (!f.areaSqft || f.areaSqft < 50) e.areaSqft = "Enter the super built-up / plot area."
    if (f.carpetSqft && f.carpetSqft > f.areaSqft) e.carpetSqft = "Carpet area can't exceed the built-up area."
    if (f.category !== "land") {
      if (!f.floor.trim()) e.floor = "Enter the floor (e.g. Ground, 7, 2–4)."
      if (!f.totalFloors) e.totalFloors = "Enter total floors in the building."
    }
    if (f.possession === "under_construction" && !f.possessionDate) e.possessionDate = "Enter the expected possession date."
  }
  if (step === 3) {
    if (!f.price || f.price < 1000) e.price = f.transaction === "sale" ? "Enter the expected price." : "Enter the monthly rent."
    if (f.preLeased) {
      if (!f.preLeased.tenant.trim()) e.tenant = "Enter the tenant type or name."
      if (!f.preLeased.monthlyRent) e.monthlyRent = "Enter the current monthly rent."
    }
  }
  if (step === 4) {
    if (f.images.length < 1) e.images = "Add at least one photo. Listings with 5+ photos get 3× more enquiries."
  }
  if (step === 5) {
    if (f.description.trim().length < 60) e.description = "Describe the property in at least 60 characters."
  }
  return e
}

export function ListingFormPage() {
  const { id } = useParams()
  const record = useRecord<Listing>(id ? `/seller/listings/${id}` : null)

  if (id && !record.data) {
    if (record.loading) {
      return <ListNotice list={{ loading: true, error: null }} />
    }
    return (
      <EmptyState
        icon={TbBuildings}
        title="Listing not found"
        body="It may have been deleted. Go back to your listings to continue."
        action={
          <Link to="/listings" className={btn.primary}>
            Back to listings
          </Link>
        }
      />
    )
  }
  // A new form per listing, so its state starts from that listing.
  return <ListingForm key={id ?? "new"} existing={record.data ?? undefined} />
}

function ListingForm({ existing }: { existing?: Listing }) {
  const s = useSeller()
  const navigate = useNavigate()
  const [form, setForm] = useState<Listing>(() => existing ?? blankListing(s.user?.city || s.meta.cities[0]?.name || ""))
  const [step, setStep] = useState(0)
  const [maxStep, setMaxStep] = useState(existing ? STEPS.length - 1 : 0)
  const [errors, setErrors] = useState<Errors>({})
  const [agree, setAgree] = useState(false)
  const [saving, setSaving] = useState(false)
  const topRef = useRef<HTMLDivElement>(null)

  const plan = currentPlan(s)
  const used = activeListingCount(s)
  const overQuota = used >= plan.listings && existing?.status !== "published" && existing?.status !== "pending_approval"
  const score = listingScore(form)
  const tone = scoreTone(score)

  useEffect(() => {
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }, [step])

  const upd = <K extends keyof Listing>(k: K, v: Listing[K]) => {
    setForm((f) => ({ ...f, [k]: v }))
    setErrors((e) => ({ ...e, [k]: undefined }))
  }

  function go(next: number) {
    if (next > step) {
      for (let i = step; i < next; i++) {
        const e = validate(i, form)
        if (Object.keys(e).length) {
          setStep(i)
          setErrors(e)
          return
        }
      }
    }
    setErrors({})
    setStep(next)
    setMaxStep((m) => Math.max(m, next))
  }

  /** Saves once at a time; a second click must not create a duplicate listing. */
  async function persist(submitting: boolean) {
    setSaving(true)
    try {
      return await seller.saveListing(form, submitting)
    } catch (error) {
      if (error instanceof ApiError && error.fields) {
        const first = Object.keys(error.fields).find((k) => k in FIELD_STEPS)
        if (first) {
          setStep(FIELD_STEPS[first])
          setErrors(error.fields)
        }
      }
      toastError(error)
      return null
    } finally {
      setSaving(false)
    }
  }

  async function saveDraft() {
    if (!(await persist(false))) return
    toast.add({ title: "Draft saved", description: "Finish it any time from My listings.", type: "success", timeout: 2500 })
    navigate("/listings?status=draft")
  }

  async function submit() {
    for (let i = 0; i < STEPS.length - 1; i++) {
      const e = validate(i, form)
      if (Object.keys(e).length) {
        setStep(i)
        setErrors(e)
        toast.add({ title: "A few details are missing", description: `Check “${STEPS[i].title}”.`, type: "warning" })
        return
      }
    }
    if (!agree) {
      setErrors({ agree: "Please confirm the details are accurate." })
      return
    }
    if (overQuota) {
      if (!(await persist(false))) return
      toast.add({ title: "Plan limit reached", description: `Saved as draft. Upgrade to publish more than ${plan.listings} listings.`, type: "warning" })
      return navigate("/subscription")
    }
    if (!(await persist(true))) return
    toast.add({ title: existing ? "Changes submitted for review" : "Property submitted for review", description: "We verify listings within 24 hours. You'll be notified once it's live.", type: "success", timeout: 4000 })
    navigate("/listings?status=pending_approval")
  }

  const isLast = step === STEPS.length - 1

  return (
    <div ref={topRef} className="scroll-mt-24">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/listings" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <TbArrowLeft className="size-4" /> My listings
          </Link>
          <h1 className="mt-1 text-2xl font-bold sm:text-[1.65rem]">{existing ? "Edit listing" : "Post your property"}</h1>
          <p className="text-sm text-muted-foreground">
            {existing ? `ID ${existing.code} · edits to a live listing are re-verified before going live.` : "Free to post. Takes about 5 minutes."}
          </p>
        </div>
        <button type="button" onClick={() => void saveDraft()} disabled={saving} className={btn.outline}>
          <TbDeviceFloppy /> Save draft
        </button>
      </div>

      {existing?.status === "rejected" && existing.rejectionReason && (
        <div className="mb-6 flex gap-3 rounded-xl border border-destructive/25 bg-destructive/5 p-4 text-sm">
          <TbAlertCircle className="mt-0.5 size-5 shrink-0 text-destructive" />
          <div>
            <p className="font-semibold text-destructive">Our review team needs changes</p>
            <p className="mt-0.5">{existing.rejectionReason}</p>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[15rem_1fr] xl:grid-cols-[15rem_1fr_19rem]">
        {/* Step rail */}
        <nav aria-label="Posting steps" className="lg:sticky lg:top-24 lg:self-start">
          <ol className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-col lg:gap-0 lg:px-0">
            {STEPS.map((st, i) => {
              const done = i < step || (i <= maxStep && i !== step && Object.keys(validate(i, form)).length === 0)
              const reachable = i <= maxStep
              return (
                <li key={st.key} className="relative shrink-0 lg:pb-5 lg:last:pb-0">
                  {i < STEPS.length - 1 && <span className={cn("absolute top-8 left-[0.9rem] hidden h-[calc(100%-2rem)] w-0.5 lg:block", i < step ? "bg-success" : "bg-border")} />}
                  <button
                    type="button"
                    disabled={!reachable}
                    onClick={() => go(i)}
                    aria-current={step === i ? "step" : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-full border py-1.5 pr-4 pl-1.5 text-left transition lg:w-full lg:rounded-lg lg:border-0 lg:p-0",
                      step === i ? "border-primary bg-primary/5 lg:bg-transparent" : "bg-card lg:bg-transparent",
                      !reachable && "opacity-50"
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold",
                        step === i ? "border-primary bg-primary text-primary-foreground" : done ? "border-success bg-success text-white" : "border-border bg-card text-muted-foreground"
                      )}
                    >
                      {done && step !== i ? <TbCheck className="size-4" /> : i + 1}
                    </span>
                    <span>
                      <span className={cn("block text-sm font-semibold whitespace-nowrap", step !== i && "text-foreground/80")}>{st.title}</span>
                      <span className="hidden text-xs text-muted-foreground lg:block">{st.hint}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
        </nav>

        {/* Step body */}
        <div className="min-w-0">
          <Card>
            <div className="border-b px-5 py-4 sm:px-6">
              <p className="text-xs font-semibold tracking-wide text-brand uppercase">
                Step {step + 1} of {STEPS.length}
              </p>
              <h2 className="mt-0.5 text-lg font-bold">{STEPS[step].title}</h2>
            </div>
            <div className="space-y-6 p-5 sm:p-6">
              {step === 0 && <BasicStep form={form} upd={upd} setForm={setForm} errors={errors} />}
              {step === 1 && <LocationStep form={form} upd={upd} errors={errors} />}
              {step === 2 && <DetailsStep form={form} upd={upd} errors={errors} />}
              {step === 3 && <PricingStep form={form} upd={upd} setForm={setForm} errors={errors} />}
              {step === 4 && <MediaStep form={form} upd={upd} setForm={setForm} errors={errors} />}
              {step === 5 && <AmenitiesStep form={form} upd={upd} errors={errors} />}
              {step === 6 && <ReviewStep form={form} onEdit={setStep} agree={agree} setAgree={(v) => { setAgree(v); setErrors({}) }} error={errors.agree} overQuota={overQuota} />}
            </div>
            <div className="sticky bottom-0 flex items-center justify-between gap-3 rounded-b-xl border-t bg-card/95 px-5 py-4 backdrop-blur sm:px-6">
              <button type="button" onClick={() => go(step - 1)} disabled={step === 0} className={btn.ghost}>
                <TbArrowLeft /> Back
              </button>
              <div className="flex items-center gap-2">
                <span className="hidden text-xs text-muted-foreground sm:block">Quality {score}%</span>
                {isLast ? (
                  <button type="button" onClick={() => void submit()} disabled={saving} className={btn.brand}>
                    <TbSend /> {existing?.status === "published" ? "Submit changes" : "Submit for review"}
                  </button>
                ) : (
                  <button type="button" onClick={() => go(step + 1)} className={btn.primary}>
                    Continue <TbArrowRight />
                  </button>
                )}
              </div>
            </div>
          </Card>
        </div>

        {/* Score panel */}
        <aside className="hidden xl:block">
          <div className="sticky top-24 space-y-4">
            <Card className="p-5">
              <div className="flex items-center gap-4">
                <ScoreRing value={score} />
                <div>
                  <p className="text-sm text-muted-foreground">Listing quality</p>
                  <p className={cn("font-heading text-lg font-bold", tone.className)}>{tone.label}</p>
                </div>
              </div>
              <ul className="mt-4 space-y-2">
                {listingChecks(form).map((c) => (
                  <li key={c.label} className="flex items-center gap-2 text-sm">
                    {c.done ? <TbCheck className="size-4 shrink-0 text-success" /> : <TbCircle className="size-4 shrink-0 text-muted-foreground/50" />}
                    <span className={cn(c.done ? "text-muted-foreground line-through decoration-muted-foreground/40" : "text-foreground")}>{c.label}</span>
                    <span className="ml-auto text-xs text-muted-foreground">+{c.weight}</span>
                  </li>
                ))}
              </ul>
            </Card>
            <Card className="bg-info-soft/60 p-5">
              <p className="flex items-center gap-2 text-sm font-semibold text-info">
                <TbBulb className="size-4" /> Tip
              </p>
              <p className="mt-1 text-sm text-foreground/80">{TIPS[STEPS[step].key]}</p>
            </Card>
          </div>
        </aside>
      </div>
    </div>
  )
}

const TIPS: Record<(typeof STEPS)[number]["key"], string> = {
  basic: "Titles that mention the building grade, landmark and furnishing get 40% more clicks than generic titles.",
  location: "Buyers filter by locality first. Pick the locality name as people search for it, not the postal area.",
  details: "Always add carpet area. Corporate buyers compare efficiency (carpet ÷ built-up) across options.",
  pricing: "Listings priced within 10% of the locality average get 2× the enquiries. Mark the price negotiable if it is.",
  media: "Upload a daylight exterior, the entrance lobby, a wide interior and the washrooms. Landscape photos look best.",
  amenities: "Mention power backup, parking ratio and distance to metro in the description. They are the top buyer questions.",
  review: "We check ownership, photos and price. Listings with documents uploaded are usually approved within 6 hours.",
}

function ScoreRing({ value }: { value: number }) {
  const r = 26
  const c = 2 * Math.PI * r
  return (
    <svg viewBox="0 0 64 64" className="size-16 -rotate-90" aria-label={`${value}% complete`}>
      <circle cx="32" cy="32" r={r} fill="none" stroke="var(--muted)" strokeWidth="7" />
      <circle
        cx="32"
        cy="32"
        r={r}
        fill="none"
        stroke={value >= 80 ? "var(--success)" : value >= 60 ? "var(--primary)" : "var(--brand)"}
        strokeWidth="7"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c - (value / 100) * c}
        className="transition-all duration-500"
      />
      <text x="32" y="32" textAnchor="middle" dominantBaseline="central" className="rotate-90 fill-foreground text-[0.85rem] font-bold" style={{ transformOrigin: "32px 32px" }}>
        {value}%
      </text>
    </svg>
  )
}

type StepProps = {
  form: Listing
  upd: <K extends keyof Listing>(k: K, v: Listing[K]) => void
  errors: Errors
}

function Section({ title, children, hint }: { title: string; children: ReactNode; hint?: string }) {
  return (
    <section>
      <h3 className="text-sm font-semibold">{title}</h3>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      <div className="mt-3">{children}</div>
    </section>
  )
}

function NumberInput({ id, value, onChange, suffix, invalid, placeholder }: { id: string; value: number | undefined; onChange: (v: number) => void; suffix?: string; invalid?: boolean; placeholder?: string }) {
  return (
    <div className="relative">
      <input
        id={id}
        inputMode="numeric"
        value={value ? value.toLocaleString("en-IN") : ""}
        placeholder={placeholder}
        aria-invalid={invalid}
        onChange={(e) => onChange(Number(e.target.value.replace(/[^\d]/g, "")) || 0)}
        className={cn("field", suffix && "pr-16")}
      />
      {suffix && <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-muted-foreground">{suffix}</span>}
    </div>
  )
}

function BasicStep({ form, upd, setForm, errors }: StepProps & { setForm: React.Dispatch<React.SetStateAction<Listing>> }) {
  const suggest = () => {
    const parts = [
      form.furnishing === "plug_and_play" ? "Plug & play" : form.furnishing === "fully_furnished" ? "Furnished" : "",
      CATEGORY_LABELS[form.category].toLowerCase(),
      form.preLeased ? "(pre-leased)" : "",
      form.locality ? `in ${form.locality}` : `in ${form.city}`,
    ].filter(Boolean)
    const t = parts.join(" ")
    upd("title", t.charAt(0).toUpperCase() + t.slice(1))
  }
  return (
    <>
      <Section title="I want to">
        <div className="flex flex-wrap gap-2">
          {(Object.keys(TRANSACTION_LABELS) as Transaction[]).map((t) => (
            <Chip
              key={t}
              icon={TX_ICONS[t]}
              selected={form.transaction === t}
              onClick={() => setForm((f) => ({ ...f, transaction: t, preLeased: t === "sale" ? f.preLeased : undefined }))}
            >
              {TRANSACTION_LABELS[t]}
            </Chip>
          ))}
        </div>
      </Section>

      <Section title="Property type">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(Object.keys(CATEGORY_LABELS) as Category[]).map((c) => {
            const Icon = CATEGORY_ICONS[c]
            const on = form.category === c
            return (
              <button
                key={c}
                type="button"
                aria-pressed={on}
                onClick={() => upd("category", c)}
                className={cn(
                  "flex flex-col items-center gap-2 rounded-xl border-2 px-2 py-4 text-center text-sm font-medium transition",
                  on ? "border-primary bg-primary/5 text-primary dark:text-foreground" : "hover:border-foreground/25"
                )}
              >
                <Icon className={cn("size-6", on ? "text-brand" : "text-muted-foreground")} />
                {CATEGORY_LABELS[c]}
              </button>
            )
          })}
        </div>
      </Section>

      {form.transaction === "sale" && form.category !== "land" && (
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border bg-success-soft/50 p-4">
          <input
            type="checkbox"
            checked={!!form.preLeased}
            onChange={(e) => upd("preLeased", e.target.checked ? { tenant: "", monthlyRent: 0, leaseYears: 9, lockInYears: 3 } : undefined)}
            className="mt-0.5 size-4 accent-[var(--success)]"
          />
          <span>
            <span className="block text-sm font-semibold">This is a pre-leased / rental-yielding property</span>
            <span className="block text-xs text-muted-foreground">Shown to investors with tenant, rent and yield details. You'll add these in Price & terms.</span>
          </span>
        </label>
      )}

      <Field
        label="Listing title"
        htmlFor="title"
        required
        error={errors.title}
        hint={`${form.title.length}/90 · Mention building, landmark or a standout feature`}
      >
        <div className="flex gap-2">
          <input id="title" value={form.title} maxLength={90} aria-invalid={!!errors.title} onChange={(e) => upd("title", e.target.value)} placeholder="e.g. Grade A office floor near HITEC City metro" className="field" />
          <button type="button" onClick={suggest} className={cn(btn.outline, "shrink-0")} title="Suggest a title from your details">
            <TbWand /> <span className="hidden sm:inline">Suggest</span>
          </button>
        </div>
      </Field>
    </>
  )
}

function LocationStep({ form, upd, errors }: StepProps) {
  const s = useSeller()
  const localities = s.meta.cities.find((c) => c.name === form.city)?.localities ?? []
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="City" htmlFor="city" required error={errors.city}>
          <select id="city" value={form.city} onChange={(e) => { upd("city", e.target.value); upd("locality", "") }} className="field">
            {s.meta.cities.map((c) => (
              <option key={c.name}>{c.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Locality" htmlFor="locality" required error={errors.locality} hint="Start typing or pick a popular locality below">
          <input id="locality" list="localities" value={form.locality} aria-invalid={!!errors.locality} onChange={(e) => upd("locality", e.target.value)} className="field" placeholder="e.g. Gachibowli" />
          <datalist id="localities">
            {localities.map((l) => (
              <option key={l} value={l} />
            ))}
          </datalist>
        </Field>
      </div>
      {localities.length > 0 && (
        <div className="-mt-2 flex flex-wrap gap-1.5">
          {localities.slice(0, 8).map((l) => (
            <Chip key={l} selected={form.locality === l} onClick={() => upd("locality", l)} className="px-2.5 py-1 text-xs">
              {l}
            </Chip>
          ))}
        </div>
      )}
      {s.user?.sellerType !== "owner" && (
        <Field label="Part of a project?" htmlFor="project" hint="Linking shows the listing on the project page and counts it in project inventory">
          <SearchPicker
            id="project"
            value={form.projectId ? { id: form.projectId, label: form.projectName ?? "Linked project", kind: "project" } : null}
            onChange={(o) => {
              const p = o?.project
              upd("projectId", o?.id)
              upd("projectName", o?.label)
              if (p) {
                upd("city", p.city)
                upd("locality", p.locality)
                if (!form.address) upd("address", `${p.name}, ${p.locality}`)
              }
            }}
            search={searchProjects}
            placeholder="Search your projects"
            emptyLabel="Not part of a project"
          />
        </Field>
      )}
      <Field label="Building / project name and street" htmlFor="address" required error={errors.address} hint="Exact unit number is never shown to buyers">
        <input id="address" value={form.address} aria-invalid={!!errors.address} onChange={(e) => upd("address", e.target.value)} className="field" placeholder="e.g. Meridian Tech Park, Tower B, HITEC City Main Road" />
      </Field>
      <Field label="Nearby landmark" htmlFor="landmark">
        <input id="landmark" value={form.landmark ?? ""} onChange={(e) => upd("landmark", e.target.value)} className="field" placeholder="e.g. Opposite Cyber Towers, 400 m from metro" />
      </Field>
      <div className="flex items-center gap-3 rounded-xl border border-dashed bg-muted/40 p-4 text-sm text-muted-foreground">
        <TbMapPin className="size-5 shrink-0 text-brand" />
        <span>
          <span className="font-medium text-foreground">{[form.address, form.locality, form.city].filter(Boolean).join(", ") || "Your address"}</span>
          <br />
          The map pin is placed automatically from the address. You can adjust it after the listing is approved.
        </span>
      </div>
    </>
  )
}

function DetailsStep({ form, upd, errors }: StepProps) {
  const land = form.category === "land"
  const efficiency = form.areaSqft && form.carpetSqft ? Math.round((form.carpetSqft / form.areaSqft) * 100) : 0
  const furnishings: Furnishing[] = land ? [] : form.category === "warehouse" || form.category === "industrial" ? ["bare_shell", "warm_shell"] : ["bare_shell", "warm_shell", "semi_furnished", "fully_furnished", "plug_and_play"]
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={land ? "Plot area" : "Super built-up area"} htmlFor="area" required error={errors.areaSqft} hint={form.areaSqft ? formatArea(form.areaSqft) : undefined}>
          <NumberInput id="area" value={form.areaSqft} onChange={(v) => upd("areaSqft", v)} suffix="sq.ft" invalid={!!errors.areaSqft} />
        </Field>
        <Field label={land ? "Usable area" : "Carpet area"} htmlFor="carpet" error={errors.carpetSqft} hint={efficiency ? `Efficiency ${efficiency}%` : "Recommended"}>
          <NumberInput id="carpet" value={form.carpetSqft} onChange={(v) => upd("carpetSqft", v)} suffix="sq.ft" invalid={!!errors.carpetSqft} />
        </Field>
      </div>

      {!land && (
        <div className="grid gap-4 sm:grid-cols-4">
          <Field label="Floor" htmlFor="floor" required error={errors.floor} className="sm:col-span-1">
            <input id="floor" value={form.floor} aria-invalid={!!errors.floor} onChange={(e) => upd("floor", e.target.value)} placeholder="e.g. 7" className="field" />
          </Field>
          <Field label="Total floors" htmlFor="tfloors" required error={errors.totalFloors}>
            <NumberInput id="tfloors" value={form.totalFloors} onChange={(v) => upd("totalFloors", v)} invalid={!!errors.totalFloors} />
          </Field>
          <Field label="Car parking" htmlFor="parking">
            <NumberInput id="parking" value={form.parking} onChange={(v) => upd("parking", v)} placeholder="0" />
          </Field>
          <Field label="Age (years)" htmlFor="age">
            <NumberInput id="age" value={form.ageYears} onChange={(v) => upd("ageYears", v)} placeholder="0" />
          </Field>
        </div>
      )}

      {furnishings.length > 0 && (
        <Section title="Furnishing">
          <div className="flex flex-wrap gap-2">
            {furnishings.map((f) => (
              <Chip key={f} selected={form.furnishing === f} onClick={() => upd("furnishing", f)}>
                {FURNISHING_LABELS[f]}
              </Chip>
            ))}
          </div>
        </Section>
      )}

      <Section title="Possession status">
        <div className="flex flex-wrap gap-2">
          {(Object.keys(POSSESSION_LABELS) as Possession[]).map((p) => (
            <Chip key={p} selected={form.possession === p} onClick={() => upd("possession", p)}>
              {POSSESSION_LABELS[p]}
            </Chip>
          ))}
        </div>
        {form.possession === "under_construction" && (
          <Field label="Expected possession" htmlFor="pdate" required error={errors.possessionDate} className="mt-4 max-w-xs">
            <input id="pdate" type="month" value={form.possessionDate?.slice(0, 7) ?? ""} onChange={(e) => upd("possessionDate", e.target.value ? `${e.target.value}-01` : undefined)} className="field" />
          </Field>
        )}
      </Section>

      <Field label="Ownership" htmlFor="ownership" className="max-w-sm">
        <select id="ownership" value={form.ownership} onChange={(e) => upd("ownership", e.target.value as Ownership)} className="field">
          {Object.entries(OWNERSHIP_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </Field>
    </>
  )
}

function PricingStep({ form, upd, setForm, errors }: StepProps & { setForm: React.Dispatch<React.SetStateAction<Listing>> }) {
  const sale = form.transaction === "sale"
  const pl = form.preLeased
  const yieldPct = pl && form.price ? ((pl.monthlyRent * 12) / form.price) * 100 : 0
  const setPl = (patch: Partial<NonNullable<Listing["preLeased"]>>) => setForm((f) => ({ ...f, preLeased: { ...f.preLeased!, ...patch } }))

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label={sale ? "Expected price" : "Monthly rent"}
          htmlFor="price"
          required
          error={errors.price}
          hint={form.price ? `${formatINR(form.price)}${sale ? "" : " per month"} · ${pricePerSqft(form.price, form.areaSqft, form.transaction)}` : undefined}
        >
          <NumberInput id="price" value={form.price} onChange={(v) => upd("price", v)} suffix={sale ? "₹" : "₹ / month"} invalid={!!errors.price} />
        </Field>
        <div className="flex items-end pb-2.5">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.negotiable} onChange={(e) => upd("negotiable", e.target.checked)} className="size-4 accent-[var(--primary)]" />
            Price is negotiable
          </label>
        </div>
      </div>

      {!sale && (
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Maintenance" htmlFor="maint" hint="Per sq.ft per month">
            <NumberInput id="maint" value={form.maintenancePerSqft} onChange={(v) => upd("maintenancePerSqft", v)} suffix="₹/sq.ft" />
          </Field>
          <Field label="Security deposit" htmlFor="deposit" hint={form.securityDepositMonths && form.price ? formatINR(form.securityDepositMonths * form.price) : undefined}>
            <NumberInput id="deposit" value={form.securityDepositMonths} onChange={(v) => upd("securityDepositMonths", v)} suffix="months" />
          </Field>
          <Field label="Lock-in period" htmlFor="lockin">
            <NumberInput id="lockin" value={form.lockInMonths} onChange={(v) => upd("lockInMonths", v)} suffix="months" />
          </Field>
        </div>
      )}

      {pl && (
        <div className="rounded-xl border bg-success-soft/40 p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Tenancy details</h3>
            {yieldPct > 0 && (
              <span className="rounded-full bg-success px-2.5 py-0.5 text-xs font-bold text-white">{yieldPct.toFixed(2)}% rental yield</span>
            )}
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Tenant" htmlFor="tenant" required error={errors.tenant} hint="Brand name or type, e.g. “National bank branch”">
              <input id="tenant" value={pl.tenant} aria-invalid={!!errors.tenant} onChange={(e) => setPl({ tenant: e.target.value })} className="field" />
            </Field>
            <Field label="Current monthly rent" htmlFor="mrent" required error={errors.monthlyRent}>
              <NumberInput id="mrent" value={pl.monthlyRent} onChange={(v) => setPl({ monthlyRent: v })} suffix="₹ / month" invalid={!!errors.monthlyRent} />
            </Field>
            <Field label="Lease tenure" htmlFor="ltenure">
              <NumberInput id="ltenure" value={pl.leaseYears} onChange={(v) => setPl({ leaseYears: v })} suffix="years" />
            </Field>
            <Field label="Tenant lock-in" htmlFor="tlock">
              <NumberInput id="tlock" value={pl.lockInYears} onChange={(v) => setPl({ lockInYears: v })} suffix="years" />
            </Field>
          </div>
        </div>
      )}

      <div className="flex gap-3 rounded-xl bg-muted/60 p-4 text-sm">
        <TbBulb className="mt-0.5 size-4 shrink-0 text-brand" />
        <p className="text-muted-foreground">
          Similar {form.category === "office" ? "offices" : "properties"} in <b className="text-foreground">{form.locality || form.city}</b> are listed at{" "}
          <b className="text-foreground">{sale ? "₹9,500–12,800/sq.ft" : "₹65–90/sq.ft/mo"}</b>. Pricing in this range gets the most enquiries.
        </p>
      </div>
    </>
  )
}

function MediaStep({ form, upd, setForm, errors }: StepProps & { setForm: React.Dispatch<React.SetStateAction<Listing>> }) {
  const [dragging, setDragging] = useState(false)
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const photoInput = useRef<HTMLInputElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const [fileKind, setFileKind] = useState<MediaFile["kind"]>("brochure")

  async function addPhotos(files: FileList | File[]) {
    const list = Array.from(files).filter((f) => f.type.startsWith("image/"))
    const room = 20 - form.images.length
    if (!list.length) return
    if (room <= 0) return toast.add({ title: "Photo limit reached", description: "You can add up to 20 photos.", type: "warning" })
    setBusy(true)
    // One at a time, so a failure keeps the photos already uploaded, in order.
    for (const file of list.slice(0, room)) {
      try {
        const blob = await compressImage(file)
        const { url } = await seller.upload(blob, `${file.name.replace(/\.\w+$/, "")}.jpg`, "image")
        setForm((f) => ({ ...f, images: [...f.images, url] }))
      } catch (error) {
        toastError(error)
      }
    }
    setBusy(false)
  }

  async function addFiles(files: FileList) {
    const list = Array.from(files)
    const tooBig = list.find((f) => f.size > 10 * 1024 * 1024)
    if (tooBig) return toast.add({ title: `${tooBig.name} is over 10 MB`, type: "error" })
    setUploading(true)
    for (const file of list.slice(0, 10 - form.files.length)) {
      try {
        const uploaded = await seller.upload(file, file.name, "document")
        const added: MediaFile = { id: uploaded.url, name: file.name.slice(0, 200), sizeKb: uploaded.sizeKb, kind: fileKind, url: uploaded.url }
        setForm((f) => ({ ...f, files: [...f.files, added] }))
      } catch (error) {
        toastError(error)
      }
    }
    setUploading(false)
  }

  const move = (i: number, to: number) => {
    const next = [...form.images]
    const [it] = next.splice(i, 1)
    next.splice(to, 0, it)
    upd("images", next)
  }

  return (
    <>
      <Section title="Photos" hint="Up to 20 photos, JPG or PNG. The first photo is the cover.">
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragging(false)
            if (!busy) void addPhotos(e.dataTransfer.files)
          }}
          className={cn(
            "flex flex-col items-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition",
            dragging ? "border-brand bg-brand-soft/50" : errors.images ? "border-destructive/50 bg-destructive/5" : "bg-muted/30"
          )}
        >
          <span className="flex size-12 items-center justify-center rounded-full bg-card shadow-sm">
            <TbPhotoPlus className="size-6 text-brand" />
          </span>
          <p className="mt-3 font-semibold">{busy ? "Uploading photos…" : "Drag photos here"}</p>
          <p className="text-sm text-muted-foreground">or</p>
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={() => photoInput.current?.click()} className={btn.primary} disabled={busy}>
              <TbUpload /> Choose photos
            </button>
          </div>
          <input
            ref={photoInput}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            hidden
            onChange={(e) => {
              const input = e.target
              if (input.files) void addPhotos(input.files).finally(() => (input.value = ""))
            }}
          />
        </div>
        {errors.images && <p className="mt-2 text-xs font-medium text-destructive">{errors.images}</p>}

        {form.images.length > 0 && (
          <>
            <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
              <span>{form.images.length}/20 photos</span>
              {form.images.length < 5 && <span className="font-semibold text-brand">Add {5 - form.images.length} more for a better score</span>}
            </div>
            <ul className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {form.images.map((src, i) => (
                <li key={src.slice(-40) + i} className="group relative overflow-hidden rounded-lg border">
                  <PropertyImage src={src} alt={`Photo ${i + 1}`} className="aspect-[4/3] w-full" />
                  {i === 0 && <span className="absolute top-1.5 left-1.5 rounded bg-brand px-1.5 py-0.5 text-[0.65rem] font-bold text-white uppercase">Cover</span>}
                  <div className="absolute inset-x-0 bottom-0 flex justify-end gap-1 bg-gradient-to-t from-black/70 p-1.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                    {i > 0 && (
                      <button type="button" onClick={() => move(i, 0)} className="rounded bg-white/90 p-1 text-foreground" title="Make cover photo" aria-label="Make cover photo">
                        <TbStar className="size-3.5" />
                      </button>
                    )}
                    <button type="button" onClick={() => upd("images", form.images.filter((_, j) => j !== i))} className="rounded bg-white/90 p-1 text-destructive" title="Remove" aria-label={`Remove photo ${i + 1}`}>
                      <TbTrash className="size-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </Section>

      <Field label="Video walkthrough" htmlFor="video" hint="YouTube or Vimeo link. Listings with video get 2× longer views.">
        <div className="relative">
          <TbVideo className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input id="video" type="url" value={form.videoUrl ?? ""} onChange={(e) => upd("videoUrl", e.target.value || undefined)} placeholder="https://youtube.com/watch?v=…" className="field pl-9" />
        </div>
      </Field>

      <Section title="Brochure, floor plans & documents" hint="PDF or image, up to 10 MB each, 10 files at most.">
        <div className="flex flex-wrap items-center gap-2">
          <select value={fileKind} onChange={(e) => setFileKind(e.target.value as MediaFile["kind"])} className="field w-auto" aria-label="Document type">
            <option value="brochure">Brochure</option>
            <option value="floor_plan">Floor plan</option>
            <option value="document">Ownership / tax document</option>
          </select>
          <button type="button" onClick={() => fileInput.current?.click()} disabled={uploading || form.files.length >= 10} className={btn.outline}>
            <TbUpload /> {uploading ? "Uploading…" : "Upload file"}
          </button>
          <input
            ref={fileInput}
            type="file"
            accept=".pdf,image/png,image/jpeg,image/webp"
            multiple
            hidden
            onChange={(e) => {
              const input = e.target
              if (input.files) void addFiles(input.files).finally(() => (input.value = ""))
            }}
          />
        </div>
        {form.files.length > 0 && (
          <ul className="mt-3 divide-y rounded-lg border">
            {form.files.map((f) => (
              <li key={f.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                <TbFileText className="size-5 shrink-0 text-destructive/80" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{f.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {{ brochure: "Brochure", floor_plan: "Floor plan", document: "Ownership document" }[f.kind]} · {(f.sizeKb / 1024).toFixed(1)} MB
                  </span>
                </span>
                <button type="button" onClick={() => upd("files", form.files.filter((x) => x.id !== f.id))} className={btn.icon} aria-label={`Remove ${f.name}`}>
                  <TbX />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  )
}

function AmenitiesStep({ form, upd, errors }: StepProps) {
  const [hl, setHl] = useState("")
  const { amenities } = useSeller().meta
  const toggle = (a: string) => upd("amenities", form.amenities.includes(a) ? form.amenities.filter((x) => x !== a) : [...form.amenities, a])
  const addHl = () => {
    const v = hl.trim()
    if (!v || form.highlights.includes(v) || form.highlights.length >= 5) return
    upd("highlights", [...form.highlights, v])
    setHl("")
  }
  const draft = () => {
    const bits = [
      `${form.furnishing ? FURNISHING_LABELS[form.furnishing] : ""} ${CATEGORY_LABELS[form.category].toLowerCase()} of ${formatArea(form.areaSqft || 0)}${form.carpetSqft ? ` (carpet ${formatArea(form.carpetSqft)})` : ""} available for ${form.transaction} in ${form.locality || form.city}.`,
      form.category !== "land" && form.floor ? `Located on floor ${form.floor} of a ${form.totalFloors}-storey building${form.parking ? ` with ${form.parking} car parks` : ""}.` : "",
      form.landmark ? `${form.landmark}.` : "",
      form.amenities.length ? `Amenities include ${form.amenities.slice(0, 5).join(", ").toLowerCase()}.` : "",
      form.preLeased ? `Currently leased to a ${form.preLeased.tenant || "reputed tenant"} with ${form.preLeased.lockInYears} years lock-in remaining.` : "",
      `${POSSESSION_LABELS[form.possession]}.${form.negotiable ? " Price negotiable for serious buyers." : ""}`,
    ]
    upd("description", bits.filter(Boolean).join(" ").replace(/\s+/g, " ").trim())
  }
  const relevant = form.category === "warehouse" || form.category === "industrial"
    ? ["Loading dock", "Truck parking", "Power backup", "24x7 security", "Fire safety", "CCTV", "Washrooms", ...amenities]
    : amenities
  return (
    <>
      <Section title="Amenities" hint={`${form.amenities.length} selected · pick everything the property has`}>
        <div className="flex flex-wrap gap-2">
          {Array.from(new Set(relevant)).map((a) => (
            <Chip key={a} selected={form.amenities.includes(a)} onClick={() => toggle(a)} icon={form.amenities.includes(a) ? TbCheck : undefined}>
              {a}
            </Chip>
          ))}
        </div>
      </Section>

      <Section title="Key highlights" hint="Up to 5 short selling points shown as tags on the listing">
        <div className="flex gap-2">
          <input
            value={hl}
            onChange={(e) => setHl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault()
                addHl()
              }
            }}
            placeholder="e.g. 400 m from metro station"
            className="field"
            maxLength={50}
            aria-label="New highlight"
          />
          <button type="button" onClick={addHl} className={btn.outline} disabled={form.highlights.length >= 5}>
            Add
          </button>
        </div>
        {form.highlights.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2">
            {form.highlights.map((h) => (
              <li key={h} className="inline-flex items-center gap-1 rounded-full bg-brand-soft py-1 pr-1 pl-3 text-sm font-medium text-brand">
                {h}
                <button type="button" onClick={() => upd("highlights", form.highlights.filter((x) => x !== h))} className="rounded-full p-0.5 hover:bg-brand/15" aria-label={`Remove ${h}`}>
                  <TbX className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Field
        label={
          <span className="flex items-center justify-between">
            <span>
              Description <span className="text-destructive">*</span>
            </span>
            <button type="button" onClick={draft} className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline dark:text-foreground">
              <TbWand className="size-3.5" /> Write it for me
            </button>
          </span>
        }
        htmlFor="desc"
        error={errors.description}
        hint={`${form.description.length}/2000 · 150+ characters recommended. Don't include phone numbers or emails.`}
      >
        <textarea
          id="desc"
          rows={7}
          maxLength={2000}
          value={form.description}
          aria-invalid={!!errors.description}
          onChange={(e) => upd("description", e.target.value)}
          placeholder="Describe the building, floor plate, power and parking, connectivity, and who it suits best."
          className="field h-auto py-2.5 leading-relaxed"
        />
      </Field>
    </>
  )
}

function ReviewStep({
  form,
  onEdit,
  agree,
  setAgree,
  error,
  overQuota,
}: {
  form: Listing
  onEdit: (step: number) => void
  agree: boolean
  setAgree: (v: boolean) => void
  error?: string
  overQuota: boolean
}) {
  const rows = useMemo(
    () => [
      {
        step: 0,
        title: "Basic details",
        items: [
          ["Listed for", TRANSACTION_LABELS[form.transaction]],
          ["Property type", CATEGORY_LABELS[form.category]],
          ["Pre-leased", form.preLeased ? "Yes" : "No"],
        ],
      },
      { step: 1, title: "Location", items: [["Address", form.address], ["Locality", `${form.locality}, ${form.city}`], ["Landmark", form.landmark || "—"]] },
      {
        step: 2,
        title: "Property profile",
        items: [
          ["Built-up area", formatArea(form.areaSqft)],
          ["Carpet area", form.carpetSqft ? formatArea(form.carpetSqft) : "—"],
          ["Floor", form.category === "land" ? "—" : `${form.floor} of ${form.totalFloors}`],
          ["Furnishing", FURNISHING_LABELS[form.furnishing]],
          ["Possession", POSSESSION_LABELS[form.possession]],
          ["Parking", String(form.parking)],
        ],
      },
      {
        step: 3,
        title: "Price & terms",
        items: [
          [form.transaction === "sale" ? "Price" : "Rent", `${formatINR(form.price)}${form.transaction === "sale" ? "" : "/mo"}${form.negotiable ? " (negotiable)" : ""}`],
          ["Rate", pricePerSqft(form.price, form.areaSqft, form.transaction) || "—"],
          ...(form.transaction !== "sale"
            ? [
                ["Deposit", form.securityDepositMonths ? `${form.securityDepositMonths} months` : "—"],
                ["Lock-in", form.lockInMonths ? `${form.lockInMonths} months` : "—"],
              ]
            : []),
          ...(form.preLeased ? [["Tenant", `${form.preLeased.tenant} · ${formatINR(form.preLeased.monthlyRent)}/mo`]] : []),
        ],
      },
      {
        step: 4,
        title: "Photos & documents",
        items: [
          ["Photos", String(form.images.length)],
          ["Video", form.videoUrl ? "Added" : "—"],
          ["Files", form.files.length ? form.files.map((f) => f.name).join(", ") : "—"],
        ],
      },
      { step: 5, title: "Amenities & description", items: [["Amenities", form.amenities.join(", ") || "—"], ["Highlights", form.highlights.join(" · ") || "—"]] },
    ],
    [form]
  )

  return (
    <>
      <div className="overflow-hidden rounded-xl border">
        <div className="grid sm:grid-cols-[14rem_1fr]">
          <PropertyImage src={form.images[0]} alt={form.title} className="aspect-[16/10] w-full sm:aspect-auto sm:h-full" />
          <div className="p-4">
            <p className="text-xs font-semibold text-brand uppercase">Preview as buyers see it</p>
            <p className="mt-1 text-lg font-bold">{form.title}</p>
            <p className="text-sm text-muted-foreground">
              {form.locality}, {form.city} · {formatArea(form.areaSqft)}
            </p>
            <p className="mt-2 font-heading text-xl font-bold">
              {formatINR(form.price)}
              {form.transaction !== "sale" && <span className="text-sm font-normal text-muted-foreground">/month</span>}
            </p>
            <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{form.description}</p>
          </div>
        </div>
      </div>

      <div className="divide-y rounded-xl border">
        {rows.map((r) => (
          <div key={r.title} className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold">{r.title}</p>
              <button type="button" onClick={() => onEdit(r.step)} className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline dark:text-foreground">
                <TbPencil className="size-3" /> Edit
              </button>
            </div>
            <dl className="mt-2 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
              {r.items.map(([k, v]) => (
                <div key={k} className="flex gap-2">
                  <dt className="w-28 shrink-0 text-muted-foreground">{k}</dt>
                  <dd className="min-w-0 font-medium break-words">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>

      {overQuota && (
        <div className="flex gap-3 rounded-xl border border-brand/30 bg-brand-soft p-4 text-sm">
          <TbAlertCircle className="mt-0.5 size-5 shrink-0 text-brand" />
          <p>
            You've used every active listing slot on your plan. Submitting saves this as a draft.{" "}
            <Link to="/subscription" className="font-semibold underline">
              Upgrade to publish
            </Link>
          </p>
        </div>
      )}

      <div>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 size-4 accent-[var(--primary)]" />
          <span className="text-muted-foreground">
            I confirm I'm authorised to list this property and the details are accurate. I agree to the{" "}
            <a href={`${SITE_URL}/listing-policy`} target="_blank" rel="noreferrer" className="font-semibold text-foreground hover:underline">
              Listing Policy
            </a>
            .
          </span>
        </label>
        {error && <p className="mt-1 text-xs font-medium text-destructive">{error}</p>}
      </div>
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Progress value={listingScore(form)} className="h-1.5 w-24" tone={scoreTone(listingScore(form)).tone} />
        Quality {listingScore(form)}% · higher scores rank better in search
      </div>
    </>
  )
}
