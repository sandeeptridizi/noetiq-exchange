import { useState, type FormEvent } from "react"
import { useSearchParams } from "react-router"
import {
  TbAlarm,
  TbBellRinging,
  TbCalendarPlus,
  TbCircleCheck,
  TbClock,
  TbDownload,
  TbFlame,
  TbLayoutKanban,
  TbMail,
  TbMessageCircle,
  TbNotebook,
  TbPhone,
  TbPlus,
  TbSearch,
  TbSparkles,
  TbTable,
  TbTrophy,
  TbUserPlus,
  TbUsers,
} from "react-icons/tb"
import type { IconType } from "react-icons"

import { Drawer, Modal } from "@/components/modal"
import { SearchPicker, searchListings, searchProjects, type PickerOption } from "@/components/search-picker"
import {
  btn,
  Card,
  EmptyState,
  Field,
  LeadStatusBadge,
  ListNotice,
  LoadMore,
  PageHeader,
  PriorityBadge,
  StatCard,
  Tabs,
} from "@/components/shared"
import { toast } from "@/components/ui/toast"
import {
  ENQUIRY_TYPE_LABELS,
  formatDate,
  formatDateTime,
  formatINR,
  isBefore,
  LEAD_STATUS_LABELS,
  LEAD_STATUS_ORDER,
  localDate,
  maskPhone,
  PRIORITY_LABELS,
  SOURCE_LABELS,
  timeAgo,
} from "@/lib/format"
import { ApiError, seller, useSeller } from "@/lib/store"
import { toastError } from "@/lib/toast-error"
import type { EnquiryType, Lead, LeadActivityType, LeadPriority, LeadSource, LeadStatus, SiteVisit } from "@/lib/types"
import { fetchAll, toQuery, useCursorList, useDebounced, useFetch, useRecord } from "@/lib/use-cursor-list"
import { cn } from "@/lib/utils"

const ACTIVITY_ICON: Record<LeadActivityType, IconType> = {
  created: TbSparkles,
  note: TbNotebook,
  call: TbPhone,
  email: TbMail,
  whatsapp: TbMessageCircle,
  status_change: TbCircleCheck,
  site_visit: TbCalendarPlus,
  follow_up: TbAlarm,
}

function propertyName(lead: Lead) {
  return lead.listingTitle ?? lead.projectName ?? "General enquiry"
}

/** Listings, and projects for developers and brokers, matching the search. */
function searchProperties(q: string, withProjects: boolean) {
  return Promise.all([searchListings(q), withProjects ? searchProjects(q) : Promise.resolve([])]).then(([a, b]) => [...a, ...b])
}

function exportCsv(leads: Lead[]) {
  const header = ["Lead ID", "Name", "Phone", "Email", "Company", "Property", "Source", "Type", "Status", "Priority", "Budget", "Received"]
  const esc = (v: string | number | undefined) => `"${String(v ?? "").replace(/"/g, '""')}"`
  const rows = leads.map((l) =>
    [l.code, l.name, l.phone, l.email, l.company, propertyName(l), SOURCE_LABELS[l.source], ENQUIRY_TYPE_LABELS[l.type], LEAD_STATUS_LABELS[l.status], PRIORITY_LABELS[l.priority], l.budget, formatDate(l.createdAt)].map(esc).join(",")
  )
  const blob = new Blob([[header.join(","), ...rows].join("\n")], { type: "text/csv" })
  const a = document.createElement("a")
  a.href = URL.createObjectURL(blob)
  a.download = `noetiq-leads-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
}

export function LeadsPage() {
  const s = useSeller()
  const [params, setParams] = useSearchParams()
  const status = (params.get("status") as LeadStatus | null) ?? "all"
  const openId = params.get("lead")
  const [view, setView] = useState<"table" | "board">("table")
  const [q, setQ] = useState("")
  const [source, setSource] = useState<LeadSource | "">("")
  const [priority, setPriority] = useState<LeadPriority | "">("")
  const [property, setProperty] = useState<PickerOption | null>(null)
  const [adding, setAdding] = useState(false)
  const [exporting, setExporting] = useState(false)

  const setParam = (k: string, v: string | null) => {
    const next = new URLSearchParams(params)
    if (v === null) next.delete(k)
    else next.set(k, v)
    setParams(next, { replace: true })
  }

  // Search and filters run on the server; the tabs count what they match.
  const search = useDebounced(q.trim())
  const filters = {
    q: search,
    source,
    priority,
    listingId: property?.kind === "listing" ? property.id : undefined,
    projectId: property?.kind === "project" ? property.id : undefined,
  }
  const filtered = Boolean(search || source || priority || property)
  const byStatus = view === "table" && status !== "all" ? status : undefined
  const inView = (l: Lead) => !byStatus || l.status === byStatus
  const list = useCursorList<Lead>("/seller/leads", { ...filters, status: byStatus }, { topic: "leads", keep: inView, prepend: (l) => !filtered && inView(l) })
  const counted = useFetch<{ total: number; byStatus: Record<LeadStatus, number> }>(`/seller/leads/counts?${toQuery(filters)}`, "leads").data
  const counts = counted?.byStatus ?? s.overview.leads.byStatus
  const rows = list.items
  const { leads: totals } = s.overview
  const converted = totals.byStatus.converted

  // A lead opened from a link may not be on the pages loaded so far.
  const listed = rows.find((l) => l.id === openId)
  const opened = useRecord<Lead>(openId && !listed ? `/seller/leads/${openId}` : null, "leads")
  const lead = listed ?? opened.data

  async function exportRows() {
    setExporting(true)
    try {
      exportCsv(await fetchAll<Lead>("/seller/leads", { ...filters, status: byStatus }))
    } catch (error) {
      toastError(error)
    } finally {
      setExporting(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Leads & enquiries"
        description="Every enquiry from your listings, projects and ads, with a unique lead ID and full history."
        actions={
          <>
            <button type="button" className={btn.outline} onClick={() => void exportRows()} disabled={!rows.length || exporting}>
              <TbDownload /> {exporting ? "Exporting…" : "Export CSV"}
            </button>
            <button type="button" className={btn.primary} onClick={() => setAdding(true)}>
              <TbUserPlus /> Add lead
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard label="New, not contacted" value={totals.byStatus.new} icon={TbFlame} tone="brand" hint="Respond within 1 hour" />
        <StatCard label="Follow-ups due" value={totals.followUpsDue} icon={TbBellRinging} tone="info" hint="Today and overdue" />
        <StatCard label="Visits scheduled" value={counts.site_visit_scheduled ?? 0} icon={TbCalendarPlus} hint="Upcoming site visits" />
        <StatCard label="Converted" value={converted} icon={TbTrophy} tone="success" hint={`${Math.round((converted / Math.max(1, totals.total)) * 100)}% conversion`} />
      </div>

      <Card className="mt-6">
        <div className="flex items-end justify-between gap-3 px-4 pt-3 sm:px-5">
          {view === "table" ? (
            <Tabs
              className="flex-1 border-b-0"
              value={status}
              onChange={(v) => setParam("status", v === "all" ? null : v)}
              items={[{ value: "all" as const, label: "All", count: counted?.total ?? totals.total }, ...LEAD_STATUS_ORDER.map((st) => ({ value: st, label: LEAD_STATUS_LABELS[st], count: counts[st] ?? 0 }))]}
            />
          ) : (
            <p className="pb-3 text-sm text-muted-foreground">Drag a card to another column to change its status.</p>
          )}
          <div className="mb-2 flex shrink-0 rounded-lg border bg-card p-0.5">
            {([
              ["table", TbTable, "Table view"],
              ["board", TbLayoutKanban, "Board view"],
            ] as const).map(([v, Icon, label]) => (
              <button key={v} type="button" onClick={() => setView(v)} aria-label={label} aria-pressed={view === v} className={cn("rounded-md p-1.5", view === v ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
                <Icon className="size-4" />
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 border-y bg-muted/30 px-4 py-3 sm:px-5">
          <div className="relative min-w-56 flex-1">
            <TbSearch className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, phone, email or lead ID" className="field pl-9" aria-label="Search leads" />
          </div>
          <SearchPicker
            className="w-full sm:w-56"
            value={property}
            onChange={setProperty}
            search={(term) => searchProperties(term, s.user?.sellerType !== "owner")}
            placeholder="Search listings and projects"
            emptyLabel="All properties"
            ariaLabel="Property"
          />
          <select value={source} onChange={(e) => setSource(e.target.value as LeadSource | "")} className="field w-auto" aria-label="Source">
            <option value="">All sources</option>
            {Object.entries(SOURCE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <select value={priority} onChange={(e) => setPriority(e.target.value as LeadPriority | "")} className="field w-auto" aria-label="Priority">
            <option value="">Any priority</option>
            {Object.entries(PRIORITY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>

        {rows.length === 0 && (list.loading || list.error) ? (
          <ListNotice list={list} />
        ) : view === "board" ? (
          <Board leads={rows} counts={counts} onOpen={(id) => setParam("lead", id)} />
        ) : rows.length === 0 ? (
          <div className="p-5">
            <EmptyState icon={TbUsers} title="No leads here" body={totals.total ? "Try another status or clear the filters." : "Enquiries from buyers will appear here as soon as your listings go live."} />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[56rem] text-sm">
              <thead>
                <tr className="border-b text-left text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  <th className="px-5 py-3">Lead</th>
                  <th className="px-3 py-3">Property</th>
                  <th className="px-3 py-3">Requirement</th>
                  <th className="px-3 py-3">Source</th>
                  <th className="px-3 py-3">Follow-up</th>
                  <th className="px-3 py-3">Priority</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((l) => {
                  const overdue = l.followUp && !l.followUp.done && isBefore(l.followUp.at)
                  return (
                    <tr key={l.id} onClick={() => setParam("lead", l.id)} className={cn("cursor-pointer transition hover:bg-muted/50", l.status === "new" && "bg-brand-soft/30")}>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/8 text-xs font-bold text-primary dark:text-foreground">
                            {l.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
                          </span>
                          <div className="min-w-0">
                            <button type="button" className="block truncate text-left font-semibold hover:underline">
                              {l.name}
                            </button>
                            <p className="truncate text-xs text-muted-foreground">
                              {l.company ? `${l.company} · ` : ""}
                              {l.code} · {timeAgo(l.createdAt)}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="max-w-52 px-3 py-3.5">
                        <p className="truncate">{propertyName(l)}</p>
                      </td>
                      <td className="px-3 py-3.5">
                        <p>{ENQUIRY_TYPE_LABELS[l.type]}</p>
                        {l.budget && <p className="text-xs text-muted-foreground">Budget {formatINR(l.budget)}</p>}
                      </td>
                      <td className="px-3 py-3.5 text-muted-foreground">{SOURCE_LABELS[l.source]}</td>
                      <td className="px-3 py-3.5">
                        {l.followUp && !l.followUp.done ? (
                          <span className={cn("inline-flex items-center gap-1 text-xs font-medium", overdue ? "text-destructive" : "text-foreground")}>
                            <TbClock className="size-3.5" />
                            {overdue ? "Overdue" : formatDateTime(l.followUp.at)}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-3 py-3.5">
                        <PriorityBadge priority={l.priority} />
                      </td>
                      <td className="px-5 py-3.5">
                        <LeadStatusBadge status={l.status} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        {rows.length > 0 && <LoadMore list={list} className="border-t" />}
      </Card>

      <LeadDrawer lead={lead} onClose={() => setParam("lead", null)} />
      <AddLeadDialog open={adding} onClose={() => setAdding(false)} onCreated={(id) => setParam("lead", id)} />
    </>
  )
}

/** The loaded leads by status; column totals come from the server. */
function Board({ leads, counts, onOpen }: { leads: Lead[]; counts: Partial<Record<LeadStatus, number>>; onOpen: (id: string) => void }) {
  const [over, setOver] = useState<LeadStatus | null>(null)
  return (
    <div className="no-scrollbar flex gap-3 overflow-x-auto p-4 sm:p-5">
      {LEAD_STATUS_ORDER.map((st) => {
        const col = leads.filter((l) => l.status === st)
        return (
          <div
            key={st}
            onDragOver={(e) => {
              e.preventDefault()
              setOver(st)
            }}
            onDragLeave={() => setOver(null)}
            onDrop={(e) => {
              e.preventDefault()
              setOver(null)
              const id = e.dataTransfer.getData("text/lead")
              const lead = leads.find((l) => l.id === id)
              if (lead && lead.status !== st) {
                seller
                  .updateLead(id, { status: st })
                  .then(() => toast.add({ title: `${lead.name} → ${LEAD_STATUS_LABELS[st]}`, type: "success", timeout: 2000 }))
                  .catch(toastError)
              }
            }}
            className={cn("flex w-64 shrink-0 flex-col rounded-xl bg-muted/50 transition", over === st && "bg-primary/8 ring-2 ring-primary/30")}
          >
            <div className="flex items-center justify-between px-3 py-2.5">
              <LeadStatusBadge status={st} />
              <span className="text-xs font-semibold text-muted-foreground">{counts[st] ?? col.length}</span>
            </div>
            <div className="flex min-h-32 flex-col gap-2 px-2 pb-2">
              {col.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData("text/lead", l.id)}
                  onClick={() => onOpen(l.id)}
                  className="cursor-grab rounded-lg border bg-card p-3 text-left shadow-xs transition hover:shadow-md active:cursor-grabbing"
                >
                  <p className="truncate text-sm font-semibold">{l.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{propertyName(l)}</p>
                  <div className="mt-2 flex items-center justify-between">
                    <PriorityBadge priority={l.priority} />
                    <span className="text-[0.7rem] text-muted-foreground">{timeAgo(l.createdAt)}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

const SLOTS = ["10:00 AM", "11:00 AM", "12:00 PM", "2:00 PM", "3:00 PM", "4:00 PM", "5:00 PM"]

function LeadDrawer({ lead, onClose }: { lead: Lead | null; onClose: () => void }) {
  const [noteType, setNoteType] = useState<"note" | "call" | "email" | "whatsapp">("note")
  const [note, setNote] = useState("")
  const [fu, setFu] = useState({ at: "", note: "" })
  const [visit, setVisit] = useState({ date: "", slot: SLOTS[1], mode: "in_person" as "in_person" | "video", attendees: 2 })
  const [panel, setPanel] = useState<"none" | "followup" | "visit">("none")

  if (!lead) return <Drawer open={false} onClose={onClose} title="">{null}</Drawer>

  // The server moves a new lead to "contacted" when you reach out.
  const contact = (type: "call" | "whatsapp" | "email") => {
    seller.logActivity(lead.id, type, { call: "Called the buyer", whatsapp: "Messaged on WhatsApp", email: "Sent an email" }[type]).catch(toastError)
  }

  async function addNote(e: FormEvent) {
    e.preventDefault()
    if (!note.trim()) return
    try {
      await seller.logActivity(lead!.id, noteType, note.trim())
      setNote("")
    } catch (error) {
      toastError(error)
    }
  }

  async function saveFollowUp(e: FormEvent) {
    e.preventDefault()
    if (!fu.at) return
    try {
      await seller.setFollowUp(lead!.id, new Date(fu.at).toISOString(), fu.note || "Follow up")
      setFu({ at: "", note: "" })
      setPanel("none")
      toast.add({ title: "Reminder set", description: "It shows under Follow-ups due on the day.", type: "success" })
    } catch (error) {
      toastError(error)
    }
  }

  async function scheduleVisit(e: FormEvent) {
    e.preventDefault()
    if (!visit.date) return
    try {
      await seller.scheduleVisit({ leadId: lead!.id, date: visit.date, slot: visit.slot, mode: visit.mode, attendees: visit.attendees })
      setPanel("none")
      setVisit({ ...visit, date: "" })
      toast.add({ title: "Site visit scheduled", description: `Share the time with ${lead!.name}.`, type: "success" })
    } catch (error) {
      toastError(error)
    }
  }

  return (
    <Drawer
      open
      onClose={() => {
        setPanel("none")
        onClose()
      }}
      title={
        <span className="flex items-center gap-2">
          {lead.name}
          {lead.priority === "hot" && <TbFlame className="size-4 text-destructive" />}
        </span>
      }
      description={`${lead.code} · received ${formatDateTime(lead.createdAt)}`}
    >
      <div className="space-y-6 p-6">
        <div className="grid grid-cols-3 gap-2">
          <a href={`tel:+91${lead.phone}`} onClick={() => contact("call")} className={cn(btn.outline, "h-auto flex-col py-3")}>
            <TbPhone className="text-primary dark:text-foreground" /> Call
          </a>
          <a href={`https://wa.me/91${lead.phone}`} target="_blank" rel="noreferrer" onClick={() => contact("whatsapp")} className={cn(btn.outline, "h-auto flex-col py-3")}>
            <TbMessageCircle className="text-success" /> WhatsApp
          </a>
          <a
            href={lead.email ? `mailto:${lead.email}` : undefined}
            aria-disabled={!lead.email}
            onClick={() => lead.email && contact("email")}
            className={cn(btn.outline, "h-auto flex-col py-3", !lead.email && "pointer-events-none opacity-50")}
          >
            <TbMail className="text-info" /> Email
          </a>
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl border p-4 text-sm">
          {[
            ["Phone", maskPhone(lead.phone)],
            ["Email", lead.email || "—"],
            ["Company", lead.company ?? "—"],
            ["Buyer type", lead.buyerType.charAt(0).toUpperCase() + lead.buyerType.slice(1)],
            ["Enquiry", ENQUIRY_TYPE_LABELS[lead.type]],
            ["Source", SOURCE_LABELS[lead.source]],
            ["Budget", lead.budget ? formatINR(lead.budget) : "—"],
            ["Property", propertyName(lead)],
          ].map(([k, v]) => (
            <div key={k} className="min-w-0">
              <dt className="text-xs text-muted-foreground">{k}</dt>
              <dd className="truncate font-medium" title={v}>
                {v}
              </dd>
            </div>
          ))}
        </dl>

        {lead.message && (
          <div className="rounded-xl bg-muted/60 p-4">
            <p className="text-xs font-semibold text-muted-foreground">Buyer's message</p>
            <p className="mt-1 text-sm">“{lead.message}”</p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Field label="Status" htmlFor="lstatus">
            <select
              id="lstatus"
              value={lead.status}
              onChange={(e) => {
                const next = e.target.value as LeadStatus
                seller
                  .updateLead(lead.id, { status: next })
                  .then(() => toast.add({ title: `Status: ${LEAD_STATUS_LABELS[next]}`, type: "success", timeout: 1800 }))
                  .catch(toastError)
              }}
              className="field"
            >
              {LEAD_STATUS_ORDER.map((st) => (
                <option key={st} value={st}>
                  {LEAD_STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Priority" htmlFor="lprio">
            <select id="lprio" value={lead.priority} onChange={(e) => void seller.updateLead(lead.id, { priority: e.target.value as LeadPriority }).catch(toastError)} className="field">
              {Object.entries(PRIORITY_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Field>
        </div>

        {/* Follow-up */}
        <div className="rounded-xl border">
          <div className="flex items-center justify-between px-4 py-3">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <TbAlarm className="size-4 text-brand" /> Follow-up
            </p>
            {panel !== "followup" && (
              <button type="button" onClick={() => setPanel("followup")} className="text-xs font-semibold text-primary hover:underline dark:text-foreground">
                {lead.followUp && !lead.followUp.done ? "Reschedule" : "Set reminder"}
              </button>
            )}
          </div>
          {lead.followUp && !lead.followUp.done && panel !== "followup" && (
            <div className="flex items-center gap-3 border-t px-4 py-3 text-sm">
              <div className="flex-1">
                <p className="font-medium">{lead.followUp.note}</p>
                <p className={cn("text-xs", isBefore(lead.followUp.at) ? "font-semibold text-destructive" : "text-muted-foreground")}>
                  {formatDateTime(lead.followUp.at)} · {timeAgo(lead.followUp.at)}
                </p>
              </div>
              <button
                type="button"
                className={cn(btn.outline, btn.sm)}
                onClick={() => void seller.completeFollowUp(lead.id).catch(toastError)}
              >
                <TbCircleCheck /> Done
              </button>
            </div>
          )}
          {panel === "followup" && (
            <form className="space-y-3 border-t p-4" onSubmit={saveFollowUp}>
              <div className="grid gap-3 sm:grid-cols-2">
                <input type="datetime-local" required value={fu.at} onChange={(e) => setFu({ ...fu, at: e.target.value })} className="field" aria-label="Follow-up date and time" />
                <input value={fu.note} onChange={(e) => setFu({ ...fu, note: e.target.value })} placeholder="What to do, e.g. send lease deed" className="field" aria-label="Follow-up note" />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" className={cn(btn.ghost, btn.sm)} onClick={() => setPanel("none")}>
                  Cancel
                </button>
                <button type="submit" className={cn(btn.primary, btn.sm)}>
                  Save reminder
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Site visits */}
        <div className="rounded-xl border">
          <div className="flex items-center justify-between px-4 py-3">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <TbCalendarPlus className="size-4 text-success" /> Site visits
            </p>
            {panel !== "visit" && (
              <button type="button" onClick={() => setPanel("visit")} className="text-xs font-semibold text-primary hover:underline dark:text-foreground">
                Schedule visit
              </button>
            )}
          </div>
          <LeadVisits leadId={lead.id} />
          {panel === "visit" && (
            <form className="space-y-3 border-t p-4" onSubmit={scheduleVisit}>
              <div className="grid gap-3 sm:grid-cols-3">
                <input type="date" required min={localDate()} value={visit.date} onChange={(e) => setVisit({ ...visit, date: e.target.value })} className="field" aria-label="Visit date" />
                <select value={visit.slot} onChange={(e) => setVisit({ ...visit, slot: e.target.value })} className="field" aria-label="Time slot">
                  {SLOTS.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
                <select value={visit.mode} onChange={(e) => setVisit({ ...visit, mode: e.target.value as "in_person" | "video" })} className="field" aria-label="Visit mode">
                  <option value="in_person">In person</option>
                  <option value="video">Video tour</option>
                </select>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" className={cn(btn.ghost, btn.sm)} onClick={() => setPanel("none")}>
                  Cancel
                </button>
                <button type="submit" className={cn(btn.primary, btn.sm)}>
                  Save visit
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Log activity */}
        <form onSubmit={addNote} className="rounded-xl border p-4">
          <div className="flex gap-1">
            {(["note", "call", "whatsapp", "email"] as const).map((t) => {
              const Icon = ACTIVITY_ICON[t]
              return (
                <button key={t} type="button" onClick={() => setNoteType(t)} className={cn("inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold capitalize", noteType === t ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted")}>
                  <Icon className="size-3.5" /> {t === "call" ? "Log call" : t === "note" ? "Note" : t}
                </button>
              )
            })}
          </div>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder={noteType === "call" ? "What did you discuss?" : "Add a note visible only to your team"} className="field mt-3 h-auto py-2" aria-label="Activity note" />
          <div className="mt-2 flex justify-end">
            <button type="submit" className={cn(btn.primary, btn.sm)} disabled={!note.trim()}>
              Save
            </button>
          </div>
        </form>

        {/* Timeline */}
        <div>
          <p className="mb-3 text-sm font-semibold">Activity</p>
          <ol className="relative space-y-4 border-l pl-6">
            {[...lead.activities].reverse().map((a) => {
              const Icon = ACTIVITY_ICON[a.type]
              return (
                <li key={a.id} className="relative">
                  <span className="absolute top-0 -left-[2.05rem] flex size-6 items-center justify-center rounded-full border bg-card">
                    <Icon className="size-3.5 text-muted-foreground" />
                  </span>
                  <p className="text-sm">{a.text}</p>
                  <p className="text-xs text-muted-foreground">{formatDateTime(a.at)}</p>
                </li>
              )
            })}
          </ol>
        </div>
      </div>
    </Drawer>
  )
}

/** The lead's site visits, latest first, a page at a time. */
function LeadVisits({ leadId }: { leadId: string }) {
  const visits = useCursorList<SiteVisit>("/seller/site-visits", { leadId }, { topic: "visits", limit: 10, prepend: (v) => v.leadId === leadId })
  return (
    <>
      {visits.items.map((v) => (
        <div key={v.id} className="flex items-center justify-between border-t px-4 py-2.5 text-sm">
          <span>
            {formatDate(v.date, { weekday: "short", day: "numeric", month: "short" })} · {v.slot} · {v.mode === "video" ? "Video tour" : "In person"}
          </span>
          <span className="text-xs font-semibold text-muted-foreground capitalize">{v.status.replace("_", " ")}</span>
        </div>
      ))}
      {visits.hasMore && (
        <button type="button" onClick={visits.loadMore} disabled={visits.loadingMore} className="w-full border-t px-4 py-2 text-xs font-semibold text-primary hover:bg-muted dark:text-foreground">
          {visits.loadingMore ? "Loading…" : "Show older visits"}
        </button>
      )}
    </>
  )
}

function AddLeadDialog({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const s = useSeller()
  const empty = { name: "", phone: "", email: "", company: "", property: null as PickerOption | null, source: "phone" as LeadSource, type: "general" as EnquiryType, priority: "medium" as LeadPriority, message: "", budget: "" }
  const [f, setF] = useState(empty)
  const [err, setErr] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const er: Record<string, string> = {}
    if (f.name.trim().length < 2) er.name = "Enter the buyer's name."
    if (!/^[6-9]\d{9}$/.test(f.phone)) er.phone = "Enter a valid 10-digit mobile."
    if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) er.email = "Enter a valid email."
    setErr(er)
    if (Object.keys(er).length) return
    const isProject = f.property?.kind === "project"
    setBusy(true)
    try {
      const lead = await seller.addLead({
        name: f.name.trim(),
        phone: f.phone,
        email: f.email,
        company: f.company || undefined,
        buyerType: f.company ? "corporate" : "individual",
        listingId: isProject ? undefined : f.property?.id,
        projectId: isProject ? f.property?.id : undefined,
        source: f.source,
        type: f.type,
        priority: f.priority,
        message: f.message,
        budget: Number(f.budget) || undefined,
      })
      toast.add({ title: "Lead added", description: lead.code, type: "success" })
      setF(empty)
      onClose()
      onCreated(lead.id)
    } catch (error) {
      if (error instanceof ApiError && error.fields) setErr(error.fields)
      toastError(error)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Add a lead" description="Log a buyer who called, walked in or came through a referral." className="sm:max-w-xl">
      <form id="add-lead" onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" htmlFor="ln" required error={err.name}>
          <input id="ln" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className="field" aria-invalid={!!err.name} />
        </Field>
        <Field label="Mobile" htmlFor="lp" required error={err.phone}>
          <input id="lp" inputMode="numeric" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, "").slice(0, 10) })} className="field" aria-invalid={!!err.phone} />
        </Field>
        <Field label="Email" htmlFor="le" error={err.email}>
          <input id="le" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} className="field" />
        </Field>
        <Field label="Company" htmlFor="lc">
          <input id="lc" value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} className="field" />
        </Field>
        <Field label="Interested in" htmlFor="lprop" className="sm:col-span-2">
          <SearchPicker
            id="lprop"
            value={f.property}
            onChange={(property) => setF({ ...f, property })}
            search={(term) => searchProperties(term, s.user?.sellerType !== "owner")}
            placeholder="Search listings and projects"
            emptyLabel="General / not specific"
          />
        </Field>
        <Field label="Source" htmlFor="lsrc">
          <select id="lsrc" value={f.source} onChange={(e) => setF({ ...f, source: e.target.value as LeadSource })} className="field">
            {(["phone", "whatsapp", "referral", "manual"] as LeadSource[]).map((k) => (
              <option key={k} value={k}>
                {SOURCE_LABELS[k]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Priority" htmlFor="lpr">
          <select id="lpr" value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value as LeadPriority })} className="field">
            {Object.entries(PRIORITY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Budget (₹)" htmlFor="lb" hint={Number(f.budget) ? formatINR(Number(f.budget)) : undefined}>
          <input id="lb" inputMode="numeric" value={f.budget} onChange={(e) => setF({ ...f, budget: e.target.value.replace(/\D/g, "") })} className="field" />
        </Field>
        <Field label="Requirement type" htmlFor="lt">
          <select id="lt" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as EnquiryType })} className="field">
            {Object.entries(ENQUIRY_TYPE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Notes" htmlFor="lm" className="sm:col-span-2">
          <textarea id="lm" rows={3} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} className="field h-auto py-2" />
        </Field>
        <div className="flex justify-end gap-2 sm:col-span-2">
          <button type="button" className={btn.outline} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" disabled={busy} className={btn.primary}>
            <TbPlus /> Add lead
          </button>
        </div>
      </form>
    </Modal>
  )
}
