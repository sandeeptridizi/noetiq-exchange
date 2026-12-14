import { useEffect, useState } from "react"
import {
  TbArchive,
  TbExternalLink,
  TbEye,
  TbInbox,
  TbMail,
  TbPencil,
  TbPhone,
  TbPlus,
  TbSend,
  TbTrash,
  TbUpload,
} from "react-icons/tb"
import { useSearchParams } from "react-router"

import { ActionMenu } from "@/components/action-menu"
import { ContentBadge, MessageBadge } from "@/components/badges"
import { Modal } from "@/components/modal"
import { btn, Card, EmptyState, Field, FilterSelect, PageHeader, PropertyImage, SearchInput, Table, TableEmpty, Tabs, Toolbar } from "@/components/shared"
import { toast } from "@/components/ui/toast"
import { formatDate, formatDateTime, formatNumber, formatPhone, MESSAGE_STATUS_LABELS, MESSAGE_TYPE_LABELS, slugify, timeAgo } from "@/lib/format"
import { SITE_URL } from "@/lib/http"
import { admin, currentAdmin, uid, useAdmin } from "@/lib/store"
import type { BlogPost, CmsPage, ContactMessageStatus, ContentStatus } from "@/lib/types"
import { cn } from "@/lib/utils"

type Tab = "blog" | "pages" | "inbox"

export function ContentPage() {
  const s = useAdmin()
  const [params, setParams] = useSearchParams()
  const wanted = params.get("tab")
  const tab: Tab = wanted === "pages" || wanted === "inbox" ? wanted : "blog"
  const setTab = (next: Tab) => setParams(next === "blog" ? {} : { tab: next }, { replace: true })
  const [post, setPost] = useState<BlogPost | null>(null)
  const [page, setPage] = useState<CmsPage | null>(null)

  useEffect(() => {
    void admin.refreshMessages()
  }, [])

  const blankPage = (): CmsPage => ({
    id: uid("page"),
    title: "",
    slug: "",
    body: "",
    status: "draft",
    updatedAt: new Date().toISOString(),
    updatedBy: currentAdmin(s)?.name ?? "",
  })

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
        description="Blog articles, static website pages and messages from the contact form."
        actions={
          tab === "blog" ? (
            <button type="button" className={btn.primary} onClick={() => setPost(blank())}>
              <TbPlus />
              New article
            </button>
          ) : (
            tab === "pages" && (
              <button type="button" className={btn.primary} onClick={() => setPage(blankPage())}>
                <TbPlus />
                New page
              </button>
            )
          )
        }
      />
      <Tabs
        className="mb-4"
        value={tab}
        onChange={setTab}
        items={[
          { value: "blog", label: "Blog", count: s.posts.length },
          { value: "pages", label: "Website pages", count: s.pages.length },
          { value: "inbox", label: "Contact inbox", count: s.messages.filter((m) => m.status === "new").length },
        ]}
      />
      {tab === "blog" && <Blog onEdit={setPost} />}
      {tab === "pages" && <Pages onEdit={setPage} />}
      {tab === "inbox" && <Inbox />}
      {post && <PostModal value={post} onClose={() => setPost(null)} />}
      {page && <PageModal value={page} onClose={() => setPage(null)} />}
    </>
  )
}

function Blog({ onEdit }: { onEdit: (p: BlogPost) => void }) {
  const s = useAdmin()
  const [q, setQ] = useState("")
  const [status, setStatus] = useState<"all" | ContentStatus>("all")
  const [cat, setCat] = useState("all")
  const rows = s.posts
    .filter((p) => status === "all" || p.status === status)
    .filter((p) => cat === "all" || p.category === cat)
    .filter((p) => !q || p.title.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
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
        {rows.map((p) => (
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
        {rows.length === 0 && <TableEmpty cols={7} />}
      </Table>
    </Card>
  )
}

function Pages({ onEdit }: { onEdit: (p: CmsPage) => void }) {
  const s = useAdmin()
  return (
    <Card>
      <Table
        head={
          <>
            <th>Page</th>
            <th>URL</th>
            <th>Status</th>
            <th>Last edited</th>
            <th className="w-44" />
          </>
        }
      >
        {s.pages.map((p) => (
          <tr key={p.id}>
            <td className="font-semibold">{p.title}</td>
            <td className="font-mono text-xs text-muted-foreground">/{p.slug}</td>
            <td>
              <ContentBadge status={p.status} />
            </td>
            <td className="text-xs text-muted-foreground">
              {timeAgo(p.updatedAt)} by {p.updatedBy}
            </td>
            <td className="whitespace-nowrap">
              <button type="button" className={cn(btn.ghost, btn.sm)} onClick={() => onEdit(p)}>
                <TbPencil />
                Edit
              </button>
              {p.status === "published" && (
                <a href={`${SITE_URL}/${p.slug}`} target="_blank" rel="noreferrer" className={cn(btn.ghost, btn.sm)}>
                  <TbExternalLink />
                  View
                </a>
              )}
            </td>
          </tr>
        ))}
        {s.pages.length === 0 && <TableEmpty cols={5} />}
      </Table>
    </Card>
  )
}

function Inbox() {
  const s = useAdmin()
  const [status, setStatus] = useState<"all" | ContactMessageStatus>("all")
  const rows = s.messages.filter((m) => status === "all" || m.status === status).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const [openId, setOpenId] = useState(rows[0]?.id)
  const m = s.messages.find((x) => x.id === openId)

  return (
    <div className="grid gap-4 lg:grid-cols-[24rem_1fr]">
      <Card className="overflow-hidden">
        <Toolbar>
          <FilterSelect label="Status" value={status} onChange={setStatus} options={[{ value: "all", label: "All messages" }, ...Object.entries(MESSAGE_STATUS_LABELS).map(([v, l]) => ({ value: v as ContactMessageStatus, label: l }))]} className="w-full" />
        </Toolbar>
        <ul className="max-h-[36rem] divide-y overflow-y-auto">
          {rows.map((x) => (
            <li key={x.id}>
              <button
                type="button"
                onClick={() => {
                  setOpenId(x.id)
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
          {rows.length === 0 && <li className="px-4 py-10 text-center text-sm text-muted-foreground">No messages.</li>}
        </ul>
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
  const isNew = !s.posts.some((p) => p.id === value.id)
  const slugTaken = s.posts.some((p) => p.slug === f.slug && p.id !== f.id)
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

function PageModal({ value, onClose }: { value: CmsPage; onClose: () => void }) {
  const s = useAdmin()
  const [f, setF] = useState(value)
  const isNew = !s.pages.some((p) => p.id === value.id)
  const save = (status: ContentStatus) => {
    void admin.savePage({ ...f, status }).then((saved) => {
      if (!saved) return
      toast.add({ title: status === "published" ? "Page published" : "Draft saved", type: "success", timeout: 1800 })
      onClose()
    })
  }
  return (
    <Modal
      open
      onClose={onClose}
      title={isNew ? "New page" : `Edit “${value.title}”`}
      description={`noetiq.exchange/${f.slug || "…"}`}
      className="sm:max-w-3xl"
      footer={
        <>
          <button type="button" className={btn.outline} onClick={() => save("draft")}>
            Save draft
          </button>
          <button type="button" className={btn.primary} onClick={() => save("published")}>
            <TbUpload />
            Publish
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Page title" htmlFor="pg-title">
          <input id="pg-title" className="field" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value, slug: isNew ? slugify(e.target.value) : f.slug })} />
        </Field>
        {isNew && (
          <Field label="URL slug" htmlFor="pg-slug" hint="Use about, terms, privacy or listing-policy for the site's standard links.">
            <input id="pg-slug" className="field font-mono text-xs" value={f.slug} onChange={(e) => setF({ ...f, slug: slugify(e.target.value) })} />
          </Field>
        )}
        <Field label="Content (Markdown)" htmlFor="pg-body">
          <textarea id="pg-body" rows={16} className="field h-auto py-2 font-mono text-xs leading-relaxed" value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} />
        </Field>
      </div>
    </Modal>
  )
}
