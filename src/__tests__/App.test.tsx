import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import App from '../App'
import { server } from '../test/server'
import { guestCartStore } from '../state/guestCart'

function setAdminSession(role: string) {
  window.sessionStorage.setItem(
    'sd-auth-session',
    JSON.stringify({
      accessToken: 'test-token',
      user: { id: 'user-1', email: 'user@example.com', role },
    })
  )
}

beforeEach(() => {
  window.history.replaceState({}, '', '/')
  window.sessionStorage.clear()
  guestCartStore.getState().clear()
})

it('renders the customer product page at the root route', () => {
  render(<App />)
  expect(screen.getByRole('heading', { name: 'Products' })).toBeInTheDocument()
  expect(screen.getByRole('textbox', { name: 'Search products' })).toBeInTheDocument()
})

it('shows order confirmation and customer order history on the orders route', async () => {
  window.history.replaceState({ orderPlaced: true }, '', '/orders')
  setAdminSession('ROLE_CUSTOMER')
  server.use(
    http.get('/api/v1/cart', () => HttpResponse.json({ data: { items: [] } })),
    http.get('/api/v1/orders', () =>
      HttpResponse.json({
        data: {
          items: [],
          page: 0,
          size: 20,
          total: 0,
          totalPages: 0,
        },
      })
    )
  )

  render(<App />)

  expect(await screen.findByRole('heading', { name: 'Order history' })).toBeInTheDocument()
  expect(await screen.findByText('Order placed successfully.')).toBeInTheDocument()
  expect(screen.getByText('No orders yet.')).toBeInTheDocument()
})

it('navigates to order history after successful checkout order creation', async () => {
  window.history.replaceState({}, '', '/checkout')
  window.localStorage.clear()
  setAdminSession('ROLE_CUSTOMER')
  server.use(
    http.get('/api/v1/cart', () =>
      HttpResponse.json({
        data: {
          items: [{ productId: 'p-1', name: 'Keyboard', quantity: 1, unitPrice: '79.00' }],
        },
      })
    ),
    http.post('/api/v1/orders', () => HttpResponse.json({ data: { id: 'ord-1' } }, { status: 201 })),
    http.get('/api/v1/products/p-1', () =>
      HttpResponse.json({ data: { id: 'p-1', name: 'Keyboard', imageUrl: '/media/keyboard.webp' } })
    ),
    http.get('/api/v1/orders/ord-1', () =>
      HttpResponse.json({
        data: {
          items: [{ productId: 'p-1', name: 'Keyboard', quantity: 1, unitPrice: '79.00' }],
        },
      })
    ),
    http.get('/api/v1/orders', () =>
      HttpResponse.json({
        data: {
          items: [{
            id: 'ord-1',
            status: 'PENDING',
            total: '79.00',
            createdAt: '2026-12-05T12:00:00Z',
            cancelEligible: true,
          }],
          page: 0,
          size: 20,
          total: 1,
          totalPages: 1,
        },
      })
    )
  )
  const user = userEvent.setup()

  render(<App />)

  await user.type(await screen.findByLabelText(/shipping address/i), '1 Main Street')
  await user.type(screen.getByLabelText(/city/i), 'Bengaluru')
  await user.type(screen.getByLabelText(/state/i), 'Karnataka')
  await user.type(screen.getByLabelText(/postal code/i), '560001')
  await user.type(screen.getByLabelText(/country/i), 'India')
  await user.click(screen.getByRole('button', { name: /place order/i }))

  expect(await screen.findByRole('heading', { name: 'Order history' })).toBeInTheDocument()
  expect(await screen.findByText('Order placed successfully.')).toBeInTheDocument()
  expect(await screen.findByText('ord-1')).toBeInTheDocument()
})

it('opens the cart details page from the cart route', () => {
  window.history.replaceState({}, '', '/cart')
  guestCartStore.getState().addItem({
    productId: 'product-1',
    name: 'Laptop',
    quantity: 1,
    unitPrice: '899.00',
  })

  render(<App />)

  expect(screen.getByRole('heading', { name: 'Your cart' })).toBeInTheDocument()
  expect(screen.getByText('Laptop')).toBeInTheDocument()
})

it('preserves the cart and asks guests to log in before checkout', () => {
  window.history.replaceState({}, '', '/checkout')
  guestCartStore.getState().addItem({
    productId: 'product-1',
    name: 'Laptop',
    quantity: 1,
    unitPrice: '899.00',
  })

  render(<App />)

  expect(screen.getByRole('heading', { name: 'Sign in to checkout' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Log in to continue' })).toHaveAttribute(
    'href',
    '/login?returnTo=%2Fcheckout'
  )
  expect(guestCartStore.getState().items).toHaveLength(1)
})

it('navigates to login with the current route when a protected API returns 401', async () => {
  window.history.replaceState({}, '', '/admin/orders?status=PENDING')
  setAdminSession('ROLE_ADMIN')
  server.use(
    http.get('/api/v1/auth/me', () =>
      HttpResponse.json({
        data: { id: 'user-1', email: 'admin@example.com', role: 'ROLE_ADMIN' },
      })
    ),
    http.get('/api/v1/admin/orders', () =>
      HttpResponse.json(
        { error: { code: 'UNAUTHORIZED', message: 'Unauthorized', correlationId: 'test-401' } },
        { status: 401 }
      )
    )
  )

  render(<App />)

  expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
  expect(window.location.pathname).toBe('/login')
  expect(new URLSearchParams(window.location.search).get('returnTo')).toBe('/admin/orders?status=PENDING')
})

it('renders admin product management at its route', async () => {
  window.history.replaceState({}, '', '/admin/products')
  setAdminSession('ROLE_CUSTOMER')
  server.use(
    http.get('/api/v1/auth/me', () =>
      HttpResponse.json({
        data: { id: 'user-1', email: 'admin@example.com', role: 'ROLE_ADMIN' },
      })
    )
  )
  render(<App />)

  expect(await screen.findByRole('button', { name: 'Add product' })).toBeInTheDocument()
  expect(screen.getByText('Inventory')).toBeInTheDocument()
})

it('denies customer access even when the editable session claims an admin role', async () => {
  window.history.replaceState({}, '', '/admin/products')
  setAdminSession('ROLE_ADMIN')
  render(<App />)

  expect(await screen.findByRole('heading', { name: 'Admin access required' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Add product' })).not.toBeInTheDocument()
  expect(screen.queryByText('Inventory')).not.toBeInTheDocument()
})

it('shows customer orders on the admin orders route after backend role verification', async () => {
  window.history.replaceState({}, '', '/admin/orders')
  setAdminSession('ROLE_CUSTOMER')
  server.use(
    http.get('/api/v1/auth/me', () =>
      HttpResponse.json({
        data: { id: 'user-1', email: 'admin@example.com', role: 'ROLE_ADMIN' },
      })
    ),
    http.get('/api/v1/admin/orders', () =>
      HttpResponse.json({
        data: {
          items: [{
            orderId: 'order-123',
            status: 'CONFIRMED',
            createdAt: '2026-12-01T10:00:00Z',
            total: '159.00',
            itemCount: 2,
          }],
          page: 0,
          size: 20,
          total: 1,
          totalPages: 1,
        },
      })
    ),
    http.get('/api/v1/admin/orders/order-123', () =>
      HttpResponse.json({ data: { items: [] } })
    )
  )
  render(<App />)

  expect(await screen.findByRole('article', { name: /order-123/i })).toHaveTextContent('CONFIRMED')
  expect(screen.queryByText('Dashboard data is not connected yet.')).not.toBeInTheDocument()
})

it('redirects to login with the current admin route when admin access verification fails', async () => {
  window.history.replaceState({}, '', '/admin/products?view=inventory')
  setAdminSession('ROLE_ADMIN')
  server.use(
    http.get('/api/v1/auth/me', () =>
      HttpResponse.json(
        { error: { code: 'SERVICE_UNAVAILABLE', message: 'Verification unavailable', correlationId: 'test' } },
        { status: 503 }
      )
    )
  )
  render(<App />)

  expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
  expect(window.location.pathname).toBe('/login')
  expect(new URLSearchParams(window.location.search).get('returnTo')).toBe('/admin/products?view=inventory')
})
