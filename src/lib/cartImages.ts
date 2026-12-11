import { fetchProduct } from './api/products'
import type { CartViewItem } from './api/cart'
import { getCartImageFallback } from './persistence/guestCartStorage'

export async function resolveCartItemImages(
  items: CartViewItem[]
): Promise<{ items: CartViewItem[]; failed: boolean }> {
  let failed = false
  const resolvedItems = await Promise.all(items.map(async (item) => {
    const imageUrl = item.imageUrl || getCartImageFallback(item.productId)
    if (imageUrl) {
      return { ...item, imageUrl }
    }

    try {
      const product = await fetchProduct(item.productId)
      if (product.imageUrl) {
        return { ...item, imageUrl: product.imageUrl }
      }
    } catch {
      failed = true
    }

    failed = true
    return item
  }))

  return { items: resolvedItems, failed }
}
