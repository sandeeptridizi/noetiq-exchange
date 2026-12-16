import { useEffect, useState } from "react"
import { Link, useSearchParams } from "react-router"
import {
  TbRosetteDiscountCheck,
  TbBuilding,
  TbCheck,
  TbCircleCheck,
  TbCreditCard,
  TbDownload,
  TbBuildingBank,
  TbLoader2,
  TbLock,
  TbReceipt,
  TbRocket,
  TbDeviceMobile,
  TbSparkles,
  TbTicket,
  TbX,
} from "react-icons/tb"

import { Modal } from "@/components/modal"
import { btn, Card, CardHeader, EmptyState, ListNotice, LoadMore, PageHeader, Progress, PropertyImage, Tabs, Toggle } from "@/components/shared"
import { toast } from "@/components/ui/toast"
import { daysUntil, formatDate, formatRupees, PROMOTION_LABELS } from "@/lib/format"
import { activeListingCount, currentPlan, errorMessage, seller, useSeller } from "@/lib/store"
import { toastError } from "@/lib/toast-error"
import type { BillingCycle, Invoice, Listing, PaymentMethod, Plan, PromotionType, Purchase, Quote, SellerProfile } from "@/lib/types"
import { useCursorList, useDebounced, useRecord } from "@/lib/use-cursor-list"
import { cn } from "@/lib/utils"

type Tab = "plans" | "boosts" | "billing"

/** What was picked; the server prices it. */
type Order = {
  description: string
  amount: number
  purchase: Purchase
}

const CYCLE_MONTHS: Record<BillingCycle, number> = { monthly: 1, quarterly: 3, yearly: 12 }
const METHOD_LABELS: Record<string, string> = { upi: "UPI", card: "Card", netbanking: "Netbanking" }

const CYCLES: { v: BillingCycle; label: string }[] = [
  { v: "monthly", label: "Monthly" },
  { v: "quarterly", label: "Quarterly" },
  { v: "yearly", label: "Yearly" },
]

export function SubscriptionPage() {
  const s = useSeller()
  const [params, setParams] = useSearchParams()
  const tab = (params.get("tab") as Tab) || "plans"
  const [cycle, setCycle] = useState<BillingCycle>("quarterly")
  const [order, setOrder] = useState<Order | null>(null)

  const plan = currentPlan(s)
  const used = activeListingCount(s)
  const credits = Math.max(0, plan.featuredCredits - s.subscription.featuredUsed)
  const { expiresAt } = s.subscription
  const days = expiresAt ? daysUntil(expiresAt) : null

  return (
    <>
      <PageHeader title="Plans & billing" description="Choose how many listings you run, boost the ones that matter, and download GST invoices." />

      <Card className="mb-6 overflow-hidden">
        <div className="grid lg:grid-cols-[1.2fr_1fr_1fr_auto]">
          <div className="bg-gradient-to-br from-primary to-navy p-5 text-white">
            <p className="text-xs font-semibold tracking-wide text-white/70 uppercase">Current plan</p>
            <p className="mt-1 font-heading text-2xl font-bold">{plan.name}</p>
            <p className="text-sm text-white/75">
              {plan.monthly ? `${CYCLES.find((c) => c.v === s.subscription.cycle)?.label} billing` : "Free forever"} ·{" "}
              {days === null ? "No expiry" : days > 0 ? `valid until ${formatDate(expiresAt!)}` : "expired"}
            </p>
            {days !== null && days <= 10 && days > 0 && <p className="mt-2 inline-block rounded-full bg-brand px-2 py-0.5 text-xs font-bold">{days} days left</p>}
          </div>
          <div className="border-b p-5 lg:border-r lg:border-b-0">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Active listings</span>
              <span className="font-semibold tabular-nums">
                {used}/{plan.listings}
              </span>
            </div>
            <Progress value={(used / plan.listings) * 100} tone={used >= plan.listings ? "brand" : "primary"} className="mt-2" />
            <p className="mt-2 text-xs text-muted-foreground">Each listing stays live for {plan.validityDays} days</p>
          </div>
          <div className="border-b p-5 lg:border-r lg:border-b-0">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Featured credits</span>
              <span className="font-semibold tabular-nums">
                {credits}/{plan.featuredCredits}
              </span>
            </div>
            <Progress value={plan.featuredCredits ? (credits / plan.featuredCredits) * 100 : 0} tone="brand" className="mt-2" />
            <p className="mt-2 text-xs text-muted-foreground">Granted with each billing term</p>
          </div>
          <div className="flex items-center p-5">
            {plan.monthly > 0 ? (
              <Toggle
                checked={s.subscription.autoRenew}
                onChange={(v) => {
                  seller
                    .setAutoRenew(v)
                    .then(() => toast.add({ title: v ? "Auto-renew on" : "Auto-renew off", description: v ? "Preference saved. Automatic charging isn't set up yet." : "Your plan ends on the expiry date.", type: "info" }))
                    .catch(toastError)
                }}
                label="Auto-renew"
                description="Preference only for now"
              />
            ) : (
              <button type="button" onClick={() => setParams({ tab: "plans" })} className={btn.brand}>
                Upgrade
              </button>
            )}
          </div>
        </div>
      </Card>

      <Tabs
        value={tab}
        onChange={(v) => setParams({ tab: v })}
        items={[
          { value: "plans", label: "Subscription plans" },
          { value: "boosts", label: "Boost listings" },
          { value: "billing", label: "Payments & invoices", count: s.overview.invoices },
        ]}
        className="mb-6"
      />

      {tab === "plans" && <PlansTab cycle={cycle} setCycle={setCycle} currentId={plan.id} onBuy={setOrder} />}
      {tab === "boosts" && <BoostsTab onBuy={setOrder} />}
      {tab === "billing" && <BillingTab user={s.user!} />}

      <CheckoutDialog key={order?.description ?? "closed"} order={order} onClose={() => setOrder(null)} onPaid={() => setParams({ tab: "billing" })} />
    </>
  )
}

function PlansTab({ cycle, setCycle, currentId, onBuy }: { cycle: BillingCycle; setCycle: (c: BillingCycle) => void; currentId: string; onBuy: (o: Order) => void }) {
  const { plans } = useSeller()
  const sample = plans.find((p) => p.monthly > 0)
  const discount = (c: BillingCycle) => (sample ? Math.round((1 - sample.prices[c] / (sample.monthly * CYCLE_MONTHS[c])) * 100) : 0)
  return (
    <>
      <div className="mb-6 flex justify-center">
        <div className="inline-flex rounded-full border bg-card p-1">
          {CYCLES.map((c) => (
            <button key={c.v} type="button" onClick={() => setCycle(c.v)} aria-pressed={cycle === c.v} className={cn("flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-semibold transition", cycle === c.v ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground hover:text-foreground")}>
              {c.label}
              {discount(c.v) > 0 && (
                <span className={cn("rounded-full px-1.5 text-[0.65rem] font-bold", cycle === c.v ? "bg-brand text-white" : "bg-success-soft text-success")}>
                  −{discount(c.v)}%
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {plans.map((p) => (
          <PlanCard key={p.id} plan={p} cycle={cycle} current={p.id === currentId} onBuy={onBuy} />
        ))}
      </div>

      <Card className="mt-8 overflow-x-auto">
        <table className="w-full min-w-[44rem] text-sm">
          <thead>
            <tr className="border-b">
              <th className="px-5 py-4 text-left font-heading text-base">Compare plans</th>
              {plans.map((p) => (
                <th key={p.id} className={cn("px-3 py-4 text-center font-semibold", p.popular && "text-brand")}>
                  {p.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {([
              ["Active listings", (p: Plan) => p.listings],
              ["Listing validity", (p: Plan) => `${p.validityDays} days`],
              ["Featured boosts / month", (p: Plan) => p.featuredCredits || "—"],
              ["Instant SMS & WhatsApp lead alerts", (p: Plan) => p.monthly > 0],
              ["Lead CRM & follow-up reminders", (p: Plan) => p.monthly > 0],
              ["Verified seller badge", (p: Plan) => p.monthly > 0],
              ["Projects & inventory", (p: Plan) => p.monthly >= 6999],
              ["Priority listing approval", (p: Plan) => p.monthly >= 6999],
              ["Relationship manager", (p: Plan) => p.monthly >= 6999],
              ["Homepage project showcase", (p: Plan) => p.monthly >= 17999],
              ["API & CRM integration", (p: Plan) => p.monthly >= 17999],
            ] as const).map(([label, fn]) => (
              <tr key={label}>
                <td className="px-5 py-3 text-muted-foreground">{label}</td>
                {plans.map((p) => {
                  const v = fn(p)
                  return (
                    <td key={p.id} className="px-3 py-3 text-center">
                      {v === true ? <TbCheck className="mx-auto size-4 text-success" /> : v === false ? <TbX className="mx-auto size-4 text-muted-foreground/40" /> : <span className="font-medium">{v}</span>}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  )
}

function PlanCard({ plan, cycle, current, onBuy }: { plan: Plan; cycle: BillingCycle; current: boolean; onBuy: (o: Order) => void }) {
  const total = plan.prices[cycle]
  const perMonth = Math.round(total / CYCLE_MONTHS[cycle])
  return (
    <div className={cn("relative flex flex-col rounded-2xl border bg-card p-6", plan.popular ? "border-2 border-brand shadow-lg shadow-brand/10" : "", current && "ring-2 ring-primary")}>
      {plan.popular && <span className="absolute -top-3 left-6 rounded-full bg-brand px-3 py-0.5 text-xs font-bold text-white">Most popular</span>}
      <p className="font-heading text-lg font-bold">{plan.name}</p>
      <p className="text-sm text-muted-foreground">{plan.tagline}</p>
      <div className="mt-5">
        {plan.monthly ? (
          <>
            <p className="font-heading text-3xl font-extrabold">
              {formatRupees(perMonth)}
              <span className="text-sm font-medium text-muted-foreground">/month</span>
            </p>
            <p className="text-xs text-muted-foreground">
              {formatRupees(total)} billed {cycle === "monthly" ? "monthly" : cycle === "quarterly" ? "every 3 months" : "yearly"} + 18% GST
            </p>
          </>
        ) : (
          <>
            <p className="font-heading text-3xl font-extrabold">Free</p>
            <p className="text-xs text-muted-foreground">No card needed</p>
          </>
        )}
      </div>
      <ul className="mt-5 flex-1 space-y-2.5 text-sm">
        {plan.features.map((f) => (
          <li key={f} className="flex gap-2">
            <TbCheck className="mt-0.5 size-4 shrink-0 text-success" />
            {f}
          </li>
        ))}
      </ul>
      {current ? (
        <span className={cn(btn.outline, "mt-6 pointer-events-none border-primary text-primary dark:text-foreground")}>
          <TbRosetteDiscountCheck /> Current plan
        </span>
      ) : plan.monthly === 0 ? (
        <span className={cn(btn.ghost, "mt-6 pointer-events-none")}>Included</span>
      ) : (
        <button
          type="button"
          onClick={() => onBuy({ description: `${plan.name} plan · ${CYCLES.find((c) => c.v === cycle)!.label}`, amount: total, purchase: { kind: "plan", planId: plan.id, cycle } })}
          className={cn(plan.popular ? btn.brand : btn.primary, "mt-6")}
        >
          Choose {plan.name}
        </button>
      )}
    </div>
  )
}

function BoostsTab({ onBuy }: { onBuy: (o: Order) => void }) {
  const s = useSeller()
  const [params] = useSearchParams()
  const [q, setQ] = useState("")
  const search = useDebounced(q.trim())
  // Live listings only, searched and paged on the server.
  const live = useCursorList<Listing>("/seller/listings", { status: "published", q: search }, { topic: "listings", keep: (l) => l.status === "published" })
  const [picked, setPicked] = useState<Listing | null>(null)
  // A listing sent from elsewhere (?listing=) may not be on the first page.
  const linked = useRecord<Listing>(params.get("listing") ? `/seller/listings/${params.get("listing")}` : null, "listings").data
  const [type, setType] = useState<PromotionType>((params.get("boost") as PromotionType) || "premium")
  const listing = picked ?? (linked?.status === "published" ? linked : null) ?? live.items[0] ?? null
  const listingId = listing?.id ?? ""
  const pack = s.boosts.find((b) => b.type === type)
  const none = s.overview.listings.byStatus.published === 0 && !live.items.length && !live.loading

  if (none || !pack) {
    return (
      <EmptyState
        icon={TbRocket}
        title="No live listings to boost"
        body="Boosts apply to live listings. Post a property or wait for review to finish."
        action={
          <Link to="/listings/new" className={btn.brand}>
            Post property
          </Link>
        }
      />
    )
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
      <div className="space-y-6">
        <Card>
          <CardHeader title="1. Choose a listing" />
          <div className="border-b px-5 py-3">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search live listings by title, ID or locality" className="field" aria-label="Search live listings" />
          </div>
          <ul className="max-h-80 divide-y overflow-y-auto">
            {listing && !live.items.some((l) => l.id === listing.id) && (
              <li>
                <label className="flex cursor-pointer items-center gap-3 bg-primary/5 px-5 py-3">
                  <input type="radio" name="boost-listing" checked readOnly className="accent-[var(--primary)]" />
                  <PropertyImage src={listing.images[0]} alt="" className="size-11 shrink-0 rounded-md" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{listing.title}</span>
                    <span className="text-xs text-muted-foreground">{listing.code}</span>
                  </span>
                </label>
              </li>
            )}
            {live.items.map((l) => (
              <li key={l.id}>
                <label className={cn("flex cursor-pointer items-center gap-3 px-5 py-3", listingId === l.id && "bg-primary/5")}>
                  <input type="radio" name="boost-listing" checked={listingId === l.id} onChange={() => setPicked(l)} className="accent-[var(--primary)]" />
                  <PropertyImage src={l.images[0]} alt="" className="size-11 shrink-0 rounded-md" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{l.title}</span>
                    <span className="text-xs text-muted-foreground">
                      {l.code} · {l.stats.views.toLocaleString("en-IN")} views
                    </span>
                  </span>
                  {l.promotion && daysUntil(l.promotion.until) > 0 && (
                    <span className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-semibold text-brand">
                      {PROMOTION_LABELS[l.promotion.type]} · {daysUntil(l.promotion.until)}d left
                    </span>
                  )}
                </label>
              </li>
            ))}
            {!live.items.length && (live.loading || live.error) && (
              <li>
                <ListNotice list={live} />
              </li>
            )}
            {!live.items.length && !live.loading && !live.error && <li className="px-5 py-6 text-center text-sm text-muted-foreground">No live listings match “{q}”.</li>}
            <li>
              <LoadMore list={live} />
            </li>
          </ul>
        </Card>
        <Card>
          <CardHeader title="2. Choose a boost" />
          <div className="grid gap-3 p-5 sm:grid-cols-3">
            {s.boosts.map((b) => (
              <button
                key={b.type}
                type="button"
                aria-pressed={type === b.type}
                onClick={() => setType(b.type)}
                className={cn("flex flex-col rounded-xl border-2 p-4 text-left transition", type === b.type ? "border-brand bg-brand-soft/50" : "hover:border-foreground/25")}
              >
                <span className="flex items-center gap-1.5 font-bold">
                  <TbSparkles className="size-4 text-brand" /> {b.name}
                </span>
                <span className="mt-1 font-heading text-xl font-bold">{formatRupees(b.price)}</span>
                <span className="text-xs text-muted-foreground">
                  {b.days} days · {b.reach}
                </span>
                <ul className="mt-3 space-y-1 text-xs text-muted-foreground">
                  {b.perks.map((p) => (
                    <li key={p} className="flex gap-1.5">
                      <TbCheck className="mt-0.5 size-3.5 shrink-0 text-success" /> {p}
                    </li>
                  ))}
                </ul>
              </button>
            ))}
          </div>
        </Card>
      </div>
      <Card className="h-fit lg:sticky lg:top-24">
        <CardHeader title="Summary" />
        <div className="space-y-3 p-5 text-sm">
          <div className="flex justify-between gap-3">
            <span className="text-muted-foreground">Listing</span>
            <span className="truncate text-right font-medium">{listing?.title}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Boost</span>
            <span className="font-medium">
              {pack.name} · {pack.days} days
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Starts</span>
            <span className="font-medium">Immediately after payment</span>
          </div>
          <div className="flex justify-between border-t pt-3 font-semibold">
            <span>Price</span>
            <span>{formatRupees(pack.price)} + GST</span>
          </div>
          <button
            type="button"
            disabled={!listing}
            onClick={() => onBuy({ description: `${pack.name} boost · ${listing!.code} · ${pack.days} days`, amount: pack.price, purchase: { kind: "boost", listingId: listing!.id, type } })}
            className={cn(btn.brand, "mt-2 w-full")}
          >
            <TbRocket /> Continue to payment
          </button>
        </div>
      </Card>
    </div>
  )
}

function BillingTab({ user }: { user: SellerProfile }) {
  const list = useCursorList<Invoice>("/seller/billing/invoices", {}, { topic: "invoices" })
  const invoices = list.items
  if (!invoices.length && (list.loading || list.error)) return <ListNotice list={list} />
  if (!invoices.length) {
    return <EmptyState icon={TbReceipt} title="No payments yet" body="Invoices for plans and boosts appear here, ready to download for GST filing." />
  }
  return (
    <Card className="overflow-x-auto">
      <table className="w-full min-w-[48rem] text-sm">
        <thead>
          <tr className="border-b text-left text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            <th className="px-5 py-3">Date</th>
            <th className="px-3 py-3">Description</th>
            <th className="px-3 py-3">Invoice no.</th>
            <th className="px-3 py-3">Paid via</th>
            <th className="px-3 py-3 text-right">Amount</th>
            <th className="px-3 py-3">Status</th>
            <th className="px-5 py-3" />
          </tr>
        </thead>
        <tbody className="divide-y">
          {invoices.map((inv) => {
            const total = inv.amount - inv.discount + inv.gst
            return (
              <tr key={inv.id}>
                <td className="px-5 py-3 whitespace-nowrap">{formatDate(inv.date)}</td>
                <td className="px-3 py-3">{inv.description}</td>
                <td className="px-3 py-3 font-mono text-xs">{inv.number}</td>
                <td className="px-3 py-3 text-muted-foreground">{METHOD_LABELS[inv.method] ?? inv.method}</td>
                <td className="px-3 py-3 text-right font-semibold tabular-nums">{formatRupees(total)}</td>
                <td className="px-3 py-3">
                  <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold capitalize", inv.status === "paid" ? "bg-success-soft text-success" : inv.status === "failed" ? "bg-destructive/10 text-destructive" : "bg-muted")}>
                    {inv.status}
                  </span>
                </td>
                <td className="px-5 py-3 text-right">
                  {inv.status === "paid" && (
                    <button type="button" onClick={() => printInvoice(inv, user)} className={cn(btn.outline, btn.sm)}>
                      <TbDownload /> Invoice
                    </button>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <LoadMore list={list} className="border-t" />
    </Card>
  )
}

/** Opens a printable GST invoice; the browser's "Save as PDF" produces the file. */
function printInvoice(inv: Invoice, user: SellerProfile) {
  const taxable = inv.amount - inv.discount
  // Test checkout payments must never read as real tax documents.
  const test = inv.paymentRef.startsWith("TEST")
  const w = window.open("", "_blank", "width=820,height=900")
  if (!w) return toast.add({ title: "Allow pop-ups to download invoices", type: "warning" })
  const esc = (v: string) => v.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!)
  w.document.write(`<!doctype html><html><head><title>${esc(inv.number)}</title><style>
    body{font:14px/1.5 system-ui,sans-serif;color:#1b2340;margin:48px}
    h1{font-size:22px;margin:0}table{width:100%;border-collapse:collapse;margin-top:24px}
    td,th{padding:10px;border-bottom:1px solid #e3e6ee;text-align:left}th{background:#f4f6fa;font-size:12px;text-transform:uppercase;color:#596080}
    .r{text-align:right}.muted{color:#596080}.top{display:flex;justify-content:space-between}.tot td{font-weight:700;font-size:16px;border:0}
    .brand{color:#e8731b;font-weight:800;letter-spacing:.02em}
  </style></head><body>
    <div class="top"><div><p class="brand">NOETIQ EXCHANGE</p><h1>${test ? "TEST INVOICE — not a tax document" : "Tax invoice"}</h1><p class="muted">${esc(inv.number)} · ${formatDate(inv.date)}</p></div>
    <div class="r muted">NOETIQ Exchange Pvt. Ltd.<br/>T-Hub, Raidurgam, Hyderabad 500032<br/>GSTIN 36AAHCN0000X1Z0</div></div>
    <p style="margin-top:24px"><b>Billed to</b><br/>${esc(user.company ?? user.name)}<br/>${esc(user.address ?? user.city)}${user.gstin ? `<br/>GSTIN ${esc(user.gstin)}` : ""}</p>
    <table><tr><th>Description</th><th>SAC</th><th class="r">Amount</th></tr>
    <tr><td>${esc(inv.description)}</td><td>998365</td><td class="r">${formatRupees(inv.amount)}</td></tr>
    ${inv.discount ? `<tr><td>Discount</td><td></td><td class="r">− ${formatRupees(inv.discount)}</td></tr>` : ""}
    <tr><td>Taxable value</td><td></td><td class="r">${formatRupees(taxable)}</td></tr>
    ${inv.igst
      ? `<tr><td>IGST 18%</td><td></td><td class="r">${formatRupees(inv.igst)}</td></tr>`
      : `<tr><td>CGST 9%</td><td></td><td class="r">${formatRupees(inv.cgst)}</td></tr>
    <tr><td>SGST 9%</td><td></td><td class="r">${formatRupees(inv.sgst)}</td></tr>`}
    <tr class="tot"><td>Total paid</td><td></td><td class="r">${formatRupees(taxable + inv.gst)}</td></tr></table>
    <p class="muted" style="margin-top:32px">Paid via ${esc(METHOD_LABELS[inv.method] ?? inv.method)} · Ref ${esc(inv.paymentRef)}<br/>This is a computer-generated invoice and needs no signature.</p>
    <script>window.onload=()=>window.print()</script></body></html>`)
  w.document.close()
}

function CheckoutDialog({ order, onClose, onPaid }: { order: Order | null; onClose: () => void; onPaid: () => void }) {
  const { paymentsMode } = useSeller()
  const [code, setCode] = useState("")
  const [quote, setQuote] = useState<Quote | null>(null)
  const [couponErr, setCouponErr] = useState("")
  const [error, setError] = useState("")
  const [method, setMethod] = useState<PaymentMethod>("upi")
  const [stage, setStage] = useState<"review" | "paying" | "done">("review")
  const [invoiceNo, setInvoiceNo] = useState("")

  const purchase = order?.purchase
  useEffect(() => {
    if (purchase) seller.quote(purchase).then(setQuote, (e) => setError(errorMessage(e)))
  }, [purchase])

  const close = () => {
    setStage("review")
    setQuote(null)
    setCode("")
    setCouponErr("")
    setError("")
    onClose()
  }

  if (!order) return <Modal open={false} onClose={close} title="" />
  const coupon = quote?.coupon
  const discount = quote?.discount ?? 0

  async function applyCoupon(value?: string) {
    try {
      setQuote(await seller.quote(order!.purchase, value))
      setCouponErr("")
      if (value) toast.add({ title: "Coupon applied", type: "success", timeout: 1800 })
      else setCode("")
    } catch (e) {
      setCouponErr(errorMessage(e))
    }
  }

  async function pay() {
    setStage("paying")
    setError("")
    try {
      const paid = await seller.checkout(order!.purchase, coupon?.code, method)
      setInvoiceNo(paid.invoiceNumber)
      setStage("done")
    } catch (e) {
      setError(errorMessage(e))
      setStage("review")
    }
  }

  return (
    <Modal open onClose={stage === "paying" ? () => {} : close} title={stage === "done" ? "Payment successful" : "Checkout"} className="sm:max-w-md">
      {stage === "done" ? (
        <div className="flex flex-col items-center py-4 text-center">
          <span className="flex size-16 items-center justify-center rounded-full bg-success-soft">
            <TbCircleCheck className="size-8 text-success" />
          </span>
          <p className="mt-4 text-lg font-bold">{formatRupees(quote?.total ?? 0)} paid</p>
          <p className="mt-1 text-sm text-muted-foreground">{order.description}</p>
          <p className="mt-1 text-xs text-muted-foreground">Invoice {invoiceNo} is under Payments & invoices.</p>
          <div className="mt-6 flex gap-2">
            <button
              type="button"
              className={btn.outline}
              onClick={() => {
                close()
                onPaid()
              }}
            >
              View invoice
            </button>
            <button type="button" className={btn.primary} onClick={close}>
              Done
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="space-y-2 rounded-xl border p-4 text-sm">
            <div className="flex justify-between gap-3">
              <span>{order.description}</span>
              <span className="font-medium tabular-nums">{formatRupees(order.amount)}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-success">
                <span className="flex items-center gap-1">
                  <TbTicket className="size-4" /> {coupon?.code} · {coupon?.label}
                </span>
                <span className="tabular-nums">− {formatRupees(discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-muted-foreground">
              <span>GST (18%)</span>
              <span className="tabular-nums">{quote ? formatRupees(quote.gst) : "…"}</span>
            </div>
            <div className="flex justify-between border-t pt-2 text-base font-bold">
              <span>Total</span>
              <span className="tabular-nums">{quote ? formatRupees(quote.total) : "…"}</span>
            </div>
          </div>

          {!coupon ? (
            <div>
              <div className="flex gap-2">
                <input
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value.toUpperCase())
                    setCouponErr("")
                  }}
                  placeholder="Coupon code"
                  className="field"
                  aria-label="Coupon code"
                />
                <button
                  type="button"
                  className={btn.outline}
                  onClick={() => void applyCoupon(code)}
                  disabled={!code}
                >
                  Apply
                </button>
              </div>
              {couponErr && <p className="mt-1 text-xs font-medium text-destructive">{couponErr}</p>}
            </div>
          ) : (
            <button type="button" onClick={() => void applyCoupon()} className="text-xs font-semibold text-muted-foreground hover:text-foreground">
              Remove coupon
            </button>
          )}

          <fieldset>
            <legend className="mb-2 text-sm font-medium">Pay with</legend>
            <div className="grid grid-cols-3 gap-2">
              {([
                ["upi", "UPI", TbDeviceMobile],
                ["card", "Card", TbCreditCard],
                ["netbanking", "Netbanking", TbBuildingBank],
              ] as const).map(([v, label, Icon]) => (
                <button key={v} type="button" aria-pressed={method === v} onClick={() => setMethod(v)} className={cn("flex flex-col items-center gap-1 rounded-lg border-2 py-3 text-xs font-semibold", method === v ? "border-primary bg-primary/5" : "hover:border-foreground/25")}>
                  <Icon className="size-5" />
                  {label}
                </button>
              ))}
            </div>
          </fieldset>

          {error && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {error}
            </p>
          )}
          <button type="button" onClick={() => void pay()} disabled={stage === "paying" || !quote || paymentsMode !== "test"} className={cn(btn.brand, "h-11 w-full")}>
            {stage === "paying" ? (
              <>
                <TbLoader2 className="animate-spin" /> Processing payment…
              </>
            ) : (
              <>
                <TbLock /> Pay {quote ? formatRupees(quote.total) : ""}
              </>
            )}
          </button>
          <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
            <TbBuilding className="size-3.5" />
            {paymentsMode === "test" ? "Test checkout: no money is charged" : "Online payments aren't available yet"}
          </p>
        </div>
      )}
    </Modal>
  )
}
