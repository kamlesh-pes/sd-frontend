import { apiGet } from '../client'
import { admin } from '../endpoints'

export type DashboardOrdersPeriod =
  | 'LAST_1_DAY'
  | 'LAST_1_WEEK'
  | 'LAST_30_DAYS'
  | 'CURRENT_MONTH'
  | 'PREVIOUS_MONTH'

export type DashboardTopProductsPeriod = 'LAST_7_DAYS' | 'LAST_30_DAYS'

export type DashboardOrderStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'SHIPPED'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'

export type OutOfStockLimit = 5 | 10 | 20

export interface AdminDashboardOrderSummary {
  totalOrders: number
  statusCounts: Record<DashboardOrderStatus, number>
}

export interface AdminDashboardTopProduct {
  id: string
  name: string
  sku?: string
  quantitySold: number
}

export interface AdminDashboardOutOfStockProduct {
  id: string
  name: string
  sku?: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function normalizeStatusCount(data: Record<string, unknown>, field: string): number {
  const count = data[field]
  if (typeof count !== 'number' || !Number.isInteger(count) || count < 0) {
    throw new Error('The dashboard orders response contained invalid status counts.')
  }
  return count
}

function unwrapData(payload: unknown): unknown {
  return isRecord(payload) && 'data' in payload ? payload.data : payload
}

function extractItems(payload: unknown, errorMessage: string): unknown[] {
  const data = unwrapData(payload)
  if (Array.isArray(data)) {
    return data
  }
  if (isRecord(data)) {
    if (Array.isArray(data.items)) {
      return data.items
    }
    if (Array.isArray(data.products)) {
      return data.products
    }
  }
  throw new Error(errorMessage)
}

function normalizeProduct(value: unknown, errorMessage: string): {
  id: string
  name: string
  sku?: string
} {
  if (!isRecord(value)) {
    throw new Error(errorMessage)
  }

  const id = value.productId ?? value.id
  if (
    (typeof id !== 'string' && typeof id !== 'number')
    || (typeof id === 'string' && !id.trim())
    || typeof value.name !== 'string'
    || !value.name.trim()
    || (value.sku !== undefined && typeof value.sku !== 'string')
  ) {
    throw new Error(errorMessage)
  }

  return {
    id: String(id),
    name: value.name,
    ...(typeof value.sku === 'string' ? { sku: value.sku } : {}),
  }
}

export function normalizeAdminDashboardOrderSummary(payload: unknown): AdminDashboardOrderSummary {
  const data = unwrapData(payload)
  if (!isRecord(data)) {
    throw new Error('The dashboard orders response was invalid.')
  }

  const totalOrders = data.totalOrders
  if (typeof totalOrders !== 'number' || !Number.isInteger(totalOrders) || totalOrders < 0) {
    throw new Error('The dashboard orders response contained an invalid total.')
  }

  return {
    totalOrders,
    statusCounts: {
      PENDING: normalizeStatusCount(data, 'pendingOrders'),
      CONFIRMED: normalizeStatusCount(data, 'confirmedOrders'),
      SHIPPED: normalizeStatusCount(data, 'shippedOrders'),
      OUT_FOR_DELIVERY: normalizeStatusCount(data, 'outForDeliveryOrders'),
      DELIVERED: normalizeStatusCount(data, 'deliveredOrders'),
    },
  }
}

export function normalizeAdminDashboardTopProducts(payload: unknown): AdminDashboardTopProduct[] {
  return extractItems(payload, 'The dashboard top-products response did not contain a product list.')
    .slice(0, 5)
    .map((value) => {
      if (!isRecord(value)) {
        throw new Error('The dashboard top-products response contained an invalid product.')
      }
      const product = normalizeProduct(value, 'The dashboard top-products response contained an invalid product.')
      const quantitySold = value.unitsSold
      if (typeof quantitySold !== 'number' || !Number.isInteger(quantitySold) || quantitySold < 0) {
        throw new Error('The dashboard top-products response contained an invalid units sold value.')
      }
      return { ...product, quantitySold }
    })
}

export function normalizeAdminDashboardOutOfStockProducts(
  payload: unknown,
  limit: OutOfStockLimit
): AdminDashboardOutOfStockProduct[] {
  return extractItems(payload, 'The dashboard out-of-stock response did not contain a product list.')
    .slice(0, limit)
    .map((value) => normalizeProduct(value, 'The dashboard out-of-stock response contained an invalid product.'))
}

export async function getAdminDashboardOrders(
  period: DashboardOrdersPeriod
): Promise<AdminDashboardOrderSummary> {
  const params = new URLSearchParams({ period })
  const payload = await apiGet<unknown>(`${admin.dashboard.orders}?${params.toString()}`)
  return normalizeAdminDashboardOrderSummary(payload)
}

export async function getAdminDashboardTopProducts(
  period: DashboardTopProductsPeriod
): Promise<AdminDashboardTopProduct[]> {
  const params = new URLSearchParams({ period })
  const payload = await apiGet<unknown>(`${admin.dashboard.topProducts}?${params.toString()}`)
  return normalizeAdminDashboardTopProducts(payload)
}

export async function listAdminDashboardOutOfStockProducts(
  limit: OutOfStockLimit
): Promise<AdminDashboardOutOfStockProduct[]> {
  const params = new URLSearchParams({ limit: String(limit) })
  const payload = await apiGet<unknown>(`${admin.dashboard.outOfStock}?${params.toString()}`)
  return normalizeAdminDashboardOutOfStockProducts(payload, limit)
}
