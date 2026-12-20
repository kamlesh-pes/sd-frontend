import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { listAdminCatalog } from '../../../../lib/api/admin/catalog'
import {
  listAdminProducts,
  updateAdminProduct,
  updateProductStock,
} from '../../../../lib/api/admin/products'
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

    expect(screen.getByRole('dialog', { name: 'Edit product' })).toBeInTheDocument()
    expect(screen.getByLabelText(/^name/i)).toHaveFocus()
    expect(screen.getByLabelText(/^price/i)).toHaveValue(120)
    expect(screen.getByLabelText(/discount/i)).toHaveValue(10)
  })

  it('keeps an inactive product inactive when it is edited', async () => {
    const user = userEvent.setup()
    vi.mocked(listAdminProducts).mockResolvedValue({
      items: [{
        id: 'product-1',
        name: 'Laptop',
        sku: 'LAP-01',
        brandId: 'brand-1',
        categoryId: 'category-1',
        description: 'Gaming laptop',
        basePrice: 120,
        stock: 5,
        active: false,
      }],
      totalPages: 1,
      total: 1,
    })
    render(<ProductManagementPage />)

    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    await user.click(screen.getByRole('button', { name: /save product/i }))

    await waitFor(() => {
      expect(updateAdminProduct).toHaveBeenCalledWith(
        'product-1',
        expect.objectContaining({ active: false }),
        null
      )
    })
  })

  it('offers activation instead of deletion for inactive products', async () => {
    const user = userEvent.setup()
    vi.mocked(listAdminProducts).mockResolvedValue({
      items: [{
        id: 'product-1',
        name: 'Laptop',
        sku: 'LAP-01',
        brandId: 'brand-1',
        categoryId: 'category-1',
        description: 'Gaming laptop',
        basePrice: 120,
        shippingPrice: '9.99',
        taxPercentage: 18,
        stock: 5,
        active: false,
      }],
      totalPages: 1,
      total: 1,
    })
    render(<ProductManagementPage />)

    await user.click(await screen.findByRole('tab', { name: 'Inactive products' }))
    expect(await screen.findByRole('button', { name: 'Activate' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Deactivate' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Activate' }))

    await waitFor(() => {
      expect(updateAdminProduct).toHaveBeenCalledWith(
        'product-1',
        expect.objectContaining({
          sku: 'LAP-01',
          name: 'Laptop',
          description: 'Gaming laptop',
          categoryId: 'category-1',
          brandId: 'brand-1',
          basePrice: 120,
          shippingPrice: '9.99',
          taxPercentage: 18,
          active: true,
        })
      )
    })
  })

  it('shows product thumbnails in the inventory list', async () => {
    render(<ProductManagementPage />)

    expect(await screen.findByRole('img', { name: 'Laptop product image' })).toHaveAttribute(
      'src',
      '/media/products/laptop.webp'
    )
  })

  it('increments stock from the current product inventory value', async () => {
    const user = userEvent.setup()
    vi.mocked(listAdminProducts)
      .mockResolvedValueOnce({
        items: [{ id: 'product-1', name: 'Laptop', sku: 'LAP-01', stock: 5 }],
        totalPages: 1,
        total: 1,
      })
      .mockResolvedValueOnce({
        items: [{ id: 'product-1', name: 'Laptop', sku: 'LAP-01', stock: 10 }],
        totalPages: 1,
        total: 1,
      })
      .mockResolvedValueOnce({
        items: [{ id: 'product-1', name: 'Laptop', sku: 'LAP-01', stock: 11 }],
        totalPages: 1,
        total: 1,
      })
    vi.mocked(updateProductStock).mockResolvedValue({
      id: 'product-1',
      name: 'Laptop',
      stock: 11,
    })
    render(<ProductManagementPage />)

    await user.click(await screen.findByRole('button', { name: '+ Stock' }))

    await waitFor(() => {
      expect(updateProductStock).toHaveBeenCalledWith('product-1', 11)
      expect(listAdminProducts).toHaveBeenCalledTimes(3)
    })
    expect(await screen.findByRole('cell', { name: '11' })).toBeInTheDocument()
  })

  it('shows stock update progress outside the stock button', async () => {
    const user = userEvent.setup()
    let finishStockUpdate = () => {}
    vi.mocked(updateProductStock).mockImplementation(async () => {
      await new Promise<void>((resolve) => {
        finishStockUpdate = resolve
      })
      return { id: 'product-1', name: 'Laptop', stock: 6 }
    })
    render(<ProductManagementPage />)

    const stockButton = await screen.findByRole('button', { name: '+ Stock' })
    await user.click(stockButton)

    const progressStatus = await screen.findByRole('status')
    expect(progressStatus).toHaveTextContent('Updating stock for Laptop...')
    expect(progressStatus.closest('header')).toBeInTheDocument()
    expect(stockButton).toHaveTextContent('+ Stock')
    expect(stockButton).not.toHaveTextContent('⌛')

    finishStockUpdate()
    await waitFor(() => {
      expect(screen.queryByRole('status')).not.toBeInTheDocument()
    })
  })

  it('shows base price, effective price, stock, and no inline discount action', async () => {
    render(<ProductManagementPage />)

    const inventory = await screen.findByRole('table', { name: 'Product inventory' })
    expect(within(inventory).getByRole('columnheader', { name: 'Price' })).toBeInTheDocument()
    expect(within(inventory).getByRole('columnheader', { name: 'Effective price' })).toBeInTheDocument()
    const laptopRow = within(inventory).getByRole('row', { name: /Laptop/ })
    expect(laptopRow).toHaveTextContent('₹120.00')
    expect(laptopRow).toHaveTextContent('₹108.00')
    expect(within(laptopRow).getByRole('cell', { name: '5' })).toBeInTheDocument()
    expect(within(laptopRow).getByRole('button', { name: 'Deactivate' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /discount/i })).not.toBeInTheDocument()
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
      expect(listAdminProducts).toHaveBeenLastCalledWith({
        page: 0,
        size: 20,
        active: true,
        query: 'MOU-02',
      })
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
    expect(listAdminProducts).toHaveBeenLastCalledWith({ page: 1, size: 20, active: true })
  })

  it('filters active and inactive products with independent page and page-size settings', async () => {
    const user = userEvent.setup()
    vi.mocked(listAdminProducts).mockImplementation(async ({ active = true, page = 0, size = 20 } = {}) => ({
      items: [{
        id: `${active ? 'active' : 'inactive'}-${page}`,
        name: `${active ? 'Active' : 'Inactive'} product ${page + 1}`,
        sku: `SKU-${active ? 'A' : 'I'}-${page}`,
      }],
      page,
      size,
      total: active ? 41 : 1,
      totalPages: active ? Math.ceil(41 / size) : 1,
    }))

    render(<ProductManagementPage />)

    await user.click(await screen.findByRole('button', { name: 'Next' }))
    expect(await screen.findByText('Active product 2')).toBeInTheDocument()
    await waitFor(() => {
      expect(listAdminProducts).toHaveBeenLastCalledWith({ page: 1, size: 20, active: true })
    })

    await user.click(screen.getByRole('tab', { name: 'Inactive products' }))
    expect(await screen.findByText('Inactive product 1')).toBeInTheDocument()
    await user.selectOptions(screen.getByRole('combobox', { name: 'Records per page' }), '50')
    await waitFor(() => {
      expect(listAdminProducts).toHaveBeenLastCalledWith({ page: 0, size: 50, active: false })
    })

    await user.click(screen.getByRole('tab', { name: 'Active products' }))
    expect(await screen.findByText('Active product 2')).toBeInTheDocument()
    await waitFor(() => {
      expect(listAdminProducts).toHaveBeenLastCalledWith({ page: 1, size: 20, active: true })
    })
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
