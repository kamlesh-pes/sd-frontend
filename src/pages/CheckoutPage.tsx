import { FormEvent, useEffect, useState } from 'react'
import Button from '../components/ui/Button'
import AddressForm, { ShippingAddress } from '../components/checkout/AddressForm'
import OrderSummary, { CheckoutCartItem } from '../components/checkout/OrderSummary'
import { createOrder, generateIdempotencyKey } from '../lib/api/orders'
import { getCart, normalizeCartItems } from '../lib/api/cart'
import { getCartImageFallback } from '../lib/persistence/guestCartStorage'

const emptyAddress: ShippingAddress = {
  shippingAddress: '',
  city: '',
  state: '',
  postalCode: '',
  country: '',
}

export default function CheckoutPage() {
  const [address, setAddress] = useState<ShippingAddress>(emptyAddress)
  const [cartItems, setCartItems] = useState<CheckoutCartItem[]>([])
  const [isCartLoading, setIsCartLoading] = useState(true)
  const [cartError, setCartError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [orderId, setOrderId] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    void getCart()
      .then((response) => {
        if (active) {
          setCartItems(
            normalizeCartItems(response).map((item) => ({
              ...item,
              imageUrl: item.imageUrl ?? getCartImageFallback(item.productId),
            }))
          )
          setCartError(null)
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setCartError(loadError instanceof Error ? loadError.message : 'Unable to load your cart.')
        }
      })
      .finally(() => {
        if (active) {
          setIsCartLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [])

  const handleAddressChange = (field: keyof ShippingAddress, value: string) => {
    setAddress((current) => ({ ...current, [field]: value }))
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()

    setError(null)
    setIsSubmitting(true)

    try {
      const idempotencyKey = generateIdempotencyKey('checkout')
      const response = await createOrder({
        shippingAddress: address.shippingAddress.trim(),
        city: address.city.trim(),
        ...(address.state.trim() ? { state: address.state.trim() } : {}),
        postalCode: address.postalCode.trim(),
        country: address.country.trim(),
      }, idempotencyKey)
      setOrderId(response.id ?? response.orderId ?? 'order-placed')
    } catch (submissionError) {
      setError(
        submissionError instanceof Error
          ? submissionError.message
          : 'Unable to place your order. Please try again.'
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="mb-6 text-3xl font-bold text-foreground">Checkout</h1>

      {error && (
        <p className="mb-4 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {error}
        </p>
      )}

      {orderId && (
        <p className="mb-4 rounded-md border border-green-500/30 bg-green-500/5 p-3 text-sm text-green-700">
          Order placed
        </p>
      )}

      {cartError && (
        <p role="alert" className="mb-4 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {cartError}
        </p>
      )}

      {isCartLoading ? (
        <p role="status" className="text-sm text-muted-foreground">Loading your cart...</p>
      ) : cartError ? null : cartItems.length === 0 ? (
        <section className="rounded-lg border border-border p-6">
          <p className="text-foreground">Your cart is empty.</p>
          <a className="mt-3 inline-block text-primary underline" href="/cart">Return to cart</a>
        </section>
      ) : (
        <form className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]" onSubmit={(event) => void handleSubmit(event)}>
          <section className="space-y-6 rounded-xl border border-border bg-background p-5">
            <AddressForm address={address} onChange={handleAddressChange} />

            <Button type="submit" disabled={isSubmitting} className="w-full">
              {isSubmitting ? 'Placing order...' : 'Place order'}
            </Button>
          </section>

          <OrderSummary cartItems={cartItems} />
        </form>
      )}
    </main>
  )
}
