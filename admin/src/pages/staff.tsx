import { useState } from "react"
import { CheckIcon, LockIcon, PauseCircleIcon, PencilIcon, PlayCircleIcon, PlusIcon, ShieldIcon, Trash2Icon, UserPlusIcon } from "lucide-react"

import { ActionMenu } from "@/components/action-menu"
import { AccountBadge } from "@/components/badges"
import { Modal } from "@/components/modal"
import { btn, Card, CardHeader, Field, Identity, PageHeader, Switch, Table, Tabs } from "@/components/shared"
import { toast } from "@/components/ui/toast"
import { ALL_PERMISSIONS, PERMISSION_LABELS, timeAgo } from "@/lib/format"
import { admin, currentAdmin, uid, useAdmin } from "@/lib/store"
import type { AdminRole, AdminUser, Permission } from "@/lib/types"
import { cn } from "@/lib/utils"

export function StaffPage() {
  const s = useAdmin()
  const me = currentAdmin(s)!
  const [tab, setTab] = useState<"staff" | "roles">("staff")
  const [editing, setEditing] = useState<AdminUser | null>(null)
  const [role, setRole] = useState<AdminRole | null>(null)

  const blankStaff = (): AdminUser => ({ id: uid("ADM"), name: "", email: "", phone: "", designation: "", roleId: s.roles[1]?.id ?? s.roles[0].id, status: "active", createdAt: new Date().toISOString() })
  const blankRole = (): AdminRole => ({ id: uid("role"), name: "", description: "", permissions: ["dashboard"], isSystem: false })

  return (
    <>
      <PageHeader
        title="Staff & roles"
        description="Who can sign in to this panel and which modules each role can use."
        actions={
          tab === "staff" ? (
            <button type="button" className={btn.primary} onClick={() => setEditing(blankStaff())}>
              <UserPlusIcon />
              Add staff
            </button>
          ) : (
            <button type="button" className={btn.primary} onClick={() => setRole(blankRole())}>
              <PlusIcon />
              New role
            </button>
          )
        }
      />
      <Tabs
        className="mb-6"
        value={tab}
        onChange={setTab}
        items={[
          { value: "staff", label: "Staff accounts", count: s.admins.length },
          { value: "roles", label: "Roles & permissions", count: s.roles.length },
        ]}
      />

      {tab === "staff" ? (
        <Card>
          <Table
            head={
              <>
                <th>Name</th>
                <th>Role</th>
                <th>Phone</th>
                <th>Status</th>
                <th>Last login</th>
                <th className="w-10" />
              </>
            }
          >
            {s.admins.map((a) => (
              <tr key={a.id}>
                <td className="min-w-60">
                  <Identity name={a.name} sub={`${a.designation} · ${a.email}`} />
                </td>
                <td>
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2 py-0.5 text-xs font-semibold">
                    <ShieldIcon className="size-3.5" />
                    {s.roles.find((r) => r.id === a.roleId)?.name ?? "No role"}
                  </span>
                </td>
                <td className="whitespace-nowrap tabular-nums">+91 {a.phone}</td>
                <td>
                  <AccountBadge status={a.status} />
                </td>
                <td className="text-xs text-muted-foreground">{a.lastLoginAt ? timeAgo(a.lastLoginAt) : "Never"}</td>
                <td>
                  {a.id !== me.id && (
                    <ActionMenu
                      actions={[
                        { label: "Edit", icon: PencilIcon, onSelect: () => setEditing(a) },
                        a.status === "active"
                          ? { label: "Suspend access", icon: PauseCircleIcon, danger: true, onSelect: () => admin.setAdminStatus(a.id, "suspended") }
                          : { label: "Restore access", icon: PlayCircleIcon, onSelect: () => admin.setAdminStatus(a.id, "active") },
                      ]}
                    />
                  )}
                </td>
              </tr>
            ))}
          </Table>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {s.roles.map((r) => (
              <Card key={r.id} className="flex flex-col">
                <CardHeader
                  title={
                    <span className="flex items-center gap-2">
                      {r.name}
                      {r.isSystem && <LockIcon className="size-3.5 text-muted-foreground" aria-label="System role" />}
                    </span>
                  }
                  description={r.description}
                  action={
                    !r.isSystem && (
                      <ActionMenu
                        actions={[
                          { label: "Edit permissions", icon: PencilIcon, onSelect: () => setRole(r) },
                          {
                            label: "Delete role",
                            icon: Trash2Icon,
                            danger: true,
                            disabled: s.admins.some((a) => a.roleId === r.id),
                            onSelect: () => {
                              admin.deleteRole(r.id)
                              toast.add({ title: "Role deleted", type: "info", timeout: 1800 })
                            },
                          },
                        ]}
                      />
                    )
                  }
                />
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex flex-wrap gap-1.5">
                    {r.permissions.map((p) => (
                      <span key={p} className="rounded-md bg-primary/8 px-2 py-0.5 text-xs font-medium text-primary dark:text-foreground">
                        {PERMISSION_LABELS[p].label}
                      </span>
                    ))}
                  </div>
                  <p className="mt-auto pt-4 text-xs text-muted-foreground">{s.admins.filter((a) => a.roleId === r.id).length} staff with this role</p>
                </div>
              </Card>
            ))}
          </div>

          <Card className="mt-6">
            <CardHeader title="Permission matrix" description="Super Admin always has every permission." />
            <Table
              head={
                <>
                  <th>Module</th>
                  {s.roles.map((r) => (
                    <th key={r.id} className="text-center">
                      {r.name}
                    </th>
                  ))}
                </>
              }
            >
              {ALL_PERMISSIONS.map((p) => (
                <tr key={p}>
                  <td className="min-w-56">
                    <p className="font-medium">{PERMISSION_LABELS[p].label}</p>
                    <p className="text-xs text-muted-foreground">{PERMISSION_LABELS[p].hint}</p>
                  </td>
                  {s.roles.map((r) => (
                    <td key={r.id} className="text-center">
                      {r.permissions.includes(p) ? <CheckIcon className="mx-auto size-4 text-success" aria-label="Allowed" /> : <span className="text-muted-foreground/40">—</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </Table>
          </Card>
        </>
      )}

      {editing && <StaffModal value={editing} onClose={() => setEditing(null)} />}
      {role && <RoleModal value={role} onClose={() => setRole(null)} />}
    </>
  )
}

function StaffModal({ value, onClose }: { value: AdminUser; onClose: () => void }) {
  const s = useAdmin()
  const [f, setF] = useState(value)
  const [touched, setTouched] = useState(false)
  const isNew = !s.admins.some((a) => a.id === value.id)
  const errors = {
    name: !f.name.trim() ? "Enter a name" : "",
    email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email) ? "Enter a valid email" : s.admins.some((a) => a.email === f.email && a.id !== f.id) ? "Already in use" : "",
    phone: !/^[6-9]\d{9}$/.test(f.phone) ? "Enter a 10-digit mobile number" : "",
  }
  const invalid = Object.values(errors).some(Boolean)

  return (
    <Modal
      open
      onClose={onClose}
      title={isNew ? "Add staff member" : "Edit staff member"}
      description={isNew ? "They'll get an email invite to set a password, then sign in with OTP." : undefined}
      footer={
        <>
          <button type="button" className={btn.outline} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={btn.primary}
            onClick={() => {
              setTouched(true)
              if (invalid) return
              admin.saveAdmin(f)
              toast.add({ title: isNew ? "Invite sent" : "Staff updated", description: isNew ? f.email : undefined, type: "success", timeout: 2200 })
              onClose()
            }}
          >
            {isNew ? "Send invite" : "Save"}
          </button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" htmlFor="st-name" required error={touched ? errors.name : ""}>
          <input id="st-name" className="field" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} aria-invalid={touched && !!errors.name} />
        </Field>
        <Field label="Designation" htmlFor="st-des">
          <input id="st-des" className="field" value={f.designation} onChange={(e) => setF({ ...f, designation: e.target.value })} />
        </Field>
        <Field label="Work email" htmlFor="st-email" required error={touched ? errors.email : ""}>
          <input id="st-email" type="email" className="field" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} aria-invalid={touched && !!errors.email} />
        </Field>
        <Field label="Mobile (for OTP)" htmlFor="st-phone" required error={touched ? errors.phone : ""}>
          <input id="st-phone" inputMode="numeric" maxLength={10} className="field" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, "") })} aria-invalid={touched && !!errors.phone} />
        </Field>
        <Field label="Role" htmlFor="st-role" className="sm:col-span-2" hint={s.roles.find((r) => r.id === f.roleId)?.description}>
          <select id="st-role" className="field" value={f.roleId} onChange={(e) => setF({ ...f, roleId: e.target.value })}>
            {s.roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
    </Modal>
  )
}

function RoleModal({ value, onClose }: { value: AdminRole; onClose: () => void }) {
  const s = useAdmin()
  const [f, setF] = useState(value)
  const isNew = !s.roles.some((r) => r.id === value.id)
  const toggle = (p: Permission) => setF({ ...f, permissions: f.permissions.includes(p) ? f.permissions.filter((x) => x !== p) : [...f.permissions, p] })

  return (
    <Modal
      open
      onClose={onClose}
      title={isNew ? "New role" : `Edit ${value.name}`}
      className="sm:max-w-xl"
      footer={
        <>
          <button type="button" className={btn.outline} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={btn.primary}
            disabled={!f.name.trim() || f.permissions.length === 0}
            onClick={() => {
              admin.saveRole(f)
              toast.add({ title: "Role saved", type: "success", timeout: 1800 })
              onClose()
            }}
          >
            Save role
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Role name" htmlFor="role-name" required>
          <input id="role-name" className="field" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </Field>
        <Field label="Description" htmlFor="role-desc">
          <input id="role-desc" className="field" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        </Field>
        <div>
          <p className="mb-2 text-sm font-medium">Module access</p>
          <ul className="divide-y rounded-lg border">
            {ALL_PERMISSIONS.map((p) => (
              <li key={p} className={cn("flex items-center justify-between gap-4 px-3.5 py-2.5")}>
                <span>
                  <span className="block text-sm font-medium">{PERMISSION_LABELS[p].label}</span>
                  <span className="block text-xs text-muted-foreground">{PERMISSION_LABELS[p].hint}</span>
                </span>
                <Switch checked={f.permissions.includes(p)} onChange={() => toggle(p)} label={PERMISSION_LABELS[p].label} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Modal>
  )
}
