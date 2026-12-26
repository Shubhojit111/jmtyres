import {
  UA,
  slugify,
  normalizeSize,
  makeItem,
  categoryForVehicle,
  fallbackImage,
  getWarrantyYears,
} from './fetchers.mjs';

const BS_DASHLOC_COMPANY_API =
  'https://weblocationapi.dashloc.com/v1/products-by-company/ff637daa-d57c-4c0e-adc8-dbd61826b3db/';
const BS_TYRESHOP_DEALER_PRODUCTS_URL =
  'https://tyreshop.bridgestone.co.in/near-me/mumbai/mulund-west/bridgestone-select-prince-tyres-in-mulund-west-mumbai--1Zv0tj/products/';

function tyreShopProductSlug(productName) {
  return String(productName || '')
    .toLowerCase()
    .replace(/\b(\d{3})\s*\/\s*(\d{2})\s*r\s*(\d{2})\b/gi, '$1$2-r$3')
    .replace(/\b(\d{3})\s+(\d{2})\s+r\s*(\d{2})\b/gi, '$1$2-r$3')
    .replace(/([a-z])\/([a-z])/gi, '$1$2')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function parseJsonSafe(raw, fallback) {
  if (typeof raw !== 'string') return raw ?? fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function attrsMap(rawAttrs) {
  const arr = parseJsonSafe(rawAttrs, []);
  const map = new Map();
  if (!Array.isArray(arr)) return map;
  for (const row of arr) {
    const k = String(row?.label || '').trim().toLowerCase();
    const v = row?.value;
    if (!k) continue;
    if (typeof v === 'string' && v.trim()) map.set(k, v.trim());
  }
  return map;
}

/**
 * Bridgestone India fetcher via Dashloc's company-wide catalogue API.
 * Returns ~214 unique products across 9 pages with real PSR0D* OEM SKUs,
 * structured specs, CloudFront cutouts, and official product URLs.
 * No prices are published here — all rows stay price_source: "contact".
 *
 * (Legacy pdf-parse + vision fallback archived at backups/bridgestone.before-dashloc.js.)
 */
export async function fetchBridgestone() {
  const all = [];
  const seen = new Set();
  let offset = 0;
  let total = Infinity;
  const pageSize = 25;

  while (offset < total && offset < 2000) {
    const url = `${BS_DASHLOC_COMPANY_API}?limit=${pageSize}&offset=${offset}&sortby=text-ascending`;
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, Accept: 'application/json' },
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) throw new Error(`Bridgestone Dashloc HTTP ${res.status}`);
    const json = await res.json();
    const data = json?.data || {};
    const rows = Array.isArray(data.data) ? data.data : [];
    total = Number(data.total || 0);
    if (!rows.length) break;
    for (const row of rows) {
      const pid = String(row?.product_id || '').trim();
      if (!pid || seen.has(pid)) continue;
      seen.add(pid);
      all.push(row);
    }
    offset += pageSize;
  }

  // Require at least 90% of reported total before trusting pagination coverage.
  if (!all.length || (total > 0 && all.length < Math.floor(total * 0.9))) {
    throw new Error(`Bridgestone Dashloc incomplete: fetched ${all.length} of ${total}`);
  }

  const out = [];
  for (const row of all) {
    const attrs = attrsMap(row.product_attributes);
    const images = parseJsonSafe(row.product_images, []);
    const imgUrl = Array.isArray(images)
      ? String(images.find((u) => typeof u === 'string' && /^https:\/\//i.test(u)) || '')
      : '';
    const extId = String(row.product_external_id || '').trim();
    const rawName = String(row.product_name || '').trim();
    const sizeRaw = attrs.get('tyre_size') || rawName;
    const size = normalizeSize(
      String(sizeRaw).replace(/(\d{3})\s+(\d{2})\s+(R\d{2})/i, '$1/$2$3'),
    );
    const loadIndex = attrs.get('load index') || '';
    const speedRating = attrs.get('speed rating') || '';
    const features = attrs.get('features and benefits') || '';
    const isSuv = /\b(dueler|alenza|a\/t|all[\s-]?terrain|h\/t|m\/t|suv|4x4)\b/i.test(rawName);
    const vt = isSuv ? 'suv' : 'car';
    const cleanName = rawName.replace(/\s+Tubeless\s+Tyre$/i, '').trim();
    const fullName = /^Bridgestone\b/i.test(cleanName)
      ? cleanName
      : `Bridgestone ${cleanName}`.replace(/\s+/g, ' ').trim();
    const skuPart = extId ? slugify(extId) : slugify(row.product_id || `${cleanName}-${size}`);
    const descParts = [row.product_short_desc, features].filter(Boolean).join(' — ');
    const specTag = [loadIndex, speedRating].filter(Boolean).join('');

    out.push(
      makeItem({
        id: `oem-bs-${skuPart}`,
        slug: `bridgestone-${slugify(cleanName)}-${slugify(extId || size)}`,
        name: fullName,
        brand: 'Bridgestone',
        vehicle_type: vt,
        category: categoryForVehicle(vt),
        tyre_size: specTag ? `${size} ${specTag}`.trim() : size,
        tubeless: /tube[\s-]?type/i.test(rawName) ? 0 : 1,
        price_inr: 0,
        mrp_inr: 0,
        warranty_years: getWarrantyYears('Bridgestone', vt),
        description: descParts || `${fullName} — official Bridgestone India catalogue.`,
        image_url: imgUrl || fallbackImage(vt),
        oem_sku: extId || skuPart,
        product_source_url: row.product_id
          ? `${BS_TYRESHOP_DEALER_PRODUCTS_URL}${tyreShopProductSlug(rawName)}--${String(row.product_id).trim()}`
          : null,
        source_url:
          String(row.product_product_url || '').trim() ||
          'https://www.bridgestone.co.in/en/passenger-tyres',
        price_source: 'contact',
      }),
    );
  }
  return out;
}
