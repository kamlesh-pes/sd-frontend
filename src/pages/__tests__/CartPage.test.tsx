import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getCart, removeCartItem, updateCartItem } from '../../lib/api/cart'
import { clearSession, saveSession } from '../../lib/auth/session'
import { guestCartStore } from '../../state/guestCart'
import { CartPage } from '../CartPage'

vi.mock('../../lib/api/cart', () => ({
  getCart: vi.fn(),
  normalizeCartItems: (payload: { data: { items: Array<Record<string, unknown>> } }) =>
    payload.data.items.map((item) => {
      const product = typeof item.product === 'object' && item.product !== null
        ? item.product as Record<string, unknown>
        : {}
      const images = typeof product.images === 'object' && product.images !== null
        ? product.images as Record<string, unknown>
        : {}

      return {
        productId: item.productId,
        name: item.name,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        imageUrl: item.imageUrl ?? product.imageUrl ?? images.thumbnail ?? images.primary,
      }
    }),
  removeCartItem: vi.fn(),
  updateCartItem: vi.fn(),
}))

describe('CartPage', () => {
  beforeEach(() => {
    clearSession()
    guestCartStore.getState().clear()
    vi.mocked(getCart).mockReset()
    vi.mocked(removeCartItem).mockReset()
    vi.mocked(updateCartItem).mockReset()
  })

  afterEach(() => {
    cleanup()
    clearSession()
  })

  it('shows guest cart details and updates quantities locally', async () => {
    const user = userEvent.setup()
    guestCartStore.getState().addItem({
      productId: 'product-1',
      name: 'Laptop',
      quantity: 1,
      unitPrice: '899.00',
      imageUrl: '/media/products/laptop.webp',
    })

    render(<CartPage />)

    expect(screen.getByRole('heading', { name: 'Your cart' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Checkout' })).toHaveAttribute(
      'href',
      '/login?returnTo=%2Fcheckout'
    )
    expect(screen.getByText('Laptop')).toBeInTheDocument()
    expect(screen.getByText('₹899.00')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Laptop' })).toHaveAttribute('src', '/media/products/laptop.webp')
    await user.click(screen.getByRole('button', { name: 'Increase Laptop quantity' }))

    expect(screen.getByLabelText('Laptop quantity')).toHaveTextContent('2')
    expect(getCart).not.toHaveBeenCalled()
  })

  it('loads signed-in cart details and updates quantity through the API', async () => {
    const user = userEvent.setup()
    let quantity = 2
    saveSession({ accessToken: 'customer-token', user: { id: 'user-1', role: 'ROLE_CUSTOMER' } })
    vi.mocked(getCart).mockImplementation(async () => ({
      data: {
        items: [{
          productId: 'product-1',
          name: 'Laptop',
          quantity,
          unitPrice: '899.00',
          product: {
            images: {
              thumbnail: '/media/products/laptop-thumb.webp',
            },
          },
        }],
      },
    }))
    vi.mocked(updateCartItem).mockImplementation(async (_productId, payload) => {
      quantity = payload.quantity
      return {}
    })

    render(<CartPage />)

    expect(await screen.findByLabelText('Laptop quantity')).toHaveTextContent('2')
    expect(screen.getByRole('link', { name: 'Checkout' })).toHaveAttribute('href', '/checkout')
    expect(screen.getByRole('img', { name: 'Laptop' })).toHaveAttribute('src', '/media/products/laptop-thumb.webp')
    await user.click(screen.getByRole('button', { name: 'Increase Laptop quantity' }))

    expect(updateCartItem).toHaveBeenCalledWith('product-1', { quantity: 3 })
    expect(await screen.findByLabelText('Laptop quantity')).toHaveTextContent('3')
  })

  it('uses the guest product image when the server cart omits it after login', async () => {
    saveSession({ accessToken: 'customer-token', user: { id: 'user-1', role: 'ROLE_CUSTOMER' } })
    window.localStorage.setItem('sd-cart-image-fallbacks', JSON.stringify({
      'product-1': '/media/products/laptop.webp',
    }))
    vi.mocked(getCart).mockResolvedValue({
      data: {
        items: [{
          productId: 'product-1',
          name: 'Laptop',
          quantity: 1,
          unitPrice: '899.00',
        }],
      },
    })

    render(<CartPage />)

    expect(await screen.findByRole('img', { name: 'Laptop' })).toHaveAttribute(
      'src',
      '/media/products/laptop.webp'
    )
  })

  it('does not request or expose a cart for admins', () => {
    saveSession({ accessToken: 'admin-token', user: { id: 'admin-1', role: 'ROLE_ADMIN' } })

    render(<CartPage />)

    expect(screen.getByRole('heading', { name: 'Cart unavailable' })).toBeInTheDocument()
    expect(getCart).not.toHaveBeenCalled()
  })
})
