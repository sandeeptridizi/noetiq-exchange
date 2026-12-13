import { useMemo, useState } from "react"
import { Link, useSearchParams } from "react-router"
import { TbBan, TbDownload, TbMail, TbPlayerPause, TbPhone, TbPlayerPlay } from "react-icons/tb"

import { ActionMenu } from "@/components/action-menu"
import { AccountBadge, LeadBadge } from "@/components/badges"
import { Drawer } from "@/components/modal"
import { btn, Card, DL, FilterSelect, Identity, MiniStat, PageHeader, Pagination, SearchInput, SectionTitle, Table, TableEmpty, Tabs, Toolbar, usePaged } from "@/components/shared"
import { toast } from "@/components/ui/toast"
import { ACCOUNT_STATUS_LABELS, BUYER_TYPE_LABELS, downloadCsv, formatDate, formatPhone, msSince, timeAgo, refOf } from "@/lib/format"
import { admin, byId, useAdmin } from "@/lib/store"
import type { AccountStatus, Buyer, BuyerType } from "@/lib/types"
import { cn } from "@/lib/utils"

export function BuyersPage() {
  const s = useAdmin()
  const [params, setParams] = useSearchParams()
  const [type, setType] = useState<"all" | BuyerType>("all")
  const [status, setStatus] = useState<"all" | AccountStatus>("all")
  const [city, setCity] = useState("all")
  const [q, setQ] = useState("")
  const open = byId(s.buyers, params.get("id") ?? undefined)

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase()
    return s.buyers
      .filter((x) => type === "all" || x.type === type)
      .filter((x) => status === "all" || x.status === status)
      .filter((x) => city === "all" || x.city === city)
      .filter((x) => !term || [x.name, x.id, x.email, x.phone, x.company ?? ""].some((v) => v.toLowerCase().includes(term)))
      .sort((a, b) => b.joinedAt.localeCompare(a.joinedAt))
  }, [s.buyers, type, status, city, q])
  const paged = usePaged(rows, 12)

  const setOpen = (id: string | null) => {
    const next = new URLSearchParams(params)
    if (id) next.set("id", id)
    else next.delete("id")
    setParams(next, { replace: true })
  }

  const setStatusOf = (b: Buyer, st: AccountStatus) => {
    admin.setBuyerStatus(b.id, st)
    toast.add({ title: `${b.name} ${st === "active" ? "reactivated" : st}`, type: st === "active" ? "success" : "info", timeout: 2000 })
  }

  return (
    <>
      <PageHeader
        title="Buyers"
        description="Individuals, investors and corporates searching for commercial property."
        actions={
          <button
            type="button"
            className={btn.outline}
            onClick={() =>
              downloadCsv("buyers.csv", [
                ["ID", "Name", "Type", "Company", "Email", "Phone", "City", "Enquiries", "Shortlisted", "Status", "Joined"],
                ...rows.map((x) => [x.id, x.name, x.type, x.company ?? "", x.email, x.phone, x.city, x.enquiries, x.shortlisted, x.status, formatDate(x.joinedAt)]),
              ])
            }
          >
            <TbDownload />
            Export
          </button>
        }
      />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MiniStat label="Buyers" value={s.buyers.length} />
        <MiniStat label="Active this week" value={s.buyers.filter((b) => msSince(b.lastLoginAt) < 7 * 86_400_000).length} />
        <MiniStat label="Total enquiries" value={s.buyers.reduce((a, b) => a + b.enquiries, 0)} />
        <MiniStat label="Site visits" value={s.buyers.reduce((a, b) => a + b.siteVisits, 0)} />
      </div>
      <Card>
        <Tabs
          className="px-3 pt-3"
          value={type}
          onChange={setType}
          items={[
            { value: "all", label: "All buyers", count: s.buyers.length },
            ...(["individual", "investor", "corporate"] as const).map((t) => ({ value: t, label: BUYER_TYPE_LABELS[t], count: s.buyers.filter((x) => x.type === t).length })),
          ]}
        />
        <Toolbar>
          <SearchInput value={q} onChange={setQ} placeholder="Search name, email, phone, ID" />
          <FilterSelect label="Status" value={status} onChange={setStatus} options={[{ value: "all", label: "Any status" }, ...Object.entries(ACCOUNT_STATUS_LABELS).map(([v, l]) => ({ value: v as AccountStatus, label: l }))]} />
          <FilterSelect label="City" value={city} onChange={setCity} options={[{ value: "all", label: "All cities" }, ...s.cities.map((x) => x.name).map((c) => ({ value: c, label: c }))]} />
        </Toolbar>
        <Table
          head={
            <>
              <th>Buyer</th>
              <th>Type</th>
              <th>City</th>
              <th>Enquiries</th>
              <th>Shortlisted</th>
              <th>Saved searches</th>
              <th>Status</th>
              <th>Last active</th>
              <th className="w-10" />
            </>
          }
        >
          {paged.slice.map((b) => (
            <tr key={b.id} className="cursor-pointer hover:bg-muted/40" onClick={() => setOpen(b.id)}>
              <td className="min-w-56">
                <Identity name={b.name} sub={`${refOf(b)} · ${b.email}`} />
              </td>
              <td className="whitespace-nowrap">
                {BUYER_TYPE_LABELS[b.type]}
                {b.company && <span className="block text-xs text-muted-foreground">{b.company}</span>}
              </td>
              <td>{b.city}</td>
              <td className="tabular-nums">{b.enquiries}</td>
              <td className="tabular-nums">{b.shortlisted}</td>
              <td className="tabular-nums">{b.savedSearches}</td>
              <td>
                <AccountBadge status={b.status} />
              </td>
              <td className="text-xs whitespace-nowrap text-muted-foreground">{timeAgo(b.lastLoginAt)}</td>
              <td onClick={(e) => e.stopPropagation()}>
                <ActionMenu
                  actions={
                    b.status === "active"
                      ? [
                          { label: "Suspend", icon: TbPlayerPause, onSelect: () => setStatusOf(b, "suspended"), danger: true },
                          { label: "Block", icon: TbBan, onSelect: () => setStatusOf(b, "blocked"), danger: true },
                        ]
                      : [{ label: "Reactivate", icon: TbPlayerPlay, onSelect: () => setStatusOf(b, "active") }]
                  }
                />
              </td>
            </tr>
          ))}
          {paged.slice.length === 0 && <TableEmpty cols={9} />}
        </Table>
        <Pagination paged={paged} />
      </Card>

      {open && (
        <Drawer
          open
          onClose={() => setOpen(null)}
          title={open.name}
          description={
            <span className="flex items-center gap-2">
              {BUYER_TYPE_LABELS[open.type]} · <span className="font-mono">{refOf(open)}</span> <AccountBadge status={open.status} />
            </span>
          }
          footer={
            open.status === "active" ? (
              <>
                <button type="button" className={cn(btn.outline, "flex-1")} onClick={() => setStatusOf(open, "suspended")}>
                  <TbPlayerPause />
                  Suspend
                </button>
                <button type="button" className={cn(btn.outline, "flex-1 text-destructive")} onClick={() => setStatusOf(open, "blocked")}>
                  <TbBan />
                  Block
                </button>
              </>
            ) : (
              <button type="button" className={cn(btn.primary, "flex-1")} onClick={() => setStatusOf(open, "active")}>
                <TbPlayerPlay />
                Reactivate
              </button>
            )
          }
        >
          <BuyerDetail b={open} />
        </Drawer>
      )}
    </>
  )
}

function BuyerDetail({ b }: { b: Buyer }) {
  const s = useAdmin()
  const leads = s.leads.filter((l) => l.buyerId === b.id || l.phone === b.phone)
  return (
    <div className="space-y-6 p-6">
      <div className="grid grid-cols-4 gap-2">
        <MiniStat label="Enquiries" value={b.enquiries} />
        <MiniStat label="Shortlist" value={b.shortlisted} />
        <MiniStat label="Searches" value={b.savedSearches} />
        <MiniStat label="Visits" value={b.siteVisits} />
      </div>
      <div>
        <SectionTitle>Profile</SectionTitle>
        <DL
          items={[
            [
              "Email",
              <a key="e" href={`mailto:${b.email}`} className="inline-flex items-center gap-1 hover:underline">
                <TbMail className="size-3.5" />
                {b.email}
              </a>,
            ],
            [
              "Phone",
              <a key="p" href={`tel:+91${b.phone}`} className="inline-flex items-center gap-1 hover:underline">
                <TbPhone className="size-3.5" />
                {formatPhone(b.phone)}
              </a>,
            ],
            ["Company", b.company ?? "—"],
            ["City", b.city],
            ["Joined", formatDate(b.joinedAt)],
            ["Last active", timeAgo(b.lastLoginAt)],
          ]}
        />
      </div>
      <div>
        <SectionTitle>Enquiry history</SectionTitle>
        <ul className="divide-y rounded-lg border">
          {leads.map((l) => (
            <li key={l.id}>
              <Link to={`/leads?id=${l.id}`} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm hover:bg-muted/40">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{byId(s.listings, l.listingId)?.title}</span>
                  <span className="text-xs text-muted-foreground">
                    <span className="font-mono">{refOf(l)}</span> · {timeAgo(l.createdAt)}
                  </span>
                </span>
                <LeadBadge status={l.status} />
              </Link>
            </li>
          ))}
          {leads.length === 0 && <li className="px-3.5 py-6 text-center text-sm text-muted-foreground">No enquiries linked to this account yet.</li>}
        </ul>
      </div>
    </div>
  )
}
