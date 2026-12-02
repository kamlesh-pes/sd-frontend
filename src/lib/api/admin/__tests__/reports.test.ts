import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { listAdminOrderReports } from '../reports'
import { server } from '../../../../test/server'

describe('admin order reports API', () => {
  it('requests a paged report and normalizes its response envelope', async () => {
    let requestedUrl: URL | null = null
    server.use(
      http.get('/api/v1/admin/reports/orders', ({ request }) => {
        requestedUrl = new URL(request.url)
        return HttpResponse.json({
          data: {
            content: [{
              orderId: 'order-123',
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

    await expect(listAdminOrderReports({ page: 1, size: 10 })).resolves.toEqual({
      items: [{
        id: 'order-123',
        status: 'CONFIRMED',
        createdAt: '2026-12-01T10:00:00Z',
        total: '159.00',
        itemCount: 2,
      }],
      page: 1,
      size: 10,
      total: 11,
      totalPages: 2,
    })
    expect(requestedUrl?.pathname).toBe('/api/v1/admin/reports/orders')
    expect(requestedUrl?.searchParams.get('page')).toBe('1')
    expect(requestedUrl?.searchParams.get('size')).toBe('10')
  })

  it('rejects malformed report records instead of displaying them as successful data', async () => {
    server.use(
      http.get('/api/v1/admin/reports/orders', () =>
        HttpResponse.json({ data: { items: [{ status: 'PENDING' }] } })
      )
    )

    await expect(listAdminOrderReports()).rejects.toThrow('The orders report contained an invalid order.')
  })
})
