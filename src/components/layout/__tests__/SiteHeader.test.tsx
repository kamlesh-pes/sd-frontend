import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearSession, saveSession } from '../../../lib/auth/session'
import { useAppStore } from '../../../state/store'
import SiteHeader from '../SiteHeader'

vi.mock('../../../hooks/useCustomerCart', () => ({
  useCustomerCart: () => ({ itemCount: 0, refreshServerCart: () => Promise.resolve() }),
}))

describe('SiteHeader', () => {
  beforeEach(() => {
    clearSession()
    useAppStore.getState().resetFilters()
    window.history.replaceState({}, '', '/')
  })

  afterEach(() => {
    cleanup()
    clearSession()
    useAppStore.getState().resetFilters()
    window.history.replaceState({}, '', '/')
  })

  it('shows a login link in the header for signed-out visitors', () => {
    render(<SiteHeader />)

    expect(screen.queryByText('Shop now')).not.toBeInTheDocument()
    expect(screen.queryByRole('img', { name: /account profile/i })).not.toBeInTheDocument()
    const primaryNav = within(screen.getByRole('navigation', { name: 'Primary' }))
    expect(primaryNav.queryByRole('link', { name: 'Categories' })).not.toBeInTheDocument()
    expect(primaryNav.queryByRole('link', { name: 'Shop' })).not.toBeInTheDocument()
    expect(primaryNav.queryByRole('link', { name: 'Why Us' })).not.toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Search products' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute(
      'href',
      '/login?returnTo=%2F'
    )
    expect(primaryNav.getByRole('link', { name: 'Contact' }))
      .toHaveAttribute('href', '/#contact')
  })

  it('updates the shared product search and routes to products when submitted elsewhere', async () => {
    window.history.replaceState({}, '', '/cart')
    const user = userEvent.setup()
    render(<SiteHeader />)

    await user.type(screen.getByRole('textbox', { name: 'Search products' }), 'keyboard')
    expect(useAppStore.getState().searchQuery).toBe('keyboard')

    await user.click(screen.getByRole('button', { name: 'Submit product search' }))

    expect(window.location.pathname).toBe('/')
    expect(useAppStore.getState().searchQuery).toBe('keyboard')
  })

  it('shows an Orders link in the desktop and mobile nav for signed-in customers', async () => {
    saveSession({
      accessToken: 'test-access-token',
      user: { id: 'user-1', role: 'ROLE_CUSTOMER', username: 'kamlesh' },
    })
    const user = userEvent.setup()
    render(<SiteHeader />)

    expect(screen.getByRole('img', { name: 'Account profile: KA' })).toHaveTextContent('KA')
    expect(screen.queryByText('Shop now')).not.toBeInTheDocument()
    const primaryNav = within(screen.getByRole('navigation', { name: 'Primary' }))
    expect(primaryNav.getByRole('link', { name: 'Orders' })).toHaveAttribute('href', '/orders')
    expect(primaryNav.queryByRole('link', { name: 'Contact' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Open menu' }))
    const mobileNav = within(screen.getByRole('navigation', { name: 'Mobile primary' }))
    expect(mobileNav.queryByRole('link', { name: 'Categories' })).not.toBeInTheDocument()
    expect(mobileNav.queryByRole('link', { name: 'Shop' })).not.toBeInTheDocument()
    expect(mobileNav.queryByRole('link', { name: 'Why Us' })).not.toBeInTheDocument()
    expect(mobileNav.getByRole('link', { name: 'Orders' })).toHaveAttribute('href', '/orders')
    expect(mobileNav.queryByRole('link', { name: 'Contact' })).not.toBeInTheDocument()
  })

  it('routes signed-in admins to admin orders', () => {
    saveSession({
      accessToken: 'test-access-token',
      user: { id: 'admin-1', role: 'ROLE_ADMIN' },
    })
    render(<SiteHeader />)

    expect(within(screen.getByRole('navigation', { name: 'Primary' })).getByRole('link', { name: 'Orders' }))
      .toHaveAttribute('href', '/admin/orders')
  })
})
