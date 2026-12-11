import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from 'react'
import AdminLayout from '../Layout'
import Button from '../../../components/ui/Button'
import Input from '../../../components/ui/Input'
import OrderItemDetails from '../../../components/order/OrderItemDetails'
import {
  getAdminOrder,
  listAdminOrders,
  updateAdminOrderStatus,
  type AdminOrderGroup,
  type AdminOrderReport,
  type AdminOrderStatus,
  type UpdateAdminOrderStatusRequest,
} from '../../../lib/api/admin/orders'
import { formatDate } from '../../../lib/date'
import { formatIndianCurrency } from '../../../lib/money'
import '../../../components/product/ProductCard.css'

const pageSize = 20
const orderLifecycle: AdminOrderStatus[] = [
  'PENDING',
  'CONFIRMED',
  'PACKED',
  'SHIPPED',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
]

const orderTabs: { group: AdminOrderGroup; label: string; statuses: AdminOrderStatus[] }[] = [
  { group: 'ACTIVE', label: 'Active Orders', statuses: ['PENDING', 'CONFIRMED', 'PACKED'] },
  {
    group: 'IN_TRANSIT_COMPLETED',
    label: 'In Transit / Completed Orders',
    statuses: ['SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED'],
  },
  { group: 'CANCELLED', label: 'Cancelled Orders', statuses: ['CANCELLED'] },
]

function getOrderGroupForStatus(status: AdminOrderStatus): AdminOrderGroup {
  return orderTabs.find((tab) => tab.statuses.includes(status))?.group ?? 'ACTIVE'
}

function formatStatus(value?: string): string {
  return value ? value.replace(/_/g, ' ') : '-'
}

function getAvailableStatuses(status?: string): AdminOrderStatus[] {
  const lifecycleIndex = orderLifecycle.findIndex((value) => value === status?.toUpperCase())
  if (lifecycleIndex < 0) {
    return []
  }

  const available: AdminOrderStatus[] = []
  const nextStatus = orderLifecycle[lifecycleIndex + 1]
  if (nextStatus) {
    available.push(nextStatus)
  }
  if (lifecycleIndex < orderLifecycle.indexOf('SHIPPED')) {
    available.push('CANCELLED')
  }
  return available
}

interface OrderStatusControlProps {
  order: AdminOrderReport
  isUpdating: boolean
  // These names document the callback's arguments.
  // eslint-disable-next-line no-unused-vars
  onUpdate: (id: string, request: UpdateAdminOrderStatusRequest) => Promise<boolean>
}

function OrderStatusControl({ order, isUpdating, onUpdate }: OrderStatusControlProps) {
  const statuses = getAvailableStatuses(order.status)
  const [selectedStatus, setSelectedStatus] = useState<AdminOrderStatus | ''>('')
  const [reason, setReason] = useState('')
  const [isOpen, setIsOpen] = useState(false)

  if (!statuses.length) {
    return <span className="text-muted-foreground">No further updates</span>
  }

  const isCancellation = selectedStatus === 'CANCELLED'
  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!selectedStatus) {
      return
    }

    const updated = await onUpdate(order.id, {
      status: selectedStatus,
      ...(reason.trim() ? { reason: reason.trim() } : {}),
    })
    if (updated) {
      setSelectedStatus('')
      setReason('')
      setIsOpen(false)
    }
  }

  return (
    <div className="w-full sm:w-auto">
      <Button
        type="button"
        variant="secondary"
        size="sm"
        aria-expanded={isOpen}
        aria-controls={`order-status-form-${order.id}`}
        disabled={isUpdating}
        onClick={() => setIsOpen((open) => !open)}
      >
        {isOpen ? 'Close status update' : 'Update status'}
      </Button>
      {isOpen && (
        <form
          id={`order-status-form-${order.id}`}
          aria-label={`Update status for order ${order.id}`}
          className="mt-3 w-full max-w-sm space-y-3 rounded-lg border border-border bg-background p-4 sm:min-w-72"
          onSubmit={(event) => void handleSubmit(event)}
        >
          <label className="block text-sm font-medium text-foreground" htmlFor={`order-status-${order.id}`}>
            Next status
            <select
              id={`order-status-${order.id}`}
              aria-label={`Next status for order ${order.id}`}
              className="mt-2 w-full rounded-md border border-border bg-surface px-3 py-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={selectedStatus}
              onChange={(event) => {
                setSelectedStatus(statuses.find((status) => status === event.target.value) ?? '')
                setReason('')
              }}
              disabled={isUpdating}
            >
              <option value="">Select next status</option>
              {statuses.map((status) => (
                <option key={status} value={status}>{formatStatus(status)}</option>
              ))}
            </select>
          </label>
          {selectedStatus && (
            <Input
              id={`order-status-reason-${order.id}`}
              label={isCancellation ? 'Cancellation reason' : 'Reason (optional)'}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              required={isCancellation}
              disabled={isUpdating}
            />
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              type="submit"
              size="sm"
              disabled={!selectedStatus || isUpdating || (isCancellation && !reason.trim())}
              isLoading={isUpdating}
            >
              Save status
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={isUpdating}
              onClick={() => {
                setIsOpen(false)
                setSelectedStatus('')
                setReason('')
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}

function OrdersCards({
  orders,
  updatingOrderId,
  onStatusUpdate,
}: {
  orders: AdminOrderReport[]
  updatingOrderId: string | null
  // These names document the callback's arguments.
  // eslint-disable-next-line no-unused-vars
  onStatusUpdate: (id: string, request: UpdateAdminOrderStatusRequest) => Promise<boolean>
}) {
  return (
    <div className="space-y-4">
      {orders.map((order) => (
        <article
          key={order.id}
          aria-labelledby={`admin-order-${order.id}`}
          className="product-card p-5"
        >
          <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm text-muted-foreground">{formatDate(order.createdAt)}</p>
              <h2
                id={`admin-order-${order.id}`}
                className="mt-1 break-all font-mono text-xs text-muted-foreground"
              >
                {order.id}
              </h2>
            </div>
            <div className="flex items-center gap-3">
              <span className="rounded-full bg-muted px-2 py-1 text-xs font-medium text-foreground">
                {formatStatus(order.status)}
              </span>
              <strong className="text-lg font-semibold text-foreground">
                {order.total === undefined ? '-' : formatIndianCurrency(order.total)}
              </strong>
            </div>
          </header>

          <OrderItemDetails orderId={order.id} loadOrder={getAdminOrder} />

          <div className="mt-4 flex justify-end border-t border-border pt-4">
            <OrderStatusControl
              order={order}
              isUpdating={updatingOrderId === order.id}
              onUpdate={onStatusUpdate}
            />
          </div>
        </article>
      ))}
    </div>
  )
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<AdminOrderReport[]>([])
  const [selectedGroup, setSelectedGroup] = useState<AdminOrderGroup>('ACTIVE')
  const [page, setPage] = useState(0)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [statusError, setStatusError] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null)
  const [retry, setRetry] = useState(0)
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

  useEffect(() => {
    let active = true
    setIsLoading(true)
    setError(null)

    void listAdminOrders({ page, size: pageSize, group: selectedGroup })
      .then((result) => {
        if (active) {
          const lastPage = Math.max(0, result.totalPages - 1)
          if (page > lastPage) {
            setPage(lastPage)
            return
          }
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
  }, [page, retry, selectedGroup])

  const selectGroup = (group: AdminOrderGroup) => {
    setSelectedGroup(group)
    setPage(0)
    setStatusError(null)
  }

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    let nextIndex = currentIndex
    if (event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % orderTabs.length
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex + orderTabs.length - 1) % orderTabs.length
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = orderTabs.length - 1
    } else {
      return
    }

    event.preventDefault()
    const nextTab = orderTabs[nextIndex]
    selectGroup(nextTab.group)
    tabRefs.current[nextIndex]?.focus()
  }

  const handleStatusUpdate = async (
    id: string,
    request: UpdateAdminOrderStatusRequest
  ): Promise<boolean> => {
    setStatusError(null)
    setStatusMessage(null)
    setUpdatingOrderId(id)
    try {
      const updatedOrder = await updateAdminOrderStatus(id, request)
      setOrders((current) => current.map((order) =>
        order.id === id ? { ...order, status: updatedOrder.status } : order
      ))
      setStatusMessage(`Order ${id} status updated to ${formatStatus(updatedOrder.status)}.`)
      setSelectedGroup(getOrderGroupForStatus(updatedOrder.status))
      setPage(0)
      setRetry((value) => value + 1)
      return true
    } catch (updateError) {
      setStatusError(updateError instanceof Error ? updateError.message : 'Unable to update order status.')
      return false
    } finally {
      setUpdatingOrderId(null)
    }
  }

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
      {statusError && <p role="alert" className="mb-4 text-sm text-destructive">{statusError}</p>}
      {statusMessage && <p role="status" className="mb-4 text-sm text-green-700">{statusMessage}</p>}

      {!error && (
        <>
          <div
            role="tablist"
            aria-label="Order status groups"
            className="flex w-full overflow-x-auto border-b border-border"
          >
            {orderTabs.map((tab, index) => {
              const isSelected = selectedGroup === tab.group
              return (
                <button
                  key={tab.group}
                  ref={(element) => { tabRefs.current[index] = element }}
                  id={`admin-orders-tab-${tab.group}`}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls="admin-orders-panel"
                  tabIndex={isSelected ? 0 : -1}
                  className={`shrink-0 border-b-2 px-4 py-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    isSelected
                      ? 'border-primary text-foreground'
                      : 'border-transparent text-muted-foreground hover:text-foreground'
                  }`}
                  onClick={() => selectGroup(tab.group)}
                  onKeyDown={(event) => handleTabKeyDown(event, index)}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>
          <div
            id="admin-orders-panel"
            role="tabpanel"
            aria-labelledby={`admin-orders-tab-${selectedGroup}`}
            tabIndex={0}
            className="pt-4"
          >
            {isLoading ? (
              <p role="status" className="text-sm text-muted-foreground">Loading orders...</p>
            ) : orders.length === 0 ? (
              <p className="rounded-lg border border-border bg-surface p-5 text-sm text-muted-foreground">
                No orders found in {orderTabs.find((tab) => tab.group === selectedGroup)?.label}.
              </p>
            ) : (
              <OrdersCards
                orders={orders}
                updatingOrderId={updatingOrderId}
                onStatusUpdate={handleStatusUpdate}
              />
            )}
            {!isLoading && !error && totalPages > 1 && (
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
          </div>
        </>
      )}
    </AdminLayout>
  )
}
