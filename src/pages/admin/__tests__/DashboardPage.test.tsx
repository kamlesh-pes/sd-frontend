import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '../../../test/server'
import { AdminDashboardPage } from '../DashboardPage'

describe('admin dashboard page', () => {
  it('shows order and status cards and applies the period filters', async () => {
    const requestedOrderPeriods: string[] = []
    const requestedTopPeriods: string[] = []
    const requestedStockLimits: string[] = []
    server.use(
      http.get('/api/v1/admin/dashboard/orders', ({ request }) => {
        const period = new URL(request.url).searchParams.get('period') ?? ''
        requestedOrderPeriods.push(period)
        return HttpResponse.json({
          data: {
            totalOrders: period === 'PREVIOUS_MONTH' ? 45 : 12,
            pendingOrders: 1,
            confirmedOrders: 2,
            shippedOrders: 3,
            outForDeliveryOrders: 4,
            deliveredOrders: 2,
          },
        })
      }),
      http.get('/api/v1/admin/dashboard/top-products', ({ request }) => {
        const period = new URL(request.url).searchParams.get('period') ?? ''
        requestedTopPeriods.push(period)
        return HttpResponse.json({
          success: true,
          data: [{
            productId: period === 'LAST_30_DAYS' ? 'product-30' : 'product-7',
            name: period === 'LAST_30_DAYS' ? 'Monthly bestseller' : 'Weekly bestseller',
            unitsSold: 7,
          }],
        })
      }),
      http.get('/api/v1/admin/dashboard/out-of-stock', ({ request }) => {
        const limit = new URL(request.url).searchParams.get('limit') ?? ''
        requestedStockLimits.push(limit)
        return HttpResponse.json({
          data: {
            items: Array.from({ length: Number(limit) }, (_, index) => ({
              id: `stock-${index + 1}`,
              name: `Out of stock ${index + 1}`,
            })),
          },
        })
      })
    )

    const user = userEvent.setup()
    render(<AdminDashboardPage />)

    await screen.findByText('Total orders')
    expect(screen.getByText('12')).toBeTruthy()
    expect(screen.getByText('Pending')).toBeTruthy()
    expect(screen.getByText('Confirmed')).toBeTruthy()
    expect(screen.getByText('Shipped')).toBeTruthy()
    expect(screen.getByText('Out for delivery')).toBeTruthy()
    expect(screen.getByText('Delivered')).toBeTruthy()
    const pendingLabel = screen.getByText('Pending')
    const pendingBar = pendingLabel.closest('li')?.querySelector('[data-status-bar="PENDING"]')
    if (!pendingBar) throw new Error('Pending status bar was not rendered.')
    expect(pendingLabel.classList.contains('text-[#92400E]')).toBe(true)
    expect(pendingBar.style.backgroundColor).toBe('rgb(146, 64, 14)')
    expect(pendingBar.style.width).toBe('25%')
    await screen.findByText('Weekly bestseller')
    await screen.findByText('Out of stock 5')

    await user.selectOptions(screen.getByRole('combobox', { name: 'Orders period' }), 'PREVIOUS_MONTH')
    await screen.findByText('45')
    await waitFor(() => expect(requestedOrderPeriods).toContain('PREVIOUS_MONTH'))

    await user.selectOptions(screen.getByRole('combobox', { name: 'Top products period' }), 'LAST_30_DAYS')
    await screen.findByText('Monthly bestseller')
    await waitFor(() => expect(requestedTopPeriods).toContain('LAST_30_DAYS'))

    await user.selectOptions(screen.getByRole('combobox', { name: 'Out-of-stock product limit' }), '10')
    await screen.findByText('Out of stock 10')
    await waitFor(() => expect(requestedStockLimits).toContain('10'))
  })

  it('displays API errors for dashboard sections', async () => {
    server.use(
      http.get('/api/v1/admin/dashboard/orders', () =>
        HttpResponse.json(
          { error: { code: 'UNAVAILABLE', message: 'Order metrics unavailable', correlationId: 'test' } },
          { status: 503 }
        )
      ),
      http.get('/api/v1/admin/dashboard/top-products', () => HttpResponse.json({ data: { items: [] } })),
      http.get('/api/v1/admin/dashboard/out-of-stock', () => HttpResponse.json({ data: { items: [] } }))
    )

    render(<AdminDashboardPage />)

    expect((await screen.findByRole('alert')).textContent).toContain('Order metrics unavailable')
  })
})
