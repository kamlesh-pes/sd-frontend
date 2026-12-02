import { useCallback } from 'react'
import { mergeGuestCartIntoServerCart } from '../lib/api/cart'
import { saveCartImageFallbacks } from '../lib/persistence/guestCartStorage'
import { guestCartStore } from '../state/guestCart'

export function useCartMerge() {
  const mergeGuestCart = useCallback(async (): Promise<boolean> => {
    const items = guestCartStore.getState().items

    if (!items.length) {
      return false
    }

    try {
      await mergeGuestCartIntoServerCart(items)
      saveCartImageFallbacks(items)
      guestCartStore.getState().clear()
      window.dispatchEvent(new CustomEvent('sahastra-cart-changed'))
      return true
    } catch {
      return false
    }
  }, [])

  return { mergeGuestCart }
}
