import type { ReactNode } from 'react'
import Link from 'next/link'
import { ArrowIcon } from './icons'

export function AdminPageHeader({
  eyebrow,
  title,
  copy,
  action,
}: {
  eyebrow: string
  title: string
  copy: string
  action?: { label: string; href: string }
}) {
  return (
    <div className="mb-7 flex flex-col justify-between gap-5 md:flex-row md:items-end">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[.18em] text-[#167D83]">{eyebrow}</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-[-.03em] text-[#14283F]">{title}</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-[#758290]">{copy}</p>
      </div>
      {action && (
        <Link
          href={action.href}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#167D83] px-5 py-3 text-sm font-semibold text-white"
        >
          {action.label}
          <ArrowIcon className="size-4" />
        </Link>
      )}
    </div>
  )
}

export function AdminMetric({
  label,
  value,
  detail,
  tone = 'light',
}: {
  label: string
  value: string
  detail: string
  tone?: 'light' | 'teal' | 'navy'
}) {
  const styles = {
    light: 'border-[#E5E9EC] bg-white text-[#14283F]',
    teal: 'border-[#167D83] bg-[#167D83] text-white',
    navy: 'border-[#14283F] bg-[#14283F] text-white',
  }
  return (
    <div className={`rounded-2xl border p-5 shadow-[0_1px_2px_rgba(20,40,63,.03)] ${styles[tone]}`}>
      <p
        className={`text-[10px] font-bold uppercase tracking-[.15em] ${tone === 'light' ? 'text-[#84909B]' : 'text-white/55'}`}
      >
        {label}
      </p>
      <p className="mt-3 text-3xl font-semibold tracking-[-.04em]">{value}</p>
      <p className={`mt-2 text-xs ${tone === 'light' ? 'text-[#7B8793]' : 'text-white/60'}`}>
        {detail}
      </p>
    </div>
  )
}

export function AdminCard({
  title,
  subtitle,
  action,
  children,
  className = '',
}: {
  title: string
  subtitle?: string
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section
      className={`overflow-hidden rounded-2xl border border-[#E5E9EC] bg-white shadow-[0_1px_2px_rgba(20,40,63,.03)] ${className}`}
    >
      <div className="flex items-start justify-between gap-4 border-b border-[#F0F2F4] px-5 py-4.5 sm:px-6">
        <div>
          <h3 className="text-base font-semibold text-[#14283F]">{title}</h3>
          {subtitle && <p className="mt-1 text-xs leading-5 text-[#7B8793]">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div className="p-5 sm:p-6">{children}</div>
    </section>
  )
}

export function AdminStatus({
  children,
  tone = 'teal',
}: {
  children: ReactNode
  tone?: 'teal' | 'gold' | 'navy' | 'grey' | 'red'
}) {
  const styles = {
    teal: 'bg-[#167D83]/10 text-[#167D83]',
    gold: 'bg-[#D2B477]/20 text-[#80642E]',
    navy: 'bg-[#14283F]/10 text-[#14283F]',
    grey: 'bg-[#EEF1F3] text-[#687684]',
    red: 'bg-red-50 text-red-700',
  }
  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-[11px] font-semibold ${styles[tone]}`}
    >
      {children}
    </span>
  )
}

export function SetupNotice({
  title = 'Configuration blueprint',
  children,
}: {
  title?: string
  children: ReactNode
}) {
  return (
    <div className="rounded-2xl border border-[#D2B477]/55 bg-[#D2B477]/10 px-5 py-4">
      <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#80642E]">{title}</p>
      <p className="mt-2 text-sm leading-6 text-[#665431]">{children}</p>
    </div>
  )
}

export function EmptyAdminState({ title, copy }: { title: string; copy: string }) {
  return (
    <div className="rounded-xl border border-dashed border-[#CCD4DA] bg-[#F8FAFB] px-6 py-10 text-center">
      <div className="mx-auto mb-4 size-10 rounded-full bg-[#167D83]/10 ring-8 ring-[#167D83]/5" />
      <h4 className="font-semibold text-[#14283F]">{title}</h4>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#788592]">{copy}</p>
    </div>
  )
}

export function AdminProtectedPreview({
  eyebrow,
  title,
  copy,
  metrics,
}: {
  eyebrow: string
  title: string
  copy: string
  metrics: string[]
}) {
  return (
    <>
      <AdminPageHeader eyebrow={eyebrow} title={title} copy={copy} />
      <SetupNotice title="Read-only public preview">
        Login authentication has been removed from the panel interface. Private marketplace records
        remain hidden to protect user identities, enquiries, and moderation data.
      </SetupNotice>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((label, index) => (
          <AdminMetric
            key={label}
            label={label}
            value={index === metrics.length - 1 ? '—' : '0'}
            detail="Protected live data"
            tone={index === 1 ? 'teal' : 'light'}
          />
        ))}
      </div>
      <AdminCard
        title="Live records are protected"
        subtitle="The complete interface remains available for review"
        className="mt-6"
      >
        <EmptyAdminState
          title="Preview mode"
          copy="Navigation and configuration screens are available without login. Live operational records require an authorised Super Admin session and are not exposed publicly."
        />
      </AdminCard>
    </>
  )
}

export function ModuleList({
  items,
}: {
  items: Array<{ title: string; copy: string; status?: string }>
}) {
  return (
    <div className="divide-y divide-[#EDF0F2]">
      {items.map((item) => (
        <div
          key={item.title}
          className="flex items-start justify-between gap-5 py-4 first:pt-0 last:pb-0"
        >
          <div>
            <p className="text-sm font-semibold text-[#14283F]">{item.title}</p>
            <p className="mt-1 text-xs leading-5 text-[#7B8793]">{item.copy}</p>
          </div>
          {item.status && <AdminStatus tone="grey">{item.status}</AdminStatus>}
        </div>
      ))}
    </div>
  )
}
