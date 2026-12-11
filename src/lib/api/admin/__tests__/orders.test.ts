import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { getAdminOrder, listAdminOrders, updateAdminOrderStatus } from '../orders'
import { server } from '../../../../test/server'

describe('admin orders API', () => {
  it('loads admin order item details by id', async () => {
    let requestedUrl: URL | null = null
    server.use(
      http.get('/api/v1/admin/orders/order-123', ({ request }) => {
        requestedUrl = new URL(request.url)
        return HttpResponse.json({
          data: {
            id: 'order-123',
            items: [{ productId: 'product-1', productName: 'Keyboard' }],
          },
        })
      })
    )

    await expect(getAdminOrder('order-123')).resolves.toMatchObject({
      data: { id: 'order-123', items: [{ productId: 'product-1', productName: 'Keyboard' }] },
    })
    expect(requestedUrl?.pathname).toBe('/api/v1/admin/orders/order-123')
  })

  it('loads the selected server-paginated admin order group', async () => {
    let requestedUrl: URL | null = null
    server.use(
      http.get('/api/v1/admin/orders', ({ request }) => {
        requestedUrl = new URL(request.url)
        return HttpResponse.json({
          data: {
            content: [{
              id: 'order-123',
              status: 'CONFIRMED',
              createdAt: '2026-12-01T10:00:00Z',
              total: '159.00',
              itemCount: 2,
            }],
            number: 1,
            size: 10,
            totalElements: 11,
            totalPages: 2,
          },
        })
      })
    )

    await expect(listAdminOrders({ page: 1, size: 10, group: 'IN_TRANSIT_COMPLETED' })).resolves.toMatchObject({
      items: [{ id: 'order-123', status: 'CONFIRMED' }],
      page: 1,
      total: 11,
      totalPages: 2,
    })
    expect(requestedUrl?.pathname).toBe('/api/v1/admin/orders')
    expect(requestedUrl?.searchParams.get('page')).toBe('1')
    expect(requestedUrl?.searchParams.get('size')).toBe('10')
    expect(requestedUrl?.searchParams.get('group')).toBe('IN_TRANSIT_COMPLETED')
  })

  it('patches an order status and sends the optional reason', async () => {
    let requestBody: unknown
    server.use(
      http.patch('/api/v1/admin/orders/order-123/status', async ({ request }) => {
        requestBody = await request.json()
        return HttpResponse.json({ data: { id: 'order-123', status: 'PACKED' } })
      })
    )

    await expect(updateAdminOrderStatus('order-123', {
      status: 'PACKED',
      reason: ' Packed and ready for dispatch ',
    })).resolves.toMatchObject({ id: 'order-123', status: 'PACKED' })
    expect(requestBody).toEqual({ status: 'PACKED', reason: 'Packed and ready for dispatch' })
  })

  it('requires a reason before submitting a cancellation', async () => {
    await expect(updateAdminOrderStatus('order-123', { status: 'CANCELLED' }))
      .rejects.toThrow('A cancellation reason is required.')
  })
})
