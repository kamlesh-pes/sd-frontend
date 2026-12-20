import type { ReactNode } from 'react'
import { orderStatusStyles } from './orderStatusStyles'

const oneDayInMilliseconds = 24 * 60 * 60 * 1000

interface OrderStatusBadgeProps {
  status: string
  createdAt?: string
  children?: ReactNode
}

export default function OrderStatusBadge({ status, createdAt, children }: OrderStatusBadgeProps) {
  const normalizedStatus = status.trim().replace(/[\s-]+/g, '_').toUpperCase()
  const createdAtMilliseconds = createdAt ? Date.parse(createdAt) : Number.NaN
  const isOverduePending =
    normalizedStatus === 'PENDING'
    && Number.isFinite(createdAtMilliseconds)
    && Date.now() - createdAtMilliseconds > oneDayInMilliseconds

  return (
    <span
      className={`cursor-default rounded-full px-2 py-1 text-xs font-medium ${
        isOverduePending
          ? orderStatusStyles.CANCELLED.badgeClassName
          : orderStatusStyles[normalizedStatus]?.badgeClassName ?? 'bg-muted text-foreground'
      }`}
    >
      {isOverduePending ? 'Pending > 1 Day' : children ?? status}
    </span>
  )
}
