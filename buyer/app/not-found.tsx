import Link from "next/link"

import { Logo } from "@/components/brand/logo"

export default function NotFound() {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center px-6 text-center">
      <Logo />
      <p className="mt-10 font-heading text-7xl font-extrabold text-primary/15 dark:text-foreground/15">404</p>
      <h1 className="mt-2 text-2xl font-bold">This property isn&apos;t on the market</h1>
      <p className="mt-2 max-w-md text-muted-foreground">
        The listing may have been sold, leased or removed by the seller. Try a fresh search.
      </p>
      <div className="mt-6 flex gap-3">
        <Link href="/search" className="inline-flex h-11 items-center rounded-full bg-brand px-6 font-semibold text-brand-foreground hover:bg-brand/90">
          Search properties
        </Link>
        <Link href="/" className="inline-flex h-11 items-center rounded-full border px-6 font-semibold hover:bg-muted">
          Go home
        </Link>
      </div>
    </div>
  )
}
