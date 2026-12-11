import { apiDelete, apiGet, apiPost, apiPut } from './client'
import { cart } from './endpoints'
import type { GuestCartEntry } from '../persistence/guestCartStorage'
import { parseMoneyToCents } from '../money'

export type CartMoneyValue = string | number

export interface CartTotals {
  subtotal: CartMoneyValue
  tax: CartMoneyValue
  shipping: CartMoneyValue
  total: CartMoneyValue
}

export interface CartItemPayload {
  productId: string
  quantity: number
}

export interface CartViewItem {
  productId: string
  name: string
  quantity: number
  unitPrice?: string | number
  shippingPrice?: string | number
  imageUrl?: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isCartMoneyValue(value: unknown): value is CartMoneyValue {
  return (
    (typeof value === 'string' || typeof value === 'number')
    && parseMoneyToCents(String(value)) !== null
  )
}

export function normalizeCartItems(payload: unknown): CartViewItem[] {
  if (!isRecord(payload)) {
    throw new Error('The cart response was invalid.')
  }

  const data = isRecord(payload.data) ? payload.data : payload
  const cartData = isRecord(data.cart) ? data.cart : data
  const items = Array.isArray(cartData.items)
    ? cartData.items
    : Array.isArray(cartData.cartItems)
      ? cartData.cartItems
      : null

  if (!items) {
    throw new Error('The cart response did not contain any items.')
  }

  return items.map((value) => {
    if (!isRecord(value)) {
      throw new Error('The cart response contained an invalid item.')
    }

    const product = isRecord(value.product) ? value.product : {}
    const productId = value.productId ?? product.id
    const name = value.name ?? value.productName ?? product.name
    const quantity = Number(value.quantity)
    const unitPrice = value.unitPrice ?? value.price ?? product.effectivePrice ?? product.price ?? product.basePrice
    const shippingPrice = value.shippingPrice ?? product.shippingPrice
    const productImages = isRecord(product.images) ? product.images : {}
    const itemImages = isRecord(value.images) ? value.images : {}
    const imageUrl =
      value.imageUrl ??
      product.imageUrl ??
      productImages.thumbnail ??
      productImages.primary ??
      itemImages.thumbnail ??
      itemImages.primary

    if (
      typeof productId !== 'string'
      || typeof name !== 'string'
      || !Number.isInteger(quantity)
      || quantity < 1
      || (unitPrice !== undefined && typeof unitPrice !== 'string' && typeof unitPrice !== 'number')
      || (shippingPrice !== undefined && !isCartMoneyValue(shippingPrice))
    ) {
      throw new Error('The cart response contained an invalid item.')
    }

    return {
      productId,
      name,
      quantity,
      unitPrice: typeof unitPrice === 'string' || typeof unitPrice === 'number' ? unitPrice : undefined,
      ...(typeof shippingPrice === 'string' || typeof shippingPrice === 'number' ? { shippingPrice } : {}),
      imageUrl: typeof imageUrl === 'string' ? imageUrl : undefined,
    }
  })
}

export function normalizeCartTotals(payload: unknown): CartTotals | null {
  if (!isRecord(payload)) {
    throw new Error('The cart response was invalid.')
  }

  const data = isRecord(payload.data) ? payload.data : payload
  const cartData = isRecord(data.cart) ? data.cart : data
  const fields = ['subtotal', 'tax', 'shipping', 'total'] as const
  const hasTotals = fields.some((field) => field in cartData)
  if (!hasTotals) {
    return null
  }

  const { subtotal, tax, shipping, total } = cartData
  if (
    !isCartMoneyValue(subtotal)
    || !isCartMoneyValue(tax)
    || !isCartMoneyValue(shipping)
    || !isCartMoneyValue(total)
  ) {
    throw new Error('Cart pricing must include valid subtotal, tax, shipping, and total amounts.')
  }

  return {
    subtotal,
    tax,
    shipping,
    total,
  }
}

export async function getCart(): Promise<unknown> {
  return apiGet<unknown>(cart.get)
}

export async function addCartItem(item: CartItemPayload): Promise<unknown> {
  return apiPost<unknown>(cart.addItem, item)
}

export async function updateCartItem(productId: string, payload: { quantity: number }): Promise<unknown> {
  return apiPut<unknown>(cart.updateItem(productId), payload)
}

export async function removeCartItem(productId: string): Promise<unknown> {
  return apiDelete<unknown>(cart.removeItem(productId))
}

export async function mergeGuestCartIntoServerCart(items: GuestCartEntry[]): Promise<void> {
  if (!items.length) {
    return
  }

  for (const item of items) {
    await addCartItem({
      productId: item.productId,
      quantity: item.quantity,
    })
  }
}
