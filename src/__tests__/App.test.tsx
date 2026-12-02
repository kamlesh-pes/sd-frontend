import { fireEvent, render, screen, waitFor } from '@testing-library/react'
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
    http.get('/api/v1/admin/reports/orders', () =>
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
    )
  )
  render(<App />)

  expect(await screen.findByRole('row', { name: /order-123/i })).toHaveTextContent('CONFIRMED')
  expect(screen.queryByText('Dashboard data is not connected yet.')).not.toBeInTheDocument()
})

it('clears the local session when the user logs out after admin access verification fails', async () => {
  window.history.replaceState({}, '', '/admin/products')
  setAdminSession('ROLE_ADMIN')
  server.use(
    http.get('/api/v1/auth/me', () =>
      HttpResponse.json(
        { error: { code: 'UNAUTHORIZED', message: 'Unauthorized', correlationId: 'test' } },
        { status: 401 }
      )
    ),
    http.post(
      '/api/v1/auth/logout',
      () =>
        HttpResponse.json(
          { error: { code: 'NETWORK_ERROR', message: 'Logout unavailable', correlationId: 'test' } },
          { status: 503 }
        )
    )
  )
  render(<App />)

  expect(await screen.findByText(/unable to verify admin access/i)).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Log out' }))

  await waitFor(() => {
    expect(window.sessionStorage.getItem('sd-auth-session')).toBeNull()
    expect(screen.getByRole('link', { name: 'Log in to continue' })).toBeInTheDocument()
  })
})
