import type { Product } from '../../lib/api/products'

interface ProductCardProps {
  product: Product
}

export function ProductCard({ product }: ProductCardProps) {
  const price = product.price ?? '0.00'
  const mrp = product.basePrice
  const hasDiscount = mrp !== undefined && Number(mrp) > Number(price)
  const formatPrice = (value: string | number) =>
    `₹${typeof value === 'number' ? value.toFixed(2) : value}`

  return (
    <article className="flex h-full min-w-0 flex-col rounded-lg border border-border bg-card p-4 shadow-sm">
      <div className="mb-3 aspect-[4/3] w-full overflow-hidden rounded-md bg-white">
        {product.imageUrl && (
          <img
            src={product.imageUrl}
            alt={product.name}
            loading="lazy"
            className="h-full w-full object-contain"
          />
        )}
      </div>
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{product.category ?? 'Uncategorized'}</p>
      <h3 className="mt-2 text-base font-semibold text-foreground">{product.name}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{product.brand ?? 'Unknown brand'}</p>
      <div className="mt-auto flex items-center justify-between gap-2 pt-4">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
          <span className="text-base font-medium text-foreground">{formatPrice(price)}</span>
          {hasDiscount && (
            <span className="text-sm text-muted-foreground line-through">{formatPrice(mrp)}</span>
          )}
        </div>
        <span className="text-xs text-muted-foreground">{product.stock ?? 0} in stock</span>
      </div>
    </article>
  )
}
