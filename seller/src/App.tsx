import { createBrowserRouter, Link, RouterProvider, useParams } from "react-router"
import { CompassIcon } from "lucide-react"

import { AppShell } from "@/components/layout/app-shell"
import { btn, EmptyState } from "@/components/shared"
import { AnalyticsPage } from "@/pages/analytics"
import { AuthLayout, LoginPage, RegisterPage } from "@/pages/auth"
import { DashboardPage } from "@/pages/dashboard"
import { LeadsPage } from "@/pages/leads"
import { ListingFormPage } from "@/pages/listing-form"
import { ListingsPage } from "@/pages/listings"
import { NotificationsPage } from "@/pages/notifications"
import { ProfilePage } from "@/pages/profile"
import { ProjectDetailPage, ProjectsPage } from "@/pages/projects"
import { SiteVisitsPage } from "@/pages/site-visits"
import { SubscriptionPage } from "@/pages/subscription"

function NotFound() {
  return (
    <EmptyState
      icon={CompassIcon}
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

/** Remount the wizard when moving between listings so its form state resets. */
function EditListing() {
  const { id } = useParams()
  return <ListingFormPage key={id} />
}

const router = createBrowserRouter([
  {
    element: <AuthLayout />,
    children: [
      { path: "/login", element: <LoginPage /> },
      { path: "/register", element: <RegisterPage /> },
    ],
  },
  {
    element: <AppShell />,
    children: [
      { path: "/", element: <DashboardPage /> },
      { path: "/listings", element: <ListingsPage /> },
      { path: "/listings/new", element: <ListingFormPage key="new" /> },
      { path: "/listings/:id/edit", element: <EditListing /> },
      { path: "/projects", element: <ProjectsPage /> },
      { path: "/projects/:id", element: <ProjectDetailPage /> },
      { path: "/leads", element: <LeadsPage /> },
      { path: "/site-visits", element: <SiteVisitsPage /> },
      { path: "/analytics", element: <AnalyticsPage /> },
      { path: "/subscription", element: <SubscriptionPage /> },
      { path: "/profile", element: <ProfilePage /> },
      { path: "/notifications", element: <NotificationsPage /> },
      { path: "*", element: <NotFound /> },
    ],
  },
])

export function App() {
  return <RouterProvider router={router} />
}

export default App
