import { useEffect, useState } from 'react'
import AdminLayout from '../Layout'
import Button from '../../../components/ui/Button'
import { listAdminOrderReports, type AdminOrderReport } from '../../../lib/api/admin/reports'
import { formatIndianCurrency } from '../../../lib/money'

const pageSize = 20

function formatOrderDate(value?: string): string {
  if (!value) {
    return '-'
  }

  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString()
}

function formatStatus(value?: string): string {
  return value ? value.replace(/_/g, ' ') : '-'
}

function OrdersTable({ orders }: { orders: AdminOrderReport[] }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="min-w-full divide-y divide-border text-left text-sm">
        <thead className="bg-muted text-muted-foreground">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">Order</th>
            <th scope="col" className="px-4 py-3 font-medium">Date</th>
            <th scope="col" className="px-4 py-3 font-medium">Items</th>
            <th scope="col" className="px-4 py-3 font-medium">Total</th>
            <th scope="col" className="px-4 py-3 font-medium">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border bg-surface">
          {orders.map((order) => (
            <tr key={order.id}>
              <th scope="row" className="whitespace-nowrap px-4 py-3 font-medium text-foreground">
                {order.id}
              </th>
              <td className="whitespace-nowrap px-4 py-3 text-foreground">{formatOrderDate(order.createdAt)}</td>
              <td className="px-4 py-3 text-foreground">{order.itemCount ?? '-'}</td>
              <td className="whitespace-nowrap px-4 py-3 text-foreground">
                {order.total === undefined ? '-' : formatIndianCurrency(order.total)}
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-foreground">{formatStatus(order.status)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<AdminOrderReport[]>([])
  const [page, setPage] = useState(0)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    let active = true
    setIsLoading(true)
    setError(null)

    void listAdminOrderReports({ page, size: pageSize })
      .then((result) => {
        if (active) {
          setOrders(result.items)
          setTotal(result.total)
          setTotalPages(result.totalPages)
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : 'Unable to load orders.')
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [page, retry])

  return (
    <AdminLayout title="Orders">
      {error && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-destructive/30 bg-destructive/5 p-3">
          <p role="alert" className="text-sm text-destructive">{error}</p>
          <Button type="button" variant="secondary" size="sm" onClick={() => setRetry((value) => value + 1)}>
            Retry
          </Button>
        </div>
      )}

      {isLoading ? (
        <p role="status" className="text-sm text-muted-foreground">Loading orders...</p>
      ) : error ? null : orders.length === 0 ? (
        <p className="rounded-lg border border-border bg-surface p-5 text-sm text-muted-foreground">
          No orders found.
        </p>
      ) : (
        <>
          <OrdersTable orders={orders} />
          {totalPages > 1 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                Page {page + 1} of {totalPages} · {total} orders
              </p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={page === 0}
                  onClick={() => setPage((current) => Math.max(0, current - 1))}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={page >= totalPages - 1}
                  onClick={() => setPage((current) => Math.min(totalPages - 1, current + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </AdminLayout>
  )
}
