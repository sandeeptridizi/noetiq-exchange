import { useState } from "react"
import { TbCornerDownRight, TbMapPin, TbPencil, TbPlus, TbStar, TbTrash, TbX } from "react-icons/tb"

import { ActionMenu } from "@/components/action-menu"
import { Modal } from "@/components/modal"
import { btn, Card, CardHeader, Field, PageHeader, SearchInput, Switch, Table, TableEmpty, Tag } from "@/components/shared"
import { toast } from "@/components/ui/toast"
import { slugify } from "@/lib/format"
import { useApi } from "@/lib/lists"
import { admin, uid, useAdmin } from "@/lib/store"
import type { CatalogListingCounts, Category, City, Locality } from "@/lib/types"
import { cn } from "@/lib/utils"

/* ======================= Categories & amenities ======================= */

export function CategoriesPage() {
  const s = useAdmin()
  const [editing, setEditing] = useState<Category | null>(null)
  const [amenity, setAmenity] = useState("")
  const parents = s.categories.filter((c) => !c.parentId).sort((a, b) => a.sortOrder - b.sortOrder)
  const ordered = parents.flatMap((p) => [p, ...s.categories.filter((c) => c.parentId === p.id).sort((a, b) => a.sortOrder - b.sortOrder)])
  const counts = useApi<CatalogListingCounts>("/admin/catalog/listing-counts", ["listings"]).data
  const listingCount = (id: string) => counts?.categories[id] ?? 0

  const blank = (): Category => ({ id: uid("cat").toLowerCase(), name: "", slug: "", description: "", attributes: [], active: true, showOnHome: false, sortOrder: s.categories.length + 1 })

  return (
    <>
      <PageHeader
        title="Categories & amenities"
        description="Property types, their sub-types and the specification fields sellers fill in."
        actions={
          <button type="button" className={btn.primary} onClick={() => setEditing(blank())}>
            <TbPlus />
            Add category
          </button>
        }
      />
      <Card>
        <Table
          head={
            <>
              <th>Category</th>
              <th>Specification fields</th>
              <th>Listings</th>
              <th>Homepage</th>
              <th>Active</th>
              <th className="w-10" />
            </>
          }
        >
          {ordered.map((c) => (
            <tr key={c.id} className={cn(!c.active && "opacity-60")}>
              <td className="min-w-60">
                <div className={cn("flex items-start gap-2", c.parentId && "pl-6")}>
                  {c.parentId && <TbCornerDownRight className="mt-0.5 size-4 shrink-0 text-muted-foreground" />}
                  <div>
                    <p className="font-semibold">{c.name}</p>
                    <p className="text-xs text-muted-foreground">/{c.slug}</p>
                  </div>
                </div>
              </td>
              <td className="max-w-md">
                <div className="flex flex-wrap gap-1">
                  {c.attributes.map((a) => (
                    <Tag key={a}>{a}</Tag>
                  ))}
                </div>
              </td>
              <td className="tabular-nums">{counts ? listingCount(c.id) : "—"}</td>
              <td>
                <Switch checked={c.showOnHome} onChange={(v) => admin.saveCategory({ ...c, showOnHome: v })} label={`Show ${c.name} on homepage`} />
              </td>
              <td>
                <Switch checked={c.active} onChange={(v) => admin.saveCategory({ ...c, active: v })} label={`${c.name} active`} />
              </td>
              <td>
                <ActionMenu
                  actions={[
                    { label: "Edit", icon: TbPencil, onSelect: () => setEditing(c) },
                    {
                      label: "Delete",
                      icon: TbTrash,
                      danger: true,
                      disabled: !counts || listingCount(c.id) > 0,
                      onSelect: () => {
                        admin.deleteCategory(c.id)
                        toast.add({ title: "Category deleted", type: "info", timeout: 1800 })
                      },
                    },
                  ]}
                />
              </td>
            </tr>
          ))}
        </Table>
        <p className="border-t px-4 py-3 text-xs text-muted-foreground">Categories with listings can't be deleted. Deactivate them to stop new listings instead.</p>
      </Card>

      <Card className="mt-6">
        <CardHeader title="Amenities" description="Checklist shown on the listing form and as search filters." />
        <div className="p-5">
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              const name = amenity.trim()
              if (!name || s.amenities.some((a) => a.name.toLowerCase() === name.toLowerCase())) return
              void admin.saveAmenity({ id: uid("am"), name, active: true }).then((saved) => saved && setAmenity(""))
            }}
          >
            <input value={amenity} onChange={(e) => setAmenity(e.target.value)} placeholder="Add an amenity, e.g. Solar power" className="field max-w-sm" aria-label="New amenity" />
            <button type="submit" className={btn.outline} disabled={!amenity.trim()}>
              <TbPlus />
              Add
            </button>
          </form>
          <div className="mt-4 flex flex-wrap gap-2">
            {s.amenities.map((a) => (
              <span key={a.id} className={cn("inline-flex items-center gap-1 rounded-full border py-1 pr-1 pl-3 text-sm", !a.active && "border-dashed text-muted-foreground")}>
                <button type="button" onClick={() => admin.saveAmenity({ ...a, active: !a.active })} title={a.active ? "Click to hide" : "Click to show"}>
                  {a.name}
                </button>
                <button type="button" onClick={() => admin.deleteAmenity(a.id)} className="rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-destructive" aria-label={`Remove ${a.name}`}>
                  <TbX className="size-3" />
                </button>
              </span>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">Click an amenity to hide or show it. Dashed ones are hidden from sellers.</p>
        </div>
      </Card>

      {editing && <CategoryModal value={editing} onClose={() => setEditing(null)} />}
    </>
  )
}

function CategoryModal({ value, onClose }: { value: Category; onClose: () => void }) {
  const s = useAdmin()
  const [f, setF] = useState(value)
  const [attr, setAttr] = useState("")
  const isNew = !s.categories.some((c) => c.id === value.id)
  const addAttr = () => {
    const a = attr.trim()
    if (a && !f.attributes.includes(a)) setF({ ...f, attributes: [...f.attributes, a] })
    setAttr("")
  }
  return (
    <Modal
      open
      onClose={onClose}
      title={isNew ? "Add category" : `Edit ${value.name}`}
      footer={
        <>
          <button type="button" className={btn.outline} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={btn.primary}
            disabled={!f.name.trim()}
            onClick={() => {
              void admin.saveCategory({ ...f, slug: f.slug || slugify(f.name) }).then((saved) => {
                if (!saved) return
                toast.add({ title: "Category saved", type: "success", timeout: 1800 })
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
        <Field label="Name" htmlFor="cat-name" required>
          <input id="cat-name" className="field" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value, slug: isNew ? slugify(e.target.value) : f.slug })} />
        </Field>
        <Field label="URL slug" htmlFor="cat-slug">
          <input id="cat-slug" className="field font-mono text-xs" value={f.slug} onChange={(e) => setF({ ...f, slug: slugify(e.target.value) })} />
        </Field>
        <Field label="Parent category" htmlFor="cat-parent" hint="Leave empty for a top-level category.">
          <select id="cat-parent" className="field" value={f.parentId ?? ""} onChange={(e) => setF({ ...f, parentId: e.target.value || undefined })}>
            <option value="">None (top level)</option>
            {s.categories
              .filter((c) => !c.parentId && c.id !== f.id)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
        </Field>
        <Field label="Sort order" htmlFor="cat-sort">
          <input id="cat-sort" type="number" min={1} className="field" value={f.sortOrder} onChange={(e) => setF({ ...f, sortOrder: Number(e.target.value) })} />
        </Field>
        <Field label="Description" htmlFor="cat-desc" className="sm:col-span-2">
          <textarea id="cat-desc" rows={2} className="field h-auto py-2" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        </Field>
        <Field label="Specification fields" htmlFor="cat-attr" className="sm:col-span-2" hint="Extra fields sellers fill for this type, e.g. Clear height (ft).">
          <div className="flex gap-2">
            <input
              id="cat-attr"
              className="field"
              value={attr}
              onChange={(e) => setAttr(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault()
                  addAttr()
                }
              }}
            />
            <button type="button" className={btn.outline} onClick={addAttr}>
              Add
            </button>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {f.attributes.map((a) => (
              <span key={a} className="inline-flex items-center gap-1 rounded-md bg-muted py-0.5 pr-1 pl-2 text-xs font-medium">
                {a}
                <button type="button" aria-label={`Remove ${a}`} onClick={() => setF({ ...f, attributes: f.attributes.filter((x) => x !== a) })} className="rounded p-0.5 hover:bg-background">
                  <TbX className="size-3" />
                </button>
              </span>
            ))}
          </div>
        </Field>
      </div>
    </Modal>
  )
}

/* ======================= Cities & localities ======================= */

export function LocationsPage() {
  const s = useAdmin()
  const [cityId, setCityId] = useState(s.cities[0]?.id)
  const [q, setQ] = useState("")
  const [cityModal, setCityModal] = useState<City | null>(null)
  const [locModal, setLocModal] = useState<Locality | null>(null)
  const city = s.cities.find((c) => c.id === cityId) ?? s.cities[0]
  const counts = useApi<CatalogListingCounts>("/admin/catalog/listing-counts", ["listings"]).data
  const cityListings = (id: string) => counts?.cities[id] ?? 0
  const localityListings = (id: string) => counts?.localities[id] ?? 0
  const locs = (city?.localities ?? []).filter((l) => !q || l.name.toLowerCase().includes(q.toLowerCase()))

  return (
    <>
      <PageHeader
        title="Cities & localities"
        description="Where sellers can list and buyers can search. Popular ones appear on the homepage."
        actions={
          <button type="button" className={btn.primary} onClick={() => setCityModal({ id: uid("city"), name: "", state: "", active: true, popular: false, localities: [] })}>
            <TbPlus />
            Add city
          </button>
        }
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[20rem_1fr]">
        <Card className="h-fit overflow-hidden">
          <CardHeader title="Cities" description={`${s.cities.filter((c) => c.active).length} of ${s.cities.length} live`} />
          <ul className="max-h-[36rem] divide-y overflow-y-auto">
            {s.cities.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => setCityId(c.id)}
                  className={cn("flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-muted/50", c.id === city?.id && "bg-primary/6")}
                >
                  <TbMapPin className={cn("size-4 shrink-0", c.active ? "text-primary dark:text-foreground" : "text-muted-foreground")} />
                  <span className="min-w-0 flex-1">
                    <span className={cn("flex items-center gap-1.5 font-semibold", !c.active && "text-muted-foreground")}>
                      {c.name}
                      {c.popular && <TbStar className="size-3 fill-brand text-brand" aria-label="Popular" />}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {c.state} · {c.localities.length} localities · {counts ? cityListings(c.id) : "—"} listings
                    </span>
                  </span>
                  {!c.active && <span className="text-[0.65rem] font-bold text-muted-foreground uppercase">Off</span>}
                </button>
              </li>
            ))}
          </ul>
        </Card>

        {city && (
          <Card>
            <CardHeader
              title={`${city.name}, ${city.state}`}
              description="Toggle visibility, mark popular areas and add new localities."
              action={
                <div className="flex items-center gap-2">
                  <button type="button" className={cn(btn.outline, btn.sm)} onClick={() => setCityModal(city)}>
                    <TbPencil />
                    Edit city
                  </button>
                  <button type="button" className={cn(btn.primary, btn.sm)} onClick={() => setLocModal({ id: uid("loc"), name: "", pincode: "", active: true, popular: false })}>
                    <TbPlus />
                    Locality
                  </button>
                </div>
              }
            />
            <div className="flex flex-wrap items-center gap-4 border-b px-5 py-3 text-sm">
              <label className="flex items-center gap-2">
                <Switch checked={city.active} onChange={(v) => admin.saveCity({ ...city, active: v })} label="City live" />
                City live on website
              </label>
              <label className="flex items-center gap-2">
                <Switch checked={city.popular} onChange={(v) => admin.saveCity({ ...city, popular: v })} label="Popular city" />
                Show in popular cities
              </label>
              <SearchInput value={q} onChange={setQ} placeholder="Filter localities" className="ml-auto sm:w-56" />
            </div>
            <Table
              head={
                <>
                  <th>Locality</th>
                  <th>PIN code</th>
                  <th>Listings</th>
                  <th>Popular</th>
                  <th>Active</th>
                  <th className="w-10" />
                </>
              }
            >
              {locs.map((l) => (
                <tr key={l.id} className={cn(!l.active && "opacity-60")}>
                  <td className="font-medium">{l.name}</td>
                  <td className="font-mono text-xs">{l.pincode}</td>
                  <td className="tabular-nums">{counts ? localityListings(l.id) : "—"}</td>
                  <td>
                    <Switch checked={l.popular} onChange={(v) => admin.saveLocality(city.id, { ...l, popular: v })} label={`${l.name} popular`} />
                  </td>
                  <td>
                    <Switch checked={l.active} onChange={(v) => admin.saveLocality(city.id, { ...l, active: v })} label={`${l.name} active`} />
                  </td>
                  <td>
                    <ActionMenu
                      actions={[
                        { label: "Edit", icon: TbPencil, onSelect: () => setLocModal(l) },
                        { label: "Delete", icon: TbTrash, danger: true, disabled: !counts || localityListings(l.id) > 0, onSelect: () => admin.deleteLocality(city.id, l.id) },
                      ]}
                    />
                  </td>
                </tr>
              ))}
              {locs.length === 0 && <TableEmpty cols={6} text="No localities yet." />}
            </Table>
          </Card>
        )}
      </div>

      {cityModal && <CityModal value={cityModal} onClose={() => setCityModal(null)} onSaved={(id) => setCityId(id)} />}
      {locModal && city && <LocalityModal cityId={city.id} value={locModal} onClose={() => setLocModal(null)} />}
    </>
  )
}

function CityModal({ value, onClose, onSaved }: { value: City; onClose: () => void; onSaved: (id: string) => void }) {
  const [f, setF] = useState(value)
  return (
    <Modal
      open
      onClose={onClose}
      title={value.name ? `Edit ${value.name}` : "Add city"}
      footer={
        <>
          <button type="button" className={btn.outline} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={btn.primary}
            disabled={!f.name.trim() || !f.state.trim()}
            onClick={() => {
              void admin.saveCity(f).then((saved) => {
                if (!saved) return
                onSaved(saved.id)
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
        <Field label="City" htmlFor="c-name" required>
          <input id="c-name" className="field" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </Field>
        <Field label="State" htmlFor="c-state" required>
          <input id="c-state" className="field" value={f.state} onChange={(e) => setF({ ...f, state: e.target.value })} />
        </Field>
      </div>
    </Modal>
  )
}

function LocalityModal({ cityId, value, onClose }: { cityId: string; value: Locality; onClose: () => void }) {
  const [f, setF] = useState(value)
  const valid = f.name.trim() && /^\d{6}$/.test(f.pincode)
  return (
    <Modal
      open
      onClose={onClose}
      title={value.name ? `Edit ${value.name}` : "Add locality"}
      footer={
        <>
          <button type="button" className={btn.outline} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={btn.primary}
            disabled={!valid}
            onClick={() => {
              void admin.saveLocality(cityId, f).then((saved) => saved && onClose())
            }}
          >
            Save
          </button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Locality name" htmlFor="l-name" required>
          <input id="l-name" className="field" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </Field>
        <Field label="PIN code" htmlFor="l-pin" required hint="6 digits">
          <input id="l-pin" inputMode="numeric" maxLength={6} className="field" value={f.pincode} onChange={(e) => setF({ ...f, pincode: e.target.value.replace(/\D/g, "") })} />
        </Field>
      </div>
    </Modal>
  )
}
