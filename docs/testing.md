# Frontend Testing

Use Vitest + React Testing Library where applicable.

Verify customer and admin date displays use `dd-mmm-yyyy`.

Test search, debounce, filters, pagination, product display, guest cart, cart merge, checkout redirect/return, address selection, order timeline, cancellation/support UI, admin UI, and API error handling. Order history should tolerate omitted `cancelEligible`, show item images, quantities, effective prices with line totals, resolve missing images from product details, separate delivered orders, and hide cancellation when eligibility is omitted.
Admin product-management coverage should include creating categories and brands, verifying they appear as product-form options, and submitting their backend IDs with a product.
Admin order coverage should verify lifecycle status progression, backend status updates, grouping by active/in-transit-completed/cancelled status, required cancellation reasons, and that unavailable status transitions are not offered.
Large-list coverage should verify server-side pagination for customer product results, customer order history, admin product inventory/search, and admin order tabs.
Admin product-list coverage should verify server-filtered active/inactive tabs, activation of inactive products, independent page and page-size state, and configurable records per page.
Admin product-management coverage should verify create/edit forms open in a modal and stock increments use the latest fetched quantity plus one.
Product create/edit coverage should verify discount and effective price are mutually exclusive, effective price is greater than zero and no more than the product price, and effective-price discounts are submitted as fixed discounts.
Admin product-form coverage should verify the default 18% tax rate, editable 0–100% range, post-discount inclusive-tax breakdown, net value after tax deduction, and the submitted `taxPercentage` value.
Cart coverage should verify guest cart size updates from product cards, signed-in cart size loads from the server and updates after adding, cart details and quantity/removal actions work for guests and signed-in customers, and admins do not see customer cart controls.
Admin dashboard coverage should verify date-period and UTC month filters, server-returned order status counts and their matching status-badge chart colors, top-selling product periods excluding cancelled orders, out-of-stock list limits, and explicit API error states.

Validate responsive behavior at 375px and 1440px.

Security checks: no localStorage tokens, no secrets in bundles, no unnecessary PII, admin UI does not replace backend authorization.

E2E flows should cover guest browse → cart → login → checkout, OTP login, typo search, order history/detail, cancellation/support, admin product management, and reports/CSV.
