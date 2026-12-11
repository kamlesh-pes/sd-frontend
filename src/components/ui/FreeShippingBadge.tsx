interface FreeShippingBadgeProps {
  className?: string
}

export default function FreeShippingBadge({ className = '' }: FreeShippingBadgeProps) {
  return (
    <span className={`inline-flex rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800 ${className}`}>
      Free shipping
    </span>
  )
}
