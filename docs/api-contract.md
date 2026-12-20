# Backend API Specification v1

Base path: `/api/v1`

This document describes the endpoints currently mapped by the backend controllers. Unless an endpoint says otherwise, JSON request bodies use `Content-Type: application/json`. Unknown JSON properties are rejected. Examples omit optional fields unless they help illustrate the request.


## Common conventions

### Authentication and authorization

Send an access token as `Authorization: Bearer <accessToken>` for protected endpoints. Public endpoints are identified below. Admin endpoints require `ROLE_ADMIN`; other protected endpoints require an authenticated user.

The cart controller accepts an optional `X-Guest-Session` header, but security currently requires authentication for `/api/v1/cart/**`. Guest cart access is therefore not available without a security configuration change.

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

Fields that do not apply to a particular response may be omitted. CSV exports and empty responses are documented separately.

### Errors

The standard error shape is:

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable message",
    "correlationId": "request-correlation-id"
  }
}
```

Typical statuses include `400` for invalid input, `401` for missing or invalid authentication, `403` for insufficient permissions, `404` for a missing resource, `429` for a rate limit, and `500` for an unexpected server error. Some business errors currently use `422`.

## Health

### `GET /health/ping`

- **Authentication:** Public
- **Request body:** None
- **Success:** `200`; service status information in `data`.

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

`email`, `firstName`, `lastName`, and `password` are required. Names must be 2–100 characters; password must be 8–255 characters. `phone` is optional. Registration creates an inactive account and sends an email verification link. The link expires after 24 hours by default and can be used once.

- **Success:** `201 Created`; user data in the standard envelope.

### `GET /auth/verify-email?token={token}`

- **Authentication:** Public
- **Request body:** None
- **Query parameters:** `token` (required): one-time token delivered to the registered email address.
- **Success:** `200`; activates the account and marks its email as verified.
- **Failure:** `422` if the token is invalid, expired, or already used.

The verification link targets this backend endpoint by default. Set `EMAIL_VERIFICATION_URL` to the externally reachable HTTPS endpoint in non-local deployments.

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

- **Authentication:** Public; provide the refresh token in the request body.
- **Request body:** `RefreshTokenRequest`

```json
{
  "refreshToken": "<refresh-token>"
}
```

- **Success:** `200`; returns a refreshed authentication response.

### `POST /auth/logout`

- **Authentication:** Required
- **Request body:** `RefreshTokenRequest`

```json
{
  "refreshToken": "<refresh-token-to-revoke>"
}
```

- **Success:** `200`; returns a success envelope without `data`.

### `GET /auth/me`

- **Authentication:** Required
- **Request body:** None
- **Success:** `200`; current user data in the standard envelope.

### `POST /auth/verify-otp`

- **Authentication:** Public
- **Request body:** `OTPVerificationRequest`

```json
{
  "email": "customer@example.com",
  "code": "123456"
}
```

Supply exactly one of `email` or `phone`, together with the required `code`. For phone verification, use:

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

- **Success:** `200`; generic confirmation message that does not disclose whether the account exists.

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

All fields are required. The new password must be 8–255 characters.

- **Success:** `200`; success envelope without `data`.

## Products and search

### `GET /products`

- **Authentication:** Public
- **Request body:** None
- **Query parameters:**
  - `category` (optional): category name or slug (case-insensitive).
  - `brand` (optional): brand filter.
  - `page` (optional, default `0`): zero-based page index.
  - `size` (optional, default `20`): page size, from 1 through 100.
- **Success:** `200`; page of active product data in the standard envelope.

### `GET /products/{id}`

- **Authentication:** Public
- **Path parameters:** `id` is the product UUID.
- **Request body:** None
- **Success:** `200`; product data in the standard envelope.

### `GET /search`

- **Authentication:** Public
- **Request body:** None
- **Query parameters:**
  - `query` (optional): text query.
  - `category`, `brand` (optional): filters.
  - `minPrice`, `maxPrice` (optional): price bounds.
  - `sortBy` (optional, default `relevance`): documented values are `relevance`, `price_asc`, `price_desc`, and `newest`.
  - `page` (optional, default `0`): zero-based page index.
  - `size` (optional, default `20`): page size, from 1 through 100.
- **Success:** `200`; page of search results in the standard envelope. Each result
  includes the product `images` map (for example, `primary` and `thumbnail` URLs)
  when image metadata is available, and includes the per-unit `shippingPrice`.

Relevance searches use weighted full-text matching across product name, SKU, brand, category, and description. Exact phrase matches are promoted above non-phrase matches, and fuzzy matching allows close terms. Results are ordered by relevance by default, so the most relevant active product appears first. Category, brand, price, and the documented sorting options are applied in OpenSearch.

### `GET /search/suggest`

- **Authentication:** Public
- **Request body:** None
- **Query parameters:**
  - `q` (required): non-blank suggestion prefix.
  - `limit` (optional, default `10`): from 1 through 100.
- **Success:** `200`; list of suggestion strings in the standard envelope.

**Implementation note:** Suggestion lookup is currently a placeholder and returns an empty list.

## Cart

All cart routes currently require authentication. They also accept optional `X-Guest-Session`, but unauthenticated guest access is not enabled by the security configuration.

### `GET /cart`

- **Request body:** None
- **Headers:** `X-Guest-Session` (optional)
- **Success:** `200`; cart data in the standard envelope, including server-calculated
  `subtotal`, `tax`, `shipping`, and `total`. Product effective prices are tax-inclusive.
  The API separates each effective line price into pre-tax `subtotal` and `tax`,
  using `tax = inclusiveAmount × taxPercentage / (100 + taxPercentage)`.
  `total` is `subtotal + tax + shipping`. Shipping is the sum of each
  product's `shippingPrice` multiplied by its quantity; it is zero when the
  subtotal is at least the configured free-shipping threshold. The threshold is
  `app.shipping.free-shipping-threshold` (default `499.00`, configurable with
  `FREE_SHIPPING_THRESHOLD`). Checkout uses the same calculation. Each cart item
  includes its per-unit `shippingPrice`.
- Before returning a cart, the backend removes items whose product is inactive
  or has zero stock. For an authenticated user's cart, those product IDs are
  added to the user's wishlist. `movedToWishlistProductIds` lists items moved
  during this request; the frontend should refresh the wishlist when the list
  is non-empty.

### `POST /cart/items`

- **Request body:** `CartItemRequest`

```json
{
  "productId": "8b2f071d-6cc5-4be4-a3cf-1af9326a0f44",
  "quantity": 2
}
```

`productId` is required and `quantity` must be at least 1. `quantity` defaults to 1 when omitted.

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

The quantity must be at least 1. The product ID is taken from the path.

- **Headers:** `X-Guest-Session` (optional)
- **Success:** `200`; updated cart in the standard envelope.

### `DELETE /cart/items/{productId}`

- **Path parameters:** `productId` is the product UUID.
- **Request body:** None
- **Headers:** `X-Guest-Session` (optional)
- **Success:** `200`; updated cart in the standard envelope.

## Wishlist

Wishlist routes require authentication and operate only on the authenticated
user's items.

### `GET /wishlist`

- **Request body:** None
- **Success:** `200`; the user's wishlist in the standard envelope, ordered by
  most recently added. Each item includes `productId`, `productName`, `sku`,
  `stock`, `active`, `images`, and `addedAt`. Inactive and out-of-stock products
  remain visible here.

### `DELETE /wishlist/items/{productId}`

- **Path parameters:** `productId` is the product UUID.
- **Request body:** None
- **Success:** `200`; updated wishlist in the standard envelope. Removing an
  item that is not in the user's wishlist leaves the wishlist unchanged.

## Orders

### `POST /orders`

- **Authentication:** Required
- **Headers:** `Idempotency-Key` (required; provide a unique key for each order-creation attempt).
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

`shippingAddress`, `city`, `postalCode`, and `country` are required. `state` is optional.

Do not send prices, discounts, totals, stock values, order status, or user ownership; these are determined by the backend.
This endpoint does not accept payment fields; unknown request fields are rejected.

- **Success:** `201 Created`; created order data in the standard envelope.

### `GET /orders`

- **Authentication:** Required
- **Request body:** None
- **Query parameters:**
  - `page` (optional, default `0`): zero-based page index.
  - `size` (optional, default `20`): page size, from 1 through 100.
- **Success:** `200`; page of the authenticated customer's order summaries in
  the standard envelope, ordered newest first. Each summary contains `id`,
  `status`, `total`, `createdAt`, and `items`. Order item fields (`productId`,
  `productName`, `sku`, `quantity`, `unitPrice`, and `lineTotal`) are snapshots
  recorded at purchase time and remain available if the catalog product is
  later deactivated. Render these snapshots in order history; do not fetch the
  product from `GET /products/{id}` because inactive products return `404`.
  Shipping address and other order details are not included in this listing.

### `GET /orders/{id}`

- **Authentication:** Required
- **Path parameters:** `id` is the order UUID.
- **Request body:** None
- **Success:** `200`; full order data, including item snapshots and shipping
  details, in the standard envelope.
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

`reason` is required and limited to 255 characters. The backend permits customer
cancellation only within 24 hours of the server-recorded order creation time and
before the order has shipped. On success, the response contains the cancelled
order in the standard envelope; inventory is restored and the cancellation is
recorded in order history and the audit log.

- **Failure:** `422` with `CANCELLATION_REQUIRES_SUPPORT_REVIEW` when the order is
  outside the cancellation window or has shipped. This endpoint does not submit a
  support request; use `POST /orders/{id}/support-request` separately.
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

`message` is required and limited to 2,000 characters. A customer can submit a
support request for their order; repeat submissions for the same order return the
existing request. The response contains the support request `id`, `orderId`,
`message`, `status`, `createdAt`, and `updatedAt` in the standard envelope.
Submitting a support request does not change or cancel the order.

- **Success:** `200`; support request data in the standard envelope.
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

All endpoints require `ROLE_ADMIN`.

### `POST /admin/products`

- **Content type:** `multipart/form-data`
- **Parts:**
  - `product` (required): JSON `ProductRequest`
  - `image` (optional): one JPEG, PNG, or WebP image, maximum 20 MiB and 25 megapixels

The `product` part uses the `ProductRequest` JSON fields:

```json
{
  "sku": "SKU-1001",
  "name": "Example Product",
  "description": "Product description",
  "categoryId": "8b2f071d-6cc5-4be4-a3cf-1af9326a0f44",
  "brandId": "de1ea672-d6d6-45d5-85fb-a3514334df44",
  "basePrice": 49.99,
  "shippingPrice": 4.99,
  "taxPercentage": 18.00,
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

Example upload:

```bash
curl -X POST http://localhost:8080/api/v1/admin/products \
  -H "Authorization: Bearer <admin-token>" \
  -F 'product={"sku":"SKU-1001","name":"Example Product","description":"Product description","categoryId":"8b2f071d-6cc5-4be4-a3cf-1af9326a0f44","brandId":"de1ea672-d6d6-45d5-85fb-a3514334df44","basePrice":49.99,"stock":25,"active":true};type=application/json' \
  -F "image=@product.webp;type=image/webp"
```

Required product fields: `sku` (max 64 characters), `name` (max 200 characters), `description`, `categoryId`, `brandId`, and `basePrice` (from `0.01` to `99999999.99`). `stock` must be nonnegative. `shippingPrice` is an optional per-unit amount from `0.00` to `99999999.99` and defaults to `0.00`. `taxPercentage` is an optional inclusive tax percentage from `0.00` to `100.00` and defaults to `0.00`. Cart item responses include `taxPercentage`, `unitTax`, `lineSubtotal`, and `lineTax`; the same inclusive effective amount is not taxed again. Discount fields, timestamp fields, and `attributes` are optional; `discountType` is `PERCENTAGE` or `FIXED`. `active` defaults to `true`. JPEG, PNG, and WebP uploads generate resized versions whose public paths are saved as `images.primary` (maximum 1200 pixels per side) and `images.thumbnail` (maximum 400 pixels per side); the original upload is also retained in its original format. Do not provide an `images` field in the product JSON; image URLs are rejected. Invalid image formats, files exceeding the configured upload limit (20 MiB by default), and images above 25 megapixels are rejected.

Uploaded files and generated versions are stored under `PRODUCT_IMAGE_DIRECTORY` (default `./data/product-images`) and served at `/media/products/{generated-file-name}`. Configure that directory on persistent storage in cloud deployments; the Docker Compose configuration mounts a persistent named volume for it. Set `PRODUCT_IMAGE_MAX_SIZE` to configure the per-file limit (default `20MB`) and `PRODUCT_IMAGE_MAX_REQUEST_SIZE` to configure the multipart request limit (default `50MB`); keep the request limit larger than the file limit to allow multipart overhead.

- **Success:** `201 Created`; created product in the standard envelope.

### `PUT /admin/products/{id}`

- **Path parameters:** `id` is the product UUID.
- **Request body:** Either a JSON `ProductRequest`, or `multipart/form-data` with a
  required JSON `product` part and optional `image` part (same format and size
  limits as `POST /admin/products`). When the image part is omitted, the current
  image is retained. Do not include an `images` field in the multipart `product`
  part; upload replacements through `image`.
- **Success:** `200`; updated product in the standard envelope.

### `GET /admin/products`

- **Query parameters:** `active` (optional Boolean; `true` returns active products,
  `false` returns inactive products; omitted returns both), `page` (default `0`),
  `size` (default `20`, from 1 through 100).
- Pagination is zero-based: request `page=0` for the first page, then increment
  `page` to fetch subsequent pages. `size` is the maximum number of products per
  page. Results are ordered newest first (`createdAt` descending); `size` values
  outside 1–100 and negative page numbers are rejected.
- **Request body:** None
- **Success:** `200`; page of products in the standard envelope.

Examples:

- `GET /api/v1/admin/products?page=0&size=20` fetches the first 20 products.
- `GET /api/v1/admin/products?active=true&page=0&size=20` fetches the first
  page of active products.
- `GET /api/v1/admin/products?active=false&page=1&size=20` fetches the second
  page of inactive products.

### `PATCH /admin/products/{id}/stock`

- **Authentication:** Required; `ROLE_ADMIN`.
- **Path parameters:** `id` is the product UUID.
- **Request body:**

```json
{
  "stock": 11
}
```

`stock` is required and must be a nonnegative integer.
- **Success:** `200`; updated product in the standard envelope.

### `DELETE /admin/products/{id}`

- **Path parameters:** `id` is the product UUID.
- **Request body:** None
- Deactivation is rejected if the product has nonzero stock or appears in any order
  with `PENDING` status.
- **Success:** `200`; success envelope indicating the product was deactivated.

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

All endpoints require `ROLE_ADMIN`. Unless otherwise noted, `from` and `to` accept ISO-8601 instants and default to the last 30 days and current time, respectively.

### `GET /admin/reports/orders`

- **Query parameters:** `from`, `to`, `status` (optional; `PENDING`, `CONFIRMED`, `PACKED`, `SHIPPED`, `OUT_FOR_DELIVERY`, `DELIVERED`, or `CANCELLED`), `page` (default `0`), `size` (default `20`, from 1 through 100).
- **Request body:** None
- **Success:** `200`; paged order report in the standard envelope.

### `GET /admin/reports/orders.csv`

- **Query parameters:** `from`, `to`, `status` (optional; same values as above).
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

- **Query parameters:** `from`, `to` (optional; same defaults as above), `page` (default `0`), `size` (default `20`, from 1 through 100).
- **Request body:** None
- **Success:** `200`; paged audit report in the standard envelope.

## Admin dashboard

All endpoints require `ROLE_ADMIN` and return data in the standard response envelope.

### `GET /admin/dashboard/orders`

- **Query parameters:** `period` (required): `LAST_1_DAY`, `LAST_1_WEEK`, `LAST_30_DAYS`, `CURRENT_MONTH`, or `PREVIOUS_MONTH`.
- Current and previous month periods use UTC calendar-month boundaries.
- **Success:** `200`; `data` contains `period`, UTC `from` and `to` timestamps, `totalOrders`, and status counts:

```json
{
  "data": {
    "period": "LAST_1_DAY",
    "from": "2026-12-19T12:08:53.042880200Z",
    "to": "2026-12-20T12:08:53.042880200Z",
    "totalOrders": 24,
    "pendingOrders": 2,
    "confirmedOrders": 3,
    "shippedOrders": 4,
    "outForDeliveryOrders": 5,
    "deliveredOrders": 10
  }
}
```

### `GET /admin/dashboard/top-products`

- **Query parameters:** `period` (required): `LAST_7_DAYS` or `LAST_30_DAYS`.
- Cancelled orders are excluded. The response contains up to five products, ordered by units sold.
- **Success:** `200`; `data` is a list of products with `productId`, `name`, `sku`, and `unitsSold`.

### `GET /admin/dashboard/out-of-stock`

- **Query parameters:** `limit` (required): `5`, `10`, or `20`.
- Returns active products with zero stock, up to the requested limit.
- **Success:** `200`; each product in `data.items` contains `id`, `name`, and optional `sku`.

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

## Admin orders and support requests

All endpoints require `ROLE_ADMIN`.

### `GET /admin/orders`

- **Query parameters:** `status` (optional exact status), `group` (optional lifecycle group:
  `ACTIVE`, `IN_TRANSIT_COMPLETED`, or `CANCELLED`), `page` (default `0`),
  `size` (default `20`, 1–100).
- `ACTIVE` includes `PENDING`, `CONFIRMED`, and `PACKED`;
  `IN_TRANSIT_COMPLETED` includes `SHIPPED`, `OUT_FOR_DELIVERY`, and `DELIVERED`;
  `CANCELLED` includes only `CANCELLED`.
- If both `status` and `group` are supplied, the results must match both filters.
  The status group is filtered server-side before pagination, so every page and
  total count reflects the selected lifecycle section.
- **Success:** `200`; paginated order details.

### `GET /admin/orders/{id}`

- **Success:** `200`; order details.

### `PATCH /admin/orders/{id}/status`

- **Request body:**

```json
{
  "status": "PACKED",
  "reason": "Packed and ready for dispatch"
}
```

The status must follow the lifecycle:
`PENDING → CONFIRMED → PACKED → SHIPPED → OUT_FOR_DELIVERY → DELIVERED`.
`CANCELLED` is allowed only by the backend for an order that has not shipped. A
cancellation requires a non-blank reason and restores the cancelled order's stock.

- **Success:** `200`; updated order.

### `GET /admin/support-requests`

- **Query parameters:** `status` (optional: `OPEN`, `REVIEWING`, `RESOLVED`, `REJECTED`),
  `page` (default `0`), `size` (default `20`, 1–100).
- **Success:** `200`; paginated support requests.

### `POST /admin/support-requests/{id}/resolve`

- **Request body:**

```json
{
  "status": "RESOLVED",
  "resolutionNote": "Reviewed and resolved"
}
```

Resolution status must be `RESOLVED` or `REJECTED`. Resolving a support request
does not automatically change or cancel the related order.

- **Success:** `200`; resolved support request.

## Routes listed in the earlier overview but not currently implemented

The following route families do not currently have controller mappings; do not treat them as available APIs until implemented:

- OTP request (`POST /auth/otp/request`).
- Email/mobile linking (`POST /users/me/link-email`, `POST /users/me/link-mobile`).
- User profile/address routes (`GET` or `PATCH /users/me`, `GET` or `POST /users/me/addresses`).

`POST /auth/verify-otp` and the password-reset routes are implemented under the paths documented above; there is no separate `/auth/otp/verify` mapping.
