import { getDb, objectId } from '../config/db.js';
import { products, productSchema } from '../models/ProductModel.js';
import { purchaseRequests } from '../models/PurchaseRequestModel.js';
import { auditLogs } from '../models/AuditLogModel.js';
import { publicProduct, getProduct, formatSize } from '../services/catalogService.js';
import { updateStock } from '../services/commerceService.js';
import { ApiError, escapeRegex, parse, safeInt, slugify } from '../utils/validation.js';
import { searchParams, send } from '../utils/http.js';
import * as XLSX from 'xlsx';

export async function list(req,res) {
  const q=searchParams(req);
  const filter={};const term=String(q.get('q') || '').trim().slice(0,70);
  if (term) filter.$or=[{name:{$regex:escapeRegex(term),$options:'i'}},{sku:{$regex:escapeRegex(term),$options:'i'}}];
  if (q.get('status')==='active') filter.active=true;
  if (q.get('status')==='inactive') filter.active=false;
  const page=safeInt(q.get('page'),1,1,10000);
  const limit=safeInt(q.get('limit'),15,1,50);
  const db=await getDb();
  const [docs,total]=await Promise.all([
    products(db).find(filter).sort({createdAt:-1}).skip((page-1)*limit).limit(limit).toArray(),
    products(db).countDocuments(filter),
  ]);
  send(res,{items:docs.map(publicProduct),total,page,pages:Math.ceil(total/limit)});
}
export async function create(req,res) {
  const data=parse(productSchema,req.body);
  const db=await getDb();const timestamp=new Date();
  const slug=`${data.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,78)}-${data.sku.toLowerCase().replace(/[^a-z0-9]+/g,'-')}`;
  const product={...data,slug,tyre:{...data.tyre,size:formatSize(data.tyre)},lowStockAlerted:data.stockQty<5 && data.stockQty>0,lowStockCycle:0,createdAt:timestamp,updatedAt:timestamp};
  product._id=(await products(db).insertOne(product)).insertedId;
  await auditLogs(db).insertOne({type:'create_product',actorId:req.actor._id,productId:product._id,createdAt:timestamp});
  send(res,{product:publicProduct(product)},201);
}
export async function detail(req,res) {send(res,{product:await getProduct(req.params.id,true)});}
export async function stock(req,res) {send(res,await updateStock(req.params.id,req.actor,req.body.stockQty));}
export async function update(req,res) {
  const id=objectId(req.params.id);if(!id)throw new ApiError(400,'Invalid product ID.');
  const db=await getDb();
  const old=await products(db).findOne({_id:id});if(!old)throw new ApiError(404,'Product not found.');
  const data=parse(productSchema,req.body);
  const {stockQty,...fields}=data;
  await products(db).updateOne({_id:id},{$set:{...fields,tyre:{...fields.tyre,size:formatSize(fields.tyre)},updatedAt:new Date()}});
  if (stockQty!==old.stockQty) await updateStock(req.params.id,req.actor,stockQty);
  await auditLogs(db).insertOne({type:'edit_product',actorId:req.actor._id,productId:id,createdAt:new Date()});
  send(res,{product:await getProduct(req.params.id,true)});
}
const BULK_ALIASES = {
  name: ['name', 'productname', 'product', 'title', 'tyrename'],
  sku: ['sku', 'productcode', 'code', 'skucode'],
  brand: ['brand', 'make', 'manufacturer'],
  category: ['category', 'type', 'vehicletype'],
  description: ['description', 'desc', 'details'],
  price: ['price', 'priceinr', 'sellingprice', 'amount', 'mrp', 'rate'],
  stock: ['stock', 'stockqty', 'quantity', 'qty', 'available'],
  width: ['width', 'widthmm', 'sectionwidth'],
  aspectRatio: ['aspectratio', 'profile', 'ratio'],
  rimDiameter: ['rimdiameter', 'rim', 'rimsize', 'diameter'],
  loadIndex: ['loadindex', 'load', 'li'],
  speedRating: ['speedrating', 'speed', 'sr'],
  tyreType: ['tyretype', 'tyretype', 'construction', 'tubeless'],
  imageUrl: ['imageurl', 'image', 'photo', 'picture', 'img'],
  active: ['active', 'published', 'status'],
  featured: ['featured', 'homepage'],
  isDemo: ['isdemo', 'demo', 'sample'],
};
const cleanKey = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const pick = (row, key) => {
  const aliases = BULK_ALIASES[key] || [key];
  for (const [rawKey, value] of Object.entries(row)) {
    if (aliases.includes(cleanKey(rawKey))) return value;
  }
  return '';
};
const boolValue = (value, fallback = false) => {
  if (value === '' || value === null || value === undefined) return fallback;
  return ['true', '1', 'yes', 'y', 'active', 'published', 'show'].includes(String(value).trim().toLowerCase());
};
const numberValue = value => Number(String(value ?? '').replace(/[^0-9.]/g, ''));
const integerValue = value => Math.round(numberValue(value));

export async function bulkUpload(req, res) {
  const file = req.imageFile;
  if (!file || typeof file.arrayBuffer !== 'function') throw new ApiError(400, 'Choose an Excel (.xlsx/.xls) or CSV file.');
  if (file.size > 6 * 1024 * 1024) throw new ApiError(413, 'The spreadsheet must be 6 MB or smaller.');
  if (!/\.(xlsx|xls|csv)$/i.test(file.name || '')) throw new ApiError(400, 'Use an .xlsx, .xls or .csv file.');
  let rows;
  try {
    const workbook = XLSX.read(Buffer.from(await file.arrayBuffer()), { type: 'buffer' });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    if (!sheet) throw Error('The workbook has no sheets.');
    rows = XLSX.utils.sheet_to_json(sheet, { defval: '', raw: false });
  } catch (error) {
    throw new ApiError(400, `Could not read the spreadsheet: ${String(error.message || error).slice(0, 160)}`);
  }
  if (!rows.length) throw new ApiError(400, 'The first sheet has no data rows.');
  if (rows.length > 1000) throw new ApiError(400, 'Import at most 1,000 rows at a time.');
  const db = await getDb();
  const timestamp = new Date();
  // Bounded projections: avoid loading an arbitrarily large catalogue into memory.
  // When the scan hits the cap, new rows fall back to direct indexed lookups.
  const SCAN_LIMIT = 20000;
  const existingSkus = new Set((await products(db).find({}, { projection: { sku: 1, _id: 0 } }).limit(SCAN_LIMIT).toArray()).map(item => item.sku));
  const existingSlugs = new Set((await products(db).find({}, { projection: { slug: 1, _id: 0 } }).limit(SCAN_LIMIT).toArray()).map(item => item.slug));
  const cappedScan = existingSkus.size >= SCAN_LIMIT || existingSlugs.size >= SCAN_LIMIT;
  const errors = [];
  let inserted = 0;
  let skipped = 0;
  for (let index = 0; index < rows.length; index += 1) {
    const rowNumber = index + 2;
    const row = rows[index];
    try {
      const name = String(pick(row, 'name')).trim().slice(0, 120);
      const brand = String(pick(row, 'brand')).trim().slice(0, 60);
      const rawSku = String(pick(row, 'sku')).trim().replace(/\s+/g, '-').replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 64);
      const sku = rawSku || `BULK-${timestamp.getTime()}-${rowNumber}`;
      const duplicateSku = existingSkus.has(sku) || (cappedScan && Boolean(await products(db).findOne({ sku }, { projection: { _id: 1 } })));
      if (duplicateSku) { skipped += 1; errors.push({ row: rowNumber, message: `SKU ${sku} already exists; row skipped.` }); continue; }
      const width = integerValue(pick(row, 'width'));
      const aspectRatio = integerValue(pick(row, 'aspectRatio'));
      const rimDiameter = integerValue(pick(row, 'rimDiameter'));
      const price = numberValue(pick(row, 'price'));
      const stockQty = integerValue(pick(row, 'stock'));
      const category = String(pick(row, 'category') || 'Car').trim().slice(0, 60);
      const tyreType = String(pick(row, 'tyreType') || 'Tubeless radial').trim().slice(0, 50);
      const description = String(pick(row, 'description') || `${brand} ${name} in ${width}/${aspectRatio} R${rimDiameter} ${tyreType}. Confirm final fitment and price with the shop.`).trim().slice(0, 3500);
      const imageUrl = String(pick(row, 'imageUrl')).trim().slice(0, 1000);
      const candidate = {
        name, sku, brand, category, description,
        pricePaise: Math.round(price * 100), stockQty,
        images: imageUrl ? [{ url: imageUrl, alt: `${name} tyre` }] : [],
        tyre: {
          width, aspectRatio, rimDiameter,
          loadIndex: String(pick(row, 'loadIndex')).trim().slice(0, 12),
          speedRating: String(pick(row, 'speedRating')).trim().slice(0, 12),
          type: tyreType,
        },
        compatibility: [],
        active: boolValue(pick(row, 'active'), true),
        isDemo: boolValue(pick(row, 'isDemo'), false),
        featured: boolValue(pick(row, 'featured'), false),
      };
      const parsed = productSchema.safeParse(candidate);
      if (!parsed.success) throw Error(parsed.error.issues.map(issue => `${issue.path.join('.')}: ${issue.message}`).slice(0, 3).join('; '));
      let slug = `${slugify(name)}-${slugify(sku)}`.slice(0, 120);
      let suffix = 1;
      const slugExists = async value => existingSlugs.has(value) || (cappedScan && Boolean(await products(db).findOne({ slug: value }, { projection: { _id: 1 } })));
      while (await slugExists(slug)) { slug = `${slugify(name)}-${slugify(sku)}-${suffix}`.slice(0, 120); suffix += 1; }
      const product = {
        ...parsed.data,
        slug,
        tyre: { ...parsed.data.tyre, size: formatSize(parsed.data.tyre) },
        lowStockAlerted: parsed.data.stockQty > 0 && parsed.data.stockQty < 5,
        lowStockCycle: 0,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      const result = await products(db).insertOne(product);
      existingSkus.add(sku);
      existingSlugs.add(slug);
      inserted += 1;
      await auditLogs(db).insertOne({ type: 'bulk_create_product', actorId: req.actor._id, productId: result.insertedId, sku, createdAt: timestamp });
    } catch (error) {
      errors.push({ row: rowNumber, message: String(error.message || error).slice(0, 220) });
    }
  }
  send(res, {
    inserted,
    skipped,
    failed: errors.filter(error => !/skipped/i.test(error.message)).length,
    total: rows.length,
    errors: errors.slice(0, 40),
    message: `${inserted} product${inserted === 1 ? '' : 's'} added. ${skipped ? `${skipped} duplicate SKU row${skipped === 1 ? '' : 's'} skipped. ` : ''}${errors.length && !skipped ? 'Check the row errors below.' : ''}`.trim(),
  });
}

export async function remove(req,res) {
  const id=objectId(req.params.id);if(!id)throw new ApiError(400,'Invalid product ID.');
  const db=await getDb();
  const refs=await purchaseRequests(db).countDocuments({productId:id});
  const result=refs ? await products(db).updateOne({_id:id},{$set:{active:false,deletedAt:new Date()}}) : await products(db).deleteOne({_id:id});
  if(!result.matchedCount && !result.deletedCount)throw new ApiError(404,'Product not found.');
  await auditLogs(db).insertOne({type:refs?'archive_product':'delete_product',actorId:req.actor._id,productId:id,createdAt:new Date()});
  send(res,{deleted:true,archived:!!refs});
}
