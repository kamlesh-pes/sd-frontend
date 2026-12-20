import { useState } from 'react'
import type { Product } from '../../lib/api/products'
import { formatIndianCurrency, isFreeShipping } from '../../lib/money'
import { showToast } from '../ui/Toast'
import FreeShippingBadge from '../ui/FreeShippingBadge'
import './ProductCard.css'

interface ProductCardProps {
  product: Product
  // The product parameter is part of the callback's public API.
  // eslint-disable-next-line no-unused-vars
  onAddToCart?: (product: Product) => Promise<void>
}

export function ProductCard({ product, onAddToCart }: ProductCardProps) {
  const [isAdding, setIsAdding] = useState(false)
  const [isAdded, setIsAdded] = useState(false)
  const price = product.price ?? '0.00'
  const mrp = product.basePrice
  const hasDiscount = product.price !== undefined && mrp !== undefined && Number(mrp) > Number(price)

  return (
    <article className="product-card">
      <div className="product-card__media">
        {hasDiscount && <span className="product-card__badge">SALE</span>}
        {product.imageUrl && (
          <img
            src={product.imageUrl}
            alt={product.name}
            loading="lazy"
            className="product-card__image"
          />
        )}
        {!product.imageUrl && (
          <span className="product-card__placeholder" aria-hidden="true">✦</span>
        )}
      </div>
      <div className="product-card__body">
        {isFreeShipping(product.shippingPrice) && (
          <FreeShippingBadge className="product-card__shipping-badge" />
        )}
        <h3 className="product-card__title">{product.name}</h3>
        {product.brand && <p className="product-card__brand">{product.brand}</p>}
        <div className="product-card__footer">
          <div className="product-card__pricing">
            <span className="product-card__price">{formatIndianCurrency(price)}</span>
            {hasDiscount && (
              <span className="product-card__mrp">{formatIndianCurrency(mrp)}</span>
            )}
          </div>
          {product.stock !== undefined && (
            <span className="product-card__stock">
              {product.stock <= 0 ? 'Out of stock' : `${product.stock} in stock`}
            </span>
          )}
          {onAddToCart && (
            <button
              type="button"
              className="product-card__add"
              aria-label={product.stock !== undefined && Number(product.stock) <= 0
                ? `${product.name} is out of stock`
                : isAdded
                  ? `${product.name} added to cart`
                  : `Add ${product.name} to cart`}
              title={isAdded ? 'Added to cart' : 'Add to cart'}
              disabled={isAdding || (product.stock !== undefined && Number(product.stock) <= 0)}
              onClick={async () => {
                setIsAdding(true)
                try {
                  await onAddToCart(product)
                  setIsAdded(true)
                  showToast('success', `${product.name} added to cart.`)
                } catch (addError) {
                  showToast(
                    'error',
                    addError instanceof Error ? addError.message : 'Unable to add this product to your cart.',
                  )
                } finally {
                  setIsAdding(false)
                }
              }}
            >
              {isAdded ? (
                <span className="product-card__add-icon" aria-hidden="true">✓</span>
              ) : (
                <svg
                  className="product-card__add-icon"
                  aria-hidden="true"
                  viewBox="0 0 20 20"
                  fill="none"
                >
                  <path d="M10 4v12M4 10h12" />
                </svg>
              )}
            </button>
          )}
        </div>
      </div>
    </article>
  )
}
