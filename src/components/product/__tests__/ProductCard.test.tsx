import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Product } from '../../../lib/api/products'
import { ProductCard } from '../ProductCard'

describe('ProductCard', () => {
  it('displays the discounted price in rupees with a smaller struck-through MRP', () => {
    const product: Product = {
      id: 'p-1',
      name: 'Laptop Pro',
      price: '117600.00',
      basePrice: '120000.00',
    }

    render(<ProductCard product={product} />)

    expect(screen.getByText('₹1,17,600.00')).toHaveClass('product-card__price')
    expect(screen.getByText('₹1,20,000.00')).toHaveClass('product-card__mrp')
    expect(screen.getByText('SALE')).toBeInTheDocument()
  })

  it('does not show MRP when the product has no discount', () => {
    render(
      <ProductCard
        product={{
          id: 'p-2',
          name: 'Keyboard',
          category: 'Electronics',
          price: 89.99,
          basePrice: 89.99,
          shippingPrice: '0.00',
        }}
      />
    )

    expect(screen.getByText('₹89.99')).toBeInTheDocument()
    expect(screen.getByText('Free shipping')).toBeInTheDocument()
    expect(screen.queryByText('Electronics')).not.toBeInTheDocument()
    expect(screen.queryByText('₹89.99', { selector: 'span.line-through' })).not.toBeInTheDocument()
  })

  it('fits the image to a responsive white image area', () => {
    const { container } = render(
      <ProductCard
        product={{
          id: 'p-3',
          name: 'Monitor',
          imageUrl: '/monitor.webp',
        }}
      />
    )

    expect(screen.getByRole('img', { name: 'Monitor' })).toHaveClass('product-card__image')
    expect(container.querySelector('.product-card__media')).toHaveClass('product-card__media')
  })

  it('adds an in-stock product to the cart when enabled for customers', async () => {
    const user = userEvent.setup()
    const onAddToCart = vi.fn().mockResolvedValue(undefined)
    const product: Product = {
      id: 'p-4',
      name: 'Headphones',
      stock: 3,
    }

    render(<ProductCard product={product} onAddToCart={onAddToCart} />)

    await user.click(screen.getByRole('button', { name: 'Add Headphones to cart' }))

    expect(onAddToCart).toHaveBeenCalledWith(product)
    expect(screen.getByRole('button', { name: 'Headphones added to cart' })).toBeInTheDocument()
  })

  it('does not allow adding an out-of-stock product', () => {
    render(
      <ProductCard
        product={{ id: 'p-5', name: 'Unavailable item', stock: 0 }}
        onAddToCart={vi.fn()}
      />
    )

    expect(screen.getByText('Out of stock')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Unavailable item is out of stock' })).toBeDisabled()
  })
})
