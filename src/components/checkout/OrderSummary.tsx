import { formatIndianCurrency, isFreeShipping } from '../../lib/money'
import type { CartTotals } from '../../lib/api/cart'
import FreeShippingBadge from '../ui/FreeShippingBadge'

export interface CheckoutCartItem {
  productId: string
  name: string
  quantity: number
  unitPrice?: string | number
  shippingPrice?: string | number
  imageUrl?: string
}

export interface OrderSummaryProps {
  cartItems: CheckoutCartItem[]
  totals?: CartTotals | null
}

export function OrderSummary({ cartItems, totals }: OrderSummaryProps) {
  return (
    <aside aria-labelledby="checkout-items-title" className="rounded-xl border border-border bg-surface p-5">
      <h2 id="checkout-items-title" className="text-xl font-semibold text-foreground">
        Items in your cart
      </h2>

      <div className="mt-4 space-y-3">
        {cartItems.length === 0 && <p className="text-sm text-muted-foreground">Your cart is empty.</p>}

        {cartItems.map((item) => (
          <article key={item.productId} className="flex items-center gap-3 text-sm">
            {item.imageUrl && (
              <img
                src={item.imageUrl}
                alt=""
                loading="lazy"
                className="h-16 w-16 rounded-md bg-white object-contain"
              />
            )}
            <div className="min-w-0 flex-1">
              <p className="font-medium text-foreground">{item.name}</p>
              <p className="text-muted-foreground">Quantity: {item.quantity}</p>
              {item.unitPrice !== undefined && (
                <p className="text-muted-foreground">{formatIndianCurrency(item.unitPrice)} each</p>
              )}
              {isFreeShipping(item.shippingPrice) && (
                <FreeShippingBadge />
              )}
            </div>
          </article>
        ))}
      </div>

      {totals && (
        <dl className="mt-5 space-y-2 border-t border-border pt-4 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Subtotal (excludes tax)</dt>
            <dd className="font-medium text-foreground">{formatIndianCurrency(totals.subtotal)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Tax</dt>
            <dd className="text-foreground">{formatIndianCurrency(totals.tax)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Shipping</dt>
            <dd className="text-foreground">
              {isFreeShipping(totals.shipping) ? (
                <FreeShippingBadge />
              ) : formatIndianCurrency(totals.shipping)}
            </dd>
          </div>
          <div className="flex justify-between gap-4 border-t border-border pt-2 font-semibold">
            <dt className="text-foreground">Total</dt>
            <dd className="text-foreground">{formatIndianCurrency(totals.total)}</dd>
          </div>
        </dl>
      )}
    </aside>
  )
}

export default OrderSummary
