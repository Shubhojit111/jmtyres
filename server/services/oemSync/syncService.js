import dns from 'node:dns';
import { products } from '../../models/ProductModel.js';
import {
  fetchApollo,
  fetchCeat,
  fetchTvs,
  fetchMrf,
  fetchJk,
  fetchGoodyear,
  fetchMichelin,
  fetchContinental,
  fetchYokohama,
  resetFetchStats,
  getFetchStats,
  setFetchProgress,
  WARRANTY_POLICY,
} from './fetchers.mjs';
import { fetchBridgestone } from './bridgestone.js';

// Prefer IPv4 on hosts with broken IPv6 routes (e.g. goodyear.co.in).
try { dns.setDefaultResultOrder('ipv4first'); } catch { }

export const syncStateCol = db => db.collection('oem_sync_state');
export const syncRunsCol = db => db.collection('oem_sync_runs');
export const syncAlertsCol = db => db.collection('oem_sync_alerts');
export const syncSettingsCol = db => db.collection('oem_sync_settings');
export const warrantyRunsCol = db => db.collection('oem_warranty_runs');

export const OEM_BRANDS = [
  'Apollo',
  'CEAT',
  'TVS Eurogrip',
  'MRF',
  'JK Tyre',
  'Goodyear',
  'Michelin',
  'Continental',
  'Yokohama',
  'Bridgestone',
];

const FETCHER_MAP = {
  Apollo: () => fetchApollo(5),
  CEAT: () => fetchCeat(),
  'TVS Eurogrip': () => fetchTvs(),
  MRF: () => fetchMrf(),
  'JK Tyre': () => fetchJk(2),
  Goodyear: () => fetchGoodyear(5),
  Michelin: () => fetchMichelin(5),
  Continental: () => fetchContinental(),
  Yokohama: () => fetchYokohama(),
  Bridgestone: (opts) => fetchBridgestone(3, opts),
};

const FINALIZE_MIN = 10;
const DROP_THRESHOLD = 0.15;
const STALE_DAYS = 14;
const SETTINGS_ID = 'default';
const activeBrands = new Set();
let syncChain = Promise.resolve();
let progressState = null;

export function getActiveBrands() {
  return [...activeBrands];
}

export function getSyncProgress() {
  if (!progressState || activeBrands.size === 0) return null;
  return {
    ...progressState,
    queued: [...activeBrands],
  };
}

export function startBrandSyncInBackground(db, brand, totalHint = 1) {
  if (activeBrands.has(brand)) return false;
  if (!progressState || activeBrands.size === 0) {
    progressState = {
      currentBrand: brand,
      completed: 0,
      total: Math.max(1, totalHint),
      startedAt: new Date().toISOString(),
      brandStartedAt: new Date().toISOString(),
    };
  } else {
    progressState.total = Math.max(progressState.total, progressState.completed + activeBrands.size + 1);
  }
  activeBrands.add(brand);
  // Serialize queued syncs so clicking "Sync all" stays gentle on RAM/CPU & OEM rate limits.
  syncChain = syncChain
    .then(async () => {
      if (progressState) {
        progressState.currentBrand = brand;
        progressState.brandStartedAt = new Date().toISOString();
        progressState.stage = 'fetching';
        progressState.requests = 0;
        progressState.failures = 0;
        progressState.itemsFound = 0;
        progressState.saved = 0;
      }
      await syncBrand(db, brand);
    })
    .catch(() => { })
    .finally(() => {
      activeBrands.delete(brand);
      if (progressState) {
        progressState.completed += 1;
        if (activeBrands.size === 0) {
          progressState = null;
        }
      }
    });
  return true;
}

const CATEGORY_MAP = {
  car: 'Car / SUV',
  suv: 'Car / SUV',
  bike: 'Bike / scooter',
  commercial: 'Commercial',
};

function parseTyreDimensions(sizeStr, tubeless) {
  const s = String(sizeStr || '').toUpperCase().replace(/\s+/g, ' ').trim();
  let width = 0;
  let aspectRatio = 0;
  let rimDiameter = 0;
  // Standard radial / bias metric: 205/55 R16, 90/90-12, 150/60ZR17
  const metric = s.match(/(\d{2,3})\s*\/\s*(\d{2,3})\s*(?:Z?R|-)?\s*(\d{1,2})/i);
  if (metric) {
    width = Number(metric[1]);
    aspectRatio = Number(metric[2]);
    rimDiameter = Number(metric[3]);
  } else {
    // Inch/flotation e.g. 2.75-18, 3.00-10
    const inch = s.match(/(\d\.\d{2})\s*[-\s]\s*(\d{2})/);
    if (inch) {
      width = Math.round(Number(inch[1]) * 25.4);
      aspectRatio = 90;
      rimDiameter = Number(inch[2]);
    }
  }
  const loadSpeed = s.match(/\b(\d{2,3})\s*([A-Z]{1,2})\b/);
  return {
    width: Math.max(60, Math.min(450, width || 185)),
    aspectRatio: Math.max(20, Math.min(100, aspectRatio || 65)),
    rimDiameter: Math.max(8, Math.min(30, rimDiameter || 15)),
    loadIndex: loadSpeed ? loadSpeed[1] : '',
    speedRating: loadSpeed ? loadSpeed[2] : '',
    type: tubeless ? 'Tubeless' : 'Tube-Type',
    size: s || `${width || 185}/${aspectRatio || 65} R${rimDiameter || 15}`,
  };
}

function safeSku(raw) {
  return String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export const WARRANTY_POLICY_URLS = {
  'TVS Eurogrip': 'https://www.eurogriptyres.com/warranty-policy/',
  CEAT: 'https://www.ceat.com/warranty-policy.html',
  Apollo: 'https://www.apollotyres.com/en-in/support/warranty/',
  MRF: 'https://www.mrftyres.com/warranty-policy',
  'JK Tyre': 'https://www.jktyre.com/warranty-policy/period',
  Michelin: 'https://www.michelin.in/auto/michelin-warranty-for-auto-tyres',
  Goodyear: 'https://www.goodyear.co.in/warranty',
  Yokohama: 'https://www.yokohama-india.com/warranty-policy-page',
  Continental: 'https://www.continental-tires.com/in/en/PLT-continental-standard-warranty-policy/',
  Bridgestone: 'https://www.bridgestone.co.in/turanza-6i-unconditional-warranty.html',
};

const WARRANTY_KEYS = ['car', 'suv', 'bikeRadial', 'bikeBias', 'lcv', 'truck', 'farm'];

function baseWarrantySegments(brand) {
  const base = WARRANTY_POLICY[brand] || { bike: 5, car: 5, suv: 5, commercial: 3 };
  if (brand === 'Apollo') {
    return { car: 5, suv: 5, bikeRadial: 5, bikeBias: 6, lcv: 3, truck: 3, farm: 5 };
  }
  if (brand === 'MRF') {
    return { car: 6, suv: 6, bikeRadial: 6, bikeBias: 6, lcv: 4, truck: 3, farm: 6 };
  }
  if (brand === 'JK Tyre') {
    return { car: 5, suv: 5, bikeRadial: 6, bikeBias: 6, lcv: 3, truck: 3, farm: 7 };
  }
  return {
    car: base.car,
    suv: base.suv,
    bikeRadial: base.bike,
    bikeBias: base.bike,
    lcv: base.commercial,
    truck: base.commercial,
    farm: base.commercial,
  };
}

function mergeWarrantyPolicies(overrides = {}) {
  const merged = {};
  for (const brand of OEM_BRANDS) {
    const base = baseWarrantySegments(brand);
    const ov = overrides?.[brand] || {};
    merged[brand] = {
      car: ov.car ?? base.car,
      suv: ov.suv ?? base.suv,
      bikeRadial: ov.bikeRadial ?? ov.bike ?? base.bikeRadial,
      bikeBias: ov.bikeBias ?? ov.bike ?? base.bikeBias,
      lcv: ov.lcv ?? ov.commercial ?? base.lcv,
      truck: ov.truck ?? ov.commercial ?? base.truck,
      farm: ov.farm ?? base.farm,
    };
  }
  return merged;
}

function resolveProductWarranty(brand, category, hint, policy) {
  const h = String(hint || '').toLowerCase();
  if (category === 'Bike / scooter' || category === 'bike') {
    const isRadial = /\b\d{2,3}\s*\/\s*\d{2,3}\s*z?r\s*\d{2}\b/i.test(h) || /\bradial\b/i.test(h);
    return Number(isRadial ? policy.bikeRadial : policy.bikeBias);
  }
  if (category === 'Commercial' || category === 'commercial') {
    if (/(farm|agri|tractor|otr|implement)/i.test(h)) return Number(policy.farm);
    if (/(truck|bus|mcv|icv|tbr|hcv)/i.test(h)) return Number(policy.truck);
    return Number(policy.lcv);
  }
  if (category === 'suv' || /\bsuv\b|\b4x4\b|\ba\/t\b|\ball terrain\b|\bdueler\b/i.test(h)) {
    return Number(policy.suv ?? policy.car);
  }
  return Number(policy.car);
}

const DEFAULT_GUARDRAILS = {
  minCatalogFloorPct: 60,
  maxFailureBudgetPct: 10,
  staleDays: 14,
  alertConsecutiveFailures: 2,
  defaultStockQty: 0,
  autoPrune: true,
};

const DEFAULT_SCHEDULE = {
  enabled: false,
  frequency: 'weekly', // daily | weekly | biweekly | monthly | quarterly | custom
  everyValue: 2, // used when frequency === 'custom'
  everyUnit: 'months', // days | weeks | months
  dayOfWeek: 0, // 0 = Sunday .. 6 = Saturday
  hourIst: 3, // 03:00 AM IST
  minuteIst: 0,
  autoCheckWarranty: false,
  warrantyEveryValue: 1,
  warrantyEveryUnit: 'months', // days | weeks | months
  lastAutoRunAt: null,
  lastAutoWarrantyAt: null,
};

function mergeGuardrails(raw = {}) {
  const clamp = (v, min, max, fallback) => {
    if (v === '' || v === null || v === undefined) return fallback;
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback;
  };
  return {
    minCatalogFloorPct: clamp(raw.minCatalogFloorPct, 10, 100, DEFAULT_GUARDRAILS.minCatalogFloorPct),
    maxFailureBudgetPct: clamp(raw.maxFailureBudgetPct, 1, 50, DEFAULT_GUARDRAILS.maxFailureBudgetPct),
    staleDays: clamp(raw.staleDays, 1, 180, DEFAULT_GUARDRAILS.staleDays),
    alertConsecutiveFailures: clamp(raw.alertConsecutiveFailures, 1, 10, DEFAULT_GUARDRAILS.alertConsecutiveFailures),
    defaultStockQty: clamp(raw.defaultStockQty, 0, 100, DEFAULT_GUARDRAILS.defaultStockQty),
    autoPrune: raw.autoPrune === undefined ? DEFAULT_GUARDRAILS.autoPrune : Boolean(raw.autoPrune),
  };
}

function mergeSchedule(raw = {}) {
  const allowedFreq = ['daily', 'weekly', 'biweekly', 'monthly', 'quarterly', 'custom'];
  const allowedUnits = ['days', 'weeks', 'months'];
  const freq = allowedFreq.includes(raw.frequency) ? raw.frequency : DEFAULT_SCHEDULE.frequency;
  const clamp = (v, min, max, fallback) => {
    if (v === '' || v === null || v === undefined) return fallback;
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback;
  };
  return {
    enabled: Boolean(raw.enabled),
    frequency: freq,
    everyValue: clamp(raw.everyValue, 1, 365, DEFAULT_SCHEDULE.everyValue),
    everyUnit: allowedUnits.includes(raw.everyUnit) ? raw.everyUnit : DEFAULT_SCHEDULE.everyUnit,
    dayOfWeek: clamp(raw.dayOfWeek, 0, 6, DEFAULT_SCHEDULE.dayOfWeek),
    hourIst: clamp(raw.hourIst, 0, 23, DEFAULT_SCHEDULE.hourIst),
    minuteIst: clamp(raw.minuteIst, 0, 59, DEFAULT_SCHEDULE.minuteIst),
    autoCheckWarranty: Boolean(raw.autoCheckWarranty),
    warrantyEveryValue: clamp(raw.warrantyEveryValue, 1, 365, DEFAULT_SCHEDULE.warrantyEveryValue),
    warrantyEveryUnit: allowedUnits.includes(raw.warrantyEveryUnit) ? raw.warrantyEveryUnit : DEFAULT_SCHEDULE.warrantyEveryUnit,
    lastAutoRunAt: raw.lastAutoRunAt || null,
    lastAutoWarrantyAt: raw.lastAutoWarrantyAt || null,
  };
}

export function intervalToMs(value, unit) {
  const n = Math.max(1, Number(value) || 1);
  if (unit === 'days') return n * 24 * 60 * 60 * 1000;
  if (unit === 'weeks') return n * 7 * 24 * 60 * 60 * 1000;
  return n * 30 * 24 * 60 * 60 * 1000; // months
}

export function scheduleIntervalMs(schedule) {
  if (!schedule) return 7 * 24 * 60 * 60 * 1000;
  switch (schedule.frequency) {
    case 'daily': return 24 * 60 * 60 * 1000;
    case 'weekly': return 7 * 24 * 60 * 60 * 1000;
    case 'biweekly': return 14 * 24 * 60 * 60 * 1000;
    case 'monthly': return 30 * 24 * 60 * 60 * 1000;
    case 'quarterly': return 90 * 24 * 60 * 60 * 1000;
    case 'custom': return intervalToMs(schedule.everyValue, schedule.everyUnit);
    default: return 7 * 24 * 60 * 60 * 1000;
  }
}

export function computeNextRunAt(schedule, now = new Date()) {
  if (!schedule?.enabled) return null;
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const lastMs = schedule.lastAutoRunAt ? new Date(schedule.lastAutoRunAt).getTime() : 0;

  if (schedule.frequency === 'quarterly' || schedule.frequency === 'custom') {
    const gapMs = scheduleIntervalMs(schedule);
    if (lastMs > 0) {
      const target = new Date(lastMs + gapMs);
      if (target > now) return target.toISOString();
    }
    const nowIst = new Date(now.getTime() + istOffsetMs);
    const candidateIst = new Date(nowIst.getTime());
    candidateIst.setUTCHours(schedule.hourIst, schedule.minuteIst, 0, 0);
    if (candidateIst <= nowIst) candidateIst.setUTCDate(candidateIst.getUTCDate() + 1);
    return new Date(candidateIst.getTime() - istOffsetMs).toISOString();
  }

  const nowIst = new Date(now.getTime() + istOffsetMs);
  const candidateIst = new Date(nowIst.getTime());
  candidateIst.setUTCHours(schedule.hourIst, schedule.minuteIst, 0, 0);

  if (schedule.frequency === 'daily') {
    if (candidateIst <= nowIst) candidateIst.setUTCDate(candidateIst.getUTCDate() + 1);
  } else if (schedule.frequency === 'monthly') {
    candidateIst.setUTCDate(1);
    if (candidateIst <= nowIst) candidateIst.setUTCMonth(candidateIst.getUTCMonth() + 1);
  } else {
    const diff = (schedule.dayOfWeek - candidateIst.getUTCDay() + 7) % 7;
    candidateIst.setUTCDate(candidateIst.getUTCDate() + diff);
    if (candidateIst <= nowIst) {
      candidateIst.setUTCDate(candidateIst.getUTCDate() + (schedule.frequency === 'biweekly' ? 14 : 7));
    }
  }
  return new Date(candidateIst.getTime() - istOffsetMs).toISOString();
}

function mergeWarrantyUrls(overrides = {}) {
  const merged = { ...WARRANTY_POLICY_URLS };
  for (const brand of OEM_BRANDS) {
    const u = String(overrides?.[brand] || '').trim();
    if (u && /^https?:\/\//i.test(u)) merged[brand] = u;
  }
  return merged;
}

export async function getSettings(db) {
  const doc = await syncSettingsCol(db).findOne({ _id: SETTINGS_ID });
  const rawGroq = String(doc?.groqApiKey || process.env.GROQ_API_KEY || '').trim();
  const groqKeyMasked = rawGroq ? `${rawGroq.slice(0, 6)}…${rawGroq.slice(-4)}` : '';
  const rawContext = String(doc?.contextApiKey || process.env.CONTEXT_DEV_API_KEY || '').trim();
  const contextKeyMasked = rawContext ? `${rawContext.slice(0, 6)}…${rawContext.slice(-4)}` : '';
  const guardrails = mergeGuardrails(doc?.guardrails);
  const schedule = mergeSchedule(doc?.schedule);
  const disabledBrands = Array.isArray(doc?.disabledBrands)
    ? doc.disabledBrands.filter((b) => OEM_BRANDS.includes(b))
    : [];
  const warrantyProvider = ['auto', 'context', 'groq'].includes(doc?.warrantyProvider)
    ? doc.warrantyProvider
    : 'auto';
  return {
    discounts: doc?.discounts || {},
    disabledBrands,
    warrantyOverrides: doc?.warrantyOverrides || {},
    warrantyPolicies: mergeWarrantyPolicies(doc?.warrantyOverrides),
    warrantyPolicyUrls: mergeWarrantyUrls(doc?.warrantyUrlOverrides),
    warrantyUrlOverrides: doc?.warrantyUrlOverrides || {},
    guardrails,
    schedule,
    nextScheduledRunAt: computeNextRunAt(schedule),
    warrantyProvider,
    webhookUrl: doc?.webhookUrl || process.env.ALERT_WEBHOOK_URL || '',
    hasGroqKey: Boolean(rawGroq),
    groqKeyMasked,
    hasContextKey: Boolean(rawContext),
    contextKeyMasked,
    updatedAt: doc?.updatedAt || null,
  };
}

export async function getRawContextKey(db) {
  const doc = await syncSettingsCol(db).findOne({ _id: SETTINGS_ID }, { projection: { contextApiKey: 1 } });
  return String(doc?.contextApiKey || process.env.CONTEXT_DEV_API_KEY || '').trim();
}

export async function updateWarrantyPolicies(db, policies = {}, applyNow = true) {
  const doc = await syncSettingsCol(db).findOne({ _id: SETTINGS_ID });
  const overrides = { ...(doc?.warrantyOverrides || {}) };
  let updatedCount = 0;

  for (const brand of OEM_BRANDS) {
    const input = policies?.[brand];
    if (!input || typeof input !== 'object') continue;
    const base = baseWarrantySegments(brand);
    const next = { ...(overrides[brand] || {}) };
    for (const key of WARRANTY_KEYS) {
      if (input[key] === undefined || input[key] === '') continue;
      const num = Math.round(Number(input[key]));
      if (!Number.isFinite(num) || num < 0 || num > 20) continue;
      if (num === base[key]) delete next[key];
      else next[key] = num;
    }
    if (Object.keys(next).length) overrides[brand] = next;
    else delete overrides[brand];
  }

  const now = new Date();
  await syncSettingsCol(db).updateOne(
    { _id: SETTINGS_ID },
    { $set: { warrantyOverrides: overrides, updatedAt: now } },
    { upsert: true },
  );

  if (applyNow) {
    const merged = mergeWarrantyPolicies(overrides);
    const bulkOps = [];
    for (const brand of OEM_BRANDS) {
      const p = merged[brand];
      const cursor = products(db).find(
        { brand },
        { projection: { _id: 1, category: 1, name: 1, description: 1, 'tyre.size': 1, warrantyYears: 1 } },
      );
      for await (const prod of cursor) {
        const hint = `${prod.name || ''} ${prod.tyre?.size || ''} ${prod.description || ''}`;
        const nextYears = resolveProductWarranty(brand, prod.category, hint, p);
        if (Number(prod.warrantyYears) !== nextYears) {
          bulkOps.push({
            updateOne: {
              filter: { _id: prod._id },
              update: { $set: { warrantyYears: nextYears, updatedAt: now } },
            },
          });
        }
      }
    }
    for (let i = 0; i < bulkOps.length; i += 200) {
      const res = await products(db).bulkWrite(bulkOps.slice(i, i + 200), { ordered: false });
      updatedCount += res.modifiedCount || 0;
    }
  }

  return {
    warrantyPolicies: mergeWarrantyPolicies(overrides),
    warrantyPolicyUrls: mergeWarrantyUrls(doc?.warrantyUrlOverrides),
    updatedCount,
  };
}

export async function getRawGroqKey(db) {
  const doc = await syncSettingsCol(db).findOne({ _id: SETTINGS_ID }, { projection: { groqApiKey: 1 } });
  return String(doc?.groqApiKey || process.env.GROQ_API_KEY || '').trim();
}

export async function updateSettings(db, patch = {}) {
  const doc = await syncSettingsCol(db).findOne({ _id: SETTINGS_ID });
  const discounts = { ...(doc?.discounts || {}) };
  if (patch.discounts && typeof patch.discounts === 'object') {
    for (const [brand, val] of Object.entries(patch.discounts)) {
      if (!OEM_BRANDS.includes(brand)) continue;
      const num = Number(val);
      if (Number.isFinite(num) && num >= 0 && num <= 40) {
        discounts[brand] = Math.round(num * 10) / 10;
      }
    }
  }
  const disabledBrands = Array.isArray(patch.disabledBrands)
    ? [...new Set(patch.disabledBrands.filter((b) => OEM_BRANDS.includes(b)))]
    : (Array.isArray(doc?.disabledBrands) ? doc.disabledBrands.filter((b) => OEM_BRANDS.includes(b)) : []);

  const warrantyUrlOverrides = { ...(doc?.warrantyUrlOverrides || {}) };
  if (patch.warrantyUrlOverrides && typeof patch.warrantyUrlOverrides === 'object') {
    for (const [brand, val] of Object.entries(patch.warrantyUrlOverrides)) {
      if (!OEM_BRANDS.includes(brand)) continue;
      const u = String(val || '').trim();
      if (!u || u === WARRANTY_POLICY_URLS[brand]) delete warrantyUrlOverrides[brand];
      else if (/^https?:\/\//i.test(u)) warrantyUrlOverrides[brand] = u.slice(0, 500);
    }
  }

  const guardrails = patch.guardrails && typeof patch.guardrails === 'object'
    ? mergeGuardrails({ ...(doc?.guardrails || {}), ...patch.guardrails })
    : mergeGuardrails(doc?.guardrails);

  const schedule = patch.schedule && typeof patch.schedule === 'object'
    ? mergeSchedule({ ...(doc?.schedule || {}), ...patch.schedule })
    : mergeSchedule(doc?.schedule);

  const warrantyProvider = ['auto', 'context', 'groq'].includes(patch.warrantyProvider)
    ? patch.warrantyProvider
    : (['auto', 'context', 'groq'].includes(doc?.warrantyProvider) ? doc.warrantyProvider : 'auto');

  const webhookUrl = patch.webhookUrl !== undefined
    ? String(patch.webhookUrl || '').trim().slice(0, 500)
    : String(doc?.webhookUrl || process.env.ALERT_WEBHOOK_URL || '');

  // Only update API keys when explicitly provided or cleared.
  let groqApiKey = String(doc?.groqApiKey || '');
  if (patch.clearGroqKey) {
    groqApiKey = '';
  } else if (typeof patch.groqApiKey === 'string' && patch.groqApiKey.trim()) {
    groqApiKey = patch.groqApiKey.trim().slice(0, 200);
  }
  let contextApiKey = String(doc?.contextApiKey || '');
  if (patch.clearContextKey) {
    contextApiKey = '';
  } else if (typeof patch.contextApiKey === 'string' && patch.contextApiKey.trim()) {
    contextApiKey = patch.contextApiKey.trim().slice(0, 200);
  }

  const updatedAt = new Date();
  await syncSettingsCol(db).updateOne(
    { _id: SETTINGS_ID },
    {
      $set: {
        discounts,
        disabledBrands,
        warrantyUrlOverrides,
        guardrails,
        schedule,
        warrantyProvider,
        webhookUrl,
        groqApiKey,
        contextApiKey,
        updatedAt,
      },
    },
    { upsert: true },
  );
  return getSettings(db);
}

async function recordAlert(db, alert, webhookUrl) {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const dup = await syncAlertsCol(db).findOne({
    brand: alert.brand,
    alertType: alert.alertType,
    resolvedAt: null,
    createdAt: { $gte: since },
  });
  if (dup) return false;
  await syncAlertsCol(db).insertOne({ ...alert, resolvedAt: null });
  if (webhookUrl) {
    const text = `[${alert.severity.toUpperCase()}] J.M. Tyres OEM Sync (${alert.brand}): ${alert.message}`;
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, content: text, alert }),
      signal: AbortSignal.timeout(8000),
    }).catch(() => { });
  }
  return true;
}

export async function syncBrand(db, brand) {
  const fetcher = FETCHER_MAP[brand];
  if (!fetcher) throw new Error(`Unknown or CLI-only brand: ${brand}`);

  const startedAt = new Date();
  const runId = `${brand.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${startedAt.getTime()}`;
  const settings = await getSettings(db);
  const groqApiKey = brand === 'Bridgestone' ? await getRawGroqKey(db) : '';
  const discountPct = Number(settings.discounts?.[brand] || 0);
  const prevState = await syncStateCol(db).findOne({ _id: brand });
  const prevItems = Number(prevState?.lastItems || 0);

  const outcome = {
    runId,
    brand,
    startedAt,
    finishedAt: startedAt,
    status: 'error',
    items: 0,
    upserted: 0,
    deleted: 0,
    requests: 0,
    failures: 0,
    error: null,
  };

  try {
    resetFetchStats();
    setFetchProgress((stats) => {
      if (progressState) {
        progressState.stage = 'fetching';
        progressState.requests = stats.requests;
        progressState.failures = stats.failures;
      }
    });
    const rawItems = await fetcher({ groqApiKey });
    setFetchProgress(null);
    const stats = getFetchStats();
    outcome.requests = stats.requests;
    outcome.failures = stats.failures;
    if (progressState) {
      progressState.requests = stats.requests;
      progressState.failures = stats.failures;
    }

    // Dedupe by unique sku/id, preferring lower official price on collisions.
    const byId = new Map();
    for (const item of rawItems || []) {
      const sku = safeSku(item.id || item.oem_sku);
      if (!sku) continue;
      const prev = byId.get(sku);
      if (!prev || (item.price_inr > 0 && (!prev.price_inr || item.price_inr < prev.price_inr))) {
        byId.set(sku, item);
      }
    }
    const items = [...byId.values()];
    outcome.items = items.length;
    if (progressState) {
      progressState.stage = 'saving';
      progressState.itemsFound = items.length;
      progressState.saved = 0;
    }

    if (!items.length) {
      outcome.status = 'empty';
      outcome.error = 'No items parsed from OEM source.';
    } else {
      const ops = items.map((item) => {
        const sku = safeSku(item.id || item.oem_sku);
        const slug = String(item.slug || sku).toLowerCase().slice(0, 110);
        const mrpPaise = Math.round(Number(item.mrp_inr || item.price_inr || 0) * 100);
        const basePricePaise = Math.round(Number(item.price_inr || 0) * 100);
        const contactOnly = basePricePaise < 100;
        const discountedPaise = !contactOnly && discountPct > 0
          ? Math.max(100, Math.round(basePricePaise * (1 - discountPct / 100)))
          : basePricePaise;
        const brandPolicy = settings.warrantyPolicies?.[brand] || baseWarrantySegments(brand);
        const warrantyYears = resolveProductWarranty(
          brand,
          item.vehicle_type,
          `${item.name || ''} ${item.tyre_size || ''} ${item.description || ''}`,
          brandPolicy,
        );
        const tyreObj = parseTyreDimensions(item.tyre_size, Boolean(item.tubeless));
        const hasRemoteImg = typeof item.image_url === 'string' && /^https:\/\//.test(item.image_url);
        const imgEntry = hasRemoteImg
          ? [{ url: item.image_url, alt: item.name }]
          : [];

        return {
          updateOne: {
            filter: { sku },
            update: [
              {
                $set: {
                  sku: { $ifNull: ['$sku', sku] },
                  name: item.name,
                  slug: { $ifNull: ['$slug', slug] },
                  brand,
                  category: CATEGORY_MAP[item.vehicle_type] || 'Car / SUV',
                  description: item.description || `${item.name} — official ${brand} India catalogue.`,
                  tyre: tyreObj,
                  warrantyYears,
                  oemSku: item.oem_sku || sku,
                  sourceUrl: item.source_url || null,
                  oemProductSourceUrl: item.product_source_url || null,
                  sourceType: 'oem_sync',
                  lastSyncedAt: startedAt,
                  updatedAt: startedAt,
                  // Defaults applied only on insert (MongoDB pipeline update equivalent of $setOnInsert).
                  active: { $ifNull: ['$active', true] },
                  isDemo: { $ifNull: ['$isDemo', false] },
                  featured: { $ifNull: ['$featured', false] },
                  priceLocked: { $ifNull: ['$priceLocked', false] },
                  stockQty: { $ifNull: ['$stockQty', Number(settings.guardrails?.defaultStockQty || 0)] },
                  compatibility: { $ifNull: ['$compatibility', []] },
                  lowStockAlerted: { $ifNull: ['$lowStockAlerted', false] },
                  lowStockCycle: { $ifNull: ['$lowStockCycle', 0] },
                  createdAt: { $ifNull: ['$createdAt', startedAt] },
                  // Preserve shop's manual priceLocked overrides.
                  pricePaise: { $cond: [{ $eq: ['$priceLocked', true] }, '$pricePaise', discountedPaise] },
                  mrpPaise: { $cond: [{ $eq: ['$priceLocked', true] }, { $ifNull: ['$mrpPaise', mrpPaise] }, mrpPaise] },
                  contactOnly: { $cond: [{ $eq: ['$priceLocked', true] }, { $ifNull: ['$contactOnly', false] }, contactOnly] },
                  // Never overwrite existing https:// images with an empty fallback.
                  images: imgEntry.length
                    ? imgEntry
                    : { $cond: [{ $gt: [{ $size: { $ifNull: ['$images', []] } }, 0] }, '$images', []] },
                  // Only reset image health flags when the image URL actually changed (never hide a known 404 on re-sync).
                  imageBroken: imgEntry.length
                    ? {
                        $cond: [
                          { $eq: [{ $ifNull: [{ $arrayElemAt: ['$images.url', 0] }, ''] }, imgEntry[0].url] },
                          { $ifNull: ['$imageBroken', false] },
                          false,
                        ],
                      }
                    : { $ifNull: ['$imageBroken', false] },
                  imagePlaceholder: imgEntry.length
                    ? {
                        $cond: [
                          { $eq: [{ $ifNull: [{ $arrayElemAt: ['$images.url', 0] }, ''] }, imgEntry[0].url] },
                          { $ifNull: ['$imagePlaceholder', false] },
                          false,
                        ],
                      }
                    : { $ifNull: ['$imagePlaceholder', false] },
                  // Product is present in the latest OEM crawl, so clear any discontinued flag.
                  oemDiscontinued: false,
                  oemDiscontinuedAt: null,
                },
              },
            ],
            upsert: true,
          },
        };
      });

      for (let i = 0; i < ops.length; i += 100) {
        await products(db).bulkWrite(ops.slice(i, i + 100), { ordered: false });
        if (progressState) {
          progressState.saved = Math.min(ops.length, i + 100);
        }
      }
      outcome.upserted = ops.length;

      // Guarded finalize: NEVER silently hard-delete synced tyres.
      // Instead, flag OEM-removed rows as oemDiscontinued so the admin decides in Product Doctor.
      const g = settings.guardrails || DEFAULT_GUARDRAILS;
      const existing = await products(db).countDocuments({ brand, sourceType: 'oem_sync' });
      const floor = Math.max(FINALIZE_MIN, Math.ceil(existing * (g.minCatalogFloorPct / 100)));
      const failureBudget = Math.max(5, Math.ceil(stats.requests * (g.maxFailureBudgetPct / 100)));
      if (existing > 0 && items.length < floor) {
        outcome.error = `finalize skipped: parsed ${items.length} < ${floor} (${g.minCatalogFloorPct}% of ${existing})`;
      } else if (stats.failures > failureBudget) {
        outcome.error = `finalize skipped: ${stats.failures} failed fetches of ${stats.requests} (>${g.maxFailureBudgetPct}%)`;
      } else {
        const flagSet = {
          oemDiscontinued: true,
          oemDiscontinuedAt: startedAt,
          updatedAt: startedAt,
        };
        if (g.autoPrune) {
          // Soft-hide unlocked discontinued tyres from customers, keeping them safe in Product Doctor.
          const hidden = await products(db).updateMany(
            {
              brand,
              sourceType: 'oem_sync',
              priceLocked: { $ne: true },
              lastSyncedAt: { $lt: startedAt },
            },
            { $set: { ...flagSet, active: false } },
          );
          const lockedMissing = await products(db).updateMany(
            {
              brand,
              sourceType: 'oem_sync',
              priceLocked: true,
              lastSyncedAt: { $lt: startedAt },
            },
            { $set: flagSet },
          );
          outcome.deleted = (hidden.modifiedCount || 0) + (lockedMissing.modifiedCount || 0);
        } else {
          const flagged = await products(db).updateMany(
            {
              brand,
              sourceType: 'oem_sync',
              lastSyncedAt: { $lt: startedAt },
            },
            { $set: flagSet },
          );
          outcome.deleted = flagged.modifiedCount || 0;
        }
      }
      outcome.status = 'ok';
    }
  } catch (err) {
    setFetchProgress(null);
    outcome.status = 'error';
    outcome.error = String(err?.message || err).slice(0, 400);
  } finally {
    setFetchProgress(null);
  }

  outcome.finishedAt = new Date();
  await syncRunsCol(db).insertOne({ _id: runId, ...outcome });
  await syncStateCol(db).updateOne(
    { _id: brand },
    {
      $set: {
        brand,
        lastStartedAt: outcome.startedAt,
        lastFinishedAt: outcome.finishedAt,
        lastStatus: outcome.status,
        lastItems: outcome.items,
        lastError: outcome.error,
      },
    },
    { upsert: true },
  );

  // Silent failure alerts
  if (outcome.status === 'ok' && !outcome.error?.includes('finalize skipped')) {
    await syncAlertsCol(db).updateMany(
      { brand, alertType: { $in: ['consecutive_failures', 'finalize_skipped', 'stale_brand'] }, resolvedAt: null },
      { $set: { resolvedAt: outcome.finishedAt } },
    );
  }
  if (outcome.status === 'error' || outcome.status === 'empty') {
    const threshold = Math.max(1, Number(settings.guardrails?.alertConsecutiveFailures || 2));
    const recent = await syncRunsCol(db).find({ brand }).sort({ startedAt: -1 }).limit(threshold).toArray();
    if (recent.filter((r) => r.status === 'error' || r.status === 'empty').length >= threshold) {
      await recordAlert(db, {
        brand,
        alertType: 'consecutive_failures',
        severity: 'critical',
        message: `Failed ${threshold} consecutive runs (${outcome.status}): ${outcome.error || 'empty'}`,
        runId,
        createdAt: outcome.finishedAt,
      }, settings.webhookUrl);
    }
  }
  if (outcome.error && /finalize skipped/i.test(outcome.error)) {
    await recordAlert(db, {
      brand,
      alertType: 'finalize_skipped',
      severity: 'warning',
      message: outcome.error,
      runId,
      createdAt: outcome.finishedAt,
    }, settings.webhookUrl);
  }
  if (outcome.status === 'ok' && prevItems >= 10 && outcome.items > 0 && outcome.items < prevItems * (1 - DROP_THRESHOLD)) {
    const pct = Math.round(((prevItems - outcome.items) / prevItems) * 100);
    await recordAlert(db, {
      brand,
      alertType: 'item_drop',
      severity: 'warning',
      message: `Item count dropped ${pct}% (${prevItems} -> ${outcome.items}).`,
      runId,
      createdAt: outcome.finishedAt,
    }, settings.webhookUrl);
  }

  return outcome;
}

export async function getSyncOverview(db) {
  const [stateDocs, recentRuns, alerts, settings, warrantyRuns, agg] = await Promise.all([
    syncStateCol(db).find({}).toArray(),
    syncRunsCol(db).find({}).sort({ startedAt: -1 }).limit(25).toArray(),
    syncAlertsCol(db).find({}).sort({ resolvedAt: 1, createdAt: -1 }).limit(40).toArray(),
    getSettings(db),
    warrantyRunsCol(db).find({}).sort({ checkedAt: -1 }).limit(30).toArray(),
    products(db).aggregate([
      { $match: { sourceType: 'oem_sync' } },
      {
        $group: {
          _id: '$brand',
          total: { $sum: 1 },
          priced: { $sum: { $cond: [{ $and: [{ $ne: ['$contactOnly', true] }, { $gte: ['$pricePaise', 100] }] }, 1, 0] } },
          contactOnly: { $sum: { $cond: [{ $or: [{ $eq: ['$contactOnly', true] }, { $lt: ['$pricePaise', 100] }] }, 1, 0] } },
          locked: { $sum: { $cond: [{ $eq: ['$priceLocked', true] }, 1, 0] } },
          lastSyncedAt: { $max: '$lastSyncedAt' },
        },
      },
    ]).toArray(),
  ]);

  const statsMap = new Map(agg.map((a) => [a._id, a]));
  const stateMap = new Map(stateDocs.map((s) => [s._id, s]));
  const staleDays = Number(settings.guardrails?.staleDays || STALE_DAYS);
  const staleCutoff = Date.now() - staleDays * 24 * 60 * 60 * 1000;
  const disabledSet = new Set(settings.disabledBrands || []);

  const brands = OEM_BRANDS.map((brand) => {
    const s = statsMap.get(brand) || {};
    const st = stateMap.get(brand) || {};
    const last = s.lastSyncedAt || st.lastFinishedAt || null;
    const isStale = last ? new Date(last).getTime() < staleCutoff : false;
    return {
      brand,
      enabled: !disabledSet.has(brand),
      total: s.total || 0,
      priced: s.priced || 0,
      contactOnly: s.contactOnly || 0,
      locked: s.locked || 0,
      lastSyncedAt: last,
      lastStatus: st.lastStatus || (s.total ? 'ok' : 'never'),
      lastError: st.lastError || null,
      discountPct: Number(settings.discounts?.[brand] || 0),
      isStale,
    };
  });

  return {
    brands,
    activeBrands: getActiveBrands(),
    progress: getSyncProgress(),
    runs: recentRuns.map((r) => ({ id: r._id, ...r })),
    warrantyRuns: warrantyRuns.map((w) => ({ id: String(w._id), ...w })),
    alerts: alerts.map((a) => ({ id: String(a._id), ...a })),
    settings,
  };
}

export async function resolveAlert(db, { id, resolveAll }) {
  const now = new Date();
  if (resolveAll) {
    await syncAlertsCol(db).updateMany({ resolvedAt: null }, { $set: { resolvedAt: now } });
    return { ok: true };
  }
  const { ObjectId } = await import('mongodb');
  if (!id || !ObjectId.isValid(id)) return { ok: false };
  await syncAlertsCol(db).updateOne({ _id: new ObjectId(id) }, { $set: { resolvedAt: now } });
  return { ok: true };
}
