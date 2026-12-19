# Pre-Deployment Audit — J.M. Tyres (Next.js client + Express API)

- **Date:** 2026-12-19
- **Repository:** `JM TYRES FULLSTACK` — 2 independent Node apps (`client/` Next.js 14.2.35, `server/` Express 4.22.3 on MongoDB driver 6.22.0, Node >= 20, ESM), 371 tracked files (~25.9 MB), HEAD `ca2e45e`, working tree clean.
- **Scope:** every route, controller, service, middleware, model, config file, client page/component/provider, deployment config (`vercel.json`, `next.config.js`, `.gitignore`, `.env.example`), dependency tree (`npm audit --omit=dev`), and repository file inventory. Excluded from code review: `node_modules`, `.next*`, `.local`, binary uploads.
- **Method:** three independent read-only audits (server security/logic, client, deployment/hygiene) plus direct re-verification of every claim cited below. Prior-round fixes and known false positives (`docs/FULLSTACK_AUDIT_2026-12-14.md` §0) were excluded from findings.
- **Companion documents:** `docs/PRE_DEPLOYMENT_TASKS.md` (checklist), `docs/PRE_DEPLOYMENT_REMEDIATION_PLAN.md` (phased plan with timelines and exit criteria), `docs/DEPLOYMENT_EXCLUSIONS.md` (files to delete/ignore/archive).
- **Status:** documentation only — no source or configuration file was modified in this round.

---

## 0. Executive summary

The application is **functionally complete and well hardened at the request-validation level** (Zod schemas, atomic stock updates, HMAC payment verification, webhook dedup, upload sanitisation, session-backed JWT, no SQL/NoSQL injection paths, no client XSS). The regression suites pass: **38/38 API checks, 9/9 middleware checks, 56 contract checks across 53 routes**, and `npm run build` is clean with 24 routes.

It is **not yet safe to push to production hosting as-is**. Four blockers (P0) must be closed first:

1. **Production mode is not fail-safe (C-01).** If the host omits `NODE_ENV=production` or `PAYMENT_MODE=live`, the API silently runs with a random per-process JWT secret, returns OTP `devCode` to clients, and lets customers mark orders "paid" through demo endpoints with no money moving. `validateEnvironment()` checks only port, Mongo URI, `AUTH_SECRET` and frontend origin.
2. **The local `server/.env` is production-unsafe and holds live secrets (C-02).** `PAYMENT_MODE=live` is paired with a **test** Razorpay key (`rzp_test_…`), `AUTH_SECRET` is empty, and Razorpay secrets + an admin password sit in plaintext. It must never be uploaded and its secrets must be rotated.
3. **The Vercel deployment path breaks `/uploads/*` and new image uploads (C-03).** `client/next.config.js` bakes `BACKEND_URL` into rewrites at **build time**; the Vercel service binding is only available at runtime, so the `/uploads/*` rewrite falls back to `http://127.0.0.1:4000`. Seeded catalogue images only work because 81 duplicate copies live in `client/public/uploads/products/`. New uploads require R2 (`R2_*` are empty) because the serverless filesystem is read-only.
4. **Critical/high dependency advisories (C-04).** `npm audit --omit=dev` reports **client: 1 critical + 2 high** (`next@14.2.35` carries multiple critical RCE/SSRF/DoS advisories; fix is `next@16.5.3`) and **server: 1 critical + 4 high** (`mongodb@6.22.0` SRV-validation critical, fix `7.10.1`; `xlsx@0.18.5` high with no npm fix; `sharp@0.33.5`, `nodemailer@7.0.13`, `zod@3.25.76` high, all major-bump fixes).

Nine further High items (P1) cover a committed admin JWT in `login_cookies.txt`, rate-limit collapse behind the proxy, order/payment transaction races, duplicate gateway orders on concurrent payment start, indefinite stock holds on unpaid orders, Google account pre-hijack, vulnerable spreadsheet parsing, plaintext OTP/reset tokens kept forever in logs, and client PII left in `localStorage` after sign-out.

### Finding counts

| Severity | Count | Meaning |
|---|---|---|
| **Critical (P0)** | 4 | Blocks production launch — money, auth, deploy breakage, critical CVEs |
| **High (P1)** | 9 | Must be fixed before real traffic or public push |
| **Medium (P2)** | 17 | Fix before launch where feasible; otherwise scheduled in week 1–2 post-launch |
| **Low (P3)** | 13 | Hygiene / polish / tooling |
| **Total** | **43** | |

---

## 1. Critical findings (P0 — launch blockers)

### C-01. Production mode is not enforced — demo payments and ephemeral sessions possible in production

| | |
|---|---|
| **Severity** | Critical |
| **Files** | `server/config/env.js:6-7,14,31,42-48`, `server/services/authService.js:112`, `server/services/orderService.js:153,194-199`, `server/services/paymentService.js:54-59,87`, `server/server.js:9` |

**Evidence**

- `env.js:6`: `const production = process.env.NODE_ENV === 'production';`
- `env.js:7,14`: when not production, `AUTH_SECRET` falls back to `globalThis.__jmDevSecret = randomBytes(48)` — a new secret per process. Every cold start or restart invalidates all sessions.
- `env.js:31`: `mode: process.env.PAYMENT_MODE === 'live' ? 'live' : 'demo'` — **any value other than the exact string `live` (including unset) silently selects demo mode.**
- `env.js:42-48` `validateEnvironment()` checks only: port range, `mongoUri` present, `production && authSecret < 32 bytes`, `production && no origin`. It does **not** require `NODE_ENV=production`, does **not** require `PAYMENT_MODE=live` in production, and does **not** verify the Razorpay key shape.
- `authService.js:112`: `devCode: env.production ? undefined : code` — OTP codes are returned in the API response whenever `NODE_ENV` is not `production`.
- `orderService.js:153,194-199` and `paymentService.js:54-59,87`: in demo mode, `POST /api/orders/:id/payment` selects `mode:'demo'`, and `/api/payments/demo/accept` + `/api/payments/demo/verify` mark orders/requests `paymentStatus:'paid'` with zero money.

**Impact**

- Missing `PAYMENT_MODE=live` in the host environment → every "online" order is marked paid with no money captured.
- Missing `NODE_ENV=production` → random JWT secret (sessions break on every restart/cold start) and OTP codes leaked to any caller.
- The health endpoint reports `payments.mode: "live"` today only because local `.env` sets it; there is no guard.

**Fix**

- In `validateEnvironment()`: when `NODE_ENV=production`, require `PAYMENT_MODE=live` (or an explicit `ALLOW_DEMO_PAYMENTS=true` opt-in), `RAZORPAY_KEY_ID` starting `rzp_live_`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` (or explicit `ALLOW_WEBHOOK_DISABLED=true`), and valid `FRONTEND_ORIGIN`/`TRUSTED_ORIGINS`.
- In `config/razorpay.js`: refuse to report `liveReady()` when the key id does not start `rzp_live_` in production.
- Ensure `app.js` (the Vercel entrypoint) runs validation on first DB connect — `mongoClient()` already calls `validateEnvironment()`, so making the function strict covers both entrypoints.
- Set `NODE_ENV=production` and `PAYMENT_MODE=live` in host env (never in a committed file).

---

### C-02. Local `server/.env` is production-unsafe and contains real secret material

| | |
|---|---|
| **Severity** | Critical (secret handling) |
| **Files** | `server/.env` (gitignored, never committed — verified via `git ls-files`), `server/.gitignore` |

**Evidence (names and shape only — values intentionally not reproduced here)**

- `PAYMENT_MODE=live` combined with `RAZORPAY_KEY_ID=rzp_test_…` (a **test** key, 23 chars). With `PAYMENT_MODE=live`, `liveReady()` is true, so the API reports `payments.mode:"live"` and takes the "live" code path against Razorpay's test gateway — payments appear to succeed without real money.
- `AUTH_SECRET` is **empty** (so a non-production boot uses the random per-process secret; a production boot fails validation).
- `RAZORPAY_KEY_SECRET` (24 chars), `RAZORPAY_WEBHOOK_SECRET` (48 chars) and `ADMIN_PASSWORD` (18 chars) are populated in plaintext. The admin password is weak/guessable and is also the bootstrap credential for `node seed.js`.
- `SMTP_*`, `R2_*`, `TRUST_PROXY` are empty; `TRUSTED_ORIGINS`/`FRONTEND_ORIGIN`/`SITE_URL` point at `localhost`.

**Fix**

- Never upload or commit `server/.env`. Configure all values as host environment variables.
- Rotate: Razorpay key id/secret, Razorpay webhook secret, admin password (use a password manager, 16+ random chars), and set a fresh `AUTH_SECRET` (>= 32 random bytes, e.g. `openssl rand -hex 48` or `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`).
- Use live keys (`rzp_live_…`) in production only after KYC; until then keep `PAYMENT_MODE=demo` deliberately or launch COD-only. Do not pair `live` mode with test keys.
- If this `.env` was ever copied to a shared machine or chat, treat every value as compromised.

---

### C-03. Vercel deployment: build-time `BACKEND_URL` breaks `/uploads/*`; read-only FS breaks new uploads

| | |
|---|---|
| **Severity** | Critical (deployment) |
| **Files** | `client/next.config.js:3-16`, `vercel.json`, `server/config/storage.js:6-9`, `server/app.js:24`, `server/services/storageService.js:44` |

**Evidence**

- `client/next.config.js:3`: `const backend = (process.env.BACKEND_URL || 'http://127.0.0.1:4000').replace(/\/$/, '');` and `:12-16` builds `rewrites()` from that value. Next.js evaluates `next.config.js` at **build time** and serialises the destinations into the routes manifest.
- `vercel.json` supplies `BACKEND_URL` to the `client` service only as a **runtime service binding** (`bindings: [{type:"service", service:"server", format:"url", env:"BACKEND_URL"}]`). Vercel service bindings do not resolve during builds, so the build bakes `http://127.0.0.1:4000` into the `/api/:path*` and `/uploads/:path*` rewrites.
- Browser `/api/*` calls still work because the top-level `vercel.json` rewrite `/api/(.*)` → `server` intercepts first. **`/uploads/*` has no top-level rewrite**, so any file not present in `client/public/uploads/products/` (e.g. `fd12e8f4-48be-484c-8fc4-d759f555edb7.webp`, all future admin uploads) 404s.
- `server/config/storage.js:6-9`: when R2 is not configured, storage mode is `not_configured` in production; the Express `/uploads` static route (`server/app.js:24`) reads from `server/public/uploads/products`, which is not part of the serverless function bundle and is read-only on Vercel. `R2_ENDPOINT/BUCKET/ACCESS_KEY_ID/SECRET_ACCESS_KEY/PUBLIC_BASE_URL` are all empty in `.env`.

**Fix (choose one, document it)**

1. **Recommended:** create a Cloudflare R2 bucket (or S3-compatible), set all six `R2_*` variables, and make `storageService` return public URLs. The 81 seeded Zetta images can stay in `client/public/uploads/products/` (they are tracked and served by Next static files) or be migrated to R2.
2. **If staying local-disk for now:** add a top-level `vercel.json` rewrite for `/uploads/(.*)` → `server` (so the static route is reached), deploy the server as a long-running Node service (not serverless) with a persistent volume, or accept that admin image uploads are disabled until R2 is configured.
3. Make `next.config.js` tolerant of a non-URL `BACKEND_URL` at build time (catch `new URL()` failure and fall back), and document that the Next `/api` rewrite is redundant under `vercel.json`.

**Related deployment notes (Medium, see M-07 / M-04 / L-10):** serverless function duration for `sharp` resize + `xlsx` import + cold Mongo connect; no `functions.maxDuration` in `vercel.json`; Node runtime not pinned.

---

### C-04. Critical/high dependency vulnerabilities (`npm audit --omit=dev`)

| | |
|---|---|
| **Severity** | Critical (client `next`), High (server driver/tooling) |
| **Files** | `client/package.json`, `server/package.json`, both lockfiles |

**Evidence (2026-12-19, `npm audit --omit=dev`)**

| App | Package | Installed | Severity | Advisories (summary) | Fix available |
|---|---|---|---|---|---|
| client | `next` | 14.2.35 | **critical** | 27 advisories incl. unauthenticated RCE on Windows-hosted servers (`GHSA-p293-qw3h-jr36`), RCE in Image Optimization API with AVIF/SVG (`GHSA-2xp9-vwfh-vxw4`, `GHSA-2464-fhr4-w9xw`), SSRF in rewrites/WebSocket upgrades, RSC cache poisoning, DoS, middleware bypass | `next@16.5.3` (major; requires React 19) |
| client | `postcss` | 8.5.3 (transitive via Next) | high | XSS via unescaped `</style>`, arbitrary file read via `sourceMappingURL` | via Next upgrade |
| client | `sharp` | 0.33.5 | high | libvips/libheif/librsvg CVEs (`GHSA-f88m-g3jw-g9cj`, `GHSA-rgj7-g3m4-5g8c`, `GHSA-wq5f-xc86-pv6w`) | `sharp@0.35.6` (major) — **also unused in client, remove** |
| server | `mongodb` | 6.22.0 | **critical** | SRV validation can redirect DB traffic outside expected domain (`GHSA-qmhq-mh7j-xr7c`); OIDC env confusion (moderate) | `mongodb@7.10.1` (major) |
| server | `xlsx` | 0.18.5 | high | Prototype pollution (`GHSA-4r6h-8v6p-xvw6`), ReDoS (`GHSA-5pgg-2g8v-p4x9`) | **No npm fix** — SheetJS >= 0.20.x from vendor CDN or replace parser |
| server | `sharp` | 0.33.5 | high | same libvips/libheif/librsvg CVEs | `sharp@0.35.6` (major) |
| server | `nodemailer` | 7.0.13 | high | Multiple CRLF/header injection, addressparser DoS, raw-option file read/SSRF advisories | `nodemailer@10.6.8` (major) |
| server | `zod` | 3.25.76 | high | Memory exhaustion on oversized constrained collections (`GHSA-mrhx-c7xc-m3w5`) | `zod@4.6.7` (major) |

**Exposure notes**

- Next.js: the app does not use `next/image` (0 imports), so the Image Optimization RCEs are less directly reachable, but the `/_next/image` endpoint and RSC/SSRF/DoS surfaces still exist; `next@14.2.35` is end-of-life.
- MongoDB driver: the SRV advisory matters when connecting with `mongodb+srv://` (Atlas). A standard `mongodb://host1,host2,host3/?replicaSet=...` seed list avoids SRV parsing.
- `xlsx` is only invoked on the admin-only bulk import route (`server/controllers/adminProductController.js:89`), behind `requireAdmin` and a 10/hour rate limit — exposure is staff-side, not anonymous.
- `sharp` processes only admin-uploaded images (6 MiB cap, `limitInputPixels: 36e6`, re-encode to webp).
- `nodemailer` is only active when SMTP is configured; messages are app-generated (no user-controlled headers).

**Fix**

- Plan a dedicated dependency-upgrade branch: `next` 14.2.35 → 16.5.3 with `react`/`react-dom` 19, `mongodb` 6 → 7.10.1, `zod` 3 → 4.6.7, `nodemailer` 7 → 10.6.8, `sharp` 0.33.5 → 0.35.6, and replace `xlsx` (vendor SheetJS 0.20.x tarball or CSV-only parser). Re-run all suites and the Playwright flows after each bump. See `PRE_DEPLOYMENT_REMEDIATION_PLAN.md` Phase 2 for sequencing and rollback.

---

## 2. High findings (P1)

### H-01. Admin session JWT committed in `login_cookies.txt`

| | |
|---|---|
| **Severity** | High (security hygiene, pre-push blocker) |
| **Files** | `login_cookies.txt` (tracked; present in history commits `ec85a33`, `da3ef78`), `cookies.txt` (tracked, empty jar) |

**Evidence:** `login_cookies.txt` is a Netscape cookie jar holding a signed `jm_session` JWT (`{"alg":"HS256"}` / `{"role":"admin","jti":"0a7708a3…","sub":"6b0fd04a8cf6faa70e3d1ce4","iat":1797192298,"exp":1797221098}` — expired 2026-12-14). It exposes the admin account's Mongo `_id` and a real signed session artifact. `cookies.txt` is header-only.

**Fix:** delete both files; add `*cookies*.txt` to `.gitignore`; purge from git history with `git filter-repo` (or BFG) before pushing to any public remote; confirm production `AUTH_SECRET` is a fresh secret (see C-02) so no dev-era token can ever validate. Full file-handling table: `docs/DEPLOYMENT_EXCLUSIONS.md` §1.

---

### H-02. All IP rate limits collapse behind the reverse proxy (`TRUST_PROXY` empty)

| | |
|---|---|
| **Severity** | High |
| **Files** | `server/middleware/rateLimitMiddleware.js:10`, `server/app.js:22`, `server/config/env.js:21`, `server/.env` (`TRUST_PROXY=` empty) |

**Evidence:** `app.set('trust proxy', env.trustProxy.length ? env.trustProxy : false)`. The browser only talks to Next.js, which proxies `/api/*`; Express therefore sees the proxy's address as `req.ip`. Without `TRUST_PROXY`, every visitor shares one counter for login (20/h), register (8/h), OTP request (5/h), password reset, enquiries (8/h) and tyre-finder (60/h).

**Impact:** one abusive client (or ordinary traffic bursts) exhausts the shared bucket and locks out all users (self-DoS); conversely a per-IP limit cannot distinguish users.

**Fix:** set `TRUST_PROXY` for the hosting topology (behind a single Vercel/Next hop, `TRUST_PROXY=1` or the loopback hop count; verify with a request carrying a forged `X-Forwarded-For` that Express still resolves the client IP correctly and that the first untrusted hop is not accepted). Add per-identifier secondary keys (email/phone hash) for login/OTP/reset. Add a middleware test asserting two different `X-Forwarded-For` clients do not share a bucket when `TRUST_PROXY` is configured.

---

### H-03. Order transaction reads bypass the snapshot; cancel/status guards are stale (TOCTOU)

| | |
|---|---|
| **Severity** | High |
| **Files** | `server/services/orderService.js:28-34,205-236,246-254` |

**Evidence**

- `findOrder()` (`:31`) calls `orders(db).findOne(...)` **without** `{ session }`; `cancelOrder` (`:206`) calls it inside `withTransaction`, so the read is outside the snapshot.
- `cancelOrder` checks `paymentStatus === 'paid'` / status in memory (`:207-209`), restocks, then updates with filter `{ _id: order._id, status: { $ne: 'cancelled' } }` (`:226`) and sets `refundRequired: order.paymentStatus === 'paid'` (`:228`) from the stale read.
- `updateOrderStatus` (`:246-253`) checks `delivered` finality in memory but the update filter only excludes `cancelled`.

**Impact:** a concurrent customer cancel and payment verification (or admin "mark paid") can cancel a paid order with `refundRequired:false` (lost refund tracking); a concurrent admin status change can regress a `shipped`/`delivered` order or double-restock.

**Fix:** pass `{ session }` to `findOrder`; include the expected `status` and `paymentStatus` in each `findOneAndUpdate` filter and derive `refundRequired` from the matched document (`returnDocument: 'before'` or `$cond`-style logic); throw a 409 and retry the transaction when `modifiedCount === 0`. Add a concurrency test (parallel cancel + verify) to `server/tests/`.

---

### H-04. Concurrent payment start creates orphan Razorpay orders

| | |
|---|---|
| **Severity** | High |
| **Files** | `server/services/paymentService.js:31-43`, `server/services/orderService.js:133-151`, `server/models/PaymentModel.js:4`, `server/models/OrderModel.js:7-12` |

**Evidence:** `startPayment` checks for an existing pending payment (`:31`), then calls Razorpay `POST /orders` (`:37`) **before** inserting the payment document (`:40-41`). Two simultaneous requests both pass the check and both create gateway orders; the unique partial index rejects the second insert (11000 path returns the first), leaving the second gateway order unrecorded. If the customer pays the orphan, the webhook finds no matching payment and acks as unmatched (`paymentService.js:125-132`) — money is captured but not attributed. `startOrderPayment` (`orderService.js:133-151`) has the same read-then-create-then-update pattern and the second update can fail with a raw 11000.

**Fix:** reserve the pending payment/order state atomically **before** calling the gateway (insert a pending doc with a generated idempotency key or update `razorpayOrderId: null` under a conditional filter), then create the gateway order and persist its id; on gateway failure mark the reservation failed. Alternatively pass a deterministic idempotency key to Razorpay and reconcile unmatched webhooks to the reservation. Add a parallel-request test.

---

### H-05. Unpaid online orders hold stock indefinitely

| | |
|---|---|
| **Severity** | High (business logic / inventory) |
| **Files** | `server/services/orderService.js:61-90,133-138`, `server/routes/orderRoutes.js:11` |

**Evidence:** `createOrder` decrements `stockQty` and sets `stockReserved:true` for every order before any payment (`:61-90`). Online orders stay `placed` / `paymentStatus:'pending'` with no expiry, cancellation job, or reservation timeout. Order creation is rate-limited at 20/hour (`orderRoutes.js:11`) and allows 40 tyres per order.

**Impact:** a signed-in user can reserve 40 units per order × 20 orders/hour and make real stock unsellable until an admin manually cancels each order. Stock is only released by `cancelOrder` or request rejection.

**Fix:** add a payment window (e.g. 30 minutes): scheduled cleanup (cron/queue) or lazy expiry check that cancels stale `placed`+`pending` online orders and restocks; or reserve stock at payment start instead of order creation; cap active unpaid orders per customer. Document the chosen policy.

---

### H-06. Account pre-hijack via unverified email registration + Google auto-link

| | |
|---|---|
| **Severity** | High (auth) |
| **Files** | `server/services/authService.js:44-52,80-86`, `server/controllers/authController.js:11-16,23-28` |

**Evidence:** `register()` creates an account with `accountStatus:'active'` immediately and no email verification. `authenticateGoogle()` looks up by `googleSub`, then by `email`; if a user with that email exists and has no `googleSub`, it **silently attaches** `googleSub` to that account (`:83-86`) and logs in.

**Impact:** attacker pre-registers `victim@example.com` with a password; when the victim later uses "Sign in with Google", the victim's Google identity is linked into the attacker's account. The attacker keeps password access to the account and sees the victim's orders, addresses and phone number.

**Fix:** either require email verification before an account becomes active / before Google auto-link, or only auto-link when the existing account already has a verified credential (e.g. `emailVerified:true`); otherwise return a "sign in with your existing method first" error and send a notification email. Add a `emailVerified` field and a verification flow, or disable Google auto-link until then.

---

### H-07. Vulnerable spreadsheet parser on admin bulk import + unbounded catalogue load

| | |
|---|---|
| **Severity** | High |
| **Files** | `server/controllers/adminProductController.js:82-101`, `server/package.json` (`xlsx: ^0.18.5`) |

**Evidence:** `XLSX.read(Buffer.from(await file.arrayBuffer()), { type:'buffer' })` (`:89`) parses staff-supplied `.xlsx/.xls/.csv` with a library that has unpatched prototype-pollution and ReDoS advisories (see C-04). The same handler loads every product's `sku` and `slug` into memory with two full-collection `find({})` calls (`:100-101`).

**Fix:** replace `xlsx` with SheetJS >= 0.20.x from the vendor's CDN/tarball (npm's 0.18.5 is stale) or a strict CSV-only parser; enforce the existing 6 MiB / 1,000-row caps before parsing; use projections + a bounded/streamed SKU set (or `distinct` with a cap). Keep the verified bulk-import response contract (`{inserted, skipped, failed, total, errors, message}`) unchanged — the client and tests depend on it.

---

### H-08. Plaintext OTPs, reset tokens and PII retained indefinitely in notification/audit logs

| | |
|---|---|
| **Severity** | High (privacy) |
| **Files** | `server/services/notificationService.js:14,22-24`, `server/services/authService.js:107-112`, `server/controllers/authController.js:46-50`, `server/models/NotificationModel.js:3`, `server/models/AuditLogModel.js:3`, `server/controllers/adminController.js:20-23` |

**Evidence:** `notify()` inserts `{ message, link }` verbatim (`notificationService.js:14`). OTP requests store `message: "Your one-time login code is 123456…"` (`authService.js:107-111`); forgot-password stores `link: "...?reset=<raw token>"` (`authController.js:46-49`). `notification_logs` is indexed only on `{key, createdAt}` and `audit_logs` only on `{createdAt}` — no TTL. `GET /api/admin/notifications` returns 70 full documents. Emails/phones are stored in `recipient`.

**Fix:** redact before insert — store a hash or omit the body/link for OTP and reset messages (deliver the real message to the transport only), or add a `redacted` flag; add TTL retention indexes (e.g. 30 days notifications, 180 days audit) per policy; have the admin endpoint project a safe subset.

---

### H-09. Sign-out leaves cart, wishlist and saved address PII in `localStorage`

| | |
|---|---|
| **Severity** | High (privacy, shared devices) |
| **Files** | `client/components/account/AccountDashboard.jsx:31-32,364-368`, `client/components/account/AuthPage.jsx:107-109,304-306,366-369`, `client/components/admin/AdminConsole.jsx:84-87`, `client/components/store/StoreProvider.jsx:8-9`, `client/components/store/CheckoutClient.jsx:26,70,114` |

**Evidence:** every sign-out path only `POST`s `/api/auth/logout` and navigates; a repo-wide search finds **no** `localStorage.removeItem` / `localStorage.clear` anywhere in `client/`. Keys persisted: `jm_cart_v1`, `jm_wishlist_v1` (`StoreProvider.jsx:8-9`), `jm_address_v1`, `jm_addresses_v1` (`AccountDashboard.jsx:31-32`, `CheckoutClient.jsx:26`). The saved address includes full name, phone, email and street address and pre-fills checkout (`CheckoutClient.jsx:70`).

**Impact:** on a shared device, the next visitor sees the previous user's cart/wishlist and can read or reuse their saved address.

**Fix:** add a `clearLocalUserData()` helper in `client/lib/` that removes all four keys (and any future user-scoped keys) and call it on every logout path and whenever the signed-in user id changes (compare in `StoreProvider`/`Navbar` via `jm-auth-changed`). Optionally namespace keys by user id.

---

## 3. Medium findings (P2)

| ID | Area | File:line | Issue | Recommended fix |
|---|---|---|---|---|
| **M-01** | Server validation | `server/middleware/validationMiddleware.js:4`, `controllers/adminProductController.js:36`, `controllers/paymentController.js:12`, `controllers/adminRequestController.js:7-8` | `express.json({strict:false})` accepts JSON `null`; handlers reading `req.body.x` throw `TypeError` → 500 instead of 400. | In `jsonBody`, reject non-plain-object parsed bodies (`!req.body || typeof req.body !== 'object' || Array.isArray(req.body)` → 400), or use optional chaining at the four sites. |
| **M-02** | Auth/OTP | `server/services/authService.js:112,121,126-128`, `models/OtpModel.js:6`, `models/UserModel.js:6` | `users.phone` is not unique and `otp_codes.phone` index is non-unique; OTP login picks the first active user matching the phone. Code-hash comparison uses `!==` (not timing-safe). `devCode` exposure is only gated by `!production` (covered by C-01). | Make phone unique (or require explicit account selection), compare hashes with `crypto.timingSafeEqual`, keep `devCode` disabled whenever `NODE_ENV !== 'development'` or behind a test flag. |
| **M-03** | Admin dashboard | `server/controllers/dashboardController.js:34,38` | `orderRevenue` sums all orders with `paymentStatus:'paid'`, including demo-mode payments (`paymentMode:'demo'`), while `realSuccessfulPayments` filters `mode:'live'`. Revenue metrics are inconsistent/misleading. | Exclude `paymentMode:'demo'` from `orderRevenue` or report demo vs live separately in the response/UI. |
| **M-04** | Info disclosure / rate limits | `server/controllers/healthController.js:13-29`, `routes/paymentRoutes.js:9,11`, `controllers/catalogController.js:6-9`, `services/catalogService.js:63-97` | Unauthenticated `/api/health` returns DB mode (replica set/standalone), heap/RSS, storage/notification/payment modes and `keyId`; `/api/payments/config` returns mode/keyId/readiness; catalog aggregations, health and webhook have no rate limit. | Return minimal `{ok,status}` publicly; move detailed diagnostics behind an admin route or monitoring token; add coarse IP limits to catalog aggregations and `/api/payments/config`. |
| **M-05** | Origin allow-list | `server/middleware/originMiddleware.js:4-11` | `http://localhost:3000`, `127.0.0.1:3000`, `localhost:4000`, `127.0.0.1:4000` are always appended to the allow-list even when `production` is true. | Append dev origins only when `!env.production` (tests send no Origin, so they are unaffected). |
| **M-06** | Transactions / DB | `server/config/db.js:57-65`, `services/commerceService.js:73-76`, `services/orderService.js:61-93` | Standalone MongoDB has no multi-document transactions: `withTransaction` runs `task(undefined)` silently. Order/request/stock operations can partially apply on error or concurrency. README documents standalone for local use only. | Log a prominent startup warning in production when standalone is detected; require a replica set in production via an env flag (e.g. `REQUIRE_REPLICA_SET=true`) and verify `replSetGetStatus` at startup. Use Atlas/replica set in hosting. |
| **M-07** | Deployment config | `vercel.json`, `server/config/db.js:2-3,27`, `server/config/storage.js:21-23` | Vercel Services are Beta; server relies on auto-detected runtime and has no `functions`/duration config. `sharp` resize + `xlsx` import + `bcryptjs` cost-12 hashing + Mongo cold connect (`serverSelectionTimeoutMS: 6000`) can exceed the default function timeout. | Add `functions: { "**/*.js": { "maxDuration": 30 } }` (or the Express-framework equivalent) and confirm the plan's timeout allows it; warm/monitor cold starts. |
| **M-08** | Client admin route | `client/app/(auth)/account/requests/[id]/page.js:7-11`, `client/components/account/RequestDetails.jsx:6,13,116` | The page admits `["customer","admin"]` and passes `admin` to `RequestDetails`, but the component always fetches customer-scoped `GET /api/requests/:id`; `commerceService.getRequest` filters `customerId: actor._id` for non-admin → admins see "Request not found." | When `admin` is true, fetch `/api/admin/requests/:id` (controller passes `admin=true`) or redirect admins to `/admin?request=…`. |
| **M-09** | Client cart | `client/components/store/WishlistClient.jsx:53-59`, `StoreProvider.jsx:27-30`, `AddToCartButton.jsx:13-14` | Wishlist "Add to cart" passes a snapshot whose `stockQty` may be 0; `stockCap()` returns `MAX_QTY` (20) when stock <= 0, so out-of-stock items enter the cart (the product button blocks them); checkout then fails 409. Wishlist snapshots never refresh price/stock. | Block `stockQty <= 0` in the wishlist add path (call `notifyOutOfStock`) and refresh wishlist items from `/api/products` on mount. |
| **M-10** | Client auth gate | `client/components/store/StoreProvider.jsx:107-111` | `gate()` returns `true` while `user === undefined` (auth still resolving), so a signed-out visitor clicking Add to cart/wishlist in that window gets no login prompt and items persist to localStorage. | Return `false` while `undefined`, queue the intended action and re-evaluate once `/api/auth/me` resolves (open the login prompt if still signed out). |
| **M-11** | Client a11y | `StoreProvider.jsx:196-330`, `CheckoutClient.jsx:345-402`, `OrderDetailsClient.jsx:272-317`, `CatalogueClient.jsx:274-287` | Dialogs declare `role="dialog" aria-modal="true"` but have no initial focus, focus trap, focus restore or `aria-labelledby`; Escape handling exists only in `StoreProvider.jsx:92-97`. | Extract a shared `Dialog` component: focus first control on open, trap Tab, restore focus on close, handle Escape, wire `aria-labelledby` to the title. |
| **M-12** | Client SEO | `client/app/layout.js:10-22`, `client/app/(others)/tyres/[slug]/page.js:24-34`, cart/checkout/wishlist/login/register/account pages | No `metadataBase`, canonical URLs, OG image or Twitter card; no `app/robots.js` or `app/sitemap.js`; only admin pages set `robots: { index:false }` — cart, checkout, wishlist, login, register, account, order pages are indexable. | Add `metadataBase` + per-page canonical/OG; add `robots.js` and a `sitemap.js` covering product slugs; set `robots: { index:false, follow:false }` on private/transactional pages. |
| **M-13** | Client catalogue filters | `client/components/catalogue/CatalogueClient.jsx:57-88,249`, `server/services/catalogService.js:21-23,28` | Debounce (250 ms) applies only when `filters.q` is non-empty; typing a partial tyre size or price fires an immediate request, the server rejects incomplete size/price with 400, and the page shows an alert on nearly every keystroke while stale results remain. URL is updated only with `replaceState`; back/forward navigation does not resync filters. | Debounce/validate all free-text inputs client-side (only query when size matches the expected pattern or is empty; clamp prices), clear errors for incomplete input, and listen to `popstate` to resync filters. |
| **M-14** | Client/server price consistency | `client/components/store/StoreProvider.jsx:12-25,169-170`, `CheckoutClient.jsx:84,324,329-335`, `server/services/orderService.js:58,73-78,84` | Cart lines store add-time `pricePaise` snapshots and checkout displays `cartTotalPaise`; the server recomputes the order total from current product prices. If an admin changes a price or stock after the item was added, the customer sees one total and the order is created at another (or fails 409 on stock). | Revalidate cart lines against `/api/products` on checkout mount (and on focus), update or flag changed price/stock before submit, and show the server-confirmed total after order creation. |
| **M-15** | Dev tooling checks | `server/tools/verify-architecture.cjs:23`, `client/tools/verify-assets.js:9,33`, `client/assets/Assets.jsx:2-14` | `npm run test:architecture` fails: asserts 13 `*Model.js` files but there are 15 (`BusinessModel.js`, `SiteContentModel.js` added; both used via `site_settings`/`site_content` collections). `npm run lint:assets` fails: regex expects single-quoted `import X from './images/Y';` but `Assets.jsx` uses double quotes (0 imports matched); its `public/` allow-list (`fonts`, `demo`, `brand-logos`) omits the tracked `uploads` directory. | Update the model count to 15 (or derive it from `models/index.js`); make the asset import regex quote-agnostic; add `uploads` to the allowed public dirs. Re-run both checks and include them in CI. |
| **M-16** | Server headers | `server/app.js:19-28` | No baseline security headers on API responses (`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, HSTS). | Add a small middleware setting `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, and `Strict-Transport-Security` when `env.production`; verify tests still pass. |
| **M-17** | Auth reset tokens | `server/services/authService.js:155-163` | `issueReset()` inserts a new reset token without deleting prior ones, so multiple reset links stay valid for 30 minutes. | `passwordResets(db).deleteMany({ userId: user._id })` before inserting the new token. |

---

## 4. Low findings (P3)

| ID | Area | File:line | Issue | Recommended fix |
|---|---|---|---|---|
| **L-01** | Client business info | `client/components/store/OrderDetailsClient.jsx:254` | Order help phone hard-coded as `+91 83368 19093`; ignores owner-edited business settings used everywhere else (`useBusiness()`). | Use `useBusiness()` for display and `tel:` href. |
| **L-02** | Client profile | `client/components/account/AccountDashboard.jsx:331-362` | Saving profile shows a notice but does not update the greeting/sidebar/Navbar (`user.name` stale until reload). | Set the user from `data.user` and dispatch `jm-auth-changed`. |
| **L-03** | Client tyre finder | `client/components/sections/TyreFinder.jsx:35-49` | Brand/vehicle option fetches ignore `response.ok` and swallow errors (`.catch(() => {})`); dropdowns silently stay empty on API failure. | Check `r.ok`, show an error state with retry/fallback. |
| **L-04** | Client Razorpay loader | `CheckoutClient.jsx:162-171`, `OrderDetailsClient.jsx:91-100`, `RequestDetails.jsx:60-71` | Same script loader duplicated three times; no in-flight promise dedupe; a failed `<script>` tag is left in the DOM and later clicks append new tags. | Shared `loadRazorpay()` singleton promise that removes the failed script on error. |
| **L-05** | Client images | `client/next.config.js`, `ProductGallery.jsx:10-14,35-39`, `ProductCard.jsx:18`, `CartPageClient.jsx:40`, `WishlistClient.jsx:42`, `OrderDetailsClient.jsx:199` | No `next/image` usage (48 raw `<img>`); several product/cart/order images lack explicit `width`/`height` or `loading="lazy"`. | Add width/height + lazy loading below the fold now; evaluate `next/image` with the Next 16 upgrade (C-04). |
| **L-06** | Client cleanup | `AddToCartButton.jsx:69-74`, `CheckoutClient.jsx:60-80`, `RequestDetails.jsx:23-25` | `setTimeout` not cleared on unmount; checkout `/api/auth/me` effect lacks an alive guard; `RequestDetails` effect does not reset `error` when `id` changes. | Track timer in a ref; add alive flag; reset error in the effect. |
| **L-07** | Server dead/duplicate code | `server/tools/seed.js` (byte-identical to `server/tools/create-admin.cjs`, SHA-256 `A083236A4CD1…`), `server/seed.js`, `server/config/db.js:54` (`serialize()` unused), `server/middleware/authMiddleware.js:6` (`optionalActor` unused), `server/tools/import-zetta-db.js` | Duplicate admin-bootstrap scripts; two unused exports; `import-zetta-db.js` upserts `zetta-products.json` (81 alloy-wheel products with `isDemo:false`) bypassing the DEMO labelling. | Delete `tools/seed.js` (keep one bootstrap script); remove or quarantine unused exports; document the Zetta import as a one-time production data load (it is how the live catalogue was seeded) and keep it out of routine scripts. |
| **L-08** | Client admin order route | `client/app/(others)/order/[id]/page.js:13-20`, `client/lib/backend.js:29`, `server/controllers/orderController.js:6` | The page allow-list includes `"admin"`, but `getOrder()` calls customer-scoped `GET /api/orders/:id`; an admin opening another customer's order URL gets `notFound()`. | Remove `"admin"` from the page allow-list (admins use the console), or add an admin read path. |
| **L-09** | Client dependency | `client/package.json:24` (`sharp` 0.33.5) | `sharp` is declared as a client dependency but never imported and `next/image` is unused. | Remove `sharp` from `client/package.json` (resolves the client sharp advisory too). |
| **L-10** | Runtime pinning | `client/package.json:8`, `server/package.json:10` | Both declare only `engines.node >= 20.0.0`; no `.nvmrc`/exact version. Dev machine runs Node 24.20.0. | Pin the host Node version (e.g. 22 LTS or 24) via `.nvmrc` and `engines`, and match it in Vercel project settings. |
| **L-11** | Dev artifacts | `client/tools/start-local-mongo` (server), `server/.local/`, `client/.local/`, `.next-admin-audit/`, `.next-codex-final/`, `server/public/uploads/products/` | Local Mongo binaries/data (~365 MB) and stale build dirs (~150 MB) exist on disk. | Handled by `docs/DEPLOYMENT_EXCLUSIONS.md` §3 (delete before packaging; already gitignored). |
| **L-12** | Observability | `server/controllers/healthController.js`, `README.md` | No documented uptime check, structured error logging, or post-deploy smoke script beyond manual curl. | Document an external uptime probe on `/api/health` (minimal public response after M-04), add a post-deploy smoke script/checklist (see tasks doc §E). |
| **L-13** | Repo hygiene | `client/docs/browser-verification.json`, `client/docs/visual-request-verification.json` | Generated Playwright reports with `http://127.0.0.1:3000` and a failure message are committed. | Delete and ignore; see `docs/DEPLOYMENT_EXCLUSIONS.md` §4. |

---

## 5. Test & verification evidence (this round)

| Check | Command / location | Result |
|---|---|---|
| API acceptance suite | `server/tests/test-api.cjs` against fresh server on port 4100 (`TEST_URL=http://127.0.0.1:4100`, rate limits reset first) | **PASS — 38/38 checks** |
| Middleware boundary suite | `server/tests/test-middleware.cjs` | **PASS — 9/9 checks** |
| Route contract suite | `server/tests/test-contracts.cjs` | **PASS — 56 method/path and role checks across 53 routes** |
| Production build | `npm run build` in `client/` (Next 14.2.35) | **PASS — 24 routes, shared JS 87.3 kB, 0 errors** |
| Architecture check | `node tools/verify-architecture.cjs` in `server/` | **FAIL** — `15 !== 13` model count (stale assertion, M-15) |
| Asset check | `npm run lint:assets` in `client/` | **FAIL** — regex matches 0 of 13 double-quoted imports; `public/uploads` not allow-listed (M-15) |
| Dependency audit | `npm audit --omit=dev` in both apps | **client:** 1 critical, 2 high; **server:** 1 critical, 4 high, total 8 (C-04) |
| Bulk import contract + UI | Verified earlier round: 40/40 API checks (CSV/XLSX/error cases/cleanup) + browser end-to-end via `/admin/login` → `/admin/products` → Bulk import modal (Added 2 / Skipped 1 / Failed 1); response contract `{inserted, skipped, failed, total, errors, message}` matches `client/components/admin/Products.jsx` | **PASS** |
| Static scan | `console.log`/`debugger` in client/server source: 0; `TODO`/`FIXME`/`HACK`: 0; `dangerouslySetInnerHTML`: only JSON-LD at `client/app/(user)/page.js:62` (escaped); hardcoded localhost: only `client/lib/backend.js:4` and `next.config.js:3` fallbacks | **Clean** |

---

## 6. Verified OK (do not re-report)

**Previously fixed / known false positives** (from `docs/FULLSTACK_AUDIT_2026-12-14.md` §0, re-confirmed untouched): C1 mojibake (tooling artifact), H1/H2 storage regexes (`{36}` matches UUIDs), H3 bare `/admin` (optional catch-all works), M2 schemas, M3 missing-Origin pass-through (deliberate), M6 single partial payment (deliberate), M11 `jsonBody` empty-body rejection (tested contract), enquiry invalid id → 404 (contract), R6 checkout busy state, `FeaturedCatalogue:54` `.map`, P3 JWKS eager-init claim. All earlier fixes (M1/M4/M5/M8/M10, P3, client M12–M15, R1–R12, mobile UI rounds, bulk import) remain in place.

**Server hardening verified in this round**

- Cookies/JWT: `jm_session` is `httpOnly`, `SameSite=Lax`, `Secure` in production, `path=/`, cleared on logout (`server/utils/token.js:8,19-23`); HS256 only with `exp` + random `jti`, verified against the live `sessions` collection and active user (`authService.js:22-39`); session TTL index.
- Passwords/reset: bcrypt cost 12, 72-byte cap, dummy-hash compare for unknown emails (`authService.js:58-59`); reset tokens are 32-byte random, stored SHA-256 hashed, atomically consumed inside a transaction with all sessions revoked; forgot-password response is enumeration-neutral.
- Payments: HMAC-SHA256 + `timingSafeEqual` for payment signatures and raw webhook bodies; server-side Razorpay re-fetch validates `status === 'captured'`, `order_id`, amount and `INR`; amounts come from server snapshots; demo controls reject non-demo payments; unique partial indexes on pending payments and gateway IDs; webhook raw-before-JSON, 128 KiB cap, persisted event dedup.
- Stock: conditional `$gte` decrements inside `withTransaction`; all lines validated before any decrement; cancel restocks only `reservedQty` and blocks paid/live-pending requests.
- Input validation/injection: Zod schemas with strict objects, max lengths and array caps; `escapeRegex` applied to every regex-derived filter; strict 24-hex `objectId`; body limits 32 KiB JSON / 6 MiB upload / 128 KiB webhook.
- Uploads: sharp decode with `limitInputPixels: 36e6`, `failOn:'error'`, animated images rejected, re-encode to webp, random UUID keys, local writes with `flag:'wx'`; delete validates path/key regex and refuses images still referenced; `/uploads` static uses `dotfiles:'deny', fallthrough:false`.
- Error handling: only `ApiError` messages returned; duplicate-key → generic 409; production 500 returns a generic message; `x-powered-by`/etag disabled; `/api` responses `Cache-Control: no-store`.
- Rate limiting: Mongo-backed atomic upsert with unique key + TTL and fail-open on null retry; per-actor admin caps (600 read / 60 write per hour) and per-actor order/request/image/bulk caps.
- Indexes: all lookup paths indexed (`models/index.js:17-32`); TTL on sessions, password resets, OTP codes, rate limits; unique webhook `eventId`.

**Client hardening verified in this round**

- Routing: every internal `href`/`Link` in `Navbar`, `Footer`, `nav.js`, `footer.js`, `services.js` resolves to an existing route; `/catalogue` redirect forwards all filter keys; no dead routes.
- Client↔server contracts: all fetch URLs, methods and bodies match server routes and Zod schemas (auth, products, orders, requests, enquiries, payments, admin).
- Money/date formatting: paise → INR via `en-IN`; `formatDate` used only in client components (no hydration mismatch).
- XSS: only JSON-LD uses `dangerouslySetInnerHTML`, with `<`, `>`, `&` escaped; no `eval`/`innerHTML`.
- Secrets: no server-only secret reaches the client bundle; `process.env` references are `NEXT_PUBLIC_*` plus server-side `BACKEND_URL`; Razorpay `keyId` returned only in live mode.
- Auth gating: server pages check session/role; `next` redirects restricted to same-origin paths; admin login logs out non-admins; checkout clears cart only after COD order creation or verified payment.
- Error boundaries/loading: every route group has `loading.js`, `error.js`, `not-found.js`; `notFound()` used for missing products/orders.
- Accessibility basics: `lang="en-IN"`, labelled form fields, `aria-label` on icon buttons, `role="alert"` errors, `aria-pressed` gallery thumbnails, decorative icons hidden; only dialog focus management is missing (M-11).
- Images: all `<img>` have meaningful or empty `alt`; below-fold images lazy-loaded in main sections; aspect-ratio containers limit CLS.
- Responsive: mobile-first Tailwind with intentional `max-[720px]` overrides; grids collapse to one column; dialogs and filter drawer fit <= 720 px; viewport export present.

**Deployment/hygiene verified in this round**

- `vercel.json` structure is valid for the current Services schema (two services, bindings, `/api/(.*)` rewrite before catch-all); demo payment routes are safely gated; no `/debug` or `/test` routes; only owner-protected `POST /api/admin/demo-seed`.
- No hardcoded credentials in tracked source (only test fixtures with obvious dummy values); no `console.log`/`debugger`/`TODO`/`FIXME` in runtime source.
- `client/.env` and `client/.env.local` contain only `BACKEND_URL` + `NEXT_PUBLIC_*` (no secrets).
- Unused dependency check: `sharp` in client is the only unused package (L-09); all other declared deps are imported somewhere in runtime code or build config.
- `server/tools/zetta-products.json` (197 KB) is only read by the offline importer; not imported by `app.js`.
