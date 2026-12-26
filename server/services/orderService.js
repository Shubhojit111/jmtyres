import { createHmac, randomBytes, timingSafeEqual } from 'crypto';
import { getDb, objectId, withTransaction } from '../config/db.js';
import { env } from '../config/env.js';
import { liveReady, paymentMode, razorpay } from '../config/razorpay.js';
import { ApiError, escapeRegex, parse, safeInt } from '../utils/validation.js';
import { products } from '../models/ProductModel.js';
import { orders, orderSchema, orderPaymentSchema, orderStatusSchema, invoiceUpdateSchema } from '../models/OrderModel.js';
import { users } from '../models/UserModel.js';
import { auditLogs } from '../models/AuditLogModel.js';
import { notifyLowStock, notifyOrderPlaced, notifyOrderStatus } from './notificationService.js';

const now = () => new Date();
export const makeOrderId = () => `JM-ORD-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${randomBytes(4).toString('hex').toUpperCase()}`;
export const makeInvoiceNumber = (orderId) => `INV-${String(orderId || '').replace(/^JM-ORD-/i, '')}`;
const safeEqualHex = (given, expected) => /^[a-f\d]+$/i.test(given || '') && Buffer.byteLength(given, 'utf8') === expected.length && timingSafeEqual(Buffer.from(given, 'utf8'), Buffer.from(expected, 'utf8'));

const legacyInvoiceItem = (item) => ({
  name: item.name,
  details: [item.brand, item.tyre?.size, item.sku ? `SKU ${item.sku}` : ''].filter(Boolean).join(' · '),
  quantity: item.quantity,
  pricePaise: item.pricePaise,
  totalPaise: item.totalPaise,
});

/** Effective invoice for an order. An owner-edited snapshot (order.invoice)
 * wins; otherwise the order's original snapshot supplies the invoice fields. */
function invoiceFor(order) {
  const saved = order.invoice || null;
  return {
    number: saved?.number || order.invoiceNumber || makeInvoiceNumber(order.orderId),
    date: saved?.date || order.invoiceDate || order.createdAt,
    billedTo: saved?.billedTo || order.address || {},
    items: saved?.items?.length ? saved.items : (order.items || []).map(legacyInvoiceItem),
    subtotalPaise: saved?.subtotalPaise ?? order.subtotalPaise ?? 0,
    shippingPaise: saved?.shippingPaise ?? order.shippingPaise ?? 0,
    discountPaise: saved?.discountPaise ?? 0,
    totalPaise: saved?.totalPaise ?? order.totalPaise ?? 0,
    notes: saved?.notes ?? order.notes ?? '',
    customised: Boolean(saved),
    updatedAt: saved?.updatedAt || null,
  };
}

export function publicOrder(order) {
  const invoice = invoiceFor(order);
  return {
    id: String(order._id), orderId: order.orderId,
    invoiceNumber: invoice.number,
    invoiceDate: invoice.date,
    invoice,
    customerId: String(order.customerId),
    items: order.items || [], address: order.address, notes: order.notes || '',
    subtotalPaise: order.subtotalPaise, shippingPaise: order.shippingPaise || 0, totalPaise: order.totalPaise,
    paymentMethod: order.paymentMethod, paymentStatus: order.paymentStatus, paymentMode: order.paymentMode || '',
    status: order.status, stockReserved: !!order.stockReserved, refundRequired: !!order.refundRequired,
    razorpayOrderId: order.razorpayOrderId || '', razorpayPaymentId: order.razorpayPaymentId || '',
    history: order.history || [], createdAt: order.createdAt, updatedAt: order.updatedAt,
  };
}

async function findOrder(idOrCode, actor, admin = false, session = undefined) {
  const db = await getDb();
  const id = objectId(idOrCode);
  const filter = { ...(id ? { _id: id } : { orderId: String(idOrCode).slice(0, 40) }), ...(admin ? {} : { customerId: actor._id }) };
  const order = await orders(db).findOne(filter, session ? { session } : undefined);
  if (!order) throw new ApiError(404, 'Order not found.');
  return order;
}

// Lazy + scheduled cleanup for online orders that never completed payment.
// Each order is claimed atomically before stock is restored, so parallel
// sweepers/cancellations can never restock twice.
export async function expireStaleOrders() {
  const db = await getDb();
  const cutoff = new Date(Date.now() - env.orderPaymentWindowMinutes * 60000);
  const stale = await orders(db).find({
    paymentMethod: { $ne: 'cod' },
    paymentStatus: 'pending',
    status: 'placed',
    stockReserved: true,
    createdAt: { $lt: cutoff },
  }, { projection: { _id: 1 } }).limit(100).toArray();
  let expired = 0;
  for (const { _id } of stale) {
    const time = now();
    const claimed = await orders(db).findOneAndUpdate(
      {
        _id,
        paymentMethod: { $ne: 'cod' },
        paymentStatus: 'pending',
        status: 'placed',
        stockReserved: true,
        createdAt: { $lt: cutoff },
      },
      {
        $set: {
          status: 'cancelled', stockReserved: false, refundRequired: false,
          cancelledAt: time, cancellationReason: 'Online payment window expired.', updatedAt: time,
        },
        $push: { history: { status: 'cancelled', at: time, actor: 'system', note: 'Online payment window expired; reserved stock released.' } },
      },
      { returnDocument: 'after' },
    );
    if (!claimed) continue;
    for (const item of claimed.items || []) {
      const product = await products(db).findOne({ _id: item.productId });
      if (!product) continue;
      const rearmed = product.stockQty < 5 && product.stockQty + item.quantity >= 5;
      await products(db).updateOne(
        { _id: item.productId },
        {
          $inc: { stockQty: item.quantity, ...(rearmed ? { lowStockCycle: 1 } : {}) },
          $set: { updatedAt: time, ...(rearmed ? { lowStockAlerted: false } : {}) },
        },
      );
    }
    await auditLogs(db).insertOne({ type: 'expire_order', actorId: null, orderId: claimed._id, createdAt: time });
    const customer = await users(db).findOne({ _id: claimed.customerId });
    if (customer) await notifyOrderStatus(claimed, customer, 'cancelled').catch(() => {});
    expired += 1;
  }
  return expired;
}

export async function createOrder(customer, input) {
  if (!['customer', 'admin'].includes(customer.role)) throw new ApiError(403, 'Sign in to place an order.');
  const data = parse(orderSchema, input);
  await expireStaleOrders();
  const wanted = new Map();
  for (const item of data.items) wanted.set(item.productId, (wanted.get(item.productId) || 0) + item.quantity);
  const totalQty = [...wanted.values()].reduce((sum, qty) => sum + qty, 0);
  if (totalQty > 40) throw new ApiError(400, 'A single order can contain at most 40 tyres.');
  const db = await getDb();
  if (data.paymentMethod !== 'cod') {
    const activeUnpaid = await orders(db).countDocuments({
      customerId: customer._id, paymentMethod: { $ne: 'cod' }, paymentStatus: 'pending', status: 'placed',
    });
    if (activeUnpaid >= env.maxActiveUnpaidOrders) {
      throw new ApiError(409, `You already have ${env.maxActiveUnpaidOrders} unpaid online orders. Complete or cancel one before placing another.`);
    }
  }
  const time = now();
  const lowStockAlerts = [];
  const result = await withTransaction(async (session) => {
    const snapshots = [];
    const validated = new Map();
    let subtotalPaise = 0;
    // Validate every line before decrementing any stock. Standalone MongoDB has
    // no multi-document rollback, so this avoids the common partial-order case
    // where an early line is decremented and a later line is out of stock.
    for (const [productId, quantity] of wanted) {
      const id = objectId(productId);
      if (!id) throw new ApiError(400, 'One of the selected products is invalid.');
      const product = await products(db).findOne({ _id: id, active: true }, { session });
      if (!product) throw new ApiError(404, 'A selected tyre is no longer available.');
      if (product.contactOnly || !product.pricePaise || product.pricePaise < 100) {
        throw new ApiError(409, `${product.name} is priced on request — please submit a quote enquiry instead.`);
      }
      if (product.stockQty < quantity) throw new ApiError(409, `${product.name} only has ${product.stockQty} in stock.`);
      validated.set(productId, product);
    }
    for (const [productId, quantity] of wanted) {
      const product = validated.get(productId);
      const id = product._id;
      const remaining = product.stockQty - quantity;
      const crossing = product.stockQty >= 5 && remaining < 5 && !product.lowStockAlerted;
      const update = await products(db).updateOne(
        { _id: id, active: true, stockQty: { $gte: quantity } },
        { $inc: { stockQty: -quantity }, $set: { updatedAt: time, ...(crossing ? { lowStockAlerted: true } : {}) } },
        { session },
      );
      if (!update.modifiedCount) throw new ApiError(409, 'Stock changed while you were checking out. Please review your cart.');
      if (crossing) lowStockAlerts.push({ product, remaining });
      const linePaise = product.pricePaise * quantity;
      subtotalPaise += linePaise;
      snapshots.push({
        productId: product._id, slug: product.slug, sku: product.sku, name: product.name,
        brand: product.brand, category: product.category, image: product.images?.[0]?.url || '',
        tyre: product.tyre, pricePaise: product.pricePaise, quantity, totalPaise: linePaise,
      });
    }
    const isCod = data.paymentMethod === 'cod';
    const orderCode = makeOrderId();
    const order = {
      orderId: orderCode, invoiceNumber: makeInvoiceNumber(orderCode), invoiceDate: time,
      customerId: customer._id, items: snapshots, address: data.address,
      notes: data.notes, subtotalPaise, shippingPaise: 0, totalPaise: subtotalPaise,
      paymentMethod: data.paymentMethod, paymentStatus: isCod ? 'cod_pending' : 'pending',
      paymentMode: '', status: isCod ? 'confirmed' : 'placed', stockReserved: true,
      history: [{ status: isCod ? 'confirmed' : 'placed', at: time, actor: 'customer', note: isCod ? 'Cash on delivery order placed.' : 'Online payment pending.' }],
      createdAt: time, updatedAt: time,
    };
    order._id = (await orders(db).insertOne(order, { session })).insertedId;
    await auditLogs(db).insertOne({ type: 'create_order', actorId: customer._id, orderId: order._id, totalPaise: subtotalPaise, createdAt: time }, { session });
    return order;
  });
  for (const alert of lowStockAlerts) await notifyLowStock(alert.product, alert.remaining);
  await notifyOrderPlaced(result, customer);
  return publicOrder(result);
}

export async function listOrders(actor, search, admin = false) {
  await expireStaleOrders();
  const db = await getDb();
  const filter = admin ? {} : { customerId: actor._id };
  const status = search.get('status');
  if (status && status !== 'all') filter.status = status;
  if (admin && search.get('q')) {
    const q = String(search.get('q')).trim().slice(0, 70);
    const term = escapeRegex(q);
    filter.$or = [
      { orderId: { $regex: term, $options: 'i' } },
      { 'address.name': { $regex: term, $options: 'i' } },
      { 'address.phone': { $regex: term, $options: 'i' } },
      { 'address.email': { $regex: term, $options: 'i' } },
    ];
  }
  const page = safeInt(search.get('page'), 1, 1, 10000);
  const limit = safeInt(search.get('limit'), 12, 1, 50);
  const [items, total] = await Promise.all([
    orders(db).find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).toArray(),
    orders(db).countDocuments(filter),
  ]);
  return { items: items.map(publicOrder), total, page, pages: Math.ceil(total / limit) };
}

export async function listInvoices(search) {
  await expireStaleOrders();
  const db = await getDb();
  const filter = {};
  const paymentStatus = search.get('paymentStatus');
  if (paymentStatus && paymentStatus !== 'all') filter.paymentStatus = paymentStatus;
  if (search.get('q')) {
    const q = String(search.get('q')).trim().slice(0, 70);
    const term = escapeRegex(q);
    filter.$or = [
      { invoiceNumber: { $regex: term, $options: 'i' } },
      { 'invoice.number': { $regex: term, $options: 'i' } },
      { orderId: { $regex: term, $options: 'i' } },
      { 'address.name': { $regex: term, $options: 'i' } },
      { 'address.phone': { $regex: term, $options: 'i' } },
      { 'address.email': { $regex: term, $options: 'i' } },
      { 'invoice.billedTo.name': { $regex: term, $options: 'i' } },
      { 'invoice.billedTo.phone': { $regex: term, $options: 'i' } },
    ];
  }
  const page = safeInt(search.get('page'), 1, 1, 10000);
  const limit = safeInt(search.get('limit'), 15, 1, 50);
  const invoiceTotal = { $ifNull: ['$invoice.totalPaise', '$totalPaise'] };
  const [items, total, summaryAgg] = await Promise.all([
    orders(db).find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).toArray(),
    orders(db).countDocuments(filter),
    orders(db).aggregate([
      { $match: { status: { $ne: 'cancelled' } } },
      {
        $group: {
          _id: null,
          totalCount: { $sum: 1 },
          paidCount: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, 1, 0] } },
          paidTotalPaise: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, invoiceTotal, 0] } },
          pendingTotalPaise: { $sum: { $cond: [{ $ne: ['$paymentStatus', 'paid'] }, invoiceTotal, 0] } },
        },
      },
    ]).toArray(),
  ]);
  const summary = summaryAgg[0] || { totalCount: 0, paidCount: 0, paidTotalPaise: 0, pendingTotalPaise: 0 };
  return { items: items.map(publicOrder), total, page, pages: Math.ceil(total / limit), summary };
}

export async function getOrder(idOrCode, actor, admin = false) {
  await expireStaleOrders();
  return publicOrder(await findOrder(idOrCode, actor, admin));
}

function existingLivePayment(order) {
  return {
    order: publicOrder(order),
    payment: { mode: order.paymentMode || 'live', keyId: env.payment.keyId, gatewayOrderId: order.razorpayOrderId, amountPaise: order.totalPaise, currency: 'INR' },
  };
}

export async function startOrderPayment(idOrCode, actor) {
  const db = await getDb();
  await expireStaleOrders();
  const order = await findOrder(idOrCode, actor, false);
  if (order.paymentMethod === 'cod') throw new ApiError(409, 'This is a cash-on-delivery order. No online payment is due.');
  if (order.status === 'cancelled') throw new ApiError(409, 'This order was cancelled.');
  if (order.paymentStatus === 'paid') throw new ApiError(409, 'This order is already paid.');
  if (order.paymentStatus !== 'pending') throw new ApiError(409, 'This order cannot be paid online.');
  if (order.razorpayOrderId && order.paymentStatus === 'pending') return existingLivePayment(order);
  const actualMode = paymentMode();
  if (actualMode === 'live' && !liveReady()) throw new ApiError(503, 'Online payments are not configured. Choose cash on delivery or contact the shop.');
  if (actualMode === 'live') {
    if (order.totalPaise < 100) throw new ApiError(400, 'The order total is below the ₹1.00 Razorpay minimum.');
    // Claim the payment-setup slot before calling Razorpay so parallel requests
    // cannot create multiple orphan gateway orders for the same order.
    const token = randomBytes(12).toString('hex');
    const claim = await orders(db).findOneAndUpdate(
      { _id: order._id, status: order.status, paymentMethod: { $ne: 'cod' }, paymentStatus: 'pending', razorpayOrderId: { $exists: false } },
      { $set: { paymentSetupToken: token, paymentSetupAt: now(), updatedAt: now() } },
      { returnDocument: 'after' },
    );
    if (!claim) {
      const latest = await findOrder(idOrCode, actor, false);
      if (latest.razorpayOrderId && latest.paymentStatus === 'pending') return existingLivePayment(latest);
      throw new ApiError(409, 'A payment is already being prepared for this order. Please try again in a moment.');
    }
    let gateway;
    try {
      gateway = await razorpay('orders', {
        method: 'POST',
        body: JSON.stringify({ amount: order.totalPaise, currency: 'INR', receipt: order.orderId, notes: { orderId: order.orderId } }),
      });
    } catch (error) {
      await orders(db).updateOne(
        { _id: order._id, paymentSetupToken: token },
        { $unset: { paymentSetupToken: '', paymentSetupAt: '' }, $set: { updatedAt: now() } },
      ).catch(() => {});
      throw error;
    }
    const updated = await orders(db).findOneAndUpdate(
      { _id: order._id, paymentSetupToken: token, status: { $ne: 'cancelled' } },
      { $set: { razorpayOrderId: gateway.id, paymentMode: 'live', paymentStatus: 'pending', updatedAt: now() }, $unset: { paymentSetupToken: '', paymentSetupAt: '' } },
      { returnDocument: 'after' },
    );
    if (!updated) {
      await orders(db).updateOne(
        { _id: order._id, paymentSetupToken: token },
        { $unset: { paymentSetupToken: '', paymentSetupAt: '' } },
      ).catch(() => {});
      throw new ApiError(409, 'Order changed while starting payment. Please retry.');
    }
    return {
      order: publicOrder(updated),
      payment: { mode: 'live', keyId: env.payment.keyId, gatewayOrderId: gateway.id, amountPaise: updated.totalPaise, currency: 'INR' },
    };
  }
  const updated = await orders(db).findOneAndUpdate(
    { _id: order._id, status: order.status, paymentMethod: { $ne: 'cod' }, paymentStatus: 'pending' },
    { $set: { paymentMode: 'demo', paymentStatus: 'pending', updatedAt: now() } },
    { returnDocument: 'after' },
  );
  if (!updated) throw new ApiError(409, 'Order changed while starting payment. Please retry.');
  return {
    order: publicOrder(updated),
    payment: { mode: 'demo', keyId: '', gatewayOrderId: '', amountPaise: updated.totalPaise, currency: 'INR', demo: true },
  };
}

async function markPaid(order, { gatewayPaymentId = '', mode, note }) {
  const db = await getDb();
  const time = now();
  const nextStatus = order.status === 'placed' ? 'confirmed' : order.status;
  const updated = await orders(db).findOneAndUpdate(
    { _id: order._id, paymentStatus: 'pending', status: order.status },
    {
      $set: {
        paymentStatus: 'paid', paymentMode: mode, paidAt: time, status: nextStatus, updatedAt: time,
        ...(gatewayPaymentId ? { razorpayPaymentId: gatewayPaymentId } : {}),
      },
      $push: { history: { status: 'paid', at: time, actor: mode, note } },
    },
    { returnDocument: 'after' },
  );
  if (!updated) throw new ApiError(409, 'Order payment state changed. Refresh your orders.');
  await auditLogs(db).insertOne({ type: mode === 'demo' ? 'demo_order_payment' : 'live_order_payment', orderId: order._id, amountPaise: order.totalPaise, createdAt: time });
  const customer = await users(db).findOne({ _id: order.customerId });
  if (customer) await notifyOrderStatus(updated, customer, 'paid');
  return publicOrder(updated);
}

export async function verifyOrderPayment(idOrCode, actor, input) {
  const data = parse(orderPaymentSchema, input);
  if (!liveReady()) throw new ApiError(503, 'Live Razorpay is not configured.');
  const { razorpay_order_id: gatewayOrderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = data;
  if (![gatewayOrderId, paymentId, signature].every((value) => typeof value === 'string' && value.length < 160)) throw new ApiError(400, 'Invalid payment proof.');
  const order = await findOrder(idOrCode, actor, false);
  if (order.paymentMode !== 'live' || order.razorpayOrderId !== gatewayOrderId) throw new ApiError(409, 'Payment order does not match this order.');
  const expected = createHmac('sha256', env.payment.keySecret).update(`${gatewayOrderId}|${paymentId}`).digest('hex');
  if (!safeEqualHex(signature, expected)) throw new ApiError(400, 'Razorpay signature verification failed.');
  const gateway = await razorpay(`payments/${encodeURIComponent(paymentId)}`);
  if (gateway.order_id !== gatewayOrderId || gateway.amount !== order.totalPaise || gateway.currency !== 'INR' || gateway.status !== 'captured') {
    throw new ApiError(409, 'Razorpay has not confirmed a captured payment for this order.');
  }
  return markPaid(order, { gatewayPaymentId: paymentId, mode: 'live', note: 'Razorpay captured payment verified server-side.' });
}

export async function demoOrderPayment(idOrCode, actor) {
  const order = await findOrder(idOrCode, actor, false);
  if (order.paymentMethod === 'cod') throw new ApiError(409, 'Cash-on-delivery orders are paid on delivery.');
  if (order.paymentMode !== 'demo') throw new ApiError(409, 'This order is not using demo payments.');
  return markPaid(order, { mode: 'demo', note: 'Simulated demo payment; no real funds moved.' });
}

export async function cancelOrder(idOrCode, actor, admin = false, reason = '') {
  const db = await getDb();
  const time = now();
  const textReason = String(reason || '').trim().slice(0, 300);
  const result = await withTransaction(async (session) => {
    const order = await findOrder(idOrCode, actor, admin, session);
    if (order.status === 'cancelled') throw new ApiError(409, 'This order is already cancelled.');
    if (!admin && order.paymentStatus === 'paid') throw new ApiError(409, 'Paid orders must be cancelled by the shop so a refund can be arranged.');
    if (!admin && !['placed', 'confirmed'].includes(order.status)) throw new ApiError(409, 'This order can no longer be cancelled online.');
    // Atomically claim the cancellation against the exact state validated above.
    // The filter includes status/paymentStatus/stockReserved, so a concurrent
    // payment or cancellation forces a 409 instead of a stale write.
    const updated = await orders(db).findOneAndUpdate(
      { _id: order._id, status: order.status, paymentStatus: order.paymentStatus, stockReserved: !!order.stockReserved },
      {
        $set: { status: 'cancelled', stockReserved: false, refundRequired: order.paymentStatus === 'paid', cancelledAt: time, cancellationReason: textReason, updatedAt: time },
        $push: { history: { status: 'cancelled', at: time, actor: admin ? 'admin' : 'customer', note: textReason || 'Order cancelled.' } },
      },
      { session, returnDocument: 'after' },
    );
    if (!updated) throw new ApiError(409, 'Order changed while cancelling. Please retry.');
    if (order.stockReserved) {
      for (const item of order.items) {
        const product = await products(db).findOne({ _id: item.productId }, { session });
        if (!product) continue;
        const rearmed = product.stockQty < 5 && product.stockQty + item.quantity >= 5;
        await products(db).updateOne(
          { _id: item.productId },
          {
            $inc: { stockQty: item.quantity, ...(rearmed ? { lowStockCycle: 1 } : {}) },
            $set: { updatedAt: time, ...(rearmed ? { lowStockAlerted: false } : {}) },
          },
          { session },
        );
      }
    }
    await auditLogs(db).insertOne({ type: 'cancel_order', actorId: actor._id, orderId: order._id, reason: textReason, createdAt: time }, { session });
    return updated;
  });
  const customer = await users(db).findOne({ _id: result.customerId });
  if (customer) await notifyOrderStatus(result, customer, 'cancelled');
  return publicOrder(result);
}

export async function updateOrderStatus(idOrCode, admin, input) {
  const data = parse(orderStatusSchema, input);
  if (data.status === 'cancelled') return cancelOrder(idOrCode, admin, true, data.reason);
  const db = await getDb();
  const order = await findOrder(idOrCode, admin, true);
  if (order.status === 'cancelled') throw new ApiError(409, 'Cancelled orders cannot be moved back into fulfilment.');
  if (order.status === 'delivered' && data.status !== 'delivered') throw new ApiError(409, 'Delivered orders are final.');
  const time = now();
  const updated = await orders(db).findOneAndUpdate(
    { _id: order._id, status: order.status },
    { $set: { status: data.status, updatedAt: time }, $push: { history: { status: data.status, at: time, actor: 'admin', note: data.reason || '' } } },
    { returnDocument: 'after' },
  );
  if (!updated) throw new ApiError(409, 'Order changed; retry.');
  const customer = await users(db).findOne({ _id: updated.customerId });
  if (customer) await notifyOrderStatus(updated, customer, data.status);
  return publicOrder(updated);
}

export async function markOrderPaid(idOrCode, admin) {
  const db = await getDb();
  const order = await findOrder(idOrCode, admin, true);
  if (order.status === 'cancelled') throw new ApiError(409, 'Cancelled orders cannot be marked paid.');
  if (order.paymentStatus === 'paid') return publicOrder(order);
  const time = now();
  const updated = await orders(db).findOneAndUpdate(
    { _id: order._id, status: order.status, paymentStatus: { $ne: 'paid' } },
    { $set: { paymentStatus: 'paid', paidAt: time, status: order.status === 'placed' ? 'confirmed' : order.status, updatedAt: time }, $push: { history: { status: 'paid', at: time, actor: 'admin', note: `Payment recorded offline (${order.paymentMethod}).` } } },
    { returnDocument: 'after' },
  );
  if (!updated) throw new ApiError(409, 'Order changed; retry.');
  return publicOrder(updated);
}

export async function markOrderRefunded(idOrCode, admin) {
  const db = await getDb();
  const order = await findOrder(idOrCode, admin, true);
  if (!order.refundRequired && order.paymentStatus !== 'paid') throw new ApiError(409, 'This order has no payment to refund.');
  const time = now();
  const updated = await orders(db).findOneAndUpdate(
    { _id: order._id, $or: [{ refundRequired: true }, { paymentStatus: 'paid' }] },
    { $set: { paymentStatus: 'refunded', refundRequired: false, refundedAt: time, updatedAt: time }, $push: { history: { status: 'refunded', at: time, actor: 'admin', note: 'Refund recorded by admin.' } } },
    { returnDocument: 'after' },
  );
  if (!updated) throw new ApiError(409, 'Order changed; retry.');
  return publicOrder(updated);
}

/** Edit the invoice document attached to an order (number, date, billed-to,
 * line items, delivery, discount and notes). Stock, payment and the original
 * order snapshot are never touched; totals are recomputed on the server. */
export async function updateInvoice(idOrCode, admin, input) {
  const data = parse(invoiceUpdateSchema, input);
  const db = await getDb();
  const order = await findOrder(idOrCode, admin, true);
  const items = data.items.map((item) => ({
    name: item.name,
    details: item.details || '',
    quantity: item.quantity,
    pricePaise: item.pricePaise,
    totalPaise: item.quantity * item.pricePaise,
  }));
  const subtotalPaise = items.reduce((sum, item) => sum + item.totalPaise, 0);
  const shippingPaise = data.shippingPaise || 0;
  const discountPaise = data.discountPaise || 0;
  if (discountPaise > subtotalPaise + shippingPaise) {
    throw new ApiError(400, 'Discount cannot be more than the subtotal plus delivery charge.');
  }
  const totalPaise = subtotalPaise + shippingPaise - discountPaise;
  // Uniqueness also covers legacy orders that never stored invoiceNumber and
  // derive their invoice number from the order ID.
  const fallbackOrderId = /^INV-/i.test(data.invoiceNumber) ? `JM-ORD-${data.invoiceNumber.slice(4)}` : null;
  const clash = await orders(db).findOne(
    {
      _id: { $ne: order._id },
      $or: [
        { 'invoice.number': data.invoiceNumber },
        { invoiceNumber: data.invoiceNumber },
        ...(fallbackOrderId
          ? [{ orderId: fallbackOrderId, $or: [{ invoiceNumber: { $exists: false } }, { invoiceNumber: '' }, { invoiceNumber: null }] }]
          : []),
      ],
    },
    { projection: { _id: 1 } },
  );
  if (clash) throw new ApiError(409, 'Another order already uses this invoice number.');
  const time = now();
  const invoice = {
    number: data.invoiceNumber,
    date: data.invoiceDate,
    billedTo: { ...data.billedTo, email: data.billedTo.email || '' },
    items,
    subtotalPaise,
    shippingPaise,
    discountPaise,
    totalPaise,
    notes: data.notes || '',
    updatedAt: time,
    updatedBy: admin._id,
  };
  const updated = await orders(db).findOneAndUpdate(
    { _id: order._id },
    { $set: { invoice, invoiceNumber: invoice.number, invoiceDate: invoice.date, updatedAt: time } },
    { returnDocument: 'after' },
  );
  if (!updated) throw new ApiError(409, 'Order changed; retry.');
  await auditLogs(db).insertOne({ type: 'update_invoice', actorId: admin._id, orderId: order._id, invoiceNumber: invoice.number, totalPaise, createdAt: time });
  return publicOrder(updated);
}
