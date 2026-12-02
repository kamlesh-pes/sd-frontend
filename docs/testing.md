# Frontend Testing

Use Vitest + React Testing Library where applicable.

Test search, debounce, filters, pagination, product display, guest cart, cart merge, checkout redirect/return, address selection, order timeline, cancellation/support UI, admin UI, and API error handling.
Admin product-management coverage should include creating categories and brands, verifying they appear as product-form options, and submitting their backend IDs with a product.
Product create/edit coverage should verify discount and effective price are mutually exclusive, effective price is greater than zero and no more than the product price, and effective-price discounts are submitted as fixed discounts.
Cart coverage should verify guest cart size updates from product cards, signed-in cart size loads from the server and updates after adding, cart details and quantity/removal actions work for guests and signed-in customers, and admins do not see customer cart controls.

Validate responsive behavior at 375px and 1440px.

Security checks: no localStorage tokens, no secrets in bundles, no unnecessary PII, admin UI does not replace backend authorization.

E2E flows should cover guest browse → cart → login → checkout, OTP login, typo search, order history/detail, cancellation/support, admin product management, and reports/CSV.
