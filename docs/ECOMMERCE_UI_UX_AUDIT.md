# JM Tyres — Ecommerce UI/UX & Codebase Audit

**Audit date:** 2 December 2026  
**Scope:** `client/` Next.js storefront + owner workspace, `server/` Express API, MongoDB models/services, and the new cart → checkout → order flow.  
**Baseline:** the earlier `docs/CODEBASE_AUDIT.md` and `docs/FINAL_PRODUCTION_AUDIT.md`; this report covers the ecommerce rebuild and the fixes made in this pass.

---

## 1. Executive summary

The storefront now behaves like a normal ecommerce shop rather than an enquiry catalogue:

- `/find-tyres` is the single catalogue, with filters/sort on the left and product cards on the right. With no filters it shows all active products newest-first.
- Selecting a product opens `/tyres/[slug]`, a separate dynamic product page with a buy box (quantity, add to cart, buy now, wishlist) and full specifications.
- Customers can add one or many tyres to a cart or wishlist, check out as a guest-with-account, save an address on the device, and pay by **COD, UPI, card or net banking** through Razorpay (or demo payment when configured).
- The owner workspace gained a **stock chart**, **order management**, **Excel/CSV bulk product import**, and **customer account deletion**.
- The homepage geometry was aligned to `screenshot_home.png` at 1440 px: 80 px header, hero at x=40 / y=100 / 1360×624, and the local-proof row inset to 1230 px starting at x=105 / y=790.

**Current status:** build, API, middleware, contract, order end-to-end, and browser checks all pass. The remaining risks are production-hardening items (MongoDB transactions, abandoned online-payment stock, device-local cart storage), not broken user flows.

---

## 2. Requirement delivery matrix

| Requirement | Status | Where it lives |
|---|---|---|
| Admin dashboard stock chart | Done | `client/components/admin/Dashboard.jsx`, `server/controllers/dashboardController.js` |
| Admin can delete users | Done | `client/components/admin/Customers.jsx`, `server/controllers/adminCustomerController.js`, `DELETE /api/admin/customers/:id` |
| Excel bulk product upload | Done | `client/components/admin/Products.jsx`, `server/controllers/adminProductController.js`, `POST /api/admin/products/bulk` |
| Find Tyres returns multiple products | Done | `client/components/catalogue/CatalogueClient.jsx`, `/api/products` |
| Selecting a product opens a dynamic detail page | Done | `client/app/(others)/tyres/[slug]/page.js`, `ProductBuyBox.jsx` |
| No separate categories page | Done | `/catalogue` redirects to `/find-tyres`; `/find-tyres` is the catalogue |
| Filters/sort left, cards right | Done | `CatalogueClient.jsx` (desktop sidebar + mobile drawer) |
| Product detail: image left, data right, no “Request to Buy” | Done | `client/app/(others)/tyres/[slug]/page.js`, `ProductBuyBox.jsx` |
| Buy one item, cart, wishlist | Done | `StoreProvider.jsx`, `ProductCard.jsx`, `ProductBuyBox.jsx`, `/cart`, `/wishlist` |
| Buying redirects to checkout | Done | `ProductBuyBox.jsx` → `/checkout` |
| Checkout collects missing customer information | Done | `CheckoutClient.jsx` (auth guard + address form + saved address) |
| Multiple payment options incl. COD and UPI | Done | `CheckoutClient.jsx`, `orderService.js`, Razorpay integration |
| Homepage matches supplied image / padding fixed | Done | `Navbar.jsx`, `app/(user)/page.js`, `Hero.jsx`, `LocalProof.jsx` |
| Audit of UI/UX, admin, user panel, functionality, bugs | This document | — |

---

## 3. UI/UX audit

### 3.1 Homepage

**Verified at 1440×900**

| Element | Target screenshot | Current build |
|---|---|---|
| Header height | 80 px | 80 px |
| Hero top / size | y=100, 1360×624 | y=100, 1360×624 |
| Hero left gutter | x=40 | x=40 |
| Local-proof top | y=790 | y=790 |
| Local-proof row | x=105 → 1334 (1230 wide) | x=105 → 1335 (1230 wide) |
| Horizontal overflow | none | 0 px |

The earlier double x-axis padding was removed. The page now uses one shared `max-w-[1440px] px-5 sm:px-8 lg:px-10` container, and the local-proof strip is centred at `max-w-[1230px]`, which is what the reference image does. Hero and card gaps were tuned to the reference (`sm:mt-[66px]`).

**Deliberate deviation:** the reference header has no wishlist/cart icons. They were added because the brief requires cart and wishlist access; they sit between the nav and the shop/account actions and keep the same pill language.

**Strengths**

- Clear hierarchy: local proof → tyre finder → brand story → catalogue → services → location.
- Consistent green/cream palette, 22 px card radius, and restrained hover motion.
- Responsive checks at 390, 768, 1024 and 1440 px show 0 horizontal overflow.
- Mobile hero keeps the main CTA pair and moves benefit chips above the headline.

**Recommendations**

- Consider a compact sticky “Cart” action on mobile if cart usage grows; currently the header keeps the cart but hides the wishlist icon at small widths.
- The hero uses a 624 px fixed height; very short laptop viewports will crop the image rather than the copy, which is acceptable, but a `min()` height would be more fluid.

### 3.2 Find Tyres / catalogue

**What works**

- Left filter rail: search, category, brand, tyre size, price range, availability, vehicle compatibility, sort.
- Right grid: 12 cards per page, newest-first by default, pagination, active-filter chips, clear-all.
- URL query string is kept in sync, so filtered catalogues are shareable and back/forward works.
- `/catalogue` permanently redirects to `/find-tyres` and preserves `q`, `brand`, `category`, `size`, price, availability and sort.
- Mobile uses a filter drawer instead of squeezing the sidebar.
- Cards expose stock state, price, size, brand, wishlist and add-to-cart without forcing a detail-page visit.

**UX notes**

- Filtering is debounced only for text search (250 ms); select changes fetch immediately. This feels responsive.
- Empty results are handled with a clear empty state.
- The listing uses the same visual system as the rest of the site rather than a second “shop” theme.

**Recommendations**

- Add a “clear search” button inside the search field on mobile.
- Consider preserving scroll position when returning from a product page (currently the browser restores it, but a `scrollRestoration` guard would make it deterministic).

### 3.3 Product detail page

**What works**

- Two-column hero: gallery on the left, buy box and price on the right.
- Quantity stepper capped by stock and by 20 units per line.
- Add to cart, Buy now, and wishlist with pressed state.
- Full specification table, compatibility list, fitting/delivery reassurance, related products.
- The old “Request to Buy” CTA is gone; the purchase path is direct.
- Out-of-stock state disables purchase actions and explains the next step.

**UX notes**

- “Buy now” adds to the existing cart and routes to checkout; this is conventional and avoids a second checkout implementation.
- The sticky buy box on desktop keeps the price visible while reading specifications.

**Recommendations**

- Add a small “View cart” link after add-to-cart so the confirmation is actionable.
- If a product has no image, the gallery should show a branded placeholder rather than an empty frame.

### 3.4 Cart, wishlist, checkout, order detail

**Cart**

- Quantity stepper, remove, line totals, order summary, empty state, continue-shopping link.
- Stock is re-validated on the server at checkout; stale local stock cannot oversell.

**Wishlist**

- Persists on the device, supports add-to-cart, remove, and empty state.
- Wishlist items are normalised into the same cart summary shape as catalogue cards.

**Checkout**

- Auth guard redirects to `/account?next=/checkout` and returns after sign-in.
- Address form prefilled from the signed-in user and the last saved address.
- “Save this address on this device” opt-in (`jm_address_v1`).
- Payment cards for COD, UPI, card and net banking; COD places the order immediately, online methods open Razorpay.
- Order is created before the gateway opens, so stock is reserved and the order can be retried from `/order/[id]`.
- **Fixed in this pass:** the cart is now cleared immediately after the order is created, so dismissing the Razorpay modal cannot create a duplicate order from the same cart. Previously the cart survived a dismissed payment.
- **Fixed in this pass:** checkout waits for local-store hydration before rendering the form, removing the empty-summary flash.

**Order detail**

- Status and payment badges, item snapshot, address, timeline, pay-again, cancel, and help panel.
- Online orders that are not paid can be retried; unpaid COD orders show the COD state correctly.

**Recommendations**

- Add an automatic expiry for online orders that remain unpaid (for example, cancel and release stock after 30–60 minutes).
- Clear cart and wishlist on logout, or namespace the storage keys by user id, for shared devices.
- Persist the address to the user profile rather than only `localStorage` if cross-device checkout matters.

### 3.5 Accessibility and interaction details

**Working**

- Icon-only header actions have `aria-label` and count-aware labels.
- Filter sidebar has an accessible name; quantity and status changes use `aria-live` where relevant.
- Form fields use real `<label>` elements; payment methods are radio inputs inside labelled cards.
- Buttons expose disabled states during network work.
- Reduced-motion users get the reduced-motion path via the existing motion director.

**Recommendations**

- The bulk-import modal should trap focus and close on `Escape`; it currently closes via the Close/Done buttons only.
- Payment cards use `sr-only` radios, so keyboard focus is invisible on the card. Add `focus-within` ring styling.
- Add `aria-describedby` links from form errors to the relevant fields; the current checkout error is a single alert above the form.

---

## 4. Admin feature audit

### 4.1 Dashboard

- New **Stock by brand** bar chart: units and SKU count per brand, top 8 brands, with accessible text values.
- New **Stock bands**: out of stock, 1–4 units, 5–19 units, 20+ units, with counts and percentages.
- New **Order revenue** card: paid order value and count.
- New **Orders · last 7 days** bar chart with daily order counts and hover values.
- Existing cards for products, customers, purchase requests, pending approvals and low stock remain.
- **Fixed in this pass:** the 7-day trend is now grouped and keyed in IST (`+05:30`), so a Mumbai-based server no longer shifts the chart by one day.

**Audit notes**

- The chart is dependency-free CSS/SVG-free bars, which keeps the admin bundle small and matches the existing visual language.
- Stock aggregates only include `active: true` products, which is correct for sellable stock, but archived stock is invisible by design.
- Only the top 8 brands are charted; the rest are omitted rather than grouped as “Other”. Acceptable for a small shop, worth revisiting at scale.

### 4.2 Orders

- New `Orders` section in `AdminConsole` with `ShoppingBag` navigation item.
- Search by order id, customer name, phone or email; filter by status; pagination.
- Detail panel shows items, address, notes, payment method/status, timeline.
- Actions: move status through placed → confirmed → packed → shipped → delivered, mark paid offline, record refund.
- Cancelling an order restores reserved stock and records the reason.
- Server guards prevent moving cancelled orders back into fulfilment and treat delivered orders as final.

**Audit notes**

- Changing the status select to the current value still sends a request and appends a duplicate history entry. Low impact, but it should be a no-op.
- Selecting “Cancelled” is immediate and irreversible; add a confirmation dialog, matching the customer-side cancel confirmation.
- “Mark refunded” records the refund but does not call Razorpay’s refund API. This is documented as an offline accounting action; if live refunds are required, wire the Razorpay refund endpoint.

### 4.3 Products and bulk import

- New **Bulk import** button opens a modal with column guidance and a downloadable CSV template.
- Accepts `.xlsx`, `.xls`, `.csv`; first sheet, header row 1.
- Limits: 1,000 rows and 6 MB per file.
- Maps common aliases (`price`/`mrp`/`rate`, `stock`/`qty`, `rim`/`rimsize`, etc.).
- Skips duplicate SKUs, reports row-level validation errors, and inserts the rest.
- New products get a slug, formatted tyre size, low-stock flag, timestamps and an audit entry.
- Existing single-product create/edit/stock/image flows are unchanged.

**Audit notes**

- Duplicate SKU rows are counted as `skipped` but also included in the red row-error list. This is honest but visually noisy; split “skipped” from “failed” in the result panel.
- The `type` alias is claimed by both `category` and `tyreType`. A sheet that uses a single `type` column will be read as category. The template avoids this by using `category` + `tyreType`; document that in the help text.
- `imageUrl` is stored as-is. Validate `http(s)` URLs or prefer uploads to avoid broken/hotlinked images.
- Import is per-row, not all-or-nothing. That is the right trade-off for a 1,000-row sheet, but the UI should say “valid rows were imported” explicitly when some rows fail.

### 4.4 Customers

- Customer detail now shows both storefront orders and legacy purchase requests, with counts and values.
- New **Delete customer account** action:
  - requires confirmation;
  - refuses self-deletion;
  - only deletes `role: customer`;
  - removes sessions and password-reset links;
  - writes an audit log with session/reset counts;
  - leaves order/request snapshots for accounting.
- After deletion, the customer’s session is revoked and `/api/auth/me` returns `user: null`.

**Audit notes**

- Keeping name/phone/email in historical order snapshots is deliberate for invoices and accounting, but it means “delete account” is not full erasure. Document the retention policy and provide a separate PII-redaction process if required.
- The UI removes the row optimistically after deletion; a failed request restores the error state but does not re-fetch the list. Minor.

---

## 5. User panel code audit

| Area | Implementation | Assessment |
|---|---|---|
| Store state | `client/components/store/StoreProvider.jsx` | Clean context API, hydration guard, quantity caps, memoised totals, defensive localStorage parsing. |
| Cart page | `CartPageClient.jsx` | Complete empty/filled states, quantity controls, totals, checkout CTA. |
| Wishlist page | `WishlistClient.jsx` | Persists, removes, and adds to cart with the correct summary shape. |
| Checkout | `CheckoutClient.jsx` | Auth guard, saved address, COD/UPI/card/netbanking, Razorpay script loading, demo fallback, clear error handling. |
| Order detail | `OrderDetailsClient.jsx` | Server-provided initial order, pay-again, cancel, timeline, responsive summary. |
| Account dashboard | `AccountDashboard.jsx` | Shows storefront orders alongside legacy purchase requests. |
| API bridge | `client/lib/backend.js` | Server-side fetch helpers and new `getOrder`. |
| Navigation | `Navbar.jsx` | Cart/wishlist counts, accessible labels, active-route styling, mobile menu. |

**Code quality notes**

- The store summary deliberately strips product data down to id/slug/name/brand/category/size/image/price/stock/demo. That keeps localStorage small and avoids stale nested objects.
- `addToCart` clamps to 20 units and to the last known stock; `updateQty` clamps to the stored stock or 20.
- Checkout revalidates stock on the server, so local quantity caps are a UX guard, not the source of truth.
- Error paths are visible to the user and do not leave the button stuck in a loading state.
- The new order flow is additive: legacy purchase requests and their payment/admin screens still work.

**Weaknesses**

- Cart, wishlist and address are device-local. They do not follow the customer to another browser and persist after logout.
- The order page is reachable by order id, but the server also checks ownership, so an id alone is not enough to read someone else’s order.
- There is no “forgot to apply saved address” management screen; the address is overwritten on the next checkout.

---

## 6. Functional verification

All checks were run against the local MongoDB database and the running Next.js/Express apps.

| Suite | Result | Evidence |
|---|---|---|
| Next.js production build | **Pass** | `npm run build` — compiled, linted, 20/20 static pages, all routes emitted |
| Architecture audit | **Pass** | 13 collection models, 68 method/path routes, 69 import-clean acyclic modules |
| API acceptance | **Pass** | 38 checks |
| Middleware boundaries | **Pass** | 9 checks (JSON type, malformed/empty/oversize body, origin spoofing, admin guard, webhook limit, 404, upload 404) |
| Route contracts | **Pass** | 56 method/path and role checks across 53 routes |
| Order end-to-end | **Pass** | 23 checks: create product → register → COD order → stock decrement → history → admin search → cancel/restore → paid → shipped → delivered → refund → customer detail → bulk CSV import → delete customer/session revoke |
| Browser flows | **Pass** | 9 checks: homepage geometry, find-tyres cards/sidebar, PDP buy box, wishlist persistence, admin stock chart, admin orders, bulk-import dialog, delete-customer control, no console errors |
| Responsive overflow | **Pass** | `/`, `/find-tyres`, `/cart`, `/checkout`, `/wishlist` at 390, 768, 1024 and 1440 px — 0 px horizontal overflow, 0 page errors |

**Not covered by automated checks**

- Real Razorpay capture with live keys (the integration is exercised in demo mode and by server-side signature verification code).
- Real SMTP delivery (email is log-only in the current environment).
- Real Cloudflare R2 upload (local development storage is used).
- Multi-user concurrency beyond the order stock guard.

---

## 7. Bugs found and fixed during this pass

| Bug | Impact | Fix |
|---|---|---|
| `totalPaise is not defined` in the order audit insert | Every COD/online order returned HTTP 500 | Replaced with the computed `subtotalPaise` in `server/services/orderService.js` |
| `orders` missing from the admin section allowlist | `/admin/orders` returned 404 even though the UI existed | Added `orders` to `client/app/(admin)/admin/[[...section]]/page.js` |
| Homepage had duplicate x-axis containers / excessive padding | Hero and local-proof did not match the reference | Single 1440 container; local-proof inset to 1230; header/hero/gap tuned to the reference |
| Homepage nav sat 10 px lower than the reference | Visual mismatch | Reverted header to 80 px and added the 20 px page top gap |
| 7-day order trend used local midnight against UTC grouping | Chart could shift by one day on IST servers | Grouped and keyed the trend in `+05:30` |
| Checkout kept the cart after a dismissed Razorpay modal | Customer could place a duplicate order from the same cart | Clear the cart as soon as the order is created |
| Checkout rendered an empty summary before hydration | Visible flash / confusing empty state | Gate the form on `ready` |
| Wishlist “add to cart” passed the wrong shape | Cart line could lose its tyre size | Normalise to `{ id, slug, name, brand, category, tyre: { size }, images, pricePaise, stockQty, isDemo }` |
| Legacy contract tests expected 503 for configured payments | `test:contracts` failed in live-configured environments | Accept the environment-valid 400/401 or 503 responses |
| `/catalogue` links still appeared across sections | Users hit a redirect or dead route | Replaced user-facing links with `/find-tyres`; kept `/catalogue` as a redirect |

---

## 8. Remaining risks and recommended fixes

### P1 — Production data integrity

1. **Standalone MongoDB has no multi-document transactions.**  
   `withTransaction` falls back to running the callback without a session on standalone MongoDB. Order creation now validates every line before decrementing, which removes the common “first item decremented, second item out of stock” failure. A race between validation and update can still leave a partial decrement, and cancellation can restore stock before the order update fails.  
   **Recommendation:** run MongoDB as a single-node replica set in production so the existing transaction path is active. If standalone must remain, add compensating rollback around the decrement/restore loops.

2. **Abandoned online payments hold stock indefinitely.**  
   An online order is created with `stockReserved: true`; if the customer closes Razorpay and never returns, the stock stays reserved.  
   **Recommendation:** add a scheduled job that cancels unpaid online orders after 30–60 minutes and releases stock, or reserve stock only after gateway authorisation.

### P2 — UX and account behaviour

3. **Device-local cart/wishlist/address.**  
   Persists after logout on shared devices and does not sync across browsers.  
   **Recommendation:** clear store keys on logout, or namespace them by user id; persist the address to the user profile.

4. **Admin order cancellation has no confirmation.**  
   Selecting “Cancelled” immediately restores stock and closes the order.  
   **Recommendation:** add a confirm dialog and disable the select while the request is in flight.

5. **Bulk-import skipped rows look like errors.**  
   Duplicate SKUs appear in the red row-error list even though they were intentionally skipped.  
   **Recommendation:** render `skipped` and `failed` as separate lists.

6. **Bulk-import modal lacks focus trapping/Escape.**  
   Keyboard users can tab behind the dialog.  
   **Recommendation:** use a focus trap and close on Escape.

### P3 — Polish

7. **Payment card focus ring.** The `sr-only` radio focus is not visible on the card; add `focus-within` styling.
8. **`type` alias collision** in bulk import (`category` vs `tyreType`). Document the accepted headers in the modal or remove the ambiguous alias.
9. **No image URL validation** in bulk import. Accept only `http(s)` or uploaded assets.
10. **Admin customer deletion is not full erasure** because order/request snapshots retain name, phone and email. Document retention and add a redaction path if needed.
11. **Status select can append duplicate history** when the current value is re-selected. Skip the request when the value is unchanged.
12. **No committed order-route contract test.** The 23-check order script lives in the QA workspace, not `server/tests/`. Add it as `server/tests/test-orders.cjs` so future changes are guarded.

---

## 9. Recommended next steps

1. Put MongoDB behind a single-node replica set and re-run the 23-check order script against it to exercise the real transaction path.
2. Add the unpaid-order expiry job and a small admin “expired/cancelled” filter.
3. Move address storage to the user profile and clear device store keys on logout.
4. Add the order e2e script to `server/tests/` and include the new order routes in the contract matrix.
5. Add a confirmation step and duplicate-history guard to admin order status changes.
6. Polish the bulk-import result panel (skipped vs failed) and add focus trapping to the modal.
7. Run a final visual pass at 390, 768, 1024 and 1440 px after any design changes; the current layout has 0 horizontal overflow at all four widths.

---

## 10. Key files changed or added

### Server

- `server/models/OrderModel.js` — order schema, statuses, payment methods, indexes.
- `server/services/orderService.js` — create/list/get, stock reservation, payment start/verify/demo, cancel, status, paid, refund.
- `server/controllers/orderController.js`, `server/controllers/adminOrderController.js`.
- `server/routes/orderRoutes.js`, `server/routes/adminOrderRoutes.js`.
- `server/controllers/dashboardController.js` — stock/order aggregates, IST trend.
- `server/controllers/adminProductController.js` — Excel/CSV bulk import.
- `server/controllers/adminCustomerController.js` — customer deletion + session/reset revocation.
- `server/services/notificationService.js` — order placed/status notifications.
- `server/models/index.js` — order indexes registered.
- `server/tests/test-contracts.cjs`, `server/tools/verify-architecture.cjs` — updated for the new routes/models.

### Client

- `client/components/store/StoreProvider.jsx` — cart/wishlist context.
- `client/components/store/CartPageClient.jsx`, `CheckoutClient.jsx`, `WishlistClient.jsx`, `OrderDetailsClient.jsx`.
- `client/app/(others)/cart/page.js`, `checkout/page.js`, `wishlist/page.js`, `order/[id]/page.js`.
- `client/components/catalogue/CatalogueClient.jsx`, `ProductCard.jsx`, `ProductBuyBox.jsx`.
- `client/app/(user)/find-tyres/page.js`, `client/app/(others)/catalogue/page.js` (redirect).
- `client/components/admin/Dashboard.jsx`, `Orders.jsx`, `Products.jsx`, `Customers.jsx`, `AdminConsole.jsx`.
- `client/components/layout/Navbar.jsx`, `client/app/(user)/page.js`, `client/components/sections/Hero.jsx`, `LocalProof.jsx`.
- `client/components/account/AccountDashboard.jsx` — order history.
- `client/lib/backend.js` — `getOrder`.

---

## 11. Verification commands

```bash
# Frontend
cd client
npm run build

# Backend
cd server
npm run test:architecture
npm run test:middleware
npm run test:contracts
npm run test:api

# Browser flows (requires both apps running and Chrome)
NODE_PATH=client/node_modules CHROME_PATH="/path/to/chrome" node <order-browser-qa>.cjs
```

The local dev servers used for verification were the Next.js app on `http://127.0.0.1:3000` and the Express API on `http://127.0.0.1:4000`.
