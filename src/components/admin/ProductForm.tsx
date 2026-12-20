import React, { useEffect, useState } from 'react'
import Button from '../ui/Button'
import Input from '../ui/Input'
import Card, { CardBody, CardDescription, CardHeader, CardTitle } from '../ui/Card'
import type { CatalogItem } from '../../lib/api/admin/catalog'
import { formatCentsAsMoney, formatIndianCurrency, parseMoneyToCents } from '../../lib/money'

export interface ProductFormValues {
  id?: string
  name: string
  sku?: string
  brandId: string
  categoryId: string
  description?: string
  price: string
  shippingPrice: string
  taxPercentage: string
  stock: string
  discount?: string
  effectivePrice?: string
  image?: File | null
  existingImageUrl?: string
}

export interface ProductFormProps {
  initialValues?: Partial<ProductFormValues>
  brands: CatalogItem[]
  categories: CatalogItem[]
  // The callback's values parameter is part of this component's public TypeScript API.
  // eslint-disable-next-line no-unused-vars
  onSubmit?: (values: ProductFormValues) => void | Promise<void>
  onCancel?: () => void
  submitLabel?: string
  mode?: 'create' | 'edit'
  hideHeader?: boolean
}

const emptyValues: ProductFormValues = {
  name: '',
  sku: '',
  brandId: '',
  categoryId: '',
  description: '',
  price: '',
  shippingPrice: '0',
  taxPercentage: '18',
  stock: '0',
  discount: '',
  effectivePrice: '',
}

interface AdminPricePreview {
  effectivePriceCents: number
  taxCents: number
  adminNetCents: number
}

function getAdminPricePreview(
  price: string,
  effectivePrice: string,
  discount: string,
  taxRate: string
): AdminPricePreview | null {
  const basePriceCents = parseMoneyToCents(price)
  const taxRateCents = parseMoneyToCents(taxRate)
  const effectivePriceValue = effectivePrice.trim()
  const discountValue = discount.trim()

  if (
    basePriceCents === null
    || taxRateCents === null
    || taxRateCents < 0
    || taxRateCents > 10000
    || (effectivePriceValue && Number(discountValue) > 0)
  ) {
    return null
  }

  let effectivePriceCents = effectivePriceValue
    ? parseMoneyToCents(effectivePriceValue)
    : basePriceCents

  if (effectivePriceCents === null) {
    return null
  }

  if (!effectivePriceValue && discountValue) {
    const discountRateCents = parseMoneyToCents(discountValue)
    if (discountRateCents === null || discountRateCents > 10000) {
      return null
    }

    effectivePriceCents = Math.round(basePriceCents * (10000 - discountRateCents) / 10000)
  }

  const adminNetCents = Math.round(effectivePriceCents * 10000 / (10000 + taxRateCents))
  return {
    effectivePriceCents,
    taxCents: effectivePriceCents - adminNetCents,
    adminNetCents,
  }
}

export function ProductForm({
  initialValues,
  brands,
  categories,
  onSubmit,
  onCancel,
  submitLabel = 'Save product',
  mode = 'create',
  hideHeader = false,
}: ProductFormProps) {
  const [values, setValues] = useState<ProductFormValues>({
    ...emptyValues,
    ...initialValues,
  })
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [errors, setErrors] = useState<Partial<Record<keyof ProductFormValues, string>>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    setValues({ ...emptyValues, ...initialValues })
    setImageFile(null)
  }, [initialValues])

  const taxRateCents = parseMoneyToCents(values.taxPercentage)
  const taxRateError = taxRateCents === null || taxRateCents < 0 || taxRateCents > 10000
    ? 'Enter a tax rate between 0 and 100%.'
    : undefined
  const pricePreview = getAdminPricePreview(
    values.price,
    values.effectivePrice ?? '',
    values.discount ?? '',
    values.taxPercentage
  )

  const updateField = (field: keyof ProductFormValues, value: string) => {
    setValues((current) => ({
      ...current,
      [field]: value,
      ...(field === 'discount' && value.trim() ? { effectivePrice: '' } : {}),
      ...(field === 'effectivePrice' && value.trim() ? { discount: '' } : {}),
    }))
    setErrors((current) => ({
      ...current,
      [field]: undefined,
      ...(field === 'discount' ? { effectivePrice: undefined } : {}),
      ...(field === 'effectivePrice' ? { discount: undefined } : {}),
    }))
  }

  const validate = () => {
    const nextErrors: Partial<Record<keyof ProductFormValues, string>> = {}

    if (!values.name.trim()) {
      nextErrors.name = 'Name is required.'
    }

    if (!values.sku?.trim()) {
      nextErrors.sku = 'SKU is required.'
    }

    if (!values.description?.trim()) {
      nextErrors.description = 'Description is required.'
    }

    const priceCents = parseMoneyToCents(values.price)
    if (!values.price.trim()) {
      nextErrors.price = 'Price is required.'
    } else if (priceCents === null || priceCents < 1 || priceCents > 9999999999) {
      nextErrors.price = 'Enter a price from 0.01 to 99999999.99 with at most 2 decimal places.'
    }

    const shippingPriceCents = parseMoneyToCents(values.shippingPrice)
    if (!values.shippingPrice.trim()) {
      nextErrors.shippingPrice = 'Shipping price is required. Enter 0 for free shipping.'
    } else if (shippingPriceCents === null || shippingPriceCents < 0 || shippingPriceCents > 9999999999) {
      nextErrors.shippingPrice = 'Enter a shipping price from 0 to 99999999.99 with at most 2 decimal places.'
    }

    if (taxRateError) {
      nextErrors.taxPercentage = taxRateError
    }

    const effectivePrice = values.effectivePrice?.trim() ?? ''
    const discount = values.discount?.trim() ?? ''
    if (effectivePrice && discount && Number(discount) > 0) {
      nextErrors.effectivePrice = 'Enter either a discount or an effective price, not both.'
    } else if (effectivePrice) {
      const effectivePriceCents = parseMoneyToCents(effectivePrice)
      if (effectivePriceCents === null || effectivePriceCents < 1) {
        nextErrors.effectivePrice = 'Effective price must be greater than 0 and have at most 2 decimal places.'
      } else if (priceCents !== null && effectivePriceCents > priceCents) {
        nextErrors.effectivePrice = 'Effective price cannot be greater than the product price.'
      }
    }

    if (discount && (!Number.isFinite(Number(discount)) || Number(discount) < 0 || Number(discount) > 100)) {
      nextErrors.discount = 'Discount must be between 0 and 100%.'
    }

    if (!values.categoryId) {
      nextErrors.categoryId = 'Category is required.'
    }

    if (!values.brandId) {
      nextErrors.brandId = 'Brand is required.'
    }

    if (mode === 'create' && !imageFile) {
      nextErrors.image = 'Product image is required.'
    }

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()

    if (!validate()) {
      return
    }

    setIsSubmitting(true)
    try {
      await onSubmit?.({ ...values, image: imageFile, name: values.name.trim() })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Card className="overflow-hidden">
      {!hideHeader && (
        <CardHeader>
          <CardTitle>{mode === 'create' ? 'Create product' : 'Edit product'}</CardTitle>
          <CardDescription>
            Manage product details, stock levels, shipping, and discount settings.
          </CardDescription>
        </CardHeader>
      )}

      <CardBody>
        <form className="space-y-4" onSubmit={handleSubmit}>
          <div className="grid gap-4 md:grid-cols-2">
            <Input
              id="product-name"
              label="Name"
              maxLength={200}
              required
              value={values.name}
              onChange={(event) => updateField('name', event.target.value)}
              error={errors.name}
              placeholder="Laptop Pro"
            />

            <Input
              id="product-sku"
              label="SKU"
              maxLength={64}
              required
              error={errors.sku}
              value={values.sku ?? ''}
              onChange={(event) => updateField('sku', event.target.value)}
              placeholder="SKU-1001"
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex flex-col">
              <label htmlFor="product-brand" className="mb-2 text-sm font-medium text-foreground">
                Brand
                <span className="ml-1 text-destructive" aria-hidden="true">*</span>
              </label>
              <select
                id="product-brand"
                className={`px-3 py-2 rounded-md border border-border bg-surface text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${errors.brandId ? 'border-destructive' : ''}`}
                value={values.brandId}
                onChange={(event) => updateField('brandId', event.target.value)}
                required
                disabled={brands.length === 0}
              >
                <option value="">Select a brand</option>
                {brands.map((brand) => (
                  <option key={brand.id} value={brand.id}>{brand.name}</option>
                ))}
              </select>
              {errors.brandId && <p className="mt-1 text-sm text-destructive">{errors.brandId}</p>}
            </div>

            <div className="flex flex-col">
              <label htmlFor="product-category" className="mb-2 text-sm font-medium text-foreground">
                Category
                <span className="ml-1 text-destructive" aria-hidden="true">*</span>
              </label>
              <select
                id="product-category"
                className={`px-3 py-2 rounded-md border border-border bg-surface text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${errors.categoryId ? 'border-destructive' : ''}`}
                value={values.categoryId}
                onChange={(event) => updateField('categoryId', event.target.value)}
                required
                disabled={categories.length === 0}
              >
                <option value="">Select a category</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>{category.name}</option>
                ))}
              </select>
              {errors.categoryId && <p className="mt-1 text-sm text-destructive">{errors.categoryId}</p>}
            </div>
          </div>

          <Input
            id="product-description"
            label="Description"
            required
            error={errors.description}
            value={values.description ?? ''}
            onChange={(event) => updateField('description', event.target.value)}
            placeholder="Detailed product description"
          />

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-6">
            <Input
              id="product-price"
              label="Price"
              type="number"
              min="0.01"
              max="99999999.99"
              step="0.01"
              required
              value={values.price}
              onChange={(event) => updateField('price', event.target.value)}
              error={errors.price}
              placeholder="999.00"
            />

            <Input
              id="product-shipping-price"
              label="Shipping price"
              type="number"
              min="0"
              max="99999999.99"
              step="0.01"
              required
              value={values.shippingPrice}
              onChange={(event) => updateField('shippingPrice', event.target.value)}
              error={errors.shippingPrice}
              placeholder="0.00"
            />

            <Input
              id="product-stock"
              label="Stock"
              type="number"
              min="0"
              value={values.stock}
              onChange={(event) => updateField('stock', event.target.value)}
            />

            <Input
              id="product-discount"
              label="Discount (%)"
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={values.discount ?? ''}
              onChange={(event) => updateField('discount', event.target.value)}
              error={errors.discount}
            />

            <Input
              id="product-effective-price"
              label="Effective price"
              type="number"
              min="0.01"
              step="0.01"
              value={values.effectivePrice ?? ''}
              onChange={(event) => updateField('effectivePrice', event.target.value)}
              error={errors.effectivePrice}
            />

            <Input
              id="product-tax-rate"
              label="Tax rate (%)"
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={values.taxPercentage}
              onChange={(event) => updateField('taxPercentage', event.target.value)}
              error={taxRateError}
            />
          </div>
          <p className="text-sm text-muted-foreground">Enter 0 for free shipping.</p>
          <p className="text-sm text-muted-foreground">
            Enter either a discount or an effective price.
          </p>

          <section aria-label="Admin price preview" className="rounded-md border border-border p-4">
            <h3 className="font-semibold text-foreground">Price breakdown (admin preview only)</h3>
            <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-muted-foreground">Effective price after discount (incl. tax)</dt>
                <dd className="font-medium text-foreground">
                  {pricePreview
                    ? formatIndianCurrency(formatCentsAsMoney(pricePreview.effectivePriceCents))
                    : 'N/A'}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Tax included at {values.taxPercentage || '0'}%</dt>
                <dd className="font-medium text-foreground">
                  {pricePreview ? formatIndianCurrency(formatCentsAsMoney(pricePreview.taxCents)) : 'N/A'}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Value after tax deduction</dt>
                <dd className="font-medium text-foreground">
                  {pricePreview
                    ? formatIndianCurrency(formatCentsAsMoney(pricePreview.adminNetCents))
                    : 'N/A'}
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-muted-foreground">
              Effective price includes tax. The preview separates the included tax from its net value.
            </p>
          </section>

          <div className="flex flex-col">
            <label htmlFor="product-image" className="mb-2 text-sm font-medium text-foreground">
              Product image
              {mode === 'create' && (
                <span className="ml-1 text-destructive" aria-hidden="true">*</span>
              )}
            </label>
            {mode === 'edit' && values.existingImageUrl && (
              <img
                src={values.existingImageUrl}
                alt="Current product"
                className="mb-3 h-32 w-32 rounded-md border border-border object-cover"
              />
            )}
            <input
              id="product-image"
              type="file"
              accept="image/*"
              required={mode === 'create'}
              aria-invalid={Boolean(errors.image)}
              aria-describedby={errors.image ? 'product-image-error' : undefined}
              className={`rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground file:mr-3 file:rounded file:border-0 file:bg-muted file:px-3 file:py-1 file:text-foreground ${errors.image ? 'border-destructive' : ''}`}
              onChange={(event) => {
                setImageFile(event.target.files?.[0] ?? null)
                setErrors((current) => ({ ...current, image: undefined }))
              }}
            />
            {imageFile && (
              <p className="mt-1 text-sm text-muted-foreground">Selected: {imageFile.name}</p>
            )}
            {errors.image && (
              <p id="product-image-error" className="mt-1 text-sm text-destructive">{errors.image}</p>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-2">
            {onCancel && (
              <Button type="button" variant="secondary" onClick={onCancel}>
                Cancel
              </Button>
            )}
            <Button type="submit" isLoading={isSubmitting}>
              {submitLabel}
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  )
}

export default ProductForm
