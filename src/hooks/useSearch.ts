import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchProducts, ProductPageResponse, searchProducts } from '../lib/api/products'

const MIN_SEARCH_LENGTH = 3
const DEFAULT_SEARCH_DEBOUNCE_MS = 500

export interface UseSearchOptions {
  query: string
  category?: string
  page?: number
  size?: number
  debounceMs?: number
}

export function useSearch({
  query,
  category = 'all',
  page = 0,
  size = 20,
  debounceMs = DEFAULT_SEARCH_DEBOUNCE_MS,
}: UseSearchOptions) {
  const normalizedQuery = query.trim()
  const [debouncedQuery, setDebouncedQuery] = useState(normalizedQuery)
  const activeQuery =
    normalizedQuery.length >= MIN_SEARCH_LENGTH && debouncedQuery.length >= MIN_SEARCH_LENGTH
      ? debouncedQuery
      : ''

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setDebouncedQuery(normalizedQuery)
    }, debounceMs)

    return () => window.clearTimeout(timeout)
  }, [normalizedQuery, debounceMs])

  const result = useQuery<ProductPageResponse>({
    queryKey: ['products', { query: activeQuery, category, page, size }],
    queryFn: async () => {
      if (!activeQuery) {
        return fetchProducts({ category, page, size })
      }

      return searchProducts({ query: activeQuery, category, page, size })
    },
    staleTime: 30_000,
  })

  return {
    products: result.data?.items ?? [],
    totalPages: result.data?.totalPages ?? 1,
    page: result.data?.page ?? page,
    isLoading: result.isLoading,
    isError: result.isError,
    error: result.error,
  }
}
