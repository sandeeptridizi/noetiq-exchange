import { useState } from "react"
import {
  TbBan,
  TbCalendarPlus,
  TbCheck,
  TbCopy,
  TbPencil,
  TbPlus,
  TbRefresh,
  TbTicket,
  TbTrash,
  TbX,
} from "react-icons/tb"

import { ActionMenu } from "@/components/action-menu"
import { SubscriptionBadge } from "@/components/badges"
import { Modal } from "@/components/modal"
import {
  btn,
  Card,
  Chip,
  Field,
  FilterSelect,
  Identity,
  MiniStat,
  PageHeader,
  CursorPagination,
  Progress,
  SearchInput,
  StatusPill,
  Switch,
  Table,
  TableEmpty,
  TableLoading,
  Tabs,
  Toolbar,
} from "@/components/shared"
import { toast } from "@/components/ui/toast"
import { CYCLE_LABELS, daysUntil, formatDate, formatINR, formatRupees, PLAN_TYPE_LABELS, SELLER_TYPE_LABELS, SUBSCRIPTION_STATUS_LABELS, toDateInput, refOf } from "@/lib/format"
import { useApi, useCursorTable, useDebounced, withQuery, type CursorPage } from "@/lib/lists"
import { admin, ahead, byId, uid, useAdmin } from "@/lib/store"
import type { BillingCycle, Coupon, Plan, PlanType, SellerType, SubscriptionRow, SubscriptionStatus, SubscriptionSummary } from "@/lib/types"
import { cn } from "@/lib/utils"

type Tab = "plans" | "subscribers" | "coupons"

const useSummary = () => useApi<SubscriptionSummary>("/admin/subscriptions/summary", ["subscriptions", "coupons", "payments"]).data

export function SubscriptionsPage() {
  const s = useAdmin()
  const [tab, setTab] = useState<Tab>("plans")
  const [plan, setPlan] = useState<Plan | null>(null)
  const [coupon, setCoupon] = useState<Coupon | null>(null)
  const summary = useSummary()

  return (
    <>
      <PageHeader
        title="Plans & subscriptions"
        description="Seller plans, listing packages, featured/premium boosts and promotional coupons."
        actions={
          tab === "coupons" ? (
            <button type="button" className={btn.primary} onClick={() => setCoupon(blankCoupon())}>
              <TbTicket />
              New coupon
            </button>
          ) : (
            <button type="button" className={btn.primary} onClick={() => setPlan(blankPlan())}>
              <TbPlus />
              New plan
            </button>
          )
        }
      />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MiniStat label="Active subscriptions" value={summary?.active ?? "—"} />
        <MiniStat label="Monthly recurring revenue" value={summary ? formatINR(summary.mrr) : "—"} />
        <MiniStat label="Expiring in 15 days" value={summary?.expiring ?? "—"} />
        <MiniStat label="Auto-renew on" value={summary ? `${Math.round((summary.autoRenew / Math.max(1, summary.active)) * 100)}%` : "—"} />
      </div>
      <Tabs
        className="mb-6"
        value={tab}
        onChange={setTab}
        items={[
          { value: "plans", label: "Plans & packages", count: s.plans.length },
          { value: "subscribers", label: "Subscribers", count: summary?.total },
          { value: "coupons", label: "Coupons", count: summary?.coupons },
        ]}
      />
      {tab === "plans" && <Plans onEdit={setPlan} subscribers={summary?.byPlan} />}
      {tab === "subscribers" && <Subscribers />}
      {tab === "coupons" && <Coupons onEdit={setCoupon} />}
      {plan && <PlanModal value={plan} onClose={() => setPlan(null)} />}
      {coupon && <CouponModal value={coupon} onClose={() => setCoupon(null)} />}
    </>
  )
}

const blankPlan = (): Plan => ({
  id: uid("plan").toLowerCase(),
  name: "",
  type: "subscription",
  cycle: "quarterly",
  price: 0,
  listingLimit: 10,
  featuredCredits: 0,
  validityDays: 90,
  features: [],
  audience: ["owner", "broker", "developer"],
  active: true,
  highlight: false,
})

const blankCoupon = (): Coupon => ({
  id: uid("cp"),
  code: "",
  description: "",
  discountType: "percentage",
  value: 10,
  usageLimit: 100,
  used: 0,
  validFrom: new Date().toISOString(),
  validTo: ahead(30),
  planIds: [],
  active: true,
})

/** `subscribers` is the number of active subscriptions by plan id. */
function Plans({ onEdit, subscribers }: { onEdit: (p: Plan) => void; subscribers?: Record<string, number> }) {
  const s = useAdmin()
  const groups: PlanType[] = ["subscription", "listing_package", "promotion"]
  return (
    <div className="space-y-8">
      {groups.map((g) => (
        <section key={g}>
          <h2 className="mb-3 text-lg font-bold">{PLAN_TYPE_LABELS[g]}s</h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {s.plans
              .filter((p) => p.type === g)
              .map((p) => {
                const subs = subscribers ? (subscribers[p.id] ?? 0) : "—"
                return (
                  <Card key={p.id} className={cn("relative flex flex-col p-5", p.highlight && "border-brand ring-1 ring-brand/40", !p.active && "opacity-60")}>
                    {p.highlight && <span className="absolute -top-2.5 left-5 rounded-full bg-brand px-2 py-0.5 text-[0.65rem] font-bold text-white uppercase">Most popular</span>}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold">{p.name}</h3>
                        <p className="text-xs text-muted-foreground">
                          {CYCLE_LABELS[p.cycle]} · {p.validityDays} days
                        </p>
                      </div>
                      <Switch checked={p.active} onChange={(v) => admin.savePlan({ ...p, active: v })} label={`${p.name} active`} />
                    </div>
                    <p className="mt-3 font-heading text-2xl font-bold">
                      {p.price ? formatRupees(p.price) : "Free"}
                      <span className="text-sm font-normal text-muted-foreground"> + GST</span>
                    </p>
                    <ul className="mt-3 flex-1 space-y-1.5 text-sm">
                      {p.features.map((f) => (
                        <li key={f} className="flex gap-2">
                          <TbCheck className="mt-0.5 size-4 shrink-0 text-success" />
                          {f}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-3 text-xs text-muted-foreground">For: {p.audience.map((a) => SELLER_TYPE_LABELS[a]).join(", ")}</p>
                    <div className="mt-4 flex items-center justify-between border-t pt-3">
                      <span className="text-xs text-muted-foreground">{g === "subscription" ? `${subs} active subscribers` : "Purchased per use"}</span>
                      <button type="button" className={cn(btn.ghost, btn.sm)} onClick={() => onEdit(p)}>
                        <TbPencil />
                        Edit
                      </button>
                    </div>
                  </Card>
                )
              })}
          </div>
        </section>
      ))}
    </div>
  )
}

function Subscribers() {
  const s = useAdmin()
  const [status, setStatus] = useState<"all" | SubscriptionStatus>("all")
  const [planId, setPlanId] = useState("all")
  const [q, setQ] = useState("")
  const [extend, setExtend] = useState<SubscriptionRow | null>(null)
  const table = useCursorTable<SubscriptionRow>("subscriptions", "/admin/subscriptions", { status, plan: planId, q })

  return (
    <Card>
      <Toolbar>
        <SearchInput value={q} onChange={setQ} placeholder="Search seller or subscription ID" />
        <FilterSelect label="Status" value={status} onChange={setStatus} options={[{ value: "all", label: "Any status" }, ...Object.entries(SUBSCRIPTION_STATUS_LABELS).map(([v, l]) => ({ value: v as SubscriptionStatus, label: l }))]} />
        <FilterSelect label="Plan" value={planId} onChange={setPlanId} options={[{ value: "all", label: "All plans" }, ...s.plans.filter((p) => p.type === "subscription").map((p) => ({ value: p.id, label: p.name }))]} />
      </Toolbar>
      <Table
        head={
          <>
            <th>Seller</th>
            <th>Plan</th>
            <th>Listings used</th>
            <th>Started</th>
            <th>Expires</th>
            <th>Auto-renew</th>
            <th>Status</th>
            <th className="w-10" />
          </>
        }
      >
        {table.rows.map((x) => {
          const p = byId(s.plans, x.planId)
          const used = x.listingsUsed
          const days = daysUntil(x.expiresAt)
          return (
            <tr key={x.id}>
              <td className="min-w-56">
                <Identity name={x.seller?.name ?? "—"} sub={`${refOf(x)} · ${x.seller ? SELLER_TYPE_LABELS[x.seller.type] : ""}`} />
              </td>
              <td>
                <p className="font-medium">{p?.name}</p>
                <p className="text-xs text-muted-foreground">{formatRupees(x.amount)}</p>
              </td>
              <td className="min-w-32">
                <p className="text-xs tabular-nums">
                  {used}/{p?.listingLimit}
                </p>
                <Progress value={(used / Math.max(1, p?.listingLimit ?? 1)) * 100} tone={used >= (p?.listingLimit ?? 0) ? "brand" : "primary"} className="mt-1 h-1.5" />
              </td>
              <td className="text-xs whitespace-nowrap">{formatDate(x.startedAt)}</td>
              <td className="text-xs whitespace-nowrap">
                {formatDate(x.expiresAt)}
                <p className={cn(days <= 15 && days > 0 ? "font-semibold text-brand" : "text-muted-foreground")}>{days > 0 ? `${days} days left` : "Expired"}</p>
              </td>
              <td>
                <Switch checked={x.autoRenew} onChange={(v) => admin.updateSubscription(x.id, { autoRenew: v }, v ? "Enabled auto-renew" : "Disabled auto-renew")} label="Auto-renew" />
              </td>
              <td>
                <SubscriptionBadge status={x.status} />
              </td>
              <td>
                <ActionMenu
                  actions={[
                    { label: "Extend validity", icon: TbCalendarPlus, onSelect: () => setExtend(x) },
                    ...(x.status !== "active" ? [{ label: "Reactivate", icon: TbRefresh, onSelect: () => admin.updateSubscription(x.id, { status: "active", expiresAt: ahead(p?.validityDays ?? 30) }, "Reactivated subscription") }] : []),
                    ...(x.status === "active" ? [{ label: "Cancel subscription", icon: TbBan, danger: true, onSelect: () => admin.updateSubscription(x.id, { status: "cancelled", autoRenew: false }, "Cancelled subscription") }] : []),
                  ]}
                />
              </td>
            </tr>
          )
        })}
        {table.loading && <TableLoading cols={8} />}
        {!table.loading && table.rows.length === 0 && <TableEmpty cols={8} />}
      </Table>
      <CursorPagination table={table} />
      <Modal open={!!extend} onClose={() => setExtend(null)} title="Extend subscription" description="Complimentary extension. Logged in the audit trail.">
        <div className="grid grid-cols-3 gap-2">
          {[7, 30, 90].map((d) => (
            <button
              key={d}
              type="button"
              className={cn(btn.outline, "h-16 flex-col gap-0")}
              onClick={() => {
                const sub = extend!
                const base = Math.max(Date.now(), new Date(sub.expiresAt).getTime())
                admin.updateSubscription(sub.id, { status: "active", expiresAt: new Date(base + d * 86_400_000).toISOString() }, `Extended ${d} days`)
                setExtend(null)
                toast.add({ title: `Extended by ${d} days`, type: "success", timeout: 1800 })
              }}
            >
              <span className="font-heading text-lg font-bold">+{d}</span>
              <span className="text-xs font-normal text-muted-foreground">days</span>
            </button>
          ))}
        </div>
      </Modal>
    </Card>
  )
}

function Coupons({ onEdit }: { onEdit: (c: Coupon) => void }) {
  const s = useAdmin()
  const table = useCursorTable<Coupon>("coupons", "/admin/coupons")
  return (
    <Card>
      <Table
        head={
          <>
            <th>Code</th>
            <th>Discount</th>
            <th>Applies to</th>
            <th>Usage</th>
            <th>Validity</th>
            <th>Status</th>
            <th className="w-10" />
          </>
        }
      >
        {table.rows.map((c) => {
          // An empty end date means open-ended; a zero limit means unlimited.
          const expired = Boolean(c.validTo) && new Date(c.validTo) < new Date()
          const exhausted = c.usageLimit > 0 && c.used >= c.usageLimit
          return (
            <tr key={c.id}>
              <td className="min-w-52">
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 rounded-md border border-dashed border-primary/40 bg-primary/5 px-2 py-0.5 font-mono text-sm font-bold text-primary dark:text-foreground"
                  onClick={() => {
                    navigator.clipboard?.writeText(c.code)
                    toast.add({ title: `${c.code} copied`, type: "info", timeout: 1200 })
                  }}
                >
                  {c.code}
                  <TbCopy className="size-3" />
                </button>
                <p className="mt-1 text-xs text-muted-foreground">{c.description}</p>
              </td>
              <td className="font-semibold whitespace-nowrap">
                {c.discountType === "percentage" ? `${c.value}%` : formatRupees(c.value)}
                {c.maxDiscount && <p className="text-xs font-normal text-muted-foreground">max {formatRupees(c.maxDiscount)}</p>}
              </td>
              <td className="max-w-48 text-xs">{c.planIds.length ? c.planIds.map((id) => byId(s.plans, id)?.name).join(", ") : "All plans"}</td>
              <td className="min-w-28">
                <p className="text-xs tabular-nums">
                  {c.usageLimit ? `${c.used}/${c.usageLimit}` : `${c.used} used · no limit`}
                </p>
                {c.usageLimit > 0 && <Progress value={(c.used / c.usageLimit) * 100} className="mt-1 h-1.5" />}
              </td>
              <td className="text-xs whitespace-nowrap">
                {formatDate(c.validFrom, { day: "numeric", month: "short" })} – {c.validTo ? formatDate(c.validTo, { day: "numeric", month: "short", year: "numeric" }) : "no end date"}
              </td>
              <td>
                {expired ? (
                  <StatusPill tone="muted">Expired</StatusPill>
                ) : exhausted ? (
                  <StatusPill tone="brand">Used up</StatusPill>
                ) : (
                  <Switch checked={c.active} onChange={(v) => admin.saveCoupon({ ...c, active: v })} label={`${c.code} active`} />
                )}
              </td>
              <td>
                <ActionMenu
                  actions={[
                    { label: "Edit", icon: TbPencil, onSelect: () => onEdit(c) },
                    { label: "Delete", icon: TbTrash, danger: true, onSelect: () => admin.deleteCoupon(c.id) },
                  ]}
                />
              </td>
            </tr>
          )
        })}
        {table.loading && <TableLoading cols={7} />}
        {!table.loading && table.rows.length === 0 && <TableEmpty cols={7} text="No coupons yet." />}
      </Table>
      {(table.hasPrev || table.hasNext) && <CursorPagination table={table} />}
    </Card>
  )
}

function PlanModal({ value, onClose }: { value: Plan; onClose: () => void }) {
  const s = useAdmin()
  const [f, setF] = useState(value)
  const [feature, setFeature] = useState("")
  const isNew = !s.plans.some((p) => p.id === value.id)
  const num = (k: keyof Plan) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: Math.max(0, Number(e.target.value)) })
  const toggleAudience = (a: SellerType) => setF({ ...f, audience: f.audience.includes(a) ? f.audience.filter((x) => x !== a) : [...f.audience, a] })

  return (
    <Modal
      open
      onClose={onClose}
      title={isNew ? "New plan" : `Edit ${value.name}`}
      description="Price changes apply to new purchases and renewals, not to running subscriptions."
      className="sm:max-w-2xl"
      footer={
        <>
          <button type="button" className={btn.outline} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={btn.primary}
            disabled={!f.name.trim() || f.audience.length === 0}
            onClick={() => {
              void admin.savePlan(f).then((saved) => {
                if (!saved) return
                toast.add({ title: "Plan saved", type: "success", timeout: 1800 })
                onClose()
              })
            }}
          >
            Save plan
          </button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Plan name" htmlFor="pl-name" required>
          <input id="pl-name" className="field" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </Field>
        <Field label="Type" htmlFor="pl-type">
          <select id="pl-type" className="field" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as PlanType, cycle: e.target.value === "subscription" ? f.cycle : "one_time" })}>
            {Object.entries(PLAN_TYPE_LABELS).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Price (₹, before GST)" htmlFor="pl-price">
          <input id="pl-price" type="number" min={0} className="field" value={f.price} onChange={num("price")} />
        </Field>
        <Field label="Billing cycle" htmlFor="pl-cycle">
          <select id="pl-cycle" className="field" value={f.cycle} onChange={(e) => setF({ ...f, cycle: e.target.value as BillingCycle })} disabled={f.type !== "subscription"}>
            {Object.entries(CYCLE_LABELS).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Listing limit" htmlFor="pl-limit">
          <input id="pl-limit" type="number" min={0} className="field" value={f.listingLimit} onChange={num("listingLimit")} />
        </Field>
        <Field label="Featured credits" htmlFor="pl-feat">
          <input id="pl-feat" type="number" min={0} className="field" value={f.featuredCredits} onChange={num("featuredCredits")} />
        </Field>
        <Field label="Validity (days)" htmlFor="pl-valid">
          <input id="pl-valid" type="number" min={1} className="field" value={f.validityDays} onChange={num("validityDays")} />
        </Field>
        <div className="space-y-1.5">
          <p className="text-sm font-medium">Available to</p>
          <div className="flex flex-wrap gap-1.5">
            {(["owner", "broker", "developer"] as const).map((a) => (
              <Chip key={a} selected={f.audience.includes(a)} onClick={() => toggleAudience(a)}>
                {SELLER_TYPE_LABELS[a]}
              </Chip>
            ))}
          </div>
        </div>
        <Field label="Features shown on pricing page" htmlFor="pl-feature" className="sm:col-span-2">
          <div className="flex gap-2">
            <input
              id="pl-feature"
              className="field"
              value={feature}
              onChange={(e) => setFeature(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && feature.trim()) {
                  e.preventDefault()
                  setF({ ...f, features: [...f.features, feature.trim()] })
                  setFeature("")
                }
              }}
              placeholder="Type a feature and press Enter"
            />
          </div>
          <ul className="mt-2 space-y-1">
            {f.features.map((x, i) => (
              <li key={i} className="flex items-center justify-between rounded-md bg-muted/60 px-2.5 py-1 text-sm">
                {x}
                <button type="button" aria-label={`Remove ${x}`} onClick={() => setF({ ...f, features: f.features.filter((_, j) => j !== i) })} className="text-muted-foreground hover:text-destructive">
                  <TbX className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </Field>
        <div className="flex items-center justify-between rounded-lg border p-3 sm:col-span-2">
          <span className="text-sm">
            <span className="block font-medium">Highlight as "Most popular"</span>
            <span className="text-xs text-muted-foreground">Adds an orange badge on the public pricing page.</span>
          </span>
          <Switch checked={f.highlight} onChange={(v) => setF({ ...f, highlight: v })} label="Highlight" />
        </div>
      </div>
    </Modal>
  )
}

function CouponModal({ value, onClose }: { value: Coupon; onClose: () => void }) {
  const s = useAdmin()
  const [f, setF] = useState(value)
  // A stored coupon always has a code; a new one starts blank.
  const isNew = !value.code
  // Codes are unique: look the typed code up as it settles.
  const code = useDebounced(f.code, 300)
  const sameCode = useApi<CursorPage<Coupon>>(/^[A-Z0-9]{4,16}$/.test(code) ? withQuery("/admin/coupons", { q: code, limit: 5 }) : null).data
  const dup = code === f.code && !!sameCode?.items.some((c) => c.code === f.code && c.id !== f.id)
  const valid = /^[A-Z0-9]{4,16}$/.test(f.code) && !dup && f.value > 0 && (f.discountType === "flat" || f.value <= 100) && (!f.validTo || f.validTo > f.validFrom)

  return (
    <Modal
      open
      onClose={onClose}
      title={isNew ? "New coupon" : `Edit ${value.code}`}
      className="sm:max-w-xl"
      footer={
        <>
          <button type="button" className={btn.outline} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={btn.primary}
            disabled={!valid}
            onClick={() => {
              void admin.saveCoupon(f).then((saved) => {
                if (!saved) return
                toast.add({ title: `Coupon ${f.code} saved`, type: "success", timeout: 1800 })
                onClose()
              })
            }}
          >
            Save coupon
          </button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Code" htmlFor="cp-code" required hint="4–16 letters or digits" error={dup ? "This code already exists" : undefined}>
          <input id="cp-code" className="field font-mono uppercase" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") })} />
        </Field>
        <Field label="Discount type" htmlFor="cp-type">
          <select id="cp-type" className="field" value={f.discountType} onChange={(e) => setF({ ...f, discountType: e.target.value as Coupon["discountType"] })}>
            <option value="percentage">Percentage</option>
            <option value="flat">Flat amount (₹)</option>
          </select>
        </Field>
        <Field label={f.discountType === "percentage" ? "Discount (%)" : "Discount (₹)"} htmlFor="cp-val">
          <input id="cp-val" type="number" min={1} max={f.discountType === "percentage" ? 100 : undefined} className="field" value={f.value} onChange={(e) => setF({ ...f, value: Number(e.target.value) })} />
        </Field>
        <Field label="Max discount (₹)" htmlFor="cp-max" hint="Optional cap for % coupons">
          <input
            id="cp-max"
            type="number"
            min={0}
            className="field"
            disabled={f.discountType === "flat"}
            value={f.maxDiscount ?? ""}
            onChange={(e) => setF({ ...f, maxDiscount: e.target.value ? Number(e.target.value) : undefined })}
          />
        </Field>
        <Field label="Valid from" htmlFor="cp-from">
          <input id="cp-from" type="date" className="field" value={toDateInput(f.validFrom)} onChange={(e) => setF({ ...f, validFrom: new Date(e.target.value).toISOString() })} />
        </Field>
        <Field label="Valid to" htmlFor="cp-to">
          <input id="cp-to" type="date" className="field" value={f.validTo ? toDateInput(f.validTo) : ""} onChange={(e) => setF({ ...f, validTo: e.target.value ? new Date(e.target.value + "T23:59:59").toISOString() : "" })} />
        </Field>
        <Field label="Total usage limit" htmlFor="cp-limit" hint="0 for unlimited">
          <input id="cp-limit" type="number" min={0} className="field" value={f.usageLimit} onChange={(e) => setF({ ...f, usageLimit: Number(e.target.value) })} />
        </Field>
        <Field label="Description" htmlFor="cp-desc">
          <input id="cp-desc" className="field" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        </Field>
        <div className="space-y-1.5 sm:col-span-2">
          <p className="text-sm font-medium">Applies to plans</p>
          <div className="flex flex-wrap gap-1.5">
            {s.plans
              .filter((p) => p.price > 0)
              .map((p) => (
                <Chip key={p.id} selected={f.planIds.includes(p.id)} onClick={() => setF({ ...f, planIds: f.planIds.includes(p.id) ? f.planIds.filter((x) => x !== p.id) : [...f.planIds, p.id] })}>
                  {p.name}
                </Chip>
              ))}
          </div>
          <p className="text-xs text-muted-foreground">None selected means the coupon works on every paid plan.</p>
        </div>
      </div>
    </Modal>
  )
}
