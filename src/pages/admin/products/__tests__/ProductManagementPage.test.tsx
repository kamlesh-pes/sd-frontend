import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { listAdminCatalog } from '../../../../lib/api/admin/catalog'
import { listAdminProducts, updateAdminProduct } from '../../../../lib/api/admin/products'
import ProductManagementPage from '../ProductManagementPage'

vi.mock('../../../../lib/api/admin/products', () => ({
  createAdminProduct: vi.fn(),
  deleteAdminProduct: vi.fn(),
  listAdminProducts: vi.fn(),
  updateAdminProduct: vi.fn(),
  updateProductDiscount: vi.fn(),
  updateProductStock: vi.fn(),
}))

vi.mock('../../../../lib/api/admin/catalog', () => ({
  createAdminCatalogItem: vi.fn(),
  listAdminCatalog: vi.fn(),
}))

describe('ProductManagementPage', () => {
  beforeEach(() => {
    vi.mocked(listAdminProducts).mockResolvedValue({
      items: [{
        id: 'product-1',
        name: 'Laptop',
        sku: 'LAP-01',
        brandId: 'brand-1',
        categoryId: 'category-1',
        description: 'Gaming laptop',
        basePrice: 120,
        effectivePrice: 108,
        discountType: 'PERCENTAGE',
        discountValue: 10,
        stock: 5,
        imageUrl: '/media/products/laptop.webp',
      }],
      totalPages: 1,
      total: 1,
    })
    vi.mocked(updateAdminProduct).mockResolvedValue({
      id: 'product-1',
      name: 'Laptop',
      basePrice: 120,
    })
    vi.mocked(listAdminCatalog).mockImplementation(async (type) =>
      type === 'brands'
        ? [{ id: 'brand-1', name: 'Acme', slug: 'acme' }]
        : [{ id: 'category-1', name: 'Electronics', slug: 'electronics' }]
    )
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('populates edit fields from the backend base price and discount value', async () => {
    render(<ProductManagementPage />)

    await userEvent.click(await screen.findByRole('button', { name: 'Edit' }))

    expect(screen.getByLabelText(/^price/i)).toHaveValue(120)
    expect(screen.getByLabelText(/discount/i)).toHaveValue(10)
  })

  it('shows product thumbnails in the inventory list', async () => {
    render(<ProductManagementPage />)

    expect(await screen.findByRole('img', { name: 'Laptop product image' })).toHaveAttribute(
      'src',
      '/media/products/laptop.webp'
    )
  })

  it('searches all products by name or SKU', async () => {
    const user = userEvent.setup()
    vi.mocked(listAdminProducts).mockImplementation(async ({ page = 0, size = 20, query } = {}) => ({
      items: query
        ? [{ id: 'product-2', name: 'Wireless Mouse', sku: 'MOU-02' }]
        : [{ id: 'product-1', name: 'Laptop', sku: 'LAP-01' }],
      page,
      size,
      total: 1,
      totalPages: 1,
    }))
    render(<ProductManagementPage />)

    await user.type(screen.getByRole('searchbox', { name: 'Search products' }), 'MOU-02')

    expect(await screen.findByText('Wireless Mouse')).toBeInTheDocument()
    expect(screen.queryByText('Laptop')).not.toBeInTheDocument()
    await waitFor(() => {
      expect(listAdminProducts).toHaveBeenLastCalledWith({ page: 0, size: 20, query: 'MOU-02' })
    })
  })

  it('loads the next backend page from the inventory pagination controls', async () => {
    const user = userEvent.setup()
    vi.mocked(listAdminProducts).mockImplementation(async ({ page = 0 } = {}) => ({
      items: [{
        id: `product-${page + 1}`,
        name: `Product ${page + 1}`,
        sku: `SKU-${page + 1}`,
        stock: 5,
      }],
      page,
      totalPages: 2,
      total: 21,
    }))
    render(<ProductManagementPage />)

    await user.click(await screen.findByRole('button', { name: 'Next' }))

    expect(await screen.findByText('Page 2 of 2')).toBeInTheDocument()
    expect(listAdminProducts).toHaveBeenLastCalledWith({ page: 1, size: 20 })
  })

  it('sends edited discount and replacement image to the update API', async () => {
    const user = userEvent.setup()
    const image = new File(['image bytes'], 'replacement.jpg', { type: 'image/jpeg' })
    render(<ProductManagementPage />)

    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    await user.upload(screen.getByLabelText(/product image/i), image)
    await user.clear(screen.getByLabelText(/shipping price/i))
    await user.type(screen.getByLabelText(/shipping price/i), '9.99')
    await user.click(screen.getByRole('button', { name: /save product/i }))

    expect(updateAdminProduct).toHaveBeenCalledWith(
      'product-1',
      expect.objectContaining({
        basePrice: 120,
        shippingPrice: '9.99',
        taxPercentage: 18,
        discountType: 'PERCENTAGE',
        discountValue: 10,
      }),
      image
    )
  })

  it('sends effective price as a fixed discount when editing a product', async () => {
    const user = userEvent.setup()
    render(<ProductManagementPage />)

    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    await user.type(screen.getByLabelText(/^effective price/i), '95.50')
    await user.click(screen.getByRole('button', { name: /save product/i }))

    await waitFor(() => {
      expect(updateAdminProduct).toHaveBeenCalledWith(
        'product-1',
        expect.objectContaining({
          basePrice: 120,
          taxPercentage: 18,
          discountType: 'FIXED',
          discountValue: 24.5,
        }),
        null
      )
    })
  })

  it('reloads product data so reopening edit shows the updated values', async () => {
    const user = userEvent.setup()
    vi.mocked(listAdminProducts)
      .mockResolvedValueOnce({
        items: [{
          id: 'product-1',
          name: 'Laptop',
          sku: 'LAP-01',
          brandId: 'brand-1',
          categoryId: 'category-1',
          description: 'Gaming laptop',
          basePrice: 120,
          discountValue: 10,
          stock: 5,
        }],
      })
      .mockResolvedValueOnce({
        items: [{
          id: 'product-1',
          name: 'Updated Laptop',
          sku: 'LAP-01',
          brandId: 'brand-1',
          categoryId: 'category-1',
          description: 'Updated gaming laptop',
          basePrice: 150,
          discountValue: 10,
          stock: 7,
        }],
      })

    render(<ProductManagementPage />)

    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    await user.clear(screen.getByLabelText(/^name/i))
    await user.type(screen.getByLabelText(/^name/i), 'Updated Laptop')
    await user.clear(screen.getByLabelText(/^price/i))
    await user.type(screen.getByLabelText(/^price/i), '150')
    await user.click(screen.getByRole('button', { name: /save product/i }))

    await waitFor(() => {
      expect(listAdminProducts).toHaveBeenCalledTimes(2)
    })
    await user.click(screen.getByRole('button', { name: 'Edit' }))

    expect(screen.getByLabelText(/^name/i)).toHaveValue('Updated Laptop')
    expect(screen.getByLabelText(/^price/i)).toHaveValue(150)
    expect(screen.getByLabelText(/^stock$/i)).toHaveValue(7)
  })
})
