import type { Product } from '../../lib/api/products'
import { ProductCard } from './ProductCard'

interface ProductGridProps {
  products: Product[]
  // The product parameter is part of the callback's public API.
  // eslint-disable-next-line no-unused-vars
  onAddToCart?: (product: Product) => Promise<void>
}

export function ProductGrid({ products, onAddToCart }: ProductGridProps) {
  if (!products.length) {
    return <p className="mt-6 text-sm text-muted-foreground">No products found.</p>
  }

  return (
    <div className="product-grid">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} onAddToCart={onAddToCart} />
      ))}
    </div>
  )
}
