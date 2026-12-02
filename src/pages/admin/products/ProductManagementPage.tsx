import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Button from '../../../components/ui/Button'
import Card, { CardBody, CardHeader, CardTitle } from '../../../components/ui/Card'
import { ProductForm, type ProductFormValues } from '../../../components/admin/ProductForm'
import CatalogNameForm from '../../../components/admin/CatalogNameForm'
import Modal from '../../../components/ui/Modal'
import {
  createAdminCatalogItem,
  listAdminCatalog,
  type CatalogItem,
  type CatalogNameRequest,
} from '../../../lib/api/admin/catalog'
import {
  createAdminProduct,
  deleteAdminProduct,
  listAllAdminProducts,
  listAdminProducts,
  updateAdminProduct,
  updateProductDiscount,
  updateProductStock,
  type AdminProduct,
} from '../../../lib/api/admin/products'
import { formatCentsAsMoney, parseMoneyToCents } from '../../../lib/money'
import AdminLayout from '../Layout'

const productsPerPage = 20

function getFixedDiscountEffectivePrice(product: AdminProduct, basePrice: string): string {
  if (product.effectivePrice !== undefined && product.effectivePrice !== null) {
    return String(product.effectivePrice)
  }

  const basePriceCents = parseMoneyToCents(basePrice)
  const discountCents = parseMoneyToCents(String(product.discountValue ?? product.discount ?? ''))
  if (basePriceCents === null || discountCents === null || discountCents >= basePriceCents) {
    return ''
  }

  return formatCentsAsMoney(basePriceCents - discountCents)
}

function getProductPromotion(values: ProductFormValues) {
  const effectivePrice = values.effectivePrice?.trim() ?? ''
  const discount = Number(values.discount ?? 0)

  if (effectivePrice && discount > 0) {
    throw new Error('Enter either a discount or an effective price, not both.')
  }

  if (effectivePrice) {
    const basePriceCents = parseMoneyToCents(values.price)
    const effectivePriceCents = parseMoneyToCents(effectivePrice)
    if (basePriceCents === null || effectivePriceCents === null || effectivePriceCents < 1 || effectivePriceCents > basePriceCents) {
      throw new Error('Effective price must be greater than 0 and no more than the product price.')
    }

    const discountCents = basePriceCents - effectivePriceCents
    return discountCents > 0
      ? { discountType: 'FIXED' as const, discountValue: discountCents / 100 }
      : {}
  }

  return discount > 0
    ? { discountType: 'PERCENTAGE' as const, discountValue: discount }
    : {}
}

export function ProductManagementPage() {
  const [products, setProducts] = useState<AdminProduct[]>([])
  const [searchCatalog, setSearchCatalog] = useState<AdminProduct[] | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('')
  const [page, setPage] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [totalProducts, setTotalProducts] = useState(0)
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [categories, setCategories] = useState<CatalogItem[]>([])
  const [brands, setBrands] = useState<CatalogItem[]>([])
  const [catalogError, setCatalogError] = useState<string | null>(null)
  const [catalogMessage, setCatalogMessage] = useState<string | null>(null)
  const [catalogFormType, setCatalogFormType] = useState<'categories' | 'brands' | null>(null)
  const hasSearched = useRef(false)

  const selectedProduct = useMemo(
    () => products.find((product) => product.id === selectedProductId)
      ?? searchCatalog?.find((product) => product.id === selectedProductId)
      ?? null,
    [products, searchCatalog, selectedProductId]
  )

  const matchingProducts = useMemo(() => {
    if (!debouncedSearchTerm || !searchCatalog) {
      return null
    }

    const query = debouncedSearchTerm.toLocaleLowerCase()
    return searchCatalog.filter((product) =>
      [product.name, product.sku, product.brand, product.category]
        .some((value) => typeof value === 'string' && value.toLocaleLowerCase().includes(query))
    )
  }, [debouncedSearchTerm, searchCatalog])

  const visibleProducts = matchingProducts
    ? matchingProducts.slice(page * productsPerPage, (page + 1) * productsPerPage)
    : products
  const visibleTotalProducts = matchingProducts ? matchingProducts.length : totalProducts
  const visibleTotalPages = matchingProducts
    ? Math.max(1, Math.ceil(matchingProducts.length / productsPerPage))
    : totalPages
  const rangeStart = visibleProducts.length ? page * productsPerPage + 1 : 0
  const rangeEnd = Math.min(page * productsPerPage + visibleProducts.length, visibleTotalProducts)

  useEffect(() => {
    if (matchingProducts) {
      const lastPage = Math.max(0, Math.ceil(matchingProducts.length / productsPerPage) - 1)
      setPage((current) => Math.min(current, lastPage))
    }
  }, [matchingProducts])

  const loadProducts = useCallback(async (pageNumber = 0) => {
    setIsLoading(true)
    setError(null)

    try {
      const data = await listAdminProducts({ page: pageNumber, size: productsPerPage })
      setProducts(data.items)
      setPage(data.page ?? pageNumber)
      setTotalPages(data.totalPages ?? 1)
      setTotalProducts(data.total ?? data.items.length)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load products.')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadProducts(0)
    void Promise.all([listAdminCatalog('categories'), listAdminCatalog('brands')])
      .then(([loadedCategories, loadedBrands]) => {
        setCategories(loadedCategories)
        setBrands(loadedBrands)
      })
      .catch((loadError: unknown) => {
        setCatalogError(loadError instanceof Error ? loadError.message : 'Unable to load categories and brands.')
      })
  }, [loadProducts])

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedSearchTerm(searchTerm.trim()), 250)
    return () => window.clearTimeout(timeout)
  }, [searchTerm])

  useEffect(() => {
    let active = true

    if (!debouncedSearchTerm) {
      setSearchCatalog(null)
      if (hasSearched.current) {
        hasSearched.current = false
        void loadProducts(0)
      }
      return () => {
        active = false
      }
    }

    hasSearched.current = true
    setPage(0)
    setIsLoading(true)
    setError(null)
    void listAllAdminProducts()
      .then((allProducts) => {
        if (active) {
          setSearchCatalog(allProducts)
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : 'Unable to search products.')
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [debouncedSearchTerm, loadProducts])

  const createCatalogItem = async (
    type: 'categories' | 'brands',
    request: CatalogNameRequest
  ) => {
    try {
      const created = await createAdminCatalogItem(type, request)
      if (type === 'categories') {
        setCategories((current) => [...current, created])
      } else {
        setBrands((current) => [...current, created])
      }
      setCatalogError(null)
      setCatalogMessage(`${type === 'categories' ? 'Category' : 'Brand'} created.`)
      return true
    } catch (submitError) {
      setCatalogError(submitError instanceof Error ? submitError.message : 'Unable to create catalog item.')
      setCatalogMessage(null)
      return false
    }
  }

  const createOrUpdateProduct = async (values: ProductFormValues) => {
    try {
      const isUpdate = Boolean(values.id)
      const payload = {
        sku: values.sku?.trim() ?? '',
        name: values.name.trim(),
        description: values.description?.trim() ?? '',
        categoryId: values.categoryId,
        brandId: values.brandId,
        basePrice: Number(values.price),
        stock: Number(values.stock || 0),
        ...getProductPromotion(values),
        active: true,
      }
      if (values.id) {
        const updated = await updateAdminProduct(values.id, payload, values.image)
        setProducts((current) =>
          current.map((product) => (product.id === updated.id ? { ...product, ...updated } : product))
        )
        setSearchCatalog((current) => current?.map(
          (product) => (product.id === updated.id ? { ...product, ...updated } : product)
        ) ?? null)
      } else {
        const created = await createAdminProduct(payload, values.image)
        if (debouncedSearchTerm) {
          setSearchCatalog((current) => current ? [created, ...current] : current)
        } else {
          await loadProducts(0)
        }
      }

      setSelectedProductId(null)
      setIsCreating(false)
      setError(null)
      if (isUpdate && !debouncedSearchTerm) {
        await loadProducts(page)
      }
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to save product.')
    }
  }

  const handleDelete = async (id: string) => {
    try {
      await deleteAdminProduct(id)
      if (debouncedSearchTerm) {
        setSearchCatalog((current) => current?.filter((product) => product.id !== id) ?? null)
      } else {
        const nextPage = products.length === 1 && page > 0 ? page - 1 : page
        await loadProducts(nextPage)
      }
      if (selectedProductId === id) {
        setSelectedProductId(null)
      }
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to delete product.')
    }
  }

  const handleStockUpdate = async (id: string, stock: number) => {
    try {
      const updated = await updateProductStock(id, stock)
      setProducts((current) => current.map((product) => (product.id === updated.id ? { ...product, ...updated } : product)))
      setSearchCatalog((current) => current?.map(
        (product) => (product.id === updated.id ? { ...product, ...updated } : product)
      ) ?? null)
      setError(null)
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to update stock.')
    }
  }

  const handleDiscountUpdate = async (id: string, discount: number) => {
    try {
      const updated = await updateProductDiscount(id, discount)
      setProducts((current) => current.map((product) => (product.id === updated.id ? { ...product, ...updated } : product)))
      setSearchCatalog((current) => current?.map(
        (product) => (product.id === updated.id ? { ...product, ...updated } : product)
      ) ?? null)
      setError(null)
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to update discount.')
    }
  }

  return (
    <AdminLayout
      title="Products"
      actions={
        <Button onClick={() => {
          setIsCreating(true)
          setSelectedProductId(null)
        }}>
          Add product
        </Button>
      }
    >
      <div className="space-y-6">
        <section aria-label="Catalog setup" className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Catalog setup</h2>
            <p className="text-sm text-muted-foreground">
              Add categories and brands for your products.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setCatalogError(null)
                setCatalogMessage(null)
                setCatalogFormType('categories')
              }}
            >
              Add category
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setCatalogError(null)
                setCatalogMessage(null)
                setCatalogFormType('brands')
              }}
            >
              Add brand
            </Button>
          </div>
          {catalogError && !catalogFormType && (
            <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
              {catalogError}
            </p>
          )}
          {catalogMessage && <p role="status" className="text-sm text-muted-foreground">{catalogMessage}</p>}
        </section>

        {catalogFormType && (
          <Modal
            isOpen
            onClose={() => setCatalogFormType(null)}
            title={catalogFormType === 'categories' ? 'Add category' : 'Add brand'}
          >
            <CatalogNameForm
              title={catalogFormType === 'categories' ? 'Category' : 'Brand'}
              nameLabel={catalogFormType === 'categories' ? 'Category name' : 'Brand name'}
              error={catalogError}
              onSubmit={(request) => createCatalogItem(catalogFormType, request)}
              onCancel={() => setCatalogFormType(null)}
            />
          </Modal>
        )}

        {(isCreating || selectedProduct) && (
          <ProductForm
            mode={selectedProduct ? 'edit' : 'create'}
            categories={categories}
            brands={brands}
            initialValues={
              selectedProduct
                ? {
                    id: selectedProduct.id,
                    name: selectedProduct.name,
                    sku: selectedProduct.sku ?? '',
                    brandId: selectedProduct.brandId && typeof selectedProduct.brandId === 'string'
                      ? selectedProduct.brandId
                      : brands.find((brand) => brand.name === selectedProduct.brand)?.id ?? '',
                    categoryId: selectedProduct.categoryId && typeof selectedProduct.categoryId === 'string'
                      ? selectedProduct.categoryId
                      : categories.find((category) => category.name === selectedProduct.category)?.id ?? '',
                    description: selectedProduct.description ?? '',
                    price: String(
                      selectedProduct.basePrice
                      ?? selectedProduct.price
                      ?? selectedProduct.effectivePrice
                      ?? '0'
                    ),
                    stock: String(selectedProduct.stock ?? 0),
                    discount: selectedProduct.discountType === 'FIXED'
                      ? ''
                      : String(selectedProduct.discountValue ?? selectedProduct.discount ?? ''),
                    effectivePrice: selectedProduct.discountType === 'FIXED'
                      ? getFixedDiscountEffectivePrice(selectedProduct, String(
                          selectedProduct.basePrice
                          ?? selectedProduct.price
                          ?? selectedProduct.effectivePrice
                          ?? '0'
                        ))
                      : '',
                    existingImageUrl:
                      selectedProduct.imageUrl
                      ?? (typeof selectedProduct.images === 'object' && selectedProduct.images
                        ? (selectedProduct.images as { primary?: string; thumbnail?: string }).primary
                          ?? (selectedProduct.images as { primary?: string; thumbnail?: string }).thumbnail
                        : undefined),
                  }
                : undefined
            }
            onSubmit={createOrUpdateProduct}
            onCancel={() => {
              setSelectedProductId(null)
              setIsCreating(false)
            }}
          />
        )}

        {error && (
          <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
            {error}
          </div>
        )}

        <Card>
          <CardHeader>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle>Inventory</CardTitle>
              <label className="w-full sm:max-w-sm">
                <span className="sr-only">Search products</span>
                <input
                  type="search"
                  aria-label="Search products"
                  placeholder="Search by name, SKU, brand, or category"
                  value={searchTerm}
                  onChange={(event) => {
                    setSearchTerm(event.target.value)
                    setPage(0)
                  }}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary"
                />
              </label>
            </div>
          </CardHeader>
          <CardBody>
            {isLoading ? (
              <p className="text-sm text-muted-foreground">Loading products...</p>
            ) : error ? (
              <p className="text-sm text-muted-foreground">Inventory is unavailable until the request succeeds.</p>
            ) : visibleProducts.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {debouncedSearchTerm ? 'No products match your search.' : 'No products found.'}
              </p>
            ) : (
              <div className="space-y-3">
                {visibleProducts.map((product) => (
                  <div key={product.id} className="flex flex-col gap-3 rounded-lg border border-border p-4 md:flex-row md:items-center md:justify-between">
                    <div className="flex min-w-0 items-center gap-3">
                      {product.imageUrl ? (
                        <img
                          src={product.imageUrl}
                          alt={`${product.name} product image`}
                          loading="lazy"
                          className="h-16 w-16 shrink-0 rounded-md border border-border bg-white object-contain p-1"
                        />
                      ) : (
                        <div
                          role="img"
                          aria-label={`${product.name} has no image`}
                          className="flex h-16 w-16 shrink-0 items-center justify-center rounded-md border border-border bg-muted text-xs text-muted-foreground"
                        >
                          No image
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-foreground">{product.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {product.brand ?? brands.find((brand) => brand.id === product.brandId)?.name ?? 'No brand'} ·{' '}
                          {product.category ?? categories.find((category) => category.id === product.categoryId)?.name ?? 'uncategorized'} ·{' '}
                          {product.sku ?? 'n/a'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button variant="secondary" size="sm" onClick={() => setSelectedProductId(product.id)}>
                        Edit
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => void handleStockUpdate(product.id, Number((product.stock ?? 0) + 1))}
                      >
                        + Stock
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => void handleDiscountUpdate(product.id, Number((product.discount ?? 0) + 5))}
                      >
                        + Discount
                      </Button>
                      <Button variant="destructive" size="sm" onClick={() => void handleDelete(product.id)}>
                        Delete
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {!isLoading && !error && visibleTotalPages > 1 && (
              <div className="mt-5 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
                <p role="status" className="text-sm text-muted-foreground">
                  Showing {rangeStart}–{rangeEnd} of {visibleTotalProducts} products
                </p>
                <nav aria-label="Inventory pagination" className="flex items-center gap-3">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={page === 0}
                    onClick={() => {
                      if (matchingProducts) {
                        setPage((current) => current - 1)
                      } else {
                        void loadProducts(page - 1)
                      }
                    }}
                  >
                    Previous
                  </Button>
                  <span className="text-sm text-muted-foreground">
                    Page {page + 1} of {visibleTotalPages}
                  </span>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={page >= visibleTotalPages - 1}
                    onClick={() => {
                      if (matchingProducts) {
                        setPage((current) => current + 1)
                      } else {
                        void loadProducts(page + 1)
                      }
                    }}
                  >
                    Next
                  </Button>
                </nav>
              </div>
            )}
          </CardBody>
        </Card>
      </div>
    </AdminLayout>
  )
}

export default ProductManagementPage
