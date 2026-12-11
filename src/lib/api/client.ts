import { ApiClientError, ErrorResponse, RequestOptions } from './types'
import { authRequiredEvent, clearSession, getAccessToken } from '../auth/session'

const API_BASE_URL = '/api/v1'
const publicAuthEndpoints = new Set([
  '/auth/login',
  '/auth/register',
  '/auth/verify-otp',
  '/auth/request-password-reset',
  '/auth/reset-password',
])

function handleUnauthorized(endpoint: string): void {
  const endpointPath = endpoint.split('?')[0]
  if (publicAuthEndpoints.has(endpointPath)) {
    return
  }

  clearSession()
  if (window.location.pathname === '/login') {
    return
  }

  const returnTo = `${window.location.pathname}${window.location.search}${window.location.hash}`
  window.dispatchEvent(new CustomEvent(authRequiredEvent, { detail: { returnTo } }))
}

/**
 * Parse error response according to API contract
 */
function parseErrorResponse(response: Response, body: unknown): ApiClientError {
  if (body && typeof body === 'object' && 'error' in body) {
    const errorBody = body as ErrorResponse
    const { code, message, correlationId } = errorBody.error
    return new ApiClientError(code, message, correlationId)
  }

  // Fallback for malformed errors
  const correlationId = response.headers.get('X-Correlation-ID') || 'unknown'
  return new ApiClientError('UNKNOWN_ERROR', `HTTP ${response.status}: ${response.statusText}`, correlationId)
}

/**
 * Make an API request with error handling and correlation tracking
 */
export async function apiRequest<T>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  const { idempotencyKey, skipErrorParsing, ...fetchOptions } = options

  // Build headers
  const headers = new Headers(fetchOptions.headers || {})
  const isMultipart = typeof FormData !== 'undefined' && fetchOptions.body instanceof FormData
  if (isMultipart) {
    headers.delete('Content-Type')
  } else {
    headers.set('Content-Type', 'application/json')
  }

  const accessToken = getAccessToken()
  if (accessToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${accessToken}`)
  }

  if (idempotencyKey) {
    headers.set('Idempotency-Key', idempotencyKey)
  }

  const url = `${API_BASE_URL}${endpoint}`

  try {
    const response = await fetch(url, {
      ...fetchOptions,
      headers,
    })

    let body: unknown
    try {
      body = await response.json()
    } catch {
      body = null
    }

    // Handle non-2xx responses
    if (!response.ok) {
      if (response.status === 401) {
        handleUnauthorized(endpoint)
      }

      if (!skipErrorParsing) {
        throw parseErrorResponse(response, body)
      }
      throw new Error(`HTTP ${response.status}`)
    }

    // Return parsed response
    return body as T
  } catch (error) {
    // Re-throw API client errors as-is
    if (error instanceof ApiClientError) {
      throw error
    }

    // Network or other errors
    throw new ApiClientError(
      'NETWORK_ERROR',
      error instanceof Error ? error.message : 'Network request failed',
      'unknown'
    )
  }
}

/**
 * GET request helper
 */
export async function apiGet<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  return apiRequest<T>(endpoint, { ...options, method: 'GET' })
}

/**
 * POST request helper
 */
export async function apiPost<T>(
  endpoint: string,
  body?: unknown,
  options: RequestOptions = {}
): Promise<T> {
  return apiRequest<T>(endpoint, {
    ...options,
    method: 'POST',
    body:
      typeof FormData !== 'undefined' && body instanceof FormData
        ? body
        : body
          ? JSON.stringify(body)
          : undefined,
  })
}

/**
 * PATCH request helper
 */
export async function apiPatch<T>(
  endpoint: string,
  body?: unknown,
  options: RequestOptions = {}
): Promise<T> {
  return apiRequest<T>(endpoint, {
    ...options,
    method: 'PATCH',
    body: body ? JSON.stringify(body) : undefined,
  })
}

/**
 * PUT request helper
 */
export async function apiPut<T>(
  endpoint: string,
  body?: unknown,
  options: RequestOptions = {}
): Promise<T> {
  return apiRequest<T>(endpoint, {
    ...options,
    method: 'PUT',
    body:
      typeof FormData !== 'undefined' && body instanceof FormData
        ? body
        : body
          ? JSON.stringify(body)
          : undefined,
  })
}

/**
 * DELETE request helper
 */
export async function apiDelete<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  return apiRequest<T>(endpoint, { ...options, method: 'DELETE' })
}

export { ApiClientError }
