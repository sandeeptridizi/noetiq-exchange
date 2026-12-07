import type { ReactNode } from 'react'
import { ArrowIcon } from './icons'

export function StatCard({
  label,
  value,
  note,
  accent = false,
}: {
  label: string
  value: string
  note: string
  accent?: boolean
}) {
  return (
    <div
      className={`rounded-2xl border p-6 ${accent ? 'border-[#167D83] bg-[#167D83] text-white' : 'border-[#E2E7EB] bg-white'}`}
    >
      <p
        className={`text-xs font-semibold uppercase tracking-[.14em] ${accent ? 'text-white/65' : 'text-[#7A8794]'}`}
      >
        {label}
      </p>
      <p className="mt-3 font-serif text-4xl font-semibold">{value}</p>
      <p className={`mt-2 text-xs ${accent ? 'text-white/65' : 'text-[#7A8794]'}`}>{note}</p>
    </div>
  )
}

export function Panel({
  title,
  action,
  children,
}: {
  title: string
  action?: string
  children: ReactNode
}) {
  return (
    <section className="rounded-2xl border border-[#E2E7EB] bg-white p-6">
      <div className="mb-6 flex items-center justify-between">
        <h2 className="font-serif text-xl font-semibold">{title}</h2>
        {action && (
          <button className="flex items-center gap-2 text-sm font-semibold text-[#167D83]">
            {action}
            <ArrowIcon className="size-4" />
          </button>
        )}
      </div>
      {children}
    </section>
  )
}

export function EmptyState({ title, copy, cta }: { title: string; copy: string; cta: string }) {
  return (
    <div className="rounded-xl border border-dashed border-[#C9D1D8] bg-[#F9FAFB] px-6 py-10 text-center">
      <div className="mx-auto mb-4 size-10 rounded-full bg-[#D2B477]/25" />
      <h3 className="font-semibold">{title}</h3>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[#788592]">{copy}</p>
      <button className="mt-5 rounded-full bg-[#14283F] px-5 py-2.5 text-sm font-semibold text-white">
        {cta}
      </button>
    </div>
  )
}
