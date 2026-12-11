import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { ProductForm } from '../../../../components/admin/ProductForm'
import {
  createAdminProduct,
  deleteAdminProduct,
  listAdminProducts,
  updateAdminProduct,
  updateProductDiscount,
  updateProductStock,
} from '../../../../lib/api/admin/products'

describe('Admin product CRUD', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    cleanup()
  })

  it('renders and submits the product form', async () => {
    const onSubmit = vi.fn()
    render(
      <ProductForm
        initialValues={{
          name: 'Laptop',
          sku: 'LAP-01',
          brandId: 'brand-acme',
          categoryId: 'category-electronics',
          description: 'Gaming laptop',
          price: '999.00',
          stock: '12',
          discount: '5',
        }}
        brands={[{ id: 'brand-acme', name: 'Acme', slug: 'acme' }]}
        categories={[{ id: 'category-electronics', name: 'Electronics', slug: 'electronics' }]}
        onSubmit={onSubmit}
      />
    )

    await userEvent.upload(
      screen.getByLabelText(/product image/i),
      new File(['image bytes'], 'laptop.jpg', { type: 'image/jpeg' })
    )
    await userEvent.clear(screen.getByLabelText(/name/i))
    await userEvent.type(screen.getByLabelText(/name/i), 'Gaming Laptop')
    fireEvent.submit(screen.getByRole('button', { name: /save product/i }).closest('form') as HTMLFormElement)

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Gaming Laptop',
          sku: 'LAP-01',
          brandId: 'brand-acme',
          categoryId: 'category-electronics',
        })
      )
    })
    expect(onSubmit.mock.calls[0][0]).toHaveProperty('taxPercentage', '18')
  })

  it('extracts included tax from the discounted price and allows an editable tax percentage', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(
      <ProductForm
        mode="edit"
        initialValues={{
          name: 'Laptop',
          sku: 'LAP-01',
          brandId: 'brand-acme',
          categoryId: 'category-electronics',
          description: 'Gaming laptop',
          price: '1000.00',
          discount: '10',
        }}
        brands={[{ id: 'brand-acme', name: 'Acme', slug: 'acme' }]}
        categories={[{ id: 'category-electronics', name: 'Electronics', slug: 'electronics' }]}
        onSubmit={onSubmit}
      />
    )

    const taxRateInput = screen.getByLabelText(/tax rate/i)
    const preview = screen.getByRole('region', { name: 'Admin price preview' })
    expect(taxRateInput).toHaveValue(18)
    expect(taxRateInput).toHaveAttribute('min', '0')
    expect(taxRateInput).toHaveAttribute('max', '100')
    expect(preview).toHaveTextContent('₹900.00')
    expect(preview).toHaveTextContent('₹137.29')
    expect(preview).toHaveTextContent('₹762.71')

    await user.clear(taxRateInput)
    await user.type(taxRateInput, '0')
    expect(preview).toHaveTextContent('Tax included at 0%')
    expect(preview).toHaveTextContent('₹900.00')

    await user.clear(taxRateInput)
    await user.type(taxRateInput, '100')
    expect(preview).toHaveTextContent('Tax included at 100%')
    expect(preview).toHaveTextContent('₹450.00')

    fireEvent.submit(screen.getByRole('button', { name: /save product/i }).closest('form') as HTMLFormElement)
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ taxPercentage: '100' }))
    })
  })

  it('includes the product image field and current image in edit mode', () => {
    render(
      <ProductForm
        mode="edit"
        initialValues={{
          id: 'product-1',
          name: 'Laptop',
          sku: 'LAP-01',
          brandId: 'brand-acme',
          categoryId: 'category-electronics',
          description: 'Gaming laptop',
          price: '999.00',
          existingImageUrl: '/media/products/laptop.jpg',
        }}
        brands={[{ id: 'brand-acme', name: 'Acme', slug: 'acme' }]}
        categories={[{ id: 'category-electronics', name: 'Electronics', slug: 'electronics' }]}
      />
    )

    expect(screen.getByAltText('Current product')).toHaveAttribute('src', '/media/products/laptop.jpg')
    expect(screen.getByLabelText(/product image/i)).not.toBeRequired()
  })

  it('requires a product image in create mode', async () => {
    const onSubmit = vi.fn()
    render(
      <ProductForm
        initialValues={{
          name: 'Laptop',
          sku: 'LAP-01',
          brandId: 'brand-acme',
          categoryId: 'category-electronics',
          description: 'Gaming laptop',
          price: '999.00',
        }}
        brands={[{ id: 'brand-acme', name: 'Acme', slug: 'acme' }]}
        categories={[{ id: 'category-electronics', name: 'Electronics', slug: 'electronics' }]}
        onSubmit={onSubmit}
      />
    )

    fireEvent.submit(screen.getByRole('button', { name: /save product/i }).closest('form') as HTMLFormElement)

    expect(await screen.findByText('Product image is required.')).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('submits effective price without a discount and rejects invalid effective prices', async () => {
    const onSubmit = vi.fn()
    render(
      <ProductForm
        initialValues={{
          name: 'Laptop',
          sku: 'LAP-01',
          brandId: 'brand-acme',
          categoryId: 'category-electronics',
          description: 'Gaming laptop',
          price: '999.00',
        }}
        brands={[{ id: 'brand-acme', name: 'Acme', slug: 'acme' }]}
        categories={[{ id: 'category-electronics', name: 'Electronics', slug: 'electronics' }]}
        onSubmit={onSubmit}
      />
    )

    await userEvent.type(screen.getByLabelText(/effective price/i), '999.01')
    fireEvent.submit(screen.getByRole('button', { name: /save product/i }).closest('form') as HTMLFormElement)
    expect(await screen.findByText('Effective price cannot be greater than the product price.')).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()

    await userEvent.clear(screen.getByLabelText(/effective price/i))
    await userEvent.type(screen.getByLabelText(/effective price/i), '0')
    fireEvent.submit(screen.getByRole('button', { name: /save product/i }).closest('form') as HTMLFormElement)
    expect(await screen.findByText('Effective price must be greater than 0 and have at most 2 decimal places.')).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('submits the selected product image', async () => {
    const onSubmit = vi.fn()
    const image = new File(['image bytes'], 'product.jpg', { type: 'image/jpeg' })
    render(
      <ProductForm
        initialValues={{
          name: 'Laptop',
          sku: 'LAP-01',
          brandId: 'brand-acme',
          categoryId: 'category-electronics',
          description: 'Gaming laptop',
          price: '999.00',
        }}
        brands={[{ id: 'brand-acme', name: 'Acme', slug: 'acme' }]}
        categories={[{ id: 'category-electronics', name: 'Electronics', slug: 'electronics' }]}
        onSubmit={onSubmit}
      />
    )

    await userEvent.upload(screen.getByLabelText(/product image/i), image)
    await userEvent.type(screen.getByLabelText(/effective price/i), '800.25')
    fireEvent.submit(screen.getByRole('button', { name: /save product/i }).closest('form') as HTMLFormElement)

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ image, effectivePrice: '800.25' })
      )
    })
  })

  it('calls admin product endpoints with the correct URLs', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch' as never).mockResolvedValue({
      ok: true,
      json: async () => ({ id: 'p-1' }),
      headers: new Headers(),
    } as Response)

    await listAdminProducts()
    const image = new File(['image bytes'], 'monitor.jpg', { type: 'image/jpeg' })
    await createAdminProduct({
      sku: 'MON-01',
      name: 'Monitor',
      description: 'Office monitor',
      categoryId: 'category-electronics',
      brandId: 'brand-acme',
      basePrice: 199,
      shippingPrice: '9.99',
      taxPercentage: 18,
      stock: 5,
    }, image)
    await updateAdminProduct('p-1', {
      name: 'Updated Monitor',
      sku: 'MON-01',
      description: 'Office monitor',
      categoryId: 'category-electronics',
      brandId: 'brand-acme',
      basePrice: 209,
      shippingPrice: '0.00',
      taxPercentage: 12.5,
      discountType: 'PERCENTAGE',
      discountValue: 10,
      stock: 6,
      active: true,
    }, image)
    await updateProductStock('p-1', 6)
    await updateProductDiscount('p-1', 10)
    await deleteAdminProduct('p-1')

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/admin/products',
      expect.objectContaining({ method: 'GET' })
    )
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/admin/products',
      expect.objectContaining({ method: 'POST' })
    )
    const createRequest = fetchMock.mock.calls[1][1] as { method?: string; body?: FormData }
    expect(createRequest?.method).toBe('POST')
    expect(createRequest?.body).toBeInstanceOf(FormData)
    const formData = createRequest?.body as FormData
    const productPart = formData.get('product') as Blob
    expect(productPart.type).toBe('application/json')
    const reader = new FileReader()
    const productJson = await new Promise<string>((resolve, reject) => {
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => reject(reader.error)
      reader.readAsText(productPart)
    })
    expect(JSON.parse(productJson)).toEqual({
      sku: 'MON-01',
      name: 'Monitor',
      description: 'Office monitor',
      categoryId: 'category-electronics',
      brandId: 'brand-acme',
      basePrice: 199,
      shippingPrice: '9.99',
      taxPercentage: 18,
      stock: 5,
    })
    expect(formData.get('image')).toMatchObject({
      name: 'monitor.jpg',
      type: 'image/jpeg',
    })
    const updateRequest = fetchMock.mock.calls[2][1] as { method?: string; body?: FormData }
    expect(fetchMock.mock.calls[2][0]).toBe('/api/v1/admin/products/p-1')
    expect(updateRequest.method).toBe('PUT')
    expect(updateRequest.body).toBeInstanceOf(FormData)
    const updateFormData = updateRequest.body as FormData
    const updateProductPart = updateFormData.get('product') as Blob
    const updateProductJson = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => reject(reader.error)
      reader.readAsText(updateProductPart)
    })
    expect(JSON.parse(updateProductJson)).toEqual({
      name: 'Updated Monitor',
      sku: 'MON-01',
      description: 'Office monitor',
      categoryId: 'category-electronics',
      brandId: 'brand-acme',
      basePrice: 209,
      shippingPrice: '0.00',
      taxPercentage: 12.5,
      discountType: 'PERCENTAGE',
      discountValue: 10,
      stock: 6,
      active: true,
    })
    expect(updateFormData.get('image')).toMatchObject({
      name: 'monitor.jpg',
      type: 'image/jpeg',
    })
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/admin/products/p-1/stock',
      expect.objectContaining({ method: 'PATCH' })
    )
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/admin/products/p-1/discount',
      expect.objectContaining({ method: 'PATCH' })
    )
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/admin/products/p-1',
      expect.objectContaining({ method: 'DELETE' })
    )
  })
})
