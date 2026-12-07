import type { ReactNode } from 'react'
import Link from 'next/link'
import { ArrowIcon } from './icons'

export function SellerPageHeader({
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
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#758290]">{copy}</p>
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

export function SellerCard({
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
      <div className="flex items-center justify-between border-b border-[#F0F2F4] px-5 py-4.5 sm:px-6">
        <div>
          <h3 className="text-base font-semibold">{title}</h3>
          {subtitle && <p className="mt-1 text-xs text-[#7B8793]">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div className="p-6">{children}</div>
    </section>
  )
}

export function StatusBadge({
  children,
  tone = 'teal',
}: {
  children: ReactNode
  tone?: 'teal' | 'gold' | 'navy' | 'grey' | 'red'
}) {
  const tones = {
    teal: 'bg-[#167D83]/10 text-[#167D83]',
    gold: 'bg-[#D2B477]/20 text-[#80642E]',
    navy: 'bg-[#14283F]/10 text-[#14283F]',
    grey: 'bg-[#EEF1F3] text-[#687684]',
    red: 'bg-red-50 text-red-700',
  }
  return (
    <span className={`rounded-full px-3 py-1 text-[11px] font-semibold ${tones[tone]}`}>
      {children}
    </span>
  )
}

export function FormField({
  label,
  value,
  placeholder,
  type = 'text',
}: {
  label: string
  value?: string
  placeholder?: string
  type?: string
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-semibold text-[#526170]">{label}</span>
      <input
        type={type}
        defaultValue={value}
        placeholder={placeholder}
        className="w-full rounded-xl border border-[#DCE2E7] bg-white px-4 py-3 text-sm text-[#14283F] outline-none transition focus:border-[#167D83] focus:ring-3 focus:ring-[#167D83]/10"
      />
    </label>
  )
}

export function MiniMetric({
  label,
  value,
  detail,
}: {
  label: string
  value: string
  detail: string
}) {
  return (
    <div className="rounded-2xl border border-[#E5E9EC] bg-white p-5 shadow-[0_1px_2px_rgba(20,40,63,.03)]">
      <p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#84909B]">{label}</p>
      <p className="mt-3 text-3xl font-semibold tracking-[-.04em] text-[#14283F]">{value}</p>
      <p className="mt-2 text-xs text-[#7B8793]">{detail}</p>
    </div>
  )
}
