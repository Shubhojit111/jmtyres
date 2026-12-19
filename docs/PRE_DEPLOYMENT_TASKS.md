# Pre-Deployment Task List — Outstanding Work & Validation

- **Date:** 2026-12-19
- **Companion to:** `docs/PRE_DEPLOYMENT_AUDIT_2026-12-19.md` (finding details), `docs/PRE_DEPLOYMENT_REMEDIATION_PLAN.md` (phases, timelines, exit criteria), `docs/DEPLOYMENT_EXCLUSIONS.md` (files to delete/ignore/archive).
- **Reconciles:** `docs/PROJECT_TODO.md` (2026-11-18) and `docs/FULLSTACK_AUDIT_2026-12-14.md` §0. Items already fixed or classified as false positives there are **not** repeated. Every task below maps to a finding ID in the audit.
- **Legend:** `[ ]` open, `[~]` code done / ops-pending, `[x]` done. P0 = blocks launch, P1 = before real traffic, P2 = before launch where feasible / week 1–2, P3 = polish. Estimates are engineering time for one developer unless noted.
- **Status refreshed 2026-12-19** after the remediation session: all code items ticked below were re-verified against the working tree and the full server suites re-run against a local Mongo replica set (API 45 checks, middleware 12, contracts 56/53 routes, architecture + assets + smoke PASS, both `npm audit` clean, client `next build` PASS).

---

## A. Code & configuration fixes

### A0. Launch blockers (P0)

- [x] **C-01 — Make production mode fail-safe** (S, ~0.5 day) — ✅ verified 2026-12-19
  - `server/config/env.js`: in `validateEnvironment()`, when `NODE_ENV=production` require `PAYMENT_MODE=live` (or explicit `ALLOW_DEMO_PAYMENTS=true`), `RAZORPAY_KEY_ID` starting `rzp_live_`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` (or explicit `ALLOW_WEBHOOK_DISABLED=true`), and non-empty `FRONTEND_ORIGIN`/`TRUSTED_ORIGINS`.
  - `server/config/razorpay.js`: `liveReady()` must be false when the key id is not `rzp_live_` in production.
  - `server/services/authService.js:112`: `devCode` only when `NODE_ENV === 'development'` (or a dedicated `ALLOW_DEV_OTP_CODE=true` flag).
  - Update `server/.env.example` with comments describing each production requirement.
  - **Done when:** booting with `NODE_ENV=production` and a missing/unsafe variable exits non-zero with a clear message; booting with valid live-shaped config succeeds; existing tests pass.
  - **Evidence:** `validateEnvironment()` implemented; `devCode` gated by `env.allowDevOtpCode`; `liveReady()` requires `rzp_live_` in production; E-09 negative boot exits 1 with a clear message.

- [ ] **C-02 — Rotate secrets and stop using the local `.env` for production** (S, ~0.5 day, owner + dev)
  - Never upload `server/.env`; configure host env vars (see §B).
  - Rotate Razorpay key id/secret and webhook secret; rotate the admin password; generate `AUTH_SECRET` (>= 32 random bytes).
  - Do not pair `PAYMENT_MODE=live` with `rzp_test_…` keys. Choose: launch COD-only / deliberate demo, or complete Razorpay live KYC first.
  - **Done when:** production env has fresh secrets, `AUTH_SECRET` set, `PAYMENT_MODE` and key prefix agree; `/api/health` reports the intended mode.

- [~] **C-03 — Fix deployment path for `/uploads/*` and new uploads** (M, ~1 day) — code done; R2 config pending
  - Configure Cloudflare R2 (or S3-compatible): `R2_ENDPOINT`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_PUBLIC_BASE_URL`; verify upload/delete via admin UI.
  - If R2 is not ready: add a top-level `vercel.json` rewrite `/uploads/(.*)` → `server` and either deploy `server` as a long-running service with persistent storage or accept that admin image uploads are disabled at launch.
  - Make `client/next.config.js` tolerate a non-URL `BACKEND_URL` at build time (try/catch fallback) and add a comment explaining the runtime binding limitation.
  - Confirm the 81 seeded images in `client/public/uploads/products/` are served; confirm the server-only `fd12e8f4-…webp` is reachable or migrated.
  - **Done when:** a newly uploaded product image renders from the public site on the deployed environment; deleting it works; seeded images still render.

- [x] **C-04 — Dependency upgrade branch** (L, ~3–5 days, see remediation plan Phase 2) — ✅ verified 2026-12-19
  - `client`: `next` 14.2.35 → 16.5.3, `react`/`react-dom` 18.3.1 → 19.x, remove unused `sharp` (L-09); re-verify App Router pages, `next.config.js` rewrites (moved/renamed options in Next 15/16 — check `rewrites`, `distDir`, `images`), metadata/viewport exports.
  - `server`: `mongodb` 6.22.0 → 7.10.1, `zod` 3.25.76 → 4.6.7, `nodemailer` 7.0.13 → 10.6.8, `sharp` 0.33.5 → 0.35.6; replace `xlsx` (vendor SheetJS >= 0.20.x or CSV-only parser, see H-07).
  - Re-run API/middleware/contract suites, build, Playwright flows after each package group; keep changes in separate commits for bisecting.
  - **Done when:** `npm audit --omit=dev` reports 0 critical and 0 high in both apps (or documented accepted residuals), and all suites + build + smoke flows pass.

### A1. High priority (P1)

- [~] **H-01 — Purge `login_cookies.txt` from git history** (S, ~1 hour) — files removed + ignored; history purge pending
  - Delete `login_cookies.txt` and `cookies.txt`; add `*cookies*.txt` to `.gitignore`.
  - Rewrite history (`git filter-repo --invert-paths --path login_cookies.txt --path cookies.txt`) before pushing to any public remote; force-push only if the remote is private/controlled and coordinate with collaborators.
  - **Done when:** `git log --all -- login_cookies.txt` is empty; fresh production `AUTH_SECRET` is set (C-02).

- [x] **H-02 — Configure `TRUST_PROXY` and per-identifier rate limits** (S–M, ~0.5–1 day) — ✅ verified 2026-12-19
  - Set `TRUST_PROXY` for the hosting topology (behind one Vercel/Next hop typically `1`; verify spoofed `X-Forwarded-For` handling).
  - Add per-email/phone secondary rate-limit keys for login, OTP request/verify, password reset.
  - **Done when:** two clients with different `X-Forwarded-For` do not share a bucket; a single client hitting login 21 times does not block another client.

- [x] **H-03 — Fix order transaction races** (M, ~1 day) — ✅ verified 2026-12-19
  - Pass `{ session }` to `findOrder` inside transactions; include expected `status`/`paymentStatus` in `findOneAndUpdate` filters; compute `refundRequired` from the atomically matched document; retry/409 on `modifiedCount === 0`.
  - Add a concurrency test (parallel cancel + verify / cancel + admin status change) to `server/tests/test-api.cjs`.
  - **Done when:** the new concurrency test passes and paid orders can never be cancelled with `refundRequired:false`.

- [x] **H-04 — Make payment start idempotent** (M, ~1 day) — ✅ verified 2026-12-19
  - Reserve the pending payment/order state atomically before calling Razorpay (or use a deterministic idempotency key); persist `gatewayOrderId` on the reserved doc; handle gateway failure by failing the reservation.
  - Add a parallel-request test for `startPayment` and `startOrderPayment`.
  - **Done when:** two simultaneous payment starts produce one gateway order and one pending payment; webhook for that order always matches.

- [x] **H-05 — Add a payment window / stock release policy** (M, ~1–2 days) — ✅ verified 2026-12-19
  - Decide policy (recommended: 30-minute payment window for online orders). Implement auto-cancel + restock for stale `placed` + `paymentStatus:'pending'` orders (scheduled job or lazy check on read), and/or reserve stock at payment start; cap active unpaid orders per customer.
  - **Done when:** an unpaid online order older than the window releases stock automatically; a test covers it.

- [x] **H-06 — Close Google account pre-hijack** (M, ~1 day) — ✅ verified 2026-12-19
  - Require email verification before account activation, or only auto-link Google when the existing account already has a verified credential; otherwise return an explicit error and send a notification email.
  - **Done when:** registering an email with a password and then signing in with Google for the same email does not silently link without verification (test with a mock credential or unit test of the linking logic).

- [x] **H-07 — Replace vulnerable spreadsheet parsing and bound the SKU scan** (M, ~1 day, may fold into C-04) — ✅ verified 2026-12-19
  - Replace `xlsx@0.18.5` with vendor SheetJS >= 0.20.x or a strict CSV parser; keep the 6 MiB / 1,000-row caps and the verified bulk-import response contract; project only `sku`/`slug` (or stream/distinct) instead of two `find({})` scans.
  - **Done when:** bulk import CSV/XLSX tests and the admin UI modal flow still pass; `npm audit` no longer flags `xlsx`.

- [x] **H-08 — Redact secrets in notification logs and add retention TTLs** (S–M, ~0.5–1 day) — ✅ verified 2026-12-19
  - Stop persisting OTP codes and raw reset tokens in `notification_logs` (`message`/`link`): deliver via transport only, store a redacted body or hash.
  - Add TTL indexes to `notification_logs` and `audit_logs` (choose retention, e.g. 30 / 180 days); project a safe subset in `GET /api/admin/notifications`.
  - **Done when:** an OTP request and a forgot-password request leave no plaintext code/token in MongoDB; TTL indexes exist after `ensureIndexes`; admin notifications still render.

- [x] **H-09 — Clear client PII on sign-out** (S, ~0.5 day) — ✅ verified 2026-12-19
  - Add `clearLocalUserData()` removing `jm_cart_v1`, `jm_wishlist_v1`, `jm_address_v1`, `jm_addresses_v1`; call it on every logout path (`AccountDashboard`, `AuthPage` x3, `AdminConsole`) and when the signed-in user id changes.
  - **Done when:** after sign-out, `localStorage` contains none of those keys; signing in as a different user shows an empty cart/wishlist and no pre-filled address.

### A2. Medium priority (P2)

- [x] **M-01** Reject non-object JSON bodies in `jsonBody` (`null`, arrays) → 400; add a middleware test. (S)
- [x] **M-02** Unique phone index or explicit OTP account selection; `timingSafeEqual` for OTP code hash; restrict `devCode` to development (overlaps C-01). (S–M)
- [x] **M-03** Exclude demo-mode orders from `orderRevenue` or split demo/live metrics in dashboard response and UI. (S)
- [x] **M-04** Minimal public `/api/health` (`{ok,status}`); move detailed diagnostics behind admin/monitoring auth; rate-limit catalog aggregations and `/api/payments/config`. (S)
- [x] **M-05** Only append localhost dev origins to the origin allow-list when `!env.production`. (S)
- [x] **M-06** Startup check/warning for standalone MongoDB in production; require replica set via env flag; use Atlas/replica set in hosting. (S)
- [x] **M-07** Add `functions` duration config to `vercel.json` for the server service (e.g. 30 s) and confirm plan limits. (S)
- [x] **M-08** Admin `/account/requests/:id`: fetch `/api/admin/requests/:id` when `admin`, or redirect admins to `/admin?request=…`. (S)
- [x] **M-09** Block out-of-stock wishlist items from `addToCart`; refresh wishlist snapshots from `/api/products`. (S)
- [x] **M-10** Treat auth `undefined` as not signed in in `StoreProvider.gate()`; queue/re-open login prompt after `/api/auth/me` resolves. (S)
- [x] **M-11** Shared accessible `Dialog` component (initial focus, focus trap, restore, Escape, `aria-labelledby`) for StoreProvider dialogs, checkout payment notice, order popup, catalogue filter drawer. (M)
- [x] **M-12** SEO: `metadataBase`, canonical, OG image/Twitter card, `robots.js`, `sitemap.js` (product slugs), `noindex` on cart/checkout/wishlist/login/register/account/order. (M)
- [x] **M-13** Catalogue filters: client-side validation/debounce for size and price inputs, clear errors on incomplete input, `popstate` sync for back/forward. (S)
- [x] **M-14** Revalidate cart lines against `/api/products` on checkout mount; surface price/stock changes before submit. (S–M)
- [x] **M-15** Fix dev tooling assertions: `verify-architecture.cjs` model count 13 → 15 (or derive from `models/index.js`); `verify-assets.js` quote-agnostic import regex + allow `uploads` in `public/`. Re-run both. (S)
- [x] **M-16** Add baseline security headers middleware in `server/app.js` (`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, HSTS in production). (S)
- [x] **M-17** `issueReset()` deletes prior reset tokens for the user before inserting a new one. (S)

### A3. Low priority (P3 — schedule after launch if needed)

- [x] **L-01** Order help phone via `useBusiness()`. (S)
- [x] **L-02** Profile save updates user state and dispatches `jm-auth-changed`. (S)
- [x] **L-03** TyreFinder checks `r.ok` and shows an error/retry state. (S)
- [x] **L-04** Shared `loadRazorpay()` singleton with failed-script cleanup. (S)
- [x] **L-05** Explicit `width`/`height` and `loading="lazy"` on product/cart/order images; evaluate `next/image` with the Next upgrade. (S–M)
- [x] **L-06** Timer/effect cleanup in `AddToCartButton`, `CheckoutClient`, `RequestDetails`. (S)
- [x] **L-07** Remove duplicate `server/tools/seed.js`; remove/quarantine unused `serialize()` and `optionalActor`; document `import-zetta-db.js` as a one-time production data load. (S)
- [x] **L-08** Remove `"admin"` from `/order/[id]` page allow-list or add an admin read path. (S)
- [x] **L-09** Remove unused `sharp` from `client/package.json`. (S — do with C-04)
- [x] **L-10** Pin Node version (`.nvmrc` + `engines`, match host settings). (S)
- [x] **L-11** Delete local artifacts before packaging (see `DEPLOYMENT_EXCLUSIONS.md` §3). (S)
- [x] **L-12** Document uptime probe + post-deploy smoke script/checklist. (S)
- [x] **L-13** Delete `client/docs/*.json` verification reports and ignore. (S)

---

## B. Hosting environment configuration (names only — never commit values)

### B1. Server service (`server/`)

| Variable | Required in production | Expected value / notes |
|---|---|---|
| `NODE_ENV` | **Yes** | `production` — without it, dev secret + OTP `devCode` |
| `PORT` | Host default | Usually set by platform; `4000` locally |
| `MONGODB_URI` | **Yes** | Atlas SRV URI or replica-set seed list; include `retryWrites=true&w=majority` (or driver defaults) |
| `MONGODB_DB` | Recommended | e.g. `jmtyres` |
| `AUTH_SECRET` | **Yes** | >= 32 random bytes; rotate from any dev value |
| `FRONTEND_ORIGIN` | **Yes** | Public HTTPS origin, e.g. `https://www.example.com` (no trailing slash) |
| `TRUSTED_ORIGINS` | Recommended | Comma-separated extra origins (apex/www); include both if both serve |
| `SITE_URL` | **Yes** | Public HTTPS origin used in email links |
| `TRUST_PROXY` | **Yes** (behind proxy) | Hop count or trusted proxy IP/CIDR for the hosting topology (see H-02) |
| `PAYMENT_MODE` | **Yes** | `live` with `rzp_live_…` keys, or deliberate `demo` (only if business accepts simulated payments) |
| `RAZORPAY_KEY_ID` | If live | `rzp_live_…` |
| `RAZORPAY_KEY_SECRET` | If live | Freshly rotated |
| `RAZORPAY_WEBHOOK_SECRET` | If live | Matches the Razorpay webhook endpoint secret |
| `R2_ENDPOINT`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_PUBLIC_BASE_URL` | **Yes** for uploads (C-03) | Cloudflare R2 / S3-compatible bucket + public base URL |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Recommended | If omitted, notifications log only (`demo_log_only`) |
| `OWNER_EMAIL` | **Yes** | Receives enquiry/request/order notifications |
| `GOOGLE_CLIENT_ID` | If Google sign-in enabled | Web client ID; also set `NEXT_PUBLIC_GOOGLE_CLIENT_ID` on client |
| `CALL_PHONE`, `WHATSAPP_NUMBER` | Optional | Digits with country code; defaults exist |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`, `ADMIN_PHONE` | One-time seed only | Run `npm run seed` once from a trusted machine, then remove `ADMIN_PASSWORD` from host env if not needed |

### B2. Client service (`client/`)

| Variable | Required | Notes |
|---|---|---|
| `BACKEND_URL` | Runtime binding (Vercel service binding provides it) | Must be an HTTP(S) origin; see C-03 for build-time caveat |
| `NEXT_PUBLIC_CALL_PHONE`, `NEXT_PUBLIC_WHATSAPP_NUMBER` | Recommended | Digits with country code |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | If Google sign-in enabled | Same value as server `GOOGLE_CLIENT_ID` |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | Optional | Server returns `payment.keyId` in live mode; client env is a fallback only |
| `NEXT_DIST_DIR` | No | Dev/audit only |

- [ ] **B-01** Create the production env var set in the hosting dashboard for both services; confirm no `.env` file is uploaded.
- [ ] **B-02** Confirm `server/.env.example` and `client/.env.example` document every variable above (add missing comments for `PAYMENT_MODE=live` requirements and `TRUST_PROXY`).
- [ ] **B-03** Set Node version in host settings to match `.nvmrc` (L-10).

---

## C. Data & infrastructure provisioning

- [ ] **C-01** MongoDB Atlas (or self-hosted replica set) cluster created; IP access list / VPC peering configured; backups enabled; connection string uses `mongodb+srv://` or seed list with `replicaSet`.
- [ ] **C-02** Run the server once against production DB so `ensureIndexes()` creates all indexes (verify `sessions`/`password_resets`/`otp_codes`/`rate_limits` TTLs, unique partial payment indexes, unique webhook `eventId`). If H-08 TTLs are added, verify them here.
- [ ] **C-03** Seed data: load the catalogue (Zetta import via `server/tools/import-zetta-db.js` or admin bulk import), seed site content/settings (`tools/seed-content.js` if needed), create the first admin (`npm run seed` with strong credentials), then remove bootstrap password from host env.
- [ ] **C-04** Cloudflare R2 bucket created with public access or custom domain; CORS not required for server-side uploads; `R2_PUBLIC_BASE_URL` matches the bucket's public URL.
- [ ] **C-05** Razorpay: live account KYC complete; keys created; webhook endpoint `https://<api-origin>/api/payments/webhook` configured for `payment.captured`, `payment.failed`, `order.paid` (confirm events in `paymentService.js`); webhook secret copied to server env; test a live/test webhook delivery.
- [ ] **C-06** SMTP provider credentials configured and a test email delivered (owner + customer).
- [ ] **C-07** Google OAuth client (if used): authorized JavaScript origins include the public HTTPS origin; redirect not needed (One Tap / credential flow); `GOOGLE_CLIENT_ID` set on both services.
- [ ] **C-08** DNS / custom domain / HTTPS attached to the client and API (if separate); update `FRONTEND_ORIGIN`, `TRUSTED_ORIGINS`, `SITE_URL` to the final domains.

---

## D. Repository cleanup & git hygiene

Execute per `docs/DEPLOYMENT_EXCLUSIONS.md`:

- [x] **D-01** Delete root debug/QA artifacts: `login_cookies.txt`, `cookies.txt`, `scratch_ocr.ps1`, `scratch_screenshot.cjs`, `contact_sheet_1..8.jpg`, `sample_crop_p2.jpeg`, `sample_p2_0.jpeg`, `sample_p2_1.jpeg`, `screenshot_*.png`, `output/`, `tmp/`, `.uv-cache/`, `client/docs/*.json`.
- [x] **D-02** Archive `Zetta_Stock Update_Nov_18.pdf` outside the repo (or move to Git LFS).
- [x] **D-03** Close `.gitignore` gaps: `tmp/`, `.uv-cache/`, `output/`, `*cookies*.txt`, `cookies.txt`, `screenshot_*.png`, `contact_sheet_*.jpg`, `sample_*.jpeg`, `scratch_*`, `*.pdf`, `client/docs/*.json`.
- [ ] **D-04** Delete local-only heavy artifacts before packaging (not tracked): `client/.next*`, `server/.local/`, `client/.local/`, `**/node_modules`; keep `server/public/uploads/products/.gitkeep`.
- [ ] **D-05** Confirm `server/public/uploads/products/fd12e8f4-…webp` is migrated to R2 or `client/public/uploads/products/` before deleting local copies, if any product references it.
- [ ] **D-06** History purge for `login_cookies.txt`/`cookies.txt` (H-01); verify `git log --all -- login_cookies.txt` is empty.
- [x] **D-07** Confirm tracked file list is clean: `git ls-files` contains no screenshots, PDFs, cookie jars, scratch scripts, `.env`, or local DB data.

---

## E. Pre-deploy validation matrix (run on a clean checkout / staging)

Run from the repo root unless stated. For server tests: start a fresh server on a test port, reset rate limits, point `TEST_URL` at it.

| # | Check | Command / action | Pass criterion |
|---|---|---|---|
| E-01 | ✅ API suite | `server/`: `PORT=4100 node server.js` (separate shell); `node tools/reset-rate-limits.cjs`; `$env:TEST_URL="http://127.0.0.1:4100"; node tests/test-api.cjs` | ✅ **45 acceptance API checks passed** 2026-12-19 (local replica set) |
| E-02 | ✅ Middleware suite | `server/`: `node tests/test-middleware.cjs` (same `TEST_URL`) | ✅ **12 middleware boundary checks passed** 2026-12-19 |
| E-03 | ✅ Contract suite | `server/`: `node tests/test-contracts.cjs` | ✅ **56 method/path and role checks across 53 routes** pass 2026-12-19 |
| E-04 | ✅ Architecture check | `server/`: `npm run test:architecture` | ✅ PASS (15 models, 74 routes, 71 acyclic modules) 2026-12-19 |
| E-05 | ✅ Asset check | `client/`: `npm run lint:assets` | ✅ PASS (13 images mapped, allowed public dirs incl. `uploads`) 2026-12-19 |
| E-06 | ✅ Build | `client/`: `npm run build` | ✅ Clean build (Next 16.5.3, 18 static pages) 2026-12-19 |
| E-07 | ✅ Dependency audit | `client/` and `server/`: `npm audit --omit=dev` and full `npm audit` | ✅ **0 vulnerabilities** in both apps (full and `--omit=dev`) 2026-12-19 |
| E-08 | ✅ Static hygiene | grep runtime source for `console.log(`/`debugger`/`TODO`/`FIXME` | ✅ Only server boot / CLI-tool / verify-script logging (no runtime `console.log`, `debugger`, `TODO`, `FIXME`) 2026-12-19 |
| E-09 | ✅ Env validation negative test | Boot server with `NODE_ENV=production` and missing `AUTH_SECRET` / `PAYMENT_MODE` / test key in live mode | ✅ Startup exits non-zero: "Set PAYMENT_MODE=live in production (or explicitly opt in ... ALLOW_DEMO_PAYMENTS=true)" (C-01) |
| E-10 | Env validation positive test | Boot with production-shaped env (staging keys) | `/api/health` returns `ok:true`, `payments.mode` as configured, `database.status:"connected"` |
| E-11 | Public smoke (staging URL) | Browser: `/`, `/find-tyres`, `/catalogue` (redirect), `/brands`, `/offers`, `/services`, `/services/wheel-alignment`, `/gallery`, `/about`, `/contact`, `/tyres/<slug>`, `/login`, `/register`, unknown URL → 404 | All render, 0 console errors, 0 failed requests |
| E-12 | Auth flow | Register → login → logout → login; OTP request in non-prod only; forgot-password email/link (if SMTP configured); Google sign-in (if configured) | Works; cookies `HttpOnly; SameSite=Lax`; no `devCode` in production response; H-06 negative test |
| E-13 | Cart/checkout (COD) | Add to cart → checkout → place COD order → `/order/[id]` | Order created, stock decremented, cart cleared, appears in account + admin |
| E-14 | Cart/checkout (online, staging demo or Razorpay test) | Select online payment → pay/verify (or demo accept + verify) → webhook replay | Order `paid`, payment recorded, duplicate webhook acked without double-processing; cart cleared only after success |
| E-15 | Purchase request flow | Product → Request availability → admin approve (set amount) → customer Pay Now → complete | Stock reserved/released correctly; status transitions and notifications as designed |
| E-16 | Admin console | `/admin/login` → overview, products CRUD, stock update, bulk import CSV/XLSX (valid + duplicate + invalid rows), enquiries, requests, orders, customers, notifications, content/settings, images upload/delete | All sections load; bulk import shows Added/Skipped/Failed counts matching server; uploaded image renders on public site and deletes cleanly |
| E-17 | Rate limits | Burst login/enquiry/OTP from two different client IPs (`X-Forwarded-For` via proxy) | Per-client buckets; one client's burst does not lock out the other (H-02) |
| E-18 | Sign-out privacy | Sign in as user A, add to cart, save address; sign out; inspect `localStorage` | No `jm_cart_v1`, `jm_wishlist_v1`, `jm_address_v1`, `jm_addresses_v1` remain (H-09) |
| E-19 | Mobile/responsive | 390×844 and 360×800: home, catalogue/filters drawer, product page, cart, checkout, admin login | Layout intact, dialogs usable, no horizontal scroll |
| E-20 | Reduced motion / a11y spot check | Toggle prefers-reduced-motion; keyboard-tab through dialogs (after M-11) | Content visible without animation; dialogs trap/restore focus |
| E-21 | Uploads on deployed target | Admin uploads a new product image on staging/production | Public URL loads (R2 or configured path), not a 404/127.0.0.1 target (C-03) |
| E-22 | Backup/restore drill | Trigger Atlas snapshot/export; restore into a scratch DB; boot API against it | Catalogue, orders, users, indexes intact |
| E-23 | Rollback drill | Re-point deployment to previous build / keep previous env snapshot | Previous version serves traffic; DB migrations are additive only |

---

## F. Post-deploy smoke checks (first 24 hours)

- [ ] **F-01** `GET https://<api>/api/health` (via public API origin) → `ok:true`, `database.status:"connected"`, expected payment mode; check from an external monitor.
- [ ] **F-02** Load home, catalogue, a product page, and `/tyres/<slug>` from the public domain; confirm images (seeded + one newly uploaded) load; check browser console/network for 404s or mixed content.
- [ ] **F-03** Place one low-value COD test order end-to-end; confirm admin sees it; cancel it and confirm stock returns.
- [ ] **F-04** If live payments: complete one real low-value Razorpay payment, confirm webhook delivery in Razorpay dashboard and order `paid`; confirm replay doesn't duplicate.
- [ ] **F-05** Submit a test enquiry and a test purchase request; confirm owner email (or log) received; delete/mark test records if needed.
- [ ] **F-06** Confirm `AUTH_SECRET` rotation invalidated old dev sessions (admin can sign in fresh).
- [ ] **F-07** Watch server logs/error rate for 24 h; verify no 500 spikes, no repeated `API error` entries, memory stable.
- [ ] **F-08** Confirm rate-limit counters behave (check `rate_limits` collection growth/TTL).
- [ ] **F-09** Confirm git remote contains no secrets (`git log --all -- login_cookies.txt` empty; no `.env` in tree).

---

## G. Open product/ops decisions needed before launch

| # | Decision | Options | Recommendation | Owner |
|---|---|---|---|---|
| G-01 | Payment mode at launch | (a) COD only / deliberate `demo` until Razorpay live KYC; (b) `live` with `rzp_live_…` keys | Do not launch `live` with test keys; prefer COD-only or full live keys | Owner |
| G-02 | Google sign-in auto-link | (a) require email verification first; (b) disable Google sign-in until verification exists | (a) or (b) — never silent link | Owner + Backend |
| G-03 | Unpaid online order stock hold | (a) 30-min expiry + restock; (b) reserve only at payment start; (c) shorter/longer window | (a) 30 min | Owner + Backend |
| G-04 | Notification/audit log retention | 30/90/180 days | 30 days notifications, 180 days audit | Owner |
| G-05 | Image storage | (a) Cloudflare R2; (b) long-running server with disk | (a) R2 for serverless | Owner + Dev |
| G-06 | Demo-seed feature & `client/public/demo` | Keep (5 files, 784 KB) or remove | Keep if owner uses demo seeding; otherwise delete folder + route | Owner |
| G-07 | Zetta supplier PDF & import tooling | Archive PDF outside repo; keep `zetta-products.json` as data source | Archive PDF; keep JSON | Owner |
| G-08 | Old audit docs in `docs/` | Keep all, or archive superseded ones | Keep `FULLSTACK_AUDIT_2026-12-14.md` + new 2026-12-19 set; archive older reports | Owner |
| G-09 | Node runtime version | 20 / 22 LTS / 24 | 22 LTS (or match host) — pin in `.nvmrc` | Dev |
