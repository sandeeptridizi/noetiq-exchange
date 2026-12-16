import { useRef, useState } from "react"
import type { IconType } from "react-icons"
import {
  TbAlertTriangle,
  TbArchive,
  TbBold,
  TbCircleCheck,
  TbExternalLink,
  TbEye,
  TbFileText,
  TbH2,
  TbH3,
  TbInbox,
  TbLink,
  TbList,
  TbListDetails,
  TbListNumbers,
  TbMail,
  TbPencil,
  TbPhone,
  TbPlus,
  TbQuote,
  TbSend,
  TbShieldCheck,
  TbTable,
  TbTrash,
  TbUpload,
} from "react-icons/tb"
import { Navigate, useSearchParams } from "react-router"

import { ActionMenu } from "@/components/action-menu"
import { ContentBadge, MessageBadge } from "@/components/badges"
import { Modal } from "@/components/modal"
import { btn, Card, CardHeader, CursorPagination, EmptyState, Field, FilterSelect, PageHeader, PropertyImage, SearchInput, Table, TableEmpty, TableLoading, Tabs, Toolbar } from "@/components/shared"
import { toast } from "@/components/ui/toast"
import { formatDate, formatDateTime, formatNumber, formatPhone, MESSAGE_STATUS_LABELS, MESSAGE_TYPE_LABELS, slugify, timeAgo } from "@/lib/format"
import { SITE_URL } from "@/lib/http"
import { useApi, useCursorTable, useDebounced, useRecord, withQuery, type CursorPage } from "@/lib/lists"
import { admin, currentAdmin, uid, useAdmin } from "@/lib/store"
import type { BlogPost, CmsPage, ContactMessage, ContactMessageStatus, ContentStatus, MessageSummary, PostSummary } from "@/lib/types"
import { cn } from "@/lib/utils"

type Tab = "blog" | "inbox"

/** Privacy, terms and every other static website page, stored in the database and edited here. */
export function WebsitePagesPage() {
  const s = useAdmin()
  const [page, setPage] = useState<CmsPage | null>(null)
  const blankPage = (): CmsPage => ({
    id: uid("page"),
    title: "",
    slug: "",
    body: "",
    status: "draft",
    seoTitle: "",
    seoDescription: "",
    updatedAt: new Date().toISOString(),
    updatedBy: currentAdmin(s)?.name ?? "",
  })
  return (
    <>
      <PageHeader
        title="Policy & legal pages"
        description="Privacy policy, terms, refund policy and other website pages. What you save here is what the website shows."
        actions={
          <button type="button" className={btn.primary} onClick={() => setPage(blankPage())}>
            <TbPlus />
            New page
          </button>
        }
      />
      <Pages onEdit={setPage} />
      {page && <PageModal value={page} onClose={() => setPage(null)} />}
    </>
  )
}

export function ContentPage() {
  const s = useAdmin()
  const [params, setParams] = useSearchParams()
  const wanted = params.get("tab")
  const tab: Tab = wanted === "inbox" ? wanted : "blog"
  const setTab = (next: Tab) => setParams(next === "blog" ? {} : { tab: next }, { replace: true })
  const [post, setPost] = useState<BlogPost | null>(null)
  const posts = useApi<PostSummary>("/admin/posts/summary", ["posts"]).data
  const messages = useApi<MessageSummary>("/admin/messages/summary", ["messages"]).data

  // Pages moved to their own screen; old links still land there.
  if (wanted === "pages") return <Navigate to="/pages" replace />

  const blank = (): BlogPost => ({
    id: uid("post"),
    title: "",
    slug: "",
    category: s.blogCategories[0] ?? "Company news",
    excerpt: "",
    body: "",
    author: currentAdmin(s)?.name ?? "",
    cover: "",
    status: "draft",
    tags: [],
    seoTitle: "",
    seoDescription: "",
    updatedAt: new Date().toISOString(),
    views: 0,
  })

  return (
    <>
      <PageHeader
        title="Content & blog"
        description="Blog articles and messages from the contact form. Policy and legal pages have their own screen."
        actions={
          tab === "blog" && (
            <button type="button" className={btn.primary} onClick={() => setPost(blank())}>
              <TbPlus />
              New article
            </button>
          )
        }
      />
      <Tabs
        className="mb-4"
        value={tab}
        onChange={setTab}
        items={[
          { value: "blog", label: "Blog", count: posts?.total },
          { value: "inbox", label: "Contact inbox", count: messages?.byStatus.new },
        ]}
      />
      {tab === "blog" && <Blog onEdit={setPost} />}
      {tab === "inbox" && <Inbox />}
      {post && <PostModal value={post} onClose={() => setPost(null)} />}
    </>
  )
}

function Blog({ onEdit }: { onEdit: (p: BlogPost) => void }) {
  const s = useAdmin()
  const [q, setQ] = useState("")
  const [status, setStatus] = useState<"all" | ContentStatus>("all")
  const [cat, setCat] = useState("all")
  const table = useCursorTable<BlogPost>("posts", "/admin/posts", { status, category: cat, q })
  return (
    <Card>
      <Toolbar>
        <SearchInput value={q} onChange={setQ} placeholder="Search articles" />
        <FilterSelect
          label="Status"
          value={status}
          onChange={setStatus}
          options={[
            { value: "all", label: "Any status" },
            { value: "published", label: "Published" },
            { value: "draft", label: "Draft" },
            { value: "archived", label: "Archived" },
          ]}
        />
        <FilterSelect label="Category" value={cat} onChange={setCat} options={[{ value: "all", label: "All categories" }, ...s.blogCategories.map((c) => ({ value: c, label: c }))]} />
      </Toolbar>
      <Table
        head={
          <>
            <th>Article</th>
            <th>Category</th>
            <th>Author</th>
            <th className="text-right">Views</th>
            <th>Status</th>
            <th>Updated</th>
            <th className="w-10" />
          </>
        }
      >
        {table.rows.map((p) => (
          <tr key={p.id} className="cursor-pointer hover:bg-muted/40" onClick={() => onEdit(p)}>
            <td className="min-w-72">
              <div className="flex items-center gap-3">
                <PropertyImage src={p.cover} alt="" className="h-11 w-16 shrink-0 rounded-md" />
                <div className="min-w-0">
                  <p className="line-clamp-1 font-semibold">{p.title}</p>
                  <p className="truncate font-mono text-xs text-muted-foreground">/blog/{p.slug}</p>
                </div>
              </div>
            </td>
            <td className="whitespace-nowrap">{p.category}</td>
            <td className="whitespace-nowrap">{p.author}</td>
            <td className="text-right tabular-nums">{formatNumber(p.views)}</td>
            <td>
              <ContentBadge status={p.status} />
            </td>
            <td className="text-xs whitespace-nowrap text-muted-foreground">{timeAgo(p.updatedAt)}</td>
            <td onClick={(e) => e.stopPropagation()}>
              <ActionMenu
                actions={[
                  { label: "Edit", icon: TbPencil, onSelect: () => onEdit(p) },
                  p.status === "published"
                    ? { label: "Unpublish", icon: TbArchive, onSelect: () => admin.setPostStatus(p.id, "draft") }
                    : { label: "Publish", icon: TbUpload, onSelect: () => admin.setPostStatus(p.id, "published") },
                  ...(p.status !== "archived" ? [{ label: "Archive", icon: TbArchive, onSelect: () => admin.setPostStatus(p.id, "archived") }] : []),
                  ...(p.status === "published" ? [{ label: "View on site", icon: TbExternalLink, onSelect: () => window.open(`${SITE_URL}/blog/${p.slug}`, "_blank") }] : []),
                  "separator" as const,
                  {
                    label: "Delete",
                    icon: TbTrash,
                    danger: true,
                    onSelect: () => {
                      admin.deletePost(p.id)
                      toast.add({ title: "Article deleted", type: "info", timeout: 1800 })
                    },
                  },
                ]}
              />
            </td>
          </tr>
        ))}
        {table.loading && <TableLoading cols={7} />}
        {!table.loading && table.rows.length === 0 && <TableEmpty cols={7} />}
      </Table>
      <CursorPagination table={table} />
    </Card>
  )
}

/** Same rule as the website: these pages share the legal layout and sit in the footer's bottom bar. */
const isLegalPage = (slug: string) => /terms|privacy|disclaimer|policy|refund|cookie/.test(slug)

/** Addresses the website links to directly, so changing them breaks a link. */
const LINKED_SLUGS: Record<string, string> = {
  terms: "Linked from the sign-up form",
  privacy: "Linked from the sign-up form",
  contact: "Intro text of the contact page",
}

function Pages({ onEdit }: { onEdit: (p: CmsPage) => void }) {
  const s = useAdmin()
  const [deleting, setDeleting] = useState<CmsPage | null>(null)
  const legal = s.pages.filter((p) => isLegalPage(p.slug))
  const other = s.pages.filter((p) => !isLegalPage(p.slug))

  return (
    <div className="space-y-4">
      <PageGroup
        title="Legal & policies"
        description="Privacy, terms and other policies. Published pages appear in the website footer and in each other's sidebar."
        icon={TbShieldCheck}
        rows={legal}
        onEdit={onEdit}
        onDelete={setDeleting}
      />
      <PageGroup title="Company & other pages" description="About, careers and any other page. Published pages appear under “Company” in the footer." icon={TbFileText} rows={other} onEdit={onEdit} onDelete={setDeleting} />

      {deleting && (
        <Modal
          open
          onClose={() => setDeleting(null)}
          title={`Delete “${deleting.title}”?`}
          description={`noetiq.exchange/${deleting.slug} will stop working. This cannot be undone.`}
          footer={
            <>
              <button type="button" className={btn.outline} onClick={() => setDeleting(null)}>
                Cancel
              </button>
              <button
                type="button"
                className={btn.danger}
                onClick={() => {
                  const target = deleting
                  setDeleting(null)
                  void admin.deletePage(target.id).then((ok) => ok && toast.add({ title: "Page deleted", type: "info", timeout: 1800 }))
                }}
              >
                <TbTrash />
                Delete page
              </button>
            </>
          }
        >
          <p className="text-sm text-muted-foreground">
            To take it off the website but keep the text, <strong className="text-foreground">unpublish</strong> or <strong className="text-foreground">archive</strong> it instead.
          </p>
        </Modal>
      )}
    </div>
  )
}

function PageGroup({
  title,
  description,
  icon: Icon,
  rows,
  onEdit,
  onDelete,
}: {
  title: string
  description: string
  icon: IconType
  rows: CmsPage[]
  onEdit: (p: CmsPage) => void
  onDelete: (p: CmsPage) => void
}) {
  return (
    <Card>
      <CardHeader title={title} description={description} />
      <Table
        head={
          <>
            <th>Page</th>
            <th>Status</th>
            <th>Search listing</th>
            <th>Last edited</th>
            <th className="w-36" />
          </>
        }
      >
        {rows.map((p) => (
          <tr key={p.id} className="cursor-pointer hover:bg-muted/40" onClick={() => onEdit(p)}>
            <td className="min-w-64">
              <div className="flex items-center gap-3">
                <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                  <Icon className="size-4.5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate font-semibold">{p.title}</p>
                  <p className="truncate font-mono text-xs text-muted-foreground">
                    /{p.slug}
                    {LINKED_SLUGS[p.slug] && <span className="ml-2 font-sans text-[0.7rem] text-info">· {LINKED_SLUGS[p.slug]}</span>}
                  </p>
                </div>
              </div>
            </td>
            <td>
              <ContentBadge status={p.status} />
            </td>
            <td className="text-xs whitespace-nowrap">
              {p.seoDescription ? (
                <span className="inline-flex items-center gap-1 text-success">
                  <TbCircleCheck className="size-3.5" /> Ready
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-warning">
                  <TbAlertTriangle className="size-3.5" /> No description
                </span>
              )}
            </td>
            <td className="text-xs whitespace-nowrap text-muted-foreground">
              {timeAgo(p.updatedAt)} by {p.updatedBy}
            </td>
            <td className="whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-end gap-1">
                <button type="button" className={cn(btn.ghost, btn.sm)} onClick={() => onEdit(p)}>
                  <TbPencil />
                  Edit
                </button>
                <ActionMenu
                  actions={[
                    p.status === "published"
                      ? { label: "Unpublish", icon: TbArchive, onSelect: () => void admin.setPageStatus(p.id, "draft") }
                      : { label: "Publish", icon: TbUpload, onSelect: () => void admin.setPageStatus(p.id, "published") },
                    ...(p.status !== "archived" ? [{ label: "Archive", icon: TbArchive, onSelect: () => void admin.setPageStatus(p.id, "archived") }] : []),
                    ...(p.status === "published" ? [{ label: "View on site", icon: TbExternalLink, onSelect: () => window.open(`${SITE_URL}/${p.slug}`, "_blank") }] : []),
                    "separator" as const,
                    { label: "Delete", icon: TbTrash, danger: true, onSelect: () => onDelete(p) },
                  ]}
                />
              </div>
            </td>
          </tr>
        ))}
        {rows.length === 0 && <TableEmpty cols={5} />}
      </Table>
    </Card>
  )
}

function Inbox() {
  const [status, setStatus] = useState<"all" | ContactMessageStatus>("all")
  const [q, setQ] = useState("")
  const table = useCursorTable<ContactMessage>("messages", "/admin/messages", { status, q }, { limit: 20 })
  const rows = table.rows
  const [picked, setPicked] = useState<string>()
  // The first message is open until another is picked; a picked one stays open when it leaves the page.
  const openId = picked ?? rows[0]?.id
  const m = useRecord("messages", "/admin/messages", openId, rows)

  return (
    <div className="grid gap-4 lg:grid-cols-[24rem_1fr]">
      <Card className="overflow-hidden">
        <Toolbar>
          <SearchInput value={q} onChange={setQ} placeholder="Search name, email, subject" className="sm:w-full" />
          <FilterSelect label="Status" value={status} onChange={setStatus} options={[{ value: "all", label: "All messages" }, ...Object.entries(MESSAGE_STATUS_LABELS).map(([v, l]) => ({ value: v as ContactMessageStatus, label: l }))]} className="w-full" />
        </Toolbar>
        <ul className="max-h-[36rem] divide-y overflow-y-auto">
          {rows.map((x) => (
            <li key={x.id}>
              <button
                type="button"
                onClick={() => {
                  setPicked(x.id)
                  if (x.status === "new") admin.setMessageStatus(x.id, "in_progress")
                }}
                className={cn("w-full px-4 py-3 text-left hover:bg-muted/50", x.id === openId && "bg-primary/6")}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={cn("truncate text-sm", x.status === "new" ? "font-bold" : "font-medium")}>{x.name}</span>
                  <span className="shrink-0 text-[0.7rem] text-muted-foreground">{timeAgo(x.createdAt)}</span>
                </div>
                <p className="truncate text-sm">{x.subject || x.message}</p>
                <div className="mt-1 flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">{MESSAGE_TYPE_LABELS[x.type]}</span>
                  <MessageBadge status={x.status} />
                </div>
              </button>
            </li>
          ))}
          {table.loading && <li className="px-4 py-10 text-center text-sm text-muted-foreground">Loading…</li>}
          {!table.loading && rows.length === 0 && <li className="px-4 py-10 text-center text-sm text-muted-foreground">No messages.</li>}
        </ul>
        <CursorPagination table={table} />
      </Card>

      {m ? (
        <Card className="h-fit">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b px-6 py-5">
            <div>
              <h2 className="text-lg font-bold break-words">{m.subject || "No subject"}</h2>
              <p className="text-sm text-muted-foreground">
                {m.name} · {MESSAGE_TYPE_LABELS[m.type]} · {formatDateTime(m.createdAt)}
              </p>
            </div>
            <select aria-label="Message status" className="field w-auto" value={m.status} onChange={(e) => admin.setMessageStatus(m.id, e.target.value as ContactMessageStatus)}>
              {Object.entries(MESSAGE_STATUS_LABELS).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-4 p-6">
            <p className="leading-relaxed break-words whitespace-pre-line">{m.message}</p>
            <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
              <span className="inline-flex min-w-0 items-center gap-1.5 break-all">
                <TbMail className="size-4 shrink-0" />
                {m.email}
              </span>
              {m.phone && (
                <span className="inline-flex items-center gap-1.5">
                  <TbPhone className="size-4" />
                  {formatPhone(m.phone)}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2 border-t pt-4">
              <a
                href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject}`)}`}
                className={btn.primary}
                onClick={() => admin.setMessageStatus(m.id, "in_progress")}
              >
                <TbSend />
                Reply by email
              </a>
              <button
                type="button"
                className={btn.outline}
                onClick={() => {
                  admin.setMessageStatus(m.id, "resolved")
                  toast.add({ title: "Marked resolved", type: "success", timeout: 1500 })
                }}
              >
                Mark resolved
              </button>
              <button type="button" className={cn(btn.ghost, "text-muted-foreground")} onClick={() => admin.setMessageStatus(m.id, "spam")}>
                Spam
              </button>
            </div>
          </div>
        </Card>
      ) : (
        <EmptyState icon={TbInbox} title="Select a message" body="Pick a message from the list to read and reply." />
      )}
    </div>
  )
}

function Counter({ value, max }: { value: string; max: number }) {
  return <span className={cn("tabular-nums", value.length > max ? "text-destructive" : "text-muted-foreground")}>{value.length}/{max}</span>
}

function PostModal({ value, onClose }: { value: BlogPost; onClose: () => void }) {
  const s = useAdmin()
  const [f, setF] = useState(value)
  const [tag, setTag] = useState("")
  const isNew = value.id.startsWith("post-")
  // Articles whose slug contains this one; the server checks again on save.
  const slug = useDebounced(f.slug, 300)
  const similar = useApi<CursorPage<BlogPost>>(slug ? withQuery("/admin/posts", { q: slug, limit: 50 }) : null).data
  const slugTaken = slug === f.slug && !!similar?.items.some((p) => p.slug === f.slug && p.id !== f.id)
  const valid = f.title.trim() && f.slug && !slugTaken && f.body.trim()

  const save = (status: ContentStatus) => {
    void admin.savePost({ ...f, status, seoTitle: f.seoTitle || f.title }).then((saved) => {
      if (!saved) return
      toast.add({ title: status === "published" ? "Article published" : "Draft saved", type: "success", timeout: 1800 })
      onClose()
    })
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={isNew ? "New article" : "Edit article"}
      className="sm:max-w-3xl"
      footer={
        <>
          <button type="button" className={btn.outline} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className={btn.outline} disabled={!f.title.trim()} onClick={() => save("draft")}>
            Save draft
          </button>
          <button type="button" className={btn.primary} disabled={!valid} onClick={() => save("published")}>
            <TbUpload />
            {f.status === "published" ? "Update" : "Publish"}
          </button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Title" htmlFor="po-title" required className="sm:col-span-2">
          <input id="po-title" className="field" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value, slug: isNew ? slugify(e.target.value) : f.slug })} />
        </Field>
        <Field label="URL slug" htmlFor="po-slug" error={slugTaken ? "Another article uses this slug" : undefined} hint={`noetiq.exchange/blog/${f.slug || "…"}`}>
          <input id="po-slug" className="field font-mono text-xs" value={f.slug} onChange={(e) => setF({ ...f, slug: slugify(e.target.value) })} />
        </Field>
        <Field label="Category" htmlFor="po-cat">
          <select id="po-cat" className="field" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
            {s.blogCategories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field label="Cover image URL" htmlFor="po-cover" className="sm:col-span-2">
          <input id="po-cover" className="field" value={f.cover} onChange={(e) => setF({ ...f, cover: e.target.value })} placeholder="https://…" />
        </Field>
        <Field label="Excerpt" htmlFor="po-excerpt" className="sm:col-span-2" hint={<Counter value={f.excerpt} max={200} />}>
          <textarea id="po-excerpt" rows={2} className="field h-auto py-2" value={f.excerpt} onChange={(e) => setF({ ...f, excerpt: e.target.value })} />
        </Field>
        <Field label="Body (Markdown)" htmlFor="po-body" required className="sm:col-span-2">
          <textarea id="po-body" rows={10} className="field h-auto py-2 font-mono text-xs leading-relaxed" value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} />
        </Field>
        <Field label="Tags" htmlFor="po-tag" className="sm:col-span-2">
          <div className="flex flex-wrap items-center gap-1.5 rounded-lg border bg-card p-1.5">
            {f.tags.map((t) => (
              <button key={t} type="button" onClick={() => setF({ ...f, tags: f.tags.filter((x) => x !== t) })} className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium hover:bg-destructive/10 hover:text-destructive" aria-label={`Remove tag ${t}`}>
                #{t} ×
              </button>
            ))}
            <input
              id="po-tag"
              value={tag}
              onChange={(e) => setTag(e.target.value)}
              onKeyDown={(e) => {
                if ((e.key === "Enter" || e.key === ",") && tag.trim()) {
                  e.preventDefault()
                  const t = slugify(tag)
                  if (t && !f.tags.includes(t)) setF({ ...f, tags: [...f.tags, t] })
                  setTag("")
                }
              }}
              placeholder="Add tag + Enter"
              className="min-w-28 flex-1 bg-transparent px-1.5 py-1 text-sm outline-none"
            />
          </div>
        </Field>
        <div className="rounded-lg border p-4 sm:col-span-2">
          <p className="mb-3 text-sm font-semibold">Search engine listing</p>
          <div className="grid gap-3">
            <Field label="SEO title" htmlFor="po-seot" hint={<Counter value={f.seoTitle || f.title} max={60} />}>
              <input id="po-seot" className="field" value={f.seoTitle} placeholder={f.title} onChange={(e) => setF({ ...f, seoTitle: e.target.value })} />
            </Field>
            <Field label="Meta description" htmlFor="po-seod" hint={<Counter value={f.seoDescription} max={160} />}>
              <textarea id="po-seod" rows={2} className="field h-auto py-2" value={f.seoDescription} onChange={(e) => setF({ ...f, seoDescription: e.target.value })} />
            </Field>
            <div className="rounded-md bg-muted/50 p-3">
              <p className="truncate text-xs text-success">noetiq.exchange › blog › {f.slug || "…"}</p>
              <p className="truncate text-base font-medium text-info">{f.seoTitle || f.title || "Article title"}</p>
              <p className="line-clamp-2 text-xs text-muted-foreground">{f.seoDescription || f.excerpt || "Meta description shown in Google results."}</p>
            </div>
          </div>
        </div>
        {!isNew && (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground sm:col-span-2">
            <TbEye className="size-3.5" /> {formatNumber(f.views)} views · {f.publishedAt ? `published ${formatDate(f.publishedAt)}` : "not published yet"}
          </p>
        )}
      </div>
    </Modal>
  )
}

/** The `## ` headings, as the website's "On this page" list shows them. */
function outlineOf(markdown: string) {
  const out: string[] = []
  let fenced = false
  for (const line of markdown.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced
    const match = !fenced && /^#{1,2}\s+(.+?)\s*#*\s*$/.exec(line)
    if (match) out.push(match[1].replace(/[*_`]/g, ""))
  }
  return out
}

/** Editor toolbar: what goes before and after the selection, and whether it prefixes whole lines. */
const TOOLS: { label: string; icon: IconType; format: [before: string, after: string, perLine: boolean] }[] = [
  { label: "Section heading", icon: TbH2, format: ["## ", "", true] },
  { label: "Sub-heading", icon: TbH3, format: ["### ", "", true] },
  { label: "Bold", icon: TbBold, format: ["**", "**", false] },
  { label: "Bulleted list", icon: TbList, format: ["- ", "", true] },
  { label: "Numbered list", icon: TbListNumbers, format: ["1. ", "", true] },
  { label: "Link", icon: TbLink, format: ["[", "](/privacy)", false] },
  { label: "Summary box", icon: TbQuote, format: ["> ", "", true] },
  { label: "Table", icon: TbTable, format: ["\n| Column | Column |\n| --- | --- |\n| Value | Value |\n", "", false] },
]

function PageModal({ value, onClose }: { value: CmsPage; onClose: () => void }) {
  const s = useAdmin()
  const [f, setF] = useState(value)
  const editor = useRef<HTMLTextAreaElement>(null)
  const isNew = !s.pages.some((p) => p.id === value.id)
  const slugTaken = s.pages.some((p) => p.slug === f.slug && p.id !== f.id)
  const slugMoved = !isNew && value.status === "published" && f.slug !== value.slug
  const valid = f.title.trim().length >= 2 && f.slug && !slugTaken && f.body.trim()
  const outline = outlineOf(f.body)
  const words = f.body.split(/\s+/).filter(Boolean).length
  const legal = isLegalPage(f.slug)

  const save = (status: ContentStatus) => {
    void admin.savePage({ ...f, status }).then((saved) => {
      if (!saved) return
      toast.add({ title: status === "published" ? (value.status === "published" ? "Page updated" : "Page published") : "Draft saved", type: "success", timeout: 1800 })
      onClose()
    })
  }

  /** Wraps the selection, or prefixes each selected line, keeping the cursor in place. */
  const format = (before: string, after = "", perLine = false) => {
    const el = editor.current
    if (!el) return
    const { selectionStart: start, selectionEnd: end, value: text } = el
    const selected = text.slice(start, end)
    let insert: string
    let from = start
    if (perLine) {
      // Whole lines: the prefix goes at the start of each one.
      from = text.lastIndexOf("\n", start - 1) + 1
      const lines = text.slice(from, end).split("\n")
      insert = lines.map((l, i) => before.replace("1.", `${i + 1}.`) + l.replace(/^(#{1,6}\s|[-*]\s|\d+\.\s|>\s)/, "")).join("\n")
    } else if (before.startsWith("\n")) {
      // A block snippet (the table) goes in as it is, after the selection.
      from = end
      insert = before
    } else {
      insert = before + (selected || "text") + after
    }
    const next = text.slice(0, from) + insert + text.slice(end)
    setF({ ...f, body: next })
    requestAnimationFrame(() => {
      el.focus()
      if (perLine) el.setSelectionRange(from + insert.length, from + insert.length)
      else el.setSelectionRange(from + before.length, from + insert.length - after.length)
    })
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={isNew ? "New page" : `Edit “${value.title}”`}
      description={
        <span className="inline-flex items-center gap-2">
          noetiq.exchange/{f.slug || "…"} <ContentBadge status={value.status} />
        </span>
      }
      className="sm:max-w-6xl"
      footer={
        <>
          <span className="mr-auto hidden text-xs text-muted-foreground sm:block">
            {formatNumber(words)} words · {Math.max(1, Math.round(words / 200))} min read
          </span>
          <button type="button" className={btn.outline} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className={btn.outline} disabled={!valid} onClick={() => save("draft")}>
            {value.status === "published" ? "Unpublish & save" : "Save draft"}
          </button>
          <button type="button" className={btn.primary} disabled={!valid} onClick={() => save("published")}>
            <TbUpload />
            {value.status === "published" ? "Update" : "Publish"}
          </button>
        </>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="min-w-0 space-y-4">
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_14rem]">
            <Field label="Page title" htmlFor="pg-title" required>
              <input id="pg-title" className="field" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value, slug: isNew ? slugify(e.target.value) : f.slug })} />
            </Field>
            <Field
              label="URL slug"
              htmlFor="pg-slug"
              required
              error={slugTaken ? "Another page uses this slug" : undefined}
              hint={slugMoved ? <span className="text-warning">The old address will stop working.</span> : LINKED_SLUGS[f.slug]}
            >
              <input id="pg-slug" className="field font-mono text-xs" value={f.slug} onChange={(e) => setF({ ...f, slug: slugify(e.target.value) })} />
            </Field>
          </div>

          <Field label="Content (Markdown)" htmlFor="pg-body" required>
            <div className="overflow-hidden rounded-lg border bg-card focus-within:ring-3 focus-within:ring-ring/30">
              <div role="toolbar" aria-label="Formatting" className="flex flex-wrap items-center gap-0.5 border-b bg-muted/40 px-1.5 py-1">
                {TOOLS.map((t) => (
                  <button key={t.label} type="button" title={t.label} aria-label={t.label} onClick={() => format(...t.format)} className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-background hover:text-foreground">
                    <t.icon className="size-4" />
                  </button>
                ))}
              </div>
              <textarea
                id="pg-body"
                ref={editor}
                rows={22}
                spellCheck
                className="block w-full resize-y bg-transparent px-3 py-2.5 font-mono text-xs leading-relaxed outline-none"
                value={f.body}
                onChange={(e) => setF({ ...f, body: e.target.value })}
              />
            </div>
          </Field>

          <div className="rounded-lg border p-4">
            <p className="mb-3 text-sm font-semibold">Search engine listing</p>
            <div className="grid gap-3">
              <Field label="SEO title" htmlFor="pg-seot" hint={<Counter value={f.seoTitle || f.title} max={60} />}>
                <input id="pg-seot" className="field" value={f.seoTitle} placeholder={f.title} onChange={(e) => setF({ ...f, seoTitle: e.target.value })} />
              </Field>
              <Field label="Summary & meta description" htmlFor="pg-seod" hint={<Counter value={f.seoDescription} max={160} />}>
                <textarea
                  id="pg-seod"
                  rows={2}
                  className="field h-auto py-2"
                  value={f.seoDescription}
                  placeholder="One or two sentences. Shown under the page title on the website and in Google results."
                  onChange={(e) => setF({ ...f, seoDescription: e.target.value })}
                />
              </Field>
              <div className="rounded-md bg-muted/50 p-3">
                <p className="truncate text-xs text-success">noetiq.exchange › {f.slug || "…"}</p>
                <p className="truncate text-base font-medium text-info">{f.seoTitle || f.title || "Page title"}</p>
                <p className="line-clamp-2 text-xs text-muted-foreground">{f.seoDescription || "Meta description shown in Google results."}</p>
              </div>
            </div>
          </div>
        </div>

        <aside className="space-y-4">
          <div className="rounded-lg border p-4">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <TbListDetails className="size-4 text-muted-foreground" /> On this page
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">Built from the ## section headings.</p>
            {outline.length ? (
              <ol className="mt-3 space-y-1.5 border-l pl-3 text-xs">
                {outline.map((h, i) => (
                  <li key={`${h}-${i}`} className="line-clamp-2">
                    {h}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-3 rounded-md bg-muted/50 px-3 py-2 text-xs text-muted-foreground">No sections yet. Start a line with “## ” to add one.</p>
            )}
          </div>

          <div className="rounded-lg border p-4 text-xs leading-relaxed text-muted-foreground">
            <p className="mb-2 text-sm font-semibold text-foreground">How it looks on the site</p>
            <ul className="space-y-2">
              <li>
                <code className="rounded bg-muted px-1 text-foreground">## 3. Sharing</code> shows a numbered section badge.
              </li>
              <li>
                <code className="rounded bg-muted px-1 text-foreground">&gt; In short…</code> becomes a highlighted summary box.
              </li>
              <li>Tables, lists and links are styled for reading. Raw HTML is not shown.</li>
              <li>{legal ? "This is a legal page: it gets the legal layout, a contents sidebar and links to the other policies." : "Slugs containing privacy, terms, policy, refund, cookie or disclaimer get the legal layout."}</li>
            </ul>
          </div>

          {!isNew && (
            <p className="px-1 text-xs text-muted-foreground">
              Last edited {formatDateTime(value.updatedAt)} by {value.updatedBy}.
            </p>
          )}
        </aside>
      </div>
    </Modal>
  )
}
