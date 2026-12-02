import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { http, HttpResponse } from 'msw'
import CheckoutPage from '../CheckoutPage'
import { server } from '../../test/server'

const mockCreateOrder = vi.fn()

vi.mock('../../lib/api/orders', () => ({
  createOrder: (...args: unknown[]) => mockCreateOrder(...args),
  generateIdempotencyKey: () => 'checkout-test-key',
}))

describe('CheckoutPage', () => {
  beforeEach(() => {
    mockCreateOrder.mockReset()
    window.sessionStorage.clear()
  })

  it('shows all cart products with shipping fields and submits the required address with an idempotency key', async () => {
    server.use(
      http.get('/api/v1/cart', () =>
        HttpResponse.json({
          data: {
            items: [
              {
                productId: 'p-1',
                name: 'Keyboard',
                quantity: 2,
                unitPrice: '79.00',
                imageUrl: '/media/keyboard.webp',
              },
              {
                productId: 'p-2',
                name: 'Mouse',
                quantity: 1,
                unitPrice: '25.00',
              },
            ],
          },
        })
      )
    )
    mockCreateOrder.mockResolvedValue({ id: 'order-123' })
    const user = userEvent.setup()

    const { container } = render(<CheckoutPage />)

    expect(await screen.findByText('Items in your cart')).toBeInTheDocument()
    expect(screen.getByText('Keyboard')).toBeInTheDocument()
    expect(screen.getByText('Mouse')).toBeInTheDocument()
    expect(container.querySelector('img')).toHaveAttribute('src', '/media/keyboard.webp')
    await user.type(screen.getByLabelText(/shipping address/i), '123 Main Street')
    await user.type(screen.getByLabelText(/city/i), 'Bengaluru')
    await user.type(screen.getByLabelText(/state/i), 'Karnataka')
    await user.type(screen.getByLabelText(/postal code/i), '560001')
    await user.type(screen.getByLabelText(/country/i), 'India')

    await user.click(screen.getByRole('button', { name: /place order/i }))

    expect(mockCreateOrder).toHaveBeenCalledWith({
      shippingAddress: '123 Main Street',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560001',
      country: 'India',
    }, 'checkout-test-key')
    expect(screen.getByText(/order placed/i)).toBeInTheDocument()
  })

  it('does not render a place-order action when the cart is empty', async () => {
    server.use(
      http.get('/api/v1/cart', () => HttpResponse.json({ data: { items: [] } }))
    )

    render(<CheckoutPage />)

    expect(await screen.findByText('Your cart is empty.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /place order/i })).not.toBeInTheDocument()
  })
})
