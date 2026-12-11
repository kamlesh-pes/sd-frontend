import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { saveSession } from '../../lib/auth/session'
import { guestCartStore } from '../../state/guestCart'
import { guestCartStorageKey } from '../../lib/persistence/guestCartStorage'
import { useAppStore } from '../../state/store'
import ProductsPage from '../ProductsPage'
import SiteHeader from '../../components/layout/SiteHeader'

describe('ProductsPage', () => {
  const mockFetch = vi.fn()

  beforeEach(() => {
    vi.stubGlobal('fetch', mockFetch)
    mockFetch.mockReset()
    window.sessionStorage.clear()
    window.localStorage.removeItem(guestCartStorageKey)
    guestCartStore.getState().clear()
    useAppStore.getState().resetFilters()
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        items: [
          {
            id: 'p1',
            name: 'Laptop Pro',
            categoryName: 'electronics',
            brandName: 'BrandX',
            effectivePrice: '1499.00',
            images: {
              primary: '/media/products/laptop-1200.webp',
              thumbnail: '/media/products/laptop-400.webp',
            },
          },
          { id: 'p2', name: 'Mechanical Keyboard', category: 'accessories', brand: 'BrandY', price: '89.99' },
        ],
        totalPages: 1,
        page: 0,
      }),
      headers: new Headers(),
    })
  })

  function renderProductsPage() {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    return render(
      <QueryClientProvider client={queryClient}>
        <SiteHeader />
        <ProductsPage />
      </QueryClientProvider>
    )
  }

  it('shows product skeletons until the API responds', async () => {
    let releaseProducts: (() => void) | undefined
    mockFetch.mockImplementation(() => new Promise((resolve) => {
      releaseProducts = () => resolve({
        ok: true,
        status: 200,
        json: async () => ({
          items: [{ id: 'p1', name: 'Laptop Pro', price: '1499.00' }],
          totalPages: 1,
          page: 0,
        }),
        headers: new Headers(),
      })
    }))

    renderProductsPage()

    expect(screen.getByRole('status', { name: 'Loading products' })).toBeInTheDocument()
    await waitFor(() => expect(releaseProducts).toBeDefined())
    releaseProducts?.()

    expect(await screen.findByText('Laptop Pro')).toBeInTheDocument()
    expect(screen.queryByRole('status', { name: 'Loading products' })).not.toBeInTheDocument()
  })

  it('renders products fetched from the API and supports search input', async () => {
    renderProductsPage()

    await waitFor(() => {
      expect(screen.getByText('Laptop Pro')).toBeInTheDocument()
    })

    it('shows products from the selected category', async () => {
      const user = userEvent.setup()
      mockFetch.mockImplementation(async (input: string) => {
        const requestUrl = new URL(String(input), window.location.origin)
        const category = requestUrl.searchParams.get('category')
        const allProducts = [
          { id: 'p1', name: 'Laptop Pro', categoryName: 'Electronics', effectivePrice: '1499.00' },
          { id: 'p2', name: 'Mechanical Keyboard', categoryName: 'Accessories', price: '89.99' },
        ]

        return {
          ok: true,
          status: 200,
          json: async () => ({
            items: category
              ? allProducts.filter((product) => product.categoryName.toLowerCase() === category.toLowerCase())
              : allProducts,
            totalPages: 1,
            page: 0,
          }),
          headers: new Headers(),
        }
      })

      renderProductsPage()

      await user.selectOptions(await screen.findByLabelText('Select category'), 'electronics')

      expect(await screen.findByText('Laptop Pro')).toBeInTheDocument()
      expect(screen.queryByText('Mechanical Keyboard')).not.toBeInTheDocument()
      expect(mockFetch).toHaveBeenCalledWith(
        '/api/v1/products?category=electronics',
        expect.objectContaining({ method: 'GET' })
      )
    })

    expect(screen.queryByText('electronics')).not.toBeInTheDocument()
    expect(screen.getByText('BrandX')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Laptop Pro' })).toHaveAttribute(
      'src',
      '/media/products/laptop-400.webp'
    )

    const input = screen.getByLabelText(/search products/i)
    expect(input).toBeInTheDocument()
  })

  it('shows and updates the guest cart size from product cards', async () => {
    const user = userEvent.setup()
    renderProductsPage()

    expect(await screen.findByRole('link', { name: 'Cart: 0 items' })).toBeInTheDocument()
    await user.click((await screen.findAllByRole('button', { name: /Add .* to cart/ }))[0])

    expect(screen.getByRole('link', { name: 'Cart: 1 items' })).toBeInTheDocument()
  })

  it('loads signed-in cart size and adds products using the backend cart API', async () => {
    const user = userEvent.setup()
    let serverCartQuantity = 2
    act(() => {
      saveSession({
        accessToken: 'customer-token',
        user: { id: 'user-1', role: 'ROLE_CUSTOMER' },
      })
    })
    mockFetch.mockImplementation(async (input: string) => {
      const url = String(input)
      if (url === '/api/v1/cart') {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            data: { items: [{ productId: 'p1', name: 'Laptop Pro', quantity: serverCartQuantity }] },
          }),
          headers: new Headers(),
        }
      }
      if (url === '/api/v1/cart/items') {
        serverCartQuantity += 1
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true }),
          headers: new Headers(),
        }
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          items: [
            { id: 'p1', name: 'Laptop Pro', categoryName: 'electronics', brandName: 'BrandX', effectivePrice: '1499.00', stock: 5 },
            { id: 'p2', name: 'Mechanical Keyboard', category: 'accessories', brand: 'BrandY', price: '89.99', stock: 1 },
          ],
          totalPages: 1,
          page: 0,
        }),
        headers: new Headers(),
      }
    })

    renderProductsPage()

    expect(await screen.findByRole('link', { name: 'Cart: 2 items' })).toBeInTheDocument()
    expect(await screen.findAllByRole('button', { name: /Add .* to cart/ })).toHaveLength(2)
    await user.click(screen.getAllByRole('button', { name: /Add .* to cart/ })[0])

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        '/api/v1/cart/items',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ productId: 'p1', quantity: 1 }),
        })
      )
    })
    expect(await screen.findByRole('link', { name: 'Cart: 3 items' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Cart: 3 items' })).toHaveAttribute('href', '/cart')
  })

  it('refreshes the cart after signing in without remounting the page', async () => {
    mockFetch.mockImplementation(async (input: string) => {
      if (String(input) === '/api/v1/cart') {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            data: { items: [{ productId: 'p1', name: 'Laptop Pro', quantity: 2 }] },
          }),
          headers: new Headers(),
        }
      }

      return {
        ok: true,
        status: 200,
        json: async () => ({
          items: [
            { id: 'p1', name: 'Laptop Pro', categoryName: 'electronics', brandName: 'BrandX', effectivePrice: '1499.00' },
            { id: 'p2', name: 'Mechanical Keyboard', category: 'accessories', brand: 'BrandY', price: '89.99' },
          ],
          totalPages: 1,
          page: 0,
        }),
        headers: new Headers(),
      }
    })

    renderProductsPage()
    expect(await screen.findByRole('link', { name: 'Cart: 0 items' })).toBeInTheDocument()

    act(() => {
      saveSession({
        accessToken: 'customer-token',
        user: { id: 'user-1', role: 'ROLE_CUSTOMER' },
      })
    })

    expect(await screen.findByRole('link', { name: 'Cart: 2 items' })).toBeInTheDocument()
    expect(mockFetch).toHaveBeenCalledWith(
      '/api/v1/cart',
      expect.objectContaining({
        headers: expect.any(Headers),
      })
    )
  })

  it('does not show cart controls or fetch cart data for admins', async () => {
    saveSession({
      accessToken: 'admin-token',
      user: { id: 'admin-1', role: 'ROLE_ADMIN' },
    })
    renderProductsPage()

    expect(await screen.findByText('Laptop Pro')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /cart/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Add .* to cart/ })).not.toBeInTheDocument()
    expect(mockFetch).not.toHaveBeenCalledWith('/api/v1/cart', expect.anything())
  })

  it('paginates product results from the server', async () => {
    const user = userEvent.setup()
    mockFetch.mockImplementation(async (input: string) => {
      const requestUrl = new URL(String(input), window.location.origin)
      const page = Number(requestUrl.searchParams.get('page') ?? 0)

      return {
        ok: true,
        status: 200,
        json: async () => ({
          items: [{
            id: `p${page + 1}`,
            name: page === 0 ? 'Page One Product' : 'Page Two Product',
            category: 'electronics',
            price: '10.00',
          }],
          totalPages: 2,
          total: 21,
          page,
        }),
        headers: new Headers(),
      }
    })
    renderProductsPage()

    expect(await screen.findByText('Page One Product')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByText('Page Two Product')).toBeInTheDocument()
    expect(screen.getByText('Page 2 of 2')).toBeInTheDocument()
    expect(mockFetch).toHaveBeenLastCalledWith(
      '/api/v1/products?page=1',
      expect.objectContaining({ method: 'GET' })
    )
  })
})
