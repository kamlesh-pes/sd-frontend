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
      }],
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

  it('sends edited discount and replacement image to the update API', async () => {
    const user = userEvent.setup()
    const image = new File(['image bytes'], 'replacement.jpg', { type: 'image/jpeg' })
    render(<ProductManagementPage />)

    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    await user.upload(screen.getByLabelText(/product image/i), image)
    await user.click(screen.getByRole('button', { name: /save product/i }))

    expect(updateAdminProduct).toHaveBeenCalledWith(
      'product-1',
      expect.objectContaining({
        basePrice: 120,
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
