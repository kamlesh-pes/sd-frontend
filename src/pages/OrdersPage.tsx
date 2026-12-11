import { FormEvent, useEffect, useState } from 'react'
import Button from '../components/ui/Button'
import { cancelOrder, getOrder, listOrders } from '../lib/api/orders'
import OrderItemDetails, { type OrderItemSummary } from '../components/order/OrderItemDetails'
import { formatDate } from '../lib/date'
import { formatIndianCurrency } from '../lib/money'
import '../components/product/ProductCard.css'

export interface OrderSummaryRecord {
  id: string
  createdAt: string
  status: string
  total: string | number
  cancelEligible?: boolean
  items?: OrderItemSummary[]
}

export interface OrdersPageProps {
  orders?: OrderSummaryRecord[]
  showConfirmation?: boolean
}

export default function OrdersPage({ orders: initialOrders, showConfirmation = false }: OrdersPageProps) {
  const [orders, setOrders] = useState<OrderSummaryRecord[]>(initialOrders ?? [])
  const [page, setPage] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [isLoading, setIsLoading] = useState(initialOrders === undefined)
  const [error, setError] = useState<string | null>(null)
  const [cancellingOrderId, setCancellingOrderId] = useState<string | null>(null)
  const [cancelReason, setCancelReason] = useState('')
  const [isCancelling, setIsCancelling] = useState(false)
  const [cancelError, setCancelError] = useState<string | null>(null)
  const [cancelMessage, setCancelMessage] = useState<string | null>(null)

  useEffect(() => {
    if (initialOrders !== undefined) {
      setOrders(initialOrders)
      setTotalPages(1)
      setIsLoading(false)
      return
    }

    let active = true
    setIsLoading(true)
    setError(null)
    void listOrders({ page, size: 20 })
      .then((response) => {
        if (active) {
          setOrders(response.items)
          setTotalPages(response.totalPages)
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : 'Unable to load your orders.')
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
  }, [initialOrders, page])

  const handleCancel = async (event: FormEvent, order: OrderSummaryRecord) => {
    event.preventDefault()
    if (!cancelReason.trim()) {
      return
    }

    setCancelError(null)
    setCancelMessage(null)
    setIsCancelling(true)
    try {
      await cancelOrder(order.id, cancelReason.trim())
      setOrders((current) => current.map((item) =>
        item.id === order.id ? { ...item, status: 'CANCELLED', cancelEligible: false } : item
      ))
      setCancelMessage(`Order ${order.id} cancelled.`)
      setCancellingOrderId(null)
      setCancelReason('')

      try {
        const response = await listOrders({ page, size: 20 })
        setOrders(response.items)
        setTotalPages(response.totalPages)
      } catch {
        setCancelError('The order was cancelled, but order history could not be refreshed.')
      }
    } catch (cancelRequestError) {
      setCancelError(
        cancelRequestError instanceof Error
          ? cancelRequestError.message
          : 'Unable to cancel this order.'
      )
    } finally {
      setIsCancelling(false)
    }
  }

  const orderGroups = [
    { id: 'current-orders', title: 'Orders', orders: orders.filter((order) => order.status.toUpperCase() !== 'DELIVERED') },
    { id: 'past-orders', title: 'Past orders', orders: orders.filter((order) => order.status.toUpperCase() === 'DELIVERED') },
  ]

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="mb-6 text-3xl font-bold text-foreground">Order history</h1>

      {showConfirmation && (
        <p role="status" className="mb-6 rounded-md border border-green-500/30 bg-green-500/5 p-3 text-sm text-green-700">
          Order placed successfully.
        </p>
      )}
      {error && <p role="alert" className="mb-4 text-sm text-destructive">{error}</p>}
      {cancelError && <p role="alert" className="mb-4 text-sm text-destructive">{cancelError}</p>}
      {cancelMessage && <p role="status" className="mb-4 text-sm text-green-700">{cancelMessage}</p>}
      {isLoading && <p role="status" className="text-sm text-muted-foreground">Loading your orders...</p>}
      {!isLoading && !error && orders.length === 0 && <p className="text-muted-foreground">No orders yet.</p>}

      <div className="space-y-8">
        {orderGroups.map((group) => group.orders.length > 0 && (
          <section key={group.id} aria-labelledby={group.id} className="space-y-4">
            <h2 id={group.id} className="text-xl font-semibold text-foreground">{group.title}</h2>
            <div className="space-y-4">
              {group.orders.map((order) => (
                <article key={order.id} className="product-card p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm text-muted-foreground">{formatDate(order.createdAt)}</p>
                      <p className="mt-1 break-all font-mono text-xs text-muted-foreground">{order.id}</p>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="rounded-full bg-muted px-2 py-1 text-xs font-medium text-foreground">
                        {order.status}
                      </span>
                      <strong className="text-lg font-semibold text-foreground">{formatIndianCurrency(order.total)}</strong>
                    </div>
                  </div>

                  <OrderItemDetails orderId={order.id} initialItems={order.items} />

                  <div className="mt-4 flex justify-end">
                    {order.cancelEligible && order.status.toUpperCase() !== 'CANCELLED' && (
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        disabled={isCancelling}
                        onClick={() => {
                          setCancellingOrderId(order.id)
                          setCancelReason('')
                          setCancelError(null)
                        }}
                      >
                        Cancel order
                      </Button>
                    )}
                  </div>
                  {cancellingOrderId === order.id && (
                    <form className="mt-4 space-y-3" onSubmit={(event) => void handleCancel(event, order)}>
                      <label className="block text-sm font-medium text-foreground" htmlFor={`cancel-reason-${order.id}`}>
                        Cancellation reason
                        <textarea
                          id={`cancel-reason-${order.id}`}
                          value={cancelReason}
                          onChange={(event) => setCancelReason(event.target.value)}
                          maxLength={255}
                          required
                          rows={3}
                          className="mt-2 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
                        />
                      </label>
                      <div className="flex gap-3">
                        <Button type="submit" variant="destructive" disabled={isCancelling || !cancelReason.trim()}>
                          Confirm cancellation
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          disabled={isCancelling}
                          onClick={() => {
                            setCancellingOrderId(null)
                            setCancelReason('')
                          }}
                        >
                          Keep order
                        </Button>
                      </div>
                    </form>
                  )}
                </article>
              ))}
            </div>
          </section>
        ))}
      </div>
      {initialOrders === undefined && totalPages > 1 && (
        <nav aria-label="Order history pages" className="mt-6 flex items-center justify-center gap-3">
          <Button type="button" variant="secondary" disabled={page === 0 || isLoading} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <span className="text-sm text-muted-foreground">Page {page + 1} of {totalPages}</span>
          <Button type="button" variant="secondary" disabled={page + 1 >= totalPages || isLoading} onClick={() => setPage(page + 1)}>
            Next
          </Button>
        </nav>
      )}
    </main>
  )
}
