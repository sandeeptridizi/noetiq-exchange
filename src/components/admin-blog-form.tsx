'use client'

import { useActionState } from 'react'
import {
  createBlogAction,
  deleteBlogAction,
  type BlogActionState,
  updateBlogAction,
} from '@/app/(frontend)/(super-admin-portal)/super-admin/blogs/actions'
import { AdminCard } from './admin-ui'

export type BlogFormValues = {
  title: string
  slug: string
  excerpt: string
  content: string
  category: string
  byline: string
}

const initialState: BlogActionState = {}
const inputClass =
  'w-full rounded-xl border border-[#DCE2E7] bg-white px-4 py-3 text-sm text-[#14283F] outline-none transition focus:border-[#167D83] focus:ring-3 focus:ring-[#167D83]/10'

function FieldError({ children }: { children?: string }) {
  return children ? <p className="mt-2 text-xs font-medium text-red-700">{children}</p> : null
}

export function AdminBlogForm({
  mode,
  id,
  values,
}: {
  mode: 'create' | 'edit'
  id?: string
  values?: BlogFormValues
}) {
  const saveAction = mode === 'edit' && id ? updateBlogAction.bind(null, id) : createBlogAction
  const deleteAction = id ? deleteBlogAction.bind(null, id) : deleteBlogAction.bind(null, '')
  const [state, formAction, pending] = useActionState(saveAction, initialState)
  const [deleteState, deleteFormAction, deleting] = useActionState(deleteAction, initialState)

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
      <form action={formAction} noValidate className="space-y-6">
        <AdminCard
          title="Article details"
          subtitle="Create a clear title, URL slug, and reader-facing summary"
        >
          <div className="grid gap-5 md:grid-cols-2">
            <label className="block md:col-span-2">
              <span className="mb-2 block text-xs font-semibold text-[#526170]">Blog title</span>
              <input
                name="title"
                defaultValue={values?.title}
                placeholder="e.g. A buyer’s guide to Bengaluru’s prime neighbourhoods"
                className={inputClass}
              />
              <FieldError>{state.fieldErrors?.title}</FieldError>
            </label>
            <label className="block">
              <span className="mb-2 block text-xs font-semibold text-[#526170]">URL slug</span>
              <input
                name="slug"
                defaultValue={values?.slug}
                placeholder="bengaluru-buyers-guide"
                className={inputClass}
              />
              <FieldError>{state.fieldErrors?.slug}</FieldError>
            </label>
            <label className="block">
              <span className="mb-2 block text-xs font-semibold text-[#526170]">Category</span>
              <select
                name="category"
                defaultValue={values?.category ?? 'market-insights'}
                className={inputClass}
              >
                <option value="market-insights">Market Insights</option>
                <option value="buying-guides">Buying Guides</option>
                <option value="selling-guides">Selling Guides</option>
                <option value="investment">Investment</option>
                <option value="lifestyle">Lifestyle</option>
                <option value="noetiq-news">NOETIQ News</option>
              </select>
              <FieldError>{state.fieldErrors?.category}</FieldError>
            </label>
            <label className="block md:col-span-2">
              <span className="mb-2 block text-xs font-semibold text-[#526170]">Excerpt</span>
              <textarea
                name="excerpt"
                defaultValue={values?.excerpt}
                rows={3}
                placeholder="Summarise the value of this article for readers."
                className={inputClass}
              />
              <FieldError>{state.fieldErrors?.excerpt}</FieldError>
            </label>
            <label className="block md:col-span-2">
              <span className="mb-2 block text-xs font-semibold text-[#526170]">Byline</span>
              <input
                name="byline"
                defaultValue={values?.byline ?? 'NOETIQ Editorial'}
                placeholder="NOETIQ Editorial"
                className={inputClass}
              />
              <FieldError>{state.fieldErrors?.byline}</FieldError>
            </label>
          </div>
        </AdminCard>
        <AdminCard title="Article body" subtitle="Write the complete editorial story">
          <label className="block">
            <span className="sr-only">Article body</span>
            <textarea
              name="content"
              defaultValue={values?.content}
              rows={18}
              placeholder="Write the full article here…"
              className={`${inputClass} leading-7`}
            />
            <FieldError>{state.fieldErrors?.content}</FieldError>
          </label>
        </AdminCard>
        {state.error && (
          <p className="rounded-xl bg-red-50 px-4 py-3 text-sm leading-6 text-red-700">
            {state.error}
          </p>
        )}
        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            name="intent"
            value="draft"
            disabled={pending}
            className="rounded-xl border border-[#CBD4DB] bg-white px-5 py-3 text-sm font-semibold text-[#14283F] disabled:opacity-60"
          >
            {pending ? 'Saving…' : 'Save as draft'}
          </button>
          <button
            name="intent"
            value="publish"
            disabled={pending}
            className="rounded-xl bg-[#167D83] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
          >
            {pending ? 'Publishing…' : mode === 'create' ? 'Publish blog' : 'Publish changes'}
          </button>
        </div>
      </form>
      <aside className="space-y-4 xl:sticky xl:top-28 xl:self-start">
        <div className="rounded-2xl bg-[#14283F] p-6 text-white">
          <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#D2B477]">
            Editorial workflow
          </p>
          <h3 className="mt-3 font-serif text-2xl">Draft, review, publish</h3>
          <p className="mt-3 text-sm leading-6 text-white/60">
            Drafts remain private. Publishing mades the latest version visible through public blog
            queries.
          </p>
        </div>
        {mode === 'edit' && (
          <form action={deleteFormAction}>
            <button
              disabled={deleting}
              className="w-full rounded-xl border border-red-200 bg-red-50 px-5 py-3 text-sm font-semibold text-red-700 disabled:opacity-60"
            >
              {deleting ? 'Deleting…' : 'Delete blog'}
            </button>
            {deleteState.error && (
              <p className="mt-3 text-xs leading-5 text-red-700">{deleteState.error}</p>
            )}
          </form>
        )}
      </aside>
    </div>
  )
}
