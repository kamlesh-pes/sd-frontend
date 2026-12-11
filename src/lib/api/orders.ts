import { apiGet, apiPost } from './client'
import { orders } from './endpoints'
import { parseMoneyToCents } from '../money'

export interface CheckoutAddress {
  shippingAddress: string
  city: string
  state?: string
  postalCode: string
  country: string
}

export interface OrderItem {
  id?: string
  productId?: string
  name?: string
  productName?: string
  sku?: string
  quantity?: number
  unitPrice?: string | number
  lineTotal?: string | number
  thumbnailUrl?: string
}

export interface OrderResponse {
  id?: string
  orderId?: string
  status?: string
  total?: string | number
  subtotal?: string | number
  tax?: string | number
  shipping?: string | number
  cartId?: string
  createdAt?: string
  itemCount?: number
  items?: OrderItem[]
  shippingAddress?: Partial<CheckoutAddress>
  timeline?: string[]
  cancelEligible?: boolean
  [key: string]: unknown
}

export interface OrderListItem {
  id: string
  status: string
  total: string | number
  createdAt: string
  cancelEligible: boolean
}

export interface OrderListPage {
  items: OrderListItem[]
  page: number
  size: number
  total: number
  totalPages: number
}

export interface ListOrdersOptions {
  page?: number
  size?: number
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function normalizeOrderListPage(payload: unknown): OrderListPage {
  if (!isRecord(payload)) {
    throw new Error('The orders response was invalid.')
  }

  const data = isRecord(payload.data) ? payload.data : payload
  const rawItems = Array.isArray(data.items)
    ? data.items
    : Array.isArray(data.content)
      ? data.content
      : null
  if (!rawItems) {
    throw new Error('The orders response did not contain an order list.')
  }

  const items = rawItems.map((value): OrderListItem => {
    if (
      !isRecord(value)
      || typeof value.id !== 'string'
      || typeof value.status !== 'string'
      || (typeof value.total !== 'string' && typeof value.total !== 'number')
      || parseMoneyToCents(String(value.total)) === null
      || typeof value.createdAt !== 'string'
      || (value.cancelEligible !== undefined && typeof value.cancelEligible !== 'boolean')
    ) {
      throw new Error('The orders response contained an invalid order.')
    }

    return {
      id: value.id,
      status: value.status,
      total: value.total,
      createdAt: value.createdAt,
      cancelEligible: value.cancelEligible === true,
    }
  })

  return {
    items,
    page: typeof data.page === 'number' ? data.page : typeof data.number === 'number' ? data.number : 0,
    size: typeof data.size === 'number' ? data.size : items.length,
    total: typeof data.total === 'number'
      ? data.total
      : typeof data.totalElements === 'number'
        ? data.totalElements
        : items.length,
    totalPages: typeof data.totalPages === 'number' ? data.totalPages : 1,
  }
}

export function generateIdempotencyKey(prefix = 'checkout'): string {
  const randomValue =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`

  return `${prefix}-${randomValue}`
}

export async function createOrder(
  shippingAddress: CheckoutAddress,
  idempotencyKey: string = generateIdempotencyKey()
): Promise<OrderResponse> {
  return apiPost<OrderResponse>(orders.create, shippingAddress, { idempotencyKey })
}

export async function listOrders(
  { page = 0, size = 20 }: ListOrdersOptions = {}
): Promise<OrderListPage> {
  const params = new URLSearchParams({ page: String(page), size: String(size) })
  const response = await apiGet<unknown>(`${orders.list}?${params.toString()}`)
  return normalizeOrderListPage(response)
}

export async function getOrder(orderId: string): Promise<OrderResponse> {
  return apiGet<OrderResponse>(orders.get(orderId))
}

export async function cancelOrder(orderId: string, reason: string): Promise<OrderResponse> {
  return apiPost<OrderResponse>(orders.cancel(orderId), { reason })
}

export async function createSupportRequest(orderId: string, message: string): Promise<{ ok: boolean }> {
  return apiPost<{ ok: boolean }>(orders.supportRequest(orderId), { message })
}
