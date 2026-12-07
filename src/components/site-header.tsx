import Link from 'next/link'
import { HomeIcon } from './icons'
import type { AppUser } from '@/lib/app-auth'
import { logoutAction } from '@/app/(frontend)/auth/actions'

export function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link
      href="/"
      className={`flex items-center gap-2.5 font-semibold tracking-tight ${light ? 'text-white' : 'text-[#14283F]'}`}
    >
      <span className="grid size-9 place-items-center rounded-full bg-[#167D83] text-white">
        <HomeIcon className="size-4.5" />
      </span>
      <span className="flex items-baseline gap-2">
        <span className="text-lg font-bold tracking-[.12em]">NOETIQ</span>
        <span
          className={`text-[10px] font-semibold uppercase tracking-[.18em] ${light ? 'text-[#D2B477]' : 'text-[#167D83]'}`}
        >
          Exchange
        </span>
      </span>
    </Link>
  )
}

export function SiteHeader({ user }: { user: AppUser | null }) {
  const portal =
    user?.role === 'seller' ? '/seller' : user?.role === 'super-admin' ? '/super-admin' : '/buyer'
  return (
    <header className="absolute inset-x-0 top-0 z-30 border-b border-white/15">
      <div className="mx-auto flex h-20 max-w-[1440px] items-center justify-between px-6 lg:px-12">
        <Brand light />
        <nav className="hidden items-center gap-8 text-sm text-white/80 md:flex">
          <Link href="#properties" className="transition hover:text-white">
            Properties
          </Link>
          <Link href="#how-it-works" className="transition hover:text-white">
            How it works
          </Link>
          <Link href="#for-sellers" className="transition hover:text-white">
            For sellers
          </Link>
          <Link href="#about" className="transition hover:text-white">
            About us
          </Link>
        </nav>
        <div className="flex items-center gap-3">
          {user ? (
            <>
              <Link
                href={portal}
                className="rounded-full border border-white/30 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-white/10"
              >
                My portal
              </Link>
              <form action={logoutAction} className="hidden sm:block">
                <button className="rounded-full bg-[#D2B477] px-5 py-2.5 text-sm font-semibold text-[#14283F]">
                  Sign out
                </button>
              </form>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="hidden px-3 py-2 text-sm font-medium text-white sm:block"
              >
                Log in
              </Link>
              <Link
                href="/register"
                className="rounded-full bg-[#D2B477] px-5 py-2.5 text-sm font-semibold text-[#14283F] transition hover:bg-[#dfc78f]"
              >
                Join NOETIQ
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
