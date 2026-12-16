import { Link } from "react-router"
import {
  TbAlertTriangle,
  TbArrowRight,
  TbBuildings,
  TbCalendarCheck,
  TbClock,
  TbEye,
  TbFilePencil,
  TbPhoneCall,
  TbPlus,
  TbRocket,
  TbShieldCheck,
  TbSparkles,
  TbUsers,
} from "react-icons/tb"

import { Legend, TrendChart } from "@/components/charts"
import {
  btn,
  Card,
  CardHeader,
  EmptyState,
  LeadStatusBadge,
  PageHeader,
  PriorityBadge,
  Progress,
  PropertyImage,
  StatCard,
  VisitStatusBadge,
} from "@/components/shared"
import {
  daysUntil,
  formatDate,
  formatNumber,
  formatPrice,
  isBefore,
  LEAD_STATUS_LABELS,
  timeAgo,
} from "@/lib/format"
import { activeListingCount, currentPlan, useSeller } from "@/lib/store"
import type { Lead, LeadStatus, Listing, SiteVisit } from "@/lib/types"
import { useAnalytics } from "@/lib/use-analytics"
import { useCursorList } from "@/lib/use-cursor-list"
import { cn } from "@/lib/utils"

const SERIES = [
  { key: "views", label: "Listing views", color: "var(--chart-2)" },
  { key: "enquiries", label: "Enquiries", color: "var(--chart-1)" },
]

const FUNNEL: LeadStatus[] = ["new", "contacted", "qualified", "site_visit_scheduled", "negotiation", "converted"]

/** What the listings `attention` filter returns: rejected, expired, drafts, and live ones expiring within a week. */
const needsAttention = (l: Listing) =>
  l.status === "rejected" || l.status === "expired" || l.status === "draft" || (l.status === "published" && !!l.expiresAt && daysUntil(l.expiresAt) <= 7)

export function DashboardPage() {
  const s = useSeller()
  const user = s.user!
  const plan = currentPlan(s)
  const { overview } = s
  const live = overview.listings.byStatus.published
  const hasData = overview.listings.total > 0
  const daily = useAnalytics(30).series
  const series = daily.slice(-14)
  const views30 = daily.reduce((a, d) => a + d.views, 0)
  const newLeads = overview.leads.newThisWeek
  const leadTotal = overview.leads.total
  const next = overview.visits.next

  // Short lists for the cards, each a first page from the server; the counts come from the overview.
  const recentLeads = useCursorList<Lead>("/seller/leads", {}, { topic: "leads", limit: 5, prepend: () => true }).items.slice(0, 5)
  const followUps = useCursorList<Lead>("/seller/leads", { sort: "followUp" }, { topic: "leads", limit: 3, keep: (l) => Boolean(l.followUp && !l.followUp.done) }).items
  const upcoming = useCursorList<SiteVisit>("/seller/site-visits", { when: "upcoming" }, { topic: "visits", limit: 3, keep: (v) => ["requested", "confirmed", "rescheduled"].includes(v.status) }).items
  const attentionList = useCursorList<Listing>("/seller/listings", { attention: true }, { topic: "listings", limit: 4, keep: needsAttention }).items
  const top = useCursorList<Listing>("/seller/listings", { status: "published", sort: "enquiries" }, { topic: "listings", limit: 3, keep: (l) => l.status === "published" }).items

  const attention = attentionList.map((l) =>
    l.status === "rejected"
      ? { l, tone: "destructive", text: "Rejected: fix and resubmit", cta: "Fix now", to: `/listings/${l.id}/edit` }
      : l.status === "expired"
        ? { l, tone: "brand", text: "Expired: renew to get leads again", cta: "Renew", to: "/listings?status=expired" }
        : l.status === "published"
          ? { l, tone: "warning", text: `Expires in ${daysUntil(l.expiresAt!)} days`, cta: "Renew", to: "/listings" }
          : { l, tone: "muted", text: "Draft: finish and submit", cta: "Continue", to: `/listings/${l.id}/edit` }
  )
  const hour = new Date().getHours()
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"
  const docsDone = user.documents.filter((d) => d.status === "verified" || d.status === "pending").length

  return (
    <>
      <PageHeader
        eyebrow={new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
        title={`${greeting}, ${user.name.split(" ")[0]}`}
        description={hasData ? `Here's how your ${live} live listings are doing.` : "Let's get your first property in front of buyers."}
        actions={
          <>
            <Link to="/leads" className={btn.outline}>
              <TbUsers /> View leads
            </Link>
            <Link to="/listings/new" className={btn.brand}>
              <TbPlus /> Post property
            </Link>
          </>
        }
      />

      {user.verification !== "verified" && (
        <div className="mb-6 flex flex-col gap-4 rounded-xl border border-brand/30 bg-brand-soft p-4 sm:flex-row sm:items-center">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
            <TbShieldCheck className="size-5" />
          </span>
          <div className="flex-1">
            <p className="font-semibold">
              {user.verification === "pending" ? "Verification in progress" : "Get the Verified Seller badge"}
            </p>
            <p className="text-sm text-muted-foreground">
              Verified sellers get up to 2× more enquiries. Upload PAN, GST{user.sellerType !== "owner" && " and RERA"} documents. ({docsDone} submitted)
            </p>
          </div>
          <Link to="/profile?tab=verification" className={btn.primary}>
            {user.verification === "pending" ? "View status" : "Start verification"}
          </Link>
        </div>
      )}

      {!hasData ? (
        <Onboarding sellerType={user.sellerType} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <StatCard label="Live listings" value={live} icon={TbBuildings} hint={`${activeListingCount(s)}/${plan.listings} plan slots used`} />
            <StatCard label="Views · 30 days" value={formatNumber(views30)} icon={TbEye} hint="All listings" tone="info" />
            <StatCard label="New leads · 7 days" value={newLeads} icon={TbUsers} hint="Received this week" tone="brand" />
            <StatCard label="Upcoming site visits" value={overview.visits.upcoming} icon={TbCalendarCheck} hint={next ? `Next ${formatDate(next.date, { day: "numeric", month: "short" })}, ${next.slot}` : "None scheduled"} tone="success" />
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-3">
            <Card className="xl:col-span-2">
              <CardHeader
                title="Listing performance"
                description="All live listings · last 14 days"
                action={
                  <Link to="/analytics" className="text-sm font-semibold text-primary hover:underline dark:text-foreground">
                    Full report
                  </Link>
                }
              />
              <div className="p-5">
                <Legend series={SERIES} />
                <div className="mt-3">
                  <TrendChart data={series} series={SERIES} rightKey="enquiries" />
                </div>
              </div>
            </Card>

            <Card>
              <CardHeader title="Lead pipeline" description={`${leadTotal} leads in total`} />
              <div className="space-y-3 p-5">
                {FUNNEL.map((st) => {
                  const n = overview.leads.byStatus[st] ?? 0
                  const max = Math.max(1, ...FUNNEL.map((x) => overview.leads.byStatus[x] ?? 0))
                  return (
                    <Link key={st} to={`/leads?status=${st}`} className="group block">
                      <div className="mb-1 flex justify-between text-sm">
                        <span className="text-muted-foreground group-hover:text-foreground">{LEAD_STATUS_LABELS[st]}</span>
                        <span className="font-semibold tabular-nums">{n}</span>
                      </div>
                      <Progress value={(n / max) * 100} tone={st === "converted" ? "success" : st === "new" ? "brand" : "primary"} />
                    </Link>
                  )
                })}
                <div className="mt-2 flex items-center justify-between rounded-lg bg-success-soft px-3 py-2 text-sm">
                  <span className="text-success">Conversion rate</span>
                  <span className="font-bold text-success">
                    {Math.round((overview.leads.byStatus.converted / Math.max(1, leadTotal)) * 100)}%
                  </span>
                </div>
              </div>
            </Card>
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-3">
            <Card className="xl:col-span-2">
              <CardHeader
                title="Recent leads"
                description="Respond within an hour to double your chance of a site visit"
                action={
                  <Link to="/leads" className="text-sm font-semibold text-primary hover:underline dark:text-foreground">
                    All leads
                  </Link>
                }
              />
              <ul className="divide-y">
                {recentLeads.map((lead) => {
                    return (
                      <li key={lead.id}>
                        <Link to={`/leads?lead=${lead.id}`} className="flex items-center gap-4 px-5 py-3.5 hover:bg-muted/50">
                          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/8 text-sm font-bold text-primary dark:text-foreground">
                            {lead.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="flex items-center gap-2 truncate font-semibold">
                              {lead.name}
                              {lead.status === "new" && <span className="rounded bg-brand px-1.5 text-[0.6rem] font-bold text-white uppercase">New</span>}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {lead.listingTitle ?? lead.projectName ?? "General enquiry"} · {timeAgo(lead.createdAt)}
                            </p>
                          </div>
                          <div className="hidden flex-col items-end gap-1 sm:flex">
                            <LeadStatusBadge status={lead.status} />
                            <PriorityBadge priority={lead.priority} />
                          </div>
                        </Link>
                      </li>
                    )
                  })}
              </ul>
            </Card>

            <div className="space-y-6">
              <Card>
                <CardHeader title="Today's agenda" description="Follow-ups and site visits" />
                <ul className="divide-y">
                  {followUps.slice(0, 3).map((l) => {
                    const overdue = isBefore(l.followUp!.at)
                    return (
                      <li key={l.id}>
                        <Link to={`/leads?lead=${l.id}`} className="flex gap-3 px-5 py-3 hover:bg-muted/50">
                          <span className={cn("mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg", overdue ? "bg-destructive/10 text-destructive" : "bg-info-soft text-info")}>
                            <TbPhoneCall className="size-4" />
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold">{l.followUp!.note}</span>
                            <span className={cn("text-xs", overdue ? "font-semibold text-destructive" : "text-muted-foreground")}>
                              {l.name} · {overdue ? "Overdue" : "Due"} {timeAgo(l.followUp!.at)}
                            </span>
                          </span>
                        </Link>
                      </li>
                    )
                  })}
                  {upcoming.slice(0, 3).map((v) => {
                    return (
                      <li key={v.id}>
                        <Link to="/site-visits" className="flex gap-3 px-5 py-3 hover:bg-muted/50">
                          <span className="mt-0.5 flex size-8 shrink-0 flex-col items-center justify-center rounded-lg bg-success-soft text-success">
                            <span className="text-[0.6rem] leading-none font-bold uppercase">{formatDate(v.date, { month: "short" })}</span>
                            <span className="text-xs leading-none font-bold">{new Date(v.date).getDate()}</span>
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold">Site visit · {v.leadName}</span>
                            <span className="text-xs text-muted-foreground">
                              {v.slot} · {v.mode === "video" ? "Video tour" : "In person"}
                            </span>
                          </span>
                          <VisitStatusBadge status={v.status} />
                        </Link>
                      </li>
                    )
                  })}
                  {followUps.length + upcoming.length === 0 && (
                    <li className="flex items-center gap-2 px-5 py-6 text-sm text-muted-foreground">
                      <TbClock className="size-4" /> Nothing scheduled. You're all caught up.
                    </li>
                  )}
                </ul>
              </Card>

              {attention.length > 0 && (
                <Card>
                  <CardHeader title="Needs your attention" description={`${Math.max(overview.listings.attention, attention.length)} listings`} />
                  <ul className="divide-y">
                    {attention.slice(0, 4).map(({ l, tone, text, cta, to }) => (
                      <li key={l.id} className="flex items-center gap-3 px-5 py-3">
                        <span
                          className={cn(
                            "flex size-8 shrink-0 items-center justify-center rounded-lg",
                            tone === "destructive" && "bg-destructive/10 text-destructive",
                            tone === "brand" && "bg-brand-soft text-brand",
                            tone === "warning" && "bg-warning-soft text-warning",
                            tone === "muted" && "bg-muted text-muted-foreground"
                          )}
                        >
                          {tone === "muted" ? <TbFilePencil className="size-4" /> : <TbAlertTriangle className="size-4" />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">{l.title}</span>
                          <span className="text-xs text-muted-foreground">{text}</span>
                        </span>
                        <Link to={to} className={cn(btn.outline, btn.sm)}>
                          {cta}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
            </div>
          </div>

          <Card className="mt-6">
            <CardHeader
              title="Top performing listings"
              description="Ranked by enquiries"
              action={
                <Link to="/listings" className="text-sm font-semibold text-primary hover:underline dark:text-foreground">
                  Manage listings
                </Link>
              }
            />
            <div className="grid gap-4 p-5 md:grid-cols-3">
              {top.map((l) => (
                <div key={l.id} className="overflow-hidden rounded-xl border">
                  <div className="relative">
                    <PropertyImage src={l.images[0]} alt={l.title} className="aspect-[16/9] w-full" />
                    {l.promotion && (
                      <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-brand px-2 py-0.5 text-[0.65rem] font-bold text-white uppercase">
                        <TbSparkles className="size-3" /> {l.promotion.type}
                      </span>
                    )}
                  </div>
                  <div className="p-4">
                    <p className="truncate font-semibold">{l.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {formatPrice(l)} · {l.locality}
                    </p>
                    <dl className="mt-3 grid grid-cols-3 gap-2 border-t pt-3 text-center">
                      {[
                        ["Views", l.stats.views],
                        ["Contacts", l.stats.contactViews],
                        ["Enquiries", l.stats.enquiries],
                      ].map(([k, v]) => (
                        <div key={k}>
                          <dd className="font-heading font-bold tabular-nums">{formatNumber(v as number)}</dd>
                          <dt className="text-[0.7rem] text-muted-foreground">{k}</dt>
                        </div>
                      ))}
                    </dl>
                  </div>
                </div>
              ))}
              {top.length === 0 && (
                <p className="col-span-full py-6 text-center text-sm text-muted-foreground">No live listings yet.</p>
              )}
            </div>
          </Card>

          {plan.id !== "enterprise" && (
            <div className="mt-6 flex flex-col items-start gap-4 overflow-hidden rounded-xl bg-gradient-to-r from-navy to-primary p-6 text-white sm:flex-row sm:items-center">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-white/10">
                <TbRocket className="size-6 text-brand" />
              </span>
              <div className="flex-1">
                <p className="font-heading text-lg font-bold">Boost a listing to the top of search</p>
                <p className="text-sm text-white/70">
                  Featured and Premium listings get up to 6× more views. You have {Math.max(0, plan.featuredCredits - s.subscription.featuredUsed)} boost credits left.
                </p>
              </div>
              <Link to="/subscription?tab=boosts" className={cn(btn.brand, "bg-brand")}>
                Boost a listing <TbArrowRight />
              </Link>
            </div>
          )}
        </>
      )}
    </>
  )
}

function Onboarding({ sellerType }: { sellerType: string }) {
  const steps = [
    { title: "Post your first property", body: "Takes about 5 minutes. Add photos for 3× more responses.", to: "/listings/new", cta: "Post property", icon: TbBuildings },
    { title: "Verify your account", body: "Upload PAN and GST to earn the Verified Seller badge.", to: "/profile?tab=verification", cta: "Upload documents", icon: TbShieldCheck },
    ...(sellerType !== "owner"
      ? [{ title: "Add a project", body: "Track inventory by tower and floor, and link listings to it.", to: "/projects", cta: "Add project", icon: TbCalendarCheck }]
      : []),
    { title: "Pick a plan", body: "Start free with 2 listings or upgrade for more reach.", to: "/subscription", cta: "Compare plans", icon: TbRocket },
  ]
  return (
    <>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {steps.map((st, i) => (
          <Card key={st.title} className="flex flex-col p-5">
            <div className="flex items-center justify-between">
              <span className="flex size-10 items-center justify-center rounded-xl bg-primary/8 text-primary dark:text-foreground">
                <st.icon className="size-5" />
              </span>
              <span className="text-xs font-bold text-muted-foreground">STEP {i + 1}</span>
            </div>
            <p className="mt-4 font-semibold">{st.title}</p>
            <p className="mt-1 flex-1 text-sm text-muted-foreground">{st.body}</p>
            <Link to={st.to} className={cn(i === 0 ? btn.brand : btn.outline, "mt-4")}>
              {st.cta}
            </Link>
          </Card>
        ))}
      </div>
      <EmptyState
        className="mt-6"
        icon={TbUsers}
        title="Your leads will show up here"
        body="Every enquiry, callback request and site visit request from buyers lands in your lead inbox with their verified phone number."
      />
    </>
  )
}
