import type { ReactNode } from 'react'
import Link from 'next/link'
import { Brand } from './site-header'
import { SearchIcon } from './icons'

export function BuyerAuthShell({
  eyebrow,
  title,
  copy,
  children,
}: {
  eyebrow: string
  title: string
  copy: string
  children: ReactNode
}) {
  return (
    <main className="grid min-h-screen bg-[#F4F6F8] lg:grid-cols-[1fr_.82fr]">
      <div className="relative hidden overflow-hidden bg-[#14283F] p-12 text-white lg:flex lg:flex-col">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_75%_25%,rgba(22,125,131,.5),transparent_35%),radial-gradient(circle_at_15%_80%,rgba(210,180,119,.2),transparent_32%)]" />
        <div className="relative">
          <Brand light />
        </div>
        <div className="relative my-auto max-w-xl">
          <div className="mb-8 grid size-14 place-items-center rounded-2xl bg-[#D2B477] text-[#14283F]">
            <SearchIcon className="size-7" />
          </div>
          <p className="text-xs font-bold uppercase tracking-[.2em] text-[#D2B477]">
            Buyer intelligence
          </p>
          <h2 className="mt-4 font-serif text-5xl leading-[1.12]">
            Find with clarity. Decide with confidence.
          </h2>
          <p className="mt-6 max-w-lg leading-8 text-white/60">
            Explore verified opportunities, organize your shortlist, and keep every enquiry in one
            focused workspace.
          </p>
        </div>
        <div className="relative grid grid-cols-3 gap-4 border-t border-white/10 pt-6 text-xs text-white/50">
          <span>Verified listings</span>
          <span>Structured search</span>
          <span>Private enquiries</span>
        </div>
      </div>
      <div className="flex flex-col px-6 py-8 sm:px-12 lg:px-20">
        <div className="flex items-center justify-between lg:justify-end">
          <span className="lg:hidden">
            <Brand />
          </span>
          <Link href="/" className="text-sm font-semibold text-[#167D83]">
            Back to marketplace
          </Link>
        </div>
        <div className="my-auto w-full max-w-md py-12">
          <p className="text-xs font-bold uppercase tracking-[.18em] text-[#167D83]">{eyebrow}</p>
          <h1 className="mt-3 font-serif text-4xl font-semibold text-[#14283F]">{title}</h1>
          <p className="mt-3 text-sm leading-6 text-[#758290]">{copy}</p>
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </main>
  )
}
