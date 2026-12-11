import { useMemo, useState } from "react"
import { useSearchParams } from "react-router"
import {
  TbCashBanknote,
  TbCircleCheck,
  TbDownload,
  TbFileText,
  TbCurrencyRupee,
  TbPlus,
  TbPrinter,
  TbReceipt,
  TbArrowBackUp,
  TbCircleX,
} from "react-icons/tb"

import { LogoMark } from "@/components/brand/logo"
import { PaymentBadge } from "@/components/badges"
import { Drawer, Modal } from "@/components/modal"
import {
  btn,
  Card,
  DL,
  Field,
  FilterSelect,
  PageHeader,
  Pagination,
  SearchInput,
  SectionTitle,
  StatCard,
  StatusPill,
  Table,
  TableEmpty,
  Tabs,
  Toolbar,
  usePaged,
} from "@/components/shared"
import { toast } from "@/components/ui/toast"
import {
  daysAgoMs,
  downloadCsv,
  formatDate,
  formatDateTime,
  formatINR,
  formatRupees,
  ITEM_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/lib/format"
import { admin, byId, sellerName, uid, useAdmin } from "@/lib/store"
import type { Invoice, OrderItemType, Payment, PaymentMethod, PaymentStatus } from "@/lib/types"
import { cn } from "@/lib/utils"

export function PaymentsPage() {
  const s = useAdmin()
  const [params, setParams] = useSearchParams()
  const [tab, setTab] = useState<"payments" | "invoices">("payments")
  const [status, setStatus] = useState<"all" | PaymentStatus>((params.get("status") as PaymentStatus) || "all")
  const [method, setMethod] = useState<"all" | PaymentMethod>("all")
  const [item, setItem] = useState<"all" | OrderItemType>("all")
  const [range, setRange] = useState("90")
  const [q, setQ] = useState("")
  const [invoice, setInvoice] = useState<Invoice | null>(null)
  const [manual, setManual] = useState(false)
  const open = byId(s.payments, params.get("id") ?? undefined)

  const since = range === "all" ? 0 : daysAgoMs(Number(range))
  const rows = useMemo(() => {
    const term = q.trim().toLowerCase()
    return s.payments
      .filter((p) => new Date(p.createdAt).getTime() >= since)
      .filter((p) => status === "all" || p.status === status)
      .filter((p) => method === "all" || p.method === method)
      .filter((p) => item === "all" || p.itemType === item)
      .filter((p) => !term || [p.id, p.orderId, p.invoiceId ?? "", sellerName(s, p.sellerId), p.description].some((v) => v.toLowerCase().includes(term)))
  }, [s, since, status, method, item, q])
  const paged = usePaged(rows, 12)

  const inRange = s.payments.filter((p) => new Date(p.createdAt).getTime() >= since)
  const collected = inRange.filter((p) => ["captured", "partially_refunded", "refunded"].includes(p.status)).reduce((a, p) => a + p.amount, 0)
  const refunded = inRange.reduce((a, p) => a + p.refundedAmount, 0)
  const failedN = inRange.filter((p) => p.status === "failed").length
  const success = Math.round(((inRange.length - failedN) / Math.max(1, inRange.length)) * 100)

  const setOpen = (id: string | null) => {
    const next = new URLSearchParams(params)
    if (id) next.set("id", id)
    else next.delete("id")
    setParams(next, { replace: true })
  }

  return (
    <>
      <PageHeader
        title="Payments & invoices"
        description="Razorpay transactions, refunds and GST invoices for every plan, boost and ad purchase."
        actions={
          <>
            <button type="button" className={btn.outline} onClick={() => setManual(true)}>
              <TbPlus />
              Record offline payment
            </button>
            <button
              type="button"
              className={btn.outline}
              onClick={() =>
                downloadCsv("payments.csv", [
                  ["Payment ID", "Order ID", "Seller", "Item", "Amount", "GST", "Discount", "Refunded", "Method", "Status", "Invoice", "Date"],
                  ...rows.map((p) => [p.id, p.orderId, sellerName(s, p.sellerId), p.description, p.amount, p.tax, p.discount, p.refundedAmount, p.method, p.status, p.invoiceId ?? "", formatDateTime(p.createdAt)]),
                ])
              }
            >
              <TbDownload />
              Export
            </button>
          </>
        }
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Collected" value={formatINR(collected)} icon={TbCurrencyRupee} tone="success" hint={range === "all" ? "all time" : `last ${range} days`} />
        <StatCard label="Refunded" value={formatINR(refunded)} icon={TbArrowBackUp} tone="brand" hint={`${inRange.filter((p) => p.refundedAmount > 0).length} refunds`} />
        <StatCard label="Failed payments" value={failedN} icon={TbCircleX} tone="danger" hint="needs follow-up" />
        <StatCard label="Success rate" value={`${success}%`} icon={TbCircleCheck} tone="info" hint={`${inRange.length} attempts`} />
      </div>

      <Tabs
        className="mb-4"
        value={tab}
        onChange={setTab}
        items={[
          { value: "payments", label: "Transactions", count: s.payments.length },
          { value: "invoices", label: "Invoices & credit notes", count: s.invoices.length },
        ]}
      />

      {tab === "payments" ? (
        <Card>
          <Toolbar>
            <SearchInput value={q} onChange={setQ} placeholder="Payment, order, invoice ID or seller" />
            <FilterSelect label="Status" value={status} onChange={setStatus} options={[{ value: "all", label: "Any status" }, ...Object.entries(PAYMENT_STATUS_LABELS).map(([v, l]) => ({ value: v as PaymentStatus, label: l }))]} />
            <FilterSelect label="Method" value={method} onChange={setMethod} options={[{ value: "all", label: "Any method" }, ...Object.entries(PAYMENT_METHOD_LABELS).map(([v, l]) => ({ value: v as PaymentMethod, label: l }))]} />
            <FilterSelect label="Item" value={item} onChange={setItem} options={[{ value: "all", label: "All items" }, ...Object.entries(ITEM_TYPE_LABELS).map(([v, l]) => ({ value: v as OrderItemType, label: l }))]} />
            <FilterSelect
              label="Date range"
              value={range}
              onChange={setRange}
              options={[
                { value: "7", label: "Last 7 days" },
                { value: "30", label: "Last 30 days" },
                { value: "90", label: "Last 90 days" },
                { value: "all", label: "All time" },
              ]}
            />
          </Toolbar>
          <Table
            head={
              <>
                <th>Payment</th>
                <th>Seller</th>
                <th>Item</th>
                <th className="text-right">Amount</th>
                <th>Method</th>
                <th>Status</th>
                <th>Date</th>
              </>
            }
          >
            {paged.slice.map((p) => (
              <tr key={p.id} className="cursor-pointer hover:bg-muted/40" onClick={() => setOpen(p.id)}>
                <td>
                  <p className="font-mono text-xs font-semibold">{p.id}</p>
                  <p className="font-mono text-[0.7rem] text-muted-foreground">{p.orderId}</p>
                </td>
                <td className="font-medium whitespace-nowrap">{sellerName(s, p.sellerId)}</td>
                <td className="min-w-44">
                  <p>{p.description}</p>
                  {p.couponCode && <p className="text-xs text-success">Coupon {p.couponCode} · −{formatRupees(p.discount)}</p>}
                </td>
                <td className="text-right font-semibold whitespace-nowrap tabular-nums">
                  {formatRupees(p.amount)}
                  {p.refundedAmount > 0 && <p className="text-xs font-normal text-brand">−{formatRupees(p.refundedAmount)}</p>}
                </td>
                <td className="whitespace-nowrap">{PAYMENT_METHOD_LABELS[p.method]}</td>
                <td>
                  <PaymentBadge status={p.status} />
                </td>
                <td className="text-xs whitespace-nowrap text-muted-foreground">{formatDateTime(p.createdAt)}</td>
              </tr>
            ))}
            {paged.slice.length === 0 && <TableEmpty cols={7} />}
          </Table>
          <Pagination paged={paged} />
        </Card>
      ) : (
        <Invoices onView={setInvoice} />
      )}

      {open && <PaymentDrawer p={open} onClose={() => setOpen(null)} onInvoice={setInvoice} />}
      {invoice && <InvoiceModal inv={invoice} onClose={() => setInvoice(null)} />}
      {manual && <ManualPaymentModal onClose={() => setManual(false)} />}
    </>
  )
}

function Invoices({ onView }: { onView: (i: Invoice) => void }) {
  const s = useAdmin()
  const [type, setType] = useState("all")
  const [q, setQ] = useState("")
  const rows = s.invoices
    .filter((i) => type === "all" || i.type === type)
    .filter((i) => !q || i.number.toLowerCase().includes(q.toLowerCase()) || sellerName(s, i.sellerId).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt))
  const paged = usePaged(rows, 12)
  return (
    <Card>
      <Toolbar>
        <SearchInput value={q} onChange={setQ} placeholder="Invoice number or seller" />
        <FilterSelect
          label="Type"
          value={type}
          onChange={setType}
          options={[
            { value: "all", label: "Invoices & credit notes" },
            { value: "invoice", label: "Tax invoices" },
            { value: "credit_note", label: "Credit notes" },
          ]}
        />
      </Toolbar>
      <Table
        head={
          <>
            <th>Number</th>
            <th>Seller</th>
            <th className="text-right">Taxable</th>
            <th className="text-right">GST</th>
            <th className="text-right">Total</th>
            <th>Status</th>
            <th>Issued</th>
            <th />
          </>
        }
      >
        {paged.slice.map((i) => (
          <tr key={i.id}>
            <td>
              <p className="font-mono text-xs font-semibold">{i.number}</p>
              <p className="text-xs text-muted-foreground">{i.type === "credit_note" ? "Credit note" : "Tax invoice"}</p>
            </td>
            <td className="font-medium whitespace-nowrap">{sellerName(s, i.sellerId)}</td>
            <td className="text-right tabular-nums">{formatRupees(i.subtotal)}</td>
            <td className="text-right tabular-nums">{formatRupees(i.tax)}</td>
            <td className={cn("text-right font-semibold tabular-nums", i.type === "credit_note" && "text-brand")}>
              {i.type === "credit_note" && "−"}
              {formatRupees(i.total)}
            </td>
            <td>
              <StatusPill tone={i.status === "paid" ? "success" : i.status === "issued" ? "info" : "muted"}>{i.status[0].toUpperCase() + i.status.slice(1)}</StatusPill>
            </td>
            <td className="text-xs whitespace-nowrap">{formatDate(i.issuedAt)}</td>
            <td>
              <button type="button" className={cn(btn.ghost, btn.sm)} onClick={() => onView(i)}>
                <TbFileText />
                View
              </button>
            </td>
          </tr>
        ))}
        {paged.slice.length === 0 && <TableEmpty cols={8} />}
      </Table>
      <Pagination paged={paged} />
    </Card>
  )
}

function PaymentDrawer({ p, onClose, onInvoice }: { p: Payment; onClose: () => void; onInvoice: (i: Invoice) => void }) {
  const s = useAdmin()
  const [refund, setRefund] = useState(false)
  const inv = byId(s.invoices, p.invoiceId)
  const notes = s.invoices.filter((i) => i.paymentId === p.id && i.type === "credit_note")
  const refundable = p.amount - p.refundedAmount
  const canRefund = ["captured", "partially_refunded"].includes(p.status) && refundable > 0

  return (
    <Drawer
      open
      onClose={onClose}
      title={formatRupees(p.amount)}
      description={
        <span className="flex items-center gap-2">
          <span className="font-mono">{p.id}</span> <PaymentBadge status={p.status} />
        </span>
      }
      footer={
        <>
          {inv && (
            <button type="button" className={cn(btn.outline, "flex-1")} onClick={() => onInvoice(inv)}>
              <TbReceipt />
              View invoice
            </button>
          )}
          {canRefund && (
            <button type="button" className={cn(btn.outline, "flex-1 text-destructive")} onClick={() => setRefund(true)}>
              <TbArrowBackUp />
              Refund
            </button>
          )}
        </>
      }
    >
      <div className="space-y-6 p-6">
        {p.failureReason && <p className="rounded-lg bg-destructive/8 px-3.5 py-2.5 text-sm text-destructive">{p.failureReason}</p>}
        <div>
          <SectionTitle>Transaction</SectionTitle>
          <DL
            items={[
              ["Seller", sellerName(s, p.sellerId)],
              ["Item", p.description],
              ["Type", ITEM_TYPE_LABELS[p.itemType]],
              ["Method", PAYMENT_METHOD_LABELS[p.method]],
              ["Razorpay order", <span key="o" className="font-mono text-xs">{p.orderId}</span>],
              ["Razorpay payment", <span key="p" className="font-mono text-xs">{p.razorpayPaymentId ?? "—"}</span>],
              ["Date", formatDateTime(p.createdAt)],
            ]}
          />
        </div>
        <div>
          <SectionTitle>Amount breakdown</SectionTitle>
          <DL
            items={[
              ["List price", formatRupees(p.amount - p.tax + p.discount)],
              ...(p.discount ? ([[`Coupon ${p.couponCode}`, `−${formatRupees(p.discount)}`]] as [string, string][]) : []),
              ["Taxable value", formatRupees(p.amount - p.tax)],
              ["GST @ 18%", formatRupees(p.tax)],
              [<span key="t" className="font-semibold text-foreground">Total paid</span>, formatRupees(p.amount)],
              ...(p.refundedAmount ? ([["Refunded", <span key="r" className="text-brand">−{formatRupees(p.refundedAmount)}</span>]] as [string, React.ReactNode][]) : []),
            ]}
          />
        </div>
        {notes.length > 0 && (
          <div>
            <SectionTitle>Credit notes</SectionTitle>
            <ul className="divide-y rounded-lg border">
              {notes.map((n) => (
                <li key={n.id} className="flex items-center justify-between px-3.5 py-2.5 text-sm">
                  <button type="button" className="font-mono text-xs hover:underline" onClick={() => onInvoice(n)}>
                    {n.number}
                  </button>
                  <span className="font-semibold">−{formatRupees(n.total)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      {refund && <RefundModal p={p} max={refundable} onClose={() => setRefund(false)} />}
    </Drawer>
  )
}

function RefundModal({ p, max, onClose }: { p: Payment; max: number; onClose: () => void }) {
  const [amount, setAmount] = useState(max)
  const [reason, setReason] = useState("Customer request")
  return (
    <Modal
      open
      onClose={onClose}
      title="Refund payment"
      description={`Refund is processed through Razorpay to the original ${PAYMENT_METHOD_LABELS[p.method]} and a credit note is issued.`}
      footer={
        <>
          <button type="button" className={btn.outline} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={btn.danger}
            disabled={amount <= 0 || amount > max}
            onClick={() => {
              admin.refundPayment(p.id, amount, reason)
              toast.add({ title: `${formatRupees(amount)} refund initiated`, description: "Credit note generated.", type: "success", timeout: 2500 })
              onClose()
            }}
          >
            Refund {formatRupees(amount)}
          </button>
        </>
      }
    >
      <div className="grid gap-4">
        <Field label="Amount (₹)" htmlFor="rf-amt" hint={`Up to ${formatRupees(max)}`} error={amount > max ? "More than the refundable amount" : undefined}>
          <div className="flex gap-2">
            <input id="rf-amt" type="number" min={1} max={max} className="field" value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
            <button type="button" className={btn.outline} onClick={() => setAmount(max)}>
              Full
            </button>
            <button type="button" className={btn.outline} onClick={() => setAmount(Math.round(max / 2))}>
              Half
            </button>
          </div>
        </Field>
        <Field label="Reason" htmlFor="rf-reason">
          <select id="rf-reason" className="field" value={reason} onChange={(e) => setReason(e.target.value)}>
            {["Customer request", "Duplicate payment", "Service not delivered", "Listing rejected after purchase", "Goodwill"].map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </Field>
      </div>
    </Modal>
  )
}

function InvoiceModal({ inv, onClose }: { inv: Invoice; onClose: () => void }) {
  const s = useAdmin()
  const seller = byId(s.sellers, inv.sellerId)
  const p = byId(s.payments, inv.paymentId)
  const credit = inv.type === "credit_note"
  const half = inv.tax / 2
  return (
    <Modal
      open
      onClose={onClose}
      title={credit ? "Credit note" : "Tax invoice"}
      description={inv.number}
      className="sm:max-w-2xl"
      footer={
        <>
          <button type="button" className={btn.outline} onClick={onClose}>
            Close
          </button>
          <button type="button" className={btn.primary} onClick={() => window.print()}>
            <TbPrinter />
            Print / save PDF
          </button>
        </>
      }
    >
      <div className="print-area space-y-5 text-sm">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2 text-primary dark:text-foreground">
            <LogoMark />
            <div>
              <p className="font-heading font-extrabold">{s.settings.siteName}</p>
              <p className="text-xs text-muted-foreground">GSTIN {s.settings.gstin}</p>
            </div>
          </div>
          <div className="text-right">
            <p className="font-heading text-lg font-bold uppercase">{credit ? "Credit note" : "Tax invoice"}</p>
            <p className="font-mono text-xs">{inv.number}</p>
            <p className="text-xs text-muted-foreground">{formatDate(inv.issuedAt)}</p>
          </div>
        </div>
        <div className="grid gap-4 rounded-lg bg-muted/50 p-4 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase">Billed to</p>
            <p className="mt-1 font-semibold">{seller?.company || seller?.name}</p>
            <p className="text-xs text-muted-foreground">{seller?.email}</p>
            <p className="text-xs text-muted-foreground">{seller?.city}</p>
            {seller?.gstNumber && <p className="font-mono text-xs">GSTIN {seller.gstNumber}</p>}
          </div>
          <div className="sm:text-right">
            <p className="text-xs font-semibold text-muted-foreground uppercase">Payment</p>
            <p className="mt-1 font-mono text-xs">{p?.id}</p>
            <p className="text-xs text-muted-foreground">{p && PAYMENT_METHOD_LABELS[p.method]} via Razorpay</p>
          </div>
        </div>
        <table className="w-full">
          <thead className="border-b text-left text-xs text-muted-foreground">
            <tr>
              <th className="py-2">Description</th>
              <th className="py-2">SAC</th>
              <th className="py-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            <tr>
              <td className="py-2.5">{p?.description}</td>
              <td className="py-2.5 font-mono text-xs">998314</td>
              <td className="py-2.5 text-right tabular-nums">{formatRupees(inv.subtotal)}</td>
            </tr>
          </tbody>
        </table>
        <div className="ml-auto max-w-xs space-y-1.5">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Taxable value</span>
            <span className="tabular-nums">{formatRupees(inv.subtotal)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">CGST 9%</span>
            <span className="tabular-nums">{formatRupees(half)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">SGST 9%</span>
            <span className="tabular-nums">{formatRupees(half)}</span>
          </div>
          <div className="flex justify-between border-t pt-1.5 font-bold">
            <span>{credit ? "Total credited" : "Total"}</span>
            <span className="tabular-nums">{formatRupees(inv.total)}</span>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">This is a computer-generated document and does not need a signature.</p>
      </div>
    </Modal>
  )
}

function ManualPaymentModal({ onClose }: { onClose: () => void }) {
  const s = useAdmin()
  const paid = s.plans.filter((p) => p.price > 0)
  const [sellerId, setSellerId] = useState(s.sellers[0]?.id ?? "")
  const [planId, setPlanId] = useState(paid[0]?.id ?? "")
  const [ref, setRef] = useState("")
  const plan = byId(s.plans, planId)
  const tax = Math.round((plan?.price ?? 0) * (s.settings.gstRate / 100))

  return (
    <Modal
      open
      onClose={onClose}
      title="Record offline payment"
      description="For NEFT/RTGS or cheque payments received outside Razorpay. An invoice is generated."
      footer={
        <>
          <button type="button" className={btn.outline} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={btn.primary}
            disabled={!ref.trim() || !plan}
            onClick={() => {
              const id = uid("pay_man")
              const invId = uid("INV")
              admin.recordManualPayment({
                id,
                orderId: uid("order"),
                sellerId,
                itemType: plan!.type === "subscription" ? "subscription" : plan!.type === "listing_package" ? "listing_package" : "listing_promotion",
                description: `${plan!.name} · offline (${ref.trim()})`,
                amount: plan!.price + tax,
                tax,
                method: "manual",
                status: "captured",
                discount: 0,
                refundedAmount: 0,
                createdAt: new Date().toISOString(),
                invoiceId: invId,
              })
              toast.add({ title: "Payment recorded", description: `${formatRupees(plan!.price + tax)} from ${sellerName(s, sellerId)}`, type: "success", timeout: 2500 })
              onClose()
            }}
          >
            <TbCashBanknote />
            Record {formatRupees((plan?.price ?? 0) + tax)}
          </button>
        </>
      }
    >
      <div className="grid gap-4">
        <Field label="Seller" htmlFor="mp-seller">
          <select id="mp-seller" className="field" value={sellerId} onChange={(e) => setSellerId(e.target.value)}>
            {s.sellers.map((x) => (
              <option key={x.id} value={x.id}>
                {x.company || x.name} ({x.id})
              </option>
            ))}
          </select>
        </Field>
        <Field label="Plan / package" htmlFor="mp-plan" hint={plan && `${formatRupees(plan.price)} + ${s.settings.gstRate}% GST = ${formatRupees(plan.price + tax)}`}>
          <select id="mp-plan" className="field" value={planId} onChange={(e) => setPlanId(e.target.value)}>
            {paid.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Bank reference / UTR" htmlFor="mp-ref" required>
          <input id="mp-ref" className="field font-mono" value={ref} onChange={(e) => setRef(e.target.value)} placeholder="e.g. HDFCN52026121100123" />
        </Field>
      </div>
    </Modal>
  )
}
