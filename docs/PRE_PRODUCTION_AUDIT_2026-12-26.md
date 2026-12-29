# Pre-Production Audit & Launch Checklist — 2026-12-26

**Project:** J.M. Tyres (Next.js 16 customer/owner frontend + Express/MongoDB API)
**Working tree:** audit baseline 2026-12-26; follow-up work (admin pinned headers, navbar scroll fix, env-only OEM Sync credentials) is uncommitted on top of `8914743`. See §8.
**Audience:** project owner, deployer, and developer finishing production setup.

> **Verdict:** The application code, build, and locally testable flows are in good shape. Production launch is now blocked only by **private infrastructure configuration and real-provider smoke tests** (MongoDB Atlas, Razorpay live keys/webhook, SMTP credentials, Cloudflare R2, public HTTPS domains). No code defect was reproduced for the "pink admin alert" screenshot; see [Open items](#open-items-and-risk-register). Nothing was deployed and no live transaction was performed as part of this audit.

---

## 1. What was completed in this pass

### 1.1 Customer UI / UX overhaul

| Area | Result |
| --- | --- |
| Brand preloader | Dark-green brand screen with spinning wheel; wheel plays as a local asset (`assets/images/TyreWheel.svg`, mapped through `Assets.jsx`), shutters split open after load. Displays for ~1.5 s and is removed; reduced-motion users skip it. No reload flicker. |
| Navbar / mobile menu | Header "Call now" button hidden at ≤720 px; floating bottom-right **Call now** + **Back to top** FABs instead. Mobile hamburger menu stays fixed while the page scrolls behind it; the selected page uses a light sage pill (`#e6f0e3`, dark `#123a24` text, left accent) instead of dark green; hover keeps the active colors. Verified on `/` and `/find-tyres`. |
| Homepage mobile spacing | Removed secondary/inner padding inside sections on mobile (cards/section wrappers now use the outer 12 px page gutter only). Hero sits at the top with no white gap. |
| Explore our tyre range | Header product button removed; heading + `View all` + search stay in order; slower/smoother directional card-change animation. |
| From the catalogue | Inner wrapper padding/card box removed; tag + heading inline; card row is compact; bottom bar with "Explore all tyres" CTA kept. |
| Brand marquee | Real brand logo marks (13 brands: Apollo, Bridgestone, CEAT, Continental, Goodyear, JK Tyre, MRF, Michelin, QA Brand, TVS Eurogrip, Yokohama, Zetta Alloys, Ital) loaded from `client/public/brand-logos/` with provenance in `SOURCES.json`; all render with non-zero dimensions. |
| Tyre essentials / Fitting & wheel care | Right-side images fill the full card height; dark greenish gradient overlay; image clip/reveal runs right-to-left on scroll; section tags removed; images lazy-load; respects reduced motion. |
| Engineering story | Full-bleed image with right-to-left gradient overlay; image remains visible with smooth tab transitions. |
| Testimonials / Good to know | Shorter review cards; "Good to know" cards are plain text columns (inner card box/padding removed). |
| Find Tyres | Vehicle details block removed from the size-search flow (`VehicleTyreDetails` deleted); no "Your Details" section rendered after size search. Page title is the only `<h1>` (catalogue section heading demoted to `<h2>`). |
| Product cards | Wishlist heart moved to bottom-right (`12 px` inset) so it no longer covers the specification text baked into product photos. |
| Account dashboard | Profile form spans the full card width; invoices list shows edited-invoice badge, updated totals and item count; customers get a read-only invoice view. |

### 1.2 Invoices (new capability)

- Every order produces an effective invoice (number, date, billed-to, line items, subtotal, delivery/fitting, discount, total, notes, customised flag).
- **Editable in admin** from **Admin → Invoices → View / Edit** and from the invoice icon on **Admin → Orders**. Editing supports invoice number/date, customer billing block, item name/details/qty/price, add/remove items, delivery charge, discount, and note. Totals are recalculated on the server; order items, order totals, stock and addresses stay untouched (invoice is stored as a separate `order.invoice` snapshot).
- Validation: blank fields, invalid quantity/price, discount larger than subtotal + delivery, empty items and duplicate invoice numbers are rejected (409 for duplicates, including legacy orders deriving `INV-…` from the order ID).
- **Logo top-left:** built-in J.M. Tyres mark (`Assets.ShopMark`) by default. Changeable from the invoice editor (upload JPEG/PNG/WebP, paste URL, reset to default) or from **Admin → Business details**. The setting is business-wide (`invoiceLogo`) and public business content refreshes immediately.
- **Print / Save PDF:** opens a self-contained escaped HTML sheet with the logo, business address/phone, invoice meta, billed-to, payment/order status, item table, totals and note.
- Customers see the same edited invoice read-only at **Account → Invoices → View / Print** (desktop and mobile).

### 1.3 Nodemailer / email configuration

- `server/config/email.js`: pooled Nodemailer transport (`maxConnections: 3`, `maxMessages: 50`), connection/greeting timeout 12 s, socket timeout 25 s, TLS 1.2 minimum, implicit TLS on port 465.
- `server/config/env.js`: startup validation for `PORT`, `MONGODB_URI`, production `AUTH_SECRET` (≥32 bytes), `SMTP_PORT`, partial SMTP configuration, `OWNER_EMAIL` format, SMTP requirement in production unless `ALLOW_DEMO_EMAIL=true`, production `FRONTEND_ORIGIN`/origins, `PAYMENT_MODE` guard, live Razorpay key/secret/webhook checks.
- `server/controllers/adminController.js`: test-mail recipient validation hardened against CRLF/header injection; failed SMTP send returns **502** with a clear message instead of reporting success; mail templates remain editable.
- `GET/PATCH /api/admin/mail-settings`, `POST /api/admin/mail-settings/test` verified against the running API (including a second server instance with a deliberately unreachable SMTP host returning 502 in 95 ms).
- `client/components/admin/MailSettings.jsx` updated to explain the demo-outbox fallback.

---

## 2. Verification evidence (2026-12-26)

All checks were run locally against the running Express API (`http://127.0.0.1:4000`, local MongoDB replica set) and Next.js dev server (`http://localhost:3000`).

| Check | Command | Result |
| --- | --- | --- |
| Architecture / route contract | `cd server && npm run test:architecture` | **PASS** — 15 collection models, 99 method/path routes, 74 acyclic modules |
| Route contracts | `npm run test:contracts` | **PASS** — 56 method/path and role checks across 53 routes |
| Middleware boundaries | `npm run test:middleware` | **PASS** — 11/11 checks |
| API acceptance suite | `npm run test:api` | **PASS** — 45/45 checks (see note below) |
| Environment validation | `server/tools` check (18 production/development cases) | **PASS** — 18/18 (now temp script removed; matrix in §4) |
| Mail settings + Nodemailer | `server/tools` check (15 checks, incl. child server on :4100 with unreachable SMTP) | **PASS** — 15/15; 502 failure path in 95 ms |
| Asset verification | `cd client && node tools/verify-assets.js` | **PASS** — 14 images mapped, 133 source files, no direct image paths or handwritten inline SVG icons |
| Frontend production build | `cd client && npm run build` | **PASS** — compiled in 3.6 s; 26 routes; 18 static pages generated |
| Smoke check | `cd server && node tools/smoke-check.cjs` | **PASS** — 8/8 (health, catalogue, admin auth, webhook fail-closed, frontend, proxy, robots, sitemap) |
| Dependency audit (production deps) | `npm audit --omit=dev` (server and client) | **PASS** — 0 vulnerabilities in both packages |
| Browser route sweep | 15 routes × desktop (1440) / mobile (390) | All pages render 200 with single `<h1>`, no horizontal overflow, no broken eager images, no console errors; `/catalogue` intentionally redirects to `/find-tyres` |
| Invoice E2E (Playwright, 2 runs) | Admin + customer, desktop + mobile | Admin search → view → edit → save → print popup → orders icon → business logo → customer account read-only modal → logo reset. Zero console errors/warnings. Print sheet contained the edited number, item and logo. |
| Homepage visual review | Desktop + mobile screenshots | Hero/preloader, finder, about, engineering, range, featured catalogue, brands, enquiry, confidence, care, gallery, testimonials, guide, map, footer all checked. Heart no longer overlaps baked-in spec text. |
| Dev hydration check | Fresh desktop + mobile loads | Zero console errors/warnings. |

**Test-suite note:** three assertions in `server/tests/test-api.cjs` were stale relative to the current catalogue and were updated to keep the suite meaningful:
1. Demo fixtures are now found by searching `brand=CEAT&q=DEMO` (2,200+ synced OEM products now come before demo rows).
2. Finder result check validates structured fields (`width=205`, `aspectRatio=55`, `rimDiameter=16`) instead of exact display spacing (`205/55 R16` vs `205/55R16`).
3. Zero-stock product `stockStatus` expectation changed from `Out of Stock` to `On Order` (the value already returned by `publicProduct` since the baseline commit).

**Test data created locally:** harness/customer accounts, QA products, orders (e.g. `JM-ORD-261226-*` with edited invoices `INV-E2E-*`), notification rows and uploaded test images exist in the local development database. They are not part of the source tree; do not copy the local database to production.

---

## 3. Production environment configuration (no secrets in Git)

Set these in the hosting provider's environment/secret manager (and keep `.env` ignored). The code validates most of these at startup and fails fast with an explicit message.

### 3.1 MongoDB Atlas (required)

| Variable | Value / guidance |
| --- | --- |
| `NODE_ENV` | `production` |
| `MONGODB_URI` | Atlas SRV URI, e.g. `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/jmtyres?retryWrites=true&w=majority` — set only in the server environment |
| `MONGODB_DB` | `jmtyres` (or your database name) |
| `REQUIRE_REPLICA_SET` | `true` — refuses to start on a standalone instance; transactions and atomic stock reservations require a replica set |
| `AUTH_SECRET` | 48 random bytes hex (`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`); ≥32 bytes enforced |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`, `ADMIN_PHONE` | One-time bootstrap values for `npm run admin:create`; password 12–72 UTF-8 bytes. After creation, remove `ADMIN_PASSWORD` from permanent runtime env if you prefer, or keep it private. |
| `FRONTEND_ORIGIN` / `TRUSTED_ORIGINS` | Public HTTPS frontend origin(s) exactly, no trailing path, e.g. `https://jmtyres.example.com` |
| `SITE_URL` | Public HTTPS frontend URL used for links, canonical URLs and sitemap |
| `BACKEND_URL` (client) | Private runtime URL of the Express service on the frontend host, e.g. `https://api.jmtyres.example.com` (server-side only) |
| `NEXT_PUBLIC_SITE_URL` (client) | Public HTTPS frontend URL |
| `NEXT_PUBLIC_CALL_PHONE`, `NEXT_PUBLIC_WHATSAPP_NUMBER` | Public contact numbers, digits with country code |
| `TRUST_PROXY` | Number of reverse-proxy hops in front of Express (e.g. `1` behind one proxy/Vercel); leave empty if directly exposed. Never `true` when directly exposed. |

Atlas checklist:
- [ ] Dedicated least-privilege DB user (readWrite on the app database only); password stored privately.
- [ ] Network access list restricted to the API host (or Vercel egress where static IPs are configured).
- [ ] Automated backups / PITR enabled and a restore tested.
- [ ] Rotate any MongoDB credential that ever appeared in an old `.env.example` or chat (see BUG-01 in `docs/PROJECT_TODO.md`).
- [ ] Run `npm run admin:create` once against production DB; verify login; never seed demo fixtures into production.
- [ ] Catalogue import/onboarding decided: either import real products via admin/OEM sync or accept an empty catalogue until populated.

### 3.2 Razorpay (required if taking real payments)

| Variable | Value |
| --- | --- |
| `PAYMENT_MODE` | `live` (production requires live unless `ALLOW_DEMO_PAYMENTS=true` is explicitly set) |
| `RAZORPAY_KEY_ID` | `rzp_live_…` — startup rejects test keys in production live mode |
| `RAZORPAY_KEY_SECRET` | Live key secret (server only) |
| `RAZORPAY_WEBHOOK_SECRET` | Webhook secret configured in the Razorpay dashboard |
| `ALLOW_WEBHOOK_DISABLED` | Keep `false`/unset; `true` is only a deliberate, discouraged opt-out |
| `ALLOW_DEMO_PAYMENTS` | Keep `false`/unset |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` (client) | Public key id only, if the frontend SDK checkout uses it; never the secret |
| `ORDER_PAYMENT_WINDOW_MINUTES` | Default `30`; unpaid online orders expire and release stock |
| `MAX_ACTIVE_UNPAID_ORDERS` | Default `5` |

Razorpay go-live checklist:
- [ ] KYC/account activated for live payments; live keys generated.
- [ ] Webhook URL `https://<api-host>/api/payments/webhook` subscribed to the required payment/order events; secret matches `RAZORPAY_WEBHOOK_SECRET`; raw body reaches Express unmodified (configure the proxy/Next rewrite to preserve the exact body).
- [ ] One real low-value order: create → pay → verify → webhook → order shows paid → invoice available.
- [ ] Failure/retry path and admin cancellation/refund path checked in live/sandbox mode with disposable data.
- [ ] If real payments are out of scope for launch, explicitly set `ALLOW_DEMO_PAYMENTS=true` and label the store as demo-only (no revenue claims).

### 3.3 Nodemailer / SMTP (required for order and reset emails)

| Variable | Value |
| --- | --- |
| `SMTP_HOST` | e.g. `smtp.yourprovider.com` |
| `SMTP_PORT` | `587` (STARTTLS) or `465` (implicit TLS) |
| `SMTP_SECURE` | `false` for 587; `true` for 465 (465 is also treated as secure automatically) |
| `SMTP_USER`, `SMTP_PASS` | SMTP credentials / app password |
| `SMTP_FROM` | Verified sender, e.g. `J.M. Tyres <orders@yourdomain.com>` |
| `OWNER_EMAIL` | Shop inbox for new-order/notification copies; validated as an email address |
| `ALLOW_DEMO_EMAIL` | Keep `false`/unset; production refuses to start without full SMTP unless explicitly `true` |

SMTP go-live checklist:
- [ ] SPF, DKIM and DMARC configured for the sending domain; `SMTP_FROM` domain matches.
- [ ] From **Admin → Mail settings**, click **Send test email** to the owner inbox; confirm delivery and outbox status.
- [ ] Place a real low-value order (or trigger an order event) and confirm the customer/owner emails arrive.
- [ ] Trigger **Forgot password** and confirm the link opens the public HTTPS `SITE_URL`, not localhost.
- [ ] If SMTP is not ready at launch, set `ALLOW_DEMO_EMAIL=true` deliberately; emails then only appear in the DB outbox (no delivery).

### 3.4 Cloudflare R2 (required for production uploads: product images and invoice logos)

| Variable | Value |
| --- | --- |
| `R2_ENDPOINT` | `https://<account-id>.r2.cloudflarestorage.com` |
| `R2_BUCKET` | Bucket name |
| `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | Scoped R2 API token credentials |
| `R2_PUBLIC_BASE_URL` | Public bucket/CDN base URL used in stored image URLs |

- [ ] Without R2, production uploads fail with HTTP 503 by design. Configure R2 before relying on admin product-image or invoice-logo uploads.
- [ ] Verify upload, public retrieval, replacement and deletion from the admin UI.
- [ ] Alternative: invoice logo can use a hosted HTTPS URL or the built-in JM mark if uploads are not yet enabled.

### 3.5 Client and hosting

- [ ] Deploy `client/` and `server/` as separate Node 24 services (or the two services in `vercel.json`); set Node 24 per `.nvmrc` and `engines`.
- [ ] `client`: `BACKEND_URL`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_CALL_PHONE`, `NEXT_PUBLIC_WHATSAPP_NUMBER`, optional `NEXT_PUBLIC_GOOGLE_CLIENT_ID`, `NEXT_PUBLIC_RAZORPAY_KEY_ID`.
- [ ] `server`: all variables above plus `CALL_PHONE`, `WHATSAPP_NUMBER`, `GOOGLE_CLIENT_ID`, `ALLOW_DEV_OTP_CODE=false`.
- [ ] HTTPS on both public endpoints; `/api/*` and `/uploads/*` proxied to Express with the same origin as the browser (the Next.js rewrite or `vercel.json` handles this).
- [ ] Confirm no real secret is committed (`.env*` ignored; only `.env.example` tracked).

### 3.6 OEM Sync providers and alerts (optional, ENV only)

These are optional: catalogue sync runs without them, but warranty checks and alert webhooks stay disabled until the environment variables are set. They are read **only** from `process.env` via `server/config/env.js`; they are never stored in MongoDB and are not editable from the admin UI. Saving Automation settings also removes any legacy values that older builds may have stored in the database.

| Variable | Value / purpose |
| --- | --- |
| `GROQ_API_KEY` | Groq API key. Used for warranty-page extraction (`openai/gpt-oss-20b`) and for Groq vision OCR of Bridgestone JPEG price charts. |
| `CONTEXT_DEV_API_KEY` | Context.dev API key for structured warranty-page extraction (preferred when set; falls back to Groq). |
| `ALERT_WEBHOOK_URL` | `https://…` endpoint that receives OEM Sync failure/drop alerts and the **Send test alert** button on **Admin → OEM sync → Automation & Schedule**. |

- [ ] Set the variables on the API service only (never in client env or tracked files), restart the API, and confirm **Admin → OEM sync → Automation & Schedule** shows them as configured with masked tails.
- [ ] Use **Send test alert** to verify webhook delivery, and **Check warranties** to verify Context.dev/Groq extraction.
- [ ] Without any key, warranty checks fail fast with a clear "Set … in the server environment first." message; without the webhook URL, alerts are still recorded in the database but not delivered.

---

## 4. Startup validation matrix (enforced by `server/config/env.js`)

| Scenario | Expected |
| --- | --- |
| Production without `MONGODB_URI` | Fails: "Set MONGODB_URI before starting in production." |
| Production with `AUTH_SECRET` < 32 bytes | Fails: "Set AUTH_SECRET to at least 32 random bytes…" |
| Production without full SMTP and without `ALLOW_DEMO_EMAIL=true` | Fails with SMTP requirement message |
| Production with `ALLOW_DEMO_EMAIL=true` and no SMTP | Starts (demo outbox only) |
| SMTP partially set (any of host/user/pass/from, missing another) | Fails: "SMTP is partially configured…" |
| Production without `PAYMENT_MODE=live` and without `ALLOW_DEMO_PAYMENTS=true` | Fails: "Set PAYMENT_MODE=live in production…" |
| Production live mode with non-`rzp_live_` key | Fails: "RAZORPAY_KEY_ID must be a live Razorpay key…" |
| Production live mode without `RAZORPAY_KEY_SECRET` or webhook secret | Fails (webhook can be waived only with `ALLOW_WEBHOOK_DISABLED=true`) |
| Production without `FRONTEND_ORIGIN` / `TRUSTED_ORIGINS` or invalid origin | Fails |
| Invalid `OWNER_EMAIL`, invalid `PORT`, invalid `SMTP_PORT` | Fails |
| Development with empty SMTP | Starts in `demo_log_only` mode |
| Development with full SMTP | Starts in `configured` mode; real transport used |

---

## 5. Deploy-day runbook

1. Provision MongoDB Atlas, R2 bucket, SMTP domain/credentials and Razorpay live account.
2. Set all environment variables in the hosting secret manager (server first, then client `BACKEND_URL`).
3. Deploy the server; confirm logs show startup without validation errors; run `npm run admin:create` if this is a fresh DB.
4. Deploy the client; confirm `BACKEND_URL` resolves from the client host.
5. Run `node server/tools/smoke-check.cjs <apiBase> <frontendBase>` — all checks must pass.
6. Verify `/api/health` shows `database.status: connected`, `notifications.email: configured`, and payments `mode: live` (or deliberate demo flags).
7. Log in as admin: check Business details, Mail settings test email, upload a product image + invoice logo, review Orders/Invoices.
8. Place a low-value live order end-to-end (pay → webhook → invoice → print). Refund/cancel it after verification.
9. Register a test customer, place a COD order, confirm emails, check Account → Invoices read-only view and print.
10. Check mobile menu, homepage sections, `/find-tyres`, `/account`, and `/admin` on a real phone.
11. Configure uptime monitoring on `/api/health`, review logs for 5xx/webhook failures, and record a rollback plan.
12. Delete or isolate the test order/customer and any demo records used for the go-live check.

---

## 6. Open items and risk register

| Item | Severity | Status / action |
| --- | --- | --- |
| **Image 1 (pink alert in admin screenshot)** | Low (unreproduced) | Full admin sweep (18 sections), targeted probes and a fresh 2026-12-27 probe of all 14 admin sections reproduced **no** pink error alert, pink surface or sidebar overlap; console/API error counts were zero. Admin already has a friendly error boundary (`app/(admin)/error.js`) and inline red-50 alerts for real API failures. Likely a transient API/DB-unavailable state, a now-removed UI issue, or the Next.js dev overlay. If it recurs, capture the section URL and browser console/network error. |
| Real-provider verification | High for launch | MongoDB Atlas, live Razorpay payment + webhook, real SMTP delivery and R2 uploads could not be exercised without credentials. Complete §3 and §5 before launch. |
| Demo defaults in local `server/.env` | High if copied to production | Local env uses `PAYMENT_MODE=demo`, empty SMTP/R2 and local Mongo. Production validation blocks most unsafe combinations, but never upload local `.env` files or local DB data. |
| Razorpay webhook raw body | High if misconfigured | Express verifies webhook signatures against the raw body; ensure the hosting proxy/Next rewrite does not re-serialize the payload. Test with a real webhook delivery. |
| WhatsApp | Accepted limitation | Server sends no WhatsApp API messages; buttons open `wa.me` with a prefilled draft only. |
| Brand logos / product imagery / trademarks | Medium (legal) | Logos are cached locally with provenance (`client/public/brand-logos/SOURCES.json`); Ital and QA Brand use authored placeholders. Confirm trademark/usage rights before commercial launch. Demo products are fictional and must not be presented as real stock. |
| Catalogue quality | Medium (business) | 2,200+ OEM-synced products exist in the local DB with `stockQty: 0` (`On Order`) and prices; real stock/pricing must be verified by the owner before selling. Demo QA products/orders should be cleared from production. |
| Outdated audit docs | Low | Updated 2026-12-27 — `README.md`, this audit and the `docs/PROJECT_TODO.md` addendum reflect current status. Older audit files in `docs/` remain historical snapshots. |
| Uncommitted work | Medium (process) | 2026-12-26 work is committed through `8914743`; follow-up changes (admin pinning, navbar scroll fix, env-only OEM Sync credentials, doc updates) remain uncommitted. Review the diff and commit on a branch before deploying. |

---

## 7. Commands reference

```bash
# Backend (from server/)
npm run test:architecture
npm run test:contracts
npm run test:middleware
npm run test:api          # requires API + MongoDB + ADMIN_EMAIL/ADMIN_PASSWORD
npm run smoke -- http://127.0.0.1:4000 http://127.0.0.1:3000
npm audit --omit=dev

# Frontend (from client/)
npm run lint:assets
npm run build
npm audit --omit=dev
```

Local-only test artifacts used during this audit (Playwright probe scripts under `client/tools/_*.cjs`, `server/tools/_*.mjs`, and the stray `undefined/` screenshot folder) were removed after verification; the remaining files in `client/tools/` and `server/tools/` are the project's standard tooling.

---

## 8. Follow-up addendum — 2026-12-27

### 8.1 Changes made

| Area | Change | Files |
| --- | --- | --- |
| Admin pinned upper sections | Every admin tab's upper block (title, description, action buttons, tabs, filter/search rows, and OEM Sync's four KPI cards; Invoices' KPI strip) is wrapped in `.admin-pin`. The topbar now has a fixed 61 px height and the content wrapper has no top padding, so the pinned block sits at its sticky position (`top: 61px`) from first paint and does not travel or shift when scrolling. Pinned blocks are full-bleed with a solid `#f4f8f2` background, bottom border and subtle shadow, layered under the topbar. Pinning applies on desktop (≥1024 px, where the sidebar sits beside the content); on phone/tablet the block scrolls with the page so tall wrapped filters/KPIs never fill the viewport. | `client/app/globals.css`, `client/components/admin/AdminConsole.jsx`, all 12 tab components |
| OEM Sync spacing shift | Replaced the old `sticky top-[57px]` translucent/blurred header with `.admin-pin`, removing the title jump (natural 89 px vs pinned 57 px) and the clipped heading. Notices and errors were moved below the pinned block on every tab; fixed-position modals remain outside it. | `client/components/admin/OemSync.jsx`, list/orders/invoices/requests/customers/content/mail/products components |
| Sticky detail asides | Orders, Customers and Requests detail asides now use `.admin-aside` (sticky at ≥1280 px) with a measured top offset (`useAdminPinOffset` publishes `--admin-aside-top` from the pinned block's height), so they sit below the pinned block instead of overlapping it. The Mail settings preview column stays static because it is taller than the viewport below the pinned header (sticky would push its top under the pin near the end of the page). | `client/components/admin/useAdminPinOffset.js`, `Orders.jsx`, `Customers.jsx`, `Requests.jsx`, `MailSettings.jsx` |
| OEM Sync credentials env-only | `GROQ_API_KEY`, `CONTEXT_DEV_API_KEY` and `ALERT_WEBHOOK_URL` are read only from `server/config/env.js` (`process.env`). `syncService` no longer stores them in MongoDB and `$unset`s legacy `webhookUrl` / `groqApiKey` / `contextApiKey` on save; warranty checks, Groq vision, scheduler and alert webhooks use the env values. `testWebhook` uses only `env.alertWebhookUrl`. The admin screen shows read-only env status (masked tails) and notes that values live in `server/.env`; key/webhook inputs were removed. | `server/config/env.js`, `server/services/oemSync/{syncService,warrantyChecker,vision}.js`, `server/controllers/adminOemSyncController.js`, `client/components/admin/OemSync.jsx`, `server/.env.example` |
| Navbar scroll glitch | Header colour scheme/logo swap is atomic on scroll (no mid-scroll blend); only the shadow fades. Brand wrapper uses explicit pixel dimensions with a non-transitioning image. | `client/components/layout/Navbar.jsx`, `client/components/ui/Brand.jsx` |

**Image upload stack (unchanged, documented for reference):** `express.raw({ limit: '6mb' })` + `Request.formData()` in `server/middleware/uploadMiddleware.js` (no multer) → `req.imageFile` → `server/services/storageService.js` validates JPEG/PNG/WebP ≤ 5 MB and processes with `sharp` (auto-rotate, fit inside 1600×1600, WebP quality 82, first frame only) → uploads `products/<uuid>.webp` to Cloudflare R2 via `@aws-sdk/client-s3` (`PutObjectCommand`) when `R2_*` env is configured; production without R2 returns 503; development falls back to `server/public/uploads/products/`. Deletes remove the stored object; uploads/deletes are audit-logged.

### 8.2 Verification (2026-12-27, local)

| Check | Result |
| --- | --- |
| `server`: `test:architecture` | **PASS** — 15 models, 99 routes, 74 import-clean acyclic modules |
| `server`: `test:contracts` | **PASS** — 56 method/path & role checks |
| `server`: `test:middleware` | **PASS** — 11/11 boundary checks |
| `server`: `test:api` | **PASS** — 45/45 API acceptance checks |
| Env-only OEM Sync API probe | **PASS** — GET `/api/admin/oem-sync` returns `hasWebhookUrl/hasGroqKey/hasContextKey` booleans and masked tails only; PATCH `/settings` with `webhookUrl`/`groqApiKey`/`contextApiKey` ignores and purges them; warranty check and webhook test without env return 400 with "Set … in the server environment first." |
| Admin pinning probe (Playwright, all 14 sections @1600×900) | **PASS** — pinned block top = 61 px both before and after scrolling on every section; header 61 px; zero console errors. Orders/Customers/Requests asides sit at `61 + pinH + 16` px (261 px / 261 px / 337 px) with zero overlap at top, mid and bottom scroll on 1600×900 and 1280×800; Mail settings preview stays static. |
| Admin pinning probe (390×844, 768×1024, 1024×768) | **PASS** — no horizontal overflow at any width; no pinning below 1024 px (progressive scroll); pinned at 1024 px; pin heights measured per tab (e.g. invoices 302 px desktop / 639 px mobile, OEM Sync 244 px desktop / 442 px mobile). |
| `client`: `lint:assets` | **PASS** — 14 images, 134 source files |
| `client`: `npm run build` | **PASS** — production build (Next.js 16.5.3) |

**Known stale tooling:** `client/tools/test-admin-ui.cjs` still targets the pre-overhaul `/catalogue` search field and finder selectors (`#finder-make`, `.finder-submit`, `.finder-result`) and fails after its first product-create check; this is a test-script mismatch with the `/find-tyres` UI, not an application defect. It was not part of the 2026-12-26 verification set.

### 8.3 Remaining items

All items that blocked earlier were already external or process-related; the follow-up closed the non-credential code items it could (pinning, env-only credentials, docs, stale config notes). Still outstanding:

- Credentials/infrastructure: MongoDB Atlas URI, live Razorpay keys + webhook, SMTP credentials, Cloudflare R2 credentials, public HTTPS origins, and optional OEM Sync env keys (`GROQ_API_KEY`, `CONTEXT_DEV_API_KEY`, `ALERT_WEBHOOK_URL`).
- Process: commit the follow-up diff; update or retire the stale `test-admin-ui.cjs` script.
- Content/legal: brand-logo and imagery trademark rights; catalogue stock/pricing verification; removing demo/local QA data before production.
- Unreproduced: the "pink admin alert" screenshot (re-swept with zero alerts/console errors).
