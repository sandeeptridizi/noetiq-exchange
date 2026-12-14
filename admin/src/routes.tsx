import type { ReactNode } from "react"
import { Link, type RouteObject } from "react-router"
import { TbCompass } from "react-icons/tb"

import { AppShell, RequirePermission } from "@/components/layout/app-shell"
import { btn, EmptyState } from "@/components/shared"
import type { Permission } from "@/lib/types"
import { AdsPage } from "@/pages/ads"
import { LoginPage } from "@/pages/auth"
import { BuyersPage } from "@/pages/buyers"
import { CategoriesPage, LocationsPage } from "@/pages/catalog"
import { ContentPage, WebsitePagesPage } from "@/pages/content"
import { DashboardPage } from "@/pages/dashboard"
import { LeadsPage } from "@/pages/leads"
import { ListingsPage } from "@/pages/listings"
import { NotificationsPage } from "@/pages/notifications"
import { PaymentsPage } from "@/pages/payments"
import { ReportsPage } from "@/pages/reports"
import { SellersPage, VerificationsPage } from "@/pages/sellers"
import { SettingsPage } from "@/pages/settings"
import { StaffPage } from "@/pages/staff"
import { SubscriptionsPage } from "@/pages/subscriptions"

function NotFound() {
  return (
    <EmptyState
      icon={TbCompass}
      title="Page not found"
      body="The page you're looking for doesn't exist or has moved."
      action={
        <Link to="/" className={btn.primary}>
          Go to dashboard
        </Link>
      }
    />
  )
}

const guard = (perm: Permission, el: ReactNode) => <RequirePermission perm={perm}>{el}</RequirePermission>

export const routes: RouteObject[] = [
  { path: "/login", element: <LoginPage /> },
  {
    element: <AppShell />,
    children: [
      { path: "/", element: guard("dashboard", <DashboardPage />) },
      { path: "/reports", element: guard("reports", <ReportsPage />) },
      { path: "/sellers", element: guard("users", <SellersPage />) },
      { path: "/verifications", element: guard("users", <VerificationsPage />) },
      { path: "/buyers", element: guard("users", <BuyersPage />) },
      { path: "/staff", element: guard("settings", <StaffPage />) },
      { path: "/listings", element: guard("listings", <ListingsPage />) },
      { path: "/categories", element: guard("catalog", <CategoriesPage />) },
      { path: "/locations", element: guard("catalog", <LocationsPage />) },
      { path: "/leads", element: guard("leads", <LeadsPage />) },
      { path: "/subscriptions", element: guard("billing", <SubscriptionsPage />) },
      { path: "/payments", element: guard("billing", <PaymentsPage />) },
      { path: "/ads", element: guard("ads", <AdsPage />) },
      { path: "/content", element: guard("content", <ContentPage />) },
      { path: "/pages", element: guard("content", <WebsitePagesPage />) },
      { path: "/notifications", element: guard("notifications", <NotificationsPage />) },
      { path: "/settings", element: guard("settings", <SettingsPage />) },
      { path: "*", element: <NotFound /> },
    ],
  },
]
