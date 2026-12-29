import { env } from '../../config/env.js';
import { UA } from './fetchers.mjs';

const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_TEXT_MODEL = 'openai/gpt-oss-20b';
const CONTEXT_SCRAPE_ENDPOINT = 'https://api.context.dev/v1/web/scrape';

const WARRANTY_SCHEMA = {
  type: 'object',
  properties: {
    car: { type: ['integer', 'null'] },
    suv: { type: ['integer', 'null'] },
    bike: { type: ['integer', 'null'] },
    commercial: { type: ['integer', 'null'] },
    evidence: { type: 'string' },
  },
  required: ['car', 'suv', 'bike', 'commercial', 'evidence'],
};

const SYSTEM_INSTRUCTIONS = [
  'You extract ONLY standard manufacturing-defect tyre warranty durations in YEARS from official OEM India policy text.',
  'Ignore unconditional/road-hazard/accidental damage warranties, extended registration bonuses, tube-only warranties, and shorter "from date of purchase" alternatives (use the full manufacturing-defect duration in years).',
  'CRITICAL: If a category (car, suv, bike, commercial) is NOT explicitly named in the text, return null for that key. NEVER copy the passenger car number to bike, suv, or commercial.',
  'evidence MUST be an exact verbatim sentence or table line copied word-for-word from the page (under 200 characters, never paraphrased, never an object).',
].join(' ');
const CONTEXT_ENDPOINT = 'https://api.context.dev/v1/web/scrape';

function htmlToText(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&quot;|&#34;/gi, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

const BRAND_NOTES = {
  Apollo: 'Note: Apollo India 2-wheeler warranty is split (radial = 5 years, bias = 6 years); our sync handles both per SKU. Report bike as null unless both changed.',
  Bridgestone: 'Note: Bridgestone India mainly publishes passenger/SUV car warranty (5y from manufacturing). Do not copy car years to bike or commercial.',
  Michelin: 'Note: Do not copy passenger car warranty to commercial or bike unless the excerpt explicitly names them.',
};

/**
 * Pulls only the standard manufacturing-defect warranty-duration sections,
 * keeping enough surrounding context for section headings/table headers while
 * staying comfortably under Groq free-tier TPM limits.
 */
function extractWarrantyExcerpts(fullText, maxChars = 4000) {
  const hits = [];
  const seen = new Set();
  for (const m of fullText.matchAll(/\b\d+\s*(?:years?|yrs?|months?)\b/gi)) {
    const start = Math.max(0, m.index - 180);
    const end = Math.min(fullText.length, m.index + 220);
    const chunk = fullText.slice(start, end).trim();
    if (!/(warrant|manufactur|defect|period|cover|radial|bias|passenger|car|suv|two[\s-]?wheeler|scooter|motorcycle|truck|lcv|scv|commercial|e[\s-]?rickshaw|ult|farm|otr)/i.test(chunk)) {
      continue;
    }
    // Skip pure road-hazard / goodwill / registration-bonus snippets that aren't standard manufacturing warranty.
    if (/(unconditional|road[\s-]?hazard|accidental|goodwill|registration|additional\s+6\s+months)/i.test(chunk) && !/(standard|manufactur|defect)/i.test(chunk)) {
      continue;
    }
    const sig = chunk.slice(0, 72).toLowerCase();
    if (seen.has(sig)) continue;
    seen.add(sig);
    hits.push(chunk);
    if (hits.join('\n---\n').length >= maxChars) break;
  }
  return hits.length ? hits.join('\n---\n').slice(0, maxChars) : fullText.slice(0, maxChars);
}

function clampYears(val) {
  if (val === null || val === undefined || val === '') return null;
  const n = Math.round(Number(val));
  return Number.isFinite(n) && n >= 1 && n <= 15 ? n : null;
}

const DIFF_LABELS = { car: 'Car', bike: 'Bike', commercial: 'CV' };

async function callGroq(groqApiKey, brand, excerpt, { useJsonFormat = true, attempt = 0 } = {}) {
  const note = BRAND_NOTES[brand] ? `\n${BRAND_NOTES[brand]}` : '';
  const body = {
    model: GROQ_TEXT_MODEL,
    temperature: 0,
    max_tokens: 1400,
    messages: [
      {
        role: 'system',
        content: [
          'You extract ONLY standard manufacturing-defect tyre warranty durations in YEARS from official OEM India policy text.',
          'Ignore unconditional/road-hazard/accidental damage warranties, extended registration bonuses, tube-only warranties, and shorter "from date of purchase" alternatives (use the full manufacturing-defect duration in years).',
          'CRITICAL: If a category (car, suv, bike, commercial) is NOT explicitly named in the excerpts, return null for that key. NEVER copy the passenger car number to bike, suv, or commercial.',
          'Return strictly JSON with keys: car, suv, bike, commercial, evidence. Use integers or null. "evidence" MUST be an exact verbatim sentence or table line copied word-for-word from the excerpts (under 200 characters, never paraphrased, never an object).',
        ].join(' '),
      },
      {
        role: 'user',
        content: `Brand: ${brand}${note}\nExcerpts:\n${excerpt}`,
      },
    ],
  };
  if (useJsonFormat) body.response_format = { type: 'json_object' };
  const res = await fetch(GROQ_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${groqApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25000),
  });
  if (res.status === 400 && useJsonFormat) {
    return callGroq(groqApiKey, brand, excerpt, { useJsonFormat: false, attempt });
  }
  if (res.status === 429 && attempt < 2) {
    const retryAfter = Math.min(8, Math.max(2, Number(res.headers.get('retry-after')) || 3));
    await new Promise((r) => setTimeout(r, retryAfter * 1000));
    return callGroq(groqApiKey, brand, excerpt, { useJsonFormat, attempt: attempt + 1 });
  }
  return res;
}

function normalizeForMatch(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function computeDiffs(brand, current, suggested) {
  const diffs = [];
  const checks = [
    ['car', 'Car', current?.car],
    ['suv', 'SUV', current?.suv],
    ['bike', 'Bike', current?.bikeRadial ?? current?.bike],
    ['commercial', 'CV', current?.lcv ?? current?.commercial],
  ];
  for (const [k, label, rawPrev] of checks) {
    const next = suggested[k];
    const prev = Number(rawPrev);
    if (next === null || !Number.isFinite(prev) || next === prev) continue;
    // Apollo 2W has radial (5y) / bias (6y); MRF CV has LCV (4y) / truck (3y) / farm (6y).
    if (brand === 'Apollo' && k === 'bike' && (next === 5 || next === 6) && (prev === 5 || prev === 6)) {
      continue;
    }
    if (brand === 'MRF' && k === 'commercial' && [3, 4, 6].includes(next) && [3, 4, 6].includes(prev)) {
      continue;
    }
    diffs.push({ key: k, label, from: prev, to: next });
  }
  return diffs;
}

async function checkWithContextDev(brand, url, contextApiKey) {
  const note = BRAND_NOTES[brand] ? ` ${BRAND_NOTES[brand]}` : '';
  const res = await fetch(CONTEXT_SCRAPE_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${contextApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      url,
      formats: { json: true, markdown: true },
      jsonParams: {
        schema: WARRANTY_SCHEMA,
        instructions: `${SYSTEM_INSTRUCTIONS}${note}`,
      },
    }),
    signal: AbortSignal.timeout(75000),
  });
  if (!res.ok) {
    throw new Error(`Context.dev HTTP ${res.status}`);
  }
  const body = await res.json().catch(() => ({}));
  if (!body?.json?.success || !body?.json?.data) {
    throw new Error(body?.json?.message || 'Context.dev did not return structured JSON.');
  }
  const parsed = body.json.data;
  const md = String(body?.markdown?.data || body?.markdown || '');
  const evText = String(parsed.evidence || '').trim().slice(0, 220);
  const normEv = normalizeForMatch(evText);
  const normPage = normalizeForMatch(md);
  return {
    suggested: {
      car: clampYears(parsed.car),
      suv: clampYears(parsed.suv),
      bike: clampYears(parsed.bike),
      commercial: clampYears(parsed.commercial),
    },
    evidence: evText,
    evidenceVerified: normEv.length >= 12 && normPage.includes(normEv),
    providerUsed: 'context.dev',
  };
}

async function checkWithGroq(brand, url, groqApiKey) {
  const pageRes = await fetch(url, {
    headers: { 'User-Agent': UA, Accept: 'text/html,*/*' },
    redirect: 'follow',
    signal: AbortSignal.timeout(15000),
  });
  if (!pageRes.ok) throw new Error(`HTTP ${pageRes.status}`);
  const fullText = htmlToText(await pageRes.text());
  if (fullText.length < 150) {
    throw new Error('Page returned little readable text (likely JS-rendered).');
  }
  const excerpt = extractWarrantyExcerpts(fullText, 4000);
  const res = await callGroq(groqApiKey, brand, excerpt);
  if (!res.ok) throw new Error(`Groq HTTP ${res.status}`);
  const json = await res.json();
  const raw = String(json?.choices?.[0]?.message?.content || '').trim();
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('Groq did not return JSON.');
  const parsed = JSON.parse(match[0]);
  const rawEv = parsed.evidence;
  const evText = (
    rawEv && typeof rawEv === 'object'
      ? Object.values(rawEv).map(String).filter(Boolean).join('; ')
      : String(rawEv || '')
  ).trim().slice(0, 220);
  const normEv = normalizeForMatch(evText);
  const normPage = normalizeForMatch(fullText);
  return {
    suggested: {
      car: clampYears(parsed.car),
      suv: clampYears(parsed.suv),
      bike: clampYears(parsed.bike),
      commercial: clampYears(parsed.commercial),
    },
    evidence: evText,
    evidenceVerified: normEv.length >= 12 && normPage.includes(normEv),
    providerUsed: 'groq',
  };
}

/**
 * Checks one brand's official India warranty policy page using Context.dev
 * structured JSON (preferred) and/or Groq fallback. Never mutates the DB.
 */
async function checkOneBrand(brand, url, current, { contextApiKey, groqApiKey, provider = 'auto' }) {
  const base = {
    brand,
    url,
    current,
    suggested: null,
    diffs: [],
    changed: false,
    evidence: '',
    evidenceVerified: false,
    providerUsed: null,
    error: null,
  };
  const tryContext = (provider === 'context' || provider === 'auto') && Boolean(contextApiKey);
  const tryGroq = (provider === 'groq' || provider === 'auto') && Boolean(groqApiKey);

  if (!tryContext && !tryGroq) {
    base.error = provider === 'context'
      ? 'Set CONTEXT_DEV_API_KEY in the server environment first.'
      : provider === 'groq'
        ? 'Set GROQ_API_KEY in the server environment first.'
        : 'Set CONTEXT_DEV_API_KEY or GROQ_API_KEY in the server environment first.';
    return base;
  }

  let lastErr = null;
  if (tryContext) {
    try {
      const out = await checkWithContextDev(brand, url, contextApiKey);
      const diffs = computeDiffs(brand, current, out.suggested);
      return { ...base, ...out, diffs, changed: diffs.length > 0 };
    } catch (err) {
      lastErr = err;
    }
  }
  if (tryGroq) {
    try {
      const out = await checkWithGroq(brand, url, groqApiKey);
      const diffs = computeDiffs(brand, current, out.suggested);
      return { ...base, ...out, diffs, changed: diffs.length > 0 };
    } catch (err) {
      lastErr = err;
    }
  }
  base.error = String(lastErr?.message || lastErr || 'Warranty check failed.').slice(0, 160);
  return base;
}

export async function checkAllWarrantyPolicies({ brands, urls, policies, contextApiKey = '', groqApiKey = '', provider = 'auto' }) {
  const ctxKey = String(contextApiKey || env.contextDevApiKey || '').trim();
  const grqKey = String(groqApiKey || env.groqApiKey || '').trim();
  if (!ctxKey && !grqKey) {
    throw new Error('Set CONTEXT_DEV_API_KEY or GROQ_API_KEY in the server environment first.');
  }
  const results = [];
  for (const brand of brands) {
    results.push(await checkOneBrand(brand, urls[brand], policies[brand] || {}, {
      contextApiKey: ctxKey,
      groqApiKey: grqKey,
      provider,
    }));
  }
  return results;
}
