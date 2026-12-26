/**
 * Official OEM catalogue fetchers, shared by the Node CLI (scripts/oem-sync.mjs)
 * and the Cloudflare Worker cron (worker.ts).
 *
 * Every fetcher reads only the manufacturer's own website/API and never
 * invents a price: brands without a public price produce price_inr = 0 with
 * price_source = "contact".
 *
 * This module must stay runtime-neutral: no node: imports, no fs, no process.
 * Bridgestone's PDF-based catalogue fetch lives in the CLI script because it
 * needs pdf-parse and the filesystem.
 */

export const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

/* ------------------------------------------------------------------ */
/* Shared helpers                                                       */
/* ------------------------------------------------------------------ */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Per-run network counters. The runner reads these to decide whether a crawl
 * was complete enough to trust, so a brand can never be pruned from a partial
 * run (the Worker can hit subrequest budgets or an OEM can rate-limit us).
 */
let fetchStats = { requests: 0, failures: 0, retries: 0 };
let fetchProgressCb = null;

export function setFetchProgress(fn) {
  fetchProgressCb = typeof fn === 'function' ? fn : null;
}

/**
 * Batching window. The Worker gets a fixed subrequest budget per invocation,
 * so a crawl is resumed across invocations: fetchText still walks the whole
 * URL list, but only calls inside [start, start + budget) hit the network.
 * Calls are counted in a deterministic order, so the next run resumes exactly
 * where this one stopped.
 */
let fetchWindow = null;

/** Calls a fetcher needs for discovery (sitemap, first API page) - always allowed. */
const FETCH_WINDOW_LEAD = 8;

export function beginFetchWindow(start, budget, lead = FETCH_WINDOW_LEAD) {
  fetchWindow = { start, budget, lead, calls: 0 };
}

export function endFetchWindow() {
  const state = fetchWindow;
  fetchWindow = null;
  return state
    ? { calls: state.calls, start: state.start, budget: state.budget, lead: state.lead }
    : { calls: 0, start: 0, budget: 0, lead: 0 };
}

function inFetchWindow() {
  if (!fetchWindow) return true;
  const index = fetchWindow.calls++;
  // Discovery calls always run: a fetcher cannot list its pages without them.
  if (index < fetchWindow.lead) return true;
  const effective = index - fetchWindow.lead;
  return effective >= fetchWindow.start && effective < fetchWindow.start + fetchWindow.budget;
}

export function resetFetchStats() {
  fetchStats = { requests: 0, failures: 0, retries: 0 };
}

export function getFetchStats() {
  return { ...fetchStats };
}

export async function fetchText(url, { retries = 3, accept = "text/html,application/json,*/*" } = {}) {
  if (!inFetchWindow()) return "";
  fetchStats.requests += 1;
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": UA, Accept: accept, "Accept-Language": "en-IN,en;q=0.9" },
        redirect: "follow",
        signal: AbortSignal.timeout(45000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const body = await res.text();
      if (fetchProgressCb) fetchProgressCb({ ...fetchStats });
      return body;
    } catch (err) {
      lastErr = err;
      if (attempt < retries) {
        fetchStats.retries += 1;
        await sleep(700 * (attempt + 1));
      }
    }
  }
  fetchStats.failures += 1;
  if (fetchProgressCb) fetchProgressCb({ ...fetchStats });
  throw lastErr;
}

export async function fetchJson(url) {
  const text = await fetchText(url, { accept: "application/json" });
  return JSON.parse(text);
}

export async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      out[index] = await fn(items[index], index);
    }
  });
  await Promise.all(workers);
  return out;
}

export function decodeEntities(value) {
  return String(value || "")
    .replace(/&quot;/gi, '"')
    .replace(/&#34;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&apos;/gi, "'")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&nbsp;/gi, " ")
    .replace(/&#x20B9;/gi, "₹")
    .replace(/&#8377;/g, "₹")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)));
}

export function stripHtml(value) {
  return decodeEntities(String(value || "").replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

export function parsePrice(value) {
  const cleaned = String(value || "").replace(/[^\d.]/g, "");
  if (!cleaned) return 0;
  const n = Number(cleaned);
  return Number.isFinite(n) ? Math.round(n) : 0;
}

export function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90);
}

export function sizeKey(value) {
  return String(value || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

export function normalizeSize(value) {
  return String(value || "")
    .toUpperCase()
    .replace(/\s+/g, " ")
    .replace(/\s*([/-])\s*/g, "$1")
    .trim();
}

export function firstMatch(text, patterns) {
  for (const re of patterns) {
    const m = text.match(re);
    if (m) return m;
  }
  return null;
}

export function escapeRegex(value) {
  return String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Normalises a matched size token into the form shown on the site.
 * "215-65-R16" -> "215/65 R16", "11-R22.5" -> "11R22.5",
 * "18.00-025" -> "18.00-25".
 */
export function canonicalSize(token) {
  let s = String(token || "")
    .toUpperCase()
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim();

  s = s.replace(
    /^(\d{2,3})-(\d{2,3})\s*-?\s*(Z?[RD])\s*(\d{2})$/,
    (_, width, aspect, construction, rim) => `${width}/${aspect} ${construction}${rim}`
  );
  s = s.replace(/^(\d{1,2})\s*-?\s*R\s*(\d{2}\.\d)$/, "$1R$2");
  s = s.replace(/^(\d{3})\s*-?\s*R\s*(\d{2})$/, "$1R$2");
  s = s.replace(/^(\d{1,3}\.\d{1,2})-0(\d{2})$/, "$1-$2");
  return s;
}

/**
 * Pulls just the size token out of an OEM code or URL slug:
 * "185/70R14 88T TL", "110/90-19 62P ... TT", "10.00 R20 ...",
 * "3.00-10", "8-18", "165D14", "265-60r18-110t-tl-...".
 */
export function extractSizeToken(value) {
  const text = String(value || "").toUpperCase().replace(/[–—]/g, "-");
  const patterns = [
    // 235/75R15, 90/100-10, 150/60ZR17, 205/65 R15, 215/75 R15LT
    /\b(\d{2,3}\/\d{2,3}\s*Z?R?\s*-?\s*\d{1,2}(?:\.\d)?)(?![0-9])/,
    // 215-65-R16, 215-65R16, 215-80D14, 265-60r18
    /\b(\d{2,3}-\d{2,3}\s*-?\s*Z?[RD]\s*\d{2})(?![0-9])/,
    // 10.00 R20, 3.00-10, 4.00-8, 11.2-20, 18.00-025
    /\b(\d{1,3}\.\d{1,2}\s*(?:Z?R|-)?\s*\d{1,3})(?![0-9])/,
    // 100-90-18, 90-90-17 (two-wheeler dash size)
    /\b(\d{2,3}-\d{2,3}-\d{2})(?![0-9])/,
    // 295/95D20 / 295-95-D20
    /\b(\d{3}[/-]\d{2}\s*-?\s*D\s*\d{2})(?![0-9])/,
    // 11R22.5, 11-R22.5
    /\b(\d{1,2}\s*-?\s*R\s*\d{2}\.\d)(?![0-9])/,
    // 15x4.5-8, 16x6-8 (solid / industrial)
    /\b(\d{2}[xX]\d{1,2}(?:\.\d)?-\d{1,2})(?![0-9])/,
    // 31x10.5R15 (SUV flotation)
    /\b(\d{2}[xX]\d{1,2}(?:\.\d)?\s*R?\s*\d{2})(?![0-9])/,
    // 185R14, 195R15, 215-R14 (commercial without aspect ratio)
    /\b(\d{3}\s*-?\s*R\s*\d{2})(?![0-9])/,
    // 165D14, 155D12
    /\b(\d{3}D\d{2})(?![0-9])/,
    // 250-15, 300-15 (solid industrial)
    /\b(\d{3}-\d{1,2})(?![0-9])/,
    // 8-18, 7-14, 5-12 (farm / flotation)
    /\b(\d{1,2}-\d{1,2}(?:\.\d{1,2})?)(?![0-9])/,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m) return canonicalSize(m[1]);
  }
  return "";
}

/**
 * TVS occasionally attaches a gallery image for a different size. If the file
 * name carries a size token, only use it when it matches the product size.
 */
export function imageMatchesSize(imageUrl, size) {
  const normalized = String(imageUrl || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const token = normalized.match(/(\d{3})(\d{2})(Z?R)(\d{2})/);
  if (!token) return true;
  return normalized.includes(sizeKey(size));
}

/**
 * Verified official India manufacturer warranty years per brand & category.
 * Checked directly against each OEM's official warranty policy page:
 *   - TVS Eurogrip: 7 yrs (2W)         eurogriptyres.com/warranty-policy/
 *   - CEAT:         6 yrs (2W), 5 (4W), 3 (CV)   ceat.com/warranty-policy.html
 *   - Apollo:       5 yrs (2W radial) / 6 (bias), 5 (4W), 3 (CV)  apollotyres.com/en-in/support/warranty/
 *   - MRF:          6 yrs (2W/4W/Farm/OTR), 4 (LCV/SCV), 3 (Truck)  mrftyres.com/warranty-policy
 *   - JK Tyre:      6 yrs (2W), 5 (4W), 3 (CV)   jktyre.com/warranty-policy/period
 *   - Michelin:     5 yrs (2W/4W)      michelin.in/(auto|motorbike)/...warranty...
 *   - Goodyear:     5 yrs (4W)         goodyear.co.in/warranty
 *   - Yokohama:     5 yrs (4W)         yokohama-india.com/warranty-policy-page
 *   - Continental:  5 yrs (4W)         continental-tires.com/in/en/PLT-continental-standard-warranty-policy/
 *   - Bridgestone:  5 yrs (4W)         bridgestone.co.in/turanza-6i-unconditional-warranty.html
 */
export const WARRANTY_POLICY = {
  "TVS Eurogrip": { bike: 7, car: 5, suv: 5, commercial: 5 },
  CEAT: { bike: 6, car: 5, suv: 5, commercial: 3 },
  Apollo: { bike: 5, car: 5, suv: 5, commercial: 3 },
  MRF: { bike: 6, car: 6, suv: 6, commercial: 4 },
  "JK Tyre": { bike: 6, car: 5, suv: 5, commercial: 3 },
  Michelin: { bike: 5, car: 5, suv: 5, commercial: 3 },
  Goodyear: { bike: 5, car: 5, suv: 5, commercial: 4 },
  Yokohama: { bike: 5, car: 5, suv: 5, commercial: 3 },
  Continental: { bike: 5, car: 5, suv: 5, commercial: 3 },
  Bridgestone: { bike: 5, car: 5, suv: 5, commercial: 3 },
};

export function getWarrantyYears(brand, vt, hint = "") {
  const h = String(hint || "").toLowerCase();
  if (brand === "Apollo" && vt === "bike" && !/r\d{2}/i.test(h)) {
    return 6; // Apollo 2W bias = 6 yrs, radial = 5 yrs
  }
  if (brand === "MRF" && vt === "commercial") {
    if (/(farm|otr)/i.test(h)) return 6;
    if (/(truck|mcv|icv)/i.test(h)) return 3;
    return 4; // LCV, SCV, Pick-Up, 3-Wheeler
  }
  return WARRANTY_POLICY[brand]?.[vt] ?? 5;
}

export function makeItem(fields) {
  return {
    id: fields.id,
    slug: fields.slug,
    name: fields.name,
    brand: fields.brand,
    vehicle_type: fields.vehicle_type || "car",
    category: fields.category || "Passenger Car",
    tyre_size: fields.tyre_size || "Standard",
    tubeless: fields.tubeless == null ? 1 : fields.tubeless,
    price_inr: fields.price_inr || 0,
    mrp_inr: fields.mrp_inr || fields.price_inr || 0,
    warranty_years: fields.warranty_years || 5,
    stock_status: fields.stock_status || "in_stock",
    description: (fields.description || "").slice(0, 240),
    image_url: fields.image_url || "/images/tyre-car.jpg",
    oem_sku: fields.oem_sku || null,
    source_url: fields.source_url || null,
    product_source_url: fields.product_source_url || null,
    price_source: fields.price_source || "contact",
  };
}

export function categoryForVehicle(vt) {
  if (vt === "suv") return "SUV & 4x4";
  if (vt === "bike") return "Two-Wheeler";
  if (vt === "commercial") return "Commercial";
  return "Passenger Car";
}

export function fallbackImage(vt) {
  if (vt === "suv") return "/images/tyre-suv.jpg";
  if (vt === "bike") return "/images/tyre-bike.jpg";
  if (vt === "commercial") return "/images/tyre-commercial.jpg";
  return "/images/tyre-car.jpg";
}

export async function isImageUrl(url) {
  try {
    const res = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(10000) });
    return res.ok && (res.headers.get("content-type") || "").startsWith("image/");
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* Apollo                                                              */
/* ------------------------------------------------------------------ */

const APOLLO_LISTING_CATEGORIES = [
  { path: "/cars-suvs-tyres", maxPages: 12 },
  { path: "/two-wheeler-tyres", maxPages: 6 },
];
const APOLLO_MAX_COLLISION_PDPS = 25;

export async function fetchApollo(concurrency = 5) {
  const byHref = new Map();

  for (const cat of APOLLO_LISTING_CATEGORIES) {
    for (let page = 1; page <= cat.maxPages; page++) {
      const url = `https://shop.apollotyres.com${cat.path}?pagenumber=${page}`;
      const html = await fetchText(url);
      const boxes = html.split(/class=item-box>/i).slice(1);
      if (!boxes.length) break;

      for (const box of boxes) {
        const href = box.match(/href=([/][^\s>]+)\s+id=ps_modelTitle/i)?.[1] || "";
        if (!href || /vredestein/i.test(href) || byHref.has(href)) continue;

        const title = stripHtml(box.match(/id=ps_modelTitle>([^<]+)</i)?.[1] || "");
        const rawSize = stripHtml(
          box.match(/color:#5c2d91;font-size:14px>\s*([^<]+?)\s*<\/span>/i)?.[1] || ""
        );
        const rawPrice =
          box.match(/class="price actual-price">(?:&#x20B9;|₹|Rs\.?)\s*([\d,]+(?:\.\d+)?)/i)?.[1] ||
          "";
        const price = parsePrice(rawPrice);
        if (!title || !price) continue;

        const slug = href.split("/").filter(Boolean).pop() || "";
        const size = normalizeSize(extractSizeToken(rawSize) || extractSizeToken(slug) || rawSize);
        const variant = /-tt$/i.test(slug) ? "TT" : /-tl$/i.test(slug) ? "TL" : "";
        const desc = stripHtml(box.match(/<div class=description>([\s\S]*?)<\/div>/i)?.[1] || "");
        const img =
          box.match(
            /https:\/\/ApolloOnlineStoreProductionCDN\.azureedge\.net\/images\/thumbs\/[^\s>"']+\.(?:png|jpe?g|webp)/i
          )?.[0] || "";

        byHref.set(href, {
          href,
          url: `https://shop.apollotyres.com${href}`,
          slug,
          title,
          size,
          variant,
          price,
          desc,
          img: img ? img.replace(/^http:/, "https:") : "",
          catPath: cat.path,
          specTag: "",
        });
      }

      if (!new RegExp(`pagenumber=${page + 1}(?![0-9])`, "i").test(html)) break;
    }
  }

  const cards = [...byHref.values()];

  // Dynamically detect colliding (title + size + TL/TT) groups so future SKUs
  // with differing load/speed ratings are disambiguated automatically.
  const groups = new Map();
  for (const c of cards) {
    const key = `${c.title}|${c.size}|${c.variant}`.toLowerCase();
    groups.set(key, (groups.get(key) || 0) + 1);
  }
  const collisions = cards
    .filter((c) => (groups.get(`${c.title}|${c.size}|${c.variant}`.toLowerCase()) || 0) > 1)
    .slice(0, APOLLO_MAX_COLLISION_PDPS);

  if (collisions.length) {
    await mapLimit(collisions, concurrency, async (c) => {
      try {
        const html = await fetchText(c.url);
        const loadIndex =
          firstMatch(html, [
            /Load\s*index<\/span>\s*<small>\s*(\d{2,3})\s*<\/small>/i,
            /Load\s*index[\s\S]{0,200}?<small>\s*(\d{2,3})\s*<\/small>/i,
          ])?.[1] || "";
        const speedRating =
          firstMatch(html, [
            /Speed\s*Rating<\/span>\s*<small>\s*([A-Z]{1,2})\s*<\/small>/i,
            /Speed\s*Rating[\s\S]{0,200}?<small>\s*([A-Z]{1,2})\s*<\/small>/i,
          ])?.[1] || "";
        if (loadIndex && speedRating) c.specTag = `${loadIndex}${speedRating}`;
      } catch {
        // leave specTag empty if the targeted PDP fails; slug-based id stays unique
      }
    });
  }

  const rows = cards.map((c) => {
    const isSuv = /apterra/i.test(c.slug);
    const isBike =
      c.catPath === "/two-wheeler-tyres" ||
      /actigrip|actizip|actisteer|alpha|trampler/i.test(c.slug);
    const isComm = /endura/i.test(c.slug);
    const vt = isSuv ? "suv" : isBike ? "bike" : isComm ? "commercial" : "car";
    const specs = [c.variant, c.specTag].filter(Boolean).join(" ");
    const baseName = `${c.title} ${c.size}`.replace(/\s+/g, " ").trim();
    const displayName = specs ? `${baseName} ${specs}` : baseName;

    return makeItem({
      id: `oem-apollo-${slugify(c.slug).slice(0, 60)}`,
      slug: `apollo-${slugify(c.slug)}`,
      name: `Apollo ${displayName}`.replace(/\s+/g, " ").trim(),
      brand: "Apollo",
      vehicle_type: vt,
      category: categoryForVehicle(vt),
      tyre_size: c.size || "Standard",
      tubeless: /-tt$/i.test(c.slug) ? 0 : 1,
      price_inr: c.price,
      mrp_inr: c.price,
      warranty_years: getWarrantyYears("Apollo", vt, c.size),
      description: c.desc || `Apollo ${baseName} — official Apollo Tyres India price.`,
      image_url: c.img || fallbackImage(vt),
      oem_sku: c.slug,
      source_url: c.url,
      price_source: "oem_live",
    });
  });

  // If two distinct URLs still map to the exact same name + size, keep the
  // lower official price.
  const best = new Map();
  for (const row of rows) {
    const key = `${row.name}|${row.tyre_size}`;
    const current = best.get(key);
    if (!current || row.price_inr < current.price_inr) best.set(key, row);
  }
  return [...best.values()];
}

/* ------------------------------------------------------------------ */
/* CEAT                                                                */
/* ------------------------------------------------------------------ */

function ceatFolderFromUrl(url) {
  if (/\/bike-tyres\//i.test(url)) return "motorcycle";
  if (/\/scooter-tyres\//i.test(url)) return "scooter";
  return "4w";
}

/**
 * CEAT's pdata sometimes puts the pattern in category_custom_ and an
 * unrelated value in sub_category_custom_ (e.g. GRIPP XC on a Zoom Plus F
 * page). The product name always starts with the size and ends with the
 * tube/load/speed codes, so derive the pattern from it instead.
 */
function ceatPatternFromName(name) {
  let s = String(name || "").trim();
  s = s.replace(/^\d{1,3}(?:[./]\d{1,3})?\s*[-/xX]?\s*(?:D|R|ZR)?\s*\d{2}(?:\.\d)?\s*/i, "");
  // Names without a pattern can start with the load/speed code after the size.
  s = s.replace(/^\d{2,3}\s*[A-Z]{1,2}\b\s*/i, "");
  s = s.replace(/\s+(?:TT|TL|TUBELESS|TUBE\s*TYPE)\b[\s\S]*$/i, "");
  s = s.replace(/\s+\d{2,3}\s*[A-Z]{1,2}\b[\s\S]*$/i, "");
  return s.trim();
}

const ceatImageCache = new Map();

/**
 * Prefer the official JSON-LD Product image. Otherwise build CEAT's DAM
 * path from the URL section (bike/scooter/4w) and verify it once per
 * pattern, so a missing asset falls back locally instead of 404ing.
 */
async function ceatImageFor(html, url, pattern) {
  const jsonLd = firstMatch(html, [
    /"@type"\s*:\s*"Product"[\s\S]{0,2500}?"image"\s*:\s*\[\s*"([^"]+)"/i,
  ])?.[1];
  if (jsonLd && /\/product-images\//i.test(jsonLd)) {
    return jsonLd.startsWith("http") ? jsonLd : `https://www.ceat.com${jsonLd}`;
  }

  const folder = ceatFolderFromUrl(url);
  const key = `${folder}/${pattern}`;
  if (ceatImageCache.has(key)) return ceatImageCache.get(key);

  const p = slugify(String(pattern).replace(/\+/g, " plus "));
  const candidate = p
    ? `https://www.ceat.com/content/dam/ceat/product-images/${folder}/${p}/sku_0.png`
    : "";
  const resolved = candidate && (await isImageUrl(candidate)) ? candidate : "";
  ceatImageCache.set(key, resolved);
  return resolved;
}

export async function fetchCeat() {
  const mapJson = await fetchJson("https://www.ceat.com/content/ceat/en/mdm/url-key-mapping.json");
  const entries = (mapJson?.Master || []).filter(
    (r) =>
      r?.sku &&
      /car-product-listing|bike-product-listing|scooter-product-listing/i.test(
        String(r["pdp-page-path"] || "")
      )
  );
  const metaBySku = new Map();
  for (const r of entries) {
    const sku = String(r.sku).trim();
    const pdpPath = String(r["pdp-page-path"] || "").trim();
    const urlKey = String(r["url-key"] || "").trim();
    if (!sku || metaBySku.has(sku)) continue;
    const section = /scooter-product-listing/i.test(pdpPath)
      ? "scooter-tyres"
      : /bike-product-listing/i.test(pdpPath)
      ? "bike-tyres"
      : "car-tyres";
    const url = urlKey
      ? `https://www.ceat.com/${section}${pdpPath}/${urlKey}.html`
      : `https://www.ceat.com/${section}${pdpPath}.html`;
    metaBySku.set(sku, { url, section, urlKey });
  }

  const skuList = [...metaBySku.keys()];
  const rawItems = [];
  const BATCH = 50;
  for (let i = 0; i < skuList.length; i += BATCH) {
    const chunk = skuList.slice(i, i + BATCH);
    const fd = new FormData();
    fd.append(
      "data",
      JSON.stringify({
        search: " ",
        filter: { categoryId: { eq: "2" }, sku: { in: chunk } },
      })
    );
    fd.append("authorization", "undefined");
    const res = await fetch("https://www.ceat.com/content/ceat/en/endpoints.get-products-api.json", {
      method: "POST",
      headers: {
        "User-Agent": UA,
        "csrf-token": "undefined",
        Accept: "application/json",
        Origin: "https://www.ceat.com",
        Referer: "https://www.ceat.com/car-tyres.html",
        "X-Requested-With": "XMLHttpRequest",
      },
      body: fd,
      signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) throw new Error(`CEAT API HTTP ${res.status}`);
    const json = await res.json();
    rawItems.push(...(json?.data?.products?.items || []));
  }

  // Dedupe & resolve pattern images once per folder/pattern (cached in ceatImageCache).
  const results = [];
  const seen = new Set();
  for (const data of rawItems) {
    const sku = String(data?.sku || "").trim();
    if (!sku || seen.has(sku)) continue;
    seen.add(sku);
    const meta = metaBySku.get(sku) || { url: "https://www.ceat.com/car-tyres.html", section: "car-tyres", urlKey: "" };
    const url = meta.url;
    const price = parsePrice(data?.price_range?.maximum_price?.final_price?.value);
    const category = String(data.category_custom_ || "");
    const size = normalizeSize(
      extractSizeToken(data.size_custom_) ||
        extractSizeToken(data.name) ||
        data.size_custom_ ||
        data.name ||
        ""
    );
    const pattern =
      ceatPatternFromName(data.name) ||
      String(data.sub_category_custom_ || "").trim() ||
      "Tyre";
    const isBike = /bike-tyres|scooter-tyres/i.test(meta.section);
    const isSuv =
      !isBike && (/PCUV|SUV/i.test(category) || /R1[7-9]|R2\d/i.test(size));
    const vt = isBike ? "bike" : isSuv ? "suv" : "car";
    const tube = String(data.tyre_tube_type_custom_ || "");
    const urlVariant = /-tt(?:-|\.)/i.test(url) ? "TT" : /-tl(?:-|\.)/i.test(url) ? "TL" : "";
    const variant =
      urlVariant ||
      (/tube\s*type/i.test(tube) ? "TT" : /tube\s*less/i.test(tube) ? "TL" : "");
    const rating = String(data.load_speed_rating_custom_ || "").trim();
    const market = String(data.name || "").match(/\s+(DOM|SZ|EXP)\b/i)?.[1] || "";
    const specs = [variant, rating, market].filter(Boolean).join(" ");
    const displayName = specs ? `${pattern} ${size} ${specs}` : `${pattern} ${size}`;
    const desc =
      price > 0
        ? `CEAT ${pattern} ${size} — official CEAT India price.`
        : `CEAT ${pattern} ${size} — official CEAT catalogue; price on request.`;

    const folder = ceatFolderFromUrl(url);
    const patternKey = `${folder}/${pattern}`;
    let img = ceatImageCache.get(patternKey);
    if (img === undefined) {
      img = await ceatImageFor("", url, pattern);
    }
    if (!img && data.sub_category_custom_) {
      const sub = String(data.sub_category_custom_).trim();
      const subKey = `${folder}/${sub}`;
      img = ceatImageCache.get(subKey);
      if (img === undefined) {
        img = await ceatImageFor("", url, sub);
      }
    }
    // Last-resort PDP fallback for the few SKUs whose GraphQL/folder guess missed (e.g. Sportrad ST).
    if (!img && url && /\/product-details\//i.test(url)) {
      const pdpHtml = await fetchText(url, { retries: 1 });
      const pdpImg =
        firstMatch(pdpHtml, [
          /https:\/\/www\.ceat\.com\/content\/dam\/ceat\/product-images\/[^"'\s,)<>]+sku_0\.(?:png|jpe?g|webp)/i,
        ])?.[0] ||
        firstMatch(pdpHtml, [
          /\/content\/dam\/ceat\/product-images\/[^"'\s,)<>]+sku_0\.(?:png|jpe?g|webp)/i,
        ])?.[0] ||
        "";
      if (pdpImg) {
        img = pdpImg.startsWith("http") ? pdpImg : `https://www.ceat.com${pdpImg}`;
        ceatImageCache.set(patternKey, img);
      }
    }

    results.push(
      makeItem({
        id: `oem-ceat-${sku}`,
        slug: `ceat-${slugify(pattern)}-${slugify(size)}-${sku}`,
        name: `CEAT ${displayName}`.replace(/\s+/g, " ").trim(),
        brand: "CEAT",
        vehicle_type: vt,
        category: categoryForVehicle(vt),
        tyre_size: size || "Standard",
        tubeless: /tube\s*less/i.test(tube) ? 1 : /tube\s*type/i.test(tube) ? 0 : 1,
        price_inr: price,
        mrp_inr: price,
        warranty_years: getWarrantyYears("CEAT", vt),
        stock_status: data.stock_status === "OUT_OF_STOCK" ? "on_order" : "in_stock",
        description: desc,
        image_url: img || fallbackImage(vt),
        oem_sku: sku,
        source_url: url,
        price_source: price > 0 ? "oem_live" : "contact",
      })
    );
  }
  return results;
}

/* ------------------------------------------------------------------ */
/* TVS Eurogrip                                                        */
/* ------------------------------------------------------------------ */

export async function fetchTvs(concurrency = 5) {
  const firstUrl = `https://www.eurogriptyres.com/api/v1/products?category=two-wheeler&page=1&minPrice=0&maxPrice=25000`;
  const firstJson = await fetchJson(firstUrl);
  const pageCount = Number(firstJson?.meta?.pagination?.pageCount || 1);
  const restPages = Array.from({ length: Math.max(0, pageCount - 1) }, (_, i) => i + 2);
  const restJsons = await mapLimit(restPages, concurrency, async (p) => {
    try {
      return await fetchJson(
        `https://www.eurogriptyres.com/api/v1/products?category=two-wheeler&page=${p}&minPrice=0&maxPrice=25000`
      );
    } catch {
      return null;
    }
  });
  const allJsons = [firstJson, ...restJsons].filter(Boolean);
  const rows = [];
  for (const json of allJsons) {
    for (const item of json?.data || []) {
      const a = item.attributes || {};
      const price = Math.round(Number(a.salePrice || a.price || 0));
      if (!price) continue;
      const mrp = Math.round(Number(a.regularPrice || price));
      const title = String(a.title || "TVS Eurogrip Tyre").trim();
      const sku = String(a.sku || item.id);
      const size =
        normalizeSize(
          a?.front_tyresize?.data?.attributes?.size ||
            a?.rear_tyresize?.data?.attributes?.size ||
            a?.front_tyresize?.data?.attributes?.name ||
            a?.rear_tyresize?.data?.attributes?.name ||
            firstMatch(title, [/(\d{2,3}\/\d{2,3}\s*[RZR-]?\s*\d{2})/i])?.[1] ||
            ""
        ) || "Standard";
      const imageCandidates = (a?.images?.data || [])
        .map((img) => {
          const attrs = img?.attributes || {};
          const raw =
            attrs?.formats?.medium?.url || attrs?.formats?.small?.url || attrs?.url || "";
          return raw
            ? raw.startsWith("http")
              ? raw
              : `https://cms.eurogriptyres.com${raw.startsWith("/") ? "" : "/"}${raw}`
            : "";
        })
        .filter(Boolean);
      const image =
        imageCandidates.find((candidate) => imageMatchesSize(candidate, size)) ||
        imageCandidates[0] ||
        "/images/tyre-bike.jpg";
      const desc =
        stripHtml(a.shortdescription) ||
        stripHtml(a.content) ||
        `TVS Eurogrip ${title} — official Eurogrip price.`;

      rows.push(
        makeItem({
          id: `oem-euro-${slugify(sku)}`,
          slug: `eurogrip-${slugify(a.slug || title)}-${slugify(sku)}`,
          name: `TVS Eurogrip ${title}`,
          brand: "TVS Eurogrip",
          vehicle_type: "bike",
          category: "Two-Wheeler",
          tyre_size: size,
          tubeless: /\bTT\b|tube[\s-]?type/i.test(title) ? 0 : 1,
          price_inr: price,
          mrp_inr: mrp >= price ? mrp : price,
          warranty_years: getWarrantyYears("TVS Eurogrip", "bike"),
          stock_status: a.stockStatus === "outofstock" || a.stockStatus === "out_of_stock" ? "on_order" : "in_stock",
          description: desc,
          image_url: image,
          oem_sku: sku,
          source_url: `https://www.eurogriptyres.com/product/${a.slug || ""}`,
          price_source: "oem_live",
        })
      );
    }
  }
  return rows;
}

/* ------------------------------------------------------------------ */
/* MRF                                                                 */
/* ------------------------------------------------------------------ */

const MRF_SEGMENTS = {
  "passenger-cars": { vt: "car", cat: "Passenger Car" },
  "two-wheelers": { vt: "bike", cat: "Two-Wheeler" },
  scv: { vt: "commercial", cat: "Commercial" },
  lcv: { vt: "commercial", cat: "Commercial" },
  "pick-up": { vt: "commercial", cat: "Commercial" },
  "3-wheeler": { vt: "commercial", cat: "Commercial" },
  trucks: { vt: "commercial", cat: "Commercial" },
  farm: { vt: "commercial", cat: "Commercial" },
  otr: { vt: "commercial", cat: "Commercial" },
  mcv: { vt: "commercial", cat: "Commercial" },
  icv: { vt: "commercial", cat: "Commercial" },
};

/**
 * MRF publishes some catalogue stubs whose only identifier is the URL slug,
 * e.g. "265-60r18-110t-tl-wanderer-a-t". Strip the size/load/TL parts to
 * recover the pattern name.
 */
export function mrfPatternFromSlug(slug) {
  let s = String(slug || "").toLowerCase();

  // Drop the leading size token, e.g. 215-65-r16, 265-60r18, 11.2-20,
  // 3.00-10, 195-80d15, 215-r14, 11-r22.5, 180-85d12, 15x4.5-8.
  s = s
    .replace(/^\d{2}x\d{1,2}(?:\.\d)?-\d{1,2}/, "")
    .replace(
      /^\d{1,3}(?:\.\d{1,2})?(?:[/-]\d{1,3}(?:\.\d{1,2})?)?(?:-\d{2}(?:\.\d)?(?![a-z]))?(?:-?[rz]?[rd]\d{2}(?:\.\d)?)?/,
      ""
    )
    .replace(/^[-–]+/, "")
    // load / speed index, e.g. 98h, 110t, 80-78q
    .replace(/^\d{2,3}(?:[-/]\d{2,3})?[a-z]/, "")
    .replace(/^[-–]+/, "")
    // construction and suffix tokens
    .replace(/^(?:lt|tl|tt)(?:[-–]|$)/, "")
    .replace(/[-–](?:lt|tl|tt)$/, "")
    .replace(/^[-–]+/, "");

  if (!s) return "";
  return (
    s
      .toUpperCase()
      .replace(/[-–]+/g, " ")
      .replace(/\bA T\b/g, "A/T")
      .replace(/\bM T\b/g, "M/T")
      .replace(/\bH T\b/g, "H/T")
      .replace(/\bO R\b/g, "O/R")
      .replace(/\bS L\b/g, "S/L")
      .trim()
  );
}

/**
 * Some MRF catalogue stubs omit the pattern image. The official media library
 * still hosts it under a predictable name, so probe the two common forms.
 */
async function mrfOfficialImage(pattern) {
  const stem = String(pattern || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (!stem) return "";
  for (const name of [`${stem}-Sidewall.png`, `${stem}.png`]) {
    const url = `https://staging.mrftyres.com/images/tyres/patterns/${name}`;
    try {
      const res = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(10000) });
      if (res.ok && (res.headers.get("content-type") || "").startsWith("image/")) return url;
    } catch {
      // try the next candidate
    }
  }
  return "";
}

const MRF_API_CATEGORIES = [
  { id: 1, seg: "passenger-cars" },
  { id: 2, seg: "two-wheelers" },
  { id: 3, seg: "otr" },
  { id: 4, seg: "trucks" },
  { id: 5, seg: "farm" },
  { id: 6, seg: "lcv" },
  { id: 8, seg: "scv" },
  { id: 9, seg: "pick-up" },
  { id: 10, seg: "3-wheeler" },
  { id: 12, seg: "mcv" },
  { id: 13, seg: "icv" },
];

export async function fetchMrf() {
  const validPages = [];
  const seenUrls = new Set();

  for (const cat of MRF_API_CATEGORIES) {
    try {
      const res = await fetch("https://www.mrftyres.com/api/on-make-change", {
        method: "POST",
        headers: {
          "User-Agent": UA,
          "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
          "x-requested-with": "XMLHttpRequest",
          Referer: `https://www.mrftyres.com/products/${cat.seg}`,
          Origin: "https://www.mrftyres.com",
        },
        body: `category=${cat.id}&make=&model=&make_model_id=&truck_fitment=&tyre_type=&classification_id=&application_id=&only_tyre_type=&tractor_type_id=&front_rear_type=&page=0&limit=500`,
        signal: AbortSignal.timeout(25000),
      });
      if (!res.ok) continue;
      const json = await res.json();
      const api = json?.apiResponse || {};
      const html = `${api.data || ""}\n${api.dataBroader || ""}`;
      const cards = html.split(/class="card-tyres"/i).slice(1);
      for (const card of cards) {
        const rawHref = firstMatch(card, [/href="([^"]*\/product\/[^"]+)"/i])?.[1] || "";
        if (!rawHref) continue;
        const absUrl = rawHref.startsWith("http")
          ? rawHref
          : `https://www.mrftyres.com${rawHref.startsWith("/") ? "" : "/"}${rawHref}`;
        const sourceUrl = absUrl.split("?")[0];
        if (seenUrls.has(sourceUrl)) continue;
        seenUrls.add(sourceUrl);

        const rawCode = stripHtml(
          firstMatch(card, [/<span class="tyre-code">([^<]+)<\/span>/i])?.[1] || ""
        );
        const cardTitle = stripHtml(
          firstMatch(card, [/<h3 class="card-tyre-title">([^<]+)<\/h3>/i])?.[1] || ""
        );
        const price = parsePrice(
          firstMatch(card, [
            /tyre-amount[^>]*>[\s\S]*?MRP[\s\S]*?<span class="icon-rupee"><\/span>\s*([\d,]+)/i,
          ])?.[1]
        );
        const rawImg =
          firstMatch(card, [
            /https:\/\/staging\.mrftyres\.com\/images\/tyres\/patterns\/[^"'>]+/i,
          ])?.[0] || "";
        const img = rawImg ? rawImg.trim().replace(/ /g, "%20") : "";
        const slug = decodeURIComponent(sourceUrl.split("/").filter(Boolean).pop() || "");
        validPages.push({ url: sourceUrl, seg: cat.seg, rawCode, cardTitle, price, img, slug });
      }
    } catch {
      // continue with the remaining categories
    }
  }

  // Reuse an official pattern image across stubs of the same pattern.
  const patternImages = new Map();
  for (const page of validPages) {
    if (!page.cardTitle || !page.img) continue;
    const key = slugify(page.cardTitle);
    if (!patternImages.has(key)) patternImages.set(key, page.img);
  }

  return Promise.all(
    validPages.map(async (page) => {
      const meta = MRF_SEGMENTS[page.seg] || { vt: "car", cat: "Passenger Car" };
      const size =
        extractSizeToken(page.rawCode) ||
        extractSizeToken(page.slug) ||
        "Standard";
      const pattern =
        page.cardTitle ||
        mrfPatternFromSlug(page.slug) ||
        "Tyre";
      const isSuv = meta.vt === "car" && /wanderer|markus|ecotred|zvrl|zigma/i.test(pattern);
      const vt = isSuv ? "suv" : meta.vt;
      const img =
        page.img ||
        patternImages.get(slugify(pattern)) ||
        (await mrfOfficialImage(pattern)) ||
        fallbackImage(vt);
      const isTubeType = /\bTT\b/i.test(page.rawCode || page.slug);
      const isTubelessTag = /\bTL\b/i.test(page.rawCode || page.slug);
      const variant = isTubeType ? "TT" : isTubelessTag ? "TL" : "";
      const key = slugify(`${pattern}-${size}${variant ? `-${variant}` : ""}`);
      const displayName = `MRF ${pattern} ${size}${variant ? ` ${variant}` : ""}`.replace(/\s+/g, " ").trim();

      return makeItem({
        id: `oem-mrf-${key.slice(0, 70)}`,
        slug: `mrf-${key.slice(0, 80)}`,
        name: displayName,
        brand: "MRF",
        vehicle_type: vt,
        category: categoryForVehicle(vt),
        tyre_size: size,
        tubeless: isTubeType ? 0 : 1,
        price_inr: page.price,
        mrp_inr: page.price,
        warranty_years: getWarrantyYears("MRF", vt, page.seg),
        description:
          page.price > 0
            ? `${displayName} — official MRF MRP.`
            : `${displayName} — official MRF catalogue; price on request.`,
        image_url: img,
        oem_sku: `${pattern} ${page.rawCode || size}`.replace(/\s+/g, " ").trim(),
        source_url: page.url,
        price_source: page.price > 0 ? "oem_live" : "contact",
      });
    })
  );
}

/* ------------------------------------------------------------------ */
/* JK Tyre (catalogue only, price behind dealer login)                  */
/* ------------------------------------------------------------------ */

function jkJsonLd(html) {
  const blocks = [...html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map(
    (m) => m[1]
  );
  for (const block of blocks) {
    try {
      const parsed = JSON.parse(block);
      const list = Array.isArray(parsed) ? parsed : parsed["@graph"] ? parsed["@graph"] : [parsed];
      const product = list.find((x) => x && (x["@type"] === "Product" || x["@type"]?.includes?.("Product")));
      if (product) return product;
    } catch {
      // ignore malformed block
    }
  }
  return null;
}

function jkSizes(html, isBike) {
  // Only product detail pages carry this table. Category pages must not be
  // scraped for random size-looking strings.
  const after = html.split(/AVAILABLE SIZE\(S\)/i)[1];
  if (!after) return [];
  const section = after.split(/FEATURES/i)[0];
  const found = new Set();
  const carRe = /\b\d{3}\s*\/\s*\d{2}\s*[Zz]?[Rr]\s*\d{2}\b/g;
  const bikeRe = /\b\d{2,3}\s*\/\s*\d{2,3}[-\s]\d{2}\b/g;
  const biasRe = /\b\d\.\d{2}[-\s]\d{2}\b/g;
  const add = (re) => {
    for (const m of section.matchAll(re)) {
      const v = normalizeSize(m[0].replace(/\s+/g, ""));
      if (v.length >= 5) found.add(v);
    }
  };
  add(carRe);
  if (isBike) {
    add(bikeRe);
    add(biasRe);
  }
  return [...found];
}

function jkGalleryImage(html) {
  const gal = html.match(/<div class="justify-around flex h-96\s*">([\s\S]*?)<\/div>/i)?.[1] || "";
  if (!gal) return "";
  const nextImg = gal.match(/\/_next\/image\?url=([^&"']+)/i)?.[1];
  if (nextImg) {
    try {
      return decodeURIComponent(nextImg);
    } catch {
      return "";
    }
  }
  const direct = gal.match(/src="(https:\/\/dwzytf8fljslz\.cloudfront\.net\/[^"?]+)/i)?.[1];
  return direct || "";
}

export async function fetchJk(concurrency = 5) {
  const xml = await fetchText("https://www.jktyre.com/product-sitemap.xml");
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/gi)].map((m) => m[1]);
  const urls = [
    ...new Set(
      locs.filter((u) =>
        /(car-tyres|bike-tyres|light-commercial-vehicle-tyres|small-commercial-vehicle-tyres|truck-bus-radial-tyres|truck-bus-bias-tyres)/i.test(
          u
        )
      )
    ),
  ];

  const rows = await mapLimit(urls, concurrency, async (url) => {
    try {
      const html = await fetchText(url);
      const ld = jkJsonLd(html);
      if (!ld?.name) return null;
      const isBike = /\/bike-tyres\//i.test(url);
      const isSuv = /ranger|dueler|brute/i.test(ld.name) || /ranger|dueler|brute/i.test(url);
      const isCommercial = /(light-commercial|small-commercial|truck-bus)/i.test(url);
      const vt = isBike ? "bike" : isSuv ? "suv" : isCommercial ? "commercial" : "car";
      const sizes = jkSizes(html, isBike);
      if (!sizes.length) return null;
      const ldImg = Array.isArray(ld.image) ? ld.image[0] : ld.image;
      const img = jkGalleryImage(html) || ldImg;
      const desc = stripHtml(ld.description) || `JK Tyre ${ld.name} — official JK Tyre catalogue.`;
      const pattern = String(ld.name).trim();

      return sizes.map((size) =>
        makeItem({
          id: `oem-jk-${slugify(pattern)}-${sizeKey(size)}`,
          slug: `jk-${slugify(pattern)}-${slugify(size)}`,
          name: `JK Tyre ${pattern} ${size}`.replace(/\s+/g, " ").trim(),
          brand: "JK Tyre",
          vehicle_type: vt,
          category: categoryForVehicle(vt),
          tyre_size: size,
          tubeless: 1,
          price_inr: 0,
          mrp_inr: 0,
          warranty_years: getWarrantyYears("JK Tyre", vt),
          description: desc,
          image_url: img || fallbackImage(vt),
          oem_sku: `${slugify(pattern)}-${sizeKey(size)}`,
          source_url: url,
          price_source: "contact",
        })
      );
    } catch {
      return null;
    }
  });

  return rows.flat().filter(Boolean);
}

/* ------------------------------------------------------------------ */
/* Goodyear (catalogue only, price behind dealer login)                */
/* ------------------------------------------------------------------ */

export async function fetchGoodyear(concurrency = 5) {
  const wpItems = await fetchJson(
    "https://www.goodyear.co.in/wp-json/wp/v2/tyre?per_page=100&_fields=slug,link,title,yoast_head_json"
  );
  const entries = (Array.isArray(wpItems) ? wpItems : [])
    .filter((t) => t?.link)
    .map((t) => ({
      url: String(t.link).trim(),
      slug: String(t.slug || "").trim(),
      title: stripHtml(t?.title?.rendered || "")
        .replace(/^Goodyear\s+/i, "")
        .trim(),
      ogImage: String(t?.yoast_head_json?.og_image?.[0]?.url || "").trim(),
      desc: stripHtml(t?.yoast_head_json?.description || ""),
    }));

  const rows = await mapLimit(entries, concurrency, async (entry) => {
    try {
      const { url } = entry;
      const html = await fetchText(url);
      const title =
        entry.title ||
        stripHtml(
          firstMatch(html, [/<h1[^>]*>([\s\S]*?)<\/h1>/i])?.[1] ||
            firstMatch(html, [/<title[^>]*>([\s\S]*?)<\/title>/i])?.[1] ||
            ""
        )
          .split("|")[0]
          .replace(/^Goodyear\s+/i, "")
          .trim();
      if (!title) return null;

      const sizes = [
        ...new Set(
          [...html.matchAll(/<div class="col-4 subtitle-small">\s*([^<]+?)\s*<\/div>/gi)]
            .map((m) => stripHtml(m[1]))
            .map((v) => v.match(/^(\d{3}\/\d{2}\s*R\d{2})/i)?.[1] || "")
            .filter(Boolean)
            .map((v) => normalizeSize(v))
        ),
      ];
      if (!sizes.length) return null;

      const ogImage =
        entry.ogImage ||
        firstMatch(html, [/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i])?.[1] ||
        "";
      const uploadImage = firstMatch(html, [
        /https:\/\/assets\.goodyear\.co\.in\/uploads\/[^"'\s>]+\.(?:png|jpg|jpeg|webp)/i,
      ])?.[0];
      const img = ogImage || uploadImage || "";
      const desc =
        entry.desc ||
        stripHtml(
          firstMatch(html, [/<meta[^>]+name="description"[^>]+content="([^"]+)"/i])?.[1] || ""
        );
      const isSuv = /suv|wrangler|silenttrac|maxguard-suv/i.test(url);
      const vt = isSuv ? "suv" : "car";
      const slug = entry.slug || url.split("/").filter(Boolean).pop() || slugify(title);

      return sizes.map((raw) =>
        makeItem({
          id: `oem-gy-${slugify(slug)}-${sizeKey(raw)}`,
          slug: `goodyear-${slugify(slug)}-${slugify(raw)}`,
          name: `Goodyear ${title} ${raw}`.replace(/\s+/g, " ").trim(),
          brand: "Goodyear",
          vehicle_type: vt,
          category: categoryForVehicle(vt),
          tyre_size: normalizeSize(raw),
          tubeless: 1,
          price_inr: 0,
          mrp_inr: 0,
          warranty_years: 5,
          description: desc || `Goodyear ${title} ${raw} — official Goodyear India catalogue.`,
          image_url: img || fallbackImage(vt),
          oem_sku: `${slugify(slug)}-${sizeKey(raw)}`,
          source_url: url,
          price_source: "contact",
        })
      );
    } catch {
      return null;
    }
  });

  return rows.flat().filter(Boolean);
}

/* ------------------------------------------------------------------ */
/* Michelin (official India catalogue with public per-size prices)     */
/* ------------------------------------------------------------------ */

/**
 * Michelin's Astro pages embed serialized product data in island props
 * (`props="..."`, HTML-escaped, wrapped as [type, value] tuples).
 * The main product island carries `articles` (one per size variant, each
 * with geoBox, load/speed index and an INR price); images live on the
 * product object's `_images`.
 */
export function michelinProductData(html) {
  // Only XML entities belong to the island attribute. decodeEntities() also
  // expands &#34;/numeric entities, which would corrupt the embedded JSON.
  const decode = (v) =>
    String(v)
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&");

  const unwrap = (node) => {
    if (Array.isArray(node)) {
      if (node.length === 2 && typeof node[0] === "number") return unwrap(node[1]);
      return node.map(unwrap);
    }
    if (node && typeof node === "object") {
      const out = {};
      for (const [k, v] of Object.entries(node)) out[k] = unwrap(v);
      return out;
    }
    return node;
  };

  let articles = null;
  let images = [];
  for (const m of html.matchAll(/props="([^"]*)"/g)) {
    let parsed;
    try {
      parsed = JSON.parse(decode(m[1]));
    } catch {
      continue;
    }
    const walk = (o) => {
      if (!o || typeof o !== "object") return;
      if (Array.isArray(o)) {
        for (const v of o) walk(v);
        return;
      }
      if (!articles && Array.isArray(o.articles)) {
        articles = { name: String(unwrap(o.name) || ""), list: unwrap(o.articles) };
      }
      if (!images.length && Array.isArray(o._images)) {
        images = unwrap(o._images);
      }
      for (const v of Object.values(o)) walk(v);
    };
    walk(parsed);
  }
  return { articles, images };
}

export async function fetchMichelin(concurrency = 5) {
  const xml = await fetchText("https://www.michelin.in/sitemap.xml");
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/gi)].map((m) => m[1]);
  const urls = [
    ...new Set(
      locs.filter((u) => /\/(auto|motorbike)\/tyres\/michelin-[^/]+$/i.test(u))
    ),
  ];

  const rows = await mapLimit(urls, concurrency, async (url) => {
    try {
      const html = await fetchText(url);
      const { articles, images } = michelinProductData(html);
      if (!articles?.list?.length) return null;

      const pattern = articles.name || "Tyre";
      const isBike = /\/motorbike\//i.test(url);
      const vt = isBike ? "bike" : /suv|4x4/i.test(pattern) ? "suv" : "car";
      const hero =
        images.find((i) => typeof i?.url === "string" && i.url.startsWith("https://"))?.url || "";

      return articles.list
        .filter((a) => a && a.active !== false && Number(a.price?.value) > 0)
        .map((a) => {
          const size = normalizeSize(
            extractSizeToken(a.geoBox || a.title || "") || a.geoBox || ""
          );
          if (!size) return null;
          const price = Math.round(Number(a.price.value));
          const load = String(a.loadIndexDisplay || a.loadIndex || "").trim();
          const speed = String(a.speedIndex || "").trim();
          const spec = `${load}${speed}`.trim();
          return makeItem({
            id: `oem-michelin-${slugify(`${pattern}-${size}-${spec || a.cai || a.ean}`)}`,
            slug: `michelin-${slugify(pattern)}-${slugify(size)}-${slugify(spec || a.cai || "")}`,
            name: `Michelin ${pattern} ${size}${spec ? ` ${spec}` : ""}`.replace(/\s+/g, " ").trim(),
            brand: "Michelin",
            vehicle_type: vt,
            category: categoryForVehicle(vt),
            tyre_size: size,
            tubeless: 1,
            price_inr: price,
            mrp_inr: price,
            warranty_years: getWarrantyYears("Michelin", vt),
            description: `Michelin ${pattern} ${size}${spec ? ` ${spec}` : ""} — official Michelin India price.`,
            image_url: hero || fallbackImage(vt),
            oem_sku: String(a.ean || a.cai || a.title || ""),
            source_url: url,
            price_source: "oem_live",
          });
        })
        .filter(Boolean);
    } catch {
      return null;
    }
  });

  return rows.flat().filter(Boolean);
}

/* ------------------------------------------------------------------ */
/* Continental (official India product API, no published prices)        */
/* ------------------------------------------------------------------ */

/**
 * Continental's AEM product pages read a public product-search API:
 *
 *   GET /v1/continental/in/en/plt/sbs/?zmi_mkt_text_long=<pattern>
 *        &articles=true&req=rimDiameterInch&req=dimensionHistorical
 *
 * The key ships in the page markup, so this is the same feed the site uses.
 * India PLT range = 6 patterns / 102 size variants. The brand publishes no
 * retail prices anywhere, so every row is contact-only.
 */
export const CONTINENTAL_API = "https://api.productsearch.continental-tires.com/v1/continental/in/en/plt/sbs/";
export const CONTINENTAL_KEY = "eln1kj8v4j1GTfrTxIbnr4sbE52nfRSu9DMoltTp";
export const CONTINENTAL_CF =
  "https://www.continental-tires.com/content/dam/conti-tires-cms/continental/product-content-fragments/in/en/products/plt.list-cf.json";

export const CONTINENTAL_PATTERNS = [
  { name: "UltraContact UC6", slug: "ultracontact-uc6", vehicle: "car" },
  { name: "ComfortContact CC6", slug: "comfortcontact-cc6", vehicle: "car" },
  { name: "PremiumContact 6", slug: "premiumcontact-6", vehicle: "car" },
  { name: "CrossContact AX6", slug: "crosscontact-ax6", vehicle: "suv" },
  { name: "CrossContact H/T", slug: "crosscontact-h-t", vehicle: "suv" },
  { name: "CrossContact A/T2", slug: "crosscontact-a-t2", vehicle: "suv" },
];

export async function fetchContinental() {
  const cf = await fetchJson(CONTINENTAL_CF).catch(() => ({ contentFragments: [] }));
  const images = new Map(
    (cf.contentFragments || []).map((f) => [
      f.name,
      f?.elements?.productImage ? `https://www.continental-tires.com${f.elements.productImage}` : "",
    ])
  );

  const rows = await mapLimit(CONTINENTAL_PATTERNS, 3, async (pattern) => {
    try {
      const qs = new URLSearchParams();
      qs.set("zmi_mkt_text_long", pattern.name);
      qs.set("articles", "true");
      qs.append("req", "rimDiameterInch");
      qs.append("req", "dimensionHistorical");
      const res = await fetch(`${CONTINENTAL_API}?${qs}`, {
        headers: { "x-api-key": CONTINENTAL_KEY, accept: "application/json" },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const product = (data.products || []).find((p) => p.zmi_mkt_text_long === pattern.name);
      if (!product?.articles?.length) return null;

      const image = images.get(pattern.slug) || fallbackImage(pattern.vehicle);
      const sourceUrl = `https://www.continental-tires.com/in/en/products/car/tyres/${pattern.slug}/`;

      return product.articles
        .map((a) => {
          const width = String(a.widthMM || "").trim();
          const aspect = String(a.aspectRatio || "").trim();
          const rim = String(a.rimDiameterInch || "").trim();
          const service = String(a.loadSpeedIndex || "").trim();
          if (!width || !rim || !service) return null;
          const size = aspect ? `${width}/${aspect}R${rim}` : `${width}R${rim}`;
          const tubeless = a.tyreType === "TUBELESS" || a.tyreTypeKey === "TL";
          return makeItem({
            id: `oem-continental-${slugify(`${pattern.slug}-${size}-${service}`)}`,
            slug: `continental-${slugify(pattern.name)}-${slugify(size)}-${slugify(service)}`,
            name: `Continental ${pattern.name} ${size} ${service}`,
            brand: "Continental",
            vehicle_type: pattern.vehicle,
            category: categoryForVehicle(pattern.vehicle),
            tyre_size: size,
            tubeless: tubeless ? 1 : 0,
            price_inr: 0,
            mrp_inr: 0,
            warranty_years: 5,
            description: `Continental ${pattern.name} ${size} ${service} — official Continental India catalogue.`,
            image_url: image,
            oem_sku: String(a.artNo11Digit || a.ean || a.ID || ""),
            source_url: sourceUrl,
            price_source: "contact",
          });
        })
        .filter(Boolean);
    } catch {
      return null;
    }
  });

  return rows.flat().filter(Boolean);
}

/* ------------------------------------------------------------------ */
/* Yokohama (official India size charts; API is auth-gated)            */
/* ------------------------------------------------------------------ */

/**
 * Yokohama India's Angular app talks to `customapi.yokohama-india.com/website/*`
 * with the public header `IsPublic: true` (no login, cookie, or Bearer token).
 * We join two fast endpoints in memory — zero Playwright/Chromium required:
 *   1. /product/get-product-by-vehicletype?page=1&limit=50 (patterns, images, size IDs)
 *   2. /tyre-size/get?page=1&limit=200&status=ACTIVE         (dimensions & speed symbol)
 *
 * Yokohama publishes no retail prices, so rows use price_inr = 0 and
 * price_source = "contact". If the live API fails and a reviewed snapshot is
 * supplied, we fall back to that snapshot so a transient outage never empties
 * the catalogue.
 */
export function yokohamaSize(raw) {
  return String(raw || "")
    .toUpperCase()
    .replace(/\s*(R|RF)\s*(\d{2})\b/, "R$2") // "205/70 R15" / "195/55 RF16" -> ...R15/R16
    .replace(/\s+/g, "")
    .replace(/^(\d{2})X(\d+(?:\.\d+)?)R/, "$1X$2R") // flotation 31X10.5 R15
    .trim();
}

function fetchYokohamaFromSnapshot(snapshot) {
  const rows = Array.isArray(snapshot?.rows) ? snapshot.rows : [];
  const items = rows.map((row) => {
    const size = yokohamaSize(row.size);
    const service = `${row.load || ""}${row.speed || ""}`.trim();
    if (!size || !service) return null;
    const isRft = /\bRF\d{2}\b/i.test(row.size);
    const vt = row.vehicle === "suv" ? "suv" : "car";
    const label = `${row.pattern}${isRft ? " RFT" : ""}`;
    return makeItem({
      id: `oem-yokohama-${slugify(`${row.pattern_no || row.pattern}-${size}-${service}${isRft ? "-rft" : ""}`)}`,
      slug: `yokohama-${slugify(label)}-${slugify(size)}-${slugify(service)}`,
      name: `Yokohama ${label} ${size} ${service}`.replace(/\s+/g, " "),
      brand: "Yokohama",
      vehicle_type: vt,
      category: categoryForVehicle(vt),
      tyre_size: size,
      tubeless: 1,
      price_inr: 0,
      mrp_inr: 0,
      warranty_years: 5,
      description: `Yokohama ${label} ${size} ${service}${isRft ? " (run-flat)" : ""} — official Yokohama India catalogue.`,
      image_url: row.image_url || fallbackImage(vt),
      oem_sku: `${row.pattern_no || ""}-${size}-${service}${isRft ? "-RFT" : ""}`,
      source_url: row.source_url || "https://www.yokohama-india.com/",
      price_source: "contact",
    });
  });
  return items.filter(Boolean);
}

export async function fetchYokohama(snapshot) {
  const apiBase = "https://customapi.yokohama-india.com/website";
  const headers = { "User-Agent": UA, IsPublic: "true", Accept: "application/json" };

  try {
    const [prodRes, sizeRes] = await Promise.all([
      fetch(`${apiBase}/product/get-product-by-vehicletype?page=1&limit=50`, {
        headers,
        signal: AbortSignal.timeout(12000),
      }),
      fetch(`${apiBase}/tyre-size/get?page=1&limit=200&status=ACTIVE`, {
        headers,
        signal: AbortSignal.timeout(12000),
      }),
    ]);

    if (!prodRes.ok || !sizeRes.ok) {
      throw new Error(`Yokohama API HTTP ${prodRes.status}/${sizeRes.status}`);
    }

    const prodJson = await prodRes.json();
    const sizeJson = await sizeRes.json();
    const products = Array.isArray(prodJson?.data?.products) ? prodJson.data.products : [];
    const sizeRows = Array.isArray(sizeJson?.data?.result) ? sizeJson.data.result : [];
    if (!products.length || !sizeRows.length) {
      throw new Error("Yokohama API returned empty product or size list");
    }

    const sizeById = new Map();
    for (const s of sizeRows) {
      if (s?.id == null || s.is_deleted) continue;
      sizeById.set(s.id, s);
    }

    const seen = new Set();
    const items = [];

    for (const p of products) {
      const title = String(p.title || "").trim();
      const patternNo = String(p.pattern_number || "").trim();
      const slug = String(p.slug || slugify(title)).trim();
      if (!title) continue;

      const label = patternNo && !title.toLowerCase().includes(patternNo.toLowerCase())
        ? `${title} ${patternNo}`
        : title;
      const vt = /geolandar|suv|x-cv|x-at|\bat\b|\bmt\b/i.test(`${title} ${p.brand_name || ""}`)
        ? "suv"
        : "car";
      const cleanMedia =
        (Array.isArray(p.product_media)
          ? p.product_media.find((m) => m?.type === "image" && m?.url)
          : null) ||
        (Array.isArray(p.product_media)
          ? p.product_media.find((m) => m?.type !== "youtube" && m?.url)
          : null);
      const mediaPath = cleanMedia?.url ? String(cleanMedia.url).trim() : "";
      const imageUrl = mediaPath
        ? /^https?:\/\//i.test(mediaPath)
          ? encodeURI(decodeURI(mediaPath))
          : encodeURI(`https://customapi.yokohama-india.com/${mediaPath.replace(/^\/+/, "")}`)
        : fallbackImage(vt);
      const sourceUrl = `https://www.yokohama-india.com/${slugify(p.brand_name || slug)}/${slug}`;
      const desc = String(p.description || "")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 180);

      for (const link of Array.isArray(p.tyre_size) ? p.tyre_size : []) {
        const s = sizeById.get(link?.id);
        if (!s) continue;
        const w = String(s.width_size_name || "").trim();
        const ar = String(s.aspect_ratio || "").trim();
        const rim = String(s.rim_diameter || (s.rim_size ? `R${s.rim_size}` : "")).trim();
        const speed = String(s.speed_symbol || "").trim().toUpperCase();
        if (!w || !rim) continue;
        const rawSize = ar ? `${w}/${ar}${rim}` : `${w}${rim}`;
        const size = yokohamaSize(rawSize);
        const key = `${patternNo || title}-${size}-${speed}`.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);

        items.push(
          makeItem({
            id: `oem-yokohama-${slugify(`${patternNo || title}-${size}${speed ? `-${speed}` : ""}`)}`,
            slug: `yokohama-${slugify(label)}-${slugify(size)}${speed ? `-${slugify(speed)}` : ""}`,
            name: `Yokohama ${label} ${size}${speed ? ` ${speed}` : ""}`.replace(/\s+/g, " "),
            brand: "Yokohama",
            vehicle_type: vt,
            category: categoryForVehicle(vt),
            tyre_size: size,
            tubeless: 1,
            price_inr: 0,
            mrp_inr: 0,
            warranty_years: 5,
            description: desc
              ? `Yokohama ${label} ${size}${speed ? ` ${speed}` : ""} — ${desc}`
              : `Yokohama ${label} ${size}${speed ? ` ${speed}` : ""} — official Yokohama India catalogue.`,
            image_url: imageUrl,
            oem_sku: `${patternNo || title}-${size}${speed ? `-${speed}` : ""}`,
            source_url: sourceUrl,
            price_source: "contact",
          })
        );
      }
    }

    if (items.length > 0) return items;
    throw new Error("Yokohama API join produced 0 items");
  } catch (err) {
    if (snapshot) return fetchYokohamaFromSnapshot(snapshot);
    throw err;
  }
}
