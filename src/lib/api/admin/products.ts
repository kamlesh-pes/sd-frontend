import { admin } from '../endpoints'
import { apiDelete, apiGet, apiPatch, apiPost, apiPut } from '../client'

export interface AdminProduct {
  id: string
  name: string
  description?: string
  brand?: string
  brandName?: string
  category?: string
  categoryName?: string
  categoryId?: string
  brandId?: string
  price?: string | number
  basePrice?: string | number
  effectivePrice?: string | number
  shippingPrice?: string | number
  taxPercentage?: string | number
  stock?: number
  sku?: string
  discount?: number
  discountType?: 'PERCENTAGE' | 'FIXED'
  discountValue?: number
  discountStartsAt?: string
  discountEndsAt?: string
  attributes?: Record<string, string>
  active?: boolean
  imageUrl?: string
  images?: {
    primary?: string
    thumbnail?: string
  }
  [key: string]: unknown
}

export interface ProductPageResponse {
  items: AdminProduct[]
  page?: number
  size?: number
  totalPages?: number
  total?: number
}

export interface ListAdminProductsOptions {
  page?: number
  size?: number
  query?: string
  active?: boolean
}

export interface ProductPayload {
  sku: string
  name: string
  description: string
  categoryId: string
  brandId: string
  basePrice: number
  shippingPrice: string
  taxPercentage: number
  discountType?: 'PERCENTAGE' | 'FIXED'
  discountValue?: number
  discountStartsAt?: string
  discountEndsAt?: string
  stock?: number
  attributes?: Record<string, string>
  active?: boolean
}

export interface ProductCreateRequest {
  sku: string
  name: string
  description: string
  categoryId: string
  brandId: string
  basePrice: number
  shippingPrice: string
  taxPercentage: number
  discountType?: 'PERCENTAGE' | 'FIXED'
  discountValue?: number
  stock?: number
  attributes?: Record<string, string>
  active?: boolean
}

function normalizeProductPage(payload: unknown): ProductPageResponse {
  const response = (payload ?? {}) as Record<string, unknown>
  const data =
    response.data && typeof response.data === 'object'
      ? (response.data as Record<string, unknown>)
      : response
  const items = Array.isArray(data.items)
    ? (data.items as AdminProduct[])
    : Array.isArray(data.products)
      ? (data.products as AdminProduct[])
      : Array.isArray(data.content)
        ? (data.content as AdminProduct[])
        : []

  const normalizedItems = items.map((item) => ({
    ...item,
    brand: item.brand ?? item.brandName,
    category: item.category ?? item.categoryName,
    imageUrl: item.imageUrl ?? item.images?.thumbnail ?? item.images?.primary,
  }))

  return {
    items: normalizedItems,
    page: typeof data.page === 'number' ? data.page : typeof data.number === 'number' ? data.number : 0,
    size: typeof data.size === 'number' ? data.size : items.length,
    totalPages: typeof data.totalPages === 'number' ? data.totalPages : 1,
    total:
      typeof data.total === 'number'
        ? data.total
        : typeof data.totalElements === 'number'
          ? data.totalElements
          : items.length,
  }
}

export async function listAdminProducts(
  { page = 0, size = 20, query, active }: ListAdminProductsOptions = {}
): Promise<ProductPageResponse> {
  const params = new URLSearchParams()
  if (page !== 0) params.set('page', String(page))
  if (size !== 20) params.set('size', String(size))
  const cleanQuery = query?.trim()
  if (cleanQuery) params.set('query', cleanQuery)
  if (active !== undefined) params.set('active', String(active))
  const queryString = params.toString()
  const endpoint = queryString ? `${admin.products.list}?${queryString}` : admin.products.list
  const payload = await apiGet<unknown>(endpoint)
  return normalizeProductPage(payload)
}

export async function createAdminProduct(
  payload: ProductCreateRequest,
  image?: File | null
): Promise<AdminProduct> {
  const formData = new FormData()
  formData.append('product', new Blob([JSON.stringify(payload)], { type: 'application/json' }))
  if (image) formData.append('image', image)
  const response = await apiPost<unknown>(admin.products.create, formData)
  const product =
    response && typeof response === 'object' && 'data' in response
      ? (response as { data?: unknown }).data
      : response
  if (!product || typeof product !== 'object' || typeof (product as AdminProduct).id !== 'string') {
    throw new Error('The product response was invalid.')
  }
  return product as AdminProduct
}

export async function updateAdminProduct(
  id: string,
  payload: Partial<ProductPayload>,
  image?: File | null
): Promise<AdminProduct> {
  if (!image) {
    return apiPut<AdminProduct>(admin.products.update(id), payload)
  }

  const formData = new FormData()
  formData.append('product', new Blob([JSON.stringify(payload)], { type: 'application/json' }))
  formData.append('image', image)
  return apiPut<AdminProduct>(admin.products.update(id), formData)
}

export async function deleteAdminProduct(id: string): Promise<void> {
  await apiDelete<void>(admin.products.delete(id))
}

export async function updateProductStock(id: string, stock: number): Promise<AdminProduct> {
  return apiPatch<AdminProduct>(admin.products.updateStock(id), { stock })
}

export async function updateProductDiscount(id: string, discount: number): Promise<AdminProduct> {
  return apiPatch<AdminProduct>(admin.products.updateDiscount(id), { discount })
}
