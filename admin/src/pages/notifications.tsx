import { useState } from "react"
import {
  TbBell,
  TbClock,
  TbMail,
  TbMessageCircle,
  TbPencil,
  TbSend,
  TbDeviceMobile,
} from "react-icons/tb"

import { Modal } from "@/components/modal"
import { btn, Card, CardHeader, Chip, Field, PageHeader, StatusPill, Switch, Table, TableEmpty, Tabs } from "@/components/shared"
import { toast } from "@/components/ui/toast"
import { AUDIENCE_LABELS, CHANNEL_LABELS, formatDateTime } from "@/lib/format"
import { admin, useAdmin, type AdminState } from "@/lib/store"
import type { Audience, NotificationChannel, NotificationTemplate, SellerType } from "@/lib/types"
import { cn } from "@/lib/utils"

const CHANNEL_ICON: Record<NotificationChannel, typeof TbMail> = { in_app: TbBell, email: TbMail, sms: TbDeviceMobile, whatsapp: TbMessageCircle }

/** Active accounts a broadcast to this audience reaches. */
function reach(s: AdminState, a: Audience) {
  const sellers = s.sellers.filter((x) => x.status === "active")
  const buyers = s.buyers.filter((x) => x.status === "active").length
  const ofType = (t: SellerType) => sellers.filter((x) => x.type === t).length
  return { all: sellers.length + buyers, sellers: sellers.length, buyers, developers: ofType("developer"), brokers: ofType("broker"), owners: ofType("owner") }[a]
}

export function NotificationsPage() {
  const s = useAdmin()
  const [tab, setTab] = useState<"compose" | "templates">("compose")
  const [tpl, setTpl] = useState<NotificationTemplate | null>(null)

  return (
    <>
      <PageHeader title="Notifications" description="Send announcements to users and manage the automatic emails, SMS and WhatsApp messages." />
      <Tabs
        className="mb-6"
        value={tab}
        onChange={setTab}
        items={[
          { value: "compose", label: "Broadcasts", count: s.broadcasts.length },
          { value: "templates", label: "Automated templates", count: s.templates.length },
        ]}
      />
      {tab === "compose" ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[28rem_1fr]">
          <Composer />
          <Card className="h-fit">
            <CardHeader title="Sent & scheduled" />
            <Table
              head={
                <>
                  <th>Message</th>
                  <th>Audience</th>
                  <th>Channels</th>
                  <th className="text-right">Recipients</th>
                  <th>When</th>
                </>
              }
            >
              {[...s.broadcasts]
                .sort((a, b) => b.sendAt.localeCompare(a.sendAt))
                .map((b) => (
                  <tr key={b.id}>
                    <td className="max-w-72 min-w-56">
                      <p className="truncate font-semibold">{b.title}</p>
                      <p className="truncate text-xs text-muted-foreground">{b.body}</p>
                    </td>
                    <td className="whitespace-nowrap">{AUDIENCE_LABELS[b.audience]}</td>
                    <td>
                      <div className="flex gap-1">
                        {b.channels.map((c) => {
                          const Icon = CHANNEL_ICON[c]
                          return (
                            <span key={c} title={CHANNEL_LABELS[c]} className="flex size-6 items-center justify-center rounded-md bg-muted text-muted-foreground">
                              <Icon className="size-3.5" />
                            </span>
                          )
                        })}
                      </div>
                    </td>
                    <td className="text-right tabular-nums">{b.recipients.toLocaleString("en-IN")}</td>
                    <td className="whitespace-nowrap">
                      <StatusPill tone={b.status === "sent" ? "success" : "info"}>{b.status === "sent" ? "Sent" : "Scheduled"}</StatusPill>
                      <p className="mt-0.5 text-xs text-muted-foreground">{formatDateTime(b.sendAt)}</p>
                    </td>
                  </tr>
                ))}
              {s.broadcasts.length === 0 && <TableEmpty cols={5} text="Nothing sent yet." />}
            </Table>
          </Card>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {s.templates.map((t) => {
            const Icon = CHANNEL_ICON[t.channel]
            return (
              <Card key={t.id} className={cn("flex flex-col p-5", !t.active && "opacity-60")}>
                <div className="flex items-start gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/8 text-primary dark:text-foreground">
                    <Icon className="size-4.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{t.name}</p>
                    <p className="font-mono text-xs text-muted-foreground">
                      {t.key} · {CHANNEL_LABELS[t.channel]}
                    </p>
                  </div>
                  <Switch checked={t.active} onChange={(v) => admin.saveTemplate({ ...t, active: v })} label={`${t.name} active`} />
                </div>
                {t.subject && <p className="mt-3 text-sm font-medium">{t.subject}</p>}
                <p className="mt-1 line-clamp-3 flex-1 text-sm whitespace-pre-line text-muted-foreground">{t.body}</p>
                <div className="mt-3 border-t pt-3">
                  <button type="button" className={cn(btn.ghost, btn.sm)} onClick={() => setTpl(t)}>
                    <TbPencil />
                    Edit template
                  </button>
                </div>
              </Card>
            )
          })}
        </div>
      )}
      {tpl && <TemplateModal value={tpl} onClose={() => setTpl(null)} />}
    </>
  )
}

function Composer() {
  const s = useAdmin()
  const [title, setTitle] = useState("")
  const [body, setBody] = useState("")
  const [audience, setAudience] = useState<Audience>("sellers")
  const [channels, setChannels] = useState<NotificationChannel[]>(["in_app", "email"])
  const [when, setWhen] = useState<"now" | "later">("now")
  const [at, setAt] = useState("")
  const [confirm, setConfirm] = useState(false)
  const whatsappOff = !s.settings.integrations.whatsappEnabled
  const valid = title.trim() && body.trim() && channels.length && (when === "now" || (at && new Date(at) > new Date()))
  const toggle = (c: NotificationChannel) => setChannels((x) => (x.includes(c) ? x.filter((y) => y !== c) : [...x, c]))

  return (
    <Card className="h-fit">
      <CardHeader title="New broadcast" description="Announcements, offers and maintenance notices." />
      <div className="space-y-4 p-5">
        <Field label="Audience" htmlFor="bc-aud" hint={`≈ ${reach(s, audience).toLocaleString("en-IN")} recipients`}>
          <select id="bc-aud" className="field" value={audience} onChange={(e) => setAudience(e.target.value as Audience)}>
            {Object.entries(AUDIENCE_LABELS).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </Field>
        <div className="space-y-1.5">
          <p className="text-sm font-medium">Channels</p>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(CHANNEL_LABELS) as NotificationChannel[]).map((c) => (
              <Chip key={c} icon={CHANNEL_ICON[c]} selected={channels.includes(c)} onClick={() => toggle(c)} className={cn(c === "whatsapp" && whatsappOff && "pointer-events-none opacity-40")}>
                {CHANNEL_LABELS[c]}
              </Chip>
            ))}
          </div>
          {whatsappOff && <p className="text-xs text-muted-foreground">WhatsApp Business API is not connected yet (Settings → Integrations).</p>}
        </div>
        <Field label="Title" htmlFor="bc-title">
          <input id="bc-title" className="field" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="Message" htmlFor="bc-body" hint={channels.includes("sms") ? `${body.length}/160 characters (SMS)` : undefined} error={channels.includes("sms") && body.length > 160 ? "SMS will be split into multiple parts" : undefined}>
          <textarea id="bc-body" rows={4} className="field h-auto py-2" value={body} onChange={(e) => setBody(e.target.value)} />
        </Field>
        <div className="flex gap-2">
          <Chip selected={when === "now"} onClick={() => setWhen("now")} icon={TbSend}>
            Send now
          </Chip>
          <Chip selected={when === "later"} onClick={() => setWhen("later")} icon={TbClock}>
            Schedule
          </Chip>
        </div>
        {when === "later" && <input type="datetime-local" aria-label="Send at" className="field" value={at} onChange={(e) => setAt(e.target.value)} />}

        {(title || body) && (
          <div className="rounded-lg border bg-muted/40 p-3">
            <p className="text-[0.65rem] font-bold tracking-wider text-muted-foreground uppercase">Preview</p>
            <div className="mt-2 flex gap-3 rounded-lg bg-card p-3 shadow-xs">
              <TbBell className="mt-0.5 size-4 shrink-0 text-brand" />
              <div className="min-w-0">
                <p className="text-sm font-semibold">{title || "Title"}</p>
                <p className="text-xs whitespace-pre-line text-muted-foreground">{body || "Message"}</p>
              </div>
            </div>
          </div>
        )}

        <button type="button" className={cn(btn.primary, "w-full")} disabled={!valid} onClick={() => setConfirm(true)}>
          {when === "now" ? <TbSend /> : <TbClock />}
          {when === "now" ? "Send broadcast" : "Schedule broadcast"}
        </button>
      </div>

      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        title={when === "now" ? "Send to everyone selected?" : "Schedule this broadcast?"}
        description={`${AUDIENCE_LABELS[audience]} · about ${reach(s, audience).toLocaleString("en-IN")} people via ${channels.map((c) => CHANNEL_LABELS[c]).join(", ")}. This can't be unsent.`}
        footer={
          <>
            <button type="button" className={btn.outline} onClick={() => setConfirm(false)}>
              Cancel
            </button>
            <button
              type="button"
              className={btn.primary}
              onClick={() => {
                void admin
                  .sendBroadcast({
                    title: title.trim(),
                    body: body.trim(),
                    audience,
                    channels,
                    status: when === "now" ? "sent" : "scheduled",
                    sendAt: when === "now" ? new Date().toISOString() : new Date(at).toISOString(),
                  })
                  .then((sent) => {
                    setConfirm(false)
                    if (!sent) return
                    toast.add({ title: when === "now" ? "Broadcast sent" : "Broadcast scheduled", description: `${sent.recipients.toLocaleString("en-IN")} recipients`, type: "success", timeout: 2200 })
                    setTitle("")
                    setBody("")
                    setAt("")
                  })
              }}
            >
              Confirm
            </button>
          </>
        }
      />
    </Card>
  )
}

function TemplateModal({ value, onClose }: { value: NotificationTemplate; onClose: () => void }) {
  const [f, setF] = useState(value)
  const vars = [...new Set((f.subject + f.body).match(/\{\{\w+\}\}/g) ?? [])]
  return (
    <Modal
      open
      onClose={onClose}
      title={`Edit “${value.name}”`}
      description={`${CHANNEL_LABELS[value.channel]} · triggered by ${value.key}`}
      className="sm:max-w-xl"
      footer={
        <>
          <button type="button" className={btn.outline} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={btn.primary}
            disabled={!f.body.trim()}
            onClick={() => {
              void admin.saveTemplate(f).then((saved) => {
                if (!saved) return
                toast.add({ title: "Template saved", type: "success", timeout: 1600 })
                onClose()
              })
            }}
          >
            Save template
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {f.channel === "email" || f.channel === "in_app" ? (
          <Field label="Subject" htmlFor="tp-sub">
            <input id="tp-sub" className="field" value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} />
          </Field>
        ) : null}
        <Field label="Body" htmlFor="tp-body" hint={f.channel === "sms" ? `${f.body.length}/160 · SMS templates must match the DLT-registered text.` : undefined}>
          <textarea id="tp-body" rows={6} className="field h-auto py-2 font-mono text-xs leading-relaxed" value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} />
        </Field>
        <div>
          <p className="text-xs font-semibold text-muted-foreground">Variables in use</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {vars.map((v) => (
              <code key={v} className="rounded bg-muted px-1.5 py-0.5 text-xs">
                {v}
              </code>
            ))}
            {vars.length === 0 && <span className="text-xs text-muted-foreground">None</span>}
          </div>
        </div>
      </div>
    </Modal>
  )
}
