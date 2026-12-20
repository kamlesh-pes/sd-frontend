# Frontend Specification

## Product
Responsive electronics/computer e-commerce SPA.

## Customer experiences
- Product browsing/search
- Guest cart
- Login/register before checkout
- Email/password and mobile OTP
- Account linking
- Addresses
- Checkout
- Order history/detail
- Order status timeline
- Cancellation/support
- Admin product management, reports, audit, settings

## Search
Type-ahead with a 500 ms debounce and a 3-character minimum, full-text search over name/brand/category/description/SKU, fuzzy matching, “Did you mean?”, filters for category/brand/price/stock, sorting by relevance/price/newest, pagination.

## Date display
Display dates in customer and admin pages as `dd-mmm-yyyy` (for example, `01-Oct-2026`).

## Large lists
Paginate product catalogs and order histories on the server. Apply search and lifecycle-group filters before pagination; do not download all products or orders to filter large result sets in the browser.

## Cart
Guests can add/update/remove items and see the guest cart quantity before signing in. Customer product cards provide an add-to-cart action, and the cart quantity links to a cart-details page before and after authentication. Authenticated cart updates use the server; server provides authoritative stock and totals. Merge guest cart into account after authentication. Admins do not see customer cart controls.

## Checkout
Authentication required. Preserve checkout/cart context through login. Show/select shipping address, require the state field, and show the server-calculated summary. Submit idempotency key. Payment result is server-authoritative.
Until customer address API endpoints are implemented, saved checkout addresses are stored in browser local storage scoped to the signed-in user and are available only in that browser. Do not treat them as server-synchronized account data.
Product shipping prices are configured in admin product forms. Display free-shipping badges when the backend product or cart item shipping price is zero. Show the backend-provided subtotal (excluding tax), tax, shipping, and total; do not calculate totals in the frontend.
Payment selection and payment integrations remain pending until the backend exposes a payment contract.

## Orders
List: ID, date, status, backend-provided order total and cancellation eligibility, plus each item's image, quantity, effective unit price, and line total. Keep delivered orders in a separate past-orders section; load item snapshots from the authenticated order-detail endpoint and resolve missing images from product details.
Detail: items, quantities, unit prices, shipping address, timeline:
`Ordered → Confirmed → Packed → Shipped → Out for Delivery → Delivered`
or `Cancelled`.
Use distinct status colors for pending, confirmed, packed, out for delivery, and delivered orders. Highlight pending orders created more than 24 hours ago in red as “Pending > 1 Day”; this is a display hint only and does not change the backend order status.
After order creation, navigate customers to order history. Show cancellation only when the backend marks the order eligible; the backend enforces the 24-hour and pre-shipment rules.

Customer cannot edit order status.

## Cancellation/support
Before 24 hours and before shipped: show self-cancel and collect reason.
After 24 hours or shipped: show Contact Support. Support request does not cancel the order.

## Admin
Separate `/admin/**` layout:
- Dashboard order totals and requested status counts are selected by period (`last 1 day`, `last 1 week`, `last 30 days`, current month, or previous month). Month filters use UTC calendar-month boundaries. Render status counts as a bar chart using the matching order-status badge colors. Show the top five products for the last 7 or 30 days (excluding cancelled orders) and an active out-of-stock list configurable to 5, 10, or 20 products.
- Product CRUD; inventory is shown in a table with base price, effective price, and stock quantity. Separate active and inactive product tabs use server-side filtering and independent pagination, defaulting to 20 records per page with a configurable page size. Inactive products can be reactivated from their list. Create and edit forms open in a scrollable modal overlay. Discounts are managed in the product form.
- Product forms include a tax percentage in product create/update requests, defaulting to 18% and editable from 0-100%. The discounted effective price is tax-inclusive; the admin preview separates the included tax from the remaining value.
- Stock
- Discounts
- Order cards with item snapshots, effective prices, direct buttons for valid next lifecycle transitions, and a cancellation-reason dialog; show Active Orders (Pending, Confirmed, Packed), In Transit / Completed Orders (Shipped, Out for Delivery, Delivered), and Cancelled Orders as server-filtered tabs with independent pagination; cancellation reasons are enforced by the backend
- Order/cancellation reports
- CSV export
- Audit log
- Support requests
- Session/security settings

## Components
```text
src/
├── components/
│   ├── ui/
│   ├── product/
│   ├── cart/
│   ├── checkout/
│   └── admin/
├── pages/ or routes/
└── styles/
```

Use shared primitives such as Button, Input, Badge, Card, Modal, Skeleton, ProductCard, ProductGrid, PriceTag, StockBadge, CartItemRow, CartSummary, AddressForm, OrderSummaryCard, AdminTable, ReportFilterBar, StatCard.

## Security
No localStorage tokens, no client secrets, and no unnecessary PII exposure. Verify the current user's role with the backend before mounting `/admin/**` pages; never trust a role copied from browser storage. This UI gate does not replace backend authorization, which must protect every admin endpoint.
If backend role verification fails, redirect to login with the requested admin route as the return destination. Backend role verification remains mandatory before mounting admin pages.
