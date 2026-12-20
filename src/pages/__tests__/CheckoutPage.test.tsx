import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { http, HttpResponse } from 'msw'
import CheckoutPage from '../CheckoutPage'
import ToastViewport from '../../components/ui/Toast'
import { server } from '../../test/server'
import { savedAddressStorageKey, SavedAddress } from '../../lib/persistence/savedAddressStorage'

function renderCheckoutPage(onOrderPlaced?: () => void) {
  return render(
    <>
      <ToastViewport />
      <CheckoutPage onOrderPlaced={onOrderPlaced} />
    </>
  )
}

const mockCreateOrder = vi.fn()

vi.mock('../../lib/api/orders', () => ({
  createOrder: (...args: unknown[]) => mockCreateOrder(...args),
  generateIdempotencyKey: () => 'checkout-test-key',
}))

describe('CheckoutPage', () => {
  beforeEach(() => {
    mockCreateOrder.mockReset()
    window.sessionStorage.clear()
    window.localStorage.clear()
  })

  it('shows checkout skeletons until the cart API responds', async () => {
    let releaseCart: (() => void) | undefined
    server.use(
      http.get('/api/v1/cart', async () => {
        await new Promise<void>((resolve) => {
          releaseCart = resolve
        })
        return HttpResponse.json({ data: { items: [] } })
      })
    )

    renderCheckoutPage()

    expect(screen.getByRole('status', { name: 'Loading checkout' })).toBeInTheDocument()
    await waitFor(() => expect(releaseCart).toBeDefined())
    releaseCart?.()

    expect(await screen.findByText('Your cart is empty.')).toBeInTheDocument()
    expect(screen.queryByRole('status', { name: 'Loading checkout' })).not.toBeInTheDocument()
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
                shippingPrice: '0.00',
                imageUrl: '/media/keyboard.webp',
              },
              {
                productId: 'p-2',
                name: 'Mouse',
                quantity: 1,
                unitPrice: '25.00',
                shippingPrice: '9.99',
              },
            ],
            subtotal: '93.22',
            tax: '16.78',
            shipping: '40.00',
            total: '150.00',
          },
        })
      ),
      http.get('/api/v1/products/p-2', () =>
        HttpResponse.json({
          data: {
            id: 'p-2',
            name: 'Mouse',
            images: { thumbnail: '/media/products/mouse-thumb.webp' },
          },
        })
      )
    )
    mockCreateOrder.mockResolvedValue({ id: 'order-123' })
    const onOrderPlaced = vi.fn()
    const user = userEvent.setup()

    const { container } = renderCheckoutPage(onOrderPlaced)

    expect(await screen.findByText('Items in your cart')).toBeInTheDocument()
    expect(screen.getByText('Keyboard')).toBeInTheDocument()
    expect(screen.getByText('Mouse')).toBeInTheDocument()
    expect(screen.getByText('Subtotal (excludes tax)')).toBeInTheDocument()
    expect(screen.getByText('₹93.22')).toBeInTheDocument()
    expect(screen.getByText('Tax')).toBeInTheDocument()
    expect(screen.getByText('₹16.78')).toBeInTheDocument()
    expect(screen.getByText('₹40.00')).toBeInTheDocument()
    expect(screen.getByText('₹150.00')).toBeInTheDocument()
    expect(screen.getByText('Free shipping')).toBeInTheDocument()
    expect(screen.getByLabelText(/state/i)).toBeRequired()
    expect(container.querySelector('img')).toHaveAttribute('src', '/media/keyboard.webp')
    await waitFor(() => {
      expect(Array.from(container.querySelectorAll('img')).map((image) => image.getAttribute('src'))).toEqual([
        '/media/keyboard.webp',
        '/media/products/mouse-thumb.webp',
      ])
    })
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
    expect(await screen.findByRole('status')).toHaveTextContent('Order placed successfully.')
    expect(onOrderPlaced).toHaveBeenCalledOnce()
  })

  it('does not render a place-order action when the cart is empty', async () => {
    server.use(
      http.get('/api/v1/cart', () => HttpResponse.json({ data: { items: [] } }))
    )

    renderCheckoutPage()

    expect(await screen.findByText('Your cart is empty.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /place order/i })).not.toBeInTheDocument()
  })

  it('shows free shipping in the checkout summary when backend shipping is zero', async () => {
    server.use(
      http.get('/api/v1/cart', () =>
        HttpResponse.json({
          data: {
            items: [{
              productId: 'p-1',
              name: 'Keyboard',
              quantity: 1,
              unitPrice: '990.00',
              shippingPrice: '0.00',
              imageUrl: '/media/products/keyboard.webp',
            }],
            subtotal: '990.00',
            tax: '99.00',
            shipping: '0.00',
            total: '1089.00',
          },
        })
      )
    )

    renderCheckoutPage()

    expect(await screen.findAllByText('Free shipping')).toHaveLength(2)
    expect(screen.getByText('Subtotal (excludes tax)')).toBeInTheDocument()
    expect(screen.getByText('₹1,089.00')).toBeInTheDocument()
  })

  it('prefills the most recently saved address and allows adding another address', async () => {
    server.use(
      http.get('/api/v1/cart', () =>
        HttpResponse.json({
          data: {
            items: [{
              productId: 'p-1',
              name: 'Keyboard',
              quantity: 1,
              unitPrice: '79.00',
              imageUrl: '/media/products/keyboard.webp',
            }],
          },
        })
      )
    )
    const addresses: SavedAddress[] = [
      {
        id: 'home',
        label: 'Home',
        shippingAddress: '1 Home Street',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560001',
        country: 'India',
      },
    ]
    window.sessionStorage.setItem(
      'sd-auth-session',
      JSON.stringify({ accessToken: 'test-token', user: { id: 'user-1' } })
    )
    window.localStorage.setItem(savedAddressStorageKey('user-1'), JSON.stringify(addresses))
    const user = userEvent.setup()

    const firstRender = renderCheckoutPage()

    expect(await screen.findByDisplayValue('1 Home Street')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /home/i })).toBeChecked()
    const newAddressButton = screen.getByRole('button', { name: 'Enter a new address' })
    expect(screen.getByRole('heading', { name: 'Shipping address' }).parentElement).toContainElement(newAddressButton)
    await user.click(newAddressButton)
    await user.type(screen.getByLabelText('Address label'), 'Work')
    await user.type(screen.getByLabelText(/shipping address/i), '2 Work Avenue')
    await user.type(screen.getByLabelText(/city/i), 'Mysuru')
    await user.type(screen.getByLabelText(/state/i), 'Karnataka')
    await user.type(screen.getByLabelText(/postal code/i), '570001')
    await user.type(screen.getByLabelText(/country/i), 'India')
    await user.click(screen.getByRole('button', { name: 'Save address' }))

    expect(await screen.findByRole('radio', { name: /work/i })).toBeChecked()
    expect(JSON.parse(window.localStorage.getItem(savedAddressStorageKey('user-1')) ?? '[]')).toHaveLength(2)

    firstRender.unmount()
    renderCheckoutPage()

    expect(await screen.findByDisplayValue('2 Work Avenue')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /work/i })).toBeChecked()
  })

  it('shows a validation error rather than saving an incomplete address', async () => {
    server.use(
      http.get('/api/v1/cart', () =>
        HttpResponse.json({
          data: {
            items: [{
              productId: 'p-1',
              name: 'Keyboard',
              quantity: 1,
              unitPrice: '79.00',
              imageUrl: '/media/products/keyboard.webp',
            }],
          },
        })
      )
    )
    window.sessionStorage.setItem(
      'sd-auth-session',
      JSON.stringify({ accessToken: 'test-token', user: { id: 'user-1' } })
    )
    const user = userEvent.setup()
    renderCheckoutPage()

    expect(await screen.findByText('Items in your cart')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Address label'), 'Home')
    await user.type(screen.getByLabelText(/shipping address/i), '1 Home Street')
    await user.type(screen.getByLabelText(/city/i), 'Bengaluru')
    await user.type(screen.getByLabelText(/postal code/i), '560001')
    await user.type(screen.getByLabelText(/country/i), 'India')
    await user.click(screen.getByRole('button', { name: 'Save address' }))

    expect(screen.getByRole('alert')).toHaveTextContent(/complete all required/i)
    expect(window.localStorage.getItem(savedAddressStorageKey('user-1'))).toBeNull()

    await user.type(screen.getByLabelText(/state/i), 'Karnataka')
    await user.click(screen.getByRole('button', { name: 'Save address' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Address saved on this browser.')
  })
})
