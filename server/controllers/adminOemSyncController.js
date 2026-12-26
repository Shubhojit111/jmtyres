import crypto from 'node:crypto';
import sharp from 'sharp';
import { getDb } from '../config/db.js';
import { auditLogs } from '../models/AuditLogModel.js';
import { products } from '../models/ProductModel.js';
import { send } from '../utils/http.js';
import { ApiError } from '../utils/validation.js';
import {
  OEM_BRANDS,
  getSyncOverview,
  getActiveBrands,
  getRawGroqKey,
  getRawContextKey,
  getSettings,
  startBrandSyncInBackground,
  resolveAlert,
  updateSettings,
  updateWarrantyPolicies,
  warrantyRunsCol,
} from '../services/oemSync/syncService.js';
import { checkAllWarrantyPolicies } from '../services/oemSync/warrantyChecker.js';
import { buildTemplateBuffer, buildUnpricedExportBuffer, importPriceSheet } from '../services/oemSync/priceSheetService.js';

export async function overview(_req, res) {
  const db = await getDb();
  send(res, await getSyncOverview(db));
}

export async function run(req, res) {
  const brand = String(req.body?.brand || '').trim();
  const db = await getDb();
  if (brand === 'all') {
    const settings = await getSettings(db);
    const disabled = new Set(settings.disabledBrands || []);
    const targets = OEM_BRANDS.filter((b) => !disabled.has(b));
    const queued = [];
    for (const b of targets) {
      if (startBrandSyncInBackground(db, b, targets.length)) queued.push(b);
    }
    await auditLogs(db).insertOne({ type: 'oem_sync_all', actorId: req.actor?._id || null, createdAt: new Date() });
    send(res, { ok: true, started: true, queued, activeBrands: getActiveBrands() }, 202);
    return;
  }
  if (!OEM_BRANDS.includes(brand)) {
    throw new ApiError(400, `Unsupported brand "${brand}".`);
  }
  const started = startBrandSyncInBackground(db, brand);
  await auditLogs(db).insertOne({ type: 'oem_sync_brand', brand, actorId: req.actor?._id || null, createdAt: new Date() });
  send(res, { ok: true, started, brand, activeBrands: getActiveBrands() }, 202);
}

export async function patchSettings(req, res) {
  const db = await getDb();
  const settings = await updateSettings(db, req.body || {});
  await auditLogs(db).insertOne({ type: 'oem_sync_settings', actorId: req.actor?._id || null, createdAt: new Date() });
  send(res, { ok: true, settings });
}

export async function patchAlert(req, res) {
  const db = await getDb();
  const id = req.params.id || req.body?.id;
  const resolveAll = Boolean(req.body?.resolveAll);
  send(res, await resolveAlert(db, { id, resolveAll }));
}

export async function patchWarranty(req, res) {
  const db = await getDb();
  const policies = req.body?.policies || {};
  const applyNow = req.body?.applyNow !== false;
  const result = await updateWarrantyPolicies(db, policies, applyNow);
  await auditLogs(db).insertOne({
    type: 'oem_warranty_update',
    updatedCount: result.updatedCount,
    actorId: req.actor?._id || null,
    createdAt: new Date(),
  });
  send(res, { ok: true, ...result });
}

const MISSING_IMAGE_EXPR = {
  $or: [
    { $eq: [{ $size: { $ifNull: ['$images', []] } }, 0] },
    { $in: [{ $ifNull: [{ $arrayElemAt: ['$images.url', 0] }, ''] }, ['', null]] },
  ],
};

function serializeReviewItem(d) {
  return {
    id: String(d._id),
    sku: d.sku,
    oemSku: d.oemSku || '',
    slug: d.slug,
    name: d.name,
    brand: d.brand,
    category: d.category,
    description: d.description || '',
    size: d.tyre?.size || '',
    tyre: {
      size: d.tyre?.size || '',
      width: d.tyre?.width ?? '',
      aspectRatio: d.tyre?.aspectRatio ?? '',
      rimDiameter: d.tyre?.rimDiameter ?? '',
      loadIndex: d.tyre?.loadIndex || '',
      speedRating: d.tyre?.speedRating || '',
      type: d.tyre?.type || 'Tubeless',
    },
    pricePaise: d.pricePaise || 0,
    mrpPaise: d.mrpPaise || 0,
    stockQty: d.stockQty ?? 0,
    contactOnly: Boolean(d.contactOnly || (d.pricePaise || 0) < 100),
    priceLocked: Boolean(d.priceLocked),
    active: d.active !== false,
    featured: Boolean(d.featured),
    warrantyYears: d.warrantyYears ?? null,
    imageUrl: d.images?.[0]?.url || '',
    images: Array.isArray(d.images) ? d.images.map((im) => ({ url: im.url || '', alt: im.alt || '' })) : [],
    imageBroken: Boolean(d.imageBroken),
    imagePlaceholder: Boolean(d.imagePlaceholder),
    imagePlaceholderReason: d.imagePlaceholderReason || null,
    imageStatus: d.imageStatus ?? null,
    oemDiscontinued: Boolean(d.oemDiscontinued),
    oemDiscontinuedAt: d.oemDiscontinuedAt || null,
    sourceUrl: d.sourceUrl || '',
    productSourceUrl: d.oemProductSourceUrl || '',
  };
}

export async function reviewCatalog(req, res) {
  const db = await getDb();
  const brand = String(req.query?.brand || '').trim();
  const filter = String(req.query?.filter || 'all').trim();
  const q = String(req.query?.q || '').trim().slice(0, 80);
  const skip = Math.max(0, Number(req.query?.skip) || 0);
  const limit = Math.min(120, Math.max(12, Number(req.query?.limit) || 60));

  const baseMatch = { sourceType: 'oem_sync' };
  if (brand && OEM_BRANDS.includes(brand)) baseMatch.brand = brand;

  const query = { ...baseMatch };
  if (filter === 'missing_image') {
    query.$expr = MISSING_IMAGE_EXPR;
  } else if (filter === 'broken') {
    query.imageBroken = true;
  } else if (filter === 'placeholder') {
    query.imagePlaceholder = true;
  } else if (filter === 'discontinued') {
    query.oemDiscontinued = true;
  } else if (filter === 'unpriced') {
    query.$or = [{ contactOnly: true }, { pricePaise: { $lt: 100 } }];
  } else if (filter === 'locked') {
    query.priceLocked = true;
  }
  if (q) {
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const searchClause = { $or: [{ name: rx }, { sku: rx }, { 'tyre.size': rx }] };
    if (query.$or) {
      query.$and = [{ $or: query.$or }, searchClause];
      delete query.$or;
    } else {
      query.$or = searchClause.$or;
    }
  }

  const col = products(db);
  const [total, missingImages, unpriced, brokenImages, placeholderImages, discontinuedCount, checkedCount, docs] = await Promise.all([
    col.countDocuments(query),
    col.countDocuments({
      ...baseMatch,
      $expr: MISSING_IMAGE_EXPR,
    }),
    col.countDocuments({
      ...baseMatch,
      $or: [{ contactOnly: true }, { pricePaise: { $lt: 100 } }],
    }),
    col.countDocuments({ ...baseMatch, imageBroken: true }),
    col.countDocuments({ ...baseMatch, imagePlaceholder: true }),
    col.countDocuments({ ...baseMatch, oemDiscontinued: true }),
    col.countDocuments({ ...baseMatch, imageCheckedAt: { $exists: true, $ne: null } }),
    col
      .find(query, {
        projection: {
          _id: 1,
          sku: 1,
          oemSku: 1,
          slug: 1,
          name: 1,
          brand: 1,
          category: 1,
          description: 1,
          tyre: 1,
          pricePaise: 1,
          mrpPaise: 1,
          stockQty: 1,
          contactOnly: 1,
          priceLocked: 1,
          active: 1,
          featured: 1,
          warrantyYears: 1,
          images: 1,
          imageBroken: 1,
          imagePlaceholder: 1,
          imagePlaceholderReason: 1,
          imageStatus: 1,
          oemDiscontinued: 1,
          oemDiscontinuedAt: 1,
          sourceUrl: 1,
          oemProductSourceUrl: 1,
        },
      })
      .sort({ brand: 1, name: 1 })
      .skip(skip)
      .limit(limit)
      .toArray(),
  ]);

  send(res, {
    total,
    missingImages,
    unpriced,
    brokenImages,
    placeholderImages,
    discontinuedCount,
    imageChecked: checkedCount > 0,
    skip,
    limit,
    items: docs.map(serializeReviewItem),
  });
}

const PLACEHOLDER_URL_RX = /placeholder|default[-_]?(?:tyre|tire|img|image)|no[-_]?(?:img|image)|not[-_]?available|unavailable|dummy|coming[-_]?soon|missing|blank|sample/i;

/**
 * Color-independent placeholder detector (catches grey, black, or colored flat
 * icons, "no image" cards, solid boxes, tiny stubs, and extreme banner strips).
 */
async function isFlatPlaceholderBuffer(buf) {
  try {
    const meta = await sharp(buf).metadata();
    const w = meta.width || 0;
    const h = meta.height || 0;
    if (w > 0 && h > 0) {
      const aspect = w / h;
      if (w < 80 || h < 80 || aspect > 3.5 || aspect < 0.28) return true;
    }

    const { data, info } = await sharp(buf)
      .resize(64, 64, { fit: 'inside' })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const counts = new Map();
    let fg = 0;
    let flatNeighbors = 0;
    let neighborPairs = 0;
    const isBg = (i) =>
      data[i + 3] < 200 || (data[i] > 240 && data[i + 1] > 240 && data[i + 2] > 240);

    for (let y = 0; y < info.height; y += 1) {
      for (let x = 0; x < info.width; x += 1) {
        const i = (y * info.width + x) * 4;
        if (isBg(i)) continue;
        fg += 1;
        const key = `${data[i] >> 3},${data[i + 1] >> 3},${data[i + 2] >> 3}`;
        counts.set(key, (counts.get(key) || 0) + 1);
        if (x + 1 < info.width) {
          const j = i + 4;
          if (!isBg(j)) {
            neighborPairs += 1;
            const diff =
              Math.abs(data[i] - data[j]) +
              Math.abs(data[i + 1] - data[j + 1]) +
              Math.abs(data[i + 2] - data[j + 2]);
            if (diff <= 6) flatNeighbors += 1;
          }
        }
      }
    }
    // Nearly empty / all-white / all-transparent canvas
    if (fg < 40) return true;
    const top2 = [...counts.values()].sort((a, b) => b - a).slice(0, 2).reduce((s, v) => s + v, 0);
    const top2Pct = (top2 / fg) * 100;
    const flatPct = neighborPairs ? (flatNeighbors / neighborPairs) * 100 : 0;
    return counts.size <= 16 || top2Pct >= 40 || flatPct >= 35;
  } catch {
    return false;
  }
}

let imageScanState = {
  running: false,
  phase: 'idle',
  done: 0,
  total: 0,
  brokenCount: 0,
  placeholderCount: 0,
  finishedAt: null,
  error: null,
};

export function getImageCheckStatus(_req, res) {
  send(res, imageScanState);
}

async function readImageProbe(body, maxBytes = 1200 * 1024) {
  if (!body) return { bytes: Buffer.alloc(0), complete: true };
  if (!body.getReader) return { bytes: null, complete: false };
  const reader = body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel().catch(() => {});
        return { bytes: null, complete: false };
      }
      chunks.push(Buffer.from(value));
    }
    return { bytes: Buffer.concat(chunks, size), complete: true };
  } catch {
    await reader.cancel().catch(() => {});
    return { bytes: null, complete: false };
  } finally {
    reader.releaseLock?.();
  }
}

function validateImagePayload(bytes, contentType = '') {
  if (!bytes?.byteLength) return false;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const ascii = (start, length) => String.fromCharCode(...bytes.subarray(start, start + length));
  const starts = (...signature) => signature.every((byte, index) => bytes[index] === byte);

  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) {
    if (bytes.byteLength < 45 || view.getUint32(8) !== 13 || ascii(12, 4) !== 'IHDR') return false;
    if (!view.getUint32(16) || !view.getUint32(20)) return false;
    let offset = 8;
    while (offset + 12 <= bytes.byteLength) {
      const length = view.getUint32(offset);
      if (offset + 12 + length > bytes.byteLength) return false;
      const type = ascii(offset + 4, 4);
      if (type === 'IEND') return length === 0;
      offset += 12 + length;
    }
    return false;
  }

  if (starts(0xff, 0xd8, 0xff)) {
    if (bytes.byteLength < 8) return false;
    for (let i = bytes.byteLength - 2; i >= Math.max(2, bytes.byteLength - 32); i -= 1) {
      if (bytes[i] === 0xff && bytes[i + 1] === 0xd9) return true;
    }
    return false;
  }

  const gifHeader = ascii(0, 6);
  if (gifHeader === 'GIF87a' || gifHeader === 'GIF89a') {
    return bytes.byteLength >= 14 && view.getUint16(6, true) > 0 && view.getUint16(8, true) > 0 && bytes[bytes.byteLength - 1] === 0x3b;
  }

  if (ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP') {
    return bytes.byteLength >= 20 && view.getUint32(4, true) >= 12 && view.getUint32(4, true) <= bytes.byteLength - 8;
  }

  if (ascii(4, 4) === 'ftyp') {
    const brands = [ascii(8, 4)];
    for (let offset = 16; offset + 4 <= bytes.byteLength; offset += 4) brands.push(ascii(offset, 4));
    if (brands.some((brand) => brand === 'avif' || brand === 'avis')) {
      return bytes.byteLength >= 16 && view.getUint32(0) <= bytes.byteLength;
    }
  }

  const mime = String(contentType).split(';', 1)[0].trim().toLowerCase();
  if (mime === 'image/svg+xml') {
    const text = new TextDecoder().decode(bytes);
    return /<svg(?:\s|>)/i.test(text) && (/<\/svg\s*>/i.test(text) || /<svg\b[^>]*\/>/i.test(text));
  }
  if (['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp', 'image/avif'].includes(mime)) return false;
  return null;
}

export async function checkReviewImages(req, res) {
  if (imageScanState.running) {
    send(res, { ok: true, started: false, ...imageScanState }, 202);
    return;
  }
  const db = await getDb();
  const brand = String(req.body?.brand || '').trim();
  const mode = req.body?.mode === 'deep' ? 'deep' : 'fast';
  const baseMatch = { sourceType: 'oem_sync' };
  if (brand && OEM_BRANDS.includes(brand)) baseMatch.brand = brand;

  const col = products(db);
  // Earlier checker versions treated transport failures and CDN throttling as
  // broken URLs. Clear those legacy server-only flags before rechecking, but
  // retain failures actually observed by the browser.
  const inconclusiveStatuses = [0, 403, 429, ...Array.from({ length: 100 }, (_, i) => 500 + i)];
  await col.updateMany(
    {
      ...baseMatch,
      imageBroken: true,
      imageFailureSource: { $ne: 'browser' },
      imageStatus: { $in: inconclusiveStatuses },
    },
    { $set: { imageBroken: false, imageFailureSource: 'server-rechecked' } },
  );
  const [rows, bannedDocs] = await Promise.all([
    col
      .find(baseMatch, {
        projection: { _id: 1, images: { $slice: 1 }, imagePlaceholderChecked: 1, imagePlaceholder: 1, imagePlaceholderReason: 1 },
      })
      .toArray(),
    db.collection('placeholder_hashes').find({}).toArray(),
  ]);
  const bannedUrls = new Set(bannedDocs.map((d) => d.url).filter(Boolean));
  const bannedHashes = new Set(bannedDocs.map((d) => d.sha256).filter(Boolean));

  const urlToIds = new Map();
  const urlCachedPlaceholder = new Map();
  for (const r of rows) {
    const url = r.images?.[0]?.url || '';
    if (!url) continue;
    if (!urlToIds.has(url)) urlToIds.set(url, []);
    urlToIds.get(url).push(r._id);
    if (r.imagePlaceholderChecked && !urlCachedPlaceholder.has(url)) {
      urlCachedPlaceholder.set(url, {
        placeholder: Boolean(r.imagePlaceholder),
        placeholderReason: r.imagePlaceholderReason || null,
      });
    }
  }

  const entries = [...urlToIds.entries()];
  imageScanState = {
    running: true,
    mode,
    phase: mode === 'deep' ? 'Icons' : 'URLs',
    done: 0,
    total: entries.length,
    brokenCount: 0,
    placeholderCount: 0,
    finishedAt: null,
    error: null,
  };

  // Run in background so Next.js's 30s rewrite proxy never times out (500/ECONNRESET).
  (async () => {
    try {
      const brokenIds = [];
      const placeholderIds = [];
      const metaMap = new Map();
      let idx = 0;

      // Pass 1: inspect the actual image payload, not only response headers.
      // Keep this Worker-safe: the deployed Worker cannot load native sharp.
      // Retry transport/read failures; oversized bodies remain inconclusive.
      const reachable = [];
      async function headWorker() {
        while (idx < entries.length) {
          const i = idx++;
          const [url, ids] = entries[i];
          let status = 0;
          let gotResponse = false;
          for (let attempt = 0; attempt < 2; attempt += 1) {
            try {
              const r = await fetch(url, {
                method: 'GET',
                signal: AbortSignal.timeout(10000),
                headers: { 'User-Agent': 'Mozilla/5.0' },
              });
              status = r.status;
              const ct = String(r.headers.get('content-type') || '').toLowerCase();
              const wrongContentType = r.ok && ct && !ct.startsWith('image/') && !ct.includes('octet-stream');
              gotResponse = true;
              if (wrongContentType) status = 415; // HTML/JSON served instead of an image
              else if (r.ok) {
                const probe = await readImageProbe(r.body);
                if (!probe.complete) {
                  gotResponse = false;
                  continue;
                } else {
                  const validImage = validateImagePayload(probe.bytes, ct);
                  if (validImage === false) status = 422;
                }
              } else {
                r.body?.cancel?.().catch(() => {});
              }
              break;
            } catch {
              status = 0;
              gotResponse = false;
            }
          }
          const urlHit = PLACEHOLDER_URL_RX.test(url);
          const banHit = bannedUrls.has(url);
          const definitiveBroken = gotResponse && [400, 404, 410, 415, 422].includes(status);
          const reachableImage = gotResponse && status < 400;
          const cached = urlCachedPlaceholder.get(url);
          const isFlagged = banHit || urlHit;
          const meta = {
            status,
            gotResponse,
            // null means inconclusive (timeout, 403, 429, or 5xx); do not
            // overwrite a known result or inflate the broken count.
            broken: definitiveBroken ? true : reachableImage ? false : null,
            placeholder: isFlagged ? true : (cached?.placeholder || false),
            placeholderReason: banHit ? 'blocklist' : urlHit ? 'filename' : (cached?.placeholderReason || null),
            placeholderChecked: isFlagged || Boolean(cached),
          };
          metaMap.set(url, meta);
          if (meta.broken === true) brokenIds.push(...ids);
          else if (meta.placeholder) placeholderIds.push(...ids);
          else if (reachableImage && !meta.placeholderChecked) reachable.push([url, ids]);
          imageScanState.done += 1;
          imageScanState.brokenCount = brokenIds.length;
          imageScanState.placeholderCount = placeholderIds.length;
        }
      }

      await Promise.all(Array.from({ length: 10 }, () => headWorker()));

      // Persist Pass 1 (reachability/broken URLs) immediately so UI never waits for Pass 2.
      const pass1At = new Date();
      const pass1Ops = [];
      for (const [url, ids] of entries) {
        const m = metaMap.get(url);
        const fields = {
          imagePlaceholder: m.placeholder,
          imagePlaceholderReason: m.placeholderReason,
          imagePlaceholderChecked: m.placeholderChecked,
          imageCheckedAt: pass1At,
        };
        if (m.broken !== null) {
          fields.imageBroken = m.broken;
          fields.imageFailureSource = 'server';
        }
        if (m.gotResponse) fields.imageStatus = m.status;
        pass1Ops.push({
          updateMany: {
            filter: {
              _id: { $in: ids },
              ...(m.broken === false ? { imageFailureSource: { $ne: 'browser' } } : {}),
            },
            update: { $set: fields },
          },
        });
      }
      for (let i = 0; i < pass1Ops.length; i += 100) {
        await col.bulkWrite(pass1Ops.slice(i, i + 100), { ordered: false });
      }

      // Deep mode additionally classifies placeholder artwork and hashed icons.
      if (mode === 'deep') {
        imageScanState.phase = 'Icons';
        imageScanState.done = 0;
        imageScanState.total = reachable.length;
        let pIdx = 0;
        async function pixelWorker() {
          while (pIdx < reachable.length) {
            const i = pIdx++;
            const [url, ids] = reachable[i];
            const meta = metaMap.get(url);
            try {
              const r = await fetch(url, {
                method: 'GET',
                signal: AbortSignal.timeout(8000),
                headers: { 'User-Agent': 'Mozilla/5.0' },
              });
              if (r.ok) {
                const probe = await readImageProbe(r.body);
                if (!probe.complete) {
                  r.body?.cancel?.().catch(() => {});
                  continue;
                }
                const buf = probe.bytes;
                if (validateImagePayload(buf, String(r.headers.get('content-type') || '')) === false) {
                  meta.broken = true;
                  meta.status = 422;
                  brokenIds.push(...ids);
                  imageScanState.brokenCount = brokenIds.length;
                  continue;
                }
                const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
                if (bannedHashes.has(sha256)) {
                  meta.placeholder = true;
                  meta.placeholderReason = 'blocklist';
                  placeholderIds.push(...ids);
                  imageScanState.placeholderCount = placeholderIds.length;
                } else {
                  try {
                    if (await isFlatPlaceholderBuffer(buf)) {
                      meta.placeholder = true;
                      meta.placeholderReason = 'flat_icon';
                      placeholderIds.push(...ids);
                      imageScanState.placeholderCount = placeholderIds.length;
                    }
                  } catch {
                    // Optional sharp placeholder detection is unavailable in Workers;
                    // payload validation above still handles broken image data.
                  }
                }
                meta.placeholderChecked = true;
              } else {
                r.body?.cancel?.().catch(() => {});
                meta.placeholderChecked = true;
              }
            } catch {
              // Skip pixel check cleanly on slow/throttled CDN without touching imageBroken.
            } finally {
              imageScanState.done += 1;
            }
          }
        }

        await Promise.all(Array.from({ length: 4 }, () => pixelWorker()));
        imageScanState.phase = 'Saving';

        const now = new Date();
        const ops = [];
        for (const [url, ids] of entries) {
          const m = metaMap.get(url);
          const fields = {
            imagePlaceholder: m.placeholder,
            imagePlaceholderReason: m.placeholderReason,
            imagePlaceholderChecked: m.placeholderChecked,
            imageCheckedAt: now,
          };
          if (m.broken !== null) {
            fields.imageBroken = m.broken;
            fields.imageFailureSource = 'server';
          }
          if (m.gotResponse) fields.imageStatus = m.status;
        ops.push({
          updateMany: {
            filter: {
              _id: { $in: ids },
              ...(m.broken === false ? { imageFailureSource: { $ne: 'browser' } } : {}),
            },
            update: { $set: fields },
          },
        });
        }
        for (let i = 0; i < ops.length; i += 100) {
          await col.bulkWrite(ops.slice(i, i + 100), { ordered: false });
        }
      }
      imageScanState.finishedAt = new Date().toISOString();
    } catch (err) {
      imageScanState.error = String(err?.message || err).slice(0, 160);
    } finally {
      imageScanState.running = false;
    }
  })();

  send(res, { ok: true, started: true, ...imageScanState }, 202);
}

export async function banPlaceholderImage(req, res) {
  const url = String(req.body?.url || '').trim();
  if (!url || (!/^https?:\/\//i.test(url) && !url.startsWith('/'))) {
    throw new ApiError(400, 'Provide a valid image URL to mark as placeholder.');
  }
  const db = await getDb();
  let sha256 = null;
  if (/^https?:\/\//i.test(url)) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(8000), headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (r.ok) {
        const buf = Buffer.from(await r.arrayBuffer());
        sha256 = crypto.createHash('sha256').update(buf).digest('hex');
      }
    } catch {
      // Still blocklist exact URL even if download fails.
    }
  }
  const now = new Date();
  await db.collection('placeholder_hashes').updateOne(
    { url },
    { $set: { url, sha256, createdAt: now, actorId: req.actor?._id || null } },
    { upsert: true },
  );
  const flagged = await products(db).updateMany(
    { sourceType: 'oem_sync', 'images.0.url': url },
    { $set: { imagePlaceholder: true, imagePlaceholderReason: 'blocklist', imagePlaceholderChecked: true, imageCheckedAt: now } },
  );
  send(res, { ok: true, url, sha256, flaggedCount: flagged.modifiedCount || 0 });
}

export async function exportUnpriced(req, res) {
  const db = await getDb();
  const brand = String(req.query?.brand || '').trim();
  const filter = String(req.query?.filter || 'unpriced').trim();
  const q = String(req.query?.q || '').trim().slice(0, 80);

  const query = { sourceType: 'oem_sync' };
  if (brand && OEM_BRANDS.includes(brand)) query.brand = brand;
  if (filter === 'missing_image') {
    query.$expr = MISSING_IMAGE_EXPR;
  } else if (filter === 'broken') {
    query.imageBroken = true;
  } else if (filter === 'placeholder') {
    query.imagePlaceholder = true;
  } else if (filter === 'discontinued') {
    query.oemDiscontinued = true;
  } else if (filter === 'unpriced') {
    query.$or = [{ contactOnly: true }, { pricePaise: { $lt: 100 } }];
  } else if (filter === 'locked') {
    query.priceLocked = true;
  }
  if (q) {
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const searchClause = { $or: [{ name: rx }, { sku: rx }, { 'tyre.size': rx }] };
    if (query.$or) {
      query.$and = [{ $or: query.$or }, searchClause];
      delete query.$or;
    } else {
      query.$or = searchClause.$or;
    }
  }

  const docs = await products(db)
    .find(query, {
      projection: {
        brand: 1,
        name: 1,
        sku: 1,
        oemSku: 1,
        pricePaise: 1,
        mrpPaise: 1,
        images: { $slice: 1 },
        imageBroken: 1,
        imagePlaceholder: 1,
        imageStatus: 1,
        sourceUrl: 1,
        'tyre.size': 1,
        'tyre.type': 1,
      },
    })
    .sort({ brand: 1, name: 1 })
    .toArray();

  const labelMap = {
    all: 'All Synced',
    unpriced: 'Unpriced SKUs',
    missing_image: 'Missing Photos',
    broken: 'Broken URLs',
    placeholder: 'Placeholder Icons',
    discontinued: 'Discontinued SKUs',
    locked: 'Locked SKUs',
  };
  const buf = buildUnpricedExportBuffer(docs, labelMap[filter] || 'Exported SKUs');
  const filterSlug = filter.replace(/[^a-z0-9]+/g, '-');
  const brandSlug = brand ? brand.toLowerCase().replace(/[^a-z0-9]+/g, '-') : 'all-brands';
  res.set('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.set('Content-Disposition', `attachment; filename="jm-tyres-${filterSlug}-${brandSlug}.xlsx"`);
  res.status(200).send(buf);
}

export async function patchReviewItem(req, res) {
  const { ObjectId } = await import('mongodb');
  const id = String(req.params.id || '').trim();
  if (!ObjectId.isValid(id)) throw new ApiError(400, 'Invalid product id.');

  const db = await getDb();
  const col = products(db);
  const existing = await col.findOne({ _id: new ObjectId(id) });
  if (!existing) throw new ApiError(404, 'Product not found.');

  const b = req.body || {};
  const set = { updatedAt: new Date() };

  // Identity fields
  if (typeof b.name === 'string' && b.name.trim()) set.name = b.name.trim().slice(0, 120);
  if (typeof b.brand === 'string' && b.brand.trim()) set.brand = b.brand.trim().slice(0, 60);
  if (typeof b.category === 'string' && b.category.trim()) set.category = b.category.trim().slice(0, 60);
  if (typeof b.oemSku === 'string') set.oemSku = b.oemSku.trim().slice(0, 64);
  if (typeof b.description === 'string') set.description = b.description.trim().slice(0, 3500);
  if (typeof b.sourceUrl === 'string') {
    const su = b.sourceUrl.trim();
    if (!su || /^https?:\/\//i.test(su)) set.sourceUrl = su || null;
  }

  // Visibility & flags
  if (b.active !== undefined) set.active = Boolean(b.active);
  if (b.featured !== undefined) set.featured = Boolean(b.featured);
  if (b.oemDiscontinued !== undefined) {
    set.oemDiscontinued = Boolean(b.oemDiscontinued);
    if (!b.oemDiscontinued) set.oemDiscontinuedAt = null;
  }
  if (b.stockQty !== undefined && b.stockQty !== '') {
    const sq = Math.round(Number(b.stockQty));
    if (!Number.isFinite(sq) || sq < 0 || sq > 100000) throw new ApiError(400, 'Enter a valid stock quantity.');
    set.stockQty = sq;
  }
  if (b.warrantyYears !== undefined && b.warrantyYears !== '') {
    const wy = Math.round(Number(b.warrantyYears));
    if (!Number.isFinite(wy) || wy < 0 || wy > 20) throw new ApiError(400, 'Warranty years must be 0–20.');
    set.warrantyYears = wy;
  }

  // Tyre specifications
  if (b.tyre && typeof b.tyre === 'object') {
    const prev = existing.tyre || {};
    const numOr = (val, min, max, fallback) => {
      if (val === '' || val === null || val === undefined) return fallback;
      const n = Math.round(Number(val));
      return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
    };
    set.tyre = {
      ...prev,
      size: typeof b.tyre.size === 'string' ? b.tyre.size.trim().slice(0, 48) : (prev.size || ''),
      width: numOr(b.tyre.width, 60, 450, prev.width ?? 185),
      aspectRatio: numOr(b.tyre.aspectRatio, 20, 100, prev.aspectRatio ?? 65),
      rimDiameter: numOr(b.tyre.rimDiameter, 8, 30, prev.rimDiameter ?? 15),
      loadIndex: typeof b.tyre.loadIndex === 'string' ? b.tyre.loadIndex.trim().slice(0, 12) : (prev.loadIndex || ''),
      speedRating: typeof b.tyre.speedRating === 'string' ? b.tyre.speedRating.trim().slice(0, 12) : (prev.speedRating || ''),
      type: typeof b.tyre.type === 'string' && b.tyre.type.trim() ? b.tyre.type.trim().slice(0, 50) : (prev.type || 'Tubeless'),
    };
  }

  // Images (multi-image array preferred, single imageUrl fallback)
  if (Array.isArray(b.images)) {
    const cleaned = b.images
      .slice(0, 8)
      .map((im) => ({
        url: String(typeof im === 'string' ? im : im?.url || '').trim(),
        alt: String(typeof im === 'object' ? im?.alt || '' : '').trim() || set.name || existing.name || 'Tyre image',
      }))
      .filter((im) => im.url);
    for (const im of cleaned) {
      if (!/^https?:\/\//i.test(im.url) && !im.url.startsWith('/')) {
        throw new ApiError(400, 'Image URL must start with https://, http://, or /.');
      }
    }
    set.images = cleaned;
    set.imageBroken = false;
    set.imagePlaceholder = false;
    set.imagePlaceholderReason = null;
    set.imageStatus = cleaned.length ? null : 0;
    set.imageCheckedAt = null;
  } else if (b.imageUrl !== undefined) {
    const imgUrl = String(b.imageUrl || '').trim();
    if (imgUrl && !/^https?:\/\//i.test(imgUrl) && !imgUrl.startsWith('/')) {
      throw new ApiError(400, 'Image URL must start with https://, http://, or /.');
    }
    set.images = imgUrl ? [{ url: imgUrl, alt: set.name || existing.name || 'Tyre image' }] : [];
    set.imageBroken = false;
    set.imagePlaceholder = false;
    set.imagePlaceholderReason = null;
    set.imageStatus = imgUrl ? null : 0;
    set.imageCheckedAt = null;
  }

  // Pricing & contactOnly
  if (b.priceRupees !== undefined && b.priceRupees !== '') {
    const p = Number(String(b.priceRupees).replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(p) || p < 0) throw new ApiError(400, 'Enter a valid selling price.');
    const paise = Math.round(p * 100);
    if (paise >= 100) {
      set.pricePaise = paise;
      set.contactOnly = b.contactOnly === true ? true : false;
      set.priceLocked = b.priceLocked === false ? false : true;
    } else {
      set.pricePaise = 0;
      set.contactOnly = true;
      set.priceLocked = Boolean(b.priceLocked);
    }
  } else {
    if (b.contactOnly !== undefined) set.contactOnly = Boolean(b.contactOnly);
    if (b.priceLocked !== undefined) set.priceLocked = Boolean(b.priceLocked);
  }

  if (b.mrpRupees !== undefined && b.mrpRupees !== '') {
    const m = Number(String(b.mrpRupees).replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(m) || m < 0) throw new ApiError(400, 'Enter a valid MRP.');
    set.mrpPaise = Math.round(m * 100);
  }

  await col.updateOne({ _id: existing._id }, { $set: set });
  await auditLogs(db).insertOne({
    type: 'oem_review_item_edit',
    sku: existing.sku,
    actorId: req.actor?._id || null,
    createdAt: new Date(),
  });
  const updated = await col.findOne({ _id: existing._id });
  send(res, { ok: true, item: serializeReviewItem(updated) });
}

export async function deleteReviewItem(req, res) {
  const { ObjectId } = await import('mongodb');
  const id = String(req.params.id || '').trim();
  if (!ObjectId.isValid(id)) throw new ApiError(400, 'Invalid product id.');
  const db = await getDb();
  const col = products(db);
  const existing = await col.findOne({ _id: new ObjectId(id) }, { projection: { sku: 1 } });
  if (!existing) throw new ApiError(404, 'Product not found.');
  await col.deleteOne({ _id: new ObjectId(id) });
  await auditLogs(db).insertOne({
    type: 'oem_review_item_delete',
    sku: existing.sku,
    actorId: req.actor?._id || null,
    createdAt: new Date(),
  });
  send(res, { ok: true, deletedId: id });
}

export async function reportReviewImageFailure(req, res) {
  const { ObjectId } = await import('mongodb');
  const id = String(req.params.id || '').trim();
  const expectedUrl = String(req.body?.url || '').trim();
  if (!ObjectId.isValid(id)) throw new ApiError(400, 'Invalid product id.');
  if (!expectedUrl) throw new ApiError(400, 'Image URL is required.');

  const db = await getDb();
  const result = await products(db).updateOne(
    { _id: new ObjectId(id), sourceType: 'oem_sync', 'images.0.url': expectedUrl },
    { $set: { imageBroken: true, imageStatus: 0, imageFailureSource: 'browser', imageCheckedAt: new Date() } },
  );
  send(res, { ok: true, flagged: result.modifiedCount > 0 || result.matchedCount > 0 });
}

export async function checkWarranty(req, res) {
  const db = await getDb();
  const [settings, contextApiKey, groqApiKey] = await Promise.all([
    getSettings(db),
    getRawContextKey(db),
    getRawGroqKey(db),
  ]);
  const provider = ['auto', 'context', 'groq'].includes(req.body?.provider)
    ? req.body.provider
    : settings.warrantyProvider || 'auto';
  if (!contextApiKey && !groqApiKey) {
    throw new ApiError(400, 'Add a Context.dev or Groq API key in Automation Settings first.');
  }
  const single = String(req.body?.brand || '').trim();
  const brands = single && OEM_BRANDS.includes(single) ? [single] : OEM_BRANDS;
  const results = await checkAllWarrantyPolicies({
    brands,
    urls: settings.warrantyPolicyUrls,
    policies: settings.warrantyPolicies,
    contextApiKey,
    groqApiKey,
    provider,
  });
  const checkedAt = new Date();
  if (results.length) {
    await warrantyRunsCol(db).insertMany(
      results.map((r) => ({
        brand: r.brand,
        url: r.url || null,
        source: 'manual',
        providerUsed: r.providerUsed || null,
        changed: Boolean(r.changed),
        diffs: Array.isArray(r.diffs) ? r.diffs : [],
        evidence: r.evidence || '',
        evidenceVerified: Boolean(r.evidenceVerified),
        error: r.error || null,
        checkedAt,
      })),
    );
  }
  send(res, { ok: true, results });
}

export async function testWebhook(req, res) {
  const db = await getDb();
  const settings = await getSettings(db);
  const url = String(req.body?.webhookUrl || settings.webhookUrl || '').trim();
  if (!url || !/^https?:\/\//i.test(url)) {
    throw new ApiError(400, 'Enter a valid http/https webhook URL first.');
  }
  const text = '[TEST] J.M. Tyres OEM Sync alert webhook is connected.';
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, content: text, test: true, sentAt: new Date().toISOString() }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    throw new ApiError(502, `Webhook returned HTTP ${response.status}`);
  }
  send(res, { ok: true, status: response.status });
}

export function priceSheetTemplate(_req, res) {
  const buf = buildTemplateBuffer();
  res.set('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.set('Content-Disposition', 'attachment; filename="jm-tyres-price-list-template.xlsx"');
  res.status(200).send(buf);
}

export async function uploadPriceSheet(req, res) {
  const file = req.imageFile;
  if (!file || typeof file.arrayBuffer !== 'function') {
    throw new ApiError(400, 'Choose an Excel (.xlsx/.xls) or CSV file.');
  }
  if (file.size > 6 * 1024 * 1024) {
    throw new ApiError(413, 'The spreadsheet must be 6 MB or smaller.');
  }
  if (!/\.(xlsx|xls|csv)$/i.test(file.name || '')) {
    throw new ApiError(400, 'Use an .xlsx, .xls, or .csv file.');
  }
  const db = await getDb();
  const defaultBrand = String(req.body?.brand || '').trim();
  const priceListRef = String(req.body?.priceListRef || file.name || '').trim().slice(0, 140);
  const effectiveFrom = String(req.body?.effectiveFrom || '').trim().slice(0, 32);
  const dryRun = String(req.body?.dryRun || '') === 'true';
  const buf = Buffer.from(await file.arrayBuffer());
  const summary = await importPriceSheet(db, buf, { defaultBrand, priceListRef, effectiveFrom, dryRun });
  if (!dryRun && summary.matched > 0) {
    await auditLogs(db).insertOne({
      type: 'oem_price_sheet_import',
      brand: defaultBrand || 'auto',
      ref: priceListRef,
      matched: summary.matched,
      updated: summary.updated,
      actorId: req.actor?._id || null,
      createdAt: new Date(),
    });
  }
  send(res, { ok: true, ...summary });
}
