import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import ProductManagementPage from '../pages/admin/products/ProductManagementPage'
import ToastViewport from '../components/ui/Toast'
import { server } from '../test/server'

describe('Admin product management integration', () => {
  it('loads products and shows the admin inventory', async () => {
    render(<><ToastViewport /><ProductManagementPage /></>)

    await waitFor(() => {
      expect(screen.getByText('Laptop Pro')).toBeInTheDocument()
    })

    expect(screen.getByRole('button', { name: /add product/i })).toBeInTheDocument()
  })

  it('opens the create product form', async () => {
    render(<><ToastViewport /><ProductManagementPage /></>)

    await userEvent.click(screen.getByRole('button', { name: /add product/i }))

    expect(screen.getByRole('heading', { name: /create product/i })).toBeInTheDocument()
    expect(await screen.findByRole('option', { name: 'Electronics' })).toBeTruthy()
    expect(screen.getByRole('option', { name: 'Acme' })).toBeTruthy()
  })

  it('creates category and brand entries for the product selectors', async () => {
    const user = userEvent.setup()
    const categories = [{ id: 'cat-electronics', name: 'Electronics', slug: 'electronics' }]
    const brands = [{ id: 'brand-acme', name: 'Acme', slug: 'acme' }]
    server.use(
      http.get('/api/v1/admin/catalog/categories', () =>
        HttpResponse.json({ success: true, data: categories })
      ),
      http.get('/api/v1/admin/catalog/brands', () =>
        HttpResponse.json({ success: true, data: brands })
      ),
      http.post('/api/v1/admin/catalog/categories', async ({ request }) => {
        const item = { id: 'cat-home', ...(await request.json() as { name: string; slug: string }) }
        categories.push(item)
        return HttpResponse.json({ success: true, data: item }, { status: 201 })
      }),
      http.post('/api/v1/admin/catalog/brands', async ({ request }) => {
        const item = { id: 'brand-example', ...(await request.json() as { name: string; slug: string }) }
        brands.push(item)
        return HttpResponse.json({ success: true, data: item }, { status: 201 })
      })
    )

    render(<><ToastViewport /><ProductManagementPage /></>)

    expect(screen.queryByLabelText(/Category name/)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/Brand name/)).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Add category' }))
    expect(screen.getByRole('dialog', { name: 'Add category' })).toBeInTheDocument()
    await user.type(await screen.findByLabelText(/Category name/), 'Home')
    await user.type(screen.getByLabelText(/Slug/, { selector: 'input#new-category-slug' }), 'home')
    await user.click(screen.getByRole('button', { name: 'Create category' }))
    expect(await screen.findByText('Category created.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Add brand' }))
    await user.type(await screen.findByLabelText(/Brand name/), 'Example Brand')
    await user.type(screen.getByLabelText(/Slug/, { selector: 'input#new-brand-slug' }), 'example-brand')
    await user.click(screen.getByRole('button', { name: 'Create brand' }))
    expect(await screen.findByText('Brand created.')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /add product/i }))
    expect(await screen.findByRole('option', { name: 'Home' })).toBeTruthy()
    expect(screen.getByRole('option', { name: 'Example Brand' })).toBeTruthy()
    await user.selectOptions(screen.getByLabelText(/Category/), screen.getByRole('option', { name: 'Home' }))
    await user.selectOptions(screen.getByLabelText(/Brand/), screen.getByRole('option', { name: 'Example Brand' }))
    expect((screen.getByLabelText(/Category/) as HTMLSelectElement).value).toBe('cat-home')
    expect((screen.getByLabelText(/Brand/) as HTMLSelectElement).value).toBe('brand-example')
  })
})
