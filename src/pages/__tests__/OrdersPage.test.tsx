import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect } from 'vitest'
import { http, HttpResponse } from 'msw'
import OrdersPage from '../OrdersPage'
import OrderDetailPage from '../OrderDetailPage'
import { server } from '../../test/server'
import ToastViewport from '../../components/ui/Toast'

describe('OrdersPage', () => {
  it('renders item prices and totals and separates delivered orders into past orders', () => {
    const orders = [
      {
        id: 'ord-1',
        createdAt: '2026-10-01T12:00:00Z',
        status: 'Packed',
        total: '179.98',
        itemCount: 2,
        items: [{ id: 'i-1', name: 'Keyboard', quantity: 2, unitPrice: '79.99' }],
      },
      {
        id: 'ord-old',
        createdAt: '2026-09-01T12:00:00Z',
        status: 'DELIVERED',
        total: '249.99',
        items: [{ id: 'i-2', name: 'Mouse', quantity: 1, unitPrice: '249.99' }],
      },
    ]

    render(<OrdersPage orders={orders} />)

    expect(screen.getByText('Order history')).toBeInTheDocument()
    expect(screen.getByText('01-Oct-2026')).toBeInTheDocument()
    const orderId = screen.getByText('ord-1')
    expect(orderId).toHaveClass('font-mono', 'text-xs')
    expect(screen.getByText('Item total: ₹159.98').closest('li')).toHaveClass('cursor-default')
    expect(screen.getByText('₹179.98')).toHaveClass('cursor-default')
    expect(orderId.closest('article')).toHaveClass('product-card')
    expect(screen.getByText('Packed')).toBeInTheDocument()
    expect(screen.getByText('₹179.98')).toBeInTheDocument()
    expect(screen.getByText('Effective price per item: ₹79.99')).toBeInTheDocument()
    expect(screen.getByText('Item total: ₹159.98')).toBeInTheDocument()
    const pastOrders = within(screen.getByRole('region', { name: 'Past orders' }))
    expect(pastOrders.getByText('ord-old')).toBeInTheDocument()
    expect(pastOrders.getByText('01-Sep-2026')).toBeInTheDocument()
    expect(pastOrders.getByText('Mouse')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Orders' })).queryByText('ord-old')).not.toBeInTheDocument()
  })

  it('loads customer order history one server-paginated page at a time', async () => {
    const user = userEvent.setup()
    const requestedPages: number[] = []
    server.use(
      http.get('/api/v1/orders', ({ request }) => {
        const url = new URL(request.url)
        const page = Number(url.searchParams.get('page') ?? 0)
        const size = Number(url.searchParams.get('size') ?? 20)
        requestedPages.push(page)
        return HttpResponse.json({
          data: {
            items: [{
              id: page === 0 ? 'order-1' : 'order-21',
              createdAt: '2026-10-01T12:00:00Z',
              status: 'PACKED',
              total: '100.00',
              cancelEligible: false,
              items: [],
            }],
            page,
            size,
            total: 21,
            totalPages: 2,
          },
        })
      }),
      http.get('/api/v1/orders/:orderId', () => HttpResponse.json({ data: { items: [] } }))
    )

    render(<OrdersPage />)

    expect(await screen.findByText('order-1')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByText('order-21')).toBeInTheDocument()
    expect(screen.queryByText('order-1')).not.toBeInTheDocument()
    expect(requestedPages).toContain(1)
  })

  it('loads customer orders and only offers cancellation when the backend allows it', async () => {
    let cancelled = false
    let cancellationReason: unknown
    server.use(
      http.get('/api/v1/orders', () =>
        HttpResponse.json({
          data: {
            items: [
              {
                id: 'ord-3',
                createdAt: '2026-10-01T12:00:00Z',
                status: cancelled ? 'CANCELLED' : 'Packed',
                total: '179.98',
                cancelEligible: !cancelled,
              },
              {
                id: 'ord-4',
                createdAt: '2026-10-01T12:00:00Z',
                status: 'Shipped',
                total: '249.99',
                cancelEligible: false,
              },
            ],
            page: 0,
            size: 20,
            total: 2,
            totalPages: 1,
          },
        })
      ),
      http.get('/api/v1/orders/:orderId', ({ params }) =>
        HttpResponse.json({
          data: {
            items: [{
              productId: `${params.orderId}-product`,
              productName: 'Keyboard',
              sku: 'KEYBOARD-1',
              quantity: 2,
              unitPrice: 79.99,
              lineTotal: 159.98,
            }],
          },
        })
      ),
      http.get('/api/v1/products/:productId', ({ params }) =>
        HttpResponse.json({
          data: {
            id: params.productId,
            name: 'Keyboard',
            images: { thumbnail: '/media/products/keyboard.webp' },
          },
        })
      ),
      http.post('/api/v1/orders/ord-3/cancel', async ({ request }) => {
        cancellationReason = await request.json()
        cancelled = true
        return HttpResponse.json({ data: { id: 'ord-3', status: 'CANCELLED' } })
      })
    )
    const user = userEvent.setup()
    render(<><ToastViewport /><OrdersPage showConfirmation /></>)

    expect(await screen.findByRole('status')).toHaveTextContent('Order placed successfully.')
    expect(await screen.findByText('ord-3')).toBeInTheDocument()
    expect(await screen.findAllByText('Effective price per item: ₹79.99')).toHaveLength(2)
    expect(screen.getAllByText('Item total: ₹159.98')).toHaveLength(2)
    expect(screen.getAllByRole('button', { name: 'Cancel order' })).toHaveLength(1)
    expect(await screen.findAllByRole('img', { name: 'Keyboard' })).toHaveLength(2)

    await user.click(screen.getByRole('button', { name: 'Cancel order' }))
    await user.type(screen.getByLabelText('Cancellation reason'), 'Changed my mind')
    await user.click(screen.getByRole('button', { name: 'Confirm cancellation' }))

    expect(await screen.findByText('CANCELLED')).toBeInTheDocument()
    expect(cancellationReason).toEqual({ reason: 'Changed my mind' })
    expect(screen.queryByRole('button', { name: 'Cancel order' })).not.toBeInTheDocument()
  })

  it('loads paged orders when cancellation eligibility is omitted', async () => {
    server.use(
      http.get('/api/v1/orders', () =>
        HttpResponse.json({
          data: {
            totalElements: 5,
            totalPages: 1,
            first: true,
            last: true,
            size: 20,
            content: [{
              id: '75610a98-776e-4f23-a7ee-4232311c2266',
              status: 'PENDING',
              total: 118190.00,
              createdAt: '2026-12-06T17:18:38.839485Z',
            }],
            number: 0,
            numberOfElements: 5,
            empty: false,
          },
        })

      ),
      http.get('/api/v1/orders/:orderId', () =>
        HttpResponse.json({ data: { items: [] } })
      )
    )

    render(<OrdersPage />)

    expect(await screen.findByText('75610a98-776e-4f23-a7ee-4232311c2266')).toBeInTheDocument()
    expect(screen.getByText('Pending > 1 Day')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancel order' })).not.toBeInTheDocument()
  })

  it('loads a missing order item image from product details', async () => {
    server.use(
      http.get('/api/v1/products/product-1', () =>
        HttpResponse.json({
          data: {
            id: 'product-1',
            name: 'Keyboard',
            images: { thumbnail: '/media/products/keyboard-thumb.webp' },
          },
        })
      )
    )

    render(
      <OrdersPage
        orders={[{
          id: 'ord-image',
          createdAt: '2026-10-01T12:00:00Z',
          status: 'Packed',
          total: '79.99',
          items: [{
            productId: 'product-1',
            name: 'Keyboard',
            quantity: 1,
            unitPrice: '79.99',
          }],
        }]}
      />
    )

    expect(await screen.findByRole('img', { name: 'Keyboard' })).toHaveAttribute(
      'src',
      '/media/products/keyboard-thumb.webp'
    )
  })
})

describe('OrderDetailPage', () => {
  it('renders order details and status timeline', () => {
    const order = {
      id: 'ord-2',
      createdAt: '2026-10-01T12:00:00Z',
      status: 'Shipped',
      total: '249.99',
      itemCount: 1,
      shippingAddress: {
        fullName: 'Ada Lovelace',
        addressLine1: '123 Main St',
        city: 'Boston',
        state: 'MA',
        postalCode: '02116',
        country: 'USA',
      },
      items: [{ id: 'i-2', name: 'Mouse', quantity: 1, unitPrice: '249.99' }],
      timeline: ['Ordered', 'Confirmed', 'Packed', 'Shipped'],
    }

    render(<OrderDetailPage order={order} />)

    expect(screen.getByText('Order ord-2')).toBeInTheDocument()
    expect(screen.getAllByText('Shipped').length).toBeGreaterThan(0)
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument()
    expect(screen.getByText('Ordered')).toBeInTheDocument()
    expect(screen.getByText('Packed')).toBeInTheDocument()
  })
})
