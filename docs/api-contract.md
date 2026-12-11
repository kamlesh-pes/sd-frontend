# Backend API Contract v1

This reference documents the backend controller mappings supplied by the backend team. The detailed controller contract in this document takes precedence over the partial `docs/openapi.yaml` when they differ. Do not call endpoints listed as unimplemented until the backend adds controller mappings.

## Base URL

Local backend base URL:

`http://localhost:8080/api/v1`

All frontend requests use the `/api/v1` base path. Unless otherwise stated, request and response bodies use JSON. The backend rejects unknown JSON properties.

## Common conventions

### Authentication and authorization

Send an access token using `Authorization: Bearer <access-token>` for protected endpoints. Endpoints below are marked public when they do not require authentication. Admin endpoints require `ROLE_ADMIN`; other protected endpoints require an authenticated user.

Cart requests may include an optional `X-Guest-Session` header, but all cart routes currently require authentication. Guest cart access is unavailable unless backend security configuration changes.

### Success response

Most endpoints return an `ApiResponse` envelope:

```json
{
  "success": true,
  "data": {},
  "message": "Request completed",
  "correlationId": "request-correlation-id",
  "timestamp": 1791660000000
}
```

Fields that do not apply may be omitted. CSV exports and empty responses are documented separately.

### Error response

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable message",
    "correlationId": "request-correlation-id"
  }
}
```

Typical status codes:

- `400` — invalid input
- `401` — missing or invalid authentication
- `403` — insufficient permissions
- `404` — resource not found
- `422` — business-rule failure
- `429` — rate limit
- `500` — unexpected server error

Surface the error message to the user and retain the correlation ID for support/debugging. Treat backend validation and business rules as authoritative.

## Health

### `GET /health/ping`

- **Authentication:** Public
- **Request body:** None
- **Success:** `200`; service status in `data`.

### `GET /health/ready`

- **Authentication:** Public
- **Request body:** None
- **Success:** `200`; readiness information in `data`.

## Authentication

### `POST /auth/register`

- **Authentication:** Public
- **Request body:** `RegisterRequest`

```json
{
  "email": "customer@example.com",
  "firstName": "Jane",
  "lastName": "Doe",
  "password": "strong-password",
  "phone": "+15551234567"
}
```

`email`, `firstName`, `lastName`, and `password` are required. Names must be 2–100 characters; password must be 8–255 characters. `phone` is optional. Registration creates an inactive account and initiates email verification.

- **Success:** `201 Created`; user data in the standard envelope.

### `POST /auth/login`

- **Authentication:** Public
- **Request body:** `LoginRequest`

```json
{
  "email": "customer@example.com",
  "password": "strong-password"
}
```

Both fields are required; `email` must be a valid email address.

- **Success:** `200`; `data` contains `accessToken`, `refreshToken`, `tokenType`, `expiresIn` (seconds), and `user`.

### `POST /auth/refresh`

- **Authentication:** Public; supply the refresh token in the request body.
- **Request body:** `RefreshTokenRequest`

```json
{
  "refreshToken": "<refresh-token>"
}
```

- **Success:** `200`; refreshed authentication response in the standard envelope.

### `POST /auth/logout`

- **Authentication:** Required
- **Request body:** `RefreshTokenRequest`

```json
{
  "refreshToken": "<refresh-token-to-revoke>"
}
```

- **Success:** `200`; success envelope without `data`.

### `GET /auth/me`

- **Authentication:** Required
- **Request body:** None
- **Success:** `200`; current user data in the standard envelope.

### `POST /auth/verify-otp`

- **Authentication:** Public
- **Request body:** `OTPVerificationRequest`

Provide exactly one of `email` or `phone`, together with the required `code`:

```json
{
  "email": "customer@example.com",
  "code": "123456"
}
```

For phone verification:

```json
{
  "phone": "+15551234567",
  "code": "123456"
}
```

- **Success:** `200`; success envelope without `data`.

### `POST /auth/request-password-reset`

- **Authentication:** Public
- **Request body:** `PasswordResetRequest`

```json
{
  "email": "customer@example.com"
}
```

- **Success:** `200`; generic confirmation that does not disclose whether the account exists.

### `POST /auth/reset-password`

- **Authentication:** Public
- **Request body:** `PasswordResetConfirmRequest`

```json
{
  "email": "customer@example.com",
  "code": "123456",
  "newPassword": "new-strong-password"
}
```

All fields are required. `newPassword` must be 8–255 characters.

- **Success:** `200`; success envelope without `data`.

## Products and search

### `GET /products`

- **Authentication:** Public
- **Request body:** None
- **Query parameters:**
  - `category` (optional): category filter.
  - `brand` (optional): brand filter.
  - `page` (optional, default `0`): zero-based page index.
  - `size` (optional, default `20`): page size from 1 through 100.
- **Success:** `200`; page of active product data in the standard envelope.

### `GET /products/{id}`

- **Authentication:** Public
- **Path parameters:** `id` is the product UUID.
- **Request body:** None
- **Success:** `200`; product data in the standard envelope.

### `GET /search`

- **Authentication:** Required under the current security configuration.
- **Request body:** None
- **Query parameters:**
  - `query` (optional): text query.
  - `category`, `brand` (optional): filters.
  - `minPrice`, `maxPrice` (optional): price bounds.
  - `sortBy` (optional, default `relevance`): `relevance`, `price_asc`, `price_desc`, or `newest`.
  - `page` (optional, default `0`): zero-based page index.
  - `size` (optional, default `20`): page size from 1 through 100.
- **Success:** `200`; page of search results in the standard envelope.

**Implementation note:** Search currently applies pagination to the OpenSearch request, but does not yet apply the query, filters, or sort parameter.

### `GET /search/suggest`

- **Authentication:** Required under the current security configuration.
- **Request body:** None
- **Query parameters:** `q` (required, non-blank suggestion prefix); `limit` (optional, default `10`, range 1–100).
- **Success:** `200`; list of suggestion strings in the standard envelope.

**Implementation note:** Suggestion lookup is currently a placeholder and returns an empty list.

## Cart

All cart routes require authentication. They accept an optional `X-Guest-Session` header, but unauthenticated guest access is not enabled.

### `GET /cart`

- **Request body:** None
- **Headers:** `X-Guest-Session` (optional)
- **Success:** `200`; cart data in the standard envelope. Cart items include each product's `shippingPrice`. The cart also includes backend-calculated `subtotal`, `tax`, `shipping`, and `total` as decimal strings (two fractional digits):

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "productId": "8b2f071d-6cc5-4be4-a3cf-1af9326a0f44",
        "name": "Example Product",
        "quantity": 1,
        "unitPrice": "990.00",
        "shippingPrice": "9.99"
      }
    ],
    "subtotal": "990.00",
    "tax": "99.00",
    "shipping": "9.99",
    "total": "1098.99"
  }
}
```

All four totals are required, including `"0.00"` values; do not omit null/zero fields. `subtotal` excludes tax; `tax` is an additional amount. The backend calculates `shipping` and `total`, which already includes subtotal, tax, and shipping. Display these values without recalculating them. A product `shippingPrice` of `"0.00"` means that product ships free.

### `POST /cart/items`

- **Request body:** `CartItemRequest`

```json
{
  "productId": "8b2f071d-6cc5-4be4-a3cf-1af9326a0f44",
  "quantity": 2
}
```

`productId` is required. `quantity` defaults to `1` and must be at least `1`.

- **Headers:** `X-Guest-Session` (optional)
- **Success:** `200`; updated cart in the standard envelope.

### `PUT /cart/items/{productId}`

- **Path parameters:** `productId` is the product UUID.
- **Request body:**

```json
{
  "quantity": 3
}
```

`quantity` must be at least `1`; the product ID comes from the path.

- **Headers:** `X-Guest-Session` (optional)
- **Success:** `200`; updated cart in the standard envelope.

### `DELETE /cart/items/{productId}`

- **Path parameters:** `productId` is the product UUID.
- **Request body:** None
- **Headers:** `X-Guest-Session` (optional)
- **Success:** `200`; updated cart in the standard envelope.

## Orders

### `POST /orders`

- **Authentication:** Required
- **Headers:** `Idempotency-Key` is optional in the current controller; clients should provide a unique key for each order-creation attempt.
- **Request body:** `OrderRequest`

```json
{
  "shippingAddress": "123 Example Street, Apartment 4",
  "city": "Example City",
  "state": "CA",
  "postalCode": "90210",
  "country": "US"
}
```

`shippingAddress`, `city`, `postalCode`, and `country` are required. `state` is optional. Do not send prices, discounts, totals, stock values, order status, or user ownership; these are determined by the backend.
This request contract has no payment-method field; do not send one until a payment API contract is available.

- **Success:** `201 Created`; created order data in the standard envelope.
  The response includes backend-calculated `subtotal` (excluding tax), `tax`, `shipping`, and `total`. Clients display these values and never calculate or submit them.

### `GET /orders`

- **Authentication:** Required
- **Request body:** None
- **Query parameters:** `page` (optional, default `0`); `size` (optional, default `20`, range 1–100).
- **Success:** `200`; page of the authenticated customer's order summaries in the standard envelope. Each summary contains `id`, `status`, `total`, and `createdAt`; `cancelEligible` may be omitted. The frontend hides cancellation when it is omitted, and the backend remains authoritative for cancellation eligibility. The backend allows cancellation only within 24 hours and before shipment.

### `GET /orders/{id}`

- **Authentication:** Required
- **Path parameters:** `id` is the order UUID.
- **Request body:** None
- **Success:** `200`; full order data, including item snapshots and shipping details, in the standard envelope. Item snapshots include `productId`, `productName`, `sku`, `quantity`, `unitPrice`, and backend-calculated `lineTotal`. `cancelEligible` is calculated by the backend.
- **Failure:** `404` if the order does not exist or belongs to another customer.

### `POST /orders/{id}/cancel`

- **Authentication:** Required
- **Path parameters:** `id` is the order UUID.
- **Request body:** `CancelOrderRequest`

```json
{
  "reason": "Changed my mind"
}
```

`reason` is required and limited to 255 characters. The backend permits customer cancellation only within 24 hours of the server-recorded order creation time and before the order has shipped.

- **Success:** `200`; cancelled order in the standard envelope.
- **Failure:** `422` with `CANCELLATION_REQUIRES_SUPPORT_REVIEW` when the order is outside the cancellation window or has shipped.
- **Failure:** `404` if the order does not exist or belongs to another customer.

### `POST /orders/{id}/support-request`

- **Authentication:** Required
- **Path parameters:** `id` is the order UUID.
- **Request body:** `SupportRequestRequest`

```json
{
  "message": "Please help me with this order"
}
```

`message` is required and limited to 2,000 characters. Repeat submissions for the same order return the existing request. Submitting a support request does not change or cancel the order.

- **Success:** `200`; support request `id`, `orderId`, `message`, `status`, `createdAt`, and `updatedAt` in the standard envelope.
- **Failure:** `404` if the order does not exist or belongs to another customer.

## Admin catalog

All `/admin/**` endpoints require `ROLE_ADMIN`.

### `POST /admin/catalog/categories`

- **Request body:** `CatalogNameRequest`

```json
{
  "name": "Home",
  "slug": "home"
}
```

Both fields are required. `name` is limited to 120 characters and `slug` to 140 characters.

- **Success:** `201 Created`; created category in the standard envelope.

### `GET /admin/catalog/categories`

- **Request body:** None
- **Success:** `200`; list of categories in the standard envelope.

### `POST /admin/catalog/brands`

- **Request body:** `CatalogNameRequest`

```json
{
  "name": "Example Brand",
  "slug": "example-brand"
}
```

Both fields are required. `name` is limited to 120 characters and `slug` to 140 characters.

- **Success:** `201 Created`; created brand in the standard envelope.

### `GET /admin/catalog/brands`

- **Request body:** None
- **Success:** `200`; list of brands in the standard envelope.

## Admin products

All admin product endpoints require `ROLE_ADMIN`.

### `POST /admin/products`

- **Request body:** `multipart/form-data` with a `product` part containing the `ProductRequest` JSON and an optional `image` part containing the image file. Set the `product` part's content type to `application/json`; the browser must set the multipart boundary.

```json
{
  "sku": "SKU-1001",
  "name": "Example Product",
  "description": "Product description",
  "categoryId": "8b2f071d-6cc5-4be4-a3cf-1af9326a0f44",
  "brandId": "de1ea672-d6d6-45d5-85fb-a3514334df44",
  "basePrice": 49.99,
  "shippingPrice": "9.99",
  "taxPercentage": 18,
  "discountType": "PERCENTAGE",
  "discountValue": 10,
  "discountStartsAt": "2026-10-10T12:00:00Z",
  "discountEndsAt": "2026-10-31T23:59:59Z",
  "stock": 25,
  "attributes": {
    "color": "blue"
  },
  "active": true
}
```

Required fields: `sku` (max 64 characters), `name` (max 200 characters), `description`, `categoryId`, `brandId`, `basePrice` (range `0.01`–`99999999.99`), `shippingPrice` (decimal amount from `0.00` to `99999999.99`; zero means free shipping), and `taxPercentage` (percentage from `0` to `100`). `stock` must be nonnegative. Discount fields, discount timestamps, and `attributes` are optional. `discountType` is `PERCENTAGE` or `FIXED`. Product responses include `shippingPrice` and `taxPercentage`. `active` defaults to `true`.

- **Success:** `201 Created`; created product in the standard envelope.

### `PUT /admin/products/{id}`

- **Path parameters:** `id` is the product UUID.
- **Request body:** JSON `ProductRequest` with the same fields as the `product` part of `POST /admin/products`, or `multipart/form-data` containing that JSON as a `product` part and an optional `image` file part when replacing the image. Set the `product` part's content type to `application/json`; the browser must set the multipart boundary.
- **Success:** `200`; updated product in the standard envelope.

### `GET /admin/products`

- **Query parameters:** optional `query` (searches product name, SKU, brand, and category); `page` (default `0`); `size` (default `20`, range 1–100). Search filtering happens before pagination.
- **Request body:** None
- **Success:** `200`; page of products in the standard envelope.

### `DELETE /admin/products/{id}`

- **Path parameters:** `id` is the product UUID.
- **Request body:** None
- **Success:** `200`; success envelope indicating the product was deactivated.

## Admin orders and support requests

All endpoints require `ROLE_ADMIN`.

### `GET /admin/orders`

- **Query parameters:** `status` (optional exact status: `PENDING`, `CONFIRMED`, `PACKED`, `SHIPPED`, `OUT_FOR_DELIVERY`, `DELIVERED`, or `CANCELLED`); `group` (optional lifecycle group: `ACTIVE`, `IN_TRANSIT_COMPLETED`, or `CANCELLED`); `page` (default `0`); `size` (default `20`, range 1–100).
- `ACTIVE` includes `PENDING`, `CONFIRMED`, and `PACKED`; `IN_TRANSIT_COMPLETED` includes `SHIPPED`, `OUT_FOR_DELIVERY`, and `DELIVERED`; `CANCELLED` includes only `CANCELLED`. If both `status` and `group` are supplied, results must match both filters. Group filtering happens before pagination so each tab's items and totals are accurate.
- **Request body:** None
- **Success:** `200`; paginated order details in the standard envelope.

### `GET /admin/orders/{id}`

- **Path parameters:** `id` is the order UUID.
- **Request body:** None
- **Success:** `200`; order details in the standard envelope.

### `PATCH /admin/orders/{id}/status`

- **Path parameters:** `id` is the order UUID.
- **Request body:**

```json
{
  "status": "PACKED",
  "reason": "Packed and ready for dispatch"
}
```

`status` must follow the lifecycle `PENDING → CONFIRMED → PACKED → SHIPPED → OUT_FOR_DELIVERY → DELIVERED`. `CANCELLED` is allowed only before shipment, as enforced by the backend. Cancellation requires a non-blank `reason` and restores the cancelled order's stock.

- **Success:** `200`; updated order in the standard envelope.

### `GET /admin/support-requests`

- **Query parameters:** `status` (optional: `OPEN`, `REVIEWING`, `RESOLVED`, `REJECTED`); `page` (default `0`); `size` (default `20`, range 1–100).
- **Request body:** None
- **Success:** `200`; paginated support requests in the standard envelope.

### `POST /admin/support-requests/{id}/resolve`

- **Path parameters:** `id` is the support-request UUID.
- **Request body:**

```json
{
  "status": "RESOLVED",
  "resolutionNote": "Reviewed and resolved"
}
```

`status` must be `RESOLVED` or `REJECTED`. Resolving a support request does not automatically change or cancel its related order.

- **Success:** `200`; resolved support request in the standard envelope.

## Admin discounts

All endpoints require `ROLE_ADMIN`. `{productId}` is the product UUID.

### `POST /admin/products/{productId}/discount`

- **Request body:** `DiscountRequest`

```json
{
  "type": "PERCENTAGE",
  "value": 10,
  "startsAt": "2026-10-10T12:00:00Z",
  "endsAt": "2026-10-31T23:59:59Z"
}
```

`type` and `value` are required. `type` is `PERCENTAGE` or `FIXED`; `value` must be at least `0.01`. Start and end instants are optional.

- **Success:** `201 Created`; discount data in the standard envelope.

### `PUT /admin/products/{productId}/discount`

- **Request body:** Same `DiscountRequest` shape as `POST`.
- **Success:** `200`; updated discount in the standard envelope.

### `GET /admin/products/{productId}/discount`

- **Request body:** None
- **Success:** `200`; discount data in the standard envelope.

### `DELETE /admin/products/{productId}/discount`

- **Request body:** None
- **Success:** `200`; success envelope without `data`.

## Admin reports

All endpoints require `ROLE_ADMIN`. Unless otherwise specified, `from` and `to` accept ISO-8601 instants and default to the last 30 days and current time, respectively.

### `GET /admin/reports/orders`

- **Query parameters:** `from`, `to`; optional `status` (`PENDING`, `CONFIRMED`, `PACKED`, `SHIPPED`, `OUT_FOR_DELIVERY`, `DELIVERED`, or `CANCELLED`); `page` (default `0`); `size` (default `20`, range 1–100).
- **Request body:** None
- **Success:** `200`; paged order report in the standard envelope.

### `GET /admin/reports/orders.csv`

- **Query parameters:** `from`, `to`; optional `status` (same values as the order report).
- **Request body:** None
- **Success:** `200`; `text/csv` attachment named `order-report.csv`.

### `GET /admin/reports/cancellations`

- **Query parameters:** `from`, `to` (optional; same defaults as above).
- **Request body:** None
- **Success:** `200`; cancellation report list in the standard envelope.

### `GET /admin/reports/metrics`

- **Query parameters:** `from`, `to` (optional; same defaults as above).
- **Request body:** None
- **Success:** `200`; summary metrics in the standard envelope.

### `GET /admin/reports/audit`

- **Query parameters:** `from`, `to` (optional; same defaults as above); `page` (default `0`); `size` (default `20`, range 1–100).
- **Request body:** None
- **Success:** `200`; paged audit report in the standard envelope.

## Admin system settings

All endpoints require `ROLE_ADMIN`.

### `GET /admin/settings`

- **Request body:** None
- **Success:** `200`; list of system settings in the standard envelope.

### `PUT /admin/settings/{key}`

- **Path parameters:** `key` is the setting key.
- **Request body:**

```json
{
  "value": "15"
}
```

`value` is required and must be a non-blank string. The backend validates it against the selected setting's rules.

- **Success:** `200`; updated setting in the standard envelope.

## Routes listed in the earlier overview but not currently implemented

These route families do not currently have controller mappings. Do not treat them as available APIs until implemented:

- OTP request: `POST /auth/otp/request`.
- Email/mobile linking: `POST /users/me/link-email`, `POST /users/me/link-mobile`.
- User profile/address routes: `GET` or `PATCH /users/me`; `GET` or `POST /users/me/addresses`.

`POST /auth/verify-otp` and the password-reset routes are implemented as documented above. There is no separate `POST /auth/otp/verify` mapping.

## Frontend integration notes

- The backend's search parameter is `query`; it is not `q`. Search and suggestions currently require authentication.
- Product responses may provide `categoryName`, `brandName`, `effectivePrice`, `shippingPrice`, and `images.thumbnail`/`images.primary`; frontend cards normalize these fields, and the Vite development server proxies relative `/media/**` requests to the backend.
- The backend cart item update/delete paths use the product UUID (`/cart/items/{productId}`), and add-item requests do not accept client-supplied names or prices.
- Admin product payloads use `categoryId`, `brandId`, `basePrice`, and `shippingPrice`; discounts have dedicated endpoints and a separate payload shape.
- Admin order status updates use `PATCH /admin/orders/{id}/status`; the backend validates lifecycle transitions and cancellation eligibility.
- Do not infer that overview/documentation routes exist when they are listed above as unimplemented.
- Do not use frontend-provided prices, discounts, totals, stock, status, or ownership as authoritative values.
