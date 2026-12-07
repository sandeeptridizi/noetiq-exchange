import type { ReactNode } from 'react'
import { redirect } from 'next/navigation'
import { PortalShell, type NavItem } from '@/components/portal-shell'
import { getCurrentUser } from '@/lib/app-auth'

const sellerNavigation: NavItem[] = [
  { label: 'Dashboard', href: '/seller', icon: 'HomeIcon' },
  { label: 'My profile', href: '/seller/profile', icon: 'UserIcon' },
  { label: 'My properties', href: '/seller/properties', icon: 'BuildingIcon' },
  { label: 'My projects', href: '/seller/projects', icon: 'ShieldIcon' },
  { label: 'Enquiries & leads', href: '/seller/leads', icon: 'HeartIcon' },
  { label: 'Subscription & payments', href: '/seller/billing', icon: 'ChartIcon' },
  { label: 'Advertisements', href: '/seller/advertisements', icon: 'BuildingIcon' },
  { label: 'Notifications', href: '/seller/notifications', icon: 'HeartIcon' },
  { label: 'Settings & support', href: '/seller/settings', icon: 'ShieldIcon' },
]

export default async function SellerLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser()
  if (!user) redirect('/seller/login')
  if (user.role !== 'seller') redirect(user.role === 'buyer' ? '/buyer' : '/super-admin')

  return (
    <PortalShell title="Seller workspace" eyebrow="NOETIQ Partner" items={sellerNavigation}>
      {children}
    </PortalShell>
  )
}
