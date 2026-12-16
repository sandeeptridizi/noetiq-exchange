import { useMemo } from "react"
import { Link } from "react-router"
import {
  TbAlertTriangle,
  TbArrowRight,
  TbRosetteDiscountCheck,
  TbBuildings,
  TbClock,
  TbCreditCard,
  TbCurrencyRupee,
  TbSpeakerphone,
  TbUserCircle,
  TbUsers,
} from "react-icons/tb"

import { ListingBadge, PaymentBadge } from "@/components/badges"
import { DonutChart, HBarChart, Legend, PALETTE, ShareList, TrendChart } from "@/components/charts"
import { btn, Card, CardHeader, Identity, PageHeader, PropertyImage, StatCard } from "@/components/shared"
import { formatINR, formatNumber, formatRupees, percentChange, SELLER_TYPE_LABELS, SOURCE_LABELS, timeAgo } from "@/lib/format"
import { useApi } from "@/lib/lists"
import { currentAdmin, permissionsOf, useAdmin } from "@/lib/store"
import type { DashboardData } from "@/lib/types"
import { cn } from "@/lib/utils"

export function DashboardPage() {
  const s = useAdmin()
  const me = currentAdmin(s)!
  const perms = permissionsOf(s)
  const { data } = useApi<DashboardData>("/admin/dashboard", ["listings", "sellers", "leads", "payments", "subscriptions", "campaigns", "audit"])
  const ads = data?.ads
  const months = useMemo(() => s.stats?.monthly.slice(-12) ?? [], [s.stats])
  const days = s.stats?.daily ?? []
  const totals = s.stats?.totals ?? { sellers: 0, buyers: 0, listings: 0, monthlyVisits: 0 }
  const [thisMonth, lastMonth] = [months.at(-1), months.at(-2)]
  const change = (pick: (m: NonNullable<typeof thisMonth>) => number) => (thisMonth && lastMonth ? percentChange(pick(thisMonth), pick(lastMonth)) : undefined)

  const pending = data?.pending ?? []
  const q = data?.queue
  const pendingCount = q?.pendingListings ?? 0

  const byCategory = data?.listingsByCategory ?? []
  const catDonut = [...byCategory.slice(0, 5), ...(byCategory.length > 5 ? [{ label: "Others", value: byCategory.slice(5).reduce((a, d) => a + d.value, 0) }] : [])].map((d, i) => ({
    ...d,
    color: PALETTE[i],
  }))

  const byCity = useMemo(() => {
    const live = new Map<string, number>()
    for (const c of data?.liveListingsByCity ?? []) live.set(c.label, (live.get(c.label) ?? 0) + c.value)
    return s.cities
      .map((c) => ({ label: c.name, value: live.get(c.name) ?? 0 }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6)
  }, [data, s.cities])

  const sources = data?.leadSources ?? []
  const maxSource = sources[0]?.count || 1

  const queue = [
    { label: "Listings awaiting approval", value: pendingCount, to: "/listings", icon: TbBuildings, perm: "listings", urgent: pendingCount > 5 },
    { label: "Developer / broker KYC", value: q?.pendingKyc ?? 0, to: "/verifications", icon: TbRosetteDiscountCheck, perm: "users", urgent: false },
    { label: "Reported listings", value: q?.reportedListings ?? 0, to: "/listings?tab=reported", icon: TbAlertTriangle, perm: "listings", urgent: (q?.reportedListings ?? 0) > 0 },
    { label: "Unassigned leads", value: q?.unassignedLeads ?? 0, to: "/leads?assignee=unassigned", icon: TbUserCircle, perm: "leads", urgent: (q?.unassignedLeads ?? 0) > 10 },
    { label: "Overdue follow-ups", value: q?.overdueFollowUps ?? 0, to: "/leads?tab=followups", icon: TbClock, perm: "leads", urgent: (q?.overdueFollowUps ?? 0) > 0 },
    { label: "Failed payments", value: q?.failedPayments ?? 0, to: "/payments?status=failed", icon: TbCreditCard, perm: "billing", urgent: false },
  ].filter((item) => perms.includes(item.perm as never))

  const hour = new Date().getHours()
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"

  return (
    <>
      <PageHeader
        title={`${greeting}, ${me.name.split(" ")[0]}`}
        description={`Here's what's happening on NOETIQ Exchange today · ${new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}`}
        actions={
          perms.includes("reports") && (
            <Link to="/reports" className={btn.outline}>
              View reports
            </Link>
          )
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Registered users" value={formatNumber(totals.sellers + totals.buyers)} icon={TbUsers} delta={change((m) => m.sellers + m.buyers)} hint={`${formatNumber(totals.sellers)} sellers`} />
        <StatCard label="Live listings" value={formatNumber(totals.listings)} icon={TbBuildings} tone="info" delta={change((m) => m.listings)} hint={`${pendingCount} pending review`} />
        <StatCard label="Leads this month" value={formatNumber(thisMonth?.leads ?? 0)} icon={TbUserCircle} tone="brand" delta={change((m) => m.leads)} hint="vs last month" />
        <StatCard label="Revenue (MTD)" value={formatINR(thisMonth?.revenue ?? 0)} icon={TbCurrencyRupee} tone="success" delta={change((m) => m.revenue)} hint={perms.includes("billing") ? `${data?.activeSubscriptions ?? 0} active plans` : undefined} />
      </div>

      {queue.length > 0 && (
        <Card className="mt-6">
          <CardHeader title="Needs your attention" description="Work queues across the platform" />
          <div className="grid divide-y sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-3">
            {queue.map((q) => (
              <Link key={q.label} to={q.to} className="group flex items-center gap-3 px-5 py-4 hover:bg-muted/50 sm:border-b lg:[&:nth-last-child(-n+3)]:border-b-0">
                <span className={cn("flex size-10 items-center justify-center rounded-lg", q.urgent ? "bg-brand-soft text-brand" : "bg-muted text-muted-foreground")}>
                  <q.icon className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-heading text-xl font-bold tabular-nums">{q.value}</span>
                  <span className="block truncate text-sm text-muted-foreground">{q.label}</span>
                </span>
                <TbArrowRight className="size-4 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-foreground" />
              </Link>
            ))}
          </div>
        </Card>
      )}

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Revenue & leads"
            description="Last 12 months"
            action={
              <Legend
                series={[
                  { key: "revenue", label: "Revenue", color: "var(--chart-2)" },
                  { key: "leads", label: "Leads", color: "var(--chart-1)" },
                ]}
              />
            }
          />
          <div className="p-4">
            <TrendChart
              data={months}
              rightKey="leads"
              format={formatINR}
              series={[
                { key: "revenue", label: "Revenue", color: "var(--chart-2)" },
                { key: "leads", label: "Leads", color: "var(--chart-1)" },
              ]}
            />
          </div>
        </Card>
        <Card>
          <CardHeader title="Listings by category" description="All statuses" />
          <div className="p-5">
            <DonutChart data={catDonut} height={180} centerLabel="listings" />
            <div className="mt-4">
              <ShareList data={catDonut} />
            </div>
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Approval queue"
            description="Oldest submissions first"
            action={
              perms.includes("listings") && (
                <Link to="/listings" className="text-sm font-semibold text-primary hover:underline dark:text-foreground">
                  Review all
                </Link>
              )
            }
          />
          <ul className="divide-y">
            {pending.map((l) => (
              <li key={l.id}>
                <Link to={`/listings?id=${l.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-muted/40">
                  <PropertyImage src={l.image} alt="" className="size-12 shrink-0 rounded-lg" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{l.title}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {l.seller} · {l.locality}, {l.city}
                    </p>
                  </div>
                  <div className="hidden text-right sm:block">
                    <ListingBadge status={l.status} />
                    <p className="mt-1 text-xs text-muted-foreground">Submitted {timeAgo(l.submittedAt)}</p>
                  </div>
                </Link>
              </li>
            ))}
            {data && pending.length === 0 && <li className="px-5 py-10 text-center text-sm text-muted-foreground">No listings waiting. Nice work!</li>}
          </ul>
        </Card>

        <Card>
          <CardHeader title="Lead sources" description="Where enquiries come from" />
          <ul className="space-y-3.5 p-5">
            {sources.map(({ source, count }) => (
              <li key={source}>
                <div className="flex justify-between text-sm">
                  <span>{SOURCE_LABELS[source]}</span>
                  <span className="font-semibold tabular-nums">{count}</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-chart-2" style={{ width: `${(count / maxSource) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card>
          <CardHeader title="Site traffic" description="Daily visits · last 30 days" />
          <div className="p-4">
            <TrendChart data={days} height={200} series={[{ key: "visits", label: "Visits", color: "var(--chart-5)" }]} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Top cities" description="Live listings" />
          <div className="p-4">
            <HBarChart data={byCity} height={200} />
          </div>
        </Card>
        <Card>
          <CardHeader
            title="Recent payments"
            action={
              perms.includes("billing") && (
                <Link to="/payments" className="text-sm font-semibold text-primary hover:underline dark:text-foreground">
                  All
                </Link>
              )
            }
          />
          <ul className="divide-y">
            {(data?.recentPayments ?? []).map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{p.seller}</p>
                  <p className="truncate text-xs text-muted-foreground">{p.description}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold tabular-nums">{formatRupees(p.amount)}</p>
                  <PaymentBadge status={p.status} />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Newest sellers" description="Recently registered owners, developers and brokers" />
          <ul className="divide-y">
            {(data?.newestSellers ?? []).map((x) => (
              <li key={x.id}>
                <Link to={`/sellers?id=${x.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-muted/40">
                  <Identity name={x.name} sub={`${SELLER_TYPE_LABELS[x.type]} · ${x.city}`} className="flex-1" />
                  <span className="text-xs text-muted-foreground">{timeAgo(x.joinedAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardHeader title="Recent admin activity" />
          <ol className="space-y-4 p-5">
            {(data?.recentActivity ?? []).map((a) => (
              <li key={a.id} className="flex gap-3 text-sm">
                <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary/50" />
                <span className="min-w-0">
                  <span className="font-semibold">{a.actor}</span> <span className="text-muted-foreground">{a.action.toLowerCase()}</span>{" "}
                  <span className="font-mono text-xs">{a.target}</span>
                  <span className="block text-xs text-muted-foreground">{timeAgo(a.at)}</span>
                </span>
              </li>
            ))}
          </ol>
        </Card>
      </div>

      {perms.includes("ads") && ads && (
        <Card className="mt-6 flex flex-wrap items-center gap-4 p-5">
          <span className="flex size-11 items-center justify-center rounded-xl bg-brand-soft text-brand">
            <TbSpeakerphone className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{ads.running} ad campaigns running</p>
            <p className="text-sm text-muted-foreground">
              {formatNumber(ads.impressions)} impressions · {formatNumber(ads.clicks)} clicks · top: {ads.top ?? "—"}
            </p>
          </div>
          <Link to="/ads" className={btn.outline}>
            Manage ads
          </Link>
        </Card>
      )}
    </>
  )
}
