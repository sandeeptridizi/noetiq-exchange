import type { ReactNode } from 'react'
import Link from 'next/link'
import { Brand } from './site-header'
import { ShieldIcon } from './icons'

export function SellerAuthShell({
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
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_20%,rgba(22,125,131,.45),transparent_34%),radial-gradient(circle_at_10%_80%,rgba(210,180,119,.22),transparent_30%)]" />
        <div className="relative">
          <Brand light />
        </div>
        <div className="relative my-auto max-w-xl">
          <div className="mb-8 grid size-14 place-items-center rounded-2xl bg-[#D2B477] text-[#14283F]">
            <ShieldIcon className="size-7" />
          </div>
          <p className="text-xs font-bold uppercase tracking-[.2em] text-[#D2B477]">
            Seller workspace
          </p>
          <h2 className="mt-4 font-serif text-5xl leading-[1.12]">
            Your portfolio. One clear command center.
          </h2>
          <p className="mt-6 max-w-lg leading-8 text-white/60">
            Publish property, nurture qualified leads, manage projects, and grow your presence.
          </p>
        </div>
        <div className="relative grid grid-cols-3 gap-4 border-t border-white/10 pt-6 text-xs text-white/50">
          <span>Verified sellers</span>
          <span>Protected data</span>
          <span>Focused insights</span>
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
