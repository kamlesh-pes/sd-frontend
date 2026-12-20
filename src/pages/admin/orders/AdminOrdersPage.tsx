import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from 'react'
import AdminLayout from '../Layout'
import Button from '../../../components/ui/Button'
import Input from '../../../components/ui/Input'
import Modal from '../../../components/ui/Modal'
import OrderItemDetails from '../../../components/order/OrderItemDetails'
import OrderListSkeleton from '../../../components/order/OrderListSkeleton'
import OrderStatusBadge from '../../../components/order/OrderStatusBadge'
import {
  getAdminOrder,
  listAdminOrders,
  updateAdminOrderStatus,
  type AdminOrderGroup,
  type AdminOrderStatus,
  type UpdateAdminOrderStatusRequest,
} from '../../../lib/api/admin/orders'
import type { AdminOrderReport } from '../../../lib/api/admin/reports'
import { formatDate } from '../../../lib/date'
import { formatIndianCurrency } from '../../../lib/money'
import { showToast } from '../../../components/ui/Toast'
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
  const nextStatus = statuses.find((status) => status !== 'CANCELLED')
  const canCancel = statuses.includes('CANCELLED')
  const [reason, setReason] = useState('')
  const [isCancelDialogOpen, setIsCancelDialogOpen] = useState(false)

  if (!statuses.length) {
    return <span className="text-muted-foreground">No further updates</span>
  }

  const closeCancelDialog = () => {
    if (isUpdating) {
      return
    }

    setIsCancelDialogOpen(false)
    setReason('')
  }

  const handleCancel = async (event: FormEvent) => {
    event.preventDefault()
    const trimmedReason = reason.trim()
    if (!trimmedReason) {
      return
    }

    const updated = await onUpdate(order.id, { status: 'CANCELLED', reason: trimmedReason })
    if (updated) {
      setReason('')
      setIsCancelDialogOpen(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {nextStatus && (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="app-button-status-action"
          disabled={isUpdating}
          isLoading={isUpdating}
          onClick={() => void onUpdate(order.id, { status: nextStatus })}
        >
          Move to {formatStatus(nextStatus)}
        </Button>
      )}
      {canCancel && (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="app-button-cancel-action"
          disabled={isUpdating}
          onClick={() => {
            setReason('')
            setIsCancelDialogOpen(true)
          }}
        >
          Cancel order
        </Button>
      )}
      <Modal
        isOpen={isCancelDialogOpen}
        onClose={closeCancelDialog}
        title={`Cancel order ${order.id}`}
      >
        <form
          aria-label={`Cancel order form for order ${order.id}`}
          className="space-y-4"
          onSubmit={(event) => void handleCancel(event)}
        >
          <Input
            id={`order-status-reason-${order.id}`}
            label="Cancellation reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            required
            disabled={isUpdating}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              type="submit"
              variant="secondary"
              className="app-button-cancel-action"
              disabled={isUpdating || !reason.trim()}
              isLoading={isUpdating}
            >
              Confirm cancellation
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={isUpdating}
              onClick={closeCancelDialog}
            >
              Keep order
            </Button>
          </div>
        </form>
      </Modal>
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
              <p className="cursor-default text-sm text-muted-foreground">{formatDate(order.createdAt)}</p>
              <h2
                id={`admin-order-${order.id}`}
                className="mt-1 break-all cursor-default font-mono text-xs text-muted-foreground"
              >
                {order.id}
              </h2>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-3">
              <OrderStatusBadge status={order.status ?? ''} createdAt={order.createdAt}>
                {formatStatus(order.status)}
              </OrderStatusBadge>
              <OrderStatusControl
                order={order}
                isUpdating={updatingOrderId === order.id}
                onUpdate={onStatusUpdate}
              />
            </div>
          </header>

          <OrderItemDetails orderId={order.id} loadOrder={getAdminOrder} />

          <div className="mt-4 flex justify-end border-t border-border pt-4">
            <strong className="cursor-default text-lg font-semibold text-foreground">
              {order.total === undefined ? '-' : formatIndianCurrency(order.total)}
            </strong>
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
          const message = loadError instanceof Error ? loadError.message : 'Unable to load orders.'
          setError(message)
          showToast('error', message)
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
    setUpdatingOrderId(id)
    try {
      const updatedOrder = await updateAdminOrderStatus(id, request)
      setOrders((current) => current.map((order) =>
        order.id === id ? { ...order, status: updatedOrder.status } : order
      ))
      showToast('success', `Order ${id} status updated to ${formatStatus(updatedOrder.status)}.`)
      setSelectedGroup(getOrderGroupForStatus(updatedOrder.status))
      setPage(0)
      setRetry((value) => value + 1)
      return true
    } catch (updateError) {
      showToast('error', updateError instanceof Error ? updateError.message : 'Unable to update order status.')
      return false
    } finally {
      setUpdatingOrderId(null)
    }
  }

  return (
    <AdminLayout title="Orders">
      {error && (
        <div className="mb-4 flex justify-end">
          <Button type="button" variant="secondary" size="sm" onClick={() => setRetry((value) => value + 1)}>
            Retry
          </Button>
        </div>
      )}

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
              <OrderListSkeleton label="Loading orders" />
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
