import { useMemo, useState } from "react"
import { Link, useSearchParams } from "react-router"
import {
  TbAlarm,
  TbCalendar,
  TbDownload,
  TbMail,
  TbMessageCircle,
  TbNotebook,
  TbPhoneCall,
  TbPhone,
  TbUserCheck,
} from "react-icons/tb"

import { LeadBadge, PriorityBadge, VisitBadge } from "@/components/badges"
import { Drawer } from "@/components/modal"
import {
  btn,
  BulkBar,
  Card,
  Checkbox,
  DL,
  EmptyState,
  Field,
  FilterSelect,
  PageHeader,
  Pagination,
  SearchInput,
  SectionTitle,
  Table,
  TableEmpty,
  Tabs,
  Toolbar,
  usePaged,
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
  refOf
} from "@/lib/format"
import { admin, adminName, byId, sellerName, useAdmin } from "@/lib/store"
import type { Lead, LeadActivity, LeadPriority, LeadSource, LeadStatus, VisitStatus } from "@/lib/types"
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
  const open = byId(s.leads, params.get("id") ?? undefined)

  // Super Admins oversee leads but are not assignees.
  const crmStaff = s.admins.filter((a) => a.status === "active" && !a.isSuperAdmin && s.roles.find((r) => r.id === a.roleId)?.permissions.includes("leads"))

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase()
    return s.leads
      .filter((l) => status === "all" || l.status === status)
      .filter((l) => source === "all" || l.source === source)
      .filter((l) => priority === "all" || l.priority === priority)
      .filter((l) => (assignee === "all" ? true : assignee === "unassigned" ? !l.assignedTo : l.assignedTo === assignee))
      .filter((l) => !term || [l.name, l.id, l.phone, l.email, byId(s.listings, l.listingId)?.title ?? ""].some((v) => v.toLowerCase().includes(term)))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }, [s, status, source, priority, assignee, q])

  const paged = usePaged(rows, 12)
  const sel = useSelection(paged.slice.map((l) => l.id))
  const conversion = Math.round((s.leads.filter((l) => l.status === "converted").length / Math.max(1, s.leads.length)) * 1000) / 10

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
        description={`Every enquiry from the website, ads and WhatsApp gets a lead ID. Conversion rate ${conversion}%.`}
        actions={
          <button
            type="button"
            className={btn.outline}
            onClick={() =>
              downloadCsv("leads.csv", [
                ["Lead ID", "Name", "Phone", "Email", "Listing", "Seller", "Source", "UTM campaign", "Type", "Status", "Priority", "Assigned to", "Created"],
                ...rows.map((l) => [
                  l.id,
                  l.name,
                  l.phone,
                  l.email,
                  l.listingId,
                  sellerName(s, l.sellerId),
                  SOURCE_LABELS[l.source],
                  l.utm?.campaign ?? "",
                  ENQUIRY_TYPE_LABELS[l.enquiryType],
                  LEAD_STATUS_LABELS[l.status],
                  l.priority,
                  adminName(s, l.assignedTo),
                  formatDate(l.createdAt),
                ]),
              ])
            }
          >
            <TbDownload />
            Export
          </button>
        }
      />

      {/* Pipeline strip doubles as a status filter. */}
      <div className="no-scrollbar mb-6 flex gap-2 overflow-x-auto pb-1">
        {LEAD_STATUS_ORDER.map((st) => {
          const n = s.leads.filter((l) => l.status === st).length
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
              <p className="font-heading text-xl font-bold tabular-nums">{n}</p>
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
          { value: "all", label: "All leads", count: s.leads.length },
          { value: "followups", label: "Follow-ups", count: s.leads.filter((l) => l.nextFollowUpAt).length },
          { value: "visits", label: "Site visits", count: s.visits.length },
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
                  toast.add({ title: `${count} leads assigned to ${adminName(s, assignTo)}`, type: "success", timeout: 2200 })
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
              <FilterSelect label="Status" value={status} onChange={setStatus} options={[{ value: "all", label: "Any status" }, ...LEAD_STATUS_ORDER.map((v) => ({ value: v, label: LEAD_STATUS_LABELS[v] }))]} />
              <FilterSelect
                label="Source"
                value={source}
                onChange={setSource}
                options={[{ value: "all", label: "All sources" }, ...Object.entries(SOURCE_LABELS).map(([v, l]) => ({ value: v as LeadSource, label: l }))]}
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
                options={[{ value: "all", label: "Any priority" }, ...(["hot", "high", "medium", "low"] as const).map((p) => ({ value: p, label: PRIORITY_LABELS[p] }))]}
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
            {paged.slice.map((l) => {
              const listing = byId(s.listings, l.listingId)
              return (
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
                    <p className="truncate font-medium">{listing?.title}</p>
                    <p className="truncate text-xs text-muted-foreground">{sellerName(s, l.sellerId)}</p>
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
              )
            })}
            {paged.slice.length === 0 && <TableEmpty cols={8} />}
          </Table>
          <Pagination paged={paged} />
        </Card>
      )}

      {tab === "followups" && <FollowUps onOpen={setOpen} />}
      {tab === "visits" && <Visits onOpen={setOpen} />}

      {open && <LeadDrawer l={open} onClose={() => setOpen(null)} />}
    </>
  )
}

function FollowUps({ onOpen }: { onOpen: (id: string) => void }) {
  const s = useAdmin()
  const rows = s.leads.filter((l) => l.nextFollowUpAt).sort((a, b) => a.nextFollowUpAt!.localeCompare(b.nextFollowUpAt!))
  const groups = [
    { label: "Overdue", rows: rows.filter((l) => new Date(l.nextFollowUpAt!) < new Date()), tone: "text-destructive" },
    { label: "Today", rows: rows.filter((l) => new Date(l.nextFollowUpAt!) >= new Date() && new Date(l.nextFollowUpAt!).toDateString() === new Date().toDateString()), tone: "text-brand" },
    { label: "Upcoming", rows: rows.filter((l) => new Date(l.nextFollowUpAt!) >= new Date() && new Date(l.nextFollowUpAt!).toDateString() !== new Date().toDateString()), tone: "text-foreground" },
  ]
  if (!rows.length) return <EmptyState icon={TbAlarm} title="No follow-ups scheduled" body="Set a follow-up from any lead to see it here." />
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {groups.map((g) => (
        <Card key={g.label}>
          <div className="flex items-center justify-between border-b px-5 py-3">
            <h2 className={cn("font-bold", g.tone)}>{g.label}</h2>
            <span className="rounded-full bg-muted px-2 text-xs font-bold tabular-nums">{g.rows.length}</span>
          </div>
          <ul className="divide-y">
            {g.rows.map((l) => (
              <li key={l.id}>
                <button type="button" onClick={() => onOpen(l.id)} className="w-full px-5 py-3 text-left hover:bg-muted/40">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{l.name}</span>
                    <PriorityBadge priority={l.priority} />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(l.nextFollowUpAt!)} · {adminName(s, l.assignedTo)}
                  </p>
                  <p className="mt-1 truncate text-xs text-muted-foreground">{byId(s.listings, l.listingId)?.title}</p>
                </button>
              </li>
            ))}
            {g.rows.length === 0 && <li className="px-5 py-8 text-center text-sm text-muted-foreground">Nothing here.</li>}
          </ul>
        </Card>
      ))}
    </div>
  )
}

function Visits({ onOpen }: { onOpen: (id: string) => void }) {
  const s = useAdmin()
  const [status, setStatus] = useState<"all" | VisitStatus>("all")
  const rows = s.visits.filter((v) => status === "all" || v.status === status).sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt))
  return (
    <Card>
      <Toolbar>
        <FilterSelect label="Visit status" value={status} onChange={setStatus} options={[{ value: "all", label: "All visits" }, ...Object.entries(VISIT_STATUS_LABELS).map(([v, l]) => ({ value: v as VisitStatus, label: l }))]} />
        <p className="ml-auto text-xs text-muted-foreground">
          {s.visits.filter((v) => v.status === "completed").length} completed · {s.visits.filter((v) => v.status === "no_show").length} no-shows
        </p>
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
        {rows.map((v) => (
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
            <td className="max-w-60 truncate">{byId(s.listings, v.listingId)?.title}</td>
            <td className="whitespace-nowrap">{sellerName(s, v.sellerId)}</td>
            <td onClick={(e) => e.stopPropagation()}>
              <select
                aria-label="Visit status"
                className="field h-8 w-auto text-xs"
                value={v.status}
                onChange={(e) => {
                  admin.setVisitStatus(v.id, e.target.value as VisitStatus)
                  toast.add({ title: `Visit marked ${VISIT_STATUS_LABELS[e.target.value as VisitStatus].toLowerCase()}`, type: "success", timeout: 1600 })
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
        {rows.length === 0 && <TableEmpty cols={6} />}
      </Table>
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
  const listing = byId(s.listings, l.listingId)
  const visit = s.visits.find((v) => v.leadId === l.id)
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
                toast.add({ title: `Status: ${LEAD_STATUS_LABELS[e.target.value as LeadStatus]}`, type: "success", timeout: 1500 })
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
                void admin.assignLeads([l.id], to).then((ok) => ok && toast.add({ title: `Assigned to ${adminName(s, to)}`, type: "success", timeout: 1500 }))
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
              ["Buyer account", l.buyerId ? <Link key="b" to={`/buyers?id=${l.buyerId}`} className="font-mono text-xs hover:underline">{l.buyerId}</Link> : "Guest enquiry"],
              ["Source", SOURCE_LABELS[l.source]],
              ...(l.utm ? ([["UTM", <span key="u" className="font-mono text-xs">{`${l.utm.source} / ${l.utm.medium} / ${l.utm.campaign}`}</span>]] as [string, React.ReactNode][]) : []),
              ["Property", listing ? <Link key="l" to={`/listings?id=${listing.id}`} className="hover:underline">{listing.title}</Link> : "—"],
              ["Seller", sellerName(s, l.sellerId)],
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
                toast.add({ title: "Follow-up scheduled", type: "success", timeout: 1600 })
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
                  <button key={t} type="button" onClick={() => setNoteType(t)} className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium capitalize", noteType === t && "border-primary bg-primary/8")}>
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
