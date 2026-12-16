import { useState } from "react"
import { Link, useSearchParams } from "react-router"
import {
  TbRosetteDiscountCheck,
  TbBan,
  TbCheck,
  TbDownload,
  TbEye,
  TbFileText,
  TbMail,
  TbPlayerPause,
  TbPhone,
  TbPlayerPlay,
  TbSparkles,
  TbStar,
  TbX,
} from "react-icons/tb"

import { ActionMenu } from "@/components/action-menu"
import { AccountBadge, ListingBadge, SubscriptionBadge, VerificationBadge } from "@/components/badges"
import { Drawer, Modal } from "@/components/modal"
import {
  btn,
  Card,
  CardHeader,
  DL,
  EmptyState,
  Field,
  FilterSelect,
  Identity,
  MiniStat,
  PageHeader,
  CursorPagination,
  SearchInput,
  SectionTitle,
  Switch,
  Table,
  TableEmpty,
  Tabs,
  TableLoading,
  Toolbar,
} from "@/components/shared"
import { toast } from "@/components/ui/toast"
import { ACCOUNT_STATUS_LABELS, downloadCsv, formatDate, formatPhone, SELLER_TYPE_LABELS, timeAgo, daysUntil, refOf } from "@/lib/format"
import { errorMessage } from "@/lib/http"
import { fetchAll, useApi, useCursorTable, useRecord } from "@/lib/lists"
import { admin, byId, useAdmin } from "@/lib/store"
import type { AccountStatus, Seller, SellerOverview, SellerSummary, SellerType } from "@/lib/types"
import { cn } from "@/lib/utils"

export function SellersPage() {
  const s = useAdmin()
  const [params, setParams] = useSearchParams()
  const [type, setType] = useState<"all" | SellerType>("all")
  const [status, setStatus] = useState<"all" | AccountStatus>("all")
  const [plan, setPlan] = useState("all")
  const [q, setQ] = useState("")
  const table = useCursorTable<Seller>("sellers", "/admin/sellers", { type, status, plan, q })
  const summary = useApi<SellerSummary>("/admin/sellers/summary", ["sellers"]).data
  const open = useRecord("sellers", "/admin/sellers", params.get("id"), table.rows)
  const [exporting, setExporting] = useState(false)

  const setOpen = (id: string | null) => {
    const next = new URLSearchParams(params)
    if (id) next.set("id", id)
    else next.delete("id")
    setParams(next, { replace: true })
  }

  return (
    <>
      <PageHeader
        title="Sellers"
        description="Owners, developers and brokers who list properties on the platform."
        actions={
          <button
            type="button"
            className={btn.outline}
            disabled={exporting}
            onClick={async () => {
              setExporting(true)
              try {
                // Every row matching the current filters, read page by page.
                const rows = await fetchAll<Seller>("/admin/sellers", table.params)
                downloadCsv("sellers.csv", [
                  ["ID", "Name", "Company", "Type", "Email", "Phone", "City", "Plan", "KYC", "Status", "Joined"],
                  ...rows.map((x) => [x.id, x.name, x.company ?? "", x.type, x.email, x.phone, x.city, x.planId, x.verification, x.status, formatDate(x.joinedAt)]),
                ])
              } catch (e) {
                toast.add({ title: "Export failed", description: errorMessage(e), type: "error" })
              } finally {
                setExporting(false)
              }
            }}
          >
            <TbDownload />
            {exporting ? "Exporting…" : "Export"}
          </button>
        }
      />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MiniStat label="Total sellers" value={summary?.total ?? "—"} />
        <MiniStat label="Developers" value={summary?.byType.developer ?? "—"} />
        <MiniStat label="Brokers" value={summary?.byType.broker ?? "—"} />
        <MiniStat label="Pending KYC" value={summary?.byVerification.pending ?? "—"} />
      </div>
      <Card>
        <Tabs
          className="px-3 pt-3"
          value={type}
          onChange={setType}
          items={[
            { value: "all", label: "All sellers", count: summary?.total },
            ...(["developer", "broker", "owner"] as const).map((t) => ({ value: t, label: SELLER_TYPE_LABELS[t], count: summary?.byType[t] })),
          ]}
        />
        <Toolbar>
          <SearchInput value={q} onChange={setQ} placeholder="Search name, company, email, phone, ID" />
          <FilterSelect label="Status" value={status} onChange={setStatus} options={[{ value: "all", label: "Any status" }, ...Object.entries(ACCOUNT_STATUS_LABELS).map(([v, l]) => ({ value: v as AccountStatus, label: l }))]} />
          <FilterSelect label="Plan" value={plan} onChange={setPlan} options={[{ value: "all", label: "Any plan" }, ...s.plans.filter((p) => p.type === "subscription").map((p) => ({ value: p.id, label: p.name }))]} />
        </Toolbar>
        <Table
          head={
            <>
              <th>Seller</th>
              <th>Type</th>
              <th>Plan</th>
              <th>Listings</th>
              <th>Leads</th>
              <th>KYC</th>
              <th>Status</th>
              <th>Last active</th>
              <th className="w-10" />
            </>
          }
        >
          {table.rows.map((x) => {
            return (
              <tr key={x.id} className="cursor-pointer hover:bg-muted/40" onClick={() => setOpen(x.id)}>
                <td className="min-w-60">
                  <Identity
                    name={
                      <span className="inline-flex items-center gap-1.5">
                        {x.company || x.name}
                        {x.featured && <TbStar className="size-3.5 fill-brand text-brand" aria-label="Featured" />}
                      </span>
                    }
                    sub={`${refOf(x)} · ${x.company ? x.name : x.email}`}
                  />
                </td>
                <td className="whitespace-nowrap">{SELLER_TYPE_LABELS[x.type]}</td>
                <td>{byId(s.plans, x.planId)?.name}</td>
                <td className="tabular-nums">
                  {x.listings.live}
                  <span className="text-muted-foreground">/{x.listings.total}</span>
                </td>
                <td className="tabular-nums">{x.leadsReceived}</td>
                <td>
                  <VerificationBadge status={x.verification} />
                </td>
                <td>
                  <AccountBadge status={x.status} />
                </td>
                <td className="text-xs whitespace-nowrap text-muted-foreground">{timeAgo(x.lastLoginAt)}</td>
                <td onClick={(e) => e.stopPropagation()}>
                  <SellerActions x={x} onOpen={() => setOpen(x.id)} />
                </td>
              </tr>
            )
          })}
          {table.loading && <TableLoading cols={9} />}
          {!table.loading && table.rows.length === 0 && <TableEmpty cols={9} />}
        </Table>
        <CursorPagination table={table} />
      </Card>
      {open && <SellerDrawer x={open} onClose={() => setOpen(null)} />}
    </>
  )
}

function useStatusChange() {
  const [pending, setPending] = useState<{ id: string; status: AccountStatus } | null>(null)
  const [reason, setReason] = useState("")
  const modal = (
    <Modal
      open={!!pending}
      onClose={() => setPending(null)}
      title={pending?.status === "blocked" ? "Block seller" : "Suspend seller"}
      description="Their live listings are hidden from buyers until the account is reactivated."
      footer={
        <>
          <button type="button" className={btn.outline} onClick={() => setPending(null)}>
            Cancel
          </button>
          <button
            type="button"
            className={btn.danger}
            disabled={!reason.trim()}
            onClick={() => {
              admin.setSellerStatus(pending!.id, pending!.status, reason.trim())
              toast.add({ title: pending!.status === "blocked" ? "Seller blocked" : "Seller suspended", type: "info", timeout: 2000 })
              setPending(null)
              setReason("")
            }}
          >
            Confirm
          </button>
        </>
      }
    >
      <Field label="Reason (shared with the seller)" htmlFor="status-reason" required>
        <textarea id="status-reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} className="field h-auto py-2" placeholder="e.g. Repeated fake listings reported by buyers" />
      </Field>
    </Modal>
  )
  return { ask: (id: string, status: AccountStatus) => setPending({ id, status }), modal }
}

function SellerActions({ x, onOpen }: { x: Seller; onOpen: () => void }) {
  const change = useStatusChange()
  return (
    <>
      <ActionMenu
        actions={[
          { label: "View profile", icon: TbEye, onSelect: onOpen },
          ...(x.type === "developer" ? [{ label: x.featured ? "Remove from featured" : "Feature on homepage", icon: TbSparkles, onSelect: () => admin.setFeaturedSeller(x.id, !x.featured) }] : []),
          "separator" as const,
          ...(x.status === "active"
            ? [
                { label: "Suspend", icon: TbPlayerPause, onSelect: () => change.ask(x.id, "suspended"), danger: true },
                { label: "Block", icon: TbBan, onSelect: () => change.ask(x.id, "blocked"), danger: true },
              ]
            : [{ label: "Reactivate", icon: TbPlayerPlay, onSelect: () => admin.setSellerStatus(x.id, "active") }]),
        ]}
      />
      {change.modal}
    </>
  )
}

function SellerDrawer({ x, onClose }: { x: Seller; onClose: () => void }) {
  const s = useAdmin()
  const change = useStatusChange()
  const overview = useApi<SellerOverview>(`/admin/sellers/${x.id}/overview`, ["sellers", "listings", "subscriptions", "payments"]).data
  const sub = overview?.subscription ?? undefined
  const plan = byId(s.plans, sub?.planId)
  const listings = overview?.recentListings ?? []

  return (
    <Drawer
      open
      onClose={onClose}
      title={x.company || x.name}
      description={
        <span className="flex flex-wrap items-center gap-2">
          {SELLER_TYPE_LABELS[x.type]} · <span className="font-mono">{refOf(x)}</span> <AccountBadge status={x.status} />
        </span>
      }
      footer={
        x.status === "active" ? (
          <>
            <button type="button" className={cn(btn.outline, "flex-1")} onClick={() => change.ask(x.id, "suspended")}>
              <TbPlayerPause />
              Suspend
            </button>
            <button type="button" className={cn(btn.outline, "flex-1 text-destructive")} onClick={() => change.ask(x.id, "blocked")}>
              <TbBan />
              Block
            </button>
          </>
        ) : (
          <button
            type="button"
            className={cn(btn.primary, "flex-1")}
            onClick={() => {
              admin.setSellerStatus(x.id, "active")
              toast.add({ title: "Seller reactivated", type: "success", timeout: 2000 })
            }}
          >
            <TbPlayerPlay />
            Reactivate account
          </button>
        )
      }
    >
      <div className="space-y-6 p-6">
        <div className="grid grid-cols-3 gap-2">
          <MiniStat label="Live listings" value={x.listings.live} />
          <MiniStat label="Leads" value={x.leadsReceived} />
          <MiniStat label="Spent" value={overview ? `₹${Math.round(overview.spent / 1000)}k` : "—"} />
        </div>

        <div>
          <SectionTitle>Contact & business</SectionTitle>
          <DL
            items={[
              ["Contact person", x.name],
              [
                "Email",
                <a key="e" href={`mailto:${x.email}`} className="inline-flex items-center gap-1 hover:underline">
                  <TbMail className="size-3.5" />
                  {x.email}
                </a>,
              ],
              [
                "Phone",
                <a key="p" href={`tel:+91${x.phone}`} className="inline-flex items-center gap-1 hover:underline">
                  <TbPhone className="size-3.5" />
                  {formatPhone(x.phone)}
                </a>,
              ],
              ["City", x.city],
              ["GSTIN", x.gstNumber ?? "—"],
              ["RERA", x.reraNumber ?? "—"],
              ["Joined", formatDate(x.joinedAt)],
              ["Last login", timeAgo(x.lastLoginAt)],
            ]}
          />
        </div>

        {x.type === "developer" && (
          <div className="flex items-center justify-between gap-4 rounded-lg border p-3.5">
            <div>
              <p className="text-sm font-medium">Featured developer</p>
              <p className="text-xs text-muted-foreground">Shown in the "Top developers" strip on the homepage.</p>
            </div>
            <Switch checked={x.featured} onChange={() => admin.setFeaturedSeller(x.id, !x.featured)} label="Featured developer" />
          </div>
        )}

        <div>
          <SectionTitle
            action={
              <Link to="/verifications" className="text-xs font-semibold text-primary hover:underline dark:text-foreground">
                Open KYC queue
              </Link>
            }
          >
            KYC documents · <VerificationBadge status={x.verification} className="normal-case" />
          </SectionTitle>
          <DocumentList x={x} />
        </div>

        <div>
          <SectionTitle>Subscription</SectionTitle>
          {sub && plan ? (
            <div className="flex items-center justify-between gap-3 rounded-lg border p-3.5 text-sm">
              <div>
                <p className="font-semibold">{plan.name}</p>
                <p className="text-xs text-muted-foreground">
                  {daysUntil(sub.expiresAt) > 0 ? `Renews ${formatDate(sub.expiresAt)}` : `Expired ${formatDate(sub.expiresAt)}`} · {sub.autoRenew ? "Auto-renew on" : "Auto-renew off"}
                </p>
              </div>
              <SubscriptionBadge status={sub.status} />
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No active subscription.</p>
          )}
        </div>

        <div>
          <SectionTitle
            action={
              <Link to={`/listings?tab=all`} className="text-xs font-semibold text-primary hover:underline dark:text-foreground">
                All listings
              </Link>
            }
          >
            Listings ({x.listings.total})
          </SectionTitle>
          <ul className="divide-y rounded-lg border">
            {listings.map((l) => (
              <li key={l.id}>
                <Link to={`/listings?id=${l.id}`} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm hover:bg-muted/40">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{l.title}</span>
                    <span className="font-mono text-xs text-muted-foreground">{refOf(l)}</span>
                  </span>
                  <ListingBadge status={l.status} />
                </Link>
              </li>
            ))}
            {overview && listings.length === 0 && <li className="px-3.5 py-6 text-center text-sm text-muted-foreground">No listings yet.</li>}
          </ul>
        </div>
      </div>
      {change.modal}
    </Drawer>
  )
}

function DocumentList({ x }: { x: Seller }) {
  return (
    <ul className="divide-y rounded-lg border">
      {x.documents.map((d) => (
        <li key={d.id} className="flex flex-wrap items-center gap-3 px-3.5 py-2.5 text-sm">
          <TbFileText className="size-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0 flex-1">
            <p className="font-medium">{d.kind}</p>
            <p className="truncate text-xs text-muted-foreground">
              {d.fileName} · uploaded {timeAgo(d.uploadedAt)}
            </p>
            {d.note && <p className="text-xs text-destructive">{d.note}</p>}
          </div>
          {d.status === "pending" ? (
            <div className="flex gap-1.5">
              <button
                type="button"
                className={cn(btn.outline, btn.sm, "text-success")}
                onClick={() => {
                  admin.reviewDocument(x.id, d.id, "verified")
                  toast.add({ title: `${d.kind} verified`, type: "success", timeout: 1600 })
                }}
              >
                <TbCheck />
                Verify
              </button>
              <button
                type="button"
                className={cn(btn.outline, btn.sm, "text-destructive")}
                onClick={() => {
                  admin.reviewDocument(x.id, d.id, "rejected", "Document unclear or does not match account details")
                  toast.add({ title: `${d.kind} rejected`, type: "info", timeout: 1600 })
                }}
              >
                <TbX />
                Reject
              </button>
            </div>
          ) : (
            <VerificationBadge status={d.status} />
          )}
        </li>
      ))}
    </ul>
  )
}

/** KYC queue for developers and brokers (and owners), plus featured developer control. */
export function VerificationsPage() {
  const [tab, setTab] = useState<"pending" | "rejected" | "verified">("pending")
  // Oldest first, so the queue is worked in the order sellers registered.
  const queue = useCursorTable<Seller>("sellers", "/admin/sellers", { verification: tab, sort: "oldest" }, { limit: 8 })
  const rows = queue.rows
  const featured = useCursorTable<Seller>("sellers", "/admin/sellers", { type: "developer", verification: "verified" }, { limit: 10 })
  const summary = useApi<SellerSummary>("/admin/sellers/summary", ["sellers"]).data

  return (
    <>
      <PageHeader title="Developer & broker KYC" description="Verify PAN, GST, RERA and licences before sellers get the verified badge." />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_22rem]">
        <div>
          <Tabs
            className="mb-4"
            value={tab}
            onChange={setTab}
            items={[
              { value: "pending", label: "Awaiting review", count: summary?.byVerification.pending },
              { value: "rejected", label: "Rejected", count: summary?.byVerification.rejected },
              { value: "verified", label: "Verified", count: summary?.byVerification.verified },
            ]}
          />
          {queue.loading ? (
            <Card className="h-40 animate-pulse" />
          ) : rows.length === 0 ? (
            <EmptyState icon={TbRosetteDiscountCheck} title="Queue is clear" body="No sellers in this state right now." />
          ) : (
            <div className="space-y-4">
              {rows.map((x) => {
                const done = x.documents.filter((d) => d.status === "verified").length
                return (
                  <Card key={x.id}>
                    <CardHeader
                      title={
                        <span className="flex flex-wrap items-center gap-2">
                          {x.company || x.name}
                          <span className="rounded-md bg-muted px-1.5 py-0.5 text-xs font-semibold text-muted-foreground">{SELLER_TYPE_LABELS[x.type]}</span>
                        </span>
                      }
                      description={`${refOf(x)} · ${x.name} · ${x.city} · registered ${timeAgo(x.joinedAt)}`}
                      action={<VerificationBadge status={x.verification} />}
                    />
                    <div className="space-y-3 p-5">
                      <div className="grid gap-2 text-sm sm:grid-cols-3">
                        <p>
                          <span className="text-muted-foreground">GSTIN</span>
                          <br />
                          <span className="font-mono text-xs">{x.gstNumber ?? "—"}</span>
                        </p>
                        <p>
                          <span className="text-muted-foreground">RERA</span>
                          <br />
                          <span className="font-mono text-xs">{x.reraNumber ?? "—"}</span>
                        </p>
                        <p>
                          <span className="text-muted-foreground">Documents</span>
                          <br />
                          <span className="font-semibold">
                            {done}/{x.documents.length} verified
                          </span>
                        </p>
                      </div>
                      <DocumentList x={x} />
                      {x.verification !== "verified" && (
                        <div className="flex flex-wrap justify-end gap-2 pt-1">
                          {x.verification === "pending" && (
                            <button
                              type="button"
                              className={cn(btn.outline, "text-destructive")}
                              onClick={() => {
                                admin.setSellerVerification(x.id, "rejected")
                                toast.add({ title: "KYC rejected", description: "Seller asked to re-upload documents.", type: "info", timeout: 2200 })
                              }}
                            >
                              Reject KYC
                            </button>
                          )}
                          <button
                            type="button"
                            className={btn.success}
                            onClick={() => {
                              admin.setSellerVerification(x.id, "verified")
                              toast.add({ title: `${x.company || x.name} verified`, description: "Verified badge is now shown on their profile.", type: "success", timeout: 2500 })
                            }}
                          >
                            <TbRosetteDiscountCheck />
                            Approve & verify
                          </button>
                        </div>
                      )}
                    </div>
                  </Card>
                )
              })}
              {(queue.hasPrev || queue.hasNext) && (
                <Card>
                  <CursorPagination table={queue} />
                </Card>
              )}
            </div>
          )}
        </div>

        <Card className="h-fit">
          <CardHeader title="Featured developers" description="Homepage 'Top developers' strip" />
          <ul className="divide-y">
            {featured.rows.map((x) => (
              <li key={x.id} className="flex items-center gap-3 px-5 py-3">
                <Identity name={x.company || x.name} sub={x.city} className="flex-1" />
                <Switch checked={x.featured} onChange={() => admin.setFeaturedSeller(x.id, !x.featured)} label={`Feature ${x.company}`} />
              </li>
            ))}
            {!featured.loading && featured.rows.length === 0 && <li className="px-5 py-6 text-center text-sm text-muted-foreground">No verified developers yet.</li>}
          </ul>
          {(featured.hasPrev || featured.hasNext) && <CursorPagination table={featured} />}
        </Card>
      </div>
    </>
  )
}
