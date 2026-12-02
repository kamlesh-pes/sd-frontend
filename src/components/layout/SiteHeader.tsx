import { useEffect, useState } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { useCustomerCart } from '../../hooks/useCustomerCart'
import { hasAdminRole } from '../../lib/auth/session'
import './SiteHeader.css'

export function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false)
  const { user, isAuthenticated, logout } = useAuth()
  const isAdmin = hasAdminRole(user)
  const { itemCount, refreshServerCart } = useCustomerCart(isAuthenticated, isAdmin)

  useEffect(() => {
    const refreshCart = () => {
      if (isAuthenticated && !isAdmin) {
        void refreshServerCart()
      }
    }
    window.addEventListener('sahastra-cart-changed', refreshCart)
    return () => window.removeEventListener('sahastra-cart-changed', refreshCart)
  }, [isAuthenticated, isAdmin, refreshServerCart])

  const openSearch = () => {
    if (window.location.pathname !== '/') {
      window.location.href = '/?focusSearch=1'
      return
    }
    window.dispatchEvent(new CustomEvent('sahastra-focus-search'))
  }

  return (
    <header className="site-header">
      <div className="site-header__nav">
        <a href="/" aria-label="Sahastra Digital home" className="site-header__brand">
          <div className="site-header__logo-container">
            <img src="/assets/logo.png" alt="Sahastra Digital logo" className="site-header__logo" />
            <div className="site-header__brand-text">
              <h1>SAHASTRA</h1>
              <h2>DIGITAL</h2>
            </div>
          </div>
        </a>

        <nav aria-label="Primary" className="site-header__links">
          <a href="/#categories">Categories</a>
          <a href="/#products">Shop</a>
          <a href="/#why">Why Us</a>
          <a href="/#contact">Contact</a>
        </nav>

        <div className="site-header__actions">
          <button
            type="button"
            className="site-header__icon-button"
            aria-label="Search"
            onClick={openSearch}
          >
            <span aria-hidden="true">🔍</span>
          </button>

          {!isAdmin && (
            <a
              href="/cart"
              aria-label={`Cart: ${itemCount} items`}
              aria-live="polite"
              className="site-header__icon-button"
            >
              <span aria-hidden="true">🛒</span>
              {itemCount > 0 && (
                <span className="site-header__badge">
                  {itemCount}
                </span>
              )}
            </a>
          )}

          {isAuthenticated ? (
            <button
              type="button"
              className="site-header__auth-button site-header__auth-button--signed-in"
              onClick={() => void logout()}
            >
              Log out
            </button>
          ) : (
            <a
              href="/login?returnTo=%2F"
              className="site-header__auth-button"
            >
              Log in
            </a>
          )}

          <a
            href="/#products"
            className="site-header__shop-button app-button-primary"
          >
            Shop now
          </a>

          <button
            type="button"
            className="site-header__menu-toggle"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span aria-hidden="true">{menuOpen ? '×' : '☰'}</span>
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav aria-label="Mobile primary" className="site-header__mobile-links">
          <a href="/#categories" onClick={() => setMenuOpen(false)}>Categories</a>
          <a href="/#products" onClick={() => setMenuOpen(false)}>Shop</a>
          <a href="/#why" onClick={() => setMenuOpen(false)}>Why Us</a>
          <a href="/#contact" onClick={() => setMenuOpen(false)}>Contact</a>
          {isAuthenticated ? (
            <button type="button" onClick={() => void logout()}>
              Log out
            </button>
          ) : null}
        </nav>
      )}
    </header>
  )
}

export default SiteHeader
