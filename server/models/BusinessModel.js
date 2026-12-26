import { z } from 'zod';
import { env } from '../config/env.js';

const digits = value => String(value || '').replace(/\D/g, '');
const envCall = digits(env.callPhone) || '918336819093';
const envWhatsApp = digits(env.whatsAppPhone) || envCall;

/**
 * Business facts shown across the public site. Defaults come from the
 * environment (CALL_PHONE / WHATSAPP_NUMBER) and are overridable by the owner
 * from the admin panel, which persists them in the site_settings collection.
 */
const invoiceLogoUrl = z
  .string()
  .trim()
  .max(1200)
  .refine(
    value => !value || /^https?:\/\/[^\s]+$/i.test(value) || (/^\/(?!\/)[A-Za-z0-9/_.-]+$/.test(value) && !value.includes('..')),
    'Enter a valid logo image URL.',
  );

export const invoiceLogoSchema = z.object({ logoUrl: invoiceLogoUrl.default('') }).strict();

export const defaultBusiness = Object.freeze({
  name: 'J.M. Tyre Services',
  callPhone: envCall,
  whatsappNumber: envWhatsApp,
  invoiceLogo: '',
  mapHref: 'https://www.google.com/maps/place/J.M.+Tyre+Services/@19.1683695,72.9460223,17z/data=!3m1!4b1!4m6!3m5!1s0x3be7b8f65c87f373:0x2f3adc956eda65c0!8m2!3d19.1683695!4d72.9485972!16s%2Fg%2F1ptz65x5b?entry=ttu&g_ep=EgoyMDI2MTIwOS4wIKXMDSoASAFQAw%3D%3D',
  address: 'Goshala Rd, opp. Aishwarya Tower, Ramgad Nagar, Ramgadh, Mulund West, Mumbai, Maharashtra 400080',
  area: 'Mulund West, Mumbai',
  rating: '5.0',
  reviewCount: 922,
  verifiedAt: '6 November 2026',
});

/** Single document with _id:'business'; relies only on MongoDB's built-in _id index. */
export const businessSettings = db => db.collection('site_settings');

const phoneRule = z.string().trim().regex(/^\+?[0-9][0-9\s()-]{7,20}$/, 'Enter a valid phone number.');

export const businessSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    callPhone: phoneRule,
    whatsappNumber: phoneRule,
    mapHref: z.string().trim().url().max(1200),
    address: z.string().trim().min(1).max(320),
    area: z.string().trim().min(1).max(120),
    rating: z.string().trim().min(1).max(10),
    reviewCount: z.coerce.number().int().min(0).max(1000000),
    verifiedAt: z.string().trim().min(1).max(60),
    invoiceLogo: invoiceLogoUrl.optional().default(''),
  })
  .strict();

export function formatPhoneDisplay(value) {
  const d = digits(value);
  if (!d) return '';
  if (d.startsWith('91') && d.length === 12) return `+91 ${d.slice(2, 7)} ${d.slice(7)}`;
  return `+${d}`;
}

/** Raw, editable fields as stored in the database. */
export function toEditable(settings = {}) {
  const source = { ...defaultBusiness, ...settings };
  return {
    name: source.name,
    callPhone: digits(source.callPhone),
    whatsappNumber: digits(source.whatsappNumber),
    mapHref: source.mapHref,
    address: source.address,
    area: source.area,
    rating: String(source.rating),
    reviewCount: Number(source.reviewCount) || 0,
    verifiedAt: source.verifiedAt,
    invoiceLogo: source.invoiceLogo || '',
  };
}

/** Shape consumed by the public site: derived display strings and hrefs. */
export function toPublic(settings = {}) {
  const editable = toEditable(settings);
  return {
    name: editable.name,
    phoneDisplay: formatPhoneDisplay(editable.callPhone),
    phoneHref: `tel:+${editable.callPhone}`,
    whatsappNumber: editable.whatsappNumber,
    mapHref: editable.mapHref,
    address: editable.address,
    area: editable.area,
    rating: editable.rating,
    reviewCount: editable.reviewCount,
    verifiedAt: editable.verifiedAt,
    invoiceLogo: editable.invoiceLogo,
  };
}
