'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { logoutAction } from '@/app/(frontend)/auth/actions'
import { Brand } from './site-header'
import { BuildingIcon, ChartIcon, HeartIcon, HomeIcon, ShieldIcon, UserIcon } from './icons'

const icons = { HomeIcon, BuildingIcon, HeartIcon, UserIcon, ShieldIcon, ChartIcon }

export type PortalNavItem = {
  label: string
  href: string
  icon: keyof typeof icons
}

export function PortalNav({
  items,
  tone = 'light',
}: {
  items: PortalNavItem[]
  tone?: 'light' | 'dark'
}) {
  const pathname = usePathname()

  return (
    <nav className="mt-5 min-h-0 flex-1 space-y-1 overflow-y-auto pr-1">
      {items.map((item) => {
        const Icon = icons[item.icon]
        const active =
          pathname === item.href ||
          (!['/seller', '/buyer', '/super-admin'].includes(item.href) &&
            pathname.startsWith(`${item.href}/`))
        return (
          <Link
            key={item.label}
            href={item.href}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              active
                ? tone === 'dark'
                  ? 'bg-white text-[#14283F] shadow-sm'
                  : 'bg-[#167D83]/10 text-[#167D83]'
                : tone === 'dark'
                  ? 'text-white/60 hover:bg-white/8 hover:text-white'
                  : 'text-[#687684] hover:bg-[#F4F6F8] hover:text-[#14283F]'
            }`}
          >
            <span
              className={`grid size-7 shrink-0 place-items-center rounded-lg ${
                active && tone === 'dark' ? 'bg-[#167D83]/10 text-[#167D83]' : ''
              }`}
            >
              <Icon className="size-4" />
            </span>
            {item.label}
          </Link>
        )
      })}
    </nav>
  )
}

export function MobilePortalMenu({
  items,
  showLogout = true,
}: {
  items: PortalNavItem[]
  showLogout?: boolean
}) {
  const [open, setOpen] = useState(false)

  return (
    <div className="relative lg:hidden">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 rounded-full border border-[#D7DEE4] px-4 py-2 text-sm font-semibold text-[#14283F]"
      >
        <span className="flex flex-col gap-1">
          <span className="h-0.5 w-4 bg-current" />
          <span className="h-0.5 w-4 bg-current" />
          <span className="h-0.5 w-4 bg-current" />
        </span>
        Menu
      </button>
      {open && (
        <div className="fixed inset-0 top-0 z-50 bg-[#14283F]/35 backdrop-blur-sm">
          <div className="flex h-full w-[min(88vw,320px)] flex-col overflow-y-auto bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <Brand />
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-xs font-semibold uppercase tracking-[.14em] text-[#167D83]"
              >
                Close
              </button>
            </div>
            <PortalNav items={items} />
            {showLogout && (
              <form action={logoutAction} className="mt-5 border-t border-[#E2E7EB] pt-5">
                <button className="w-full rounded-xl border border-[#D7DEE4] px-4 py-3 text-sm font-semibold text-[#526170]">
                  Log out
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
