import type { ReactNode } from 'react'
import { PublicFooter, PublicHeader } from '@/components/public-site'

export default function WebsiteLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <PublicHeader />
      <main>{children}</main>
      <PublicFooter />
    </>
  )
}
