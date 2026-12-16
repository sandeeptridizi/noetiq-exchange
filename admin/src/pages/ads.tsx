import { useState } from "react"
import {
  TbBan,
  TbExternalLink,
  TbClick,
  TbEye,
  TbPlayerPause,
  TbPencil,
  TbPlayerPlay,
  TbPlus,
  TbTarget,
  TbUserCircle,
} from "react-icons/tb"

import { ActionMenu } from "@/components/action-menu"
import { CampaignBadge } from "@/components/badges"
import { ColumnChart, Legend } from "@/components/charts"
import { Modal } from "@/components/modal"
import { SellerPicker } from "@/components/seller-picker"
import { btn, Card, CardHeader, Chip, CursorPagination, Field, FilterSelect, PageHeader, PropertyImage, SearchInput, StatCard, Switch, Table, TableEmpty, TableLoading, Tabs, Tag, Toolbar } from "@/components/shared"
import { toast } from "@/components/ui/toast"
import { CAMPAIGN_STATUS_LABELS, formatDate, formatINR, formatNumber, formatPercent, formatRupees, PLACEMENT_LABELS, slugify, toDateInput } from "@/lib/format"
import { useApi, useCursorTable } from "@/lib/lists"
import { admin, ahead, uid, useAdmin } from "@/lib/store"
import type { AdPlacement, AdSlot, Campaign, CampaignStatus, CampaignSummary } from "@/lib/types"
import { cn } from "@/lib/utils"

/** The campaign's landing page with this panel's UTM tags; targetUrl may already carry a query string. */
function landingUrl(c: Campaign) {
  try {
    const url = new URL(c.targetUrl)
    url.searchParams.set("utm_source", "noetiq")
    url.searchParams.set("utm_medium", "banner")
    url.searchParams.set("utm_campaign", c.utmCampaign)
    return url.toString()
  } catch {
    return c.targetUrl
  }
}

export function AdsPage() {
  const s = useAdmin()
  const [tab, setTab] = useState<"campaigns" | "slots">("campaigns")
  const [status, setStatus] = useState<"all" | CampaignStatus>("all")
  const [placement, setPlacement] = useState<"all" | AdPlacement>("all")
  const [q, setQ] = useState("")
  const [editing, setEditing] = useState<Campaign | null>(null)
  const [slot, setSlot] = useState<AdSlot | null>(null)

  const table = useCursorTable<Campaign>("campaigns", "/admin/campaigns", { status, placement, q }, { enabled: tab === "campaigns" })
  const summary = useApi<CampaignSummary>("/admin/campaigns/summary", ["campaigns"]).data
  const impressions = summary?.impressions ?? 0
  const clicks = summary?.clicks ?? 0
  const leads = summary?.leads ?? 0
  const rows = table.rows

  const blank = (): Campaign => ({
    id: uid("CMP"),
    name: "",
    advertiser: "",
    placement: "home_banner",
    cities: [],
    categoryIds: [],
    status: "draft",
    startAt: ahead(1),
    endAt: ahead(31),
    budget: 30000,
    impressions: 0,
    clicks: 0,
    leads: 0,
    image: "",
    targetUrl: "https://noetiq.exchange/",
    utmCampaign: "",
  })

  return (
    <>
      <PageHeader
        title="Advertisements"
        description="Banner slots, sponsored placements and campaign performance across the website."
        actions={
          tab === "campaigns" && (
            <button type="button" className={btn.primary} onClick={() => setEditing(blank())}>
              <TbPlus />
              New campaign
            </button>
          )
        }
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Ad revenue booked" value={summary ? formatINR(summary.revenue) : "—"} icon={TbTarget} tone="success" />
        <StatCard label="Impressions" value={summary ? formatNumber(impressions) : "—"} icon={TbEye} tone="info" />
        <StatCard label="Clicks" value={summary ? formatNumber(clicks) : "—"} icon={TbClick} tone="brand" hint={`CTR ${formatPercent((clicks / Math.max(1, impressions)) * 100, 2)}`} />
        <StatCard label="Leads from ads" value={summary ? leads : "—"} icon={TbUserCircle} hint={`${formatPercent((leads / Math.max(1, clicks)) * 100)} of clicks`} />
      </div>

      <Tabs
        className="mb-4"
        value={tab}
        onChange={setTab}
        items={[
          { value: "campaigns", label: "Campaigns", count: summary?.total },
          { value: "slots", label: "Ad slots", count: s.slots.length },
        ]}
      />

      {tab === "campaigns" ? (
        <>
          <Card>
            <Toolbar>
              <SearchInput value={q} onChange={setQ} placeholder="Search campaign or advertiser" />
              <FilterSelect label="Status" value={status} onChange={setStatus} options={[{ value: "all", label: "All campaigns" }, ...Object.entries(CAMPAIGN_STATUS_LABELS).map(([v, l]) => ({ value: v as CampaignStatus, label: l }))]} />
              <FilterSelect label="Placement" value={placement} onChange={setPlacement} options={[{ value: "all", label: "Any placement" }, ...Object.entries(PLACEMENT_LABELS).map(([v, l]) => ({ value: v as AdPlacement, label: l }))]} />
            </Toolbar>
            <Table
              head={
                <>
                  <th>Campaign</th>
                  <th>Placement & targeting</th>
                  <th>Schedule</th>
                  <th className="text-right">Impr.</th>
                  <th className="text-right">CTR</th>
                  <th className="text-right">Leads</th>
                  <th>Status</th>
                  <th className="w-10" />
                </>
              }
            >
              {rows.map((c) => {
                const ctr = (c.clicks / Math.max(1, c.impressions)) * 100
                return (
                  <tr key={c.id}>
                    <td className="min-w-64">
                      <div className="flex items-center gap-3">
                        <PropertyImage src={c.image} alt="" className="h-11 w-16 shrink-0 rounded-md" />
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{c.name}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {c.advertiser} · {formatRupees(c.budget)}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="min-w-48">
                      <p className="text-sm">{PLACEMENT_LABELS[c.placement]}</p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {(c.cities.length ? c.cities : ["All cities"]).map((x) => (
                          <Tag key={x}>{x}</Tag>
                        ))}
                        {c.categoryIds.map((id) => (
                          <Tag key={id}>{s.categories.find((k) => k.id === id)?.name ?? id}</Tag>
                        ))}
                      </div>
                    </td>
                    <td className="text-xs whitespace-nowrap">
                      {formatDate(c.startAt, { day: "numeric", month: "short" })} – {formatDate(c.endAt, { day: "numeric", month: "short" })}
                    </td>
                    <td className="text-right tabular-nums">{formatNumber(c.impressions)}</td>
                    <td className={cn("text-right tabular-nums", ctr >= 1.5 && "font-semibold text-success")}>{c.impressions ? formatPercent(ctr, 2) : "—"}</td>
                    <td className="text-right tabular-nums">{c.leads}</td>
                    <td>
                      <CampaignBadge status={c.status} />
                    </td>
                    <td>
                      <ActionMenu
                        actions={[
                          { label: "Edit", icon: TbPencil, onSelect: () => setEditing(c) },
                          ...(c.status === "active" ? [{ label: "Pause", icon: TbPlayerPause, onSelect: () => admin.setCampaignStatus(c.id, "paused") }] : []),
                          ...(c.status === "paused" || c.status === "draft" || c.status === "scheduled"
                            ? [{ label: new Date(c.startAt) > new Date() && c.status !== "paused" ? "Schedule" : "Activate", icon: TbPlayerPlay, onSelect: () => admin.setCampaignStatus(c.id, new Date(c.startAt) > new Date() ? "scheduled" : "active") }]
                            : []),
                          { label: "Open landing page", icon: TbExternalLink, onSelect: () => window.open(landingUrl(c), "_blank") },
                          ...(c.status !== "completed" && c.status !== "cancelled" ? [{ label: "Cancel campaign", icon: TbBan, danger: true, onSelect: () => admin.setCampaignStatus(c.id, "cancelled") }] : []),
                        ]}
                      />
                    </td>
                  </tr>
                )
              })}
              {table.loading && <TableLoading cols={8} />}
              {!table.loading && rows.length === 0 && <TableEmpty cols={8} />}
            </Table>
            <CursorPagination table={table} />
          </Card>
          <Card className="mt-6">
            <CardHeader
              title="Campaign performance"
              description="Clicks and leads for the campaigns with the most clicks"
              action={
                <Legend
                  series={[
                    { key: "clicks", label: "Clicks", color: "var(--chart-2)" },
                    { key: "leads", label: "Leads", color: "var(--chart-1)" },
                  ]}
                />
              }
            />
            <div className="p-4">
              <ColumnChart
                data={(summary?.top ?? []).map((c) => ({ label: c.name.split(" ").slice(0, 2).join(" "), clicks: c.clicks, leads: c.leads }))}
                series={[
                  { key: "clicks", label: "Clicks", color: "var(--chart-2)" },
                  { key: "leads", label: "Leads", color: "var(--chart-1)" },
                ]}
              />
            </div>
          </Card>
        </>
      ) : (
        <Card>
          <Table
            head={
              <>
                <th>Slot</th>
                <th>Placement</th>
                <th>Size</th>
                <th className="text-right">Price / day</th>
                <th>Occupancy</th>
                <th>Enabled</th>
                <th className="w-10" />
              </>
            }
          >
            {s.slots.map((sl) => {
              const live = summary?.activeByPlacement[sl.placement] ?? 0
              return (
                <tr key={sl.id} className={cn(!sl.active && "opacity-60")}>
                  <td className="font-semibold">{sl.name}</td>
                  <td className="text-muted-foreground">{PLACEMENT_LABELS[sl.placement]}</td>
                  <td className="font-mono text-xs">{sl.size}</td>
                  <td className="text-right tabular-nums">{formatRupees(sl.pricePerDay)}</td>
                  <td>
                    <span className={cn("text-sm font-semibold tabular-nums", live >= sl.maxActive && "text-brand")}>
                      {live}/{sl.maxActive}
                    </span>
                    <span className="ml-1 text-xs text-muted-foreground">{live >= sl.maxActive ? "Sold out" : "running"}</span>
                  </td>
                  <td>
                    <Switch checked={sl.active} onChange={(v) => admin.saveSlot({ ...sl, active: v })} label={`${sl.name} enabled`} />
                  </td>
                  <td>
                    <button type="button" className={cn(btn.icon, "size-8")} aria-label={`Edit ${sl.name}`} onClick={() => setSlot(sl)}>
                      <TbPencil />
                    </button>
                  </td>
                </tr>
              )
            })}
          </Table>
        </Card>
      )}

      {editing && <CampaignModal value={editing} onClose={() => setEditing(null)} />}
      {slot && <SlotModal value={slot} onClose={() => setSlot(null)} />}
    </>
  )
}

function CampaignModal({ value, onClose }: { value: Campaign; onClose: () => void }) {
  const s = useAdmin()
  const [f, setF] = useState(value)
  const isNew = value.id.startsWith("CMP-")
  const slot = s.slots.find((sl) => sl.placement === f.placement)
  const days = Math.max(1, Math.round((new Date(f.endAt).getTime() - new Date(f.startAt).getTime()) / 86_400_000))
  const valid = f.name.trim() && f.advertiser.trim() && f.endAt > f.startAt && /^https?:\/\//.test(f.targetUrl)
  const toggle = (key: "cities" | "categoryIds", v: string) => setF({ ...f, [key]: f[key].includes(v) ? f[key].filter((x) => x !== v) : [...f[key], v] })

  const save = (status: CampaignStatus) => {
    void admin.saveCampaign({ ...f, status, utmCampaign: f.utmCampaign || slugify(f.name).replace(/-/g, "_") }).then((saved) => {
      if (!saved) return
      toast.add({ title: status === "draft" ? "Draft saved" : status === "scheduled" ? "Campaign scheduled" : "Campaign live", type: "success", timeout: 2000 })
      onClose()
    })
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={isNew ? "New campaign" : `Edit ${value.name}`}
      className="sm:max-w-2xl"
      footer={
        <>
          <button type="button" className={btn.outline} onClick={() => save("draft")} disabled={!f.name.trim()}>
            Save draft
          </button>
          <button type="button" className={btn.primary} disabled={!valid} onClick={() => save(new Date(f.startAt) > new Date() ? "scheduled" : "active")}>
            {new Date(f.startAt) > new Date() ? "Schedule campaign" : "Launch now"}
          </button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Campaign name" htmlFor="cm-name" required>
          <input id="cm-name" className="field" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </Field>
        <Field label="Advertiser" htmlFor="cm-adv" required hint={f.seller ? "A seller on the platform." : "Pick a seller, or type an external brand below."}>
          <SellerPicker
            id="cm-adv"
            value={f.seller ?? null}
            onChange={(x) => setF({ ...f, seller: x ?? undefined, sellerId: x?.id, advertiser: x?.name ?? "" })}
            placeholder="Search developers, brokers, owners"
          />
          {!f.seller && <input aria-label="External brand" className="field mt-2" value={f.advertiser} onChange={(e) => setF({ ...f, advertiser: e.target.value, sellerId: undefined })} placeholder="External brand name" />}
        </Field>
        <Field label="Placement" htmlFor="cm-place" hint={slot ? `${slot.size} · ${formatRupees(slot.pricePerDay)}/day · suggested ${formatRupees(slot.pricePerDay * days)}` : undefined}>
          <select id="cm-place" className="field" value={f.placement} onChange={(e) => setF({ ...f, placement: e.target.value as AdPlacement })}>
            {s.slots
              .filter((sl) => sl.active)
              .map((sl) => (
                <option key={sl.id} value={sl.placement}>
                  {PLACEMENT_LABELS[sl.placement]}
                </option>
              ))}
          </select>
        </Field>
        <Field label="Budget (₹)" htmlFor="cm-budget">
          <input id="cm-budget" type="number" min={0} className="field" value={f.budget} onChange={(e) => setF({ ...f, budget: Number(e.target.value) })} />
        </Field>
        <Field label="Start" htmlFor="cm-start">
          <input id="cm-start" type="date" className="field" value={toDateInput(f.startAt)} onChange={(e) => setF({ ...f, startAt: new Date(e.target.value).toISOString() })} />
        </Field>
        <Field label="End" htmlFor="cm-end" error={f.endAt <= f.startAt ? "End must be after start" : undefined}>
          <input id="cm-end" type="date" className="field" value={toDateInput(f.endAt)} onChange={(e) => setF({ ...f, endAt: new Date(e.target.value + "T23:59:59").toISOString() })} />
        </Field>
        <div className="space-y-1.5 sm:col-span-2">
          <p className="text-sm font-medium">Target cities</p>
          <div className="flex flex-wrap gap-1.5">
            {s.cities.map((x) => x.name).map((c) => (
              <Chip key={c} selected={f.cities.includes(c)} onClick={() => toggle("cities", c)}>
                {c}
              </Chip>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">None selected shows the ad in every city.</p>
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <p className="text-sm font-medium">Target categories</p>
          <div className="flex flex-wrap gap-1.5">
            {s.categories
              .filter((c) => c.active)
              .map((c) => (
                <Chip key={c.id} selected={f.categoryIds.includes(c.id)} onClick={() => toggle("categoryIds", c.id)}>
                  {c.name}
                </Chip>
              ))}
          </div>
        </div>
        <Field label="Banner image URL" htmlFor="cm-img" className="sm:col-span-2" hint={slot ? `Recommended ${slot.size}` : undefined}>
          <input id="cm-img" className="field" value={f.image} onChange={(e) => setF({ ...f, image: e.target.value })} placeholder="https://…" />
        </Field>
        {f.image && <PropertyImage src={f.image} alt="Banner preview" className="aspect-[3/1] w-full rounded-lg sm:col-span-2" />}
        <Field label="Landing URL" htmlFor="cm-url" required>
          <input id="cm-url" className="field" value={f.targetUrl} onChange={(e) => setF({ ...f, targetUrl: e.target.value })} />
        </Field>
        <Field label="UTM campaign" htmlFor="cm-utm" hint="Auto-filled from the name if empty.">
          <input id="cm-utm" className="field font-mono text-xs" value={f.utmCampaign} onChange={(e) => setF({ ...f, utmCampaign: e.target.value })} />
        </Field>
      </div>
    </Modal>
  )
}

function SlotModal({ value, onClose }: { value: AdSlot; onClose: () => void }) {
  const [f, setF] = useState(value)
  return (
    <Modal
      open
      onClose={onClose}
      title={`Edit ${value.name}`}
      footer={
        <>
          <button type="button" className={btn.outline} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={btn.primary}
            onClick={() => {
              void admin.saveSlot(f).then((saved) => {
                if (!saved) return
                toast.add({ title: "Slot updated", type: "success", timeout: 1600 })
                onClose()
              })
            }}
          >
            Save
          </button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Slot name" htmlFor="sl-name" className="sm:col-span-2">
          <input id="sl-name" className="field" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </Field>
        <Field label="Creative size" htmlFor="sl-size">
          <input id="sl-size" className="field" value={f.size} onChange={(e) => setF({ ...f, size: e.target.value })} />
        </Field>
        <Field label="Price per day (₹)" htmlFor="sl-price">
          <input id="sl-price" type="number" min={0} className="field" value={f.pricePerDay} onChange={(e) => setF({ ...f, pricePerDay: Number(e.target.value) })} />
        </Field>
        <Field label="Max concurrent campaigns" htmlFor="sl-max">
          <input id="sl-max" type="number" min={1} className="field" value={f.maxActive} onChange={(e) => setF({ ...f, maxActive: Number(e.target.value) })} />
        </Field>
      </div>
    </Modal>
  )
}
