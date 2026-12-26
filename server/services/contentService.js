import { getDb } from '../config/db.js';
import { parse } from '../utils/validation.js';
import { siteContent, contentSchema, defaultHome } from '../models/SiteContentModel.js';
import { businessSettings, businessSchema, invoiceLogoSchema, defaultBusiness, toEditable, toPublic } from '../models/BusinessModel.js';
import { auditLogs } from '../models/AuditLogModel.js';

export { defaultHome };
export async function getHomeContent() {
  const db = await getDb();
  const doc = await siteContent(db).findOne({_id:'home'});
  return {...defaultHome,...(doc ? Object.fromEntries(Object.entries(doc).filter(([key]) => key !== '_id' && key !== 'updatedBy' && key !== 'updatedAt')) : {})};
}
export async function updateHomeContent(input, admin) {
  const data = parse(contentSchema,input);
  const db = await getDb();
  await siteContent(db).updateOne({_id:'home'},{$set:{...data,updatedBy:admin._id,updatedAt:new Date()}},{upsert:true});
  await auditLogs(db).insertOne({type:'update_home_content',actorId:admin._id,createdAt:new Date()});
  return data;
}
export async function getBusiness() {
  const db = await getDb();
  const doc = await businessSettings(db).findOne({_id:'business'});
  return toPublic(doc || defaultBusiness);
}
export async function getBusinessEditable() {
  const db = await getDb();
  const doc = await businessSettings(db).findOne({_id:'business'});
  return toEditable(doc || defaultBusiness);
}
export async function updateBusiness(input, admin) {
  const data = parse(businessSchema,input);
  const db = await getDb();
  await businessSettings(db).updateOne({_id:'business'},{$set:{...data,updatedBy:admin._id,updatedAt:new Date()}},{upsert:true});
  await auditLogs(db).insertOne({type:'update_business_settings',actorId:admin._id,createdAt:new Date()});
  return toEditable(data);
}
/** Change (or clear, for the built-in mark) the invoice logo shown top-left
 * on every invoice. Uploaded images come from POST /api/admin/products/images. */
export async function updateInvoiceLogo(input, admin) {
  const { logoUrl } = parse(invoiceLogoSchema, input);
  const db = await getDb();
  await businessSettings(db).updateOne({_id:'business'},{$set:{invoiceLogo:logoUrl,updatedBy:admin._id,updatedAt:new Date()}},{upsert:true});
  await auditLogs(db).insertOne({type:'update_invoice_logo',actorId:admin._id,createdAt:new Date()});
  return { invoiceLogo: logoUrl };
}
