import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getAdminOrder, listAdminOrders, updateAdminOrderStatus } from '../../../../lib/api/admin/orders'
import AdminOrdersPage from '../AdminOrdersPage'

vi.mock('../../../../lib/api/admin/orders', () => ({
  getAdminOrder: vi.fn(),
  listAdminOrders: vi.fn(),
  updateAdminOrderStatus: vi.fn(),
}))

let currentOrderStatus = 'CONFIRMED'

describe('AdminOrdersPage', () => {
  beforeEach(() => {
    currentOrderStatus = 'CONFIRMED'
    vi.mocked(listAdminOrders).mockImplementation(async ({ page = 0, size = 20, group = 'ACTIVE' } = {}) => {
      const statusesByGroup = {
        ACTIVE: ['PENDING', 'CONFIRMED', 'PACKED'],
        IN_TRANSIT_COMPLETED: ['SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED'],
        CANCELLED: ['CANCELLED'],
      }
      const items = statusesByGroup[group].includes(currentOrderStatus)
        ? [{
            id: 'order-123',
            status: currentOrderStatus,
            createdAt: '2026-12-01T10:00:00Z',
            total: '159.00',
            itemCount: 2,
          }]
        : []
      return { items, page, size, total: items.length, totalPages: 1 }
    })
    vi.mocked(getAdminOrder).mockResolvedValue({
      data: {
        items: [{
          productId: 'product-1',
          productName: 'Keyboard',
          quantity: 2,
          unitPrice: '79.50',
          lineTotal: '159.00',
          imageUrl: '/media/products/keyboard.webp',
        }],
      },
    })
    vi.mocked(updateAdminOrderStatus).mockImplementation(async (id, request) => {
      currentOrderStatus = request.status
      return { id, status: request.status }
    })
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('shows order cards with customer-style item details and backend total', async () => {
    render(<AdminOrdersPage />)

    expect(screen.getByRole('main')).toHaveClass('cursor-default')
    await screen.findByText('Quantity: 2')
    const card = await screen.findByRole('article', { name: /order-123/i })
    expect(card).toHaveTextContent('01-Dec-2026')
    expect(card).toHaveTextContent('CONFIRMED')
    expect(card).toHaveTextContent('Quantity: 2')
    expect(card).toHaveTextContent('Effective price per item: ₹79.50')
    expect(within(card).getByText('Item total: ₹159.00')).toHaveClass('cursor-default')
    expect(card).toHaveTextContent('₹159.00')
    expect(within(card).getByRole('img', { name: 'Keyboard' })).toHaveAttribute(
      'src',
      '/media/products/keyboard.webp'
    )
    expect(within(card).queryByRole('combobox')).not.toBeInTheDocument()
    const nextStatusButton = within(card).getByRole('button', { name: 'Move to PACKED' })
    expect(nextStatusButton.classList.contains('app-button-status-action')).toBe(true)
    expect(nextStatusButton.classList.contains('app-button-primary')).toBe(false)
    expect(card.firstElementChild?.contains(nextStatusButton)).toBe(true)
    expect(card.lastElementChild?.textContent).toContain('₹159.00')
  })

  it('loads category tabs from server-filtered order groups', async () => {
    const user = userEvent.setup()
    render(<AdminOrdersPage />)

    const activeTab = await screen.findByRole('tab', { name: 'Active Orders' })
    expect(activeTab).toHaveAttribute('aria-selected', 'true')
    expect(listAdminOrders).toHaveBeenLastCalledWith({ page: 0, size: 20, group: 'ACTIVE' })

    await user.click(screen.getByRole('tab', { name: 'In Transit / Completed Orders' }))
    await waitFor(() => {
      expect(listAdminOrders).toHaveBeenLastCalledWith({
        page: 0,
        size: 20,
        group: 'IN_TRANSIT_COMPLETED',
      })
    })
    expect(screen.getByRole('tab', { name: 'In Transit / Completed Orders' })).toHaveAttribute(
      'aria-selected',
      'true'
    )

    await user.click(screen.getByRole('tab', { name: 'Cancelled Orders' }))
    await waitFor(() => {
      expect(listAdminOrders).toHaveBeenLastCalledWith({ page: 0, size: 20, group: 'CANCELLED' })
    })
  })

  it('loads the next page of orders', async () => {
    const user = userEvent.setup()
    vi.mocked(listAdminOrders).mockImplementation(async ({ page = 0, size = 20, group = 'ACTIVE' } = {}) => ({
      items: group === 'IN_TRANSIT_COMPLETED'
        ? [{ id: page === 0 ? 'order-1' : 'order-21', status: 'SHIPPED' }]
        : [],
      page,
      size,
      total: group === 'IN_TRANSIT_COMPLETED' ? 21 : 0,
      totalPages: group === 'IN_TRANSIT_COMPLETED' ? 2 : 1,
    }))

    render(<AdminOrdersPage />)
    await user.click(await screen.findByRole('tab', { name: 'In Transit / Completed Orders' }))
    await user.click(await screen.findByRole('button', { name: 'Next' }))

    const card = await screen.findByRole('article', { name: /order-21/i })
    expect(within(card).getByRole('button', { name: 'Move to OUT FOR DELIVERY' })).toBeInTheDocument()
    expect(within(card).queryByRole('button', { name: 'Cancel order' })).not.toBeInTheDocument()
    await waitFor(() => {
      expect(listAdminOrders).toHaveBeenLastCalledWith({
        page: 1,
        size: 20,
        group: 'IN_TRANSIT_COMPLETED',
      })
    })
  })

  it('updates an order to the next lifecycle status', async () => {
    const user = userEvent.setup()
    render(<AdminOrdersPage />)

    const card = await screen.findByRole('article', { name: /order-123/i })
    await user.click(within(card).getByRole('button', { name: 'Move to PACKED' }))

    await waitFor(() => {
      expect(updateAdminOrderStatus).toHaveBeenCalledWith('order-123', { status: 'PACKED' })
      expect(card).toHaveTextContent('PACKED')
    })
  })

  it('requires a cancellation reason and sends it with the status update', async () => {
    const user = userEvent.setup()
    render(<AdminOrdersPage />)

    await screen.findByRole('article', { name: /order-123/i })
    const cancelButton = screen.getByRole('button', { name: 'Cancel order' })
    expect(cancelButton.classList.contains('app-button-cancel-action')).toBe(true)
    await user.click(cancelButton)
    const updateButton = screen.getByRole('button', { name: 'Confirm cancellation' })
    expect(updateButton).toBeDisabled()

    await user.type(screen.getByLabelText(/cancellation reason/i), 'Customer requested cancellation')
    await user.click(updateButton)

    await waitFor(() => {
      expect(updateAdminOrderStatus).toHaveBeenCalledWith('order-123', {
        status: 'CANCELLED',
        reason: 'Customer requested cancellation',
      })
    })
    expect(await screen.findByRole('tab', { name: 'Cancelled Orders' })).toHaveAttribute(
      'aria-selected',
      'true'
    )
    expect(await screen.findByRole('article', { name: /order-123/i })).toHaveTextContent('CANCELLED')
  })
})
