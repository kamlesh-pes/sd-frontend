import { describe, expect, it } from 'vitest'
import { normalizeCartItems } from '../cart'

describe('cart API response handling', () => {
  it('reads product images from a cart item response', () => {
    expect(normalizeCartItems({
      data: {
        items: [{
          productId: 'product-1',
          name: 'Laptop',
          quantity: 1,
          images: {
            thumbnail: '/media/products/laptop-thumb.webp',
            primary: '/media/products/laptop.webp',
          },
        }],
      },
    })).toEqual([{
      productId: 'product-1',
      name: 'Laptop',
      quantity: 1,
      unitPrice: undefined,
      imageUrl: '/media/products/laptop-thumb.webp',
    }])
  })
})
