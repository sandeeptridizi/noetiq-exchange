import type { ReactNode } from 'react'
import { redirect } from 'next/navigation'
import { PortalShell, type NavItem } from '@/components/portal-shell'
import { getCurrentUser } from '@/lib/app-auth'

const buyerNavigation: NavItem[] = [
  { label: 'Dashboard', href: '/buyer', icon: 'HomeIcon' },
  { label: 'Explore properties', href: '/buyer/explore', icon: 'BuildingIcon' },
  { label: 'Saved properties', href: '/buyer/saved', icon: 'HeartIcon' },
  { label: 'My enquiries', href: '/buyer/enquiries', icon: 'ShieldIcon' },
  { label: 'Profile & settings', href: '/buyer/profile', icon: 'UserIcon' },
]

export default async function BuyerLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser()
  if (!user) redirect('/buyer/login')
  if (user.role !== 'buyer') redirect(user.role === 'seller' ? '/seller' : '/super-admin')

  return (
    <PortalShell title="Buyer workspace" eyebrow="NOETIQ Member" items={buyerNavigation}>
      {children}
    </PortalShell>
  )
}
