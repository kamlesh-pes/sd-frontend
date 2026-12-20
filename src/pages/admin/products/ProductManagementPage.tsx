import { KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react'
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
  listAdminProducts,
  updateAdminProduct,
  updateProductStock,
  type AdminProduct,
  type ProductPayload,
} from '../../../lib/api/admin/products'
import { formatCentsAsMoney, formatIndianCurrency, parseMoneyToCents } from '../../../lib/money'
import { showToast } from '../../../components/ui/Toast'
import AdminLayout from '../Layout'

const productsPerPage = 20
const productsPerPageOptions = [10, 20, 50, 100]

type ProductTab = 'active' | 'inactive'

interface ProductPagination {
  page: number
  size: number
  totalPages: number
  total: number
}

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

function getProductBasePrice(product: AdminProduct): string {
  const price = product.basePrice ?? product.price
  return price === undefined || price === null ? '—' : formatIndianCurrency(price)
}

function getProductEffectivePrice(product: AdminProduct): string {
  if (product.effectivePrice !== undefined && product.effectivePrice !== null) {
    return formatIndianCurrency(product.effectivePrice)
  }

  const hasDiscount = Boolean(product.discountType) || (product.discountValue ?? product.discount ?? 0) > 0
  const price = product.basePrice ?? product.price
  return !hasDiscount && price !== undefined && price !== null ? formatIndianCurrency(price) : '—'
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
    if (
      basePriceCents === null ||
      effectivePriceCents === null ||
      effectivePriceCents < 1 ||
      effectivePriceCents > basePriceCents
    ) {
      throw new Error('Effective price must be greater than 0 and no more than the product price.')
    }

    const discountCents = basePriceCents - effectivePriceCents
    return discountCents > 0 ? { discountType: 'FIXED' as const, discountValue: discountCents / 100 } : {}
  }

  return discount > 0 ? { discountType: 'PERCENTAGE' as const, discountValue: discount } : {}
}

export function ProductManagementPage() {
  const [products, setProducts] = useState<AdminProduct[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activatingProductId, setActivatingProductId] = useState<string | null>(null)
  const [updatingStockProductId, setUpdatingStockProductId] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('')
  const [selectedTab, setSelectedTab] = useState<ProductTab>('active')
  const [pagination, setPagination] = useState<Record<ProductTab, ProductPagination>>({
    active: { page: 0, size: productsPerPage, totalPages: 1, total: 0 },
    inactive: { page: 0, size: productsPerPage, totalPages: 1, total: 0 },
  })
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])
  const productFormRef = useRef<HTMLDivElement>(null)
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [categories, setCategories] = useState<CatalogItem[]>([])
  const [brands, setBrands] = useState<CatalogItem[]>([])
  const [catalogFormType, setCatalogFormType] = useState<'categories' | 'brands' | null>(null)
  const [refresh, setRefresh] = useState(0)

  const selectedProduct = useMemo(
    () => products.find((product) => product.id === selectedProductId) ?? null,
    [products, selectedProductId],
  )

  useEffect(() => {
    if (!isCreating && !selectedProductId) {
      return
    }

    productFormRef.current?.querySelector<HTMLInputElement>('input')?.focus()
  }, [isCreating, selectedProductId])

  const currentPagination = pagination[selectedTab]
  const rangeStart = products.length ? currentPagination.page * currentPagination.size + 1 : 0
  const rangeEnd = Math.min(currentPagination.page * currentPagination.size + products.length, currentPagination.total)

  const updatePagination = (tab: ProductTab, update: Partial<ProductPagination>) => {
    setPagination((current) => ({
      ...current,
      [tab]: { ...current[tab], ...update },
    }))
  }

  useEffect(() => {
    let active = true
    setIsLoading(true)
    setError(null)

    void listAdminProducts({
      page: currentPagination.page,
      size: currentPagination.size,
      active: selectedTab === 'active',
      ...(debouncedSearchTerm ? { query: debouncedSearchTerm } : {}),
    })
      .then((data) => {
        if (active) {
          const lastPage = Math.max(0, (data.totalPages ?? 1) - 1)
          if (currentPagination.page > lastPage) {
            setPagination((current) => ({
              ...current,
              [selectedTab]: { ...current[selectedTab], page: lastPage },
            }))
            return
          }
          setProducts(data.items)
          setPagination((current) => ({
            ...current,
            [selectedTab]: {
              ...current[selectedTab],
              page: data.page ?? current[selectedTab].page,
              totalPages: data.totalPages ?? 1,
              total: data.total ?? data.items.length,
            },
          }))
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          const message = loadError instanceof Error ? loadError.message : 'Unable to load products.'
          setError(message)
          showToast('error', message)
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
  }, [currentPagination.page, currentPagination.size, debouncedSearchTerm, refresh, selectedTab])

  useEffect(() => {
    void Promise.all([listAdminCatalog('categories'), listAdminCatalog('brands')])
      .then(([loadedCategories, loadedBrands]) => {
        setCategories(loadedCategories)
        setBrands(loadedBrands)
      })
      .catch((loadError: unknown) => {
        showToast(
          'error',
          loadError instanceof Error ? loadError.message : 'Unable to load categories and brands.',
        )
      })
  }, [])

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedSearchTerm(searchTerm.trim()), 250)
    return () => window.clearTimeout(timeout)
  }, [searchTerm])

  const createCatalogItem = async (type: 'categories' | 'brands', request: CatalogNameRequest) => {
    try {
      const created = await createAdminCatalogItem(type, request)
      if (type === 'categories') {
        setCategories((current) => [...current, created])
      } else {
        setBrands((current) => [...current, created])
      }
      showToast('success', `${type === 'categories' ? 'Category' : 'Brand'} created.`)
      return true
    } catch (submitError) {
      showToast('error', submitError instanceof Error ? submitError.message : 'Unable to create catalog item.')
      return false
    }
  }

  const createOrUpdateProduct = async (values: ProductFormValues) => {
    try {
      const payload = {
        sku: values.sku?.trim() ?? '',
        name: values.name.trim(),
        description: values.description?.trim() ?? '',
        categoryId: values.categoryId,
        brandId: values.brandId,
        basePrice: Number(values.price),
        shippingPrice: values.shippingPrice.trim(),
        taxPercentage: Number(values.taxPercentage),
        stock: Number(values.stock || 0),
        ...getProductPromotion(values),
        active: selectedProduct?.active ?? true,
      }
      if (values.id) {
        await updateAdminProduct(values.id, payload, values.image)
      } else {
        await createAdminProduct(payload, values.image)
      }

      setSelectedProductId(null)
      setIsCreating(false)
      setRefresh((current) => current + 1)
      showToast('success', values.id ? 'Product updated.' : 'Product created.')
    } catch (submitError) {
      showToast('error', submitError instanceof Error ? submitError.message : 'Unable to save product.')
    }
  }

  const handleDeactivate = async (id: string) => {
    try {
      await deleteAdminProduct(id)
      if (products.length === 1 && currentPagination.page > 0) {
        updatePagination(selectedTab, { page: currentPagination.page - 1 })
      } else {
        setRefresh((current) => current + 1)
      }
      showToast('success', 'Product deactivated.')
      if (selectedProductId === id) {
        setSelectedProductId(null)
      }
    } catch (submitError) {
      showToast('error', submitError instanceof Error ? submitError.message : 'Unable to deactivate product.')
    }
  }

  const handleStockUpdate = async (product: AdminProduct) => {
    setUpdatingStockProductId(product.id)
    try {
      const currentPage = await listAdminProducts({
        page: currentPagination.page,
        size: currentPagination.size,
        active: selectedTab === 'active',
        ...(debouncedSearchTerm ? { query: debouncedSearchTerm } : {}),
      })
      const currentProduct = currentPage.items.find(
        (item) => item.id === product.id,
      )
      if (!currentProduct) {
        throw new Error('Unable to find the product in the refreshed inventory.')
      }

      const currentStock = Number(currentProduct.stock)
      if (!Number.isSafeInteger(currentStock) || currentStock < 0) {
        throw new Error('Current product stock is unavailable.')
      }

      const nextStock = currentStock + 1
      await updateProductStock(product.id, nextStock)
      setRefresh((current) => current + 1)
      showToast('success', `Stock increased for ${product.name}.`)
    } catch (submitError) {
      showToast('error', submitError instanceof Error ? submitError.message : 'Unable to update stock.')
    } finally {
      setUpdatingStockProductId(null)
    }
  }

  const handleActivate = async (product: AdminProduct) => {
    const categoryId =
      typeof product.categoryId === 'string'
        ? product.categoryId
        : categories.find((category) => category.name === product.category)?.id
    const brandId =
      typeof product.brandId === 'string' ? product.brandId : brands.find((brand) => brand.name === product.brand)?.id
    const basePrice = product.basePrice ?? product.price
    const basePriceValue = Number(basePrice)
    const shippingPriceValue = Number(product.shippingPrice)
    const taxPercentageValue = Number(product.taxPercentage)

    if (
      !product.sku ||
      !product.description ||
      !categoryId ||
      !brandId ||
      basePrice === undefined ||
      product.shippingPrice === undefined ||
      product.taxPercentage === undefined ||
      !Number.isFinite(basePriceValue) ||
      basePriceValue <= 0 ||
      !Number.isFinite(shippingPriceValue) ||
      shippingPriceValue < 0 ||
      !Number.isFinite(taxPercentageValue) ||
      taxPercentageValue < 0 ||
      taxPercentageValue > 100
    ) {
      showToast('error', 'This product is missing required details and cannot be activated.')
      return
    }

    const payload: ProductPayload = {
      sku: product.sku,
      name: product.name,
      description: product.description,
      categoryId,
      brandId,
      basePrice: basePriceValue,
      shippingPrice: String(product.shippingPrice),
      taxPercentage: taxPercentageValue,
      ...(product.stock !== undefined ? { stock: product.stock } : {}),
      ...(product.discountType ? { discountType: product.discountType } : {}),
      ...(product.discountValue !== undefined ? { discountValue: product.discountValue } : {}),
      ...(product.discountStartsAt ? { discountStartsAt: product.discountStartsAt } : {}),
      ...(product.discountEndsAt ? { discountEndsAt: product.discountEndsAt } : {}),
      ...(product.attributes ? { attributes: product.attributes } : {}),
      active: true,
    }

    setActivatingProductId(product.id)
    try {
      await updateAdminProduct(product.id, payload)
      setRefresh((current) => current + 1)
      showToast('success', 'Product activated.')
    } catch (submitError) {
      showToast('error', submitError instanceof Error ? submitError.message : 'Unable to activate product.')
    } finally {
      setActivatingProductId(null)
    }
  }

  const selectTab = (tab: ProductTab) => {
    setSelectedTab(tab)
  }

  const closeProductForm = () => {
    setSelectedProductId(null)
    setIsCreating(false)
  }

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    let nextIndex = currentIndex
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      nextIndex = currentIndex === 0 ? 1 : 0
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = 1
    } else {
      return
    }

    event.preventDefault()
    const nextTab: ProductTab = nextIndex === 0 ? 'active' : 'inactive'
    selectTab(nextTab)
    tabRefs.current[nextIndex]?.focus()
  }

  return (
    <AdminLayout
      title="Products"
      statusMessage={
        updatingStockProductId
          ? `Updating stock for ${products.find((product) => product.id === updatingStockProductId)?.name ?? 'product'}...`
          : undefined
      }
      actions={
        <Button
          onClick={() => {
            setIsCreating(true)
            setSelectedProductId(null)
          }}
        >
          Add product
        </Button>
      }
    >
      <div className="space-y-6">
        <section
          aria-label="Catalog setup"
          className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <h2 className="text-lg font-semibold text-foreground">Catalog setup</h2>
            <p className="text-sm text-muted-foreground">Add categories and brands for your products.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setCatalogFormType('categories')
              }}
            >
              Add category
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setCatalogFormType('brands')
              }}
            >
              Add brand
            </Button>
          </div>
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
              onSubmit={(request) => createCatalogItem(catalogFormType, request)}
              onCancel={() => setCatalogFormType(null)}
            />
          </Modal>
        )}

        {(isCreating || selectedProduct) && (
          <Modal
            isOpen
            onClose={closeProductForm}
            title={selectedProduct ? 'Edit product' : 'Create product'}
            className="p-2 sm:p-4"
            contentClassName="max-h-[90vh] !max-w-6xl"
          >
            <div ref={productFormRef}>
              <ProductForm
                hideHeader
                mode={selectedProduct ? 'edit' : 'create'}
                categories={categories}
                brands={brands}
                initialValues={
                  selectedProduct
                    ? {
                        id: selectedProduct.id,
                        name: selectedProduct.name,
                        sku: selectedProduct.sku ?? '',
                        brandId:
                          selectedProduct.brandId && typeof selectedProduct.brandId === 'string'
                            ? selectedProduct.brandId
                            : (brands.find((brand) => brand.name === selectedProduct.brand)?.id ?? ''),
                        categoryId:
                          selectedProduct.categoryId && typeof selectedProduct.categoryId === 'string'
                            ? selectedProduct.categoryId
                            : (categories.find((category) => category.name === selectedProduct.category)?.id ?? ''),
                        description: selectedProduct.description ?? '',
                        price: String(
                          selectedProduct.basePrice ?? selectedProduct.price ?? selectedProduct.effectivePrice ?? '0',
                        ),
                        shippingPrice: String(selectedProduct.shippingPrice ?? '0'),
                        taxPercentage: String(selectedProduct.taxPercentage ?? '18'),
                        stock: String(selectedProduct.stock ?? 0),
                        discount:
                          selectedProduct.discountType === 'FIXED'
                            ? ''
                            : String(selectedProduct.discountValue ?? selectedProduct.discount ?? ''),
                        effectivePrice:
                          selectedProduct.discountType === 'FIXED'
                            ? getFixedDiscountEffectivePrice(
                                selectedProduct,
                                String(
                                  selectedProduct.basePrice ??
                                    selectedProduct.price ??
                                    selectedProduct.effectivePrice ??
                                    '0',
                                ),
                              )
                            : '',
                        existingImageUrl:
                          selectedProduct.imageUrl ??
                          (typeof selectedProduct.images === 'object' && selectedProduct.images
                            ? ((
                                selectedProduct.images as {
                                  primary?: string
                                  thumbnail?: string
                                }
                              ).primary ??
                              (
                                selectedProduct.images as {
                                  primary?: string
                                  thumbnail?: string
                                }
                              ).thumbnail)
                            : undefined),
                      }
                    : undefined
                }
                onSubmit={createOrUpdateProduct}
                onCancel={closeProductForm}
              />
            </div>
          </Modal>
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
                    setPagination((current) => ({
                      active: { ...current.active, page: 0 },
                      inactive: { ...current.inactive, page: 0 },
                    }))
                  }}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary"
                />
              </label>
            </div>
          </CardHeader>
          <div
            role="tablist"
            aria-label="Product status"
            className="flex w-full overflow-x-auto border-b border-border"
          >
            {(
              [
                { key: 'active', label: 'Active products' },
                { key: 'inactive', label: 'Inactive products' },
              ] as const
            ).map((tab, index) => {
              const isSelected = selectedTab === tab.key
              return (
                <button
                  key={tab.key}
                  ref={(element) => {
                    tabRefs.current[index] = element
                  }}
                  id={`admin-products-tab-${tab.key}`}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls="admin-products-panel"
                  tabIndex={isSelected ? 0 : -1}
                  className={`shrink-0 border-b-2 px-4 py-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    isSelected
                      ? 'border-primary text-foreground'
                      : 'border-transparent text-muted-foreground hover:text-foreground'
                  }`}
                  onClick={() => selectTab(tab.key)}
                  onKeyDown={(event) => handleTabKeyDown(event, index)}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>
          <div
            id="admin-products-panel"
            role="tabpanel"
            aria-labelledby={`admin-products-tab-${selectedTab}`}
            tabIndex={0}
          >
            <CardBody className="p-0">
              {isLoading ? (
                <p className="p-4 text-sm text-muted-foreground">Loading products...</p>
              ) : error ? (
                <div className="flex justify-end p-3">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setRefresh((current) => current + 1)}
                  >
                    Retry
                  </Button>
                </div>
              ) : products.length === 0 ? (
                <p className="p-4 text-sm text-muted-foreground">
                  {debouncedSearchTerm ? 'No products match your search.' : 'No products found.'}
                </p>
              ) : (
                <div
                  role="region"
                  aria-label="Scrollable product inventory"
                  tabIndex={0}
                  className="overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <table aria-label="Product inventory" className="w-full min-w-[760px] text-sm">
                    <thead className="bg-muted/50 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      <tr>
                        <th scope="col" className="px-4 py-3">
                          Product
                        </th>
                        <th scope="col" className="px-4 py-3 text-right">
                          Price
                        </th>
                        <th scope="col" className="px-4 py-3 text-right">
                          Effective price
                        </th>
                        <th scope="col" className="px-4 py-3 text-right">
                          Stock
                        </th>
                        <th scope="col" className="px-4 py-3">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {products.map((product) => (
                        <tr key={product.id} className="align-middle hover:bg-muted/30">
                          <th scope="row" className="min-w-72 px-4 py-3 text-left font-normal">
                            <div className="flex items-center gap-3">
                              {product.imageUrl ? (
                                <img
                                  src={product.imageUrl}
                                  alt={`${product.name} product image`}
                                  loading="lazy"
                                  className="h-14 w-14 shrink-0 rounded-md border border-border bg-white object-contain p-1"
                                />
                              ) : (
                                <div
                                  role="img"
                                  aria-label={`${product.name} has no image`}
                                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md border border-border bg-muted text-xs text-muted-foreground"
                                >
                                  No image
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-foreground">{product.name}</p>
                                <p className="mt-1 text-xs text-muted-foreground">
                                  {product.brand ??
                                    brands.find((brand) => brand.id === product.brandId)?.name ??
                                    'No brand'}{' '}
                                  ·{' '}
                                  {product.category ??
                                    categories.find((category) => category.id === product.categoryId)?.name ??
                                    'uncategorized'}{' '}
                                  · {product.sku ?? 'n/a'}
                                </p>
                              </div>
                            </div>
                          </th>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-medium text-foreground">
                            {getProductBasePrice(product)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-medium text-foreground">
                            {getProductEffectivePrice(product)}
                          </td>
                          <td className="px-4 py-3 text-right text-foreground">{product.stock ?? '—'}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <Button variant="secondary" size="sm" onClick={() => setSelectedProductId(product.id)}>
                                Edit
                              </Button>
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled={updatingStockProductId !== null}
                                onClick={() => void handleStockUpdate(product)}
                              >
                                + Stock
                              </Button>
                              {selectedTab === 'inactive' ? (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  isLoading={activatingProductId === product.id}
                                  disabled={activatingProductId !== null}
                                  onClick={() => void handleActivate(product)}
                                >
                                  Activate
                                </Button>
                              ) : (
                                <Button
                                  variant="destructive"
                                  size="sm"
                                  onClick={() => void handleDeactivate(product.id)}
                                >
                                  Deactivate
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {!isLoading && !error && (
                <div className="flex flex-col gap-3 border-t border-border p-4 sm:flex-row sm:items-center sm:justify-between">
                  <p aria-live="polite" className="text-sm text-muted-foreground">
                    Showing {rangeStart}–{rangeEnd} of {currentPagination.total} products
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-2 text-sm text-muted-foreground">
                      <span>Records per page</span>
                      <select
                        aria-label="Records per page"
                        value={currentPagination.size}
                        onChange={(event) => {
                          const size = Number(event.target.value)
                          updatePagination(selectedTab, { page: 0, size })
                        }}
                        className="rounded-md border border-input bg-background px-2 py-1 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {productsPerPageOptions.map((size) => (
                          <option key={size} value={size}>
                            {size}
                          </option>
                        ))}
                      </select>
                    </label>
                    <nav aria-label="Inventory pagination" className="flex items-center gap-3">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={currentPagination.page === 0}
                        onClick={() =>
                          updatePagination(selectedTab, {
                            page: Math.max(0, currentPagination.page - 1),
                          })
                        }
                      >
                        Previous
                      </Button>
                      <span className="text-sm text-muted-foreground">
                        Page {currentPagination.page + 1} of {currentPagination.totalPages}
                      </span>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={currentPagination.page >= currentPagination.totalPages - 1}
                        onClick={() =>
                          updatePagination(selectedTab, {
                            page: Math.min(currentPagination.totalPages - 1, currentPagination.page + 1),
                          })
                        }
                      >
                        Next
                      </Button>
                    </nav>
                  </div>
                </div>
              )}
            </CardBody>
          </div>
        </Card>
      </div>
    </AdminLayout>
  )
}

export default ProductManagementPage
