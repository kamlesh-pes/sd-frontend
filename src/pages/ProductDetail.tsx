import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ProductDetailCard } from '../components/product/ProductDetailCard'
import { useAuth } from '../hooks/useAuth'
import { useCustomerCart } from '../hooks/useCustomerCart'
import { hasAdminRole } from '../lib/auth/session'
import { apiGet } from '../lib/api/client'
import { products } from '../lib/api/endpoints'
import type { Product } from '../lib/api/products'

interface ProductDetailProps {
  productId: string
}

export default function ProductDetail({ productId }: ProductDetailProps) {
  const [isPending, setIsPending] = useState(false)
  const [addError, setAddError] = useState<string | null>(null)
  const { user, isAuthenticated } = useAuth()
  const isAdmin = hasAdminRole(user)
  const { itemCount, addToCart } = useCustomerCart(isAuthenticated, isAdmin)

  const { data, isLoading, isError, error } = useQuery<Product | null>({
    queryKey: ['product', productId],
    queryFn: async () => {
      const response = await apiGet<unknown>(products.get(productId))
      const product = (response ?? {}) as Product
      return product
    },
    enabled: Boolean(productId),
    staleTime: 60_000,
  })

  const handleAddToCart = async () => {
    if (!data || isAdmin) {
      return
    }

    setIsPending(true)
    setAddError(null)
    try {
      await addToCart(data)
    } catch (addError) {
      setAddError(addError instanceof Error ? addError.message : 'Unable to add this product to your cart.')
    } finally {
      setIsPending(false)
    }
  }

  const product = useMemo(() => data ?? null, [data])

  return (
    <section className="mx-auto max-w-5xl p-6">
      {!isAdmin && (
        <div className="mb-4 flex justify-end">
          <a
            href="/cart"
            aria-label={`Cart: ${itemCount} items`}
            aria-live="polite"
            className="rounded-md border border-border px-3 py-2 text-sm font-medium text-foreground hover:bg-muted"
          >
            Cart ({itemCount})
          </a>
        </div>
      )}
      {isError && (
        <p className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {(error as Error)?.message ?? 'Unable to load product.'}
        </p>
      )}

      <ProductDetailCard
        product={product}
        isLoading={isLoading}
        isPending={isPending}
        onAddToCart={isAdmin ? undefined : () => void handleAddToCart()}
        error={addError}
      />
    </section>
  )
}
