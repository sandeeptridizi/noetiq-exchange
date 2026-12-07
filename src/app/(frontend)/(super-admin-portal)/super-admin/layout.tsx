import type { ReactNode } from 'react'
import { PortalShell, type NavItem } from '@/components/portal-shell'
import { getCurrentUser } from '@/lib/app-auth'

const adminNavigation: NavItem[] = [
  { label: 'Dashboard', href: '/super-admin', icon: 'HomeIcon' },
  { label: 'User management', href: '/super-admin/users', icon: 'UserIcon' },
  { label: 'Seller management', href: '/super-admin/sellers', icon: 'UserIcon' },
  { label: 'Property management', href: '/super-admin/properties', icon: 'BuildingIcon' },
  { label: 'Categories & locations', href: '/super-admin/taxonomy', icon: 'ChartIcon' },
  { label: 'CRM & leads', href: '/super-admin/crm', icon: 'HeartIcon' },
  { label: 'Subscriptions & payments', href: '/super-admin/billing', icon: 'ShieldIcon' },
  { label: 'Advertisements', href: '/super-admin/advertisements', icon: 'ChartIcon' },
  { label: 'Blogs management', href: '/super-admin/blogs', icon: 'BuildingIcon' },
  { label: 'Reports & analytics', href: '/super-admin/reports', icon: 'ChartIcon' },
  { label: 'System settings', href: '/super-admin/settings', icon: 'ShieldIcon' },
]

export default async function SuperAdminLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser()
  const authorised = user?.role === 'super-admin'

  return (
    <PortalShell
      title="Marketplace control"
      eyebrow={authorised ? 'NOETIQ Control' : 'Public Preview'}
      items={adminNavigation}
      showLogout={authorised}
    >
      {children}
    </PortalShell>
  )
}
