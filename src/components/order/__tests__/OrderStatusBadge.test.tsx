import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import OrderStatusBadge from '../OrderStatusBadge'
import OrderListSkeleton from '../OrderListSkeleton'

describe('OrderStatusBadge', () => {
  it.each([
    ['PENDING', 'bg-[#FEF3C7]', 'text-[#92400E]'],
    ['CONFIRMED', 'bg-[#DBEAFE]', 'text-[#1D4ED8]'],
    ['PACKED', 'bg-[#EDE9FE]', 'text-[#6D28D9]'],
    ['OUT_FOR_DELIVERY', 'bg-[#CFFAFE]', 'text-[#0E7490]'],
    ['DELIVERED', 'bg-[#DCFCE7]', 'text-[#15803D]'],
  ])('uses the status colors for %s', (status, backgroundClass, textClass) => {
    render(<OrderStatusBadge status={status}>{status}</OrderStatusBadge>)

    const badge = screen.getByText(status)
    expect(badge.classList.contains(backgroundClass)).toBe(true)
    expect(badge.classList.contains(textClass)).toBe(true)
  })

  it('highlights pending orders older than one day without changing fresh pending orders', () => {
    const oldCreatedAt = new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString()
    const recentCreatedAt = new Date(Date.now() - 23 * 60 * 60 * 1000).toISOString()
    const { rerender } = render(<OrderStatusBadge status="PENDING" createdAt={oldCreatedAt} />)

    const overdueBadge = screen.getByText('Pending > 1 Day')
    expect(overdueBadge.classList.contains('bg-[#FEE2E2]')).toBe(true)
    expect(overdueBadge.classList.contains('text-[#B91C1C]')).toBe(true)

    rerender(<OrderStatusBadge status="PENDING" createdAt={recentCreatedAt} />)
    const pendingBadge = screen.getByText('PENDING')
    expect(pendingBadge.classList.contains('bg-[#FEF3C7]')).toBe(true)
    expect(pendingBadge.classList.contains('text-[#92400E]')).toBe(true)
  })

  it('uses the shared skeleton layout with an accessible loading label', () => {
    render(<OrderListSkeleton label="Loading your orders" count={2} />)

    expect(screen.getByRole('status', { name: 'Loading your orders' }).getAttribute('aria-label'))
      .toBe('Loading your orders')
    expect(document.querySelectorAll('article[aria-hidden="true"]')).toHaveLength(2)
  })
})
