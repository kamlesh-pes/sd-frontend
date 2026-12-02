import { formatIndianCurrency } from '../../lib/money'

export interface CheckoutCartItem {
  productId: string
  name: string
  quantity: number
  unitPrice?: string | number
  imageUrl?: string
}

export interface OrderSummaryProps {
  cartItems: CheckoutCartItem[]
}

export function OrderSummary({ cartItems }: OrderSummaryProps) {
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
            </div>
          </article>
        ))}
      </div>
    </aside>
  )
}

export default OrderSummary
