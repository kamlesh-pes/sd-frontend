import { useState, type ReactNode } from 'react'
import { useAuth } from '../../hooks/useAuth'
import '../../components/layout/SiteHeader.css'
import './AdminLayout.css'

export interface AdminLayoutProps {
  title: string
  children: ReactNode
  actions?: ReactNode
  statusMessage?: string
}

export function AdminLayout({ title, children, actions, statusMessage }: AdminLayoutProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const { user, isAuthenticated, logout } = useAuth()

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="site-header admin-site-header">
        <div className="site-header__nav admin-site-header__nav">
          <a href="/admin" aria-label="Sahastra Digital admin home" className="site-header__brand">
            <div className="site-header__logo-container">
              <img src="/assets/logo.png" alt="Sahastra Digital logo" className="site-header__logo" />
              <div className="site-header__brand-text admin-site-header__brand-text">
                <span className="admin-site-header__brand-name">SAHASTRA</span>
                <span className="admin-site-header__brand-sub">DIGITAL <span>ADMIN</span></span>
              </div>
            </div>
          </a>

          <nav aria-label="Admin navigation" className="site-header__links admin-site-header__links">
            <a href="/admin">Dashboard</a>
            <a href="/admin/products">Products</a>
            <a href="/admin/orders">Orders</a>
            <a href="/admin/reports">Reports</a>
          </nav>

          <div className="site-header__actions admin-site-header__actions">
            {isAuthenticated && (
              <span className="admin-site-header__email">{user?.email ?? 'Signed in'}</span>
            )}
            {isAuthenticated ? (
              <button
                type="button"
                className="site-header__auth-button admin-site-header__auth-button"
                onClick={() => void logout()}
              >
                Log out
              </button>
            ) : (
              <a
                className="site-header__auth-button admin-site-header__auth-button"
                href={`/login?returnTo=${encodeURIComponent(window.location.pathname)}`}
              >
                Log in
              </a>
            )}
            <button
              type="button"
              className="site-header__menu-toggle admin-site-header__menu-toggle"
              aria-label={menuOpen ? 'Close admin menu' : 'Open admin menu'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              <span aria-hidden="true">{menuOpen ? '×' : '☰'}</span>
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav aria-label="Mobile admin navigation" className="site-header__mobile-links">
            <a href="/admin" onClick={() => setMenuOpen(false)}>Dashboard</a>
            <a href="/admin/products" onClick={() => setMenuOpen(false)}>Products</a>
            <a href="/admin/orders" onClick={() => setMenuOpen(false)}>Orders</a>
            <a href="/admin/reports" onClick={() => setMenuOpen(false)}>Reports</a>
            {isAuthenticated && <span className="admin-site-header__mobile-email">{user?.email ?? 'Signed in'}</span>}
            {isAuthenticated ? (
              <button type="button" onClick={() => void logout()}>Log out</button>
            ) : (
              <a href={`/login?returnTo=${encodeURIComponent(window.location.pathname)}`}>Log in</a>
            )}
          </nav>
        )}
        {statusMessage && (
          <div className="admin-site-header__progress" role="status">
            <span className="sr-only">{statusMessage}</span>
            <span aria-hidden="true" />
          </div>
        )}
      </header>

      <main className="mx-auto max-w-7xl cursor-default px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-5 flex items-center justify-between gap-4">
          <h1 className="min-w-0 text-2xl font-bold text-foreground">{title}</h1>
          {actions && <div className="shrink-0">{actions}</div>}
        </div>
        {children}
      </main>
    </div>
  )
}

export default AdminLayout
