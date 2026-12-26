import { z } from 'zod';

export const defaultMailTemplates = Object.freeze({
  orderPlacedEnabled: true,
  orderPlacedSubject: 'Order Confirmed · {{orderId}} | J.M. Tyre Services',
  orderPlacedGreeting: 'Hi {{customerName}},',
  orderPlacedBody:
    'Thank you for your order with J.M. Tyre Services!\n\nYour order {{orderId}} (Invoice {{invoiceNumber}}) has been received and is being processed.\n\nItems:\n{{items}}\n\nTotal Amount: {{total}}\nPayment: {{paymentMethod}} ({{paymentStatus}})\n\nWe will notify you as your tyres are packed, dispatched, or ready for fitting at our Mulund West workshop.',
  orderPlacedFooter:
    'Track your order and download your invoice anytime from your account dashboard.',
  orderStatusEnabled: true,
  orderStatusSubject: 'Order {{status}} · {{orderId}}',
  orderStatusBody:
    'Hi {{customerName}},\n\nYour order {{orderId}} is now {{status}}.\n\n{{statusNote}}',
});

export const mailTemplateSchema = z
  .object({
    orderPlacedEnabled: z.boolean(),
    orderPlacedSubject: z.string().trim().min(1).max(180),
    orderPlacedGreeting: z.string().trim().max(180),
    orderPlacedBody: z.string().trim().min(1).max(3000),
    orderPlacedFooter: z.string().trim().max(500),
    orderStatusEnabled: z.boolean(),
    orderStatusSubject: z.string().trim().min(1).max(180),
    orderStatusBody: z.string().trim().min(1).max(2000),
  })
  .strict();

export const mailSettingsCollection = (db) => db.collection('site_settings');

export async function getMailTemplates(db) {
  const doc = await mailSettingsCollection(db).findOne({ _id: 'mail_templates' });
  const { _id, updatedAt, updatedBy, ...rest } = doc || {};
  return { ...defaultMailTemplates, ...rest };
}

export function renderMailTemplate(template, vars = {}) {
  return String(template || '').replace(/\{\{(\w+)\}\}/g, (_, key) =>
    vars[key] !== undefined && vars[key] !== null ? String(vars[key]) : '',
  );
}
