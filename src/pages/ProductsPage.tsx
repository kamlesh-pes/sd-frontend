import { useEffect, useRef } from 'react'
import { useAppStore } from '../state/store'
import { useSearch } from '../hooks/useSearch'
import { useAuth } from '../hooks/useAuth'
import { useCustomerCart } from '../hooks/useCustomerCart'
import { hasAdminRole } from '../lib/auth/session'
import { ProductGrid } from '../components/product/ProductGrid'

export default function ProductsPage() {
  const searchInputRef = useRef<HTMLInputElement>(null)
  const { searchQuery, selectedCategory, setSearchQuery, setSelectedCategory } = useAppStore()
  const { user, isAuthenticated } = useAuth()
  const isAdmin = hasAdminRole(user)
  const { error: cartError, addToCart } = useCustomerCart(isAuthenticated, isAdmin)
  const { products, isLoading, isError, error } = useSearch({
    query: searchQuery,
    category: selectedCategory,
    page: 0,
    size: 20,
  })

  useEffect(() => {
    const focusSearch = () => searchInputRef.current?.focus()
    window.addEventListener('sahastra-focus-search', focusSearch)
    if (new URLSearchParams(window.location.search).get('focusSearch') === '1') {
      window.requestAnimationFrame(focusSearch)
    }
    return () => window.removeEventListener('sahastra-focus-search', focusSearch)
  }, [])

  return (
    <section className="mx-auto max-w-6xl p-6">
      <div id="products" className="mb-6 flex flex-col gap-4 scroll-mt-24 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm uppercase tracking-[0.12em] text-muted-foreground">Sahastra Digital</p>
          <h1 className="mt-2 text-3xl font-bold text-foreground">Products</h1>
        </div>

        <div id="categories" className="flex w-full max-w-xl flex-col gap-3 scroll-mt-24 md:flex-row">
          <label className="flex-1 text-sm font-medium text-muted-foreground">
            <span className="sr-only">Search products</span>
            <input
              ref={searchInputRef}
              aria-label="Search products"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search products"
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary"
            />
          </label>

          <label className="text-sm font-medium text-muted-foreground">
            <span className="sr-only">Select category</span>
            <select
              aria-label="Select category"
              value={selectedCategory}
              onChange={(event) => setSelectedCategory(event.target.value)}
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

      {isLoading && <p className="text-sm text-muted-foreground">Loading products...</p>}

      {isError && (
        <p className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {(error as Error)?.message ?? 'Unable to load products.'}
        </p>
      )}

      {!isLoading && !isError && (
        <ProductGrid products={products} onAddToCart={isAdmin ? undefined : addToCart} />
      )}

      <section id="why" className="mt-12 scroll-mt-24 border-t border-border pt-8 text-sm text-muted-foreground">
        <h2 className="font-semibold text-foreground">Why us</h2>
        <p className="mt-2">Trusted electronics, clear pricing, and responsive customer support.</p>
      </section>
    </section>
  )
}
