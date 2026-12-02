import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { clearSession } from '../../../lib/auth/session'
import SiteHeader from '../SiteHeader'

describe('SiteHeader', () => {
  beforeEach(() => {
    clearSession()
  })

  afterEach(() => {
    cleanup()
    clearSession()
  })

  it('shows a login link in the header for signed-out visitors', () => {
    render(<SiteHeader />)

    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute(
      'href',
      '/login?returnTo=%2F'
    )
  })
})
