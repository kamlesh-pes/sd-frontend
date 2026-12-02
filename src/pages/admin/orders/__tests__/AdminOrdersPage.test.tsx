import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { listAdminOrderReports } from '../../../../lib/api/admin/reports'
import AdminOrdersPage from '../AdminOrdersPage'

vi.mock('../../../../lib/api/admin/reports', () => ({
  listAdminOrderReports: vi.fn(),
}))

describe('AdminOrdersPage', () => {
  beforeEach(() => {
    vi.mocked(listAdminOrderReports).mockResolvedValue({
      items: [{
        id: 'order-123',
        status: 'CONFIRMED',
        createdAt: '2026-12-01T10:00:00Z',
        total: '159.00',
        itemCount: 2,
      }],
      page: 0,
      size: 20,
      total: 1,
      totalPages: 1,
    })
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('shows customer orders with backend-provided status, item count, date, and total', async () => {
    render(<AdminOrdersPage />)

    const row = await screen.findByRole('row', { name: /order-123/i })
    expect(row).toHaveTextContent('CONFIRMED')
    expect(row).toHaveTextContent('2')
    expect(row).toHaveTextContent('₹159.00')
  })

  it('loads the next page of orders', async () => {
    const user = userEvent.setup()
    vi.mocked(listAdminOrderReports)
      .mockResolvedValueOnce({
        items: [{ id: 'order-1', status: 'PENDING' }],
        page: 0,
        size: 20,
        total: 21,
        totalPages: 2,
      })
      .mockResolvedValueOnce({
        items: [{ id: 'order-21', status: 'SHIPPED' }],
        page: 1,
        size: 20,
        total: 21,
        totalPages: 2,
      })

    render(<AdminOrdersPage />)
    await user.click(await screen.findByRole('button', { name: 'Next' }))

    expect(await screen.findByRole('row', { name: /order-21/i })).toBeInTheDocument()
    await waitFor(() => {
      expect(listAdminOrderReports).toHaveBeenLastCalledWith({ page: 1, size: 20 })
    })
  })
})
