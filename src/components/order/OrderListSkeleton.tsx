import Skeleton from '../ui/Skeleton'

interface OrderListSkeletonProps {
  label: string
  count?: number
}

export default function OrderListSkeleton({ label, count = 3 }: OrderListSkeletonProps) {
  return (
    <div role="status" aria-label={label} className="space-y-4">
      {Array.from({ length: count }, (_, index) => (
        <article key={index} aria-hidden="true" className="product-card space-y-4 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-2">
              <Skeleton height="h-4" width="w-28" />
              <Skeleton height="h-3" width="w-40" />
            </div>
            <div className="flex items-center gap-3">
              <Skeleton height="h-6" width="w-24" />
              <Skeleton height="h-6" width="w-20" />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Skeleton height="h-16" width="w-16" />
            <div className="flex-1 space-y-2">
              <Skeleton height="h-4" width="w-2/3" />
              <Skeleton height="h-3" width="w-1/3" />
            </div>
          </div>
        </article>
      ))}
    </div>
  )
}
