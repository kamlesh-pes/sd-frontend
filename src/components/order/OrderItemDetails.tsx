import { useEffect, useState } from 'react'
import { getOrder } from '../../lib/api/orders'
import { fetchProduct } from '../../lib/api/products'
import { formatCentsAsMoney, formatIndianCurrency, parseMoneyToCents } from '../../lib/money'
import { showToast } from '../ui/Toast'

export interface OrderItemSummary {
  id?: string
  productId?: string
  name: string
  quantity: number
  unitPrice: string | number
  lineTotal?: string | number
  imageUrl?: string
  thumbnailUrl?: string
}

interface OrderItemDetailsProps {
  orderId: string
  initialItems?: OrderItemSummary[]
  // The callback receives the order ID when details are loaded.
  // eslint-disable-next-line no-unused-vars
  loadOrder?: (orderId: string) => Promise<unknown>
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function normalizeOrderItems(value: unknown): OrderItemSummary[] {
  if (!Array.isArray(value)) {
    throw new Error('The order response did not contain item details.')
  }

  return value.map((item): OrderItemSummary => {
    const name = isRecord(item)
      ? typeof item.name === 'string'
        ? item.name
        : typeof item.productName === 'string'
          ? item.productName
          : null
      : null
    const images = isRecord(item) && isRecord(item.images) ? item.images : null
    const imageUrl = isRecord(item)
      ? [item.imageUrl, item.thumbnailUrl, images?.thumbnail, images?.primary]
        .find((candidate): candidate is string => typeof candidate === 'string' && candidate.trim().length > 0)
      : undefined

    if (
      !isRecord(item)
      || name === null
      || typeof item.quantity !== 'number'
      || !Number.isSafeInteger(item.quantity)
      || item.quantity < 1
      || (typeof item.unitPrice !== 'string' && typeof item.unitPrice !== 'number')
      || parseMoneyToCents(String(item.unitPrice)) === null
      || (
        item.lineTotal !== undefined
        && ((typeof item.lineTotal !== 'string' && typeof item.lineTotal !== 'number')
          || parseMoneyToCents(String(item.lineTotal)) === null)
      )
    ) {
      throw new Error('The order response contained invalid item details.')
    }

    return {
      id: typeof item.id === 'string'
        ? item.id
        : typeof item.productId === 'string'
          ? item.productId
          : undefined,
      productId: typeof item.productId === 'string' ? item.productId : undefined,
      name,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      lineTotal: item.lineTotal,
      imageUrl,
    }
  })
}

function getItemTotal(unitPrice: string | number, quantity: number): string | null {
  const unitPriceCents = parseMoneyToCents(String(unitPrice))
  if (unitPriceCents === null || !Number.isSafeInteger(unitPriceCents * quantity)) {
    return null
  }

  return formatCentsAsMoney(unitPriceCents * quantity)
}

function OrderItemImage({ item }: { item: OrderItemSummary }) {
  const [imageUrl, setImageUrl] = useState(item.imageUrl ?? item.thumbnailUrl)
  const [hasTriedProductDetails, setHasTriedProductDetails] = useState(false)
  const [shouldFetchProductDetails, setShouldFetchProductDetails] = useState(
    !item.imageUrl && !item.thumbnailUrl && Boolean(item.productId)
  )
  const [isLoading, setIsLoading] = useState(!item.imageUrl && !item.thumbnailUrl && Boolean(item.productId))
  const [isUnavailable, setIsUnavailable] = useState(
    !item.imageUrl && !item.thumbnailUrl && !item.productId
  )

  useEffect(() => {
    if (!shouldFetchProductDetails || !item.productId || hasTriedProductDetails) {
      return
    }

    let active = true
    void fetchProduct(item.productId)
      .then((product) => {
        if (active) {
          if (product.imageUrl) {
            setImageUrl(product.imageUrl)
          } else {
            setIsUnavailable(true)
          }
        }
      })
      .catch(() => {
        if (active) {
          setIsUnavailable(true)
        }
      })
      .finally(() => {
        if (active) {
          setHasTriedProductDetails(true)
          setIsLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [hasTriedProductDetails, item.productId, shouldFetchProductDetails])

  return (
    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted">
      {isLoading ? (
        <span role="status" className="sr-only">Loading image for {item.name}</span>
      ) : imageUrl && !isUnavailable ? (
        <img
          src={imageUrl}
          alt={item.name}
          loading="lazy"
          className="h-full w-full object-contain"
          onError={() => {
            setImageUrl(undefined)
            if (!item.productId || hasTriedProductDetails) {
              setIsUnavailable(true)
            } else {
              setShouldFetchProductDetails(true)
            }
          }}
        />
      ) : (
        <span className="px-1 text-center text-xs text-muted-foreground">Image unavailable</span>
      )}
    </div>
  )
}

export default function OrderItemDetails({
  orderId,
  initialItems,
  loadOrder = getOrder,
}: OrderItemDetailsProps) {
  const [items, setItems] = useState<OrderItemSummary[] | null>(initialItems ?? null)
  const [isLoading, setIsLoading] = useState(initialItems === undefined)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (initialItems !== undefined) {
      setItems(initialItems)
      setIsLoading(false)
      setError(null)
      return
    }

    let active = true
    setIsLoading(true)
    setError(null)
    void loadOrder(orderId)
      .then((response) => {
        const orderData = isRecord(response) && isRecord(response.data) ? response.data : response
        if (!isRecord(orderData)) {
          throw new Error('The order response did not contain order details.')
        }
        const orderItems = normalizeOrderItems(orderData.items)
        if (active) {
          setItems(orderItems)
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          const message = loadError instanceof Error ? loadError.message : 'Unable to load item details.'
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
  }, [initialItems, loadOrder, orderId])

  if (isLoading) {
    return <p role="status" className="mt-4 text-sm text-muted-foreground">Loading item details...</p>
  }

  if (error) {
    return null
  }

  if (!items?.length) {
    return <p className="mt-4 text-sm text-muted-foreground">No item details available.</p>
  }

  return (
    <section aria-label={`Items in order ${orderId}`} className="mt-4 border-t border-border pt-4">
      <h3 className="font-semibold text-foreground">Items</h3>
      <ul className="mt-3 space-y-3">
        {items.map((item, index) => {
          const itemTotal = item.lineTotal === undefined
            ? getItemTotal(item.unitPrice, item.quantity)
            : String(item.lineTotal)
          return (
            <li
              key={item.id ?? `${orderId}-item-${index}`}
              className="flex cursor-default flex-col gap-2 rounded-md border border-border p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-center gap-3">
                <OrderItemImage item={item} />
                <div>
                  <p className="cursor-default font-medium text-foreground">{item.name}</p>
                  <p className="cursor-default text-sm text-muted-foreground">Quantity: {item.quantity}</p>
                  <p className="cursor-default text-sm text-muted-foreground">
                    Effective price per item: {formatIndianCurrency(item.unitPrice)}
                  </p>
                </div>
              </div>
              <p className="cursor-default text-sm font-semibold text-foreground">
                Item total: {itemTotal === null ? 'Unavailable' : formatIndianCurrency(itemTotal)}
              </p>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
