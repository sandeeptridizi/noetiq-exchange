import { useState } from "react"
import { Link } from "react-router"
import {
  TbCalendarCheck,
  TbCalendarClock,
  TbCheck,
  TbMapPin,
  TbPhone,
  TbUserX,
  TbUsers,
  TbVideo,
  TbX,
} from "react-icons/tb"

import { Modal } from "@/components/modal"
import { btn, Card, EmptyState, Field, ListNotice, LoadMore, PageHeader, Tabs, VisitStatusBadge } from "@/components/shared"
import { toast } from "@/components/ui/toast"
import { dayFromToday, formatDate, localDate, maskPhone } from "@/lib/format"
import { seller, useSeller } from "@/lib/store"
import { toastError } from "@/lib/toast-error"
import type { SiteVisit } from "@/lib/types"
import { useCursorList, useFetch } from "@/lib/use-cursor-list"
import { cn } from "@/lib/utils"

const SLOTS = ["10:00 AM", "11:00 AM", "12:00 PM", "2:00 PM", "3:00 PM", "4:00 PM", "5:00 PM"]
const today = () => localDate()

/** "2:00 PM" as "14:00", so slots sort by time of day. */
function toMinutes(slot: string) {
  const [clock = "", half] = slot.split(" ")
  const [h = 0, m = 0] = clock.split(":").map(Number)
  return `${String((h % 12) + (half === "PM" ? 12 : 0)).padStart(2, "0")}:${String(m).padStart(2, "0")}`
}

export function SiteVisitsPage() {
  const s = useSeller()
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming")
  const [resched, setResched] = useState<SiteVisit | null>(null)
  const [day, setDay] = useState<string | null>(null)

  const isUpcoming = (v: SiteVisit) => v.date >= today() && ["requested", "confirmed", "rescheduled"].includes(v.status)
  // Split, filtered and paged on the server: upcoming soonest first, past latest first.
  const visits = useCursorList<SiteVisit>(
    "/seller/site-visits",
    { when: tab, date: tab === "upcoming" ? day : undefined },
    { topic: "visits", keep: (v) => isUpcoming(v) === (tab === "upcoming") }
  )
  // Pages arrive in the buyer's requested order; a rescheduled visit is placed by its new time.
  const list = tab === "upcoming" ? [...visits.items].sort((a, b) => (a.date + toMinutes(a.slot)).localeCompare(b.date + toMinutes(b.slot))) : visits.items

  const groups = list.reduce<Record<string, SiteVisit[]>>((acc, v) => {
    ;(acc[v.date] ??= []).push(v)
    return acc
  }, {})

  const perDay = useFetch<{ days: { date: string; count: number }[] }>("/seller/site-visits/days?days=7", "visits").data?.days ?? []
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = dayFromToday(i)
    const iso = localDate(d)
    return { iso, d, n: perDay.find((x) => x.date === iso)?.count ?? 0 }
  })

  async function setStatus(v: SiteVisit, status: "confirmed" | "completed" | "cancelled" | "no_show", msg: string) {
    try {
      await seller.updateVisit(v.id, { status })
      toast.add({ title: msg, type: status === "cancelled" || status === "no_show" ? "info" : "success" })
    } catch (error) {
      toastError(error)
    }
  }

  return (
    <>
      <PageHeader title="Site visits" description="Confirm requests quickly. Buyers who get a confirmation within 2 hours are 3× more likely to show up." />

      <Card className="mb-6 p-4">
        <div className="grid grid-cols-7 gap-2">
          {week.map((w, i) => (
            <button
              key={w.iso}
              type="button"
              onClick={() => {
                setTab("upcoming")
                setDay(day === w.iso ? null : w.iso)
              }}
              aria-pressed={day === w.iso}
              className={cn(
                "flex flex-col items-center rounded-xl border py-2.5 transition",
                day === w.iso ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"
              )}
            >
              <span className={cn("text-[0.7rem] font-semibold uppercase", day === w.iso ? "text-primary-foreground/80" : "text-muted-foreground")}>
                {i === 0 ? "Today" : w.d.toLocaleDateString("en-IN", { weekday: "short" })}
              </span>
              <span className="font-heading text-lg font-bold">{w.d.getDate()}</span>
              <span className={cn("mt-0.5 h-1.5 w-1.5 rounded-full", w.n ? (day === w.iso ? "bg-white" : "bg-brand") : "bg-transparent")} />
              <span className="sr-only">{w.n} visits</span>
            </button>
          ))}
        </div>
      </Card>

      <Tabs
        value={tab}
        onChange={(v) => {
          setTab(v)
          setDay(null)
        }}
        items={[
          { value: "upcoming", label: "Upcoming", count: s.overview.visits.upcoming },
          { value: "past", label: "Past", count: s.overview.visits.past },
        ]}
        className="mb-5"
      />

      {list.length === 0 && (visits.loading || visits.error) ? (
        <ListNotice list={visits} />
      ) : list.length === 0 ? (
        <EmptyState
          icon={TbCalendarCheck}
          title={tab === "upcoming" ? "No upcoming site visits" : "No past visits yet"}
          body="Schedule a visit from any lead, or buyers can request one from your listing page."
          action={
            <Link to="/leads" className={btn.primary}>
              Go to leads
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          {Object.entries(groups).map(([date, visits]) => (
            <section key={date}>
              <h2 className="mb-2 text-sm font-semibold text-muted-foreground">
                {date === today() ? "Today · " : ""}
                {formatDate(date, { weekday: "long", day: "numeric", month: "long" })}
              </h2>
              <div className="grid gap-3 lg:grid-cols-2">
                {visits.map((v) => {
                  return (
                    <Card key={v.id} className="flex flex-col p-4">
                      <div className="flex items-start gap-4">
                        <div className="flex w-16 shrink-0 flex-col items-center rounded-lg bg-primary/8 py-2 text-primary dark:text-foreground">
                          <span className="text-xs font-semibold">{v.slot.split(" ")[1]}</span>
                          <span className="font-heading text-lg leading-none font-bold">{v.slot.split(" ")[0]}</span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <Link to={`/leads?lead=${v.leadId}`} className="truncate font-semibold hover:underline">
                              {v.leadName || "Buyer"}
                            </Link>
                            <VisitStatusBadge status={v.status} />
                          </div>
                          <p className="truncate text-sm text-muted-foreground">{v.leadCompany ?? v.leadEmail}</p>
                          <p className="mt-2 flex items-center gap-1.5 truncate text-sm">
                            <TbMapPin className="size-3.5 shrink-0 text-muted-foreground" />
                            {v.listingTitle ?? v.projectName ?? "Property"}
                          </p>
                          <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1">
                              {v.mode === "video" ? <TbVideo className="size-3.5" /> : <TbUsers className="size-3.5" />}
                              {v.mode === "video" ? "Video tour" : `In person · ${v.attendees} attending`}
                            </span>
                            {v.leadPhone && (
                              <a href={`tel:+91${v.leadPhone}`} className="flex items-center gap-1 hover:text-foreground">
                                <TbPhone className="size-3.5" /> {maskPhone(v.leadPhone)}
                              </a>
                            )}
                          </p>
                          {v.notes && <p className="mt-2 rounded-md bg-muted px-2 py-1 text-xs">{v.notes}</p>}
                        </div>
                      </div>
                      {tab === "upcoming" && (
                        <div className="mt-4 flex flex-wrap gap-2 border-t pt-3">
                          {v.status === "requested" && (
                            <button type="button" onClick={() => setStatus(v, "confirmed", "Visit confirmed")} className={cn(btn.primary, btn.sm)}>
                              <TbCheck /> Confirm
                            </button>
                          )}
                          {v.status !== "requested" && (
                            <button type="button" onClick={() => setStatus(v, "completed", "Marked as completed")} className={cn(btn.primary, btn.sm)}>
                              <TbCheck /> Completed
                            </button>
                          )}
                          <button type="button" onClick={() => setResched(v)} className={cn(btn.outline, btn.sm)}>
                            <TbCalendarClock /> Reschedule
                          </button>
                          {v.status !== "requested" && (
                            <button type="button" onClick={() => setStatus(v, "no_show", "Marked as no-show")} className={cn(btn.ghost, btn.sm)}>
                              <TbUserX /> No-show
                            </button>
                          )}
                          <button type="button" onClick={() => setStatus(v, "cancelled", "Visit cancelled")} className={cn(btn.ghost, btn.sm, "ml-auto text-destructive hover:bg-destructive/8 hover:text-destructive")}>
                            <TbX /> Cancel
                          </button>
                        </div>
                      )}
                    </Card>
                  )
                })}
              </div>
            </section>
          ))}
          <LoadMore list={visits} />
        </div>
      )}

      <RescheduleDialog visit={resched} onClose={() => setResched(null)} />
    </>
  )
}

function RescheduleDialog({ visit, onClose }: { visit: SiteVisit | null; onClose: () => void }) {
  const [date, setDate] = useState("")
  const [slot, setSlot] = useState(SLOTS[1])
  return (
    <Modal
      open={!!visit}
      onClose={onClose}
      title="Reschedule visit"
      description="Remember to share the new time with the buyer."
      footer={
        <>
          <button type="button" className={btn.outline} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={btn.primary}
            disabled={!date}
            onClick={async () => {
              try {
                await seller.updateVisit(visit!.id, { date, slot, status: "rescheduled" })
                toast.add({ title: "Visit rescheduled", type: "success" })
                setDate("")
                onClose()
              } catch (error) {
                toastError(error)
              }
            }}
          >
            Save new time
          </button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="New date" htmlFor="rdate" required>
          <input id="rdate" type="date" min={today()} value={date} onChange={(e) => setDate(e.target.value)} className="field" />
        </Field>
        <Field label="Time slot" htmlFor="rslot">
          <select id="rslot" value={slot} onChange={(e) => setSlot(e.target.value)} className="field">
            {SLOTS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </Field>
      </div>
    </Modal>
  )
}
