import { useState } from "react"
import { Link, useNavigate, useSearchParams } from "react-router"
import {
  TbAlertCircle,
  TbRosetteDiscountCheck,
  TbBuildings,
  TbCalendarClock,
  TbCopy,
  TbEye,
  TbHeart,
  TbPhoto,
  TbLayoutGrid,
  TbList,
  TbMapPin,
  TbMessage,
  TbPlayerPause,
  TbPencil,
  TbPhone,
  TbPlayerPlay,
  TbPlus,
  TbRefresh,
  TbRocket,
  TbSearch,
  TbSparkles,
  TbTag,
  TbTrash,
} from "react-icons/tb"

import { ActionMenu } from "@/components/action-menu"
import { Modal } from "@/components/modal"
import { SearchPicker, searchLeads, type PickerOption } from "@/components/search-picker"
import {
  btn,
  Card,
  EmptyState,
  ListingStatusBadge,
  ListNotice,
  LoadMore,
  PageHeader,
  Progress,
  PropertyImage,
  Tabs,
} from "@/components/shared"
import { toast } from "@/components/ui/toast"
import {
  CATEGORY_LABELS,
  daysUntil,
  formatArea,
  formatDate,
  formatNumber,
  formatPrice,
  formatRupees,
  pricePerSqft,
  PROMOTION_LABELS,
  TRANSACTION_BADGE,
} from "@/lib/format"
import { listingScore, scoreTone } from "@/lib/listing-score"
import { activeListingCount, currentPlan, seller, useSeller } from "@/lib/store"
import { toastError } from "@/lib/toast-error"
import type { Availability, Category, Listing, ListingStatus, PromotionType, Transaction } from "@/lib/types"
import { useCursorList, useDebounced } from "@/lib/use-cursor-list"
import { cn } from "@/lib/utils"

type TabKey = "all" | ListingStatus
const TABS: { value: TabKey; label: string }[] = [
  { value: "all", label: "All" },
  { value: "published", label: "Live" },
  { value: "pending_approval", label: "Under review" },
  { value: "draft", label: "Drafts" },
  { value: "rejected", label: "Rejected" },
  { value: "expired", label: "Expired" },
  { value: "deactivated", label: "Deactivated" },
]

type SortKey = "updated" | "views" | "enquiries" | "price"

export function ListingsPage() {
  const s = useSeller()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const tab = (params.get("status") as TabKey) || "all"
  const [q, setQ] = useState("")
  const [category, setCategory] = useState<Category | "">("")
  const [transaction, setTransaction] = useState<Transaction | "">("")
  const [sort, setSort] = useState<SortKey>("updated")
  const [view, setView] = useState<"list" | "grid">("list")
  const [boost, setBoost] = useState<Listing | null>(null)
  const [closeOut, setCloseOut] = useState<Listing | null>(null)
  const [remove, setRemove] = useState<Listing | null>(null)

  const plan = currentPlan(s)
  const used = activeListingCount(s)
  const counts: Record<TabKey, number> = { all: s.overview.listings.total, ...s.overview.listings.byStatus }
  const search = useDebounced(q.trim())
  const filtered = Boolean(search || category || transaction)

  // Filtered, searched and sorted on the server, a page at a time.
  const inTab = (l: Listing) => tab === "all" || l.status === tab
  const list = useCursorList<Listing>(
    "/seller/listings",
    { status: tab === "all" ? undefined : tab, category, transaction, q: search, sort },
    { topic: "listings", keep: inTab, prepend: (l) => sort === "updated" && !filtered && inTab(l) }
  )
  const rows = list.items

  async function act(l: Listing, kind: "activate" | "deactivate" | "renew" | "duplicate" | "submit") {
    if ((kind === "activate" || kind === "renew") && used >= plan.listings && l.status !== "published") {
      toast.add({ title: "Plan limit reached", description: `Your ${plan.name} plan allows ${plan.listings} active listings. Upgrade to add more.`, type: "warning" })
      return navigate("/subscription")
    }
    try {
      if (kind === "deactivate") {
        await seller.deactivateListing(l.id)
        toast.add({ title: "Listing deactivated", description: "It's hidden from buyers. Reactivate any time.", type: "info" })
      } else if (kind === "activate" || kind === "renew") {
        // A listing that was never approved goes back to review instead.
        const saved = await seller.renewListing(l.id)
        toast.add(
          saved.status === "pending_approval"
            ? { title: "Submitted for review", description: "We'll verify it within 24 hours.", type: "success" }
            : { title: kind === "renew" ? "Listing renewed" : "Listing is live again", description: `Active for ${plan.validityDays} days.`, type: "success" }
        )
      } else if (kind === "duplicate") {
        const copy = await seller.duplicateListing(l.id)
        toast.add({ title: "Draft copy created", type: "success" })
        navigate(`/listings/${copy.id}/edit`)
      } else if (kind === "submit") {
        await seller.saveListing(l, true)
        toast.add({ title: "Submitted for review", description: "We'll verify it within 24 hours.", type: "success" })
      }
    } catch (error) {
      toastError(error)
    }
  }

  return (
    <>
      <PageHeader
        title="My listings"
        description={
          <>
            {used} of {plan.listings} active listing slots used on the {plan.name} plan.{" "}
            <Link to="/subscription" className="font-semibold text-primary hover:underline dark:text-foreground">
              Need more?
            </Link>
          </>
        }
        actions={
          <Link to="/listings/new" className={btn.brand}>
            <TbPlus /> Post property
          </Link>
        }
      />

      <Card className="overflow-visible">
        <div className="px-4 pt-3 sm:px-5">
          <Tabs
            value={tab}
            onChange={(v) => setParams(v === "all" ? {} : { status: v })}
            items={TABS.map((t) => ({ ...t, count: counts[t.value] ?? 0 }))}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 border-b bg-muted/30 px-4 py-3 sm:px-5">
          <div className="relative min-w-56 flex-1">
            <TbSearch className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by title, ID or locality" className="field pl-9" aria-label="Search listings" />
          </div>
          <select value={category} onChange={(e) => setCategory(e.target.value as Category | "")} className="field w-auto" aria-label="Property type">
            <option value="">All property types</option>
            {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <select value={transaction} onChange={(e) => setTransaction(e.target.value as Transaction | "")} className="field w-auto" aria-label="Listed for">
            <option value="">Sale, lease & rent</option>
            <option value="sale">For sale</option>
            <option value="lease">For lease</option>
            <option value="rent">For rent</option>
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="field w-auto" aria-label="Sort by">
            <option value="updated">Recently updated</option>
            <option value="enquiries">Most enquiries</option>
            <option value="views">Most views</option>
            <option value="price">Highest price</option>
          </select>
          <div className="ml-auto hidden rounded-lg border bg-card p-0.5 sm:flex">
            {(["list", "grid"] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                aria-label={`${v} view`}
                aria-pressed={view === v}
                className={cn("rounded-md p-1.5", view === v ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
              >
                {v === "list" ? <TbList className="size-4" /> : <TbLayoutGrid className="size-4" />}
              </button>
            ))}
          </div>
        </div>

        {rows.length === 0 && (list.loading || list.error) ? (
          <ListNotice list={list} />
        ) : rows.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={TbBuildings}
              title={s.overview.listings.total ? "No listings match these filters" : "You haven't posted a property yet"}
              body={s.overview.listings.total ? "Try a different status tab or clear the search." : "Post your first property free. Listings with 5+ photos get 3× more enquiries."}
              action={
                <Link to="/listings/new" className={btn.brand}>
                  <TbPlus /> Post property
                </Link>
              }
            />
          </div>
        ) : view === "list" ? (
          <ul className="divide-y">
            {rows.map((l) => (
              <ListingRow key={l.id} l={l} onAct={act} onBoost={setBoost} onCloseOut={setCloseOut} onRemove={setRemove} />
            ))}
          </ul>
        ) : (
          <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-3">
            {rows.map((l) => (
              <ListingTile key={l.id} l={l} onBoost={setBoost} />
            ))}
          </div>
        )}
        {rows.length > 0 && <LoadMore list={list} className="border-t" />}
      </Card>

      <BoostDialog listing={boost} onClose={() => setBoost(null)} />
      <CloseOutDialog listing={closeOut} onClose={() => setCloseOut(null)} />
      <Modal
        open={!!remove}
        onClose={() => setRemove(null)}
        title="Delete this listing?"
        description={remove ? `“${remove.title}” and its stats will be removed from your account. Leads already received stay in your inbox.` : undefined}
        footer={
          <>
            <button type="button" className={btn.outline} onClick={() => setRemove(null)}>
              Cancel
            </button>
            <button
              type="button"
              className={btn.danger}
              onClick={async () => {
                try {
                  await seller.deleteListing(remove!.id)
                  toast.add({ title: "Listing deleted", type: "info" })
                  setRemove(null)
                } catch (error) {
                  toastError(error)
                }
              }}
            >
              <TbTrash /> Delete permanently
            </button>
          </>
        }
      />
    </>
  )
}

function ListingRow({
  l,
  onAct,
  onBoost,
  onCloseOut,
  onRemove,
}: {
  l: Listing
  onAct: (l: Listing, kind: "activate" | "deactivate" | "renew" | "duplicate" | "submit") => void
  onBoost: (l: Listing) => void
  onCloseOut: (l: Listing) => void
  onRemove: (l: Listing) => void
}) {
  const navigate = useNavigate()
  const score = listingScore(l)
  const tone = scoreTone(score)
  const expiresIn = l.expiresAt ? daysUntil(l.expiresAt) : undefined
  const live = l.status === "published"

  return (
    <li className="p-4 sm:p-5">
      <div className="flex flex-col gap-4 md:flex-row">
        <Link to={`/listings/${l.id}/edit`} className="relative block shrink-0 overflow-hidden rounded-lg md:w-52">
          <PropertyImage src={l.images[0]} alt={l.title} className="aspect-[16/10] w-full" />
          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded bg-black/60 px-1.5 py-0.5 text-[0.7rem] font-medium text-white">
            <TbPhoto className="size-3" /> {l.images.length}
          </span>
          {l.promotion && daysUntil(l.promotion.until) > 0 && (
            <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-brand px-2 py-0.5 text-[0.65rem] font-bold text-white uppercase">
              <TbSparkles className="size-3" /> {PROMOTION_LABELS[l.promotion.type]}
            </span>
          )}
        </Link>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <ListingStatusBadge status={l.status} />
            <span className="rounded-full border px-2 py-0.5 text-xs font-medium text-muted-foreground">{TRANSACTION_BADGE[l.transaction]}</span>
            {l.availability !== "available" && (
              <span className="rounded-full bg-navy px-2 py-0.5 text-xs font-semibold text-white capitalize">{l.availability}</span>
            )}
            {l.preLeased && <span className="rounded-full bg-success-soft px-2 py-0.5 text-xs font-semibold text-success">Pre-leased</span>}
            <span className="ml-auto text-xs text-muted-foreground">{l.code}</span>
          </div>
          <Link to={`/listings/${l.id}/edit`} className="mt-2 block truncate text-base font-bold hover:text-primary dark:hover:text-foreground/80">
            {l.title || "Untitled listing"}
          </Link>
          <p className="mt-0.5 flex items-center gap-1 truncate text-sm text-muted-foreground">
            <TbMapPin className="size-3.5 shrink-0" />
            {[l.locality, l.city].filter(Boolean).join(", ")} · {CATEGORY_LABELS[l.category]} · {formatArea(l.areaSqft)}
          </p>
          <p className="mt-1.5 font-heading text-lg font-bold">
            {formatPrice(l)}{" "}
            <span className="text-xs font-normal text-muted-foreground">{pricePerSqft(l.price, l.areaSqft, l.transaction)}</span>
          </p>

          {l.status === "rejected" && l.rejectionReason && (
            <div className="mt-3 flex gap-2 rounded-lg border border-destructive/25 bg-destructive/5 p-3 text-sm">
              <TbAlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
              <p>
                <span className="font-semibold text-destructive">Reason: </span>
                {l.rejectionReason}
              </p>
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            {[
              { icon: TbEye, label: "Views", v: l.stats.views },
              { icon: TbPhone, label: "Contact views", v: l.stats.contactViews },
              { icon: TbMessage, label: "Enquiries", v: l.stats.enquiries },
              { icon: TbHeart, label: "Shortlists", v: l.stats.shortlists },
            ].map((m) => (
              <span key={m.label} className="flex items-center gap-1.5 text-muted-foreground" title={m.label}>
                <m.icon className="size-4" />
                <span className="font-semibold text-foreground tabular-nums">{formatNumber(m.v)}</span>
                <span className="hidden lg:inline">{m.label}</span>
              </span>
            ))}
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-3 md:w-56 md:border-l md:pl-5">
          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Listing quality</span>
              <span className={cn("font-bold", tone.className)}>
                {score}% · {tone.label}
              </span>
            </div>
            <Progress value={score} tone={tone.tone} className="mt-1.5 h-1.5" />
          </div>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <TbCalendarClock className="size-3.5" />
            {live && expiresIn !== undefined ? (
              <span className={cn(expiresIn <= 7 && "font-semibold text-brand")}>Expires {formatDate(l.expiresAt!)} ({expiresIn}d)</span>
            ) : l.status === "expired" ? (
              <span className="font-semibold text-brand">Expired {formatDate(l.expiresAt!)}</span>
            ) : (
              <span>Updated {formatDate(l.updatedAt)}</span>
            )}
          </p>
          <div className="mt-auto flex items-center gap-2">
            {l.status === "draft" || l.status === "rejected" ? (
              <Link to={`/listings/${l.id}/edit`} className={cn(btn.primary, btn.sm, "flex-1")}>
                <TbPencil /> {l.status === "draft" ? "Complete" : "Fix & resubmit"}
              </Link>
            ) : l.status === "expired" ? (
              <button type="button" onClick={() => onAct(l, "renew")} className={cn(btn.brand, btn.sm, "flex-1")}>
                <TbRefresh /> Renew
              </button>
            ) : l.status === "deactivated" ? (
              <button type="button" onClick={() => onAct(l, "activate")} className={cn(btn.outline, btn.sm, "flex-1")}>
                <TbPlayerPlay /> Reactivate
              </button>
            ) : (
              <>
                <Link to={`/listings/${l.id}/edit`} className={cn(btn.outline, btn.sm, "flex-1")}>
                  <TbPencil /> Edit
                </Link>
                {live && (
                  <button type="button" onClick={() => onBoost(l)} className={cn(btn.brand, btn.sm, "flex-1")}>
                    <TbRocket /> Boost
                  </button>
                )}
              </>
            )}
            <ActionMenu
              actions={[
                { label: "Edit details", icon: TbPencil, onSelect: () => navigate(`/listings/${l.id}/edit`) },
                { label: "View performance", icon: TbEye, onSelect: () => navigate(`/analytics?listing=${l.id}`) },
                { label: "Duplicate as draft", icon: TbCopy, onSelect: () => onAct(l, "duplicate") },
                "separator",
                ...(live
                  ? [
                      { label: "Mark as sold / leased", icon: TbTag, onSelect: () => onCloseOut(l) },
                      { label: "Renew now", icon: TbRefresh, onSelect: () => onAct(l, "renew") },
                      { label: "Deactivate", icon: TbPlayerPause, onSelect: () => onAct(l, "deactivate") },
                    ]
                  : []),
                ...(l.status === "draft" ? [{ label: "Submit for review", icon: TbRosetteDiscountCheck, onSelect: () => onAct(l, "submit") }] : []),
                "separator",
                { label: "Delete listing", icon: TbTrash, danger: true, onSelect: () => onRemove(l) },
              ]}
            />
          </div>
        </div>
      </div>
    </li>
  )
}

function ListingTile({ l, onBoost }: { l: Listing; onBoost: (l: Listing) => void }) {
  return (
    <div className="flex flex-col overflow-hidden rounded-xl border bg-card">
      <Link to={`/listings/${l.id}/edit`} className="relative">
        <PropertyImage src={l.images[0]} alt={l.title} className="aspect-[16/10] w-full" />
        <ListingStatusBadge status={l.status} className="absolute top-2 left-2 shadow-sm" />
      </Link>
      <div className="flex flex-1 flex-col p-4">
        <p className="truncate font-semibold">{l.title || "Untitled listing"}</p>
        <p className="truncate text-sm text-muted-foreground">
          {l.locality} · {formatArea(l.areaSqft)}
        </p>
        <p className="mt-1 font-heading font-bold">{formatPrice(l)}</p>
        <div className="mt-3 flex gap-4 border-t pt-3 text-xs text-muted-foreground">
          <span>
            <b className="text-foreground">{formatNumber(l.stats.views)}</b> views
          </span>
          <span>
            <b className="text-foreground">{l.stats.enquiries}</b> enquiries
          </span>
          <span className="ml-auto">{listingScore(l)}% quality</span>
        </div>
        <div className="mt-3 flex gap-2">
          <Link to={`/listings/${l.id}/edit`} className={cn(btn.outline, btn.sm, "flex-1")}>
            Edit
          </Link>
          {l.status === "published" && (
            <button type="button" onClick={() => onBoost(l)} className={cn(btn.brand, btn.sm, "flex-1")}>
              Boost
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export function BoostDialog({ listing, onClose }: { listing: Listing | null; onClose: () => void }) {
  const s = useSeller()
  const navigate = useNavigate()
  const [type, setType] = useState<PromotionType>("featured")
  const [busy, setBusy] = useState(false)
  const plan = currentPlan(s)
  const credits = Math.max(0, plan.featuredCredits - s.subscription.featuredUsed)
  const pack = s.boosts.find((b) => b.type === type)
  const canUseCredit = type === "featured" && credits > 0
  if (!pack) return null

  async function spendCredit() {
    setBusy(true)
    try {
      await seller.featureListing(listing!.id)
      toast.add({ title: "Listing is now Featured", description: `Boost active for ${pack!.days} days. ${credits - 1} credits left.`, type: "success" })
      onClose()
    } catch (error) {
      toastError(error)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={!!listing}
      onClose={onClose}
      title="Boost this listing"
      description={listing?.title}
      className="sm:max-w-2xl"
      footer={
        <>
          <button type="button" className={btn.outline} onClick={onClose}>
            Cancel
          </button>
          {canUseCredit ? (
            <button
              type="button"
              className={btn.brand}
              disabled={busy}
              onClick={() => void spendCredit()}
            >
              <TbRocket /> Use 1 credit ({credits} left)
            </button>
          ) : (
            <button
              type="button"
              className={btn.brand}
              onClick={() => {
                onClose()
                navigate(`/subscription?tab=boosts&listing=${listing!.id}&boost=${type}`)
              }}
            >
              Pay {formatRupees(pack.price)} + GST
            </button>
          )}
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Boost type">
        {s.boosts.map((b) => (
          <button
            key={b.type}
            type="button"
            role="radio"
            aria-checked={type === b.type}
            onClick={() => setType(b.type)}
            className={cn(
              "flex flex-col rounded-xl border-2 p-4 text-left transition",
              type === b.type ? "border-brand bg-brand-soft/50" : "hover:border-foreground/25"
            )}
          >
            <span className="flex items-center justify-between">
              <span className="font-bold">{b.name}</span>
              {b.type === "premium" && <span className="rounded bg-brand px-1.5 text-[0.6rem] font-bold text-white uppercase">Popular</span>}
            </span>
            <span className="mt-1 font-heading text-xl font-bold">{formatRupees(b.price)}</span>
            <span className="text-xs text-muted-foreground">{b.days} days · {b.reach}</span>
            <ul className="mt-3 space-y-1 text-xs text-muted-foreground">
              {b.perks.map((p) => (
                <li key={p} className="flex gap-1.5">
                  <TbRosetteDiscountCheck className="mt-0.5 size-3.5 shrink-0 text-success" />
                  {p}
                </li>
              ))}
            </ul>
          </button>
        ))}
      </div>
      <p className="mt-4 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
        Your {plan.name} plan includes {plan.featuredCredits} Featured credits. {credits} remaining.
      </p>
    </Modal>
  )
}

function CloseOutDialog({ listing, onClose }: { listing: Listing | null; onClose: () => void }) {
  const [value, setValue] = useState<Availability>("sold")
  const [via, setVia] = useState("noetiq")
  const [lead, setLead] = useState<PickerOption | null>(null)
  const leadId = lead?.id ?? ""
  const options: { v: Availability; label: string }[] = listing?.transaction === "sale"
    ? [{ v: "sold", label: "Sold" }, { v: "unavailable", label: "No longer available" }]
    : [{ v: listing?.transaction === "rent" ? "rented" : "leased", label: listing?.transaction === "rent" ? "Rented out" : "Leased out" }, { v: "unavailable", label: "No longer available" }]

  return (
    <Modal
      open={!!listing}
      onClose={onClose}
      title="Close this listing"
      description="Buyers will no longer see it. Your stats are kept for reports."
      footer={
        <>
          <button type="button" className={btn.outline} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={btn.primary}
            onClick={async () => {
              const chosen = options.some((o) => o.v === value) ? value : options[0].v
              try {
                await seller.setAvailability(listing!.id, chosen)
                if (leadId) {
                  await seller.updateLead(leadId, { status: "converted" })
                  await seller.logActivity(leadId, "note", `Deal closed on ${listing!.code}`)
                }
                toast.add({ title: "Listing closed", description: via === "noetiq" ? "Congratulations on the deal!" : undefined, type: "success" })
                onClose()
              } catch (error) {
                toastError(error)
              }
            }}
          >
            Confirm
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <fieldset>
          <legend className="text-sm font-medium">Status</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {options.map((o) => (
              <label key={o.v} className={cn("flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm", value === o.v && "border-primary bg-primary/5")}>
                <input type="radio" name="avail" checked={value === o.v} onChange={() => setValue(o.v)} className="accent-[var(--primary)]" />
                {o.label}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="text-sm font-medium">Closed through</legend>
          <select value={via} onChange={(e) => setVia(e.target.value)} className="field mt-2">
            <option value="noetiq">A buyer from NOETIQ Exchange</option>
            <option value="other-portal">Another portal</option>
            <option value="offline">Offline / direct</option>
          </select>
        </fieldset>
        {via === "noetiq" && listing && (
          <fieldset>
            <legend className="text-sm font-medium">Which lead? (optional)</legend>
            <SearchPicker
              className="mt-2"
              value={lead}
              onChange={setLead}
              search={(q) => searchLeads(q, { listingId: listing.id })}
              placeholder="Search this listing's leads"
              emptyLabel="Select lead"
              ariaLabel="Lead"
            />
            <p className="mt-1 text-xs text-muted-foreground">The lead is marked Converted and counted in your conversion report.</p>
          </fieldset>
        )}
      </div>
    </Modal>
  )
}
