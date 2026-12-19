"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { TbCalendarCheck, TbCircleCheck, TbMinus, TbPlus, TbUsers, TbVideo } from "react-icons/tb"

import { Medallion } from "@/components/site/gold"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { errorMessage } from "@/lib/http"
import { buyer, useBuyer } from "@/lib/store"
import type { Property, SiteVisit } from "@/lib/types"
import { cn } from "@/lib/utils"

const SLOTS = ["10:00 AM – 11:00 AM", "11:00 AM – 12:00 PM", "12:00 PM – 1:00 PM", "3:00 PM – 4:00 PM", "4:00 PM – 5:00 PM", "5:00 PM – 6:00 PM"]

export function SiteVisitButton({ property, className }: { property: Property; className?: string }) {
  const { user } = useBuyer()
  const [open, setOpen] = useState(false)
  const [done, setDone] = useState<SiteVisit | null>(null)
  const [mode, setMode] = useState<SiteVisit["mode"]>("In person")
  const [day, setDay] = useState(0)
  const [slot, setSlot] = useState<string | null>(null)
  const [attendees, setAttendees] = useState(1)
  const [notes, setNotes] = useState("")
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  const days = useMemo(() => {
    const out: Date[] = []
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    for (let i = 1; out.length < 7; i++) {
      const next = new Date(d.getTime() + i * 86_400_000)
      if (next.getDay() !== 0) out.push(next) // no Sunday visits
    }
    return out
  }, [])

  async function request() {
    if (!slot || busy) return
    setBusy(true)
    setFailure(null)
    try {
      setDone(
        await buyer.requestVisit({
          propertyId: property.id,
          date: days[day],
          slot,
          mode,
          attendees,
          notes: notes.trim() || undefined,
        })
      )
      setSlot(null)
      setNotes("")
    } catch (error) {
      setFailure(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setDone(null)
          setFailure(null)
          setOpen(true)
        }}
        className={cn(
          "inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border-2 border-brand font-semibold text-foreground transition hover:bg-brand hover:text-brand-foreground [&>svg]:text-brand-ink hover:[&>svg]:text-brand-foreground",
          className
        )}
      >
        <TbCalendarCheck className="size-4" /> Schedule a site visit
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        {/* grid-cols-1 stops the date strip from stretching the dialog past the screen;
            the max height keeps the last button reachable on short phones. */}
        <DialogContent className="max-h-[calc(100svh-2rem)] grid-cols-1 overflow-y-auto sm:max-w-lg">
          {done ? (
            <div className="flex flex-col items-center py-4 text-center">
              <Medallion icon={TbCircleCheck} size="lg" />
              <DialogTitle className="mt-6 text-lg">Visit requested</DialogTitle>
              <DialogDescription className="mt-2">
                {done.mode} on{" "}
                <strong className="text-foreground">
                  {new Date(done.date).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
                </strong>
                , {done.slot}. You&apos;ll be notified once the seller confirms.
              </DialogDescription>
              <Link href="/dashboard/site-visits" className="mt-5 text-sm font-semibold text-brand-ink hover:underline">
                View my site visits →
              </Link>
            </div>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle className="text-lg">Schedule a site visit</DialogTitle>
                <DialogDescription className="line-clamp-1">{property.title}</DialogDescription>
              </DialogHeader>

              {!user ? (
                <div className="rounded-2xl bg-muted p-5 text-center">
                  <p className="text-sm">Log in to book a visit and track its status.</p>
                  <Link
                    href={`/login?next=/property/${property.id}`}
                    className="mt-3 inline-flex h-10 items-center rounded-full bg-brand gilt px-5 text-sm font-semibold"
                  >
                    Log in with OTP
                  </Link>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="grid grid-cols-2 gap-2">
                    {(["In person", "Video tour"] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setMode(m)}
                        className={cn(
                          "flex items-center gap-2 rounded-2xl border p-3 text-left text-sm font-medium transition",
                          mode === m ? "border-brand bg-brand-soft text-brand-ink ring-1 ring-brand" : "hover:bg-muted"
                        )}
                      >
                        {m === "In person" ? <TbUsers className="size-4" /> : <TbVideo className="size-4" />}
                        {m}
                      </button>
                    ))}
                  </div>

                  <div>
                    <p className="mb-2 text-sm font-semibold">Pick a date</p>
                    <div className="no-scrollbar flex gap-2 overflow-x-auto">
                      {days.map((d, i) => (
                        <button
                          key={d.toISOString()}
                          type="button"
                          onClick={() => setDay(i)}
                          className={cn(
                            "flex w-16 shrink-0 flex-col items-center rounded-2xl border py-2 transition",
                            day === i ? "border-onyx bg-onyx text-gold shadow-md" : "hover:border-brand/50 hover:bg-muted"
                          )}
                        >
                          <span className="text-[0.65rem] font-medium uppercase opacity-70">
                            {d.toLocaleDateString("en-IN", { weekday: "short" })}
                          </span>
                          <span className="text-lg font-bold">{d.getDate()}</span>
                          <span className="text-[0.65rem] opacity-70">{d.toLocaleDateString("en-IN", { month: "short" })}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 text-sm font-semibold">Pick a time</p>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {SLOTS.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setSlot(s)}
                          className={cn(
                            "rounded-xl border px-2 py-2 text-xs font-medium transition",
                            slot === s ? "border-brand bg-brand-soft font-semibold text-brand-ink ring-1 ring-brand" : "hover:border-brand/50 hover:bg-muted"
                          )}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-2xl border p-3">
                    <span className="text-sm font-medium">People attending</span>
                    <div className="flex items-center gap-3">
                      <Button size="icon-sm" variant="outline" aria-label="Fewer" onClick={() => setAttendees((a) => Math.max(1, a - 1))}>
                        <TbMinus />
                      </Button>
                      <span className="w-4 text-center font-semibold">{attendees}</span>
                      <Button size="icon-sm" variant="outline" aria-label="More" onClick={() => setAttendees((a) => Math.min(10, a + 1))}>
                        <TbPlus />
                      </Button>
                    </div>
                  </div>

                  <Textarea rows={2} placeholder="Anything the seller should know? (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} />

                  {failure && (
                    <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
                      {failure}
                    </p>
                  )}

                  <Button size="lg" variant="gold" className="h-11 w-full" disabled={!slot || busy} onClick={() => void request()}>
                    {busy ? "Requesting…" : slot ? "Request visit" : "Select a time slot"}
                  </Button>
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
