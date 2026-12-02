import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { createOrder } from '../orders'
import { server } from '../../../test/server'

describe('order API', () => {
  it('submits only the shipping address and sends the idempotency key as a header', async () => {
    let requestBody: unknown
    let idempotencyKey: string | null = null
    server.use(
      http.post('/api/v1/orders', async ({ request }) => {
        requestBody = await request.json()
        idempotencyKey = request.headers.get('Idempotency-Key')
        return HttpResponse.json({ data: { id: 'order-123' } }, { status: 201 })
      })
    )

    await createOrder({
      shippingAddress: '123 Example Street, Apartment 4',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560001',
      country: 'India',
    }, 'checkout-key')

    expect(requestBody).toEqual({
      shippingAddress: '123 Example Street, Apartment 4',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560001',
      country: 'India',
    })
    expect(idempotencyKey).toBe('checkout-key')
  })
})
