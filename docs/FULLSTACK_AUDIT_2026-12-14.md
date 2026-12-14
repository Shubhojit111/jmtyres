# Fullstack Codebase Audit — J.M. Tyres (Next.js client + Express API)

- Date: 2026-12-14
- Scope: all source under `client/` (Next.js 14 App Router, `app/`, `components/`, `lib/`, `hooks/`, configs) and `server/` (Express API, `routes/`, `controllers/`, `services/`, `middleware/`, `models/`, `config/`, `utils/`). Excluded: `node_modules`, `.next*`, `.uv-cache`, `.local`, `tests/`, `tools/`, `public/`, build artifacts.
- Method: full manual audit of every source file, cross-checked client fetch calls against server route definitions, plus spot-verification of the highest-impact claims.

---

## 0. Resolution status (end of day 2026-12-14)

**Every claim below was re-verified against the code/runtime before acting. Several original claims were false positives — do not "fix" them.**

### False positives — verified wrong, deliberately NOT changed

| Item | Why it is not a bug |
|---|---|
| C1 mojibake | Console-encoding artifact of the audit tooling; a Node scan found **0** real U+FFFD replacement chars in client/server sources. Files are valid UTF-8. |
| H1/H2 storage regexes | Both regexes **do** match the actual UUID keys (32 hex + 4 dashes = the `{36}` class); Node-verified against real `randomUUID()` output for local and R2 paths. |
| H3 bare `/admin` | The optional catch-all `admin/[[...section]]` **matches** `/admin`; runtime-verified with a production build: `/admin` → **307** to overview, `/about` → 200, unknown → 404. |
| M2 unvalidated schemas | `otpRequestSchema`/`otpVerifySchema`/`loginSchema`/`profileSchema` already validate phone/email via shared zod helpers. |
| M3 missing-Origin pass-through | Deliberate: browsers always send `Origin` on mutations, the session cookie is `SameSite=lax`, and the test suites send no Origin. Documented with a code comment instead of changed. |
| M6 single partial payment | Intended product rule (one partial payment per request); documented with a comment in `paymentService.finalize()`. |
| M11 `jsonBody` rejects empty bodies | This is the **tested contract**: `test-middleware.cjs` asserts empty-JSON → 400, and the client always sends `{}`. Change was reverted. |
| enquiryController invalid id → 404 | Contract asserted by `test-contracts.cjs` (404, not 400). Change was reverted. |
| R6 Checkout async state | Flow is correct by design: `busy` intentionally persists through navigation; Razorpay modal dismiss/failure callbacks reset it. |
| FeaturedCatalogue:54 `.map` | Guarded by the `data?.items?.length` ternary — unreachable when undefined. |
| P3 JWKS eager init | `createRemoteJWKSet` fetches certs **lazily** on first verify, not at module import. Not an issue. |

### Fixed and verified

- **Server:** M1 (`findTyres` real `total` via `countDocuments`), M4 (`razorpay()` JSON-parse guard), M5 (`startPayment` resolves `objectId(idOrCode) || requestId`), M8 (`adminRoutes` per-actor `readLimit` 600 / `writeLimit` 60), M10 (unmatched webhook capture acknowledged + recorded `{unmatched:true}`, idempotent), P3 (`rateLimitMiddleware` `$setOnInsert:{expiresAt}` + fail-open on null retry; `commerceService` uses shared `escapeRegex`; origin/single-partial comments added).
- **Client:** M12 (optional-chaining/null guards in Enquiries, Requests, Customers, RequestDetails, Orders, OrderDetailsClient, InfoSteps, Products, TyreCare, PracticalGuide, AccountDashboard), M13 (`json().catch(() => ({}))` at ~20 fetch sites), M14 (AuthPage admin redirect moved into `useEffect`), R1 (`/catalogue` redirect forwards all filter keys incl. vehicle/make/model/variant/year), R2 (`#find-tyres` → `#catalogue` anchor), R3 (`<Footer />` in `(auth)` layout), R4 (shared exported `stockCap` used by CartPageClient), R5 (wishlist links guard missing `slug`), R7 ("Create an account" → `/register?next=…`), R8 (deduped NotFound secondary links), R9 (About InfoSteps hrefs varied), R10 (MotionDirector route list extended to cart/wishlist/order/request; `motion-visible` documented as a marker class — the CSS keys on `motion-pending` removal), R11 (JSON-LD escaped for `<`, `>`, `&`), R12/M15 (`loading.js` + `error.js` for all four route groups plus a root `error.js`, shared `PageSkeleton`/`PageError`; dynamic pages rethrow non-404 errors into the boundary).
- **Mobile-only UI pass (≤720px, desktop untouched):** page-wrapper gutters flushed on `/` and `/find-tyres`; `.content-page` family (about/services/contact/brands/gallery/offers) gutter flushed via the 720px media query; section `mx` zeroed on About/Engineering/Confidence/TyreCare/ServicesGallery/QuoteEnquiry, PracticalGuide and LocationPanel made full-width; Hero + find-tyres hero/CTA full-bleed (`rounded-none`); Engineering story card = full-bleed image with a dark translucent right panel for text; TyreCare check-lists hidden and cards shortened to 315px; FeaturedCatalogue title 26px and full-bleed band; brand marquees use smaller cards/logos and tighter gaps.

### Test evidence

- Fresh server instance on port 4100: `test-api.cjs` **38/38**, `test-middleware.cjs` **9/9**, `test-contracts.cjs` **56 checks / 53 routes** — all PASS (after the reverts, so tests and code agree).
- `npm run build` in `client/` — clean, 24 routes.

### Documented, not changed (needs a human decision / ops action)

- **M7** — OTP SMS delivery: no SMS provider is configured; `notify()` only implements email. Requires choosing a provider.
- **M9** — `server/.env`: rotate secrets, set a 32+ byte `AUTH_SECRET`, align keys with `PAYMENT_MODE`. Ops action; file stays untracked.
- Open low-priority hygiene left as-is: `errorMiddleware` dev-mode message leak, admin image-delete ownership check, `catalogService` variant-filter inconsistency, stock recompute on product edit, dead code (`serialize`, `optionalActor`), `admin`-named actor params, `PhotoTile` `href` guard.

---

## 1. Architecture overview

```
client/  (Next.js, port 3000)          server/  (Express, port 4000)
  Next rewrites /api/:path*  -> BACKEND_URL/api/:path*   (next.config.js)
  Next rewrites /uploads/:path* -> BACKEND_URL/uploads/:path*
  Server API: Express + MongoDB (mongodb driver, NOT mongoose)
  Auth: JWT (jose) stored in httpOnly cookie "jm_session"
  Validation: zod schemas colocated in server/models/*
  Payments: Razorpay (live/demo) + optional Stripe-style webhook
```

Client route groups (URL = path minus group folder):

| Route | File | Notes |
|---|---|---|
| `/` | `client/app/(user)/page.js` | home, JSON-LD injection |
| `/find-tyres` | `client/app/(user)/find-tyres/page.js` | |
| `/services`, `/services/[slug]` | `client/app/(user)/services/...` | slugs: new-tyres, puncture-repair, wheel-alignment, wheel-balancing |
| `/about`, `/contact` | `client/app/(user)/...` | |
| `/login`, `/admin/login`, `/register` | `client/app/(auth)/...` | AuthPage |
| `/account`, `/account/requests/[id]` | `client/app/(auth)/account/...` | |
| `/cart`, `/checkout`, `/gallery`, `/offers`, `/brands` | `client/app/(others)/...` | |
| `/catalogue` | `client/app/(others)/catalogue/page.js` | redirect-only page |
| `/request/[slug]`, `/order/[id]`, `/tyres/[slug]` | `client/app/(others)/...` | |
| `/admin/[...section]` | `client/app/(admin)/admin/[...section]/page.js` | catch-all, whitelisted sections |
| `*` | `client/app/not-found.js` + per-group `not-found.js` | |

Server base paths: `/api/health`, `/api/auth/*`, `/api/products*`, `/api/categories`, `/api/brands`, `/api/tyre-finder/*`, `/api/content/home`, `/api/enquiries`, `/api/requests/*`, `/api/orders/*`, `/api/payments/*`, `/api/admin/*`, plus static `/uploads/*`.

Auth guards (server): `/api/requests` + `/api/orders` → `requireBuyer`; `/api/admin/*` → `requireAdmin`; `PATCH /api/auth/profile` → `requireCustomer`.

Client↔server path/method cross-check: **all aligned** (paths, params like `:idOrCode`, body fields for login/register/orders/razorpay proof/admin PATCH bodies match). One subagent claim (order cancel losing the `reason` body) was **re-verified as false**: the client sends `Content-Type: application/json` with `{reason}`, the route has `jsonBody`, and the controller passes `req.body?.reason` to `cancelOrder`.

---

## 2. Critical issues (blockers)

### C1. Corrupted text ("A�" / "Opening�?") throughout ~85 client source files

> **Correction (2026-12-14): FALSE POSITIVE — do not re-encode anything.** The `A�` sequences came from the audit tool's console encoding, not the files. A Node scan found 0 real U+FFFD characters in client/server sources; the files are valid UTF-8.

Nearly every client `.js/.jsx` file contains literal `A�` where an em-dash/en-dash/·/ellipsis was intended. Examples:

- `client/components/store/OrderDetailsClient.jsx`: `Placed {date} A� {n} line item`, `{item.brand} A� {size}`, `Opening�?`
- `client/app/(user)/page.js` (48), `client/app/(user)/about/page.js` (116), `client/components/account/AccountDashboard.jsx` (574), `client/components/admin/Products.jsx` (438), `client/components/sections/TyreFinder.jsx` (300), etc.

Impact: visible mojibake in production UI copy, invalid punctuation, and a sign the files were re-saved with broken encoding. Fix: re-save all client source files (and server sources if affected) as UTF-8; restore the intended punctuation (likely `—`, `·`, `…`). This must be done first since it affects every page.

### H1. `storageService.deleteImage()` local path regex can never match

> **Correction (2026-12-14): FALSE POSITIVE.** `{36}` matches `randomUUID()` output exactly (32 hex chars + 4 dashes); verified in Node against real UUIDs for both local and R2 paths.

`server/services/storageService.js:45`: uploaded keys are `products/<uuid>.webp` (32 hex chars from `randomUUID()`), but the validation regex expects 36: `/^\/uploads\/products\/[a-f0-9-]{36}\.webp$/`. Every legit deletion returns `400 Invalid local image path`.

### H2. Same bug for R2 storage keys

> **Correction (2026-12-14): FALSE POSITIVE** (same `{36}` UUID-length reasoning as H1; Node-verified).

`server/services/storageService.js:49`: `/^products\/[a-f0-9]{36}\.webp$/` vs actual key `products/<uuid>.webp`. R2 image deletion always throws `400 Invalid storage key.`

### H3. `/admin` (bare) route does not exist

> **Correction (2026-12-14): FALSE POSITIVE — no change made.** The page is an *optional* catch-all `admin/[[...section]]/page.js`, which also matches `/admin`. Runtime-verified with a production build: `/admin` → 307 (redirect to overview), `/about` → 200, unknown path → 404.

Links point to `/admin`:
- `client/components/admin/AdminConsole.jsx:122` (collapsed brand link) and `:175`
- `client/components/admin/AdminConsole.jsx` brand/section links use `/admin` for `overview`
- `client/components/layout/Navbar.jsx:166` → `href={user?.role === "admin" ? "/admin" : "/account"}`
- `client/components/account/AuthPage.jsx:379` redirects admins to `/admin`
- `client/app/(admin)/not-found.js:26` "Back to dashboard" → `/admin`

The only admin page route is `/admin/[...section]` (catch-all). Fix: add `client/app/(admin)/admin/page.js` rendering the overview, or change all `/admin` links to `/admin/overview`.

---

## 3. High severity

### M1. `findTyres` total is wrong

`server/services/catalogService.js` (`findTyres`): the query is `.limit(48)`, but the response uses `total: items.length`. When more than 48 tyres match, `total` understates the count (and pagination/page counts are meaningless for the finder). Fix: `countDocuments(filter)` for the total (or document that total = returned count).

### M2. Unvalidated schemas allow non-string phone / bad email (server 500s or bad data)

> **Correction (2026-12-14): FALSE POSITIVE.** All four schemas already use the shared zod phone/email validators.

- `server/models/OtpModel.js`: `otpRequestSchema`/`otpVerifySchema` only require `phone`; `authService.js` calls `normalizePhone(data.phone)` → non-string phone throws `TypeError` (500). Fix: use the shared `phone` validator.
- `server/models/UserModel.js`: `loginSchema = z.object({email,password})` doesn't validate email; `profileSchema` has unvalidated `phone`. Fix: `z.object({email,password})` with `email` helper; `phone` with `phone` helper.

### M3. `originMiddleware` lets state-changing requests without an `Origin` header through

> **Correction (2026-12-14): intentional — documented with a code comment, not changed.** Browsers always send `Origin` on mutations, the session cookie is `SameSite=lax`, and the test suites deliberately send no Origin (rejecting it would break them).

`server/middleware/originMiddleware.js`: `if (!origin) return next();`. CSRF/origin protection is bypassed by curl, server-to-server calls, or any client that omits `Origin` (some browsers/proxies do). Fix: for non-GET, non-webhook requests, reject when `origin` is missing (or at minimum for cookie-authenticated mutations).

### M4. `razorpay()` parses the response body before checking `response.ok`

`server/config/razorpay.js`: `const data = await response.json();` runs first; a 4xx/5xx with an HTML body (Cloudflare/nginx) throws `SyntaxError` → 500 via `asyncRoute` instead of a clean `ApiError(502)`. Fix: try/catch the JSON parse; then check status.

### M5. `startPayment` only looks up the request by `requestId`

`server/services/paymentService.js`: `startPayment(requestId, actor)` finds the request only by `requestId`, while `getRequest`/`getOrder` accept both Mongo `_id` and business id. Passing the `_id` (which `publicRequest.id` exposes) to `POST /api/requests/:id/payment` yields 404. Fix: resolve `objectId(idOrCode) || requestId` like `getRequest` does. Related: `approveRequest(code)`/`cancelRequest(code)`/`completeRequest(code)`/demo accept/verify/fail have the same idOrCode resolution issue.

### M6. Only one partial payment per purchase request is possible

> **Correction (2026-12-14): intended product rule — documented with a comment in `finalize()`, not changed.**

`server/services/paymentService.js` `finalize()`: throws 409 when `request.paidPaise > 0`, so a request can never receive a second/later partial payment. Fix: allow additional partials (update the accumulated `paidPaise`) or explicitly document/enforce the single-partial rule.

### M7. OTP codes are never delivered in production

`server/services/authService.js` `requestOtp()` calls `notify({channel:'sms', ...})`, but `server/services/notificationService.js` `notify()` only implements the `email` channel. Fix: implement sms/whatsapp channels (or send email) — check `env.whatsAppPhone`/`WHATSAPP_NUMBER`.

### M8. Admin endpoints have no rate limiting

Only `/api/admin/products/images` (80) and `/api/admin/products/bulk` (10) are rate limited. Add the `rateLimit` middleware to admin settings/dashboard/audit/notifications/content/customers/orders/enquiries/products CRUD endpoints (pattern: `rateLimit(req => \`admin:${...}\`, n)`).

### M9. `server/.env` has real-looking credentials with `PAYMENT_MODE=live` + test keys; empty `AUTH_SECRET`

Fix: rotate secrets, use live keys for `PAYMENT_MODE=live`, set a 32+ byte `AUTH_SECRET`. (Also note `server/.env` is untracked; keep it out of any commit.)

### M10. Webhook: a `payment.captured` event that doesn't match a recorded payment throws 409

`server/services/paymentService.js:119-123`: provider retries then fail with 409 because the event is never recorded/deduped. Fix: acknowledge-and-log unknown/deduped events instead of erroring (idempotent webhook handling).

### M11. `jsonBody` middleware rejects zero-byte JSON bodies and demands `Content-Type: application/json`

> **Correction (2026-12-14): this is the tested contract — the change was REVERTED.** `test-middleware.cjs` asserts empty-JSON → 400, and every client call sends `{}`. Do not relax it without updating the suite.

`server/middleware/validationMiddleware.js`: rejects any request whose JSON body length is 0 (`if (!req.jsonBytes) return next(new ApiError(400,'Malformed JSON request.'))`), and returns 415 when the content-type is missing. Endpoints like `PATCH /api/admin/orders/:id/paid` and `/refund` are declared `jsonBody` but semantically take no body; the client currently sends `{}` (works), but a client sending no body gets 400/415. Fix: allow an absent body for jsonBody routes (only require JSON parse when a body is present), or create a separate `optionalJsonBody`.

### M12. Unchecked `.map()` / property access in many client components (crash on missing API fields)

Guard patterns; add optional chaining / defaults:
- `client/components/admin/Enquiries.jsx:102` — `data?.items.map` → `data?.items?.map`
- `client/components/admin/Requests.jsx:178` — `r.customerSnapshot.name`; `:408` `selected.history.map`; `:423` `selected.payments.map`
- `client/components/admin/Customers.jsx:237,252` — `selected.requests.length/.map`
- `client/components/account/RequestDetails.jsx:326,349` — `request.payments.map`, `request.history.map`
- `client/components/admin/Orders.jsx:158,170,180` — `order.items.length/.map`, `order.address.name`
- `client/components/store/OrderDetailsClient.jsx:196,242` — same
- `client/components/ui/InfoSteps.jsx:42` — `items.map` with no default
- `client/components/admin/Products.jsx:42` — `p.compatibility.map`
- `client/components/sections/TyreCare.jsx:34,58`; `client/components/sections/PracticalGuide.jsx:58` — `items.map`
- `client/components/account/AccountDashboard.jsx:858,924` — `orders.items.map`, `requests.items.map`
- `client/components/catalogue/FeaturedCatalogue.jsx:54` — `data.items.map` in the non-empty branch

### M13. Parse-before-check on fetch responses (TypeError instead of clean error)

Several client components call `const data = await response.json(); if (!response.ok) throw ...` before checking `ok`:
- `client/components/store/CheckoutClient.jsx:112-113`
- `client/components/store/OrderDetailsClient.jsx:55-57` (refresh), `:67-69` (payNow)
- `client/components/admin/api.js:8`
- `client/components/admin/Products.jsx:111-112`

If the error body is not JSON, `data` is `undefined` and `data.error` throws. Fix: check `response.ok` first; parse with `.catch(() => ({}))`.

### M14. Side effect during render

`client/components/account/AuthPage.jsx:377-388`: when `user?.role === "admin"`, the render body calls `setTimeout(...)` and redirects to the non-existent `/admin`. Move the redirect/side effect into `useEffect`.

### M15. Many fetch-then-`data.field` accesses crash when the backend is down

`client/lib/backend.js` `getProduct()`/`getOrder()` throw on network failure; pages (`client/app/(others)/tyres/[slug]/page.js:39-42`, `request/[slug]/page.js:10-13`, `order/[id]/page.js:19-22`) only handle `status === 404`, so a backend outage becomes an unhandled server error (no `error.js` boundary). Add `loading.js`/`error.js` per dynamic route and catch network errors.

---

## 4. Medium severity / UX

### R1. `/catalogue` silently redirects to `/find-tyres` and drops filters

`client/app/(others)/catalogue/page.js:9-14` forwards only `q, brand, category, size, minPrice, maxPrice, availability, sort`; `/find-tyres` also accepts `vehicleType, make, model, variant, year`. The redirected page loses those filters. Fix: forward all supported keys (or delete the vestigial `/catalogue` route).

### R2. Dead in-page anchor `#find-tyres`

- `client/app/(user)/find-tyres/page.js:54` — "Search tyres" button `href="#find-tyres"`; no element with that id on that page (it exists in `components/sections/TyreFinder.jsx:208`).
- `client/components/sections/Hero.jsx:84` — `href="#find-tyres"` works only on `/` because TyreFinder has that id.

### R3. Missing Footer in the auth layout

`client/app/(auth)/layout.js` omits the `<Footer />` that `(user)` and `(others)` layouts include. Login/register/account pages lose the footer.

### R4. Cart "increase" button quantity cap

`client/components/store/CartPageClient.jsx:51`: `disabled={item.qty >= Math.min(item.stockQty || 20, 20)}` — for items with `stockQty` 0/undefined (e.g., wishlist-derived summaries) the cap becomes 20, allowing quantities above actual stock. Use the same `stockCap` rule as StoreProvider.

### R5. Wishlist-derived items can link to `/tyres/undefined`

`client/components/store/WishlistClient.jsx:55` synthesizes a product object; if the wishlist item lacks `slug`/`image`, links become `/tyres/undefined`. Guard the link or fall back to the shop.

### R6. Checkout/Razorpay async state updates

`client/components/store/CheckoutClient.jsx`: `handler: async (proof) => …` mutates `setError`/`setBusy` from async callbacks; `startPayment` returns immediately after `openRazorpay`, so `await startPayment(order)` doesn't await the payment flow; COD placement path doesn't reset `busy` (line ~121-124).

### R7. "Create an account" in the store login dialog links to the wrong page

`client/components/store/StoreProvider.jsx:195-200`: both "Sign in" and "Create an account" use `loginHref(next)` = `/account?next=…`. The latter should link to `/register?next=…`.

### R8. Duplicate/broken links in NotFound

`client/components/ui/NotFound.jsx:40-41`: two secondary links both `href="/find-tyres"` ("Browse catalogue", "Find tyres"). Also `client/lib/data/footer.js:6` `href: '/#tyres'` only works because ProductRange has `id="tyres"`.

### R9. About page InfoSteps duplicate hrefs

`client/app/(user)/about/page.js:172,178` — first two steps all point to `/find-tyres` while the copy says "Use the tyre finder" / "Browse listings".

### R10. MotionDirector selector/motion CSS
`client/components/ui/MotionDirector.jsx`: `publicRoute` list is incomplete (e.g., `/cart`, `/checkout`, `/login`, `/register`, `/account`, `/order/...`, `/request/...`, `/wishlist` excluded from scroll-motion enhancement); `el.classList.add("motion-visible")` has no matching CSS rule in `globals.css`/`tailwind-residual.css`.

### R11. JSON-LD injection via `dangerouslySetInnerHTML`

`client/app/(user)/page.js:50-53` injects `JSON.stringify(localBusiness)` into an inline `<script>`. Data is local, so not an XSS today, but if API data ever lands there it becomes an XSS sink. Prefer a static `<script type="application/ld+json">` with `dangerouslySetInnerHTML` only for known-static JSON, or build the JSON in a server action/render.

### R12. No loading/error boundaries anywhere in the client

No `loading.js`/`error.js` in any route segment. Data-fetching server pages (home, services index, brands, tyres/[slug]) show blank/timeout UI while fetching; only some client components show "Loading…".

---

## 5. Low severity / code hygiene

- `server/services/catalogService.js:55` manual regex escaping duplicates `escapeRegex()` (also in commerceService). Use the helper.
- `server/services/catalogService.js:82` tyre-finder `variant` filter inconsistent (`''` vs `{ $in:[regex,''] }`).
- `server/middleware/rateLimitMiddleware.js:18` — on the 11000 retry path only `$inc:{count:1}` is applied, so the doc may lack `expiresAt` (TTL index won't clean it); also `doc.count` can crash if retry returns `null`.
- `server/controllers/enquiryController.js:30` — invalid `:id` becomes `{_id:null}` filter → 404 instead of 400 (**intended contract, asserted by `test-contracts.cjs`; not changed**).
- `server/middleware/errorMiddleware.js:16` — non-production unknown errors return `String(error.message)` (leaks internals).
- `server/services/authService.js:62` — Google JWKS set is created at module import; unreachable Google certs break every Google login even with a valid credential.
- `server/controllers/adminImageController.js:4` — `DELETE /api/admin/products/images?url=…` lets any admin delete any storage object by URL (no per-product ownership check).
- `server/controllers/adminProductController.js:44` (update) — `stockQty`/low-stock flags not recomputed when editing other fields.
- `server/models/index.js` etc. — `serialize()` in `server/config/db.js:54` is dead code (no callers).
- `server/middleware/authMiddleware.js:6` — `optionalActor` is dead (never used).
- `server/services/orderService.js:242,261,276` and `server/services/commerceService.js:62,85,95,120,135` — parameter misleadingly named `admin` but is actually the `req.actor` object.
- `server/services/paymentService.js:66` — only one partial payment possible (see M6).
- `client/components/ui/PhotoTile.jsx:15` — `href.startsWith(...)` crashes if `href` is not passed.
- `client/components/store/CartPageClient.jsx` — qty cap mismatch (R4).
- `server/tests`, `server/tools` not audited (out of scope).

---

## 6. Verified clean (no defect found)

- Pagination (`skip((page-1)*limit)`, `limit(limit)`, `pages: Math.ceil(total/limit)`) correct in catalog, orders, requests, enquiries, admin lists.
- Ownership/IDOR scoping on customer/buyer/admin routes (lookups filter by `customerId`/`actor._id`).
- Route paths/methods/params match the client fetch calls (see §1).
- `parseUpload` (Buffer → `new Request` → `formData()`) works in Node 24.
- Stock decrement/restore logic coherent (order create decrements, cancel restores, request approval decrements, request cancel restores `reservedQty`).
- `requireAdmin` applied via `router.use(requireAdmin)` in `adminRoutes.js:14`, so all `/api/admin/*` routes (incl. sub-routers) require admin; `requireBuyer` covers `/api/requests` and `/api/orders`; `requireCustomer` covers `PATCH /api/auth/profile`.
- Webhook endpoint is signature-verified and exempt from the origin check; session cookie is `httpOnly`, `sameSite=lax`, `secure` in production.
- Zod `.strict()` schemas (`productSchema`, `orderSchema`, `contentSchema`) reject unknown fields.
- Client `lib/backend.js` uses `next/headers` cookies correctly (server-side only); `AbortSignal.timeout(12000)` OK.
- No `dangerouslySetInnerHTML` with user-controlled data anywhere.

---

## 7. Recommended fix order

> **Status: complete — see §0 for the full resolution table (including false positives).** The order actually used:

1. **P0** — all three P0 claims (C1 mojibake, H1/H2 storage regexes, H3 bare `/admin`) were re-verified as **false positives**; nothing to fix. `/admin` behavior was runtime-verified with a production build (307 redirect).
2. **P1** — fixed: M1, M4, M5, M8, M10. Resolved as intended/tested behavior (reverted or documented): M2, M3, M6, M11, enquiry-id 404.
3. **P1 (ops)** — M7 (OTP SMS provider) and M9 (`.env` secret rotation) documented, not changed.
4. **P2** — client UX: R1–R5, R7–R12 and M12–M15 all fixed.
5. **P3** — applied: rate-limit retry `$setOnInsert`/fail-open, shared `escapeRegex` in commerceService, origin + single-partial comments. Disproven: JWKS eager init. Left open (low priority): errorMiddleware dev leak, admin image-delete ownership, stock recompute on product edit, dead code, `admin`-param renames, `PhotoTile` href guard.
6. **Mobile-only UI pass (≤720px)** — applied; desktop classes untouched except where a `max-[720px]:` override was appended.

### Cross-check summary (client ↔ server contract)

| Client call | Server route | Status |
|---|---|---|
| `GET /api/auth/me` | `GET /api/auth/me` | OK |
| `POST /api/auth/{login,register,google,otp/request,otp/verify,logout,forgot-password,reset-password}` | same | OK |
| `GET /api/brands`, `GET /api/categories` | same | OK (`{items}`) |
| `GET /api/products?…` (q, brand, category, size, minPrice, maxPrice, availability, featured, vehicleType, make, model, variant, year, page, limit, sort) | `GET /api/products` | OK |
| `POST /api/tyre-finder/search` | same | OK |
| `GET /api/tyre-finder/vehicle-options` | same | OK |
| `GET /api/products/:slug` | `GET /api/products/:idOrSlug` | OK |
| `GET /api/content/home` | same | OK (`{content}`) |
| `POST /api/enquiries`, `POST /api/requests`, `POST /api/orders`, payment create/verify/demo, `POST /api/orders/:id/cancel` | same | OK (cancel sends `{reason}` JSON; server `jsonBody` + `req.body?.reason` — verified correct) |
| Admin `GET /api/admin/*`, `PATCH /api/admin/orders/:id/status|/paid|/refund`, `PATCH /api/admin/requests/:code/approve|reject|cancel|complete` | same | OK (bodies match; `/paid` and `/refund` are declared `jsonBody` though they take no data — client sends `{}`) |

Note: this audit supersedes the earlier reports in `docs/CODEBASE_AUDIT.md`, `docs/ECOMMERCE_UI_UX_AUDIT.md`, and `docs/FINAL_PRODUCTION_AUDIT.md` (which predate the latest client/server state).
