import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import SiteFooter from '../SiteFooter'

describe('SiteFooter', () => {
  it('renders the brand, support links, and contact email', () => {
    render(<SiteFooter />)

    expect(screen.getByRole('contentinfo')).toHaveAttribute('id', 'contact')
    expect(screen.getByRole('img', { name: 'Sahastra Digital logo' })).toHaveAttribute('src', '/assets/logo.png')
    expect(screen.getByRole('heading', { name: 'Shop' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Contact us' })).toHaveAttribute('href', 'mailto:info@sahastradigital.com')
    expect(screen.getAllByRole('link', { name: 'info@sahastradigital.com' })).toHaveLength(2)
  })
})
