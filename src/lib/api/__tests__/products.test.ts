import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { listAdminProducts } from '../admin/products'
import { fetchProduct, fetchProducts, searchProducts } from '../products'
import { server } from '../../../test/server'

describe('product API response handling', () => {
  it('loads a product by ID and normalizes its image URL', async () => {
    server.use(
      http.get('/api/v1/products/p-4', () =>
        HttpResponse.json({
          success: true,
          data: {
            id: 'p-4',
            name: 'Duracell Batteries',
            images: { thumbnail: '/media/products/batteries-thumb.webp' },
          },
        })
      )
    )

    await expect(fetchProduct('p-4')).resolves.toMatchObject({
      id: 'p-4',
      name: 'Duracell Batteries',
      imageUrl: '/media/products/batteries-thumb.webp',
    })
  })

  it('reads products from the backend data envelope and Spring page payload', async () => {
    server.use(
      http.get('/api/v1/products', () =>
        HttpResponse.json({
          success: true,
          data: {
            totalElements: 1,
            totalPages: 1,
            size: 20,
            content: [{ id: 'p-1', name: 'Backend Laptop' }],
            number: 0,
          },
        })
      )
    )

    await expect(fetchProducts()).resolves.toMatchObject({
      items: [{ id: 'p-1', name: 'Backend Laptop' }],
      page: 0,
      size: 20,
      total: 1,
      totalPages: 1,
    })
  })

  it('normalizes backend product card fields and keeps relative media paths', async () => {
    server.use(
      http.get('/api/v1/products', () =>
        HttpResponse.json({
          success: true,
          data: {
            totalElements: 1,
            totalPages: 1,
            size: 20,
            content: [
              {
                id: 'p-3',
                name: 'Mac book pro',
                categoryName: 'electronics',
                brandName: 'Apple',
                basePrice: 120000,
                effectivePrice: 117600,
                images: {
                  primary: '/media/products/product-1200.webp',
                  thumbnail: '/media/products/product-400.webp',
                },
              },
            ],
            number: 0,
          },
        })
      )
    )

    await expect(fetchProducts()).resolves.toMatchObject({
      items: [
        {
          category: 'electronics',
          brand: 'Apple',
          price: 117600,
          imageUrl: '/media/products/product-400.webp',
        },
      ],
    })
  })

  it('applies the selected category to search requests and returned results', async () => {
    let requestCategory: string | null = null
    server.use(
      http.get('/api/v1/search', ({ request }) => {
        requestCategory = new URL(request.url).searchParams.get('category')
        return HttpResponse.json({
          items: [
            { id: 'p-1', name: 'Laptop', categoryName: 'Electronics' },
            { id: 'p-2', name: 'Mouse', categoryName: 'Accessories' },
          ],
        })
      })
    )

    await expect(searchProducts({ query: 'device', category: 'electronics' })).resolves.toMatchObject({
      items: [{ id: 'p-1', name: 'Laptop', category: 'Electronics' }],
    })
    expect(requestCategory).toBe('electronics')
  })

  it('reads admin products from the backend data envelope', async () => {
    server.use(
      http.get('/api/v1/admin/products', () =>
        HttpResponse.json({
          success: true,
          data: {
            totalElements: 1,
            totalPages: 1,
            size: 20,
            content: [{
              id: 'p-2',
              name: 'Admin Laptop',
              brandName: 'Acme',
              categoryName: 'Electronics',
              images: { thumbnail: '/media/products/admin-laptop.webp' },
            }],
            number: 0,
          },
        })
      )
    )

    await expect(listAdminProducts()).resolves.toMatchObject({
      items: [{
        id: 'p-2',
        name: 'Admin Laptop',
        brand: 'Acme',
        category: 'Electronics',
        imageUrl: '/media/products/admin-laptop.webp',
      }],
      total: 1,
    })
  })

  it('sends inventory search with the requested server page', async () => {
    let requestedUrl: URL | null = null
    server.use(
      http.get('/api/v1/admin/products', ({ request }) => {
        requestedUrl = new URL(request.url)
        return HttpResponse.json({
          data: {
            totalElements: 1,
            totalPages: 1,
            size: 20,
            content: [{ id: 'p-1', name: 'Wireless Mouse' }],
            number: 1,
          },
        })
      })
    )

    await expect(listAdminProducts({ page: 1, size: 30, query: '  Mouse  ', active: false })).resolves.toMatchObject({
      items: [{ id: 'p-1', name: 'Wireless Mouse' }],
      page: 1,
    })
    expect(requestedUrl?.searchParams.get('query')).toBe('Mouse')
    expect(requestedUrl?.searchParams.get('page')).toBe('1')
    expect(requestedUrl?.searchParams.get('size')).toBe('30')
    expect(requestedUrl?.searchParams.get('active')).toBe('false')
  })
})
