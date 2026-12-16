import { useMemo, useState, type FormEvent } from "react"
import { Link, useParams } from "react-router"
import {
  TbArrowLeft,
  TbRosetteDiscountCheck,
  TbBuildings,
  TbCalendar,
  TbStack2,
  TbMapPin,
  TbPlus,
  TbUsers,
} from "react-icons/tb"

import { Modal } from "@/components/modal"
import {
  btn,
  Card,
  CardHeader,
  EmptyState,
  Field,
  INVENTORY_TONE,
  InventoryBadge,
  LeadStatusBadge,
  ListingStatusBadge,
  ListNotice,
  LoadMore,
  PageHeader,
  PropertyImage,
  StatCard,
} from "@/components/shared"
import { toast } from "@/components/ui/toast"
import {
  CATEGORY_LABELS,
  formatArea,
  formatDate,
  formatINR,
  INVENTORY_LABELS,
  STAGE_LABELS,
} from "@/lib/format"
import { compressImage } from "@/lib/image"
import { ApiError, seller, useSeller } from "@/lib/store"
import { toastError } from "@/lib/toast-error"
import type { Category, InventoryStatus, InventoryUnit, Lead, Listing, Project, ProjectCard, ProjectStage } from "@/lib/types"
import { useCursorList, useRecord } from "@/lib/use-cursor-list"
import { cn } from "@/lib/utils"

const STATUSES: InventoryStatus[] = ["available", "blocked", "booked", "sold", "leased"]
const BAR: Record<InventoryStatus, string> = {
  available: "bg-success",
  blocked: "bg-warning",
  booked: "bg-info",
  sold: "bg-primary",
  leased: "bg-navy",
}

/** Units per status, as the server counted them. */
function InventoryBar({ counts }: { counts: Record<InventoryStatus, number> }) {
  const total = STATUSES.reduce((a, st) => a + (counts[st] ?? 0), 0) || 1
  return (
    <div>
      <div className="flex h-2.5 overflow-hidden rounded-full bg-muted">
        {STATUSES.map((st) => {
          const n = counts[st] ?? 0
          return n ? <div key={st} className={BAR[st]} style={{ width: `${(n / total) * 100}%` }} title={`${INVENTORY_LABELS[st]}: ${n}`} /> : null
        })}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {STATUSES.map((st) => (
          <span key={st} className="flex items-center gap-1">
            <span className={cn("size-2 rounded-full", BAR[st])} />
            {INVENTORY_LABELS[st]} <b className="text-foreground">{counts[st] ?? 0}</b>
          </span>
        ))}
      </div>
    </div>
  )
}

export function ProjectsPage() {
  const [adding, setAdding] = useState(false)
  const projects = useCursorList<ProjectCard>("/seller/projects", {}, { topic: "projects", limit: 12, prepend: () => true })

  return (
    <>
      <PageHeader
        title="Projects & inventory"
        description="Group units by project and tower, track availability, and link listings to each project."
        actions={
          <button type="button" className={btn.primary} onClick={() => setAdding(true)}>
            <TbPlus /> Add project
          </button>
        }
      />

      {projects.items.length === 0 && (projects.loading || projects.error) ? (
        <ListNotice list={projects} />
      ) : projects.items.length === 0 ? (
        <EmptyState
          icon={TbStack2}
          title="No projects yet"
          body="Add a project to manage towers, floors and units, and show buyers a dedicated project page."
          action={
            <button type="button" className={btn.primary} onClick={() => setAdding(true)}>
              <TbPlus /> Add your first project
            </button>
          }
        />
      ) : (
        <>
        <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
          {projects.items.map((p) => {
            const avail = p.unitCounts.available ?? 0
            return (
              <Link key={p.id} to={`/projects/${p.id}`} className="group">
                <Card className="overflow-hidden transition group-hover:shadow-lg">
                  <div className="relative">
                    <PropertyImage src={p.image} alt={p.name} className="aspect-[16/8] w-full transition group-hover:scale-[1.02]" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
                    <span className="absolute top-3 left-3 rounded-full bg-white/95 px-2.5 py-0.5 text-xs font-bold text-primary">{STAGE_LABELS[p.stage]}</span>
                    <div className="absolute bottom-3 left-4 text-white">
                      <p className="font-heading text-xl font-bold">{p.name}</p>
                      <p className="flex items-center gap-1 text-sm text-white/80">
                        <TbMapPin className="size-3.5" /> {p.locality}, {p.city}
                      </p>
                    </div>
                  </div>
                  <div className="space-y-4 p-5">
                    <div className="grid grid-cols-3 gap-2 text-center">
                      {[
                        ["Units", p.unitTotal],
                        ["Available", avail],
                        ["Leads", p.leadCount],
                      ].map(([k, v]) => (
                        <div key={k} className="rounded-lg bg-muted/60 py-2">
                          <p className="font-heading text-lg font-bold">{v}</p>
                          <p className="text-xs text-muted-foreground">{k}</p>
                        </div>
                      ))}
                    </div>
                    <InventoryBar counts={p.unitCounts} />
                    <div className="flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <TbRosetteDiscountCheck className="size-3.5 text-success" /> RERA {p.reraId}
                      </span>
                      <span>{p.listingCount} linked listings</span>
                    </div>
                  </div>
                </Card>
              </Link>
            )
          })}
        </div>
        <LoadMore list={projects} />
        </>
      )}

      <ProjectDialog open={adding} onClose={() => setAdding(false)} />
    </>
  )
}

function ProjectDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useSeller()
  const empty = {
    name: "",
    city: s.user?.city || s.meta.cities[0]?.name || "",
    locality: "",
    stage: "new_launch" as ProjectStage,
    reraId: "",
    launchDate: "",
    possessionDate: "",
    landAcres: "",
    towers: "A, B",
    description: "",
    category: "office" as Category,
    image: "",
  }
  const [f, setF] = useState(empty)
  const [err, setErr] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  async function addImage(file: File) {
    setBusy(true)
    try {
      const { url } = await seller.upload(await compressImage(file), "project.jpg", "image")
      setF((x) => ({ ...x, image: url }))
    } catch (error) {
      toastError(error)
    } finally {
      setBusy(false)
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const er: Record<string, string> = {}
    if (f.name.trim().length < 3) er.name = "Enter the project name."
    if (!f.locality.trim()) er.locality = "Enter the locality."
    if (!/^[A-Z0-9/-]{6,}$/i.test(f.reraId)) er.reraId = "Enter the RERA registration number."
    if (!f.possessionDate) er.possessionDate = "Enter the possession date."
    setErr(er)
    if (Object.keys(er).length) return
    setBusy(true)
    try {
      await seller.saveProject({
        id: "",
        name: f.name.trim(),
        category: f.category,
        city: f.city,
        locality: f.locality.trim(),
        stage: f.stage,
        reraId: f.reraId.toUpperCase(),
        launchDate: f.launchDate,
        possessionDate: f.possessionDate,
        landAcres: Number(f.landAcres) || 0,
        towers: f.towers.split(",").map((t) => t.trim()).filter(Boolean),
        image: f.image,
        description: f.description,
      })
      toast.add({ title: "Project added", description: "Add units to start tracking inventory.", type: "success" })
      setF(empty)
      onClose()
    } catch (error) {
      if (error instanceof ApiError && error.fields) setErr(error.fields)
      toastError(error)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Add project" description="Projects are reviewed against the RERA registry before they appear publicly." className="sm:max-w-2xl">
      <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        <Field label="Project name" htmlFor="pn" required error={err.name} className="sm:col-span-2">
          <input id="pn" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className="field" aria-invalid={!!err.name} />
        </Field>
        <Field label="City" htmlFor="pc">
          <select id="pc" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} className="field">
            {s.meta.cities.map((c) => (
              <option key={c.name}>{c.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Locality" htmlFor="pl" required error={err.locality}>
          <input id="pl" list="plocs" value={f.locality} onChange={(e) => setF({ ...f, locality: e.target.value })} className="field" aria-invalid={!!err.locality} />
          <datalist id="plocs">
            {(s.meta.cities.find((c) => c.name === f.city)?.localities ?? []).map((l) => (
              <option key={l} value={l} />
            ))}
          </datalist>
        </Field>
        <Field label="Primary use" htmlFor="pcat">
          <select id="pcat" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as Category })} className="field">
            {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Stage" htmlFor="ps">
          <select id="ps" value={f.stage} onChange={(e) => setF({ ...f, stage: e.target.value as ProjectStage })} className="field">
            {Object.entries(STAGE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
        <Field label="RERA number" htmlFor="pr" required error={err.reraId}>
          <input id="pr" value={f.reraId} onChange={(e) => setF({ ...f, reraId: e.target.value })} className="field" aria-invalid={!!err.reraId} placeholder="P024000xxxxx" />
        </Field>
        <Field label="Land area (acres)" htmlFor="pa">
          <input id="pa" inputMode="decimal" value={f.landAcres} onChange={(e) => setF({ ...f, landAcres: e.target.value.replace(/[^\d.]/g, "") })} className="field" />
        </Field>
        <Field label="Launch date" htmlFor="pld">
          <input id="pld" type="date" value={f.launchDate} onChange={(e) => setF({ ...f, launchDate: e.target.value })} className="field" />
        </Field>
        <Field label="Possession date" htmlFor="ppd" required error={err.possessionDate}>
          <input id="ppd" type="date" value={f.possessionDate} onChange={(e) => setF({ ...f, possessionDate: e.target.value })} className="field" aria-invalid={!!err.possessionDate} />
        </Field>
        <Field label="Towers / blocks" htmlFor="pt" hint="Comma separated, e.g. A, B, C" className="sm:col-span-2">
          <input id="pt" value={f.towers} onChange={(e) => setF({ ...f, towers: e.target.value })} className="field" />
        </Field>
        <Field label="Cover photo" htmlFor="pimg" hint="Optional. JPG, PNG or WebP." className="sm:col-span-2">
          <div className="flex items-center gap-3">
            {f.image && <PropertyImage src={f.image} alt="Cover photo" className="h-14 w-24 shrink-0 rounded-md" />}
            <input
              id="pimg"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={busy}
              onChange={(e) => e.target.files?.[0] && void addImage(e.target.files[0])}
              className="field py-1.5"
            />
          </div>
        </Field>
        <Field label="About the project" htmlFor="pd" className="sm:col-span-2">
          <textarea id="pd" rows={3} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} className="field h-auto py-2" />
        </Field>
        <div className="flex justify-end gap-2 sm:col-span-2">
          <button type="button" className={btn.outline} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" disabled={busy} className={btn.primary}>
            Add project
          </button>
        </div>
      </form>
    </Modal>
  )
}

export function ProjectDetailPage() {
  const { id } = useParams()
  // The full inventory is read for this one project only.
  const record = useRecord<Project>(id ? `/seller/projects/${id}` : null, "projects")
  const project = record.data
  const [tower, setTower] = useState<string>("all")
  const [filter, setFilter] = useState<InventoryStatus | null>(null)
  const [unit, setUnit] = useState<InventoryUnit | null>(null)
  const [adding, setAdding] = useState(false)

  const units = useMemo(() => (project ? project.units.filter((u) => tower === "all" || u.tower === tower) : []), [project, tower])

  if (!project) {
    if (record.loading) return <ListNotice list={{ loading: true, error: null }} />
    return (
      <EmptyState
        icon={TbStack2}
        title="Project not found"
        body="It may have been removed."
        action={
          <Link to="/projects" className={btn.primary}>
            Back to projects
          </Link>
        }
      />
    )
  }

  const available = project.units.filter((u) => u.status === "available")
  const closed = project.units.filter((u) => u.status === "sold" || u.status === "leased" || u.status === "booked").length
  const towers = tower === "all" ? Array.from(new Set([...project.towers, ...project.units.map((u) => u.tower)])) : [tower]

  return (
    <>
      <Link to="/projects" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <TbArrowLeft className="size-4" /> Projects
      </Link>
      <div className="relative mb-6 overflow-hidden rounded-2xl">
        <PropertyImage src={project.image} alt={project.name} className="h-48 w-full sm:h-56" />
        <div className="absolute inset-0 bg-gradient-to-r from-navy/95 via-navy/70 to-transparent" />
        <div className="absolute inset-0 flex flex-col justify-end p-6 text-white sm:p-8">
          <span className="w-fit rounded-full bg-brand px-2.5 py-0.5 text-xs font-bold">{STAGE_LABELS[project.stage]}</span>
          <h1 className="mt-2 text-2xl font-bold sm:text-3xl">{project.name}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-white/80">
            <span className="flex items-center gap-1">
              <TbMapPin className="size-4" /> {project.locality}, {project.city}
            </span>
            <span className="flex items-center gap-1">
              <TbRosetteDiscountCheck className="size-4" /> RERA {project.reraId}
            </span>
            <span className="flex items-center gap-1">
              <TbCalendar className="size-4" /> Possession {formatDate(project.possessionDate, { month: "short", year: "numeric" })}
            </span>
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard label="Total units" value={project.units.length} icon={TbBuildings} hint={`${project.towers.length} towers · ${project.landAcres} acres`} />
        <StatCard label="Available" value={available.length} icon={TbStack2} tone="success" hint={formatArea(available.reduce((a, u) => a + u.areaSqft, 0))} />
        <StatCard label="Booked / sold / leased" value={`${Math.round((closed / Math.max(1, project.units.length)) * 100)}%`} icon={TbRosetteDiscountCheck} tone="info" hint={`${closed} units`} />
        <StatCard label="Unsold inventory value" value={formatINR(available.reduce((a, u) => a + u.price, 0))} icon={TbUsers} tone="brand" hint={`${project.leadCount} leads on this project`} />
      </div>

      <Card className="mt-6">
        <CardHeader
          title="Inventory"
          description="Click a unit to update its status. Click a legend item to highlight."
          action={
            <button type="button" className={cn(btn.primary, btn.sm)} onClick={() => setAdding(true)}>
              <TbPlus /> Add units
            </button>
          }
        />
        <div className="flex flex-wrap items-center gap-2 border-b px-5 py-3">
          <div className="flex rounded-lg border p-0.5">
            {["all", ...project.towers].map((t) => (
              <button key={t} type="button" onClick={() => setTower(t)} className={cn("rounded-md px-3 py-1 text-sm font-medium", tower === t ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
                {t === "all" ? "All towers" : `Tower ${t}`}
              </button>
            ))}
          </div>
          <div className="ml-auto flex flex-wrap gap-1.5">
            {STATUSES.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilter(filter === st ? null : st)}
                aria-pressed={filter === st}
                className={cn("rounded-full border px-2.5 py-0.5 text-xs font-semibold transition", INVENTORY_TONE[st], filter && filter !== st && "opacity-40")}
              >
                {INVENTORY_LABELS[st]} · {units.filter((u) => u.status === st).length}
              </button>
            ))}
          </div>
        </div>

        {project.units.length === 0 ? (
          <div className="p-5">
            <EmptyState icon={TbStack2} title="No units yet" body="Add units floor by floor to start tracking availability." action={<button type="button" className={btn.primary} onClick={() => setAdding(true)}>Add units</button>} />
          </div>
        ) : (
          <div className="space-y-6 overflow-x-auto p-5">
            {towers.map((t) => {
              const tu = project.units.filter((u) => u.tower === t)
              const floors = Array.from(new Set(tu.map((u) => u.floor))).sort((a, b) => b - a)
              if (!tu.length) return null
              return (
                <div key={t}>
                  <p className="mb-2 text-sm font-semibold">Tower {t}</p>
                  <div className="space-y-1.5">
                    {floors.map((fl) => (
                      <div key={fl} className="flex items-center gap-2">
                        <span className="w-12 shrink-0 text-right text-xs text-muted-foreground">Fl {fl}</span>
                        <div className="flex gap-1.5">
                          {tu
                            .filter((u) => u.floor === fl)
                            .sort((a, b) => a.unitNo.localeCompare(b.unitNo))
                            .map((u) => (
                              <button
                                key={u.id}
                                type="button"
                                onClick={() => setUnit(u)}
                                title={`${t}-${u.unitNo} · ${formatArea(u.areaSqft)} · ${INVENTORY_LABELS[u.status]}`}
                                className={cn(
                                  "flex h-11 w-16 flex-col items-center justify-center rounded-md border text-[0.7rem] leading-tight font-semibold transition hover:scale-105 hover:shadow",
                                  INVENTORY_TONE[u.status],
                                  filter && filter !== u.status && "opacity-20"
                                )}
                              >
                                {u.unitNo}
                                <span className="font-normal opacity-80">{(u.areaSqft / 1000).toFixed(1)}k</span>
                              </button>
                            ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Card>

      <ProjectLinks project={project} />

      <UnitDialog project={project} unit={unit} onClose={() => setUnit(null)} />
      <AddUnitsDialog project={project} open={adding} onClose={() => setAdding(false)} />
    </>
  )
}

/** Listings linked to the project and its leads, paged from the server. */
function ProjectLinks({ project }: { project: Project }) {
  const listings = useCursorList<Listing>("/seller/listings", { projectId: project.id }, { topic: "listings", limit: 10, keep: (l) => l.projectId === project.id })
  const leads = useCursorList<Lead>("/seller/leads", { projectId: project.id }, { topic: "leads", limit: 6 })
  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader
          title="Linked listings"
          description={`${project.listingCount} listings`}
          action={
            <Link to="/listings/new" className="text-sm font-semibold text-primary hover:underline dark:text-foreground">
              Post a unit
            </Link>
          }
        />
        <ul className="divide-y">
          {listings.items.map((l) => (
            <li key={l.id}>
              <Link to={`/listings/${l.id}/edit`} className="flex items-center gap-3 px-5 py-3 hover:bg-muted/50">
                <PropertyImage src={l.images[0]} alt="" className="size-12 shrink-0 rounded-lg" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{l.title}</span>
                  <span className="text-xs text-muted-foreground">
                    {formatArea(l.areaSqft)} · {l.stats.enquiries} enquiries
                  </span>
                </span>
                <ListingStatusBadge status={l.status} />
              </Link>
            </li>
          ))}
          {!listings.items.length && !listings.loading && <li className="px-5 py-6 text-center text-sm text-muted-foreground">No listings linked to this project yet.</li>}
        </ul>
        <LoadMore list={listings} className="border-t" />
      </Card>
      <Card>
        <CardHeader title="Project leads" description={`${project.leadCount} buyers interested`} />
        <ul className="divide-y">
          {leads.items.map((l) => (
            <li key={l.id}>
              <Link to={`/leads?lead=${l.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-muted/50">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{l.name}</span>
                  <span className="text-xs text-muted-foreground">{l.company ?? l.code}</span>
                </span>
                <LeadStatusBadge status={l.status} />
              </Link>
            </li>
          ))}
          {!leads.items.length && !leads.loading && <li className="px-5 py-6 text-center text-sm text-muted-foreground">No leads yet.</li>}
        </ul>
        <LoadMore list={leads} className="border-t" />
      </Card>
    </div>
  )
}

function UnitDialog({ project, unit, onClose }: { project: Project; unit: InventoryUnit | null; onClose: () => void }) {
  const live = unit ? project.units.find((u) => u.id === unit.id) ?? unit : null
  return (
    <Modal open={!!unit} onClose={onClose} title={live ? `Unit ${live.tower}-${live.unitNo}` : ""} description={`${project.name} · Floor ${live?.floor}`}>
      {live && (
        <div className="space-y-5">
          <dl className="grid grid-cols-2 gap-3 rounded-xl border p-4 text-sm">
            <div>
              <dt className="text-xs text-muted-foreground">Type</dt>
              <dd className="font-medium">{CATEGORY_LABELS[live.category]}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Area</dt>
              <dd className="font-medium">{formatArea(live.areaSqft)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Price</dt>
              <dd className="font-medium">{formatINR(live.price)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Status</dt>
              <dd>
                <InventoryBadge status={live.status} />
              </dd>
            </div>
          </dl>
          <div>
            <p className="mb-2 text-sm font-medium">Change status</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {STATUSES.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={async () => {
                    try {
                      await seller.setUnitStatus(project.id, live.id, st)
                      toast.add({ title: `Unit ${live.tower}-${live.unitNo} marked ${INVENTORY_LABELS[st].toLowerCase()}`, type: "success", timeout: 2000 })
                    } catch (error) {
                      toastError(error)
                    }
                  }}
                  className={cn("rounded-lg border-2 px-3 py-2 text-sm font-semibold transition", live.status === st ? "border-primary" : "border-transparent", INVENTORY_TONE[st])}
                >
                  {INVENTORY_LABELS[st]}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}

function AddUnitsDialog({ project, open, onClose }: { project: Project; open: boolean; onClose: () => void }) {
  const [f, setF] = useState({ tower: project.towers[0] ?? "A", from: "1", to: "5", perFloor: "4", area: "2500", rate: "9500", category: "office" as Category })
  const floors = Math.max(0, Number(f.to) - Number(f.from) + 1)
  const total = floors * Number(f.perFloor || 0)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!total) return
    if (total > 500) return toast.add({ title: "Add at most 500 units at a time", type: "warning" })
    if (!Number(f.area)) return toast.add({ title: "Enter the area per unit", type: "warning" })
    const units: Omit<InventoryUnit, "id" | "status">[] = []
    for (let fl = Number(f.from); fl <= Number(f.to); fl++) {
      for (let u = 1; u <= Number(f.perFloor); u++) {
        const unitNo = `${fl}${String(u).padStart(2, "0")}`
        if (project.units.some((x) => x.tower === f.tower && x.unitNo === unitNo)) continue
        units.push({ tower: f.tower, floor: fl, unitNo, category: f.category, areaSqft: Number(f.area), price: Number(f.area) * Number(f.rate) })
      }
    }
    if (!units.length) return toast.add({ title: "Those units already exist", type: "info" })
    setBusy(true)
    try {
      await seller.addUnits(project.id, units)
      toast.add({ title: `${units.length} units added to Tower ${f.tower}`, description: units.length < total ? "Existing unit numbers were skipped." : undefined, type: "success" })
      onClose()
    } catch (error) {
      toastError(error)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Add units" description="Create a block of identical units. Edit individual units afterwards.">
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Tower" htmlFor="ut">
          <select id="ut" value={f.tower} onChange={(e) => setF({ ...f, tower: e.target.value })} className="field">
            {(project.towers.length ? project.towers : ["A"]).map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </Field>
        <Field label="Unit type" htmlFor="uc">
          <select id="uc" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as Category })} className="field">
            {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
        <Field label="From floor" htmlFor="uf">
          <input id="uf" inputMode="numeric" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value.replace(/\D/g, "") })} className="field" />
        </Field>
        <Field label="To floor" htmlFor="uto">
          <input id="uto" inputMode="numeric" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value.replace(/\D/g, "") })} className="field" />
        </Field>
        <Field label="Units per floor" htmlFor="up">
          <input id="up" inputMode="numeric" value={f.perFloor} onChange={(e) => setF({ ...f, perFloor: e.target.value.replace(/\D/g, "") })} className="field" />
        </Field>
        <Field label="Area per unit (sq.ft)" htmlFor="ua">
          <input id="ua" inputMode="numeric" value={f.area} onChange={(e) => setF({ ...f, area: e.target.value.replace(/\D/g, "") })} className="field" />
        </Field>
        <Field label="Rate (₹/sq.ft)" htmlFor="ur" hint={Number(f.area) && Number(f.rate) ? `${formatINR(Number(f.area) * Number(f.rate))} per unit` : undefined}>
          <input id="ur" inputMode="numeric" value={f.rate} onChange={(e) => setF({ ...f, rate: e.target.value.replace(/\D/g, "") })} className="field" />
        </Field>
        <div className="flex items-end">
          <p className="rounded-lg bg-muted px-3 py-2.5 text-sm">
            <b>{total}</b> units across <b>{floors}</b> floors
          </p>
        </div>
        <div className="flex justify-end gap-2 sm:col-span-2">
          <button type="button" className={btn.outline} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={btn.primary} disabled={!total || busy}>
            Add {total} units
          </button>
        </div>
      </form>
    </Modal>
  )
}
