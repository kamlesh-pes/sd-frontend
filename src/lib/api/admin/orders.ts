import { apiGet, apiPatch } from '../client'
import { admin } from '../endpoints'
import {
  normalizeAdminOrderReportPage,
  type AdminOrderReport,
  type AdminOrderReportPage,
} from './reports'

export type AdminOrderStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'PACKED'
  | 'SHIPPED'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED'

export type AdminOrderGroup = 'ACTIVE' | 'IN_TRANSIT_COMPLETED' | 'CANCELLED'

export interface ListAdminOrdersOptions {
  page?: number
  size?: number
  group?: AdminOrderGroup
}

export interface UpdateAdminOrderStatusRequest {
  status: AdminOrderStatus
  reason?: string
}

const adminOrderStatuses: string[] = [
  'PENDING',
  'CONFIRMED',
  'PACKED',
  'SHIPPED',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
]

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isAdminOrderStatus(value: unknown): value is AdminOrderStatus {
  return typeof value === 'string' && adminOrderStatuses.includes(value)
}

export async function listAdminOrders(
  { page = 0, size = 20, group }: ListAdminOrdersOptions = {}
): Promise<AdminOrderReportPage> {
  const params = new URLSearchParams({ page: String(page), size: String(size) })
  if (group) {
    params.set('group', group)
  }
  const payload = await apiGet<unknown>(`${admin.orders.list}?${params.toString()}`)
  return normalizeAdminOrderReportPage(payload, page, size)
}

export async function getAdminOrder(id: string): Promise<unknown> {
  return apiGet<unknown>(admin.orders.get(id))
}

export async function updateAdminOrderStatus(
  id: string,
  request: UpdateAdminOrderStatusRequest
): Promise<AdminOrderReport & { status: AdminOrderStatus }> {
  const reason = request.reason?.trim()
  if (request.status === 'CANCELLED' && !reason) {
    throw new Error('A cancellation reason is required.')
  }

  const response = await apiPatch<unknown>(admin.orders.updateStatus(id), {
    status: request.status,
    ...(reason ? { reason } : {}),
  })
  const order = isRecord(response) && isRecord(response.data) ? response.data : response
  if (!isRecord(order) || !isAdminOrderStatus(order.status)) {
    throw new Error('The updated order response was invalid.')
  }

  const orderId = order.id ?? order.orderId ?? id
  if (typeof orderId !== 'string' || !orderId.trim()) {
    throw new Error('The updated order response was invalid.')
  }
  if (orderId !== id) {
    throw new Error('The updated order response did not match the requested order.')
  }

  return {
    id: orderId,
    status: order.status,
    createdAt: typeof order.createdAt === 'string' ? order.createdAt : undefined,
    total: typeof order.total === 'string' || typeof order.total === 'number' ? order.total : undefined,
    itemCount: typeof order.itemCount === 'number' ? order.itemCount : undefined,
  }
}
