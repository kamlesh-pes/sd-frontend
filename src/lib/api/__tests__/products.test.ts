import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { listAdminProducts, listAllAdminProducts } from '../admin/products'
import { fetchProducts, searchProducts } from '../products'
import { server } from '../../../test/server'

describe('product API response handling', () => {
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

  it('loads all admin product pages for inventory search', async () => {
    const requestedPages: Array<[number, number]> = []
    server.use(
      http.get('/api/v1/admin/products', ({ request }) => {
        const url = new URL(request.url)
        const page = Number(url.searchParams.get('page') ?? 0)
        const size = Number(url.searchParams.get('size') ?? 20)
        requestedPages.push([page, size])
        return HttpResponse.json({
          data: {
            totalElements: 2,
            totalPages: 2,
            size,
            content: [{ id: `p-${page + 1}`, name: `Product ${page + 1}` }],
            number: page,
          },
        })
      })
    )

    await expect(listAllAdminProducts()).resolves.toMatchObject([
      { id: 'p-1', name: 'Product 1' },
      { id: 'p-2', name: 'Product 2' },
    ])
    expect(requestedPages).toEqual([[0, 100], [1, 100]])
  })
})
