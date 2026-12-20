import React, { useEffect, useState } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import ProductsPage from './pages/ProductsPage'
import { adminRoutes } from './pages/admin'
import AdminAccessGate from './pages/admin/AdminAccessGate'
import LoginPage from './pages/LoginPage'
import CartPage from './pages/CartPage'
import CheckoutPage from './pages/CheckoutPage'
import OrdersPage from './pages/OrdersPage'
import { queryClient } from './lib/queryClient'
import { authRequiredEvent, authSessionChangeEvent, getSession, hasAdminRole } from './lib/auth/session'
import SiteHeader from './components/layout/SiteHeader'
import SiteFooter from './components/layout/SiteFooter'
import ToastViewport from './components/ui/Toast'

export default function App() {
  const [pathname, setPathname] = useState(() => window.location.pathname.replace(/\/+$/, '') || '/')
  const [, setAuthRevision] = useState(0)

  useEffect(() => {
    const updatePathname = () => setPathname(window.location.pathname.replace(/\/+$/, '') || '/')
    window.addEventListener('popstate', updatePathname)
    const updateAuth = () => setAuthRevision((revision) => revision + 1)
    const handleAuthRequired = (event: Event) => {
      const detail = (event as CustomEvent<{ returnTo?: unknown }>).detail
      const requestedPath = typeof detail?.returnTo === 'string' ? detail.returnTo : '/'
      const returnTo =
        requestedPath.startsWith('/')
        && !requestedPath.startsWith('//')
        && !requestedPath.includes('\\')
        && !requestedPath.startsWith('/login')
          ? requestedPath
          : '/'
      const query = new URLSearchParams({ returnTo })
      const loginPath = `/login?${query.toString()}`
      window.history.replaceState({}, '', loginPath)
      setPathname('/login')
    }

    window.addEventListener(authSessionChangeEvent, updateAuth)
    window.addEventListener(authRequiredEvent, handleAuthRequired)
    return () => {
      window.removeEventListener('popstate', updatePathname)
      window.removeEventListener(authSessionChangeEvent, updateAuth)
      window.removeEventListener(authRequiredEvent, handleAuthRequired)
    }
  }, [])

  const navigate = (path: string, state: Record<string, unknown> = {}) => {
    window.history.pushState(state, '', path)
    setPathname(window.location.pathname.replace(/\/+$/, '') || '/')
  }

  const adminRoute = adminRoutes.find((route) => route.path === pathname)
  const session = getSession()

  return (
    <QueryClientProvider client={queryClient}>
      <ToastViewport />
      {!pathname.startsWith('/admin') && <SiteHeader />}
      {pathname === '/login' ? (
        <LoginPage
          returnPath={new URLSearchParams(window.location.search).get('returnTo')}
          onLoginSuccess={navigate}
        />
      ) : pathname === '/cart' ? (
        <CartPage />
      ) : pathname === '/checkout' ? (
        session.isAuthenticated && !hasAdminRole(session.user) ? (
          <CheckoutPage onOrderPlaced={() => navigate('/orders')} />
        ) : session.isAuthenticated ? (
          <main className="mx-auto max-w-4xl p-6">
            <h1 className="text-2xl font-bold text-foreground">Checkout unavailable</h1>
            <p className="mt-2 text-muted-foreground">Checkout is only available to customers.</p>
            <a className="mt-4 inline-block text-primary underline" href="/">Return to products</a>
          </main>
        ) : (
          <main className="mx-auto max-w-4xl p-6">
            <h1 className="text-2xl font-bold text-foreground">Sign in to checkout</h1>
            <p className="mt-2 text-muted-foreground">Your cart will be preserved when you sign in.</p>
            <a
              className="mt-4 inline-block text-primary underline"
              href="/login?returnTo=%2Fcheckout"
            >
              Log in to continue
            </a>
          </main>
        )
      ) : pathname === '/orders' ? (
        session.isAuthenticated && !hasAdminRole(session.user) ? (
          <OrdersPage showConfirmation={window.history.state?.orderPlaced === true} />
        ) : session.isAuthenticated ? (
          <main className="mx-auto max-w-4xl p-6">
            <h1 className="text-2xl font-bold text-foreground">Orders unavailable</h1>
            <p className="mt-2 text-muted-foreground">Order history is only available to customers.</p>
            <a className="mt-4 inline-block text-primary underline" href="/">Return to products</a>
          </main>
        ) : (
          <main className="mx-auto max-w-4xl p-6">
            <h1 className="text-2xl font-bold text-foreground">Sign in to view your orders</h1>
            <a
              className="mt-4 inline-block text-primary underline"
              href="/login?returnTo=%2Forders"
            >
              Log in to continue
            </a>
          </main>
        )
      ) : adminRoute ? (
        session.isAuthenticated ? (
          <AdminAccessGate key={session.accessToken}>{adminRoute.element}</AdminAccessGate>
        ) : (
          <main className="p-6">
            <a
              className="text-sm text-primary underline"
              href={`/login?returnTo=${encodeURIComponent(pathname)}`}
            >
              Log in to continue
            </a>
          </main>
        )
      ) : pathname === '/' ? (
        <ProductsPage />
      ) : (
        <main className="mx-auto max-w-6xl p-6">
          <h1 className="text-2xl font-bold text-foreground">Page not found</h1>
          <a className="mt-4 inline-block text-primary underline" href="/">
            Return to products
          </a>
        </main>
      )}
      {!pathname.startsWith('/admin') && <SiteFooter />}
    </QueryClientProvider>
  )
}