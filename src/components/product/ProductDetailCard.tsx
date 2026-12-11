import type { Product } from '../../lib/api/products'
import { formatIndianCurrency } from '../../lib/money'
import Button from '../ui/Button'

interface ProductDetailCardProps {
  product: Product | null
  isLoading?: boolean
  onAddToCart?: () => void
  isPending?: boolean
  error?: string | null
}

export function ProductDetailCard({
  product,
  isLoading = false,
  onAddToCart,
  isPending = false,
  error,
}: ProductDetailCardProps) {
  if (isLoading || !product) {
    return <div className="rounded-lg border border-border bg-card p-6 text-sm text-muted-foreground">Loading product...</div>
  }

  const price = formatIndianCurrency(product.price ?? '0')

  return (
    <article className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <div className="grid gap-6 p-6 md:grid-cols-2">
        <div className="flex h-80 items-center justify-center overflow-hidden rounded-lg bg-muted">
          {product.imageUrl && (
            <img
              src={product.imageUrl}
              alt={product.name}
              className="h-full w-full object-contain"
            />
          )}
        </div>

        <div>
          <p className="text-xs uppercase tracking-[0.12em] text-muted-foreground">{product.category ?? 'Uncategorized'}</p>
          <h1 className="mt-3 text-3xl font-bold text-foreground">{product.name}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{product.brand ?? 'Unknown brand'}</p>

          <div className="mt-6 flex items-center gap-4">
            <span className="text-2xl font-semibold text-foreground">{price}</span>
            {typeof product.stock === 'number' && (
              <span className="text-sm text-muted-foreground">
                {product.stock <= 0 ? 'Out of stock' : `${product.stock} in stock`}
              </span>
            )}
          </div>

          <p className="mt-5 text-sm leading-6 text-muted-foreground">
            {product.description ?? 'No description available for this product.'}
          </p>

          {onAddToCart && (
            <>
              <Button
                type="button"
                size="sm"
                onClick={onAddToCart}
                disabled={isPending || (typeof product.stock === 'number' && product.stock <= 0)}
                className="mt-6"
              >
                {isPending ? 'Adding...' : 'Add to cart'}
              </Button>
              {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
            </>
          )}
        </div>
      </div>
    </article>
  )
}
