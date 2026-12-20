import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import {
  getAdminDashboardOrders,
  getAdminDashboardTopProducts,
  listAdminDashboardOutOfStockProducts,
} from '../dashboard'
import { server } from '../../../../test/server'

describe('admin dashboard API', () => {
  it('requests order metrics for the selected period and validates status counts', async () => {
    let requestedUrl: URL | null = null
    server.use(
      http.get('/api/v1/admin/dashboard/orders', ({ request }) => {
        requestedUrl = new URL(request.url)
        return HttpResponse.json({
          success: true,
          data: {
            period: 'PREVIOUS_MONTH',
            from: '2026-11-01T00:00:00Z',
            to: '2026-12-01T00:00:00Z',
            totalOrders: 14,
            pendingOrders: 1,
            confirmedOrders: 2,
            shippedOrders: 3,
            outForDeliveryOrders: 4,
            deliveredOrders: 4,
          },
          message: 'Order dashboard retrieved',
          correlationId: 'test-correlation-id',
          timestamp: 0,
        })
      })
    )

    await expect(getAdminDashboardOrders('PREVIOUS_MONTH')).resolves.toEqual({
      totalOrders: 14,
      statusCounts: {
        PENDING: 1,
        CONFIRMED: 2,
        SHIPPED: 3,
        OUT_FOR_DELIVERY: 4,
        DELIVERED: 4,
      },
    })
    expect(requestedUrl?.pathname).toBe('/api/v1/admin/dashboard/orders')
    expect(requestedUrl?.searchParams.get('period')).toBe('PREVIOUS_MONTH')
  })

  it('rejects invalid order metrics instead of displaying malformed counts', async () => {
    server.use(
      http.get('/api/v1/admin/dashboard/orders', () =>
        HttpResponse.json({
          data: {
            totalOrders: 2,
            pendingOrders: -1,
            confirmedOrders: 0,
            shippedOrders: 0,
            outForDeliveryOrders: 0,
            deliveredOrders: 0,
          },
        })
      )
    )

    await expect(getAdminDashboardOrders('LAST_1_DAY')).rejects.toThrow(
      'The dashboard orders response contained invalid status counts.'
    )
  })

  it('loads top products and applies the period query', async () => {
    let requestedPeriod: string | null = null
    server.use(
      http.get('/api/v1/admin/dashboard/top-products', ({ request }) => {
        requestedPeriod = new URL(request.url).searchParams.get('period')
        return HttpResponse.json({
          success: true,
          data: [{
            productId: 'product-1',
            name: 'Keyboard',
            sku: 'KEY-1',
            unitsSold: 8,
          }],
          message: 'Top-selling products retrieved',
          correlationId: 'test-correlation-id',
          timestamp: 0,
        })
      })
    )

    await expect(getAdminDashboardTopProducts('LAST_30_DAYS')).resolves.toEqual([
      { id: 'product-1', name: 'Keyboard', sku: 'KEY-1', quantitySold: 8 },
    ])
    expect(requestedPeriod).toBe('LAST_30_DAYS')
  })

  it('requests and caps the out-of-stock list at the selected limit', async () => {
    let requestedLimit: string | null = null
    server.use(
      http.get('/api/v1/admin/dashboard/out-of-stock', ({ request }) => {
        requestedLimit = new URL(request.url).searchParams.get('limit')
        return HttpResponse.json({
          data: {
            items: Array.from({ length: 12 }, (_, index) => ({
              id: `product-${index + 1}`,
              name: `Product ${index + 1}`,
            })),
          },
        })
      })
    )

    const products = await listAdminDashboardOutOfStockProducts(10)

    expect(requestedLimit).toBe('10')
    expect(products).toHaveLength(10)
    expect(products[9].name).toBe('Product 10')
  })
})
