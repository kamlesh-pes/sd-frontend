import { FormEvent, useEffect, useState } from 'react'
import Button from '../components/ui/Button'
import Input from '../components/ui/Input'
import AddressForm, { ShippingAddress } from '../components/checkout/AddressForm'
import OrderSummary, { CheckoutCartItem } from '../components/checkout/OrderSummary'
import { createOrder, generateIdempotencyKey } from '../lib/api/orders'
import { getCart, normalizeCartItems, normalizeCartTotals } from '../lib/api/cart'
import type { CartTotals } from '../lib/api/cart'
import { resolveCartItemImages } from '../lib/cartImages'
import {
  loadSavedAddresses,
  saveSavedAddresses,
  SavedAddress,
} from '../lib/persistence/savedAddressStorage'
import { getSession } from '../lib/auth/session'
import Skeleton from '../components/ui/Skeleton'

const emptyAddress: ShippingAddress = {
  shippingAddress: '',
  city: '',
  state: '',
  postalCode: '',
  country: '',
}

export interface CheckoutPageProps {
  onOrderPlaced?: () => void
}

export default function CheckoutPage({ onOrderPlaced }: CheckoutPageProps) {
  const [address, setAddress] = useState<ShippingAddress>(emptyAddress)
  const [addressLabel, setAddressLabel] = useState('')
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([])
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null)
  const [addressError, setAddressError] = useState<string | null>(null)
  const [addressMessage, setAddressMessage] = useState<string | null>(null)
  const [cartItems, setCartItems] = useState<CheckoutCartItem[]>([])
  const [cartTotals, setCartTotals] = useState<CartTotals | null>(null)
  const [isCartLoading, setIsCartLoading] = useState(true)
  const [cartError, setCartError] = useState<string | null>(null)
  const [imageError, setImageError] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [orderId, setOrderId] = useState<string | null>(null)
  const userId = getSession().user?.id

  useEffect(() => {
    setSavedAddresses([])
    setAddress(emptyAddress)
    setAddressLabel('')
    setSelectedAddressId(null)
    setAddressError(null)

    if (!userId) {
      return
    }

    try {
      const addresses = loadSavedAddresses(userId)
      setSavedAddresses(addresses)
      const mostRecentAddress = addresses[addresses.length - 1]
      if (mostRecentAddress) {
        setAddress(mostRecentAddress)
        setAddressLabel(mostRecentAddress.label)
        setSelectedAddressId(mostRecentAddress.id)
      }
      setAddressError(null)
    } catch (loadError) {
      setAddressError(
        loadError instanceof Error ? loadError.message : 'Unable to load saved addresses.'
      )
    }
  }, [userId])

  useEffect(() => {
    let active = true

    void getCart()
      .then(async (response) => {
        if (!active) {
          return
        }
        setCartTotals(normalizeCartTotals(response))
        const resolution = await resolveCartItemImages(normalizeCartItems(response))
        if (active) {
          setCartItems(resolution.items)
          setImageError(resolution.failed)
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
    setAddressMessage(null)
  }

  const handleSelectAddress = (savedAddress: SavedAddress) => {
    const { id, label, ...shippingAddress } = savedAddress
    setAddress(shippingAddress)
    setAddressLabel(label)
    setSelectedAddressId(id)
    setAddressError(null)
    setAddressMessage(null)
  }

  const handleAddNewAddress = () => {
    setAddress(emptyAddress)
    setAddressLabel('')
    setSelectedAddressId(null)
    setAddressError(null)
    setAddressMessage(null)
  }

  const handleSaveAddress = () => {
    setAddressError(null)
    setAddressMessage(null)

    if (!userId) {
      setAddressError('Unable to associate saved addresses with your account. Sign in again to save an address.')
      return
    }

    const normalizedAddress = {
      shippingAddress: address.shippingAddress.trim(),
      city: address.city.trim(),
      state: address.state.trim(),
      postalCode: address.postalCode.trim(),
      country: address.country.trim(),
    }
    if (
      !addressLabel.trim()
      || !normalizedAddress.shippingAddress
      || !normalizedAddress.city
      || !normalizedAddress.state
      || !normalizedAddress.postalCode
      || !normalizedAddress.country
    ) {
      setAddressError('Enter an address label and complete all required shipping address fields before saving.')
      return
    }

    const savedAddress: SavedAddress = {
      id: selectedAddressId ?? generateIdempotencyKey('address'),
      label: addressLabel.trim(),
      ...normalizedAddress,
    }
    const nextAddresses = selectedAddressId
      ? savedAddresses.map((item) => item.id === selectedAddressId ? savedAddress : item)
      : [...savedAddresses, savedAddress]

    try {
      saveSavedAddresses(userId, nextAddresses)
      setSavedAddresses(nextAddresses)
      setSelectedAddressId(savedAddress.id)
      setAddress(savedAddress)
      setAddressLabel(savedAddress.label)
      setAddressMessage('Address saved on this browser.')
    } catch (saveError) {
      setAddressError(
        saveError instanceof Error ? saveError.message : 'Unable to save this address on this browser.'
      )
    }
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
        state: address.state.trim(),
        postalCode: address.postalCode.trim(),
        country: address.country.trim(),
      }, idempotencyKey)
      setOrderId(response.id ?? response.orderId ?? 'order-placed')
      onOrderPlaced?.()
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

      {imageError && (
        <p role="status" className="mb-4 text-sm text-muted-foreground">
          Some product images could not be loaded.
        </p>
      )}

      {isCartLoading ? (
        <div role="status" aria-label="Loading checkout" className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
          <section className="space-y-5 rounded-xl border border-border bg-background p-5">
            <Skeleton height="h-7" width="w-48" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Skeleton height="h-10" />
              <Skeleton height="h-10" />
            </div>
            <Skeleton height="h-10" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Skeleton height="h-10" />
              <Skeleton height="h-10" />
            </div>
            <Skeleton height="h-10" />
            <Skeleton height="h-11" />
          </section>
          <aside className="space-y-5 rounded-xl border border-border bg-surface p-5">
            <Skeleton height="h-7" width="w-48" />
            <div className="flex gap-3">
              <Skeleton height="h-16" width="w-16" />
              <div className="flex-1 space-y-2">
                <Skeleton height="h-4" />
                <Skeleton height="h-4" width="w-2/3" />
              </div>
            </div>
            <div className="space-y-3 border-t border-border pt-4">
              <Skeleton height="h-4" />
              <Skeleton height="h-4" />
              <Skeleton height="h-4" />
              <Skeleton height="h-5" />
            </div>
          </aside>
        </div>
      ) : cartError ? null : cartItems.length === 0 ? (
        <section className="rounded-lg border border-border p-6">
          <p className="text-foreground">Your cart is empty.</p>
          <a className="mt-3 inline-block text-primary underline" href="/cart">Return to cart</a>
        </section>
      ) : (
        <form className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]" onSubmit={(event) => void handleSubmit(event)}>
          <section className="space-y-6 rounded-xl border border-border bg-background p-5">
            {savedAddresses.length > 0 && (
              <fieldset className="space-y-3">
                <legend className="text-xl font-semibold text-foreground">Saved addresses</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  {savedAddresses.map((savedAddress) => (
                    <label
                      key={savedAddress.id}
                      className="flex cursor-pointer gap-3 rounded-md border border-border p-3 text-sm"
                    >
                      <input
                        type="radio"
                        name="saved-address"
                        value={savedAddress.id}
                        checked={selectedAddressId === savedAddress.id}
                        onChange={() => handleSelectAddress(savedAddress)}
                      />
                      <span>
                        <span className="block font-medium text-foreground">{savedAddress.label}</span>
                        <span className="block text-muted-foreground">
                          {savedAddress.shippingAddress}, {savedAddress.city}, {savedAddress.postalCode}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}

            <AddressForm
              address={address}
              onChange={handleAddressChange}
              onNewAddress={handleAddNewAddress}
            />

            <Input
              id="checkout-address-label"
              label="Address label"
              value={addressLabel}
              onChange={(event) => {
                setAddressLabel(event.target.value)
                setAddressMessage(null)
              }}
              placeholder="Home, Work..."
            />

            {addressError && <p role="alert" className="text-sm text-destructive">{addressError}</p>}
            {addressMessage && <p role="status" className="text-sm text-green-700">{addressMessage}</p>}

            <div className="flex flex-wrap gap-3">
              <Button type="button" variant="secondary" onClick={handleSaveAddress}>
                {selectedAddressId ? 'Update saved address' : 'Save address'}
              </Button>
            </div>

            <Button type="submit" disabled={isSubmitting} className="w-full">
              {isSubmitting ? 'Placing order...' : 'Place order'}
            </Button>
          </section>

          <OrderSummary cartItems={cartItems} totals={cartTotals} />
        </form>
      )}
    </main>
  )
}
