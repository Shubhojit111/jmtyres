import { env } from '../config/env.js';
import { getDb } from '../config/db.js';
import { paymentConfig } from '../config/razorpay.js';
import { notificationMode, emailConfigured } from '../config/email.js';
import { storageMode } from '../config/storage.js';
import { seedDemoProducts } from '../services/demoSeedService.js';
import { auditLogs } from '../models/AuditLogModel.js';
import { notificationLogs } from '../models/NotificationModel.js';
import { defaultMailTemplates, getMailTemplates, mailSettingsCollection, mailTemplateSchema, renderMailTemplate } from '../services/mailTemplateService.js';
import { notify } from '../services/notificationService.js';
import { parse, ApiError } from '../utils/validation.js';
import { send } from '../utils/http.js';

export function settings(_req,res) {
  send(res,{payment:paymentConfig(),notifications:notificationMode(),images:storageMode(),callPhone:env.callPhone,whatsAppPhone:env.whatsAppPhone});
}
export async function seedDemo(req,res) {
  const result=await seedDemoProducts();
  const db=await getDb();
  await auditLogs(db).insertOne({type:'seed_demo_products',actorId:req.actor._id,createdAt:new Date()});
  send(res,result);
}
export async function notifications(_req,res) {
  const db=await getDb();
  // Explicit projection: never leak internal fields or future sensitive payloads.
  const docs=await notificationLogs(db).find({},{projection:{key:1,channel:1,recipient:1,subject:1,message:1,link:1,status:1,error:1,createdAt:1,updatedAt:1}}).sort({createdAt:-1}).limit(70).toArray();
  send(res,{items:docs.map(({_id,...fields})=>({id:String(_id),...fields}))});
}
export async function audit(_req,res) {
  const db=await getDb();
  const docs=await auditLogs(db).find().sort({createdAt:-1}).limit(80).toArray();
  send(res,{items:docs.map(({_id,...fields})=>({id:String(_id),...fields,actorId:fields.actorId?String(fields.actorId):null}))});
}
export async function getMailSettings(_req, res) {
  const db = await getDb();
  const templates = await getMailTemplates(db);
  send(res, {
    templates,
    defaults: defaultMailTemplates,
    smtpConfigured: emailConfigured(),
    mode: notificationMode(),
  });
}
export async function updateMailSettings(req, res) {
  const db = await getDb();
  const data = parse(mailTemplateSchema, req.body);
  const time = new Date();
  await mailSettingsCollection(db).updateOne(
    { _id: 'mail_templates' },
    { $set: { ...data, updatedAt: time, updatedBy: req.actor._id } },
    { upsert: true },
  );
  await auditLogs(db).insertOne({ type: 'update_mail_settings', actorId: req.actor._id, createdAt: time });
  send(res, { templates: await getMailTemplates(db) });
}
export async function sendTestMail(req, res) {
  const recipient = String(req.body?.email || req.actor?.email || env.ownerEmail || '').trim();
  if (recipient.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
    throw new ApiError(400, 'Enter a valid recipient email address.');
  }
  const db = await getDb();
  const tpl = await getMailTemplates(db);
  const sampleVars = {
    orderId: 'JM-ORD-SAMPLE-01',
    invoiceNumber: 'INV-SAMPLE-01',
    customerName: req.actor?.name || 'Customer',
    items: 'MRF ZVTV 185/65 R15 × 2',
    total: '₹9,800',
    paymentMethod: 'Online (UPI)',
    paymentStatus: 'paid',
    address: 'Mulund West, Mumbai 400080',
  };
  const subject = `[TEST] ${renderMailTemplate(tpl.orderPlacedSubject, sampleVars)}`;
  const message = [
    renderMailTemplate(tpl.orderPlacedGreeting, sampleVars),
    renderMailTemplate(tpl.orderPlacedBody, sampleVars),
    renderMailTemplate(tpl.orderPlacedFooter, sampleVars),
  ].filter((p) => String(p || '').trim()).join('\n\n');
  const result = await notify({
    key: `test-mail:${Date.now()}`,
    recipient,
    subject,
    message,
  });
  if (result.status === 'failed') {
    throw new ApiError(502, `SMTP could not send the test email: ${result.error || 'check the SMTP host, port, user and password.'}`);
  }
  send(res, { ok: true, recipient, status: result.status, smtpConfigured: emailConfigured() });
}
