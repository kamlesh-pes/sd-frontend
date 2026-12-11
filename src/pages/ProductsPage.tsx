import { useEffect, useState } from 'react'
import Button from '../components/ui/Button'
import { useAppStore } from '../state/store'
import { useSearch } from '../hooks/useSearch'
import { useAuth } from '../hooks/useAuth'
import { useCustomerCart } from '../hooks/useCustomerCart'
import { hasAdminRole } from '../lib/auth/session'
import { ProductGrid } from '../components/product/ProductGrid'
import Skeleton from '../components/ui/Skeleton'

export default function ProductsPage() {
  const [page, setPage] = useState(0)
  const { searchQuery, selectedCategory, setSelectedCategory } = useAppStore()
  const { user, isAuthenticated } = useAuth()
  const isAdmin = hasAdminRole(user)
  const { error: cartError, addToCart } = useCustomerCart(isAuthenticated, isAdmin)
  const { products, totalPages, page: currentPage, isLoading, isError, error } = useSearch({
    query: searchQuery,
    category: selectedCategory,
    page,
    size: 20,
  })

  useEffect(() => {
    setPage(0)
  }, [searchQuery, selectedCategory])

  return (
    <section className="mx-auto max-w-6xl p-6">
      <div id="products" className="mb-6 flex flex-col gap-4 scroll-mt-24 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm uppercase tracking-[0.12em] text-muted-foreground">Sahastra Digital</p>
          <h1 className="mt-2 text-3xl font-bold text-foreground">Products</h1>
        </div>

        <div id="categories" className="flex w-full max-w-xl justify-end scroll-mt-24">
          <label className="text-sm font-medium text-muted-foreground">
            <span className="sr-only">Select category</span>
            <select
              aria-label="Select category"
              value={selectedCategory}
              onChange={(event) => {
                setPage(0)
                setSelectedCategory(event.target.value)
              }}
              className="rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="all">All categories</option>
              <option value="electronics">Electronics</option>
              <option value="accessories">Accessories</option>
            </select>
          </label>
        </div>
      </div>

      {cartError && (
        <p role="alert" className="mb-4 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {cartError}
        </p>
      )}

      {isLoading && (
        <div role="status" aria-label="Loading products" className="product-grid">
          {Array.from({ length: 8 }, (_, index) => (
            <div key={index} className="overflow-hidden rounded-xl border border-border">
              <Skeleton height="h-auto aspect-[4/3]" className="rounded-none" />
              <div className="space-y-3 p-4">
                <Skeleton height="h-4" width="w-24" />
                <Skeleton height="h-5" />
                <Skeleton height="h-4" width="w-2/3" />
                <div className="flex items-center justify-between pt-2">
                  <Skeleton height="h-6" width="w-24" />
                  <Skeleton height="h-9" width="w-9" />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {isError && (
        <p className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {(error as Error)?.message ?? 'Unable to load products.'}
        </p>
      )}

      {!isLoading && !isError && (
        <>
          <ProductGrid products={products} onAddToCart={isAdmin ? undefined : addToCart} />
          {totalPages > 1 && (
            <nav aria-label="Product results pagination" className="mt-6 flex items-center justify-center gap-3">
              <Button
                type="button"
                variant="secondary"
                disabled={currentPage === 0 || isLoading}
                onClick={() => setPage(currentPage - 1)}
              >
                Previous
              </Button>
              <span className="text-sm text-muted-foreground">Page {currentPage + 1} of {totalPages}</span>
              <Button
                type="button"
                variant="secondary"
                disabled={currentPage >= totalPages - 1 || isLoading}
                onClick={() => setPage(currentPage + 1)}
              >
                Next
              </Button>
            </nav>
          )}
        </>
      )}

      <section id="why" className="mt-12 scroll-mt-24 border-t border-border pt-8 text-sm text-muted-foreground">
        <h2 className="font-semibold text-foreground">Why us</h2>
        <p className="mt-2">Trusted electronics, clear pricing, and responsive customer support.</p>
      </section>
    </section>
  )
}
