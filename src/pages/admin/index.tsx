import type { ReactNode } from 'react'
import ProductManagementPage from './products'
import AdminLayout from './Layout'
import AdminOrdersPage from './orders/AdminOrdersPage'
import AdminDashboardPage from './DashboardPage'
export type { AdminDashboardPageProps as AdminDashboardProps } from './DashboardPage'

export interface AdminRouteProps {
  isAdmin?: boolean
  children?: ReactNode
  fallback?: ReactNode
}

export function AdminAccessDenied() {
  return (
    <div className="mx-auto max-w-xl rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-left">
      <p className="text-sm font-medium uppercase tracking-[0.12em] text-destructive">Access denied</p>
      <h2 className="mt-3 text-2xl font-semibold text-foreground">Admin access required</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        This area is for authorized administrators only. Backend authorization remains the final enforcement point.
      </p>
      <a className="mt-4 inline-block text-sm text-primary underline" href="/">
        Return to products
      </a>
    </div>
  )
}

export function AdminRoute({ isAdmin = false, children, fallback }: AdminRouteProps) {
  if (!isAdmin) {
    return <>{fallback ?? <AdminAccessDenied />}</>
  }

  return <>{children}</>
}

function AdminReportsPage() {
  return (
    <AdminLayout title="Reports">
      <p className="text-sm text-muted-foreground">Reports data is not connected yet.</p>
    </AdminLayout>
  )
}

export const adminRoutes = [
  { path: '/admin', label: 'Dashboard', element: <AdminDashboardPage /> },
  { path: '/admin/products', label: 'Products', element: <ProductManagementPage /> },
  { path: '/admin/orders', label: 'Orders', element: <AdminOrdersPage /> },
  { path: '/admin/reports', label: 'Reports', element: <AdminReportsPage /> },
]

export { AdminLayout }
export { AdminDashboardPage }
export default AdminDashboardPage
