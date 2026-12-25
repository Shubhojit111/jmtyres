import * as XLSX from 'xlsx';
import { products } from '../../models/ProductModel.js';
import { sizeKey } from './fetchers.mjs';

const ALIASES = {
  brand: ['brand', 'make', 'manufacturer'],
  pattern: ['pattern', 'model', 'tyrepattern', 'series', 'name', 'productname'],
  size: ['size', 'tyresize', 'dimension', 'dimensions'],
  type: ['type', 'tyretype', 'construction', 'tltt', 'tubetype'],
  code: ['productcode', 'code', 'sku', 'oemsku', 'itemcode', 'artno'],
  price: [
    'recommendedconsumerpriceincludinggst',
    'recommendedconsumerprice',
    'consumerprice',
    'sellingprice',
    'price',
    'priceinr',
    'dealerprice',
    'rate',
    'amount',
  ],
  mrp: ['mrpincludinggst', 'mrp', 'mrpinr', 'listprice', 'oemmrp'],
  effectiveFrom: ['effectivefrom', 'effectivedate', 'date', 'wef'],
};

const cleanKey = (k) => String(k || '').toLowerCase().replace(/[^a-z0-9]/g, '');

function pick(row, field) {
  const aliases = ALIASES[field] || [field];
  for (const alias of aliases) {
    for (const [rawKey, value] of Object.entries(row)) {
      if (cleanKey(rawKey) === alias && value !== '' && value != null) return value;
    }
  }
  return '';
}

function parsePrice(val) {
  const n = Number(String(val ?? '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
}

function parseSizeParts(rawSize) {
  const s = String(rawSize || '').toUpperCase().replace(/\s+/g, ' ').trim();
  const metric = s.match(/(\d{2,3})\s*[\/\s]\s*(\d{2,3})\s*(?:Z?R|D|-)?\s*(\d{1,2})/i);
  const loadSpeed = s.match(/\b(\d{2,3})\s*([A-Z]{1,2})\b\s*(?:\(\d+P\))?$/i);
  const baseSize = metric ? `${metric[1]}/${metric[2]}R${metric[3]}` : s;
  return {
    baseSize,
    baseKey: sizeKey(baseSize),
    width: metric ? Number(metric[1]) : 0,
    aspectRatio: metric ? Number(metric[2]) : 0,
    rimDiameter: metric ? Number(metric[3]) : 0,
    loadIndex: loadSpeed ? loadSpeed[1].replace(/^0+/, '') || loadSpeed[1] : '',
    speedRating: loadSpeed ? loadSpeed[2].toUpperCase() : '',
  };
}

function normalizePattern(raw) {
  return String(raw || '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, '') // drop "(Enliten)"
    .replace(/all\s*-?\s*terrain/g, 'at')
    .replace(/[^a-z0-9]+/g, '');
}

export function buildUnpricedExportBuffer(rows = [], sheetName = 'Exported SKUs') {
  const sheetRows = rows.map((d) => ({
    Brand: d.brand || '',
    Pattern: d.name || '',
    Size: d.tyre?.size || '',
    Type: /tube\s*type|\btt\b/i.test(d.tyre?.type || d.name || '') ? 'TT' : 'TL',
    'Product Code': d.oemSku || d.sku || '',
    'Image URL': d.images?.[0]?.url || '',
    'Image Issue': d.imageBroken
      ? `Broken (HTTP ${d.imageStatus ?? '?'})`
      : d.imagePlaceholder
        ? 'Placeholder'
        : !(d.images?.[0]?.url)
          ? 'Missing'
          : 'OK',
    'Recommended Consumer Price': d.pricePaise >= 100 ? Math.round(d.pricePaise / 100) : '',
    MRP: d.mrpPaise >= 100 ? Math.round(d.mrpPaise / 100) : '',
    'Effective From': '',
    'Source URL': d.sourceUrl || '',
  }));
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(
    sheetRows.length
      ? sheetRows
      : [
          {
            Brand: '',
            Pattern: '',
            Size: '',
            Type: '',
            'Product Code': '',
            'Image URL': '',
            'Image Issue': '',
            'Recommended Consumer Price': '',
            MRP: '',
            'Effective From': '',
            'Source URL': '',
          },
        ],
  );
  ws['!cols'] = [
    { wch: 15 },
    { wch: 36 },
    { wch: 16 },
    { wch: 7 },
    { wch: 24 },
    { wch: 44 },
    { wch: 15 },
    { wch: 24 },
    { wch: 12 },
    { wch: 15 },
    { wch: 44 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, String(sheetName).slice(0, 31));
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}

export function buildTemplateBuffer() {
  const sample = [
    {
      Brand: 'Bridgestone',
      Pattern: 'Turanza 6i',
      Size: '205 55 R16 91W',
      Type: 'TL',
      'Product Code': 'PSR0D874',
      'Recommended Consumer Price': 10450,
      MRP: 11417,
      'Effective From': '2026-02-21',
    },
    {
      Brand: 'Bridgestone',
      Pattern: 'Dueler A/T002',
      Size: '215 75 R15 100T',
      Type: 'TL',
      'Product Code': 'PSR0D860',
      'Recommended Consumer Price': 8050,
      MRP: 8824,
      'Effective From': '2026-02-21',
    },
    {
      Brand: 'Bridgestone',
      Pattern: 'Sturdo',
      Size: '185 65 R15 88H',
      Type: 'TL',
      'Product Code': '',
      'Recommended Consumer Price': 6200,
      MRP: 6750,
      'Effective From': '2026-02-21',
    },
  ];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sample);
  XLSX.utils.book_append_sheet(wb, ws, 'Price List');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}

export async function importPriceSheet(db, buffer, { defaultBrand = '', priceListRef = '', effectiveFrom = '', dryRun = false } = {}) {
  const workbook = XLSX.read(buffer, { type: 'buffer' });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!sheet) throw new Error('The spreadsheet has no sheets.');
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: '', raw: false });
  if (!rows.length) throw new Error('The spreadsheet has no data rows.');
  if (rows.length > 2000) throw new Error('Import at most 2,000 rows per file.');

  // Load candidate products once for fast in-memory matching.
  const query = defaultBrand ? { brand: { $regex: `^${defaultBrand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } } : {};
  const existing = await products(db)
    .find(query, { projection: { _id: 1, sku: 1, oemSku: 1, brand: 1, name: 1, tyre: 1, pricePaise: 1, mrpPaise: 1 } })
    .toArray();

  const bySku = new Map();
  const byBrandSize = new Map();
  for (const p of existing) {
    if (p.sku) bySku.set(String(p.sku).toLowerCase(), p);
    if (p.oemSku) bySku.set(String(p.oemSku).toLowerCase(), p);
    const bk = `${String(p.brand || '').toLowerCase()}|${sizeKey(p.tyre?.size || '')}`;
    if (!byBrandSize.has(bk)) byBrandSize.set(bk, []);
    byBrandSize.get(bk).push(p);
  }

  let matched = 0;
  let updated = 0;
  const unmatched = [];
  const ops = [];
  const now = new Date();
  const preview = [];

  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    const rowNo = i + 2;
    const brand = String(pick(row, 'brand') || defaultBrand).trim();
    const pattern = String(pick(row, 'pattern')).trim();
    const rawSize = String(pick(row, 'size')).trim();
    const rawType = String(pick(row, 'type')).trim().toUpperCase();
    const code = String(pick(row, 'code')).trim();
    const priceInr = parsePrice(pick(row, 'price'));
    const mrpInr = parsePrice(pick(row, 'mrp')) || priceInr;
    const eff = String(pick(row, 'effectiveFrom') || effectiveFrom).trim();

    if (!priceInr && !mrpInr) {
      unmatched.push({ row: rowNo, label: `${brand} ${pattern} ${rawSize}`.trim(), reason: 'Missing price' });
      continue;
    }

    const parts = parseSizeParts(rawSize);
    let hit = null;

    // 1. Exact SKU / Product Code match
    if (code && bySku.has(code.toLowerCase())) {
      hit = bySku.get(code.toLowerCase());
    }

    // 2. Brand + Size + Pattern match
    if (!hit && brand && parts.baseKey) {
      const candidates = byBrandSize.get(`${brand.toLowerCase()}|${parts.baseKey}`) || [];
      if (candidates.length === 1 && !pattern) {
        hit = candidates[0];
      } else if (candidates.length) {
        const np = normalizePattern(pattern);
        hit =
          candidates.find((c) => {
            const cn = normalizePattern(c.name);
            return np && (cn.includes(np) || np.includes(normalizePattern(c.name.replace(c.brand, '').replace(c.tyre?.size || '', ''))));
          }) || null;
        if (!hit && candidates.length === 1) {
          hit = candidates[0];
        }
      }
    }

    if (!hit) {
      unmatched.push({ row: rowNo, label: `${brand} ${pattern} ${rawSize} ${code}`.trim(), reason: 'No matching SKU in catalogue' });
      continue;
    }

    matched += 1;
    const pricePaise = Math.round((priceInr || mrpInr) * 100);
    const mrpPaise = Math.round(Math.max(mrpInr || priceInr, priceInr || mrpInr) * 100);
    const setFields = {
      pricePaise,
      mrpPaise,
      contactOnly: false,
      priceLocked: true,
      updatedAt: now,
    };
    if (code) setFields.oemSku = code;
    if (priceListRef) setFields.priceListRef = priceListRef;
    if (eff) setFields.priceEffectiveFrom = eff;
    if (parts.loadIndex) setFields['tyre.loadIndex'] = parts.loadIndex;
    if (parts.speedRating) setFields['tyre.speedRating'] = parts.speedRating;
    if (rawType === 'TL') setFields['tyre.type'] = 'Tubeless';
    if (rawType === 'TT') setFields['tyre.type'] = 'Tube-Type';

    if (preview.length < 15) {
      preview.push({
        sku: hit.sku,
        name: hit.name,
        oldPriceRs: (hit.pricePaise || 0) / 100,
        newPriceRs: pricePaise / 100,
        mrpRs: mrpPaise / 100,
      });
    }

    ops.push({
      updateOne: {
        filter: { _id: hit._id },
        update: { $set: setFields },
      },
    });
  }

  if (!dryRun && ops.length) {
    for (let i = 0; i < ops.length; i += 100) {
      const res = await products(db).bulkWrite(ops.slice(i, i + 100), { ordered: false });
      updated += res.modifiedCount || res.matchedCount || 0;
    }
  }

  return {
    totalRows: rows.length,
    matched,
    updated: dryRun ? 0 : updated,
    unmatchedCount: unmatched.length,
    unmatched: unmatched.slice(0, 30),
    preview,
    dryRun,
  };
}
