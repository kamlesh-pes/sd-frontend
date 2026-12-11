import { useCallback, useEffect, useState } from 'react'
import { useStore } from 'zustand'
import Button from '../components/ui/Button'
import { useAuth } from '../hooks/useAuth'
import { getCart, normalizeCartItems, removeCartItem, updateCartItem, type CartViewItem } from '../lib/api/cart'
import { hasAdminRole } from '../lib/auth/session'
import { resolveCartItemImages } from '../lib/cartImages'
import { formatIndianCurrency } from '../lib/money'
import { guestCartStore } from '../state/guestCart'
import Skeleton from '../components/ui/Skeleton'

async function fetchCartWithImages(): Promise<{ items: CartViewItem[]; failed: boolean }> {
  return resolveCartItemImages(normalizeCartItems(await getCart()))
}

export function CartPage() {
  const { user, isAuthenticated } = useAuth()
  const isAdmin = hasAdminRole(user)
  const guestItems = useStore(guestCartStore, (state) => state.items)
  const [serverItems, setServerItems] = useState<CartViewItem[]>([])
  const [isLoading, setIsLoading] = useState(isAuthenticated && !isAdmin)
  const [busyProductId, setBusyProductId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [imageError, setImageError] = useState(false)

  const loadServerCart = useCallback(async () => {
    const resolution = await fetchCartWithImages()
    setServerItems(resolution.items)
    setImageError(resolution.failed)
    setError(null)
  }, [])

  useEffect(() => {
    if (!isAuthenticated || isAdmin) {
      setIsLoading(false)
      setServerItems([])
      return
    }

    let active = true
    setIsLoading(true)
    void fetchCartWithImages()
      .then((resolution) => {
        if (active) {
          setServerItems(resolution.items)
          setImageError(resolution.failed)
          setError(null)
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : 'Unable to load your cart.')
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [isAuthenticated, isAdmin, loadServerCart])

  const items: CartViewItem[] = isAuthenticated
    ? serverItems
    : guestItems.map((item) => ({
        productId: item.productId,
        name: item.name,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        imageUrl: item.imageUrl,
      }))

  const changeQuantity = async (item: CartViewItem, quantity: number) => {
    if (quantity < 1) {
      return
    }

    setBusyProductId(item.productId)
    setError(null)
    try {
      if (isAuthenticated) {
        await updateCartItem(item.productId, { quantity })
        await loadServerCart()
        window.dispatchEvent(new CustomEvent('sahastra-cart-changed'))
      } else {
        guestCartStore.getState().updateItemQuantity(item.productId, quantity)
      }
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'Unable to update your cart.')
    } finally {
      setBusyProductId(null)
    }
  }

  const removeItem = async (item: CartViewItem) => {
    setBusyProductId(item.productId)
    setError(null)
    try {
      if (isAuthenticated) {
        await removeCartItem(item.productId)
        await loadServerCart()
        window.dispatchEvent(new CustomEvent('sahastra-cart-changed'))
      } else {
        guestCartStore.getState().removeItem(item.productId)
      }
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : 'Unable to remove this item.')
    } finally {
      setBusyProductId(null)
    }
  }

  if (isAdmin) {
    return (
      <main className="mx-auto max-w-4xl p-6">
        <h1 className="text-2xl font-bold text-foreground">Cart unavailable</h1>
        <p className="mt-2 text-muted-foreground">The shopping cart is only available to customers.</p>
        <a className="mt-4 inline-block text-primary underline" href="/">Return to products</a>
      </main>
    )
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-3xl font-bold text-foreground">Your cart</h1>
        <a
          href={isAuthenticated ? '/checkout' : '/login?returnTo=%2Fcheckout'}
          className="app-button-primary inline-flex items-center justify-center px-4 py-2 text-sm font-semibold no-underline"
        >
          Checkout
        </a>
      </div>

      {error && (
        <p role="alert" className="mb-4 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {error}
        </p>
      )}
      {imageError && (
        <p role="status" className="mb-4 text-sm text-muted-foreground">
          Some product images could not be loaded.
        </p>
      )}

      {isLoading ? (
        <section role="status" aria-label="Loading cart" className="space-y-3">
          {Array.from({ length: 3 }, (_, index) => (
            <div
              key={index}
              className="flex flex-col gap-4 rounded-lg border border-border p-4 sm:flex-row sm:items-center"
            >
              <Skeleton height="h-20" width="w-20" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton height="h-5" width="w-2/3" />
                <Skeleton height="h-4" width="w-24" />
              </div>
              <div className="flex items-center gap-2">
                <Skeleton height="h-8" width="w-8" />
                <Skeleton height="h-5" width="w-8" />
                <Skeleton height="h-8" width="w-8" />
                <Skeleton height="h-8" width="w-16" />
              </div>
            </div>
          ))}
        </section>
      ) : error ? null : items.length === 0 ? (
        <section className="rounded-lg border border-border p-6">
          <p className="text-foreground">Your cart is empty.</p>
          <a className="mt-3 inline-block text-primary underline" href="/">Browse products</a>
        </section>
      ) : (
        <section aria-label="Cart items" className="space-y-3">
          {items.map((item) => (
            <article key={item.productId} className="flex flex-col gap-4 rounded-lg border border-border p-4 sm:flex-row sm:items-center">
              {item.imageUrl && (
                <img
                  src={item.imageUrl}
                  alt={item.name}
                  loading="lazy"
                  className="h-20 w-20 rounded-md bg-white object-contain"
                />
              )}
              <div className="min-w-0 flex-1">
                <h2 className="font-semibold text-foreground">{item.name}</h2>
                {item.unitPrice !== undefined && (
                  <p className="mt-1 text-sm text-muted-foreground">{formatIndianCurrency(item.unitPrice)}</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  aria-label={`Decrease ${item.name} quantity`}
                  disabled={busyProductId === item.productId || item.quantity <= 1}
                  onClick={() => void changeQuantity(item, item.quantity - 1)}
                >
                  −
                </Button>
                <span aria-label={`${item.name} quantity`} className="min-w-8 text-center">{item.quantity}</span>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  aria-label={`Increase ${item.name} quantity`}
                  disabled={busyProductId === item.productId}
                  onClick={() => void changeQuantity(item, item.quantity + 1)}
                >
                  +
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={busyProductId === item.productId}
                  onClick={() => void removeItem(item)}
                >
                  Remove
                </Button>
              </div>
            </article>
          ))}
        </section>
      )}

      {!isAuthenticated && items.length > 0 && (
        <div className="mt-6 flex flex-col gap-2 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>Your cart is saved on this device. Sign in to continue with checkout.</p>
          <a href="/login?returnTo=%2Fcart" className="font-medium text-primary underline">
            Log in
          </a>
        </div>
      )}
    </main>
  )
}

export default CartPage
