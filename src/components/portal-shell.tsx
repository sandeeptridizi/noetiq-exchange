import type { ReactNode } from 'react'
import Link from 'next/link'
import { Brand } from './site-header'
import { MobilePortalMenu, PortalNav, type PortalNavItem } from './portal-nav'
import { logoutAction } from '@/app/(frontend)/auth/actions'

export type NavItem = PortalNavItem

export function PortalShell({
  title,
  eyebrow,
  items,
  children,
  showLogout = true,
}: {
  title: string
  eyebrow: string
  items: NavItem[]
  children: ReactNode
  showLogout?: boolean
}) {
  return (
    <div className="min-h-screen bg-[#F6F7F8] text-[#14283F]">
      <aside className="fixed inset-y-0 left-0 z-40 hidden h-screen w-72 flex-col overflow-y-auto bg-[#14283F] p-5 lg:flex">
        <Brand light />
        <p className="mb-1 mt-8 px-3 text-[9px] font-bold uppercase tracking-[.2em] text-white/30">
          Workspace
        </p>
        <PortalNav items={items} tone="dark" />
        {showLogout && (
          <form action={logoutAction} className="mt-4 border-t border-white/10 pt-4">
            <button className="w-full rounded-xl border border-white/15 px-4 py-3 text-sm font-semibold text-white/70 transition hover:bg-white/8 hover:text-white">
              Log out
            </button>
          </form>
        )}
      </aside>
      <main className="lg:pl-72">
        <header className="sticky top-0 z-30 flex h-20 items-center justify-between border-b border-[#E5E9EC] bg-white/90 px-5 backdrop-blur-xl sm:px-7 lg:px-10">
          <div className="flex items-center gap-4">
            <MobilePortalMenu items={items} showLogout={showLogout} />
            <h1 className="text-lg font-semibold tracking-[-.01em]">{title}</h1>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="hidden rounded-full border border-[#D7DEE4] bg-white px-4 py-2 text-sm font-medium transition hover:border-[#167D83] hover:text-[#167D83] sm:block"
            >
              View marketplace
            </Link>
            <span className="rounded-full bg-[#167D83]/10 px-3 py-2 text-[10px] font-bold uppercase tracking-[.16em] text-[#167D83] sm:px-4">
              {eyebrow}
            </span>
          </div>
        </header>
        <div className="mx-auto w-full max-w-[1500px] p-5 sm:p-7 lg:p-10">{children}</div>
      </main>
    </div>
  )
}
