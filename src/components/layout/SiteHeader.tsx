import { useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { useCustomerCart } from '../../hooks/useCustomerCart'
import { hasAdminRole } from '../../lib/auth/session'
import { useAppStore } from '../../state/store'
import './SiteHeader.css'

export function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false)
  const { user, isAuthenticated, logout } = useAuth()
  const { searchQuery, setSearchQuery } = useAppStore()
  const isAdmin = hasAdminRole(user)
  const ordersHref = isAdmin ? '/admin/orders' : '/orders'
  const profileName = [
    user?.username,
    user?.name,
    user?.firstName,
    typeof user?.email === 'string' ? user.email.split('@')[0] : null,
  ].find((value): value is string => typeof value === 'string' && value.trim().length > 0)?.trim() ?? ''
  const profileInitials = profileName.slice(0, 2).toUpperCase() || 'U'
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

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (window.location.pathname !== '/') {
      window.history.pushState({}, '', '/')
      window.dispatchEvent(new PopStateEvent('popstate'))
    }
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

        <form role="search" className="site-header__search" onSubmit={submitSearch}>
          <input
            type="text"
            aria-label="Search products"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search products"
            className="site-header__search-input"
          />
          <button type="submit" className="site-header__search-button" aria-label="Submit product search">
            <span aria-hidden="true">🔍</span>
          </button>
        </form>

        <nav aria-label="Primary" className="site-header__links">
          {isAuthenticated ? <a href={ordersHref}>Orders</a> : <a href="/#contact">Contact</a>}
        </nav>

        <div className="site-header__actions">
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

          {isAuthenticated && (
            <span
              className="site-header__user-avatar"
              role="img"
              aria-label={`Account profile: ${profileInitials}`}
            >
              {profileInitials}
            </span>
          )}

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
          {isAuthenticated ? (
            <a href={ordersHref} onClick={() => setMenuOpen(false)}>Orders</a>
          ) : (
            <a href="/#contact" onClick={() => setMenuOpen(false)}>Contact</a>
          )}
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
