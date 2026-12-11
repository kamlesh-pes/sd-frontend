import { render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import userEvent from '@testing-library/user-event'
import { saveSession } from '../../lib/auth/session'
import { guestCartStore } from '../../state/guestCart'
import { guestCartStorageKey } from '../../lib/persistence/guestCartStorage'
import ProductDetail from '../ProductDetail'

describe('ProductDetail', () => {
  const mockFetch = vi.fn()

  beforeEach(() => {
    vi.stubGlobal('fetch', mockFetch)
    mockFetch.mockReset()
    window.sessionStorage.clear()
    window.localStorage.removeItem(guestCartStorageKey)
    guestCartStore.getState().clear()
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        id: 'p1',
        name: 'Laptop Pro',
        brand: 'BrandX',
        category: 'electronics',
        description: 'A premium laptop for work and play.',
        price: '1499.00',
        stock: 8,
      }),
      headers: new Headers(),
    })
  })

  it('renders product details and add-to-cart action', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    render(
      <QueryClientProvider client={queryClient}>
        <ProductDetail productId="p1" />
      </QueryClientProvider>
    )

    await waitFor(() => {
      expect(screen.getByText('Laptop Pro')).toBeInTheDocument()
    })

    expect(screen.getByText('A premium laptop for work and play.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /add to cart/i })).toBeInTheDocument()
  })

  it('labels zero-stock products as out of stock and disables adding them', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        id: 'p1',
        name: 'Laptop Pro',
        price: '1499.00',
        stock: 0,
      }),
      headers: new Headers(),
    })
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    render(
      <QueryClientProvider client={queryClient}>
        <ProductDetail productId="p1" />
      </QueryClientProvider>
    )

    expect(await screen.findByText('Out of stock')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add to cart' })).toBeDisabled()
  })

  it('adds a product to the signed-in customer cart and links to cart details', async () => {
    const user = userEvent.setup()
    let cartQuantity = 0
    saveSession({
      accessToken: 'customer-token',
      user: { id: 'user-1', role: 'ROLE_CUSTOMER' },
    })
    mockFetch.mockImplementation(async (input: string) => {
      if (input === '/api/v1/cart/items') {
        cartQuantity += 1
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true }),
          headers: new Headers(),
        }
      }

      if (input === '/api/v1/cart') {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            data: {
              items: cartQuantity
                ? [{ productId: 'p1', name: 'Laptop Pro', quantity: cartQuantity }]
                : [],
            },
          }),
          headers: new Headers(),
        }
      }

      return {
        ok: true,
        status: 200,
        json: async () => ({
          id: 'p1',
          name: 'Laptop Pro',
          brand: 'BrandX',
          category: 'electronics',
          description: 'A premium laptop for work and play.',
          price: '1499.00',
          stock: 8,
        }),
        headers: new Headers(),
      }
    })

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={queryClient}>
        <ProductDetail productId="p1" />
      </QueryClientProvider>
    )

    expect(await screen.findByRole('button', { name: 'Add to cart' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Add to cart' }))

    expect(await screen.findByRole('link', { name: 'Cart: 1 items' })).toHaveAttribute('href', '/cart')
    expect(mockFetch).toHaveBeenCalledWith(
      '/api/v1/cart/items',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ productId: 'p1', quantity: 1 }),
      })
    )
  })
})
