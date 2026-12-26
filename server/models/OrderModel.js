import { z } from 'zod';
import { cleanOptional, phone, text } from '../utils/validation.js';

/** Storefront orders. Item/address data is snapshotted so later catalogue edits
 * never rewrite a placed order. */
export const orders = db => db.collection('orders');
export const orderIndexes = [
  { key: { orderId: 1 }, unique: true },
  { key: { customerId: 1, createdAt: -1 } },
  { key: { status: 1, createdAt: -1 } },
  { key: { razorpayOrderId: 1 }, unique: true, partialFilterExpression: { razorpayOrderId: { $type: 'string' } } },
];

export const ORDER_STATUSES = ['placed', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled'];
export const PAYMENT_STATUSES = ['pending', 'cod_pending', 'paid', 'failed', 'refunded'];
export const PAYMENT_METHODS = ['cod', 'upi', 'card', 'netbanking', 'wallet', 'online'];

const item = z.object({
  productId: z.string().min(12).max(40),
  quantity: z.coerce.number().int().min(1).max(20),
});

const address = z.object({
  name: text(90),
  phone,
  email: z.union([z.string().trim().email().max(254), z.literal('')]).optional().default(''),
  line1: text(160),
  line2: cleanOptional(160),
  city: text(80),
  state: text(80),
  pincode: z.string().trim().regex(/^\d{6}$/, 'Enter a valid 6-digit PIN code.'),
  landmark: cleanOptional(120),
});

export const orderSchema = z.object({
  items: z.array(item).min(1).max(20),
  address,
  paymentMethod: z.enum(PAYMENT_METHODS),
  notes: cleanOptional(500),
}).strict();

export const orderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES),
  reason: cleanOptional(300),
});

export const orderPaymentSchema = z.object({
  razorpay_order_id: z.string().max(160).optional(),
  razorpay_payment_id: z.string().max(160).optional(),
  razorpay_signature: z.string().max(160).optional(),
  demo: z.boolean().optional().default(false),
});

const invoicePaise = z.coerce.number().int().min(0).max(1000000000);
const invoiceItemSchema = z.object({
  name: text(140),
  details: cleanOptional(160),
  quantity: z.coerce.number().int().min(1).max(999),
  pricePaise: invoicePaise,
}).strict();

/** Owner-edited invoice snapshot. Kept separate from order items/address so
 * stock reservation, cancellation restock and payment totals never change
 * when an invoice is corrected. */
export const invoiceUpdateSchema = z.object({
  invoiceNumber: z.string().trim().min(1).max(60).regex(/^[A-Za-z0-9][A-Za-z0-9._/-]*$/, 'Enter a valid invoice number.'),
  invoiceDate: z.union([z.string(), z.date()]).transform(value => new Date(value)).refine(value => !Number.isNaN(value.getTime()), 'Enter a valid invoice date.'),
  billedTo: z.object({
    name: text(90),
    phone: cleanOptional(30),
    email: z.union([z.string().trim().email().max(254), z.literal('')]).optional().default(''),
    line1: cleanOptional(160),
    line2: cleanOptional(160),
    city: cleanOptional(80),
    state: cleanOptional(80),
    pincode: cleanOptional(12),
  }).strict(),
  items: z.array(invoiceItemSchema).min(1).max(50),
  shippingPaise: invoicePaise.optional().default(0),
  discountPaise: invoicePaise.optional().default(0),
  notes: cleanOptional(500),
}).strict();
