import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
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

    expect(screen.getByText('₹117600.00')).toHaveClass('text-base')
    expect(screen.getByText('₹120000.00')).toHaveClass('text-sm', 'line-through')
  })

  it('does not show MRP when the product has no discount', () => {
    render(
      <ProductCard
        product={{
          id: 'p-2',
          name: 'Keyboard',
          price: 89.99,
          basePrice: 89.99,
        }}
      />
    )

    expect(screen.getByText('₹89.99')).toBeInTheDocument()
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

    expect(screen.getByRole('img', { name: 'Monitor' })).toHaveClass('h-full', 'w-full', 'object-contain')
    expect(container.querySelector('.aspect-\\[4\\/3\\]')).toHaveClass('bg-white')
  })
})
