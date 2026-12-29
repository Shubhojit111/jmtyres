import { randomBytes } from 'node:crypto';

// dotenv/config is loaded by server.js and the CLI scripts before this module.
// Keep provider credentials server-side; the Next.js client knows only its
// public phone settings and the private (server-side) BACKEND_URL.
const production = process.env.NODE_ENV === 'production';
if (!globalThis.__jmDevSecret) globalThis.__jmDevSecret = randomBytes(48).toString('hex');

// Express accepts a hop count (number), boolean, or IP/CIDR list for
// "trust proxy". Parse the env string once so TRUST_PROXY=1 means one hop
// rather than an array containing the string "1".
function parseTrustProxy(raw) {
  const value = String(raw || '').trim();
  if (!value) return false;
  if (/^\d+$/.test(value)) return Number(value);
  if (value === 'true') return true;
  if (value === 'false') return false;
  const list = value.split(',').map(item => item.trim()).filter(Boolean);
  return list.length ? list : false;
}

export const env = Object.freeze({
  production,
  port: Number(process.env.PORT || 4000),
  mongoUri: process.env.MONGODB_URI || (production ? '' : 'mongodb://127.0.0.1:27017/jmtyres'),
  mongoDb: process.env.MONGODB_DB || 'jmtyres',
  authSecret: process.env.AUTH_SECRET || (production ? '' : globalThis.__jmDevSecret),
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  frontendOrigin: process.env.FRONTEND_ORIGIN || '',
  trustedOrigins: (process.env.TRUSTED_ORIGINS || '').split(',').map(x => x.trim()).filter(Boolean),
  siteUrl: process.env.SITE_URL || '',
  sandboxId: process.env.E2B_SANDBOX_ID || '',
  sitePreviewPort: process.env.SITE_PREVIEW_PORT || '3000',
  trustProxy: parseTrustProxy(process.env.TRUST_PROXY),
  callPhone: process.env.CALL_PHONE || '918336819093',
  whatsAppPhone: process.env.WHATSAPP_NUMBER || '918336819093',
  ownerEmail: process.env.OWNER_EMAIL?.trim() || '',
  allowDemoPayments: process.env.ALLOW_DEMO_PAYMENTS === 'true',
  allowWebhookDisabled: process.env.ALLOW_WEBHOOK_DISABLED === 'true',
  requireReplicaSet: process.env.REQUIRE_REPLICA_SET === 'true',
  allowDevOtpCode: !production && (process.env.NODE_ENV === 'development' || process.env.ALLOW_DEV_OTP_CODE === 'true'),
  orderPaymentWindowMinutes: Math.max(5, Number(process.env.ORDER_PAYMENT_WINDOW_MINUTES || 30) || 30),
  maxActiveUnpaidOrders: Math.max(1, Number(process.env.MAX_ACTIVE_UNPAID_ORDERS || 5) || 5),
  smtp: Object.freeze({
    host:process.env.SMTP_HOST || '', port:Number(process.env.SMTP_PORT || 587),
    secure:process.env.SMTP_SECURE === 'true', user:process.env.SMTP_USER || '',
    pass:process.env.SMTP_PASS || '', from:process.env.SMTP_FROM || '',
  }),
  payment: Object.freeze({
    mode:process.env.PAYMENT_MODE === 'live' ? 'live' : 'demo',
    keyId:process.env.RAZORPAY_KEY_ID || '', keySecret:process.env.RAZORPAY_KEY_SECRET || '',
    webhookSecret:process.env.RAZORPAY_WEBHOOK_SECRET || '',
  }),
  r2: Object.freeze({
    endpoint:process.env.R2_ENDPOINT || '', bucket:process.env.R2_BUCKET || '',
    accessKeyId:process.env.R2_ACCESS_KEY_ID || '', secretAccessKey:process.env.R2_SECRET_ACCESS_KEY || '',
    publicBaseUrl:process.env.R2_PUBLIC_BASE_URL || '',
  }),
  // Third-party API credentials are read from the server environment only;
  // they are never stored in MongoDB or editable from the admin UI.
  groqApiKey: (process.env.GROQ_API_KEY || '').trim(),
  contextDevApiKey: (process.env.CONTEXT_DEV_API_KEY || '').trim(),
  alertWebhookUrl: (process.env.ALERT_WEBHOOK_URL || '').trim(),
});

function validOrigin(value) {
  try {
    const parsed = new URL(value);
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.origin === value.replace(/\/$/, '');
  } catch {
    return false;
  }
}

export function validateEnvironment() {
  if (!Number.isSafeInteger(env.port) || env.port < 1 || env.port > 65535) throw Error('Set PORT to a valid TCP port.');
  if (!env.mongoUri) throw Error('Set MONGODB_URI before starting in production.');
  if (production && Buffer.byteLength(env.authSecret) < 32) throw Error('Set AUTH_SECRET to at least 32 random bytes before starting production.');
  if (!Number.isInteger(env.smtp.port) || env.smtp.port < 1 || env.smtp.port > 65535) throw Error('Set SMTP_PORT to a valid TCP port (usually 587 or 465).');
  const smtpAny = Boolean(env.smtp.host || env.smtp.user || env.smtp.pass || env.smtp.from);
  const smtpReady = Boolean(env.smtp.host && env.smtp.from && env.smtp.user && env.smtp.pass);
  if (smtpAny && !smtpReady) throw Error('SMTP is partially configured: set SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS and SMTP_FROM together.');
  if (env.ownerEmail && !/^\S+@\S+\.\S+$/.test(env.ownerEmail)) throw Error('OWNER_EMAIL must be a valid email address.');
  if (production && !smtpReady && process.env.ALLOW_DEMO_EMAIL !== 'true') {
    throw Error('Configure SMTP_HOST, SMTP_USER, SMTP_PASS and SMTP_FROM for order emails in production (or explicitly opt out with ALLOW_DEMO_EMAIL=true).');
  }
  // A production frontend origin is needed for browser POST requests proxied by Next.
  if (production && !env.frontendOrigin && !env.trustedOrigins.length) throw Error('Set FRONTEND_ORIGIN to the public frontend origin in production.');
  if (production) {
    for (const origin of [env.frontendOrigin, ...env.trustedOrigins].filter(Boolean)) {
      if (!validOrigin(origin)) throw Error('FRONTEND_ORIGIN and TRUSTED_ORIGINS must be valid http(s) origins without paths.');
    }
    // Never let an omitted PAYMENT_MODE silently enable demo payments in production.
    if (env.payment.mode !== 'live' && !env.allowDemoPayments) {
      throw Error('Set PAYMENT_MODE=live in production (or explicitly opt in to simulated payments with ALLOW_DEMO_PAYMENTS=true).');
    }
    if (env.payment.mode === 'live') {
      if (!env.payment.keyId.startsWith('rzp_live_')) throw Error('RAZORPAY_KEY_ID must be a live Razorpay key (rzp_live_...) in production.');
      if (!env.payment.keySecret) throw Error('Set RAZORPAY_KEY_SECRET before starting live payments in production.');
      if (!env.payment.webhookSecret && !env.allowWebhookDisabled) {
        throw Error('Set RAZORPAY_WEBHOOK_SECRET in production (or explicitly opt out with ALLOW_WEBHOOK_DISABLED=true).');
      }
    }
  }
}
