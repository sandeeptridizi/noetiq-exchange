import { useState } from "react"
import { Link, useSearchParams } from "react-router"
import { TbAlarm, TbCalendar, TbDownload, TbMail, TbMessageCircle, TbNotebook, TbPhoneCall, TbPhone, TbUserCheck } from "react-icons/tb"

import { LeadBadge, PriorityBadge, VisitBadge } from "@/components/badges"
import { Drawer } from "@/components/modal"
import {
  btn,
  BulkBar,
  Card,
  Checkbox,
  CursorPagination,
  DL,
  EmptyState,
  Field,
  FilterSelect,
  PageHeader,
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
  ENQUIRY_TYPE_LABELS,
  formatDate,
  formatDateTime,
  formatPhone,
  LEAD_STATUS_LABELS,
  LEAD_STATUS_ORDER,
  PRIORITY_LABELS,
  SOURCE_LABELS,
  timeAgo,
  VISIT_STATUS_LABELS,
  refOf,
} from "@/lib/format"
import { errorMessage } from "@/lib/http"
import { fetchAll, useApi, useCursorTable, useRecord } from "@/lib/lists"
import { admin, adminName, useAdmin } from "@/lib/store"
import type { Lead, LeadActivity, LeadPriority, LeadSource, LeadStatus, LeadSummary, SiteVisit, VisitStatus } from "@/lib/types"
import { cn } from "@/lib/utils"

type Tab = "all" | "followups" | "visits"

export function LeadsPage() {
  const s = useAdmin()
  const [params, setParams] = useSearchParams()
  const [tab, setTab] = useState<Tab>((params.get("tab") as Tab) || "all")
  const [status, setStatus] = useState<"all" | LeadStatus>("all")
  const [source, setSource] = useState<"all" | LeadSource>("all")
  const [assignee, setAssignee] = useState(params.get("assignee") || "all")
  const [priority, setPriority] = useState<"all" | LeadPriority>("all")
  const [q, setQ] = useState("")
  const [assignTo, setAssignTo] = useState("")
  const [exporting, setExporting] = useState(false)
  const table = useCursorTable<Lead>("leads", "/admin/leads", { status, source, assignee, priority, q }, { enabled: tab === "all" })
  const summary = useApi<LeadSummary>("/admin/leads/summary", ["leads", "visits"]).data
  const open = useRecord("leads", "/admin/leads", params.get("id"), table.rows)

  // Super Admins oversee leads but are not assignees.
  const crmStaff = s.admins.filter((a) => a.status === "active" && !a.isSuperAdmin && s.roles.find((r) => r.id === a.roleId)?.permissions.includes("leads"))

  const sel = useSelection(table.rows.map((l) => l.id))
  const conversion = summary ? Math.round((summary.byStatus.converted / Math.max(1, summary.total)) * 1000) / 10 : null

  const setOpen = (id: string | null) => {
    const next = new URLSearchParams(params)
    if (id) next.set("id", id)
    else next.delete("id")
    setParams(next, { replace: true })
  }

  return (
    <>
      <PageHeader
        title="Leads & enquiries"
        description={`Every enquiry from the website, ads and WhatsApp gets a lead ID.${conversion === null ? "" : ` Conversion rate ${conversion}%.`}`}
        actions={
          <button
            type="button"
            className={btn.outline}
            disabled={exporting}
            onClick={async () => {
              setExporting(true)
              try {
                // Every lead matching the current filters, read page by page.
                const rows = await fetchAll<Lead>("/admin/leads", table.params)
                downloadCsv("leads.csv", [
                  ["Lead ID", "Name", "Phone", "Email", "Listing", "Seller", "Source", "UTM campaign", "Type", "Status", "Priority", "Assigned to", "Created"],
                  ...rows.map((l) => [
                    l.id,
                    l.name,
                    l.phone,
                    l.email,
                    l.listingId,
                    l.seller?.name ?? "",
                    SOURCE_LABELS[l.source],
                    l.utm?.campaign ?? "",
                    ENQUIRY_TYPE_LABELS[l.enquiryType],
                    LEAD_STATUS_LABELS[l.status],
                    l.priority,
                    adminName(s, l.assignedTo),
                    formatDate(l.createdAt),
                  ]),
                ])
              } catch (e) {
                toast.add({
                  title: "Export failed",
                  description: errorMessage(e),
                  type: "error",
                })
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

      {/* Pipeline strip doubles as a status filter. */}
      <div className="mb-6 no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {LEAD_STATUS_ORDER.map((st) => {
          const active = status === st
          return (
            <button
              key={st}
              type="button"
              onClick={() => {
                setTab("all")
                setStatus(active ? "all" : st)
              }}
              className={cn("min-w-32 flex-1 rounded-xl border bg-card px-3 py-2.5 text-left transition hover:border-foreground/30", active && "border-primary ring-2 ring-primary/15")}
            >
              <p className="font-heading text-xl font-bold tabular-nums">{summary?.byStatus[st] ?? "—"}</p>
              <p className="text-xs text-muted-foreground">{LEAD_STATUS_LABELS[st]}</p>
            </button>
          )
        })}
      </div>

      <Tabs
        className="mb-4"
        value={tab}
        onChange={setTab}
        items={[
          { value: "all", label: "All leads", count: summary?.total },
          {
            value: "followups",
            label: "Follow-ups",
            count: summary?.followUps.total,
          },
          {
            value: "visits",
            label: "Site visits",
            count: summary?.visits.total,
          },
        ]}
      />

      {tab === "all" && (
        <Card>
          <BulkBar count={sel.selected.length} onClear={sel.clear}>
            <select aria-label="Assign to" className="field h-8 w-auto text-xs" value={assignTo} onChange={(e) => setAssignTo(e.target.value)}>
              <option value="">Assign to…</option>
              {crmStaff.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              className={cn(btn.primary, btn.sm)}
              disabled={!assignTo}
              onClick={() => {
                const count = sel.selected.length
                void admin.assignLeads(sel.selected, assignTo).then((ok) => {
                  if (!ok) return
                  toast.add({
                    title: `${count} leads assigned to ${adminName(s, assignTo)}`,
                    type: "success",
                    timeout: 2200,
                  })
                  sel.clear()
                })
              }}
            >
              <TbUserCheck />
              Assign
            </button>
          </BulkBar>
          {sel.selected.length === 0 && (
            <Toolbar>
              <SearchInput value={q} onChange={setQ} placeholder="Search name, phone, lead ID, listing" />
              <FilterSelect
                label="Status"
                value={status}
                onChange={setStatus}
                options={[
                  { value: "all", label: "Any status" },
                  ...LEAD_STATUS_ORDER.map((v) => ({
                    value: v,
                    label: LEAD_STATUS_LABELS[v],
                  })),
                ]}
              />
              <FilterSelect
                label="Source"
                value={source}
                onChange={setSource}
                options={[
                  { value: "all", label: "All sources" },
                  ...Object.entries(SOURCE_LABELS).map(([v, l]) => ({
                    value: v as LeadSource,
                    label: l,
                  })),
                ]}
              />
              <FilterSelect
                label="Assignee"
                value={assignee}
                onChange={setAssignee}
                options={[{ value: "all", label: "Anyone" }, { value: "unassigned", label: "Unassigned" }, ...crmStaff.map((a) => ({ value: a.id, label: a.name }))]}
              />
              <FilterSelect
                label="Priority"
                value={priority}
                onChange={setPriority}
                options={[
                  { value: "all", label: "Any priority" },
                  ...(["hot", "high", "medium", "low"] as const).map((p) => ({
                    value: p,
                    label: PRIORITY_LABELS[p],
                  })),
                ]}
              />
            </Toolbar>
          )}
          <Table
            head={
              <>
                <th className="w-10">
                  <Checkbox label="Select all" checked={sel.all} indeterminate={sel.some} onChange={sel.toggleAll} />
                </th>
                <th>Lead</th>
                <th>Property & seller</th>
                <th>Source</th>
                <th>Status</th>
                <th>Priority</th>
                <th>Assigned</th>
                <th>Created</th>
              </>
            }
          >
            {table.rows.map((l) => (
              <tr key={l.id} className={cn("cursor-pointer hover:bg-muted/40", sel.has(l.id) && "bg-primary/5")} onClick={() => setOpen(l.id)}>
                <td>
                  <Checkbox label={`Select ${refOf(l)}`} checked={sel.has(l.id)} onChange={() => sel.toggle(l.id)} />
                </td>
                <td className="min-w-48">
                  <p className="font-semibold">{l.name}</p>
                  <p className="text-xs text-muted-foreground">
                    <span className="font-mono">{refOf(l)}</span> · {formatPhone(l.phone)}
                  </p>
                </td>
                <td className="max-w-64 min-w-52">
                  <p className="truncate font-medium">{l.listing?.title}</p>
                  <p className="truncate text-xs text-muted-foreground">{l.seller?.name}</p>
                </td>
                <td className="whitespace-nowrap">
                  {SOURCE_LABELS[l.source]}
                  {l.utm && <p className="font-mono text-[0.7rem] text-muted-foreground">utm: {l.utm.campaign}</p>}
                </td>
                <td>
                  <LeadBadge status={l.status} />
                </td>
                <td>
                  <PriorityBadge priority={l.priority} />
                </td>
                <td className="whitespace-nowrap">{l.assignedTo ? adminName(s, l.assignedTo) : <span className="text-xs font-semibold text-brand">Unassigned</span>}</td>
                <td className="text-xs whitespace-nowrap text-muted-foreground">{timeAgo(l.createdAt)}</td>
              </tr>
            ))}
            {table.loading && <TableLoading cols={8} />}
            {!table.loading && table.rows.length === 0 && <TableEmpty cols={8} />}
          </Table>
          <CursorPagination table={table} />
        </Card>
      )}

      {tab === "followups" && <FollowUps summary={summary} onOpen={setOpen} />}
      {tab === "visits" && <Visits summary={summary} onOpen={setOpen} />}

      {open && <LeadDrawer l={open} onClose={() => setOpen(null)} />}
    </>
  )
}

const FOLLOW_UP_GROUPS = [
  { window: "overdue", label: "Overdue", tone: "text-destructive" },
  { window: "today", label: "Today", tone: "text-brand" },
  { window: "upcoming", label: "Upcoming", tone: "text-foreground" },
] as const

function FollowUps({ summary, onOpen }: { summary?: LeadSummary; onOpen: (id: string) => void }) {
  if (summary && !summary.followUps.total) return <EmptyState icon={TbAlarm} title="No follow-ups scheduled" body="Set a follow-up from any lead to see it here." />
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {FOLLOW_UP_GROUPS.map((g) => (
        <FollowUpGroup key={g.window} group={g} count={summary?.followUps[g.window]} onOpen={onOpen} />
      ))}
    </div>
  )
}

/** One column of the follow-ups board: its own page of leads, soonest first. */
function FollowUpGroup({ group, count, onOpen }: { group: (typeof FOLLOW_UP_GROUPS)[number]; count?: number; onOpen: (id: string) => void }) {
  const s = useAdmin()
  const table = useCursorTable<Lead>("leads", "/admin/leads", { followUp: group.window }, { limit: 8 })
  return (
    <Card>
      <div className="flex items-center justify-between border-b px-5 py-3">
        <h2 className={cn("font-bold", group.tone)}>{group.label}</h2>
        <span className="rounded-full bg-muted px-2 text-xs font-bold tabular-nums">{count ?? "—"}</span>
      </div>
      <ul className="divide-y">
        {table.rows.map((l) => (
          <li key={l.id}>
            <button type="button" onClick={() => onOpen(l.id)} className="w-full px-5 py-3 text-left hover:bg-muted/40">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">{l.name}</span>
                <PriorityBadge priority={l.priority} />
              </div>
              <p className="text-xs text-muted-foreground">
                {l.nextFollowUpAt && formatDateTime(l.nextFollowUpAt)} · {adminName(s, l.assignedTo)}
              </p>
              <p className="mt-1 truncate text-xs text-muted-foreground">{l.listing?.title}</p>
            </button>
          </li>
        ))}
        {table.loading && (
          <li className="px-5 py-3" aria-hidden>
            <div className="h-10 animate-pulse rounded bg-muted" />
          </li>
        )}
        {!table.loading && table.rows.length === 0 && <li className="px-5 py-8 text-center text-sm text-muted-foreground">Nothing here.</li>}
      </ul>
      {(table.hasPrev || table.hasNext || table.error) && <CursorPagination table={table} />}
    </Card>
  )
}

function Visits({ summary, onOpen }: { summary?: LeadSummary; onOpen: (id: string) => void }) {
  const [status, setStatus] = useState<"all" | VisitStatus>("all")
  const table = useCursorTable<SiteVisit>("visits", "/admin/site-visits", {
    status,
  })
  return (
    <Card>
      <Toolbar>
        <FilterSelect
          label="Visit status"
          value={status}
          onChange={setStatus}
          options={[
            { value: "all", label: "All visits" },
            ...Object.entries(VISIT_STATUS_LABELS).map(([v, l]) => ({
              value: v as VisitStatus,
              label: l,
            })),
          ]}
        />
        {summary && (
          <p className="ml-auto text-xs text-muted-foreground">
            {summary.visits.byStatus.completed} completed · {summary.visits.byStatus.no_show} no-shows
          </p>
        )}
      </Toolbar>
      <Table
        head={
          <>
            <th>When</th>
            <th>Buyer</th>
            <th>Property</th>
            <th>Seller</th>
            <th>Status</th>
            <th>Feedback</th>
          </>
        }
      >
        {table.rows.map((v) => (
          <tr key={v.id} className="cursor-pointer hover:bg-muted/40" onClick={() => onOpen(v.leadId)}>
            <td className="whitespace-nowrap">
              <p className="flex items-center gap-1.5 font-medium">
                <TbCalendar className="size-3.5 text-muted-foreground" />
                {formatDateTime(v.scheduledAt)}
              </p>
              <p className="font-mono text-xs text-muted-foreground">{refOf(v)}</p>
            </td>
            <td>
              <p className="font-medium">{v.buyerName}</p>
              <p className="text-xs text-muted-foreground">{formatPhone(v.buyerPhone)}</p>
            </td>
            <td className="max-w-60 truncate">{v.listing?.title}</td>
            <td className="whitespace-nowrap">{v.seller?.name}</td>
            <td onClick={(e) => e.stopPropagation()}>
              <select
                aria-label="Visit status"
                className="field h-8 w-auto text-xs"
                value={v.status}
                onChange={(e) => {
                  admin.setVisitStatus(v.id, e.target.value as VisitStatus)
                  toast.add({
                    title: `Visit marked ${VISIT_STATUS_LABELS[e.target.value as VisitStatus].toLowerCase()}`,
                    type: "success",
                    timeout: 1600,
                  })
                }}
              >
                {Object.entries(VISIT_STATUS_LABELS).map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </select>
            </td>
            <td className="max-w-56 text-xs text-muted-foreground">{v.feedback ?? "—"}</td>
          </tr>
        ))}
        {table.loading && <TableLoading cols={6} />}
        {!table.loading && table.rows.length === 0 && <TableEmpty cols={6} />}
      </Table>
      <CursorPagination table={table} />
    </Card>
  )
}

const ACTIVITY_ICON: Record<LeadActivity["type"], typeof TbPhone> = {
  note: TbNotebook,
  call: TbPhoneCall,
  email: TbMail,
  whatsapp: TbMessageCircle,
  status_change: TbUserCheck,
  assignment: TbUserCheck,
  site_visit: TbCalendar,
  follow_up: TbAlarm,
}

function LeadDrawer({ l, onClose }: { l: Lead; onClose: () => void }) {
  const s = useAdmin()
  const [noteType, setNoteType] = useState<LeadActivity["type"]>("note")
  const [note, setNote] = useState("")
  const [follow, setFollow] = useState("")
  const { listing, visit } = l
  // Super Admins oversee leads but are not assignees.
  const crmStaff = s.admins.filter((a) => a.status === "active" && !a.isSuperAdmin && s.roles.find((r) => r.id === a.roleId)?.permissions.includes("leads"))

  return (
    <Drawer
      open
      onClose={onClose}
      title={l.name}
      description={
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-mono">{refOf(l)}</span> · {ENQUIRY_TYPE_LABELS[l.enquiryType]} · {timeAgo(l.createdAt)}
        </span>
      }
      footer={
        <>
          <a href={`tel:+91${l.phone}`} className={cn(btn.primary, "flex-1")}>
            <TbPhone />
            Call
          </a>
          <a href={`https://wa.me/91${l.phone}`} target="_blank" rel="noreferrer" className={cn(btn.outline, "flex-1")}>
            <TbMessageCircle />
            WhatsApp
          </a>
          <a href={`mailto:${l.email}`} className={cn(btn.outline, "flex-1")}>
            <TbMail />
            Email
          </a>
        </>
      }
    >
      <div className="space-y-6 p-6">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Status" htmlFor="ld-status">
            <select
              id="ld-status"
              className="field"
              value={l.status}
              onChange={(e) => {
                admin.setLeadStatus(l.id, e.target.value as LeadStatus)
                toast.add({
                  title: `Status: ${LEAD_STATUS_LABELS[e.target.value as LeadStatus]}`,
                  type: "success",
                  timeout: 1500,
                })
              }}
            >
              {LEAD_STATUS_ORDER.map((st) => (
                <option key={st} value={st}>
                  {LEAD_STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Priority" htmlFor="ld-priority">
            <select id="ld-priority" className="field" value={l.priority} onChange={(e) => admin.setLeadPriority(l.id, e.target.value as LeadPriority)}>
              {(["hot", "high", "medium", "low"] as const).map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_LABELS[p]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Assigned to" htmlFor="ld-assign">
            <select
              id="ld-assign"
              className="field"
              value={l.assignedTo ?? ""}
              onChange={(e) => {
                if (!e.target.value) return
                const to = e.target.value
                void admin.assignLeads([l.id], to).then(
                  (ok) =>
                    ok &&
                    toast.add({
                      title: `Assigned to ${adminName(s, to)}`,
                      type: "success",
                      timeout: 1500,
                    })
                )
              }}
            >
              <option value="" disabled>
                Unassigned
              </option>
              {crmStaff.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <p className="rounded-lg bg-muted/60 px-3.5 py-3 text-sm italic">“{l.message}”</p>

        <div>
          <SectionTitle>Buyer & enquiry</SectionTitle>
          <DL
            items={[
              ["Phone", formatPhone(l.phone)],
              ["Email", l.email],
              [
                "Buyer account",
                l.buyerId ? (
                  <Link key="b" to={`/buyers?id=${l.buyerId}`} className="font-mono text-xs hover:underline">
                    {l.buyerId}
                  </Link>
                ) : (
                  "Guest enquiry"
                ),
              ],
              ["Source", SOURCE_LABELS[l.source]],
              ...(l.utm ? ([["UTM", <span key="u" className="font-mono text-xs">{`${l.utm.source} / ${l.utm.medium} / ${l.utm.campaign}`}</span>]] as [string, React.ReactNode][]) : []),
              [
                "Property",
                listing ? (
                  <Link key="l" to={`/listings?id=${listing.id}`} className="hover:underline">
                    {listing.title}
                  </Link>
                ) : (
                  "—"
                ),
              ],
              ["Seller", l.seller?.name ?? "—"],
              ["Site visit", visit ? <VisitBadge key="v" status={visit.status} /> : "Not requested"],
            ]}
          />
        </div>

        <div>
          <SectionTitle>Follow-up reminder</SectionTitle>
          <div className="flex flex-wrap items-center gap-2">
            <input type="datetime-local" aria-label="Follow-up time" className="field w-auto flex-1" value={follow} onChange={(e) => setFollow(e.target.value)} />
            <button
              type="button"
              className={btn.outline}
              disabled={!follow}
              onClick={() => {
                admin.setFollowUp(l.id, new Date(follow).toISOString())
                setFollow("")
                toast.add({
                  title: "Follow-up scheduled",
                  type: "success",
                  timeout: 1600,
                })
              }}
            >
              <TbAlarm />
              Set
            </button>
          </div>
          {l.nextFollowUpAt && (
            <p className={cn("mt-2 text-sm", new Date(l.nextFollowUpAt) < new Date() ? "font-semibold text-destructive" : "text-muted-foreground")}>
              Next: {formatDateTime(l.nextFollowUpAt)} ({timeAgo(l.nextFollowUpAt)}){" "}
              <button type="button" className="ml-1 text-xs font-semibold text-primary hover:underline dark:text-foreground" onClick={() => admin.setFollowUp(l.id, undefined)}>
                Clear
              </button>
            </p>
          )}
        </div>

        <div>
          <SectionTitle>Log activity</SectionTitle>
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (!note.trim()) return
              void admin.addLeadActivity(l.id, noteType, note.trim()).then((ok) => ok && setNote(""))
            }}
          >
            <div className="flex gap-1.5">
              {(["note", "call", "whatsapp", "email"] as const).map((t) => {
                const Icon = ACTIVITY_ICON[t]
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setNoteType(t)}
                    className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium capitalize", noteType === t && "border-primary bg-primary/8")}
                  >
                    <Icon className="size-3.5" />
                    {t === "whatsapp" ? "WhatsApp" : t}
                  </button>
                )
              })}
            </div>
            <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What happened?" aria-label="Activity note" className="field h-auto py-2" />
            <div className="flex justify-end">
              <button type="submit" className={cn(btn.primary, btn.sm)} disabled={!note.trim()}>
                Add to timeline
              </button>
            </div>
          </form>
        </div>

        <div>
          <SectionTitle>Communication history</SectionTitle>
          <ol className="space-y-4">
            {l.activities.map((a) => {
              const Icon = ACTIVITY_ICON[a.type]
              return (
                <li key={a.id} className="flex gap-3 text-sm">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block">{a.text}</span>
                    <span className="text-xs text-muted-foreground">
                      {a.by} · {formatDateTime(a.at)}
                    </span>
                  </span>
                </li>
              )
            })}
          </ol>
        </div>
      </div>
    </Drawer>
  )
}
