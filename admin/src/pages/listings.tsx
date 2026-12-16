import { useState } from "react"
import { useSearchParams } from "react-router"
import {
  TbAlertTriangle,
  TbCalendarPlus,
  TbCircleCheck,
  TbCheck,
  TbCircle,
  TbDownload,
  TbEye,
  TbFileText,
  TbPlayerPause,
  TbPlayerPlay,
  TbSparkles,
  TbVideo,
  TbCircleX,
  TbX,
} from "react-icons/tb"

import { ActionMenu } from "@/components/action-menu"
import { ListingBadge, PromotionBadge, VerificationBadge } from "@/components/badges"
import { Drawer, Modal } from "@/components/modal"
import {
  btn,
  BulkBar,
  Card,
  Checkbox,
  DL,
  Field,
  FilterSelect,
  PageHeader,
  CursorPagination,
  PropertyImage,
  SearchInput,
  SectionTitle,
  Table,
  TableEmpty,
  TableLoading,
  Tabs,
  Toolbar,
  useSelection,
} from "@/components/shared"
import { toast } from "@/components/ui/toast"
import {
  downloadCsv,
  formatArea,
  formatDate,
  formatDateTime,
  formatNumber,
  formatPrice,
  PROMOTION_LABELS,
  REJECTION_REASONS,
  SELLER_TYPE_LABELS,
  TRANSACTION_LABELS,
  daysUntil,
  msSince,
  timeAgo,
  refOf,
  FURNISHING_LABELS,
} from "@/lib/format"
import { errorMessage } from "@/lib/http"
import { fetchAll, useApi, useCursorTable, useRecord } from "@/lib/lists"
import { admin, useAdmin } from "@/lib/store"
import type { Listing, ListingStatus, ListingSummary, PromotionType, Seller } from "@/lib/types"
import { cn } from "@/lib/utils"

type Tab = "pending_approval" | "published" | "rejected" | "expired" | "deactivated" | "reported" | "all"

/** Automatic pre-checks shown to moderators before they approve. */
function qualityChecks(l: Listing, requireRera: boolean) {
  return [
    { label: "At least 3 photos", ok: l.images.length >= 3 },
    { label: "Price and area filled", ok: l.price > 0 && l.areaSqft > 0 },
    { label: "Description over 120 characters", ok: l.description.length >= 120 },
    { label: "RERA number (developer projects)", ok: l.seller.type !== "developer" || !!l.reraNumber || !requireRera },
    { label: "Seller KYC verified", ok: l.seller.verification === "verified" },
    { label: "No buyer reports", ok: l.reportedCount === 0 },
  ]
}

export function ListingsPage() {
  const s = useAdmin()
  const [params, setParams] = useSearchParams()
  const [tab, setTab] = useState<Tab>((params.get("tab") as Tab) || "pending_approval")
  const [q, setQ] = useState("")
  const [cat, setCat] = useState("all")
  const [city, setCity] = useState("all")
  const [txn, setTxn] = useState("all")
  const [rejecting, setRejecting] = useState<string[] | null>(null)
  const [exporting, setExporting] = useState(false)
  const table = useCursorTable<Listing>(
    "listings",
    "/admin/listings",
    {
      status: tab === "all" || tab === "reported" ? undefined : tab,
      reported: tab === "reported",
      category: cat,
      city,
      transaction: txn,
      q,
      // The approval queue reads oldest submission first; other tabs, last changed first.
      sort: tab === "pending_approval" ? "submitted" : undefined,
    },
    { limit: 10 }
  )
  const summary = useApi<ListingSummary>("/admin/listings/summary", ["listings"]).data
  const open = useRecord("listings", "/admin/listings", params.get("id"), table.rows)

  const count = (t: Tab) => (t === "all" ? summary?.total : t === "reported" ? summary?.reported : summary?.byStatus[t])
  const sel = useSelection(table.rows.map((l) => l.id))
  const catName = (id: string) => s.categories.find((c) => c.id === id)?.name ?? id

  const openListing = (id: string | null) => {
    const next = new URLSearchParams(params)
    if (id) next.set("id", id)
    else next.delete("id")
    setParams(next, { replace: true })
  }

  const approve = (ids: string[]) => {
    admin.approveListings(ids)
    sel.clear()
    toast.add({ title: ids.length > 1 ? `${ids.length} listings approved` : "Listing approved and live", description: "Sellers have been notified by email.", type: "success", timeout: 2500 })
  }

  const exportCsv = async () => {
    setExporting(true)
    try {
      // Every row matching the current tab and filters, read page by page.
      const rows = await fetchAll<Listing>("/admin/listings", table.params)
      downloadCsv(`listings-${tab}.csv`, [
        ["ID", "Title", "Seller", "Category", "Transaction", "City", "Locality", "Price", "Area (sq.ft)", "Status", "Views", "Enquiries", "Submitted"],
        ...rows.map((l) => [l.id, l.title, l.seller.name, catName(l.categoryId), l.transaction, l.city, l.locality, l.price, l.areaSqft, l.status, l.views, l.enquiries, formatDate(l.submittedAt)]),
      ])
    } catch (e) {
      toast.add({ title: "Export failed", description: errorMessage(e), type: "error" })
    } finally {
      setExporting(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Listings & approvals"
        description="Review new submissions, moderate live properties and manage promotions."
        actions={
          <button type="button" className={btn.outline} disabled={exporting} onClick={() => void exportCsv()}>
            <TbDownload />
            {exporting ? "Exporting…" : "Export CSV"}
          </button>
        }
      />

      <Card>
        <Tabs
          className="px-3 pt-3"
          value={tab}
          onChange={(t) => {
            setTab(t)
            sel.clear()
          }}
          items={[
            { value: "pending_approval", label: "Pending approval", count: count("pending_approval") },
            { value: "published", label: "Live", count: count("published") },
            { value: "rejected", label: "Rejected", count: count("rejected") },
            { value: "expired", label: "Expired", count: count("expired") },
            { value: "deactivated", label: "Deactivated", count: count("deactivated") },
            { value: "reported", label: "Reported", count: count("reported") },
            { value: "all", label: "All", count: count("all") },
          ]}
        />
        <BulkBar count={sel.selected.length} onClear={sel.clear}>
          {tab === "pending_approval" && (
            <>
              <button type="button" className={cn(btn.success, btn.sm)} onClick={() => approve(sel.selected)}>
                <TbCheck />
                Approve
              </button>
              <button type="button" className={cn(btn.outline, btn.sm)} onClick={() => setRejecting(sel.selected)}>
                <TbX />
                Reject
              </button>
            </>
          )}
          {tab === "published" && (
            <button
              type="button"
              className={cn(btn.outline, btn.sm)}
              onClick={() => {
                sel.selected.forEach((id) => admin.setListingStatus(id, "deactivated", "Bulk deactivated by admin"))
                sel.clear()
                toast.add({ title: "Listings deactivated", type: "info", timeout: 2000 })
              }}
            >
              <TbPlayerPause />
              Deactivate
            </button>
          )}
        </BulkBar>
        {sel.selected.length === 0 && (
          <Toolbar>
            <SearchInput value={q} onChange={setQ} placeholder="Search title, ID, locality, seller" />
            <FilterSelect label="Category" value={cat} onChange={setCat} options={[{ value: "all", label: "All categories" }, ...s.categories.map((c) => ({ value: c.id, label: c.name }))]} />
            <FilterSelect label="City" value={city} onChange={setCity} options={[{ value: "all", label: "All cities" }, ...s.cities.map((c) => ({ value: c.id, label: c.name }))]} />
            <FilterSelect
              label="Transaction"
              value={txn}
              onChange={setTxn}
              options={[{ value: "all", label: "Sale, lease & rent" }, ...(["sale", "lease", "rent"] as const).map((t) => ({ value: t, label: TRANSACTION_LABELS[t] }))]}
            />
          </Toolbar>
        )}

        <Table
          head={
            <>
              <th className="w-10">
                <Checkbox label="Select all" checked={sel.all} indeterminate={sel.some} onChange={sel.toggleAll} />
              </th>
              <th>Property</th>
              <th>Seller</th>
              <th>Price</th>
              <th>Status</th>
              <th>{tab === "pending_approval" ? "Waiting" : "Performance"}</th>
              <th className="w-10" />
            </>
          }
        >
          {table.rows.map((l) => {
            const checks = qualityChecks(l, s.settings.requireRera)
            const passed = checks.filter((c) => c.ok).length
            return (
              <tr key={l.id} className={cn("cursor-pointer hover:bg-muted/40", sel.has(l.id) && "bg-primary/5")} onClick={() => openListing(l.id)}>
                <td>
                  <Checkbox label={`Select ${refOf(l)}`} checked={sel.has(l.id)} onChange={() => sel.toggle(l.id)} />
                </td>
                <td className="min-w-72">
                  <div className="flex items-center gap-3">
                    <PropertyImage src={l.images[0]} alt="" className="size-12 shrink-0 rounded-lg" />
                    <div className="min-w-0">
                      <p className="line-clamp-1 font-semibold">{l.title}</p>
                      <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                        <span className="font-mono">{refOf(l)}</span>
                        <span>
                          {catName(l.categoryId)} · {l.locality}, {l.city}
                        </span>
                        {l.promotion && <PromotionBadge type={l.promotion} />}
                        {l.reportedCount > 0 && (
                          <span className="inline-flex items-center gap-0.5 font-semibold text-destructive">
                            <TbAlertTriangle className="size-3" />
                            {l.reportedCount} reports
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="min-w-40">
                  <p className="truncate font-medium">{l.seller.name}</p>
                  <p className="text-xs text-muted-foreground">{SELLER_TYPE_LABELS[l.seller.type]}</p>
                </td>
                <td className="whitespace-nowrap">
                  <p className="font-semibold">{formatPrice(l.price, l.transaction)}</p>
                  <p className="text-xs text-muted-foreground">{formatArea(l.areaSqft)}</p>
                </td>
                <td>
                  <ListingBadge status={l.status} />
                </td>
                <td className="whitespace-nowrap text-xs">
                  {tab === "pending_approval" ? (
                    <>
                      <p className={cn("font-semibold", msSince(l.submittedAt) > 2 * 86_400_000 && "text-destructive")}>{timeAgo(l.submittedAt)}</p>
                      <p className={cn(passed === checks.length ? "text-success" : "text-warning")}>
                        {passed}/{checks.length} checks passed
                      </p>
                    </>
                  ) : (
                    <>
                      <p>
                        <span className="font-semibold">{formatNumber(l.views)}</span> views · <span className="font-semibold">{l.enquiries}</span> leads
                      </p>
                      {l.expiresAt && <p className="text-muted-foreground">{daysUntil(l.expiresAt) > 0 ? `Expires in ${daysUntil(l.expiresAt)}d` : `Expired ${formatDate(l.expiresAt)}`}</p>}
                    </>
                  )}
                </td>
                <td onClick={(e) => e.stopPropagation()}>
                  <RowActions l={l} onReject={() => setRejecting([l.id])} onOpen={() => openListing(l.id)} />
                </td>
              </tr>
            )
          })}
          {table.loading && <TableLoading cols={7} />}
          {!table.loading && table.rows.length === 0 && <TableEmpty cols={7} text={tab === "pending_approval" ? "The approval queue is empty." : undefined} />}
        </Table>
        <CursorPagination table={table} />
      </Card>

      {open && <ListingDrawer l={open} onClose={() => openListing(null)} onReject={() => setRejecting([open.id])} onApprove={() => approve([open.id])} />}
      <RejectModal
        ids={rejecting}
        onClose={() => setRejecting(null)}
        onDone={() => {
          sel.clear()
          setRejecting(null)
        }}
      />
    </>
  )
}

function RowActions({ l, onReject, onOpen }: { l: Listing; onReject: () => void; onOpen: () => void }) {
  const set = (status: ListingStatus, msg: string) => {
    admin.setListingStatus(l.id, status)
    toast.add({ title: msg, type: "success", timeout: 2000 })
  }
  return (
    <ActionMenu
      actions={[
        { label: "Review details", icon: TbEye, onSelect: onOpen },
        ...(l.status === "pending_approval"
          ? [
              { label: "Approve", icon: TbCircleCheck, onSelect: () => admin.approveListings([l.id]) },
              { label: "Reject", icon: TbCircleX, onSelect: onReject, danger: true },
            ]
          : []),
        ...(l.status === "published"
          ? [
              { label: l.promotion ? "Remove promotion" : "Mark as featured", icon: TbSparkles, onSelect: () => admin.setPromotion(l.id, l.promotion ? undefined : "featured") },
              { label: "Deactivate", icon: TbPlayerPause, onSelect: () => set("deactivated", "Listing deactivated"), danger: true },
            ]
          : []),
        ...(l.status === "deactivated" || l.status === "expired" ? [{ label: "Reactivate", icon: TbPlayerPlay, onSelect: () => set("published", "Listing is live again") }] : []),
        ...(l.status === "rejected" ? [{ label: "Move back to review", icon: TbPlayerPlay, onSelect: () => set("pending_approval", "Moved to approval queue") }] : []),
      ]}
    />
  )
}

function ListingDrawer({ l, onClose, onReject, onApprove }: { l: Listing; onClose: () => void; onReject: () => void; onApprove: () => void }) {
  const s = useAdmin()
  const [photo, setPhoto] = useState(0)
  const [extendOpen, setExtendOpen] = useState(false)
  // The full seller record, for the KYC badge, listing count and join date.
  const seller = useApi<Seller>(`/admin/sellers/${l.sellerId}`, ["sellers", "listings"]).data
  const checks = qualityChecks(l, s.settings.requireRera)
  const cat = s.categories.find((c) => c.id === l.categoryId)

  return (
    <Drawer
      open
      onClose={onClose}
      title={l.title}
      description={
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-mono">{refOf(l)}</span>
          <ListingBadge status={l.status} />
          {l.promotion && <PromotionBadge type={l.promotion} />}
        </span>
      }
      footer={
        l.status === "pending_approval" ? (
          <>
            <button type="button" className={cn(btn.success, "flex-1")} onClick={onApprove}>
              <TbCheck />
              Approve & publish
            </button>
            <button type="button" className={cn(btn.outline, "flex-1 text-destructive")} onClick={onReject}>
              <TbX />
              Reject
            </button>
          </>
        ) : l.status === "published" ? (
          <>
            <select
              aria-label="Promotion"
              className="field w-auto flex-1"
              value={l.promotion ?? ""}
              onChange={(e) => {
                admin.setPromotion(l.id, (e.target.value || undefined) as PromotionType | undefined)
                toast.add({ title: e.target.value ? `Marked ${e.target.value}` : "Promotion removed", type: "success", timeout: 1800 })
              }}
            >
              <option value="">No promotion</option>
              {(Object.keys(PROMOTION_LABELS) as PromotionType[]).map((p) => (
                <option key={p} value={p}>
                  {PROMOTION_LABELS[p]}
                </option>
              ))}
            </select>
            <button type="button" className={btn.outline} onClick={() => setExtendOpen(true)}>
              <TbCalendarPlus />
              Extend
            </button>
            <button type="button" className={cn(btn.outline, "text-destructive")} onClick={() => admin.setListingStatus(l.id, "deactivated", "Deactivated by admin")}>
              <TbPlayerPause />
              Deactivate
            </button>
          </>
        ) : l.status === "rejected" ? (
          <button type="button" className={cn(btn.outline, "flex-1")} onClick={() => admin.setListingStatus(l.id, "pending_approval")}>
            Move back to review
          </button>
        ) : (
          <>
            <button type="button" className={cn(btn.primary, "flex-1")} onClick={() => admin.setListingStatus(l.id, "published", "Reactivated by admin")}>
              <TbPlayerPlay />
              Reactivate
            </button>
            <button type="button" className={btn.outline} onClick={() => setExtendOpen(true)}>
              <TbCalendarPlus />
              Extend validity
            </button>
          </>
        )
      }
    >
      <div className="space-y-6 p-6">
        <div>
          <PropertyImage src={l.images[photo]} alt={l.title} className="aspect-[16/9] w-full rounded-xl" />
          {l.images.length > 1 && (
            <div className="mt-2 flex gap-2 overflow-x-auto">
              {l.images.map((src, i) => (
                <button key={i} type="button" onClick={() => setPhoto(i)} className={cn("shrink-0 overflow-hidden rounded-lg ring-2", i === photo ? "ring-primary" : "ring-transparent")}>
                  <PropertyImage src={src} alt="" className="h-12 w-16" />
                </button>
              ))}
            </div>
          )}
          <div className="mt-2 flex gap-3 text-xs text-muted-foreground">
            <span>{l.images.length} photos</span>
            {l.hasVideo && (
              <span className="inline-flex items-center gap-1">
                <TbVideo className="size-3.5" /> Video tour
              </span>
            )}
            {l.hasBrochure && (
              <span className="inline-flex items-center gap-1">
                <TbFileText className="size-3.5" /> Brochure
              </span>
            )}
          </div>
        </div>

        {l.rejectionReason && l.status === "rejected" && (
          <p className="rounded-lg bg-destructive/8 px-3.5 py-2.5 text-sm text-destructive">
            <span className="font-semibold">Rejected:</span> {l.rejectionReason}
          </p>
        )}

        <div>
          <SectionTitle>Moderation checklist</SectionTitle>
          <ul className="grid gap-1.5 sm:grid-cols-2">
            {checks.map((c) => (
              <li key={c.label} className={cn("flex items-center gap-2 rounded-lg border px-3 py-2 text-sm", c.ok ? "" : "border-warning/40 bg-warning-soft")}>
                {c.ok ? <TbCircleCheck className="size-4 text-success" /> : <TbCircle className="size-4 text-warning" />}
                {c.label}
              </li>
            ))}
          </ul>
        </div>

        <div>
          <SectionTitle>Property details</SectionTitle>
          <DL
            items={[
              ["Category", cat?.name],
              ["Transaction", TRANSACTION_LABELS[l.transaction]],
              ["Price", formatPrice(l.price, l.transaction)],
              ["Area", formatArea(l.areaSqft)],
              ["Location", `${l.locality}, ${l.city}`],
              ["Furnishing", FURNISHING_LABELS[l.furnishing] ?? l.furnishing],
              ["Possession", l.possession === "ready_to_move" ? "Ready to move" : "Under construction"],
              ["RERA", l.reraNumber ?? "—"],
              ["Validity", l.expiresAt ? `${formatDate(l.expiresAt)} (${daysUntil(l.expiresAt)}d)` : "—"],
              ["Performance", `${formatNumber(l.views)} views · ${l.enquiries} enquiries`],
            ]}
          />
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{l.description}</p>
        </div>

        {seller && (
          <div>
            <SectionTitle>Seller</SectionTitle>
            <div className="rounded-lg border p-3.5 text-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{seller.company || seller.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {SELLER_TYPE_LABELS[seller.type]} · {refOf(seller)} · {seller.name}
                  </p>
                </div>
                <VerificationBadge status={seller.verification} />
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                {seller.listings.total} listings · {seller.leadsReceived} leads · joined {formatDate(seller.joinedAt)}
              </p>
            </div>
          </div>
        )}

        <div>
          <SectionTitle>History</SectionTitle>
          <ol className="relative space-y-4 border-l pl-5">
            {[...l.log].reverse().map((e, i) => (
              <li key={i} className="relative text-sm">
                <span className="absolute top-1.5 -left-[1.6rem] size-2.5 rounded-full border-2 border-card bg-primary" />
                <p className="font-medium">
                  {e.action} <span className="font-normal text-muted-foreground">by {e.by}</span>
                </p>
                {e.note && <p className="text-xs text-muted-foreground">{e.note}</p>}
                <p className="text-xs text-muted-foreground">{formatDateTime(e.at)}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <Modal
        open={extendOpen}
        onClose={() => setExtendOpen(false)}
        title="Extend listing validity"
        description="Adds days to the current expiry date. Expired listings go live again."
      >
        <div className="grid grid-cols-3 gap-2">
          {[15, 30, 90].map((d) => (
            <button
              key={d}
              type="button"
              className={cn(btn.outline, "h-16 flex-col gap-0")}
              onClick={() => {
                admin.extendListing(l.id, d)
                setExtendOpen(false)
                toast.add({ title: `Extended by ${d} days`, type: "success", timeout: 2000 })
              }}
            >
              <span className="font-heading text-lg font-bold">+{d}</span>
              <span className="text-xs font-normal text-muted-foreground">days</span>
            </button>
          ))}
        </div>
      </Modal>
    </Drawer>
  )
}

function RejectModal({ ids, onClose, onDone }: { ids: string[] | null; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState(REJECTION_REASONS[0])
  const [custom, setCustom] = useState("")
  const final = reason === "other" ? custom.trim() : reason
  return (
    <Modal
      open={!!ids}
      onClose={onClose}
      title={ids && ids.length > 1 ? `Reject ${ids.length} listings` : "Reject listing"}
      description="The seller sees this reason and can edit and resubmit."
      footer={
        <>
          <button type="button" className={btn.outline} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={btn.danger}
            disabled={!final}
            onClick={() => {
              void Promise.all((ids ?? []).map((id) => admin.rejectListing(id, final))).then((results) => {
                if (!results.some(Boolean)) return
                toast.add({ title: results.length > 1 ? "Listings rejected" : "Listing rejected", description: "The seller has been notified.", type: "info", timeout: 2500 })
                onDone()
              })
            }}
          >
            Reject
          </button>
        </>
      }
    >
      <fieldset className="space-y-2">
        <legend className="sr-only">Reason</legend>
        {[...REJECTION_REASONS, "other"].map((r) => (
          <label key={r} className={cn("flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 text-sm", reason === r && "border-primary bg-primary/5")}>
            <input type="radio" name="reason" checked={reason === r} onChange={() => setReason(r)} className="mt-0.5 accent-primary" />
            {r === "other" ? "Other reason" : r}
          </label>
        ))}
      </fieldset>
      {reason === "other" && (
        <Field label="Reason shown to seller" htmlFor="custom-reason" className="mt-3">
          <textarea id="custom-reason" value={custom} onChange={(e) => setCustom(e.target.value)} rows={3} className="field h-auto py-2" />
        </Field>
      )}
    </Modal>
  )
}
