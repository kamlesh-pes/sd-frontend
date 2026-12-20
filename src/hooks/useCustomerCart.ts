import { useCallback, useEffect, useState } from 'react'
import { useStore } from 'zustand'
import { addCartItem, getCart, normalizeCartItems } from '../lib/api/cart'
import type { Product } from '../lib/api/products'
import { guestCartStore } from '../state/guestCart'
import { showToast } from '../components/ui/Toast'

export function useCustomerCart(isAuthenticated: boolean, isAdmin: boolean) {
  const guestItems = useStore(guestCartStore, (state) => state.items)
  const [serverItemCount, setServerItemCount] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const refreshServerCart = useCallback(async () => {
    const cart = await getCart()
    setServerItemCount(normalizeCartItems(cart).reduce((count, item) => count + item.quantity, 0))
    setError(null)
  }, [])

  useEffect(() => {
    let active = true
    if (!isAuthenticated || isAdmin) {
      setServerItemCount(0)
      setError(null)
    } else {
      void getCart()
        .then((cart) => {
          if (active) {
            setServerItemCount(normalizeCartItems(cart).reduce((count, item) => count + item.quantity, 0))
            setError(null)
          }
        })
        .catch((loadError: unknown) => {
          if (active) {
            const message = loadError instanceof Error ? loadError.message : 'Unable to load your cart.'
            setError(message)
            showToast('error', message)
          }
        })
    }

    return () => {
      active = false
    }
  }, [isAuthenticated, isAdmin, guestItems.length])

  const addToCart = useCallback(async (product: Product) => {
    setError(null)

    if (isAuthenticated) {
      await addCartItem({ productId: product.id, quantity: 1 })
      await refreshServerCart()
      window.dispatchEvent(new CustomEvent('sahastra-cart-changed'))
      return
    }

    guestCartStore.getState().addItem({
      productId: product.id,
      name: product.name,
      quantity: 1,
      unitPrice: String(product.price ?? product.effectivePrice ?? product.basePrice ?? '0'),
      imageUrl: product.imageUrl,
    })
  }, [isAuthenticated, refreshServerCart])

  const guestItemCount = guestItems.reduce((total, item) => total + item.quantity, 0)

  return {
    itemCount: isAdmin ? 0 : isAuthenticated ? serverItemCount : guestItemCount,
    error,
    addToCart,
    refreshServerCart,
  }
}
