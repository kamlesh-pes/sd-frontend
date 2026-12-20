import { useEffect, useState } from 'react'
import Card, { CardBody } from '../../components/ui/Card'
import OrderStatusBadge from '../../components/order/OrderStatusBadge'
import { orderStatusStyles } from '../../components/order/orderStatusStyles'
import {
  getAdminDashboardOrders,
  getAdminDashboardTopProducts,
  listAdminDashboardOutOfStockProducts,
  type AdminDashboardOrderSummary,
  type AdminDashboardOutOfStockProduct,
  type AdminDashboardTopProduct,
  type DashboardOrderStatus,
  type DashboardOrdersPeriod,
  type DashboardTopProductsPeriod,
  type OutOfStockLimit,
} from '../../lib/api/admin/dashboard'
import AdminLayout from './Layout'

const orderPeriodOptions: Array<{ value: DashboardOrdersPeriod; label: string }> = [
  { value: 'LAST_1_DAY', label: 'Last 1 day' },
  { value: 'LAST_1_WEEK', label: 'Last 1 week' },
  { value: 'LAST_30_DAYS', label: 'Last 30 days' },
  { value: 'CURRENT_MONTH', label: 'Current month (UTC)' },
  { value: 'PREVIOUS_MONTH', label: 'Previous month (UTC)' },
]

const topProductPeriodOptions: Array<{ value: DashboardTopProductsPeriod; label: string }> = [
  { value: 'LAST_7_DAYS', label: 'Last 7 days' },
  { value: 'LAST_30_DAYS', label: 'Last 30 days' },
]

const outOfStockLimitOptions: OutOfStockLimit[] = [5, 10, 20]

const statusGroups: Array<{
  label: string
  statuses: Array<{ value: DashboardOrderStatus; label: string }>
}> = [
  {
    label: 'Pending, confirmed and shipped',
    statuses: [
      { value: 'PENDING', label: 'Pending' },
      { value: 'CONFIRMED', label: 'Confirmed' },
      { value: 'SHIPPED', label: 'Shipped' },
    ],
  },
  {
    label: 'Out for delivery and delivered',
    statuses: [
      { value: 'OUT_FOR_DELIVERY', label: 'Out for delivery' },
      { value: 'DELIVERED', label: 'Delivered' },
    ],
  },
]

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback
}

function MetricCard({ label, value }: { label: string; value: number }) {
  return (
    <Card>
      <CardBody>
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="mt-2 text-3xl font-bold text-foreground">{value.toLocaleString()}</p>
      </CardBody>
    </Card>
  )
}

function LoadingMessage() {
  return <p className="text-sm text-muted-foreground" role="status">Loading dashboard data...</p>
}

function ErrorMessage({ message }: { message: string }) {
  return <p className="text-sm text-destructive" role="alert">{message}</p>
}

export interface AdminDashboardPageProps {
  title?: string
}

export function AdminDashboardPage({ title = 'Admin dashboard' }: AdminDashboardPageProps) {
  const [ordersPeriod, setOrdersPeriod] = useState<DashboardOrdersPeriod>('LAST_1_DAY')
  const [orders, setOrders] = useState<AdminDashboardOrderSummary | null>(null)
  const [ordersLoading, setOrdersLoading] = useState(true)
  const [ordersError, setOrdersError] = useState<string | null>(null)

  const [topProductsPeriod, setTopProductsPeriod] = useState<DashboardTopProductsPeriod>('LAST_7_DAYS')
  const [topProducts, setTopProducts] = useState<AdminDashboardTopProduct[]>([])
  const [topProductsLoading, setTopProductsLoading] = useState(true)
  const [topProductsError, setTopProductsError] = useState<string | null>(null)

  const [outOfStockLimit, setOutOfStockLimit] = useState<OutOfStockLimit>(5)
  const [outOfStockProducts, setOutOfStockProducts] = useState<AdminDashboardOutOfStockProduct[]>([])
  const [outOfStockLoading, setOutOfStockLoading] = useState(true)
  const [outOfStockError, setOutOfStockError] = useState<string | null>(null)
  const maxStatusCount = orders ? Math.max(0, ...Object.values(orders.statusCounts)) : 0

  useEffect(() => {
    let active = true
    setOrders(null)
    setOrdersError(null)
    setOrdersLoading(true)
    void getAdminDashboardOrders(ordersPeriod)
      .then((data) => {
        if (active) setOrders(data)
      })
      .catch((error: unknown) => {
        if (active) setOrdersError(getErrorMessage(error, 'Unable to load order metrics.'))
      })
      .finally(() => {
        if (active) setOrdersLoading(false)
      })

    return () => {
      active = false
    }
  }, [ordersPeriod])

  useEffect(() => {
    let active = true
    setTopProducts([])
    setTopProductsError(null)
    setTopProductsLoading(true)
    void getAdminDashboardTopProducts(topProductsPeriod)
      .then((data) => {
        if (active) setTopProducts(data)
      })
      .catch((error: unknown) => {
        if (active) setTopProductsError(getErrorMessage(error, 'Unable to load top-selling products.'))
      })
      .finally(() => {
        if (active) setTopProductsLoading(false)
      })

    return () => {
      active = false
    }
  }, [topProductsPeriod])

  useEffect(() => {
    let active = true
    setOutOfStockProducts([])
    setOutOfStockError(null)
    setOutOfStockLoading(true)
    void listAdminDashboardOutOfStockProducts(outOfStockLimit)
      .then((data) => {
        if (active) setOutOfStockProducts(data)
      })
      .catch((error: unknown) => {
        if (active) setOutOfStockError(getErrorMessage(error, 'Unable to load out-of-stock products.'))
      })
      .finally(() => {
        if (active) setOutOfStockLoading(false)
      })

    return () => {
      active = false
    }
  }, [outOfStockLimit])

  return (
    <AdminLayout title={title}>
      <div className="space-y-8">
        <section aria-labelledby="dashboard-orders-heading" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="dashboard-orders-heading" className="text-xl font-semibold text-foreground">
                Orders
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Order totals and statuses for the selected period.
              </p>
            </div>
            <label className="grid gap-1 text-sm font-medium text-foreground">
              Order period
              <select
                aria-label="Orders period"
                className="rounded-md border border-border bg-background px-3 py-2"
                value={ordersPeriod}
                onChange={(event) => {
                  const selected = orderPeriodOptions.find((option) => option.value === event.currentTarget.value)
                  if (selected) setOrdersPeriod(selected.value)
                }}
              >
                {orderPeriodOptions.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </label>
          </div>

          {ordersLoading && <LoadingMessage />}
          {ordersError && <ErrorMessage message={ordersError} />}
          {orders && (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <MetricCard label="Total orders" value={orders.totalOrders} />
              </div>
              <div aria-label="Order status counts bar chart" className="space-y-5" role="group">
                {statusGroups.map((group) => (
                  <div key={group.label} className="space-y-3">
                    <h3 className="text-base font-semibold text-foreground">{group.label}</h3>
                    <ol className="space-y-3">
                      {group.statuses.map((status) => {
                        const count = orders.statusCounts[status.value]
                        const width = maxStatusCount ? `${(count / maxStatusCount) * 100}%` : '0%'
                        return (
                          <li key={status.value} className="flex items-center gap-3">
                            <span className="w-32 shrink-0">
                              <OrderStatusBadge status={status.value}>{status.label}</OrderStatusBadge>
                            </span>
                            <div aria-hidden="true" className="h-3 min-w-0 flex-1 overflow-hidden rounded-full bg-muted">
                              <div
                                className="h-full rounded-full transition-[width]"
                                data-status-bar={status.value}
                                style={{
                                  width,
                                  backgroundColor: orderStatusStyles[status.value].chartColor,
                                }}
                              />
                            </div>
                            <span className="w-12 shrink-0 text-right text-sm font-semibold text-foreground">
                              {count.toLocaleString()}
                            </span>
                          </li>
                        )
                      })}
                    </ol>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        <section aria-labelledby="dashboard-top-products-heading" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="dashboard-top-products-heading" className="text-xl font-semibold text-foreground">
                Top-selling products
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Cancelled orders are excluded.
              </p>
            </div>
            <label className="grid gap-1 text-sm font-medium text-foreground">
              Sales period
              <select
                aria-label="Top products period"
                className="rounded-md border border-border bg-background px-3 py-2"
                value={topProductsPeriod}
                onChange={(event) => {
                  const selected = topProductPeriodOptions.find(
                    (option) => option.value === event.currentTarget.value
                  )
                  if (selected) setTopProductsPeriod(selected.value)
                }}
              >
                {topProductPeriodOptions.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </label>
          </div>
          {topProductsLoading && <LoadingMessage />}
          {topProductsError && <ErrorMessage message={topProductsError} />}
          {!topProductsLoading && !topProductsError && (
            topProducts.length ? (
              <ol className="divide-y divide-border rounded-lg border border-border bg-surface">
                {topProducts.map((product, index) => (
                  <li key={product.id} className="flex items-center justify-between gap-4 px-4 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="text-sm font-semibold text-muted-foreground">{index + 1}.</span>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-foreground">{product.name}</p>
                        {product.sku && (
                          <p className="text-xs text-muted-foreground">SKU: {product.sku}</p>
                        )}
                      </div>
                    </div>
                    <span className="shrink-0 text-sm text-foreground">
                      {product.quantitySold.toLocaleString()} sold
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-muted-foreground">No products sold in this period.</p>
            )
          )}
        </section>

        <section aria-labelledby="dashboard-out-of-stock-heading" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="dashboard-out-of-stock-heading" className="text-xl font-semibold text-foreground">
                Out-of-stock products
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">Active products with no available stock.</p>
            </div>
            <label className="grid gap-1 text-sm font-medium text-foreground">
              Products to show
              <select
                aria-label="Out-of-stock product limit"
                className="rounded-md border border-border bg-background px-3 py-2"
                value={outOfStockLimit}
                onChange={(event) => {
                  const selected = outOfStockLimitOptions.find(
                    (limit) => String(limit) === event.currentTarget.value
                  )
                  if (selected !== undefined) setOutOfStockLimit(selected)
                }}
              >
                {outOfStockLimitOptions.map((limit) => (
                  <option key={limit} value={limit}>{limit}</option>
                ))}
              </select>
            </label>
          </div>
          {outOfStockLoading && <LoadingMessage />}
          {outOfStockError && <ErrorMessage message={outOfStockError} />}
          {!outOfStockLoading && !outOfStockError && (
            outOfStockProducts.length ? (
              <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
                {outOfStockProducts.map((product) => (
                  <li key={product.id} className="px-4 py-3">
                    <p className="font-medium text-foreground">{product.name}</p>
                    {product.sku && <p className="text-xs text-muted-foreground">SKU: {product.sku}</p>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No active out-of-stock products.</p>
            )
          )}
        </section>
      </div>
    </AdminLayout>
  )
}

export default AdminDashboardPage
