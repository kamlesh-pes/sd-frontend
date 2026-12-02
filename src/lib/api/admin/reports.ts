import { apiGet } from '../client'
import { adminReports } from '../endpoints'

export interface AdminOrderReport {
  id: string
  status?: string
  createdAt?: string
  total?: string | number
  itemCount?: number
}

export interface AdminOrderReportPage {
  items: AdminOrderReport[]
  page: number
  size: number
  total: number
  totalPages: number
}

export interface ListAdminOrderReportsOptions {
  page?: number
  size?: number
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function normalizeOrderReportItem(value: unknown): AdminOrderReport {
  if (!isRecord(value)) {
    throw new Error('The orders report contained an invalid order.')
  }

  const id = value.orderId ?? value.id
  const status = value.status
  const createdAt = value.createdAt
  const total = value.total ?? value.totalAmount
  const itemCount = value.itemCount

  if (
    (typeof id !== 'string' && typeof id !== 'number')
    || (typeof id === 'string' && !id.trim())
    || (status !== undefined && typeof status !== 'string')
    || (createdAt !== undefined && typeof createdAt !== 'string')
    || (total !== undefined && typeof total !== 'string' && typeof total !== 'number')
    || (
      itemCount !== undefined
      && (typeof itemCount !== 'number' || !Number.isInteger(itemCount) || itemCount < 0)
    )
  ) {
    throw new Error('The orders report contained an invalid order.')
  }

  return {
    id: String(id),
    status,
    createdAt,
    total,
    itemCount: typeof itemCount === 'number' ? itemCount : undefined,
  }
}

export function normalizeAdminOrderReportPage(
  payload: unknown,
  requestedPage = 0,
  requestedSize = 20
): AdminOrderReportPage {
  if (!isRecord(payload)) {
    throw new Error('The orders report response was invalid.')
  }

  const data = isRecord(payload.data) ? payload.data : payload
  const reportItems = Array.isArray(data.items)
    ? data.items
    : Array.isArray(data.content)
      ? data.content
      : Array.isArray(data.orders)
        ? data.orders
        : null

  if (!reportItems) {
    throw new Error('The orders report response did not contain a list of orders.')
  }

  const page = typeof data.page === 'number'
    ? data.page
    : typeof data.number === 'number'
      ? data.number
      : requestedPage
  const size = typeof data.size === 'number' ? data.size : requestedSize
  const total = typeof data.total === 'number'
    ? data.total
    : typeof data.totalElements === 'number'
      ? data.totalElements
      : reportItems.length
  const totalPages = typeof data.totalPages === 'number'
    ? data.totalPages
    : Math.max(1, Math.ceil(total / size))

  if (
    !Number.isInteger(page) || page < 0
    || !Number.isInteger(size) || size < 1
    || !Number.isInteger(total) || total < 0
    || !Number.isInteger(totalPages) || totalPages < 0
  ) {
    throw new Error('The orders report pagination was invalid.')
  }

  return {
    items: reportItems.map(normalizeOrderReportItem),
    page,
    size,
    total,
    totalPages,
  }
}

export async function listAdminOrderReports(
  { page = 0, size = 20 }: ListAdminOrderReportsOptions = {}
): Promise<AdminOrderReportPage> {
  const params = new URLSearchParams({ page: String(page), size: String(size) })
  const payload = await apiGet<unknown>(`${adminReports.orders}?${params.toString()}`)
  return normalizeAdminOrderReportPage(payload, page, size)
}
