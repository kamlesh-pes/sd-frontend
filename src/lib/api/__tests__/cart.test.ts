import { describe, expect, it } from 'vitest'
import { normalizeCartItems, normalizeCartTotals } from '../cart'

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

  it('normalizes product shipping price and backend-calculated totals', () => {
    const response = {
      data: {
        items: [{
          productId: 'product-1',
          name: 'Laptop',
          quantity: 1,
          shippingPrice: '0.00',
        }],
        subtotal: '990.00',
        tax: '99.00',
        shipping: '9.99',
        total: '999.99',
      },
    }

    expect(normalizeCartItems(response)[0].shippingPrice).toBe('0.00')
    expect(normalizeCartTotals(response)).toEqual({
      subtotal: '990.00',
      tax: '99.00',
      shipping: '9.99',
      total: '999.99',
    })
  })

  it('rejects partial backend totals instead of deriving missing amounts', () => {
    expect(() => normalizeCartTotals({ data: { subtotal: '990.00' } })).toThrow(
      'Cart pricing must include valid subtotal, tax, shipping, and total amounts.'
    )
  })
})
