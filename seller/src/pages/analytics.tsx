import { useMemo, useState } from "react"
import { Link, useSearchParams } from "react-router"
import {
  EyeIcon,
  HeartIcon,
  LightbulbIcon,
  MessageSquareIcon,
  MousePointerClickIcon,
  PercentIcon,
  PhoneIcon,
  TimerIcon,
} from "lucide-react"

import { DonutChart, HBarChart, Legend, TrendChart } from "@/components/charts"
import { btn, Card, CardHeader, PageHeader, Progress, PropertyImage, StatCard } from "@/components/shared"
import { CATEGORY_LABELS, formatNumber, formatPrice, SOURCE_LABELS } from "@/lib/format"
import { listingScore } from "@/lib/listing-score"
import { dailySeries } from "@/lib/mock-data"
import { useSeller } from "@/lib/store"
import type { LeadSource } from "@/lib/types"
import { cn } from "@/lib/utils"

const SERIES = [
  { key: "views", label: "Views", color: "var(--chart-2)" },
  { key: "contacts", label: "Contact views", color: "var(--chart-5)" },
  { key: "enquiries", label: "Enquiries", color: "var(--chart-1)" },
]

const SOURCE_COLORS = ["var(--chart-2)", "var(--chart-1)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)", "var(--muted-foreground)"]

export function AnalyticsPage() {
  const s = useSeller()
  const [params, setParams] = useSearchParams()
  const listingId = params.get("listing") ?? ""
  const [range, setRange] = useState<7 | 30 | 90>(30)

  const tracked = s.listings.filter((l) => l.stats.views > 0)
  const selected = s.listings.find((l) => l.id === listingId)
  const totalViews = tracked.reduce((a, l) => a + l.stats.views, 0) || 1
  const share = selected ? selected.stats.views / totalViews : 1

  const series = useMemo(
    () =>
      dailySeries(range).map((d) => ({
        ...d,
        views: Math.round(d.views * share),
        contacts: Math.round(d.contacts * share),
        enquiries: Math.max(0, Math.round(d.enquiries * share)),
      })),
    [range, share]
  )
  const sum = (k: "views" | "contacts" | "enquiries") => series.reduce((a, d) => a + d[k], 0)
  const views = sum("views")
  const contacts = sum("contacts")
  const enquiries = sum("enquiries")
  const shortlists = Math.round((selected ? selected.stats.shortlists : tracked.reduce((a, l) => a + l.stats.shortlists, 0)) * (range / 60))

  const leads = s.leads.filter((l) => !selected || l.listingId === selected.id)
  const bySource = Object.entries(
    leads.reduce<Record<string, number>>((acc, l) => {
      acc[l.source] = (acc[l.source] ?? 0) + 1
      return acc
    }, {})
  )
    .sort((a, b) => b[1] - a[1])
    .map(([k, v], i) => ({ label: SOURCE_LABELS[k as LeadSource], value: v, color: SOURCE_COLORS[i % SOURCE_COLORS.length] }))

  const byCategory = Object.entries(
    tracked.reduce<Record<string, number>>((acc, l) => {
      acc[CATEGORY_LABELS[l.category]] = (acc[CATEGORY_LABELS[l.category]] ?? 0) + l.stats.enquiries
      return acc
    }, {})
  ).map(([label, value]) => ({ label, value }))

  const tips = tracked
    .map((l) => {
      const ctr = l.stats.enquiries / Math.max(1, l.stats.views)
      if (l.images.length < 5) return { l, text: `Add ${5 - l.images.length} more photos. Listings with 5+ photos get 3× more enquiries.` }
      if (ctr < 0.007) return { l, text: "Many views but few enquiries. The price may be above the locality average, or the description could answer more questions." }
      if (!l.promotion && l.status === "published") return { l, text: "Performing well organically. A Featured boost could double its reach for ₹999." }
      return null
    })
    .filter(Boolean)
    .slice(0, 3) as { l: (typeof tracked)[number]; text: string }[]

  return (
    <>
      <PageHeader
        title="Performance"
        description="How buyers find and respond to your listings."
        actions={
          <>
            <select
              value={listingId}
              onChange={(e) => setParams(e.target.value ? { listing: e.target.value } : {})}
              className="field w-auto max-w-64"
              aria-label="Listing"
            >
              <option value="">All listings</option>
              {tracked.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.title}
                </option>
              ))}
            </select>
            <div className="flex rounded-lg border bg-card p-0.5">
              {([7, 30, 90] as const).map((r) => (
                <button key={r} type="button" onClick={() => setRange(r)} aria-pressed={range === r} className={cn("rounded-md px-3 py-1.5 text-sm font-semibold", range === r ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
                  {r}d
                </button>
              ))}
            </div>
          </>
        }
      />

      {selected && (
        <Card className="mb-6 flex items-center gap-4 p-4">
          <PropertyImage src={selected.images[0]} alt="" className="size-16 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{selected.title}</p>
            <p className="text-sm text-muted-foreground">
              {selected.id} · {formatPrice(selected)} · {selected.locality}
            </p>
          </div>
          <Link to={`/listings/${selected.id}/edit`} className={cn(btn.outline, btn.sm)}>
            Edit listing
          </Link>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 2xl:grid-cols-6">
        <StatCard label="Views" value={formatNumber(views)} icon={EyeIcon} delta={18} tone="info" />
        <StatCard label="Contact views" value={formatNumber(contacts)} icon={PhoneIcon} delta={9} />
        <StatCard label="Enquiries" value={enquiries} icon={MessageSquareIcon} delta={12} tone="brand" />
        <StatCard label="Enquiry rate" value={`${((enquiries / Math.max(1, views)) * 100).toFixed(2)}%`} icon={PercentIcon} delta={-3} hint="enquiries ÷ views" />
        <StatCard label="Shortlisted" value={shortlists} icon={HeartIcon} delta={6} tone="success" />
        <StatCard label="Avg. first response" value="42 min" icon={TimerIcon} hint="Target under 60 min" tone="success" />
      </div>

      <Card className="mt-6">
        <CardHeader title="Traffic and enquiries" description={`Last ${range} days${selected ? ` · ${selected.id}` : " · all listings"}`} action={<Legend series={SERIES} />} />
        <div className="p-5">
          <TrendChart data={series} series={SERIES} rightKey="enquiries" height={300} />
        </div>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader title="Lead sources" description="Where your enquiries came from" />
          <div className="p-5">
            {bySource.length ? (
              <>
                <DonutChart data={bySource} />
                <ul className="mt-4 space-y-2 text-sm">
                  {bySource.map((d) => (
                    <li key={d.label} className="flex items-center gap-2">
                      <span className="size-2.5 rounded-sm" style={{ background: d.color }} />
                      <span className="flex-1 text-muted-foreground">{d.label}</span>
                      <span className="font-semibold tabular-nums">{d.value}</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="py-10 text-center text-sm text-muted-foreground">No leads in this view yet.</p>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Buyer funnel" description="From search result to enquiry" />
          <div className="space-y-4 p-5">
            {[
              { label: "Impressions in search", v: views * 6, icon: MousePointerClickIcon },
              { label: "Listing views", v: views, icon: EyeIcon },
              { label: "Contact number viewed", v: contacts, icon: PhoneIcon },
              { label: "Enquiries sent", v: enquiries, icon: MessageSquareIcon },
            ].map((f, i, arr) => (
              <div key={f.label}>
                <div className="mb-1 flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <f.icon className="size-4" /> {f.label}
                  </span>
                  <span className="font-semibold tabular-nums">{formatNumber(f.v)}</span>
                </div>
                <Progress value={(f.v / arr[0].v) * 100 * (i === 0 ? 1 : 4)} tone={i === arr.length - 1 ? "brand" : "primary"} />
                {i > 0 && <p className="mt-0.5 text-right text-[0.7rem] text-muted-foreground">{((f.v / Math.max(1, arr[i - 1].v)) * 100).toFixed(1)}% of previous step</p>}
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader title="Enquiries by property type" />
          <div className="p-5">
            <HBarChart data={byCategory} color="var(--chart-1)" />
          </div>
        </Card>
      </div>

      {tips.length > 0 && !selected && (
        <Card className="mt-6">
          <CardHeader title="Suggestions to get more leads" />
          <ul className="divide-y">
            {tips.map(({ l, text }) => (
              <li key={l.id} className="flex items-start gap-3 px-5 py-4">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-warning-soft text-warning">
                  <LightbulbIcon className="size-4.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{l.title}</p>
                  <p className="text-sm text-muted-foreground">{text}</p>
                </div>
                <Link to={`/listings/${l.id}/edit`} className={cn(btn.outline, btn.sm)}>
                  Improve
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="mt-6">
        <CardHeader title="Listing-wise performance" description="Lifetime totals per listing" />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[52rem] text-sm">
            <thead>
              <tr className="border-b text-left text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                <th className="px-5 py-3">Listing</th>
                <th className="px-3 py-3 text-right">Views</th>
                <th className="px-3 py-3 text-right">Contacts</th>
                <th className="px-3 py-3 text-right">Enquiries</th>
                <th className="px-3 py-3 text-right">Enquiry rate</th>
                <th className="px-3 py-3 text-right">Shortlists</th>
                <th className="px-5 py-3">Quality</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {[...tracked]
                .sort((a, b) => b.stats.enquiries - a.stats.enquiries)
                .map((l) => {
                  const rate = (l.stats.enquiries / Math.max(1, l.stats.views)) * 100
                  return (
                    <tr key={l.id} className={cn("hover:bg-muted/50", l.id === listingId && "bg-primary/5")}>
                      <td className="px-5 py-3">
                        <button type="button" onClick={() => setParams({ listing: l.id })} className="flex items-center gap-3 text-left">
                          <PropertyImage src={l.images[0]} alt="" className="size-10 shrink-0 rounded-md" />
                          <span className="min-w-0">
                            <span className="block max-w-72 truncate font-semibold hover:underline">{l.title}</span>
                            <span className="text-xs text-muted-foreground">
                              {l.id} · {l.locality}
                            </span>
                          </span>
                        </button>
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">{l.stats.views.toLocaleString("en-IN")}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{l.stats.contactViews.toLocaleString("en-IN")}</td>
                      <td className="px-3 py-3 text-right font-semibold tabular-nums">{l.stats.enquiries}</td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        <span className={cn(rate >= 1 ? "text-success" : rate < 0.6 ? "text-brand" : "")}>{rate.toFixed(2)}%</span>
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">{l.stats.shortlists}</td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <Progress value={listingScore(l)} className="h-1.5 w-20" tone={listingScore(l) >= 80 ? "success" : "brand"} />
                          <span className="text-xs tabular-nums">{listingScore(l)}%</span>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              {!tracked.length && (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-muted-foreground">
                    Stats appear once a listing goes live.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  )
}
