# Deployment Exclusions — Unnecessary Files & Directories

- **Review date:** 2026-12-19
- **Scope:** entire repository (`JM TYRES FULLSTACK/`) — 371 git-tracked files (≈ 25.9 MB) plus ignored local artifacts (≈ 760 MB on disk).
- **Purpose:** identify everything that must **not** ship in a hosting deployment package, and how to handle it (delete / gitignore / archive).
- **Related documents:** `PRE_DEPLOYMENT_AUDIT_2026-12-19.md`, `PRE_DEPLOYMENT_TASKS.md`, `PRE_DEPLOYMENT_REMEDIATION_PLAN.md`.

## 0. How deployment works (context for the exclusions)

The repository contains **two independent Node.js apps** plus deployment config:

| Path | Role | Ships to hosting? |
|---|---|---|
| `client/` | Next.js 14 frontend (root of the `client` service in `vercel.json`) | **Yes** — built on host; `node_modules`, `.next*`, `.env*`, `.local` must not be uploaded |
| `server/` | Express API (root of the `server` service in `vercel.json`, entrypoint `app.js`) | **Yes** — `app.js`, `config/`, `controllers/`, `middleware/`, `models/`, `routes/`, `services/`, `utils/`, `package.json`, `package-lock.json`; `tests/`, `tools/`, `.local/`, `.env`, `public/uploads` are not runtime code |
| root `vercel.json` | Vercel Services config | **Yes** |
| root `docs/`, `output/`, screenshots, PDFs, scratch scripts, cookie jars, `tmp/`, `.uv-cache/` | Working artifacts | **No** |

> The Vercel build only pulls each service's `root` directory; however a manual deployment archive (zip/Docker/VM) or any hosting that uploads the repository root would include everything below. Treat the "Recommended handling" column as the authoritative cleanup list.

## 1. Secrets & credential artifacts — **remove immediately (highest priority)**

| Path | Size | Tracked? | Justification | Recommended handling |
|---|---|---|---|---|
| `login_cookies.txt` | 466 B | **Yes** (in git history) | Netscape cookie jar containing a **signed admin `jm_session` JWT** (`role: admin`, `sub: 6b0fd04a8cf6faa70e3d1ce4`, `exp: 1797221098`). Expired, but it is a real credential artifact and exposes the admin account's Mongo `_id` and token structure. | **Delete** from working tree; add `*cookies*.txt` to `.gitignore`; purge from git history (`git filter-repo` / BFG) before pushing anywhere public; confirm production `AUTH_SECRET` is a fresh 32+ byte random value so old tokens can never validate. |
| `server/.env` | 1.8 KB | No (ignored, never committed) | Local configuration holding **live-shaped secrets**: `RAZORPAY_KEY_SECRET` (24 chars), `RAZORPAY_WEBHOOK_SECRET` (48 chars), `ADMIN_PASSWORD` (18 chars), `ADMIN_EMAIL`. `PAYMENT_MODE=live` while `RAZORPAY_KEY_ID` is a **test key** (`rzp_test_…`) — see audit finding **H-01**. `AUTH_SECRET` is empty. | **Never deploy or commit.** Configure all values as host environment variables. Rotate Razorpay keys + admin password if this file was ever shared. Add `AUTH_SECRET` (≥32 bytes) for production. |
| `client/.env` | 346 B | No (ignored) | Local config: `BACKEND_URL=http://127.0.0.1:4000` — wrong for hosting. | Do not deploy; set `BACKEND_URL` (the private API URL) in host env. Keep `client/.env.example` as the template. |
| `client/.env.local` | 334 B | No (ignored) | Local override with `BACKEND_URL=http://127.0.0.1:4000` and `NEXT_PUBLIC_RAZORPAY_KEY_ID=rzp_test_…`. | Do not deploy; host env must set the public key id (or rely on server-provided `payment.keyId`). |
| `cookies.txt` | 135 B | **Yes** | Header-only curl cookie jar (no cookie rows) left from API testing. | **Delete**; covered by the `*cookies*.txt` ignore rule. |

## 2. Root-level debug, QA and OCR artifacts (all git-tracked — inflate clone and deploy archives)

| Path | Size | Tracked? | Justification | Recommended handling |
|---|---|---|---|---|
| `scratch_ocr.ps1` | 1.5 KB | Yes | One-off Windows OCR script reading `sample_p2_0.jpeg`. | **Delete** |
| `scratch_screenshot.cjs` | 1.1 KB | Yes | One-off Playwright script with hard-coded `C:\Program Files\Google\Chrome\…` path; screenshots 5 routes into repo root. | **Delete** |
| `contact_sheet_1.jpg` … `contact_sheet_8.jpg` | ≈ 2.09 MB total | Yes | PDF page contact sheets used during OCR/product import. | **Delete** |
| `sample_crop_p2.jpeg`, `sample_p2_0.jpeg`, `sample_p2_1.jpeg` | ≈ 167 KB total | Yes | Sample crops for the OCR scratch work. | **Delete** |
| `screenshot_home.png`, `screenshot_about.png`, `screenshot_contact.png`, `screenshot_catalogue.png`, `screenshot_admin_login.png`, `screenshot_admin_overview.png`, `screenshot_admin_products.png`, `screenshot_notfound.png` | ≈ 3.48 MB total | Yes | Manual/Playwright QA screenshots stored at repo root. | **Delete** (keep any wanted visual references in `docs/` or an external archive) |
| `Zetta_Stock Update_Nov_18.pdf` | 8.77 MB | Yes | Supplier stock PDF — source document for the OCR import; largest tracked binary in the repo. | **Archive outside the repo** (or Git LFS if it must stay versioned); add `*.pdf` to `.gitignore` if no PDF is needed in the repo. |
| `output/pdf/JM_Tyres_Codebase_Audit.pdf` | 84 KB | Yes | Generated export of a previous audit. | **Delete** the `output/` directory; add `output/` to `.gitignore`. |
| `tmp/` | empty | No (untracked, **not ignored**) | Scratch directory. | **Delete**; add `tmp/` to `.gitignore`. |
| `.uv-cache/` | ≈ 0.8 KB (7 files) | No (untracked, **not ignored**) | Python `uv` package-manager cache left in a Node.js repo. | **Delete**; add `.uv-cache/` to `.gitignore`. |

## 3. Build output & local tool data (ignored, but must be excluded from any manual package)

| Path | Size on disk | Tracked? | Justification | Recommended handling |
|---|---|---|---|---|
| `client/.next/` | ≈ 231 MB (291 files) | No (ignored) | Next.js build output. | **Delete** before packaging; host rebuilds with `npm run build`. |
| `client/.next-admin-audit/` | ≈ 76 MB (221 files) | No (ignored) | Stale alternate `NEXT_DIST_DIR` build from an earlier audit. | **Delete** |
| `client/.next-codex-final/` | ≈ 74 MB (220 files) | No (ignored) | Stale alternate build output. | **Delete** |
| `client/node_modules/`, `server/node_modules/` | — | No (ignored) | Dependencies. | Never upload; host runs `npm ci` / `npm install --omit=dev`. |
| `server/.local/` | ≈ 365 MB (117 files) | No (ignored) | `mongodb-memory-server` binaries (`mongo-binaries`) and local replica-set data (`mongo-data`). | **Delete** from the deployment package; regenerate locally with `npm run db:local`. Never ship local database data. |
| `client/.local/` | empty | No (ignored) | Empty scratch directory (some QA scripts read `.local/preview-credentials`). | **Delete** |

## 4. Dev-only test / tooling code (keep in the repo, exclude from runtime deploy artifacts)

| Path | Size | Tracked? | Justification | Recommended handling |
|---|---|---|---|---|
| `server/tests/` (`test-api.cjs`, `test-contracts.cjs`, `test-middleware.cjs`) | ≈ 29 KB | Yes | Automated test suites; need `mongodb-memory-server` (devDependency) and a disposable DB. Never imported by `app.js`. | Keep in repo; exclude from production deploy; keep devDependencies out of prod install (`--omit=dev`). |
| `client/tools/` (`test-browser.cjs`, `test-admin-ui.cjs`, `test-visual-request.cjs`, `verify-assets.js`) | ≈ 38 KB | Yes | Playwright QA scripts + asset lint; not imported by the Next app. | Keep in repo; exclude from deploy; `playwright` stays a devDependency. |
| `server/tools/` (`seed.js`, `seed-content.js`, `seed-demo.js`, `create-admin.cjs`, `check-db.js`, `import-zetta-db.js`, `import-zetta-pdf.py`, `reset-rate-limits.cjs`, `start-local-mongo.cjs`, `verify-architecture.cjs`, `zetta-products.json` 197 KB) | ≈ 240 KB | Yes | CLI/ops/dev scripts and the Zetta import dataset. Not required at runtime (only `server/seed.js` is a root-level bootstrap script, also CLI-only). | Keep in repo for ops; exclude from production deploy artifact (they are harmless if present on a VPS but not needed). |
| `server/seed.js` | 1.3 KB | Yes | One-time admin bootstrap CLI (`npm run seed`). | Keep; run once during provisioning from a trusted machine, not part of the request path. |
| `client/docs/browser-verification.json`, `client/docs/visual-request-verification.json` | ≈ 5.8 KB | Yes | Generated Playwright reports containing `"base": "http://127.0.0.1:3000"` and a failure message. | **Delete**; add `client/docs/` to `.gitignore` if regenerated by tools. |

## 5. Duplicate / unreferenced static assets

| Path | Size | Tracked? | Justification | Recommended handling |
|---|---|---|---|---|
| `server/public/uploads/products/` — 82 files (81 `zetta-*.jpeg` + `fd12e8f4-48be-484c-8fc4-d759f555edb7.webp`) | ≈ 8.4 MB | **No** (ignored; only `.gitkeep` tracked) | Local development uploads. The 81 JPEGs are **byte-identical (SHA-256) to `client/public/uploads/products/`** — pure duplicates. The single `.webp` (`fd12e8f4…`) exists **only here** and is referenced by a product image record — it is the only copy. | Keep only `.gitkeep` in the deploy package. **Before deleting local copies, check whether any product uses `/uploads/products/fd12e8f4-…webp`; if so migrate it to R2 / the client static set.** |
| `client/public/uploads/products/` — 81 `zetta-*.jpeg` | ≈ 8.3 MB | **Yes** | Tracked copies served directly by Next.js static filesystem (these are what production actually serves for the seeded Zetta catalogue; the Express `/uploads` route is never reached for these names). | **Keep as the canonical static catalogue image set**; do not delete. Document that new admin uploads require R2 (serverless FS is read-only). |
| `client/public/demo/` — 5 JPEGs (`CommercialTruck`, `ConfidenceWheel`, `MotorcycleWheel`, `TireStacks`, `TireTread`) | ≈ 784 KB | Yes | Byte-identical to files in `client/assets/images/`; referenced only by `server/services/demoSeedService.js` (`/demo/<name>.jpg`) for the owner "demo seed" action. | Keep **only if** the demo-seed feature stays enabled in production; otherwise delete the folder. |
| `client/assets/images/` — 13 images | ≈ 2.0 MB | Yes | Imported through `client/assets/Assets.jsx`; enforced by `client/tools/verify-assets.js`. | **Keep** (bundled by Next build). |
| `client/public/brand-logos/` (7 PNGs + `SOURCES.json`), `client/public/fonts/Manrope-Latin-Variable.woff2` | ≈ 47 KB | Yes | Runtime brand assets and self-hosted font. | **Keep** |

## 6. Documentation & reports

| Path | Size | Tracked? | Justification | Recommended handling |
|---|---|---|---|---|
| `docs/` — 8 markdown reports + `indexes-before.json`, `route-contract-report.json` | ≈ 151 KB | Yes | Audit/migration history. Outside `client/` and `server/` roots, so not part of either Vercel service. Note: `server/tools/verify-architecture.cjs:24` **reads `docs/route-contract-report.json`** — keep that JSON if the architecture check is to work. | **Keep in repo, exclude from deploy artifacts.** Archive/supersede older reports (`CODEBASE_AUDIT.md`, `ECOMMERCE_UI_UX_AUDIT.md`, `FINAL_PRODUCTION_AUDIT.md`, `MIGRATION_AUDIT.md`, `MIGRATION_REPORT.md`, `PROJECT_TODO.md`) — `FULLSTACK_AUDIT_2026-12-14.md` and the new 2026-12-19 documents supersede them. |
| `README.md`, `.gitignore`, `vercel.json` | small | Yes | Project docs, ignore rules, Vercel Services config. | **Keep.** Update `.gitignore` with the gaps listed below. |

## 7. `.gitignore` gaps to close

Root `.gitignore` currently covers `node_modules/`, `.next/`, `.next-*/`, `client/.next*/`, `server/dist/`, `coverage/`, `.env*` (except examples), `.local/`, `server/public/uploads/products/*` (except `.gitkeep`), `*.log`, OS/editor files.
It does **not** cover:

```
# add to root .gitignore
tmp/
.uv-cache/
output/
*_cookies.txt
cookies.txt
screenshot_*.png
contact_sheet_*.jpg
sample_*.jpeg
scratch_*
*.pdf
client/docs/*.json
```

(`client/.gitignore` already covers `node_modules/`, `.next/`, `.env*` except example, `.local/`; `server/.gitignore` covers `node_modules/`, `.env*` except example, `.local/`, `public/uploads/products/*` except `.gitkeep`.)

## 8. Deployment package summary (what SHOULD ship)

**Client service (`client/`)** — source only:
`app/`, `components/`, `lib/`, `hooks/`, `styles/`, `assets/`, `public/` (brand-logos, fonts, uploads/products, demo if kept), `next.config.js`, `postcss.config.js`, `tailwind.config.js`, `jsconfig.json`, `package.json`, `package-lock.json`. The host installs dependencies (including devDeps needed for `tailwindcss`/`postcss`/`autoprefixer` at build time) and runs `npm run build`.

**Server service (`server/`)** — source only:
`app.js`, `server.js`, `config/`, `controllers/`, `middleware/`, `models/`, `routes/`, `services/`, `utils/`, `public/uploads/products/.gitkeep`, `package.json`, `package-lock.json`. Install with `npm install --omit=dev`.

**Root:** `vercel.json` (if deploying on Vercel Services), `README.md`, `.gitignore`, `docs/` (repo only).

**Explicitly excluded from any upload:** `login_cookies.txt`, `cookies.txt`, `scratch_*`, `screenshot_*`, `contact_sheet_*`, `sample_*`, `*.pdf`, `output/`, `tmp/`, `.uv-cache/`, `client/.next*`, `**/node_modules`, `server/.local/`, `client/.local/`, `**/.env` / `.env.local`, `server/public/uploads/products/*` (except `.gitkeep`), `server/tests/`, `server/tools/`, `client/tools/`, `client/docs/`.
