/* Post-deploy smoke check. Usage:
 *   node tools/smoke-check.cjs [apiBase] [frontendBase]
 * Defaults to SMOKE_API_URL / SMOKE_FRONTEND_URL or localhost. It never prints
 * secrets or response bodies; only PASS/FAIL lines with HTTP status codes. */
const api = (process.argv[2] || process.env.SMOKE_API_URL || 'http://127.0.0.1:4000').replace(/\/+$/, '');
const frontend = (process.argv[3] || process.env.SMOKE_FRONTEND_URL || '').replace(/\/+$/, '');
let failures = 0;

async function check(label, url, { method = 'GET', body, status, validate } = {}) {
  try {
    const response = await fetch(url, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body,
      redirect: 'manual',
      signal: AbortSignal.timeout(15000),
    });
    const data = await response.json().catch(() => null);
    const okStatus = Array.isArray(status) ? status.includes(response.status) : response.status === status;
    const okBody = !validate || validate(data);
    if (okStatus && okBody) {
      console.log(`PASS ${label} (${response.status})`);
    } else {
      failures += 1;
      console.error(`FAIL ${label} (status ${response.status}, body ${okBody ? 'ok' : 'unexpected'})`);
    }
  } catch (error) {
    failures += 1;
    console.error(`FAIL ${label} (${error.message})`);
  }
}

(async () => {
  await check('API health', `${api}/api/health`, {
    status: 200,
    validate: data => data?.ok === true && data?.database?.status === 'connected',
  });
  await check('Public catalogue', `${api}/api/products?limit=1`, {
    status: 200,
    validate: data => Array.isArray(data?.items),
  });
  await check('Admin API requires auth', `${api}/api/admin/dashboard`, {
    status: 401,
    validate: data => data?.code === 'AUTH_REQUIRED',
  });
  await check('Webhook fails closed', `${api}/api/payments/webhook`, {
    method: 'POST',
    body: '{}',
    status: [401, 503],
  });
  if (frontend) {
    await check('Frontend home', `${frontend}/`, { status: [200] });
    await check('Frontend API proxy', `${frontend}/api/health`, {
      status: 200,
      validate: data => data?.ok === true,
    });
    await check('robots.txt', `${frontend}/robots.txt`, { status: 200 });
    await check('sitemap.xml', `${frontend}/sitemap.xml`, { status: 200 });
  }
  if (failures) {
    console.error(`\n${failures} smoke check(s) failed.`);
    process.exit(1);
  }
  console.log(`\nAll smoke checks passed${frontend ? ` (API ${api}, frontend ${frontend})` : ` (API ${api})`}.`);
})();
