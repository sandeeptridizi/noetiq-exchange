import { useMemo, useState } from "react"
import { TbDownload, TbBuilding, TbCurrencyRupee, TbTarget, TbUsers } from "react-icons/tb"

import { ColumnChart, DonutChart, HBarChart, Legend, PALETTE, ShareList, TrendChart } from "@/components/charts"
import { btn, Card, CardHeader, Chip, PageHeader, StatCard, Table } from "@/components/shared"
import { downloadCsv, formatINR, formatNumber, formatPercent, ITEM_TYPE_LABELS, LEAD_STATUS_LABELS, SOURCE_LABELS, percentChange } from "@/lib/format"
import { useApi } from "@/lib/lists"
import { useAdmin } from "@/lib/store"
import type { LeadStatus, OrderItemType, ReportsData } from "@/lib/types"
import { cn } from "@/lib/utils"

const FUNNEL: LeadStatus[] = ["new", "contacted", "qualified", "site_visit_scheduled", "site_visit_done", "negotiation", "converted"]

function ExportButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className={cn(btn.ghost, btn.sm)} onClick={onClick}>
      <TbDownload />
      CSV
    </button>
  )
}

export function ReportsPage() {
  const s = useAdmin()
  const [months, setMonths] = useState(12)
  const { data } = useApi<ReportsData>("/admin/reports", ["listings", "leads", "payments", "campaigns"])
  const series = useMemo(() => s.stats?.monthly.slice(-months) ?? [], [s.stats, months])
  // The same span just before, for the change figures; empty while history is shorter.
  const before = useMemo(() => {
    const all = s.stats?.monthly ?? []
    return all.length >= months * 2 ? all.slice(-months * 2, -months) : []
  }, [s.stats, months])
  const days = s.stats?.daily ?? []
  const sum = (rows: typeof series, pick: (m: (typeof series)[number]) => number) => rows.reduce((a, m) => a + pick(m), 0)
  const delta = (pick: (m: (typeof series)[number]) => number) => (before.length ? percentChange(sum(series, pick), sum(before, pick)) : undefined)

  const totalRevenue = series.reduce((a, m) => a + m.revenue, 0)
  const totalLeads = series.reduce((a, m) => a + m.leads, 0)
  const totalConverted = series.reduce((a, m) => a + m.converted, 0)
  const newUsers = series.reduce((a, m) => a + m.sellers + m.buyers, 0)

  const revenueByType = (Object.keys(ITEM_TYPE_LABELS) as OrderItemType[])
    .map((t, i) => ({ label: ITEM_TYPE_LABELS[t], value: data?.revenueByType?.[t] ?? 0, color: PALETTE[i] }))
    .filter((d) => d.value)

  // Each funnel stage counts leads that reached it or went further.
  const reached = (st: LeadStatus) => FUNNEL.slice(FUNNEL.indexOf(st)).reduce((a, x) => a + (data?.leadsByStatus?.[x] ?? 0), 0)
  const funnel = FUNNEL.map((st) => ({ st, n: reached(st) }))
  const funnelMax = Math.max(1, funnel[0].n)

  const bySource = (data?.leadSources ?? []).map((r) => ({ src: r.source, total: r.total, conv: r.converted, rate: (r.converted / Math.max(1, r.total)) * 100 }))
  const byCity = data?.listingsByCity ?? []
  const byCategory = data?.listingsByCategory ?? []
  const utm = data?.utmCampaigns ?? []
  const staff = data?.staff ?? []

  return (
    <>
      <PageHeader
        title="Reports & analytics"
        description="Revenue, growth, lead conversion and inventory across the marketplace."
        actions={
          <div className="flex gap-1.5">
            {[3, 6, 12].map((m) => (
              <Chip key={m} selected={months === m} onClick={() => setMonths(m)}>
                {m} months
              </Chip>
            ))}
          </div>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Revenue" value={formatINR(totalRevenue)} icon={TbCurrencyRupee} tone="success" delta={delta((m) => m.revenue)} hint={`last ${months} months`} />
        <StatCard label="Leads generated" value={formatNumber(totalLeads)} icon={TbTarget} tone="brand" delta={delta((m) => m.leads)} />
        <StatCard label="Lead conversion" value={formatPercent((totalConverted / Math.max(1, totalLeads)) * 100)} icon={TbTarget} tone="info" hint={`${formatNumber(totalConverted)} deals closed`} />
        <StatCard label="New users" value={formatNumber(newUsers)} icon={TbUsers} delta={delta((m) => m.sellers + m.buyers)} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Revenue by month"
            description="Subscriptions, packages, boosts and ads (incl. GST)"
            action={<ExportButton onClick={() => downloadCsv("revenue-by-month.csv", [["Month", "Revenue"], ...series.map((m) => [m.label, m.revenue])])} />}
          />
          <div className="p-4">
            <ColumnChart data={series} series={[{ key: "revenue", label: "Revenue", color: "var(--chart-2)" }]} format={formatINR} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Revenue mix" description="By product" />
          <div className="p-5">
            <DonutChart data={revenueByType} height={170} centerLabel="₹ collected" />
            <div className="mt-4">
              <ShareList data={revenueByType} />
            </div>
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="User growth"
            description="New registrations per month"
            action={
              <div className="flex items-center gap-3">
                <Legend
                  series={[
                    { key: "buyers", label: "Buyers", color: "var(--chart-5)" },
                    { key: "sellers", label: "Sellers", color: "var(--chart-1)" },
                  ]}
                />
                <ExportButton onClick={() => downloadCsv("user-growth.csv", [["Month", "Sellers", "Buyers"], ...series.map((m) => [m.label, m.sellers, m.buyers])])} />
              </div>
            }
          />
          <div className="p-4">
            <TrendChart
              data={series}
              rightKey="sellers"
              series={[
                { key: "buyers", label: "Buyers", color: "var(--chart-5)" },
                { key: "sellers", label: "Sellers", color: "var(--chart-1)" },
              ]}
            />
          </div>
        </Card>
        <Card>
          <CardHeader
            title="Platform activity"
            description="Daily visits, leads and sign-ups · 30 days"
            action={<ExportButton onClick={() => downloadCsv("daily-activity.csv", [["Day", "Visits", "Leads", "Signups"], ...days.map((d) => [d.label, d.visits, d.leads, d.signups])])} />}
          />
          <div className="p-4">
            <TrendChart
              data={days}
              rightKey="leads"
              series={[
                { key: "visits", label: "Visits", color: "var(--chart-2)" },
                { key: "leads", label: "Leads", color: "var(--chart-1)" },
              ]}
            />
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="Lead conversion funnel"
            description="Leads that reached each stage (lost leads excluded)"
            action={<ExportButton onClick={() => downloadCsv("lead-funnel.csv", [["Stage", "Leads"], ...funnel.map((f) => [LEAD_STATUS_LABELS[f.st], f.n])])} />}
          />
          <ul className="space-y-2.5 p-5">
            {funnel.map((f, i) => (
              <li key={f.st} className="flex items-center gap-3 text-sm">
                <span className="w-32 shrink-0 text-muted-foreground">{LEAD_STATUS_LABELS[f.st]}</span>
                <div className="h-7 flex-1 overflow-hidden rounded-md bg-muted">
                  <div
                    className="flex h-full items-center rounded-md px-2 text-xs font-bold text-white"
                    style={{ width: `${Math.max(8, (f.n / funnelMax) * 100)}%`, background: i === funnel.length - 1 ? "var(--success)" : "var(--chart-2)", opacity: 1 - i * 0.07 }}
                  >
                    {f.n}
                  </div>
                </div>
                <span className="w-12 text-right text-xs tabular-nums">{Math.round((f.n / funnelMax) * 100)}%</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardHeader
            title="Conversion by lead source"
            action={<ExportButton onClick={() => downloadCsv("lead-sources.csv", [["Source", "Leads", "Converted", "Rate %"], ...bySource.map((r) => [SOURCE_LABELS[r.src], r.total, r.conv, r.rate.toFixed(1)])])} />}
          />
          <Table
            head={
              <>
                <th>Source</th>
                <th className="text-right">Leads</th>
                <th className="text-right">Converted</th>
                <th className="text-right">Rate</th>
              </>
            }
          >
            {bySource.map((r) => (
              <tr key={r.src}>
                <td>{SOURCE_LABELS[r.src]}</td>
                <td className="text-right tabular-nums">{r.total}</td>
                <td className="text-right tabular-nums">{r.conv}</td>
                <td className={cn("text-right font-semibold tabular-nums", r.rate >= 15 && "text-success")}>{formatPercent(r.rate)}</td>
              </tr>
            ))}
          </Table>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Listings by city" action={<ExportButton onClick={() => downloadCsv("listings-by-city.csv", [["City", "Listings"], ...byCity.map((d) => [d.label, d.value])])} />} />
          <div className="p-4">
            <HBarChart data={byCity} height={Math.max(180, byCity.length * 30)} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Listings by category" action={<ExportButton onClick={() => downloadCsv("listings-by-category.csv", [["Category", "Listings"], ...byCategory.map((d) => [d.label, d.value])])} />} />
          <div className="p-4">
            <HBarChart data={byCategory} color="var(--chart-1)" height={Math.max(180, byCategory.length * 30)} />
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="UTM campaigns" description="Leads attributed via utm_source / utm_campaign" />
          <Table
            head={
              <>
                <th>Campaign</th>
                <th>Source</th>
                <th className="text-right">Leads</th>
                <th className="text-right">Converted</th>
              </>
            }
          >
            {utm.map((u) => (
              <tr key={u.source + u.campaign}>
                <td className="font-mono text-xs">{u.campaign}</td>
                <td>{u.source}</td>
                <td className="text-right tabular-nums">{u.leads}</td>
                <td className="text-right tabular-nums">{u.converted}</td>
              </tr>
            ))}
          </Table>
        </Card>
        <Card>
          <CardHeader title="CRM team performance" description="Leads handled per staff member" />
          <Table
            head={
              <>
                <th>Staff</th>
                <th className="text-right">Assigned</th>
                <th className="text-right">Open</th>
                <th className="text-right">Converted</th>
              </>
            }
          >
            {staff.map((r) => (
              <tr key={r.id}>
                <td className="font-medium">{r.name}</td>
                <td className="text-right tabular-nums">{r.total}</td>
                <td className="text-right tabular-nums">{r.open}</td>
                <td className="text-right font-semibold tabular-nums text-success">{r.converted}</td>
              </tr>
            ))}
          </Table>
        </Card>
      </div>

      <Card className="mt-6 flex flex-wrap items-center gap-4 p-5">
        <span className="flex size-11 items-center justify-center rounded-xl bg-info-soft text-info">
          <TbBuilding className="size-5" />
        </span>
        <p className="min-w-0 flex-1 text-sm text-muted-foreground">
          Traffic and campaign data will also flow from Google Analytics 4, GTM and Meta Pixel once the production IDs are set in Settings → Integrations.
        </p>
      </Card>
    </>
  )
}
