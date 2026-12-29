# J.M. Tyres — separate Next.js frontend + Express/MongoDB backend

This folder contains **two independently runnable applications**, not a Next.js API embedded in the frontend:

```text
JM TYRES FULLSTACK/
├── client/               Next.js 16 / React 19 site and owner console
│   ├── app/                Public pages, account, purchase forms, admin UI
│   ├── components/ assets/ public/
│   ├── lib/backend.js      Server-rendered pages fetch the Express API
│   ├── next.config.js      Same-origin /api/* and /uploads/* reverse proxies
│   ├── package.json
│   └── .env.example
├── server/                Standalone Node.js 24 / Express API
│   ├── app.js              Express middleware, static uploads and route mounting
│   ├── server.js           Environment, MongoDB startup and graceful shutdown
│   ├── config/             MongoDB, environment, email, Razorpay and R2
│   ├── models/             One native-Mongo model/repository per existing collection
│   ├── routes/             Thin feature routes (99 method/path routes)
│   ├── controllers/        Request processing and response envelopes
│   ├── services/           Auth, catalogue, commerce, payments, uploads and outbox
│   ├── middleware/         Cookies/roles, origin, rate limit, body and error handling
│   ├── utils/              Token/cookie, validation, URLs and HTTP helpers
│   ├── tools/ tests/ public/uploads/
│   ├── package.json
│   └── .env.example
└── docs/                   Audits, contract evidence and pre-production checklist
```

**Connection:** Browser → `http://localhost:3000/api/...` → Next.js reverse proxy → `http://127.0.0.1:4000/api/...` → Express → MongoDB. Server-rendered Next.js pages call the same backend with `BACKEND_URL`. The browser never needs the private backend URL and session cookies remain on the frontend origin. Local `/uploads/...` paths proxy to Express; `/demo/...` and site images are served by Next.js. **No database driver, authentication logic, API route, payment logic, or Express code runs inside the frontend.**

The modular backend retains the existing **native MongoDB driver and Zod validation**. Its 12 per-collection model/repository files preserve the BSON document shapes and all 39 observed indexes; no Mongoose schema conversion or database migration is needed. See [`docs/MIGRATION_AUDIT.md`](docs/MIGRATION_AUDIT.md) for the complete original feature/API/data map and [`docs/MIGRATION_REPORT.md`](docs/MIGRATION_REPORT.md) for the verified changes.

## Run locally (Node.js 24)

A **MongoDB replica set** is required for atomic stock reservations and payment transactions. You can use MongoDB Atlas or a locally configured replica set. A standalone MongoDB Compass connection is supported for local browsing and basic demo use, but multi-document order/payment changes cannot be atomic there; use the included local replica set for workflow and concurrency testing. An optional development-only `mongodb-memory-server` helper is included; it may download a MongoDB binary on its first launch. Never use the helper as production/durable storage.

1. In a terminal, install the backend and configure it:

   ```bash
   cd "JM TYRES FULLSTACK/server"
   npm ci
   cp .env.example .env
   ```

   In `server/.env`, set `MONGODB_URI` to your replica set. Generate a strong `AUTH_SECRET` with `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"` and paste it in. For local development the example defaults to port **4000**, demo payments, `FRONTEND_ORIGIN=http://localhost:3000` and `TRUSTED_ORIGINS=http://127.0.0.1:3000`.

2. If you **do not already have MongoDB**, in a *separate* terminal from `server/` run:

   ```bash
   npm run db:local
   ```

   Leave it running. Its default URI is `mongodb://127.0.0.1:27017/jmtyres?replicaSet=jmrs`. Downloaded binaries and local test data go into the excluded `server/.local/` directory. Use a managed replica set and backups for real deployment.

3. Create an owner account. Configure ADMIN_EMAIL and ADMIN_PASSWORD (12-72 UTF-8 bytes) in the ignored server/.env file, then run from server/:

   ```bash
   npm run admin:create
   ```

   This command creates the account only when that email is absent. If the account already exists as an admin, it leaves the password and sessions unchanged by default. To intentionally reset an existing admin password to the value in server/.env and revoke sessions/reset links, set ADMIN_RESET_PASSWORD=true for that command. Keep real credentials only in the ignored server/.env; never commit them.

4. Optionally load 16 **clearly labelled fictional DEMO examples** so you can try search, stock and checkout (they are not real shop inventory, prices, or verified fitment):

   ```bash
   npm run db:seed-demo
   ```

   The command is idempotent. Alternatively, sign in at `/admin` and use the demo-seed control. On a fresh database without seeding, catalogue/brand empty states are intentional; the owner can add actual products in the admin UI.

5. Start the backend from `server/`:

   ```bash
   npm run dev
   ```

   `http://localhost:4000/api/health` should return `"ok":true` with `"database":"connected"`. For a long-running production process use `NODE_ENV=production npm run start` after setting production secrets and services.

6. In another terminal, install and configure the **independent frontend**:

   ```bash
   cd "JM TYRES FULLSTACK/client"
   npm ci
   cp .env.example .env
   npm run dev
   ```

   Open **http://localhost:3000**. `client/.env.example` provides `BACKEND_URL=http://127.0.0.1:4000` and public call/WhatsApp settings. The two apps have their **own package files, dependency locks, environment files and start commands**; run both apps and MongoDB. Use `npm run build && npm run start` from `client/` to run a production Next.js build. Keep `BACKEND_URL` reachable from the Next.js server when building and starting it.

> If you use `http://127.0.0.1:3000` instead of `http://localhost:3000`, the example backend's `TRUSTED_ORIGINS` already includes it. For a hosted frontend preview or a custom domain, set `FRONTEND_ORIGIN` (and/or `TRUSTED_ORIGINS`, full origins separated by commas) on the backend to the **actual browser origin**. Production startup requires one of these configured. Do not rely on client-supplied `X-Forwarded-Host` headers. Rate limits use the socket IP unless `TRUST_PROXY` is configured for a known reverse proxy. Set `TRUST_PROXY` to the number of proxy hops (for example `1` behind a single proxy such as Vercel) or to a comma-separated IP/CIDR list; never set it to `true` on a directly exposed server. With a hop count, Express uses the right-most forwarded address added by the trusted proxy and ignores spoofed left-most `X-Forwarded-For` entries. Login, registration, OTP and password-reset endpoints also enforce a per-account secondary limit so one client cannot lock out every user sharing an IP. CORS is intentionally not opened because the frontend uses a same-origin proxy.

## What works / integration boundaries

- **Customer:** database-backed catalogue, category/brand/size filters, exact-size or explicitly saved vehicle fitment finder, accounts, purchase requests, order history, and payment after owner approval.
- **Owner:** role-protected console, products and stock, image uploads, enquiries, customers, content, audit trail, notification outbox, request approval/rejection/cancellation/completion and demo seed. Every admin tab pins its upper section (title, actions, tabs/filters/KPIs) beneath the topbar on desktop (≥1024 px) while the page scrolls underneath; detail asides on Orders, Customers and Purchase requests stick below the pinned block on wide screens (≥1280 px).
- **OEM Sync providers and alerts (env-only):** `GROQ_API_KEY`, `CONTEXT_DEV_API_KEY` and `ALERT_WEBHOOK_URL` are read only from the server environment. They are never stored in MongoDB or editable from **Admin → OEM sync** (the screen only shows masked status and a test-alert button). Legacy database values are purged the next time automation settings are saved.
- **Payments:** default `PAYMENT_MODE=demo` simulates accept and verification; **no real funds move**. Live Razorpay (`PAYMENT_MODE=live`) requires `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` (test or live keys); webhooks additionally require `RAZORPAY_WEBHOOK_SECRET`, and email notifications require `OWNER_EMAIL` plus working SMTP. The key secret stays server-side and verification is performed by the backend. Webhooks must reach the **backend** at `/api/payments/webhook` with their exact raw signed body (directly or through a proxy that preserves bytes). Do not present demo transactions as revenue.
- **Uploads:** JPEG/PNG/WebP files are validated and converted by the Express backend. Development uploads live in `server/public/uploads/products/`, then route through the frontend `/uploads/*` proxy. Production uploads require Cloudflare R2 configuration; without R2 the API returns **503** rather than pretending an upload worked. Back up persistent media before deploying.
- **Notifications:** email requires SMTP and an owner email; without them, attempts appear in the database-backed demo outbox. WhatsApp is a user-initiated `wa.me` redirect with a prefilled draft; the server never sends WhatsApp messages and needs no WhatsApp API account. `SITE_URL` must be the public HTTPS frontend URL in production so email/reset links work.
- **Site imagery and trademarks:** photos and product examples are labelled illustrative. Manufacturer logos are trademarks; confirm rights before commercial use. Configure actual stock, pricing, fitment, provider accounts and policies before offering real purchases.

## Verification (run against a disposable demo database)

With MongoDB and both apps running, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in your shell for QA, seed the DEMO fixtures, and run:

```bash
cd "JM TYRES FULLSTACK/server"
npm run test:architecture                             # 15 models, 99 routes, imports/cycles
npm run test:api                                      # Direct Express API (45 checks)
npm run test:contracts                                # 56 method/path and role checks (53 core routes)
npm run test:middleware                               # 11 body/origin/auth/error checks
TEST_URL=http://127.0.0.1:3000 npm run test:api        # Same API through the Next.js proxy
cd ../client
npx playwright install chromium                        # Once per machine
npm run lint:assets
npm run test:browser
npm run test:admin-ui                                   # Development uploads or configured R2
npm run test:visual
npm run build
```

The browser tests accept `CHROME_PATH` if Chromium is already installed. Set your own QA `ADMIN_EMAIL` and `ADMIN_PASSWORD` in the shell before `test:contracts` or `test:middleware`; the contract script can optionally compare two live installations using `BASELINE_URL` (do not target a production database). Tests create clearly labelled demo QA records and should not run against live customer data. The refactored backend passed **37 API assertions direct, 37 via the unchanged frontend proxy, 37 in standalone production mode; 53/53 method/path response comparisons against the pre-migration backend; 10 additional middleware boundary checks; 16 browser feature groups covering 53 route/viewport combinations; five owner CRUD/upload checks; seven visual/content checks; unchanged Mongo indexes, asset lint and a successful Next.js production build.** Real external provider transactions cannot be verified without the shop's own credentials.

**Latest verification (2026-12-26, local):** architecture (15 models, 99 routes, 74 modules), contracts (56 checks), middleware (11/11), API suite (45/45), smoke (8/8), asset lint (14 images / 133 files), `npm run build` (Next.js 16.5.3), and `npm audit --omit=dev` (0 vulnerabilities in both packages) all pass. Invoice editing/logo/print/customer view and Nodemailer settings/test-mail/502 paths were verified in-browser and via API. See [`docs/PRE_PRODUCTION_AUDIT_2026-12-26.md`](docs/PRE_PRODUCTION_AUDIT_2026-12-26.md) for the full audit, environment checklist and go-live runbook.

**Follow-up verification (2026-12-27, local):** architecture (15 models, 99 routes, 74 modules), contracts (56 checks), middleware (11/11), API suite (45/45), asset lint (14 images / 134 source files) and `npm run build` all pass. Playwright probes covered all 14 admin sections at 1600×900 and key tabs at 390×844, 768×1024 and 1024×768: the pinned block stays at `y = 61px` before and after scrolling on desktop with zero console errors, and sticky asides stay below it. API checks confirmed OEM Sync stays env-only (injected `groqApiKey` / `contextApiKey` / `webhookUrl` are ignored and purged, and missing env keys return explicit 400 messages). Navbar scroll colour/logo swaps and mobile menu were re-checked with zero console errors. A full admin UI browser QA pass was not repeated for the changed pinning; `npm run test:admin-ui` is a historical script whose catalogue/finder selectors predate the `/find-tyres` UI.

### Production configuration checklist (2026-12-26)

This is the short version; full detail, validation rules and deploy-day runbook are in [`docs/PRE_PRODUCTION_AUDIT_2026-12-26.md`](docs/PRE_PRODUCTION_AUDIT_2026-12-26.md).

- **MongoDB Atlas (via ENV only):** `MONGODB_URI` (Atlas SRV URI with replica set), `MONGODB_DB`, `REQUIRE_REPLICA_SET=true`, `AUTH_SECRET` (≥32 random bytes), plus `ADMIN_EMAIL` / `ADMIN_PASSWORD` for a one-time `npm run admin:create`. Never commit the URI; rotate any previously exposed database credential.
- **Razorpay (via ENV only):** `PAYMENT_MODE=live`, `RAZORPAY_KEY_ID` (`rzp_live_…`), `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`; point the Razorpay webhook at `https://<api-host>/api/payments/webhook` with the exact raw body. Keep `ALLOW_DEMO_PAYMENTS` and `ALLOW_WEBHOOK_DISABLED` unset/false.
- **Nodemailer / SMTP (via ENV only):** `SMTP_HOST`, `SMTP_PORT` (587 STARTTLS or 465 TLS), `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `OWNER_EMAIL`, `SITE_URL`. Production refuses to start without full SMTP unless `ALLOW_DEMO_EMAIL=true` is set deliberately. After deploy use **Admin → Mail settings → Send test email** and confirm delivery.
- **Cloudflare R2 (for uploads):** `R2_ENDPOINT`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_PUBLIC_BASE_URL`. Without R2, production uploads return 503; invoice logos can alternatively be set to a hosted URL or the built-in JM mark.
- **OEM Sync providers & alerts (via ENV only, optional):** `GROQ_API_KEY`, `CONTEXT_DEV_API_KEY`, `ALERT_WEBHOOK_URL`. Read only from the server environment; never stored in MongoDB or editable in the admin UI. `GROQ_API_KEY` also enables Groq vision OCR for Bridgestone JPEG price charts.
- **Hosting / origins:** `NODE_ENV=production`, `FRONTEND_ORIGIN`, `TRUSTED_ORIGINS`, `SITE_URL`, `TRUST_PROXY` (hop count; empty when directly exposed), client `BACKEND_URL`, `NEXT_PUBLIC_SITE_URL`, contact numbers. Deploy client and server as separate Node 24 services over HTTPS.
- **Go-live checks:** smoke check, real test email, one low-value live payment + webhook, one COD order, product image + invoice logo upload, invoice edit/print, customer read-only invoice view, phone check of mobile menu/home/find-tyres, uptime probe on `/api/health`.

### Deployment checklist

- Deploy `client/` and `server/` **as separate Node.js services**; build/run each from its own directory and set a private `BACKEND_URL` on the frontend. Expose the frontend over HTTPS. Restrict direct backend access appropriately; configure `FRONTEND_ORIGIN` to the public HTTPS URL and `SITE_URL` for outbound links.
- Give the backend a real, backed-up MongoDB Atlas/replica-set `MONGODB_URI`, a unique `AUTH_SECRET` of at least 32 random bytes, and distinct admin credentials. Protect `.env`, limit database network access, and do not ship local demo test data as actual stock.
- For live payments, email, and images, configure and validate Razorpay, SMTP, and R2 separately. WhatsApp remains click-to-open only. If the other services are not configured, retain **DEMO** labels and do not claim real payments, email delivery, or production uploads.
- Run health checks against the Express API `/api/health` and the frontend `/`. Test login, purchase approval, stock reservation, webhook verification and email links on your deployed domains before going live.
- **Runtime:** both apps pin Node 24 (`.nvmrc` and `engines.node`); set the hosting runtime to Node 24 as well.
- **Uploads:** `vercel.json` rewrites `/uploads/*` to the server service, but serverless filesystems are read-only. Configure all `R2_*` variables before relying on admin image uploads in production; the 81 seeded images in `client/public/uploads/products/` are served as static frontend files.
- **Production environment:** set `NODE_ENV=production`, `PAYMENT_MODE=live` with `rzp_live_...` keys (or explicitly accept simulated payments with `ALLOW_DEMO_PAYMENTS=true`), `RAZORPAY_WEBHOOK_SECRET` (or `ALLOW_WEBHOOK_DISABLED=true`), `REQUIRE_REPLICA_SET=true` for a MongoDB replica set, `TRUST_PROXY` to the number of reverse-proxy hops (for example `1` behind one proxy; leave empty when directly exposed), and `ORDER_PAYMENT_WINDOW_MINUTES` / `MAX_ACTIVE_UNPAID_ORDERS` if the defaults (30 minutes / 5) need changing. Startup fails fast when required production values are missing.
- **Invoices & email:** every order generates an editable invoice (Admin → Invoices, or the invoice icon on Admin → Orders). The top-left invoice logo defaults to the built-in JM mark and can be changed in the invoice editor (upload/URL/reset) or in **Admin → Business details**; customer invoices are read-only. Mail templates and the test-mail button live in **Admin → Mail settings**.
- **Observability and post-deploy smoke:**
  - Point an external uptime probe at `GET /api/health` (minimal public response: `{ ok, status, database: { status }, payments, notifications, images }`). Detailed diagnostics (uptime, latency, memory, replica-set state) live behind admin auth at `GET /api/admin/health`.
  - Watch server logs for 5xx responses, failed webhook verifications, order expiry sweeps and MongoDB connection warnings. Never log secrets or raw payment payloads.
  - After each deploy run `node tools/smoke-check.cjs <apiBase> <frontendBase>` from `server/` (or `npm run smoke -- <apiBase> <frontendBase>`). It checks health, catalogue, admin protection, webhook fail-closed, frontend proxy, `robots.txt` and `sitemap.xml`.
  - Run one low-value COD order and, when live payments are enabled, one real low-value payment after deploying.
