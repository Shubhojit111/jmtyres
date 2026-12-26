import { getDb } from '../config/db.js';
import { env } from '../config/env.js';
import { emailConfigured, mailTransport, notificationMode } from '../config/email.js';
import { site } from '../utils/links.js';
import { notificationLogs } from '../models/NotificationModel.js';
import { getMailTemplates, renderMailTemplate } from './mailTemplateService.js';
export { notificationMode, site };

const ownerEmail = () => env.ownerEmail;
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[char]);
export async function notify({ key, channel = 'email', recipient, subject, message, link, sensitiveMessage = false, sensitiveLink = false }) {
  const db = await getDb();
  // Deliver the real content to the transport, but never persist raw OTP codes
  // or (in production) password-reset tokens in the notification log.
  const storedMessage = sensitiveMessage ? '[redacted sensitive message]' : message;
  const storedLink = sensitiveLink && env.production ? '' : (link || '');
  let doc;
  try {
    const result = await notificationLogs(db).insertOne({ key, channel, recipient: recipient || 'NOT CONFIGURED', subject, message: storedMessage, link: storedLink, status: 'pending', createdAt: new Date() });
    doc = result.insertedId;
  } catch (error) {
    if (error.code === 11000) return { status: 'duplicate' };
    throw error;
  }
  let status = 'demo_log_only'; let errorMessage = ''; let providerId = '';
  // Header values must never contain line breaks (header injection guard).
  const safeSubject = String(subject || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 240);
  try {
    if (channel === 'email' && emailConfigured() && recipient) {
      const result = await mailTransport().sendMail({ from: env.smtp.from, to: recipient, replyTo: env.ownerEmail || undefined, subject: `J.M. Tyres | ${safeSubject}`, text: [message, link].filter(Boolean).join('\n\n'), html: `<div style="font-family:Arial,sans-serif;color:#153c28;max-width:570px;padding:28px;border:1px solid #dbe7dc;border-radius:18px"><strong style="font-size:19px">J.M. Tyre Services</strong><p style="white-space:pre-line;line-height:1.6;color:#263c2c">${escapeHtml(message)}</p>${link ? `<p><a href="${escapeHtml(link)}" style="color:#245b37">View details</a></p>` : ''}<small style="color:#5b6c60">Mulund West, Mumbai · This is a transactional message.</small></div>` });
      providerId = result.messageId; status = 'sent';
    }
  } catch (error) { status = 'failed'; errorMessage = String(error.message).slice(0, 280); }
  await notificationLogs(db).updateOne({ _id: doc }, { $set: { status, error: errorMessage, providerId, updatedAt: new Date() } });
  return { status, error: errorMessage };
}
export async function notifyRequestSubmitted(request, customer) {
  const url = `${site()}/admin/requests?request=${encodeURIComponent(request.requestId)}`;
  const description = `${request.requestId}\n${customer.name} · ${customer.phone}\n${request.productSnapshot.name}\nQuantity ${request.quantity}\nEstimated total ₹${(request.totalPaise / 100).toLocaleString('en-IN')}\n${url}`;
  await Promise.all([
    notify({ key:`request:${request.requestId}:owner`, recipient:ownerEmail(), subject:`New purchase request ${request.requestId}`, message:description, link:url }),
    notify({ key:`request:${request.requestId}:customer`, recipient:customer.email, subject:'Purchase request received', message:`Your request ${request.requestId} was saved. The team will review availability. No payment is due until the owner approves it. Track your request in your account.`, link:`${site()}/account` }),
  ]);
}
export async function notifyRequestStatus(request, customer, event) {
  const reason = request.rejectionReason ? `\nReason: ${request.rejectionReason}` : '';
  const messages = {
    approved:`Your request ${request.requestId} was approved. Log in to see the payment due and the Pay Now option.`,
    rejected:`Your request ${request.requestId} was rejected.${reason}`,
    cancelled:`Your request ${request.requestId} was cancelled. Reserved stock, if any, has been released.`,
    completed:`Your request ${request.requestId} has been marked completed.`,
  };
  return notify({ key:`request:${request.requestId}:${event}`, recipient:customer.email, subject:`Request ${event}`, message:messages[event] || `Your request status changed: ${event}.`, link:`${site()}/account` });
}
export async function notifyOrderPlaced(order, customer) {
  const items = (order.items || []).map(item => `${item.name} × ${item.quantity}`).join('\n');
  const totalStr = `₹${(order.totalPaise / 100).toLocaleString('en-IN')}`;
  const invoiceNumber = order.invoiceNumber || `INV-${String(order.orderId || '').replace(/^JM-ORD-/i, '')}`;
  const url = `${site()}/admin/orders?order=${encodeURIComponent(order.orderId)}`;
  const description = `${order.orderId}\n${order.address.name} · ${order.address.phone}\n${items}\nTotal ${totalStr}\nPayment: ${order.paymentMethod.toUpperCase()} · ${order.paymentStatus}\n${url}`;
  const recipientEmail = customer?.email || order?.address?.email || '';

  const tasks = [
    notify({ key: `order:${order.orderId}:owner`, recipient: ownerEmail(), subject: `New order ${order.orderId}`, message: description, link: url }),
  ];

  const db = await getDb();
  const tpl = await getMailTemplates(db);
  if (tpl.orderPlacedEnabled && recipientEmail) {
    const vars = {
      orderId: order.orderId,
      invoiceNumber,
      customerName: customer?.name || order.address?.name || 'Customer',
      items,
      total: totalStr,
      paymentMethod: order.paymentMethod === 'cod' ? 'Cash on Delivery' : String(order.paymentMethod || '').toUpperCase(),
      paymentStatus: String(order.paymentStatus || '').replace(/_/g, ' '),
      address: [order.address?.line1, order.address?.city, order.address?.pincode].filter(Boolean).join(', '),
    };
    const subject = renderMailTemplate(tpl.orderPlacedSubject, vars);
    const message = [
      renderMailTemplate(tpl.orderPlacedGreeting, vars),
      renderMailTemplate(tpl.orderPlacedBody, vars),
      renderMailTemplate(tpl.orderPlacedFooter, vars),
    ]
      .filter((part) => String(part || '').trim())
      .join('\n\n');
    tasks.push(
      notify({
        key: `order:${order.orderId}:customer`,
        recipient: recipientEmail,
        subject,
        message,
        link: `${site()}/order/${encodeURIComponent(order.orderId)}`,
      }),
    );
  }
  return Promise.all(tasks);
}
export async function notifyOrderStatus(order, customer, event) {
  const statusNotes = {
    paid: `Payment for order ${order.orderId} was recorded successfully.`,
    confirmed: `Order ${order.orderId} has been confirmed by the shop.`,
    packed: `Order ${order.orderId} is packed and ready for dispatch.`,
    shipped: `Order ${order.orderId} is on its way.`,
    delivered: `Order ${order.orderId} was delivered. Thank you for choosing J.M. Tyres.`,
    cancelled: `Order ${order.orderId} was cancelled.${order.cancellationReason ? ` Reason: ${order.cancellationReason}.` : ''} Any reserved stock has been released.`,
  };
  const db = await getDb();
  const tpl = await getMailTemplates(db);
  if (!tpl.orderStatusEnabled) return { status: 'disabled' };
  const vars = {
    orderId: order.orderId,
    customerName: customer?.name || order.address?.name || 'Customer',
    status: event,
    statusNote: statusNotes[event] || `Order ${order.orderId} status changed: ${event}.`,
  };
  return notify({
    key: `order:${order.orderId}:${event}`,
    recipient: customer?.email || order?.address?.email || '',
    subject: renderMailTemplate(tpl.orderStatusSubject, vars),
    message: renderMailTemplate(tpl.orderStatusBody, vars),
    link: `${site()}/order/${encodeURIComponent(order.orderId)}`,
  });
}
export async function notifyLowStock(product, remaining) {
  const link = `${site()}/admin/products?product=${encodeURIComponent(product.sku)}`;
  return notify({ key:`low-stock:${product._id}:${product.lowStockCycle || 0}`, recipient:ownerEmail(), subject:`Low stock · ${product.name}`, message:`${product.name}\nSKU: ${product.sku}\nRemaining: ${remaining}\n${link}`, link });
}
export async function notifyPayment(payment, request, customer, success) {
  const demo = payment.mode === 'demo';
  const description = `${demo ? 'SIMULATED DEMO — NOT A REAL PAYMENT\n' : ''}Request ${request.requestId}\nAmount ₹${(payment.amountPaise / 100).toLocaleString('en-IN')}\nTransaction ${payment.gatewayPaymentId || payment._id}\n${success ? 'Payment recorded as successful.' : 'Payment attempt failed.'}`;
  const promises = [notify({ key:`payment:${payment._id}:customer:${success}`, recipient:customer.email, subject:success ? (demo ? 'Demo payment verified (simulated)' : 'Payment successful') : 'Payment attempt failed', message:description, link:`${site()}/account` })];
  if (success) promises.push(notify({ key:`payment:${payment._id}:owner:success`, recipient:ownerEmail(), subject:demo ? 'DEMO transaction (simulated)' : 'Successful real payment', message:description, link:`${site()}/admin/requests` }));
  return Promise.all(promises);
}
export async function notifyEnquiry(enquiry) {
  const description = `New website enquiry\n${enquiry.name} · ${enquiry.phone} · ${enquiry.email}\n${enquiry.vehicleType}\n${enquiry.requirement}\n${enquiry.message}`;
  return Promise.all([
    notify({ key:`enquiry:${enquiry._id}:owner`, recipient:ownerEmail(), subject:'New enquiry', message:description, link:`${site()}/admin/enquiries` }),
    notify({ key:`enquiry:${enquiry._id}:customer`, recipient:enquiry.email, subject:'Enquiry received', message:`Your enquiry has been saved under reference ${enquiry._id}. You can also open WhatsApp from the confirmation screen if you want to send a message directly.`, link:`${site()}/contact` }),
  ]);
}
