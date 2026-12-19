# Pre-Deployment Remediation Plan — J.M. Tyres

- **Date:** 2026-12-19
- **Inputs:** `docs/PRE_DEPLOYMENT_AUDIT_2026-12-19.md` (43 findings), `docs/PRE_DEPLOYMENT_TASKS.md` (task checklist), `docs/DEPLOYMENT_EXCLUSIONS.md` (file handling).
- **Assumptions:** one backend developer, one frontend developer, owner available for decisions/credentials; working days; timelines start on Day 0 (same day as sign-off on this plan). Adjust dates to actual staffing.
- **Guiding rules:**
  - Tests are the source of truth: `server/tests/test-api.cjs`, `test-middleware.cjs`, `test-contracts.cjs` must stay green; never change asserted server behaviour without updating tests deliberately.
  - Do not re-report or "fix" the verified false positives listed in `FULLSTACK_AUDIT_2026-12-14.md` §0.
  - No production launch until all Phase 0 and Phase 1 exit criteria are met. Phase 2 (dependency majors) can run in parallel on a branch but must be merged before public production traffic if the launch is public-facing.

---

## 1. Timeline at a glance

| Phase | When | Focus | Findings | Est. effort | Exit gate |
|---|---|---|---|---|---|
| **Phase 0 — Secrets, env & repo hygiene** | Day 0–1 | Rotate secrets, fix `.env`, purge leaked cookie jar, delete junk, close `.gitignore` gaps, set host env vars | C-02, H-01, D-01…D-07 | 1–1.5 dev-days + owner 1–2 h | Fresh secrets in host env; no secret/artifact in git history; `.env` not deployed |
| **Phase 1 — Launch blockers & money/auth safety** | Day 1–4 | Fail-safe production config, deployment path (`/uploads`, R2), rate-limit proxy config, transaction/idempotency races, unpaid stock hold, Google link, log redaction, client PII clearing, fix broken dev checks | C-01, C-03, H-02…H-09, M-15 | 5–7 dev-days (BE 4–5, FE 1–2) | All P0/P1 code tasks merged; API/middleware/contract suites + build + architecture/asset checks pass; staging e2e smoke passes |
| **Phase 2 — Dependency upgrades** | Day 3–7 (parallel branch) | Next 16 + React 19, mongodb 7, zod 4, nodemailer 10, sharp 0.35, replace xlsx | C-04, H-07, L-09 | 3–5 dev-days (FE 2–3, BE 1.5–2) | `npm audit --omit=dev`: 0 critical/high; full suites + build + Playwright flows pass |
| **Phase 3 — Staging deploy & validation** | Day 6–8 | Deploy to staging with production-shaped config; run full validation matrix E-01…E-23; backup/restore & rollback drills | Tasks §E | 1–2 days (dev + QA/owner) | All E-checks pass; owner signs off on G-01…G-09 decisions |
| **Phase 4 — Production launch** | Day 8–9 | Deploy, seed admin, configure webhooks/SMTP, run post-deploy smoke F-01…F-09 | Tasks §F | 0.5–1 day | F-checks pass; monitoring green for 24 h |
| **Phase 5 — Medium/Low hardening** | Week 2–3 (post-launch) | Validation null body, OTP uniqueness, dashboard metrics, health disclosure, origin allow-list, replica-set enforcement, functions duration, admin request route, wishlist/auth-gate, dialogs a11y, SEO, catalogue filters, cart revalidation, headers, reset tokens, then Low items | M-01…M-17 (minus M-15), L-01…L-13 | ~6–8 dev-days spread over 2 weeks | All P2 closed; P3 triaged/closed |

> **Fast-track option (COD-only launch, no online payments yet):** Phases 0–1 and 3 still apply; C-04 can be scheduled within the first week after launch **only if** the owner accepts the documented risk and the site is not advertised as taking online payments. C-01 must still enforce `NODE_ENV=production` and an explicit COD-only/demo decision so nothing can silently mark orders paid.

---

## 2. Phase 0 — Secrets, environment & repository hygiene (Day 0–1)

**Goal:** nothing sensitive or unnecessary leaves the machine; production config is deliberate.

| Step | Action | Owner | Est. | Depends on |
|---|---|---|---|---|
| 0.1 | Decide launch payment mode (G-01): COD-only/demo until Razorpay live KYC, or live keys now | Owner | 0.5 h | — |
| 0.2 | Rotate Razorpay key id/secret + webhook secret; generate new admin password; generate `AUTH_SECRET` (>= 32 random bytes) | Owner + Dev | 0.5 h | 0.1 |
| 0.3 | Enter all server/client env vars in hosting dashboard (§B of tasks doc); verify no `.env` file is uploaded or committed | Dev | 1 h | 0.2 |
| 0.4 | Delete `login_cookies.txt`, `cookies.txt`, scratch/QA artifacts, `output/`, `tmp/`, `.uv-cache/`, `client/docs/*.json`; archive the Zetta PDF; add `.gitignore` rules | Dev | 1 h | — |
| 0.5 | Purge `login_cookies.txt`/`cookies.txt` from git history (`git filter-repo`), verify `git log --all -- login_cookies.txt` empty; coordinate force-push if remote exists | Dev | 1 h | 0.4 |
| 0.6 | Delete local-only heavy artifacts before any packaging (`.next*`, `.local`, `node_modules`); check `fd12e8f4-…webp` usage before deleting local uploads | Dev | 0.5 h | — |

**Exit criteria (all must be true):**

- [ ] `git ls-files` contains no `*cookies*.txt`, screenshots, contact sheets, sample crops, scratch scripts, PDFs, `output/`, `tmp/`, `.uv-cache/`, or `.env*` (other than `*.env.example`).
- [ ] `git log --all -- login_cookies.txt cookies.txt` returns nothing.
- [ ] Hosting env contains fresh `AUTH_SECRET`, rotated Razorpay/SMTP/R2 credentials, strong admin bootstrap password, `NODE_ENV=production`, and a payment mode consistent with the key prefix.
- [ ] Working tree clean after cleanup; `git status --ignored` shows only expected build/dependency dirs.
- [ ] No test or build regression from deleting files (run E-01…E-06 quickly).

**Rollback:** keep the old `.env` in a password manager (not on disk) until the new environment is verified; history rewrite should be done on a fresh clone/backup bundle.

---

## 3. Phase 1 — Launch blockers & money/auth safety (Day 1–4)

**Goal:** production cannot silently run in demo/dev mode, payments/orders are race-safe, stock and accounts are protected, PII is not leaked, deployment serves uploads.

### 3.1 Work breakdown

| Step | Finding | Action | Files | Owner | Est. |
|---|---|---|---|---|---|
| 1.1 | C-01 | Strict `validateEnvironment()`: require `NODE_ENV=production` semantics, `PAYMENT_MODE=live` + `rzp_live_` key (or explicit `ALLOW_DEMO_PAYMENTS`), webhook secret (or explicit opt-out), `AUTH_SECRET >= 32 B`, origin; `devCode` only in development; `liveReady()` key-prefix check | `server/config/env.js`, `config/razorpay.js`, `services/authService.js`, `.env.example` | BE | 0.5 d |
| 1.2 | C-03 | R2 setup (or `/uploads` rewrite + long-running server); tolerate non-URL `BACKEND_URL` at build; verify one uploaded image end-to-end | `client/next.config.js`, `vercel.json`, env/R2 | BE + Ops | 1 d |
| 1.3 | H-02 | `TRUST_PROXY` config + spoof check; per-identifier limits for login/OTP/reset | `server/.env` host config, `middleware/rateLimitMiddleware.js`, routes | BE | 0.5–1 d |
| 1.4 | H-03 | Session-aware `findOrder`; conditional filters on cancel/status updates; atomic `refundRequired`; concurrency test | `services/orderService.js`, `tests/test-api.cjs` | BE | 1 d |
| 1.5 | H-04 | Atomic pending reservation before gateway call (payment + order paths); failure cleanup; parallel test | `services/paymentService.js`, `services/orderService.js`, tests | BE | 1 d |
| 1.6 | H-05 | 30-min payment window: expiry/restock job or lazy sweep; cap active unpaid orders; test | `services/orderService.js`, `server.js`/scheduled tool, tests | BE | 1–1.5 d |
| 1.7 | H-06 | Email verification before activation **or** only link Google to verified existing credentials; conflict handling; test | `services/authService.js`, `models/UserModel.js`, auth routes/UI | BE + FE | 1 d |
| 1.8 | H-08 | Redact OTP/reset content from `notification_logs`; TTL indexes; admin listing projection | `services/notificationService.js`, `services/authService.js`, `controllers/authController.js`, `models/NotificationModel.js`, `models/AuditLogModel.js`, `controllers/adminController.js` | BE | 0.5–1 d |
| 1.9 | H-09 | `clearLocalUserData()` on all logout paths + user change | `client/lib/*`, `AccountDashboard.jsx`, `AuthPage.jsx`, `AdminConsole.jsx`, `StoreProvider.jsx` | FE | 0.5 d |
| 1.10 | M-15 | Fix `verify-architecture.cjs` model count (15 or derived); quote-agnostic asset regex; allow `uploads` in public dirs | `server/tools/verify-architecture.cjs`, `client/tools/verify-assets.js` | BE/FE | 0.25 d |
| 1.11 | — | Add the new concurrency/idempotency/proxy/env tests to the suites and keep the existing counts green | `server/tests/*` | BE | included |

### 3.2 Testing & validation for Phase 1

1. **Suites** (fresh server on port 4100, reset rate limits):
   - `node tests/test-api.cjs` → all checks pass (38 + new tests).
   - `node tests/test-middleware.cjs` → 9/9 (+ any new proxy/env checks).
   - `node tests/test-contracts.cjs` → 56 checks / 53 routes pass.
2. **Negative env tests:** boot with `NODE_ENV=production` and each of: missing `AUTH_SECRET`, missing `PAYMENT_MODE`, `PAYMENT_MODE=live` with `rzp_test_…`, missing `FRONTEND_ORIGIN` → must fail fast with a clear message; boot with valid staging-shaped env → `/api/health` healthy.
3. **Race tests:** parallel `cancelOrder` + `verifyOrderPayment` (or `markOrderPaid`) on the same order → exactly one wins, no paid+cancelled-without-refund state; parallel `startPayment`/`startOrderPayment` → one gateway order, one pending payment.
4. **Stock expiry test:** create online order, advance/backdate `createdAt` beyond window, run sweep → order cancelled, stock restored, audit entry written.
5. **Proxy test:** with `TRUST_PROXY` configured, two requests with different `X-Forwarded-For` values get independent login buckets; spoofed left-most XFF does not bypass the limit when the hop count is set correctly.
6. **PII test:** after OTP request + forgot-password request, inspect `notification_logs`: no plaintext 6-digit code and no raw reset token; admin notifications endpoint returns no secrets.
7. **Client:** `npm run build` clean (24 routes); sign-out clears the four localStorage keys; `npm run lint:assets` and `npm run test:architecture` pass.
8. **Uploads:** upload a product image on staging; public URL loads; delete removes it; seeded Zetta images still load.

**Exit gate:** all items above pass; no P0/P1 finding remains open; a second developer reviews the payment/order/auth diffs.

**Rollback:** each step is a separate commit; revert any failing step without affecting the others. Env changes are reversible from the password manager. DB index additions (TTL) are additive and safe to drop.

---

## 4. Phase 2 — Dependency upgrades (Day 3–7, parallel branch)

**Goal:** eliminate critical/high advisories without regressions. This is the riskiest change set; isolate it on `chore/deps-2026-12` and merge only after the full matrix passes.

### 4.1 Order of work (one package group per commit)

| Order | Package(s) | From → To | Why / risk | Validation after each |
|---|---|---|---|---|
| 2.1 | `zod` (server) | 3.25.76 → 4.6.7 | High advisory; Zod 4 changes error shapes/some APIs (`z.string().email()` deprecations, `error` map format). Check every `parse()` consumer and error handler; schemas live in `server/models/*`. | API/middleware/contract suites; manual invalid-body checks (400 messages unchanged where tests assert them) |
| 2.2 | `nodemailer` (server) | 7.0.13 → 10.6.8 | High advisories; API of `createTransport`/`sendMail` largely stable. Only active when SMTP configured. | Unit-style send test with a local SMTP capture or mocked transport; startup with/without SMTP |
| 2.3 | `sharp` (server; remove from client) | 0.33.5 → 0.35.6 | High libvips/libheif/librsvg CVEs; prebuilt binaries must install on the host OS (Vercel/Linux x64). | Upload/delete image flow (webp re-encode, 6 MiB cap, animated rejection); build on target platform |
| 2.4 | `xlsx` → vendor SheetJS >= 0.20.x **or** CSV-only parser | 0.18.5 → vendor tarball / custom | High, no npm fix (also H-07). Keep the verified bulk-import response contract and the 1,000-row cap; add a CSV parser test if replaced. | 40-check bulk import script + admin UI modal flow (Added/Skipped/Failed) |
| 2.5 | `mongodb` (server) | 6.22.0 → 7.10.1 | Critical SRV advisory; driver 7 changes some types/options (`findOneAndUpdate` return semantics already use `returnDocument:'after'`, `MongoClient` options). | Full API/contract suites against local Mongo; check `withTransaction`, `session` usage, `createIndexes`; verify Atlas SRV connection on staging |
| 2.6 | `next` + `react`/`react-dom` (client) | 14.2.35 / 18.3.1 → 16.5.3 / 19.x | Critical advisories; major upgrade. Check: App Router `params`/`searchParams` are Promises in Next 15+ (update page components), `metadata`/`viewport` still valid, `next.config.js` rewrites/distDir, `next lint` removal, React 19 peer deps (`lucide-react`, `react-toastify`), `cookies()`/`headers()` async, static/dynamic rendering behaviour, client components using `useSearchParams` suspense rules. | `npm run build`; all 24 routes render; Playwright flows (`client/tools/test-browser.cjs`, `test-admin-ui.cjs`, `test-visual-request.cjs` — adjust selectors only if needed); browser console 0 errors |
| 2.7 | Transitive `postcss` | via Next | High advisories resolved by Next upgrade; verify `npm audit` clean. | `npm audit --omit=dev` both apps |
| 2.8 | Node pinning | `.nvmrc` + `engines` | Match host runtime (e.g. 22 LTS). | Clean install + build on pinned version |

### 4.2 Phase 2 testing & validation

- After each commit: the three server suites + `npm run build` + `npm run lint:assets` + `npm run test:architecture`.
- After the full branch: staging deploy + validation matrix E-11…E-21 (browse, auth, checkout COD + online test/demo, admin console + bulk import, uploads, rate limits, mobile).
- `npm audit --omit=dev` in both apps → **0 critical, 0 high**; record any accepted moderate/low with justification.
- Performance spot check: build output route sizes within ~20% of the 14.2.35 baseline (shared JS 87.3 kB); LCP on home/catalogue not regressed.

### 4.3 Risks & mitigations

| Risk | Likelihood | Mitigation |
|---|---|---|
| Next 16 / React 19 breaking changes in pages (`params`/`searchParams` async, Suspense boundaries for `useSearchParams`) | High | Upgrade on a branch; do it page-group by page-group; rely on the build + Playwright flows; budget 2–3 days |
| Zod 4 error-message/format changes break client error display or contract tests | Medium | Run suites after bump; map issues at the `parse()`/errorMiddleware boundary only |
| MongoDB driver 7 behaviour changes in transactions/index creation | Medium | Run against local replica set + staging Atlas before merge; keep driver 6 lockfile entry to revert quickly |
| Vendor `xlsx` tarball not resolvable in CI/host install | Medium | Vendor the tarball into the repo or switch to a small CSV parser for the documented template (CSV only) — decide in H-07 |
| `sharp` native binary on host | Medium | Verify `npm install --omit=dev` on the host OS early (Day 3), not at launch |
| Upgrade slips past launch date | Medium | Launch with COD-only + risk acceptance documented; schedule upgrade in week 1; the audit's C-04 remains open until closed |

**Rollback:** the branch is isolated; each package is a separate commit; `package-lock.json` reverts cleanly. Database changes in Phase 1/2 are additive indexes only.

---

## 5. Phase 3 — Staging deployment & validation (Day 6–8)

1. Deploy both services to staging using the production-shaped environment (staging DB, R2 bucket, Razorpay test or live sandbox as decided).
2. Run the full matrix in `docs/PRE_DEPLOYMENT_TASKS.md` §E (E-01…E-23). Record results (pass/fail, evidence links/screenshots).
3. **Concurrency/load spot check:** run the race tests and a short burst (e.g. 50 parallel order/payment starts) against staging to confirm H-03/H-04/H-05 fixes and rate-limit behaviour behind the proxy.
4. **Backup/restore drill:** snapshot staging DB, restore to scratch, boot API, verify data/indexes.
5. **Rollback drill:** redeploy the previous build, verify it serves; keep previous env snapshot.
6. **Owner sign-off:** resolve open decisions G-01…G-09; approve go/no-go using the release gate below.

**Exit criteria:** all E-checks pass; no open P0/P1; owner sign-off recorded.

---

## 6. Phase 4 — Production launch (Day 8–9)

1. Deploy to production during a low-traffic window; keep the previous deployment ready for instant rollback.
2. Provision data: run `ensureIndexes` (first boot), load catalogue/site content, create the admin via one-time `npm run seed`, then remove bootstrap password from env if not needed.
3. Configure Razorpay webhook to the production API endpoint, confirm the secret matches, send a test event.
4. Run post-deploy smoke checks F-01…F-09 (tasks doc §F), including one low-value COD order and, if live payments are enabled, one real low-value payment.
5. Monitor for 24 h: error logs, 5xx rate, `/api/health` uptime probe, memory, `rate_limits` growth, webhook deliveries.

**Rollback trigger:** any payment/auth/order integrity issue, sustained 5xx, or broken uploads → redeploy previous build and restore env snapshot; DB changes are additive so no data rollback needed.

---

## 7. Phase 5 — Post-launch hardening (Week 2–3)

Prioritized backlog after launch (all Medium then Low):

| Week | Items | Est. | Notes |
|---|---|---|---|
| **Week 2** | M-01 null JSON body → 400; M-02 OTP uniqueness/timing-safe; M-03 dashboard demo revenue; M-04 minimal health + rate limits; M-05 origin allow-list prod-only; M-06 replica-set enforcement; M-07 function duration config; M-08 admin request detail; M-09 wishlist OOS block; M-10 auth gate `undefined`; M-14 cart revalidation | ~4 dev-days | Each with a targeted test where server-side |
| **Week 2–3** | M-11 accessible Dialog component; M-12 SEO (metadataBase/canonical/OG/robots/sitemap/noindex); M-13 catalogue filter validation + popstate; M-16 security headers; M-17 reset token invalidation | ~2.5 dev-days | Frontend-heavy; verify with browser checks + build |
| **Week 3** | L-01…L-13 (phone from settings, profile refresh, TyreFinder errors, shared Razorpay loader, image dimensions/lazy, effect cleanup, dead code, admin order route, Node pin, local artifacts, uptime docs, verification JSON cleanup) | ~2 dev-days | Batch into small PRs; no launch dependency |

**Validation for Phase 5:** suites + build after each batch; Playwright smoke on affected pages; `npm audit` remains clean; no regression in the E-11…E-21 smoke set.

---

## 8. Release gate (go/no-go checklist)

| Gate | Criterion | Evidence |
|---|---|---|
| G1 | Phase 0 complete: secrets rotated, host env configured, no secrets/artifacts in git history | `git log --all -- login_cookies.txt` empty; env checklist signed |
| G2 | All P0 findings closed (C-01, C-02, C-03, C-04) | Code diff + `npm audit --omit=dev` clean + staging upload check |
| G3 | All P1 findings closed (H-01…H-09) | Tests + staging validation results |
| G4 | Suites green: API (38+), middleware (9+), contracts (56), build (24 routes), architecture & asset checks pass | CI/console output attached |
| G5 | Staging validation matrix E-01…E-23 passed; backup/restore + rollback drills done | Signed validation sheet |
| G6 | Owner decisions G-01…G-09 recorded (payment mode, Google linking, stock hold policy, retention, R2, demo seed, Zetta PDF, docs archive, Node version) | Decision log |
| G7 | Monitoring/uptime probe ready; rollback plan agreed | Ops checklist |
| G8 | Post-deploy smoke F-01…F-09 scheduled and executed within 24 h of launch | Smoke report |

---

## 9. Test commands reference

```powershell
# Server suites (from repo root)
cd server
$env:PORT = "4100"; node server.js            # separate terminal
node tools/reset-rate-limits.cjs
$env:TEST_URL = "http://127.0.0.1:4100"
node tests/test-api.cjs                       # expect 38+ checks passed
node tests/test-middleware.cjs                # expect 9+ checks passed
node tests/test-contracts.cjs                 # expect 56 checks / 53 routes
node tools/verify-architecture.cjs            # currently FAILS (M-15) -> must PASS after fix

# Client checks
cd ..\client
npm run build                                 # expect 24 routes, clean
npm run lint:assets                           # currently FAILS (M-15) -> must PASS after fix
node tools/test-browser.cjs                   # Playwright QA flows (needs server+client running)
node tools/test-admin-ui.cjs
node tools/test-visual-request.cjs

# Dependency audit
cd ..\server; npm audit --omit=dev
cd ..\client; npm audit --omit=dev
```

- The rate-limit store lives in Mongo (`rate_limits`); reset it with `node tools/reset-rate-limits.cjs` before repeated bulk/test runs.
- Test server pattern: `PORT=4100 node server.js` in `server/`, then `TEST_URL=http://127.0.0.1:4100` for all three suites.
- Playwright scripts need the API (port 4000) and client (port 3000) running locally, with `TRUSTED_ORIGINS` including the client origin.
