import { getDb, objectId } from '../config/db.js';
import { users } from '../models/UserModel.js';
import { purchaseRequests } from '../models/PurchaseRequestModel.js';
import { orders } from '../models/OrderModel.js';
import { sessions } from '../models/SessionModel.js';
import { passwordResets } from '../models/PasswordResetModel.js';
import { auditLogs } from '../models/AuditLogModel.js';
import { publicUser } from '../services/authService.js';
import { ApiError, safeInt } from '../utils/validation.js';
import { searchParams, send } from '../utils/http.js';

export async function list(req, res) {
  const page = safeInt(searchParams(req).get('page'), 1, 1, 10000);
  const db = await getDb();
  const [docs, total] = await Promise.all([
    users(db).find({ role: 'customer' }, { projection: { passwordHash: 0 } }).sort({ createdAt: -1 }).skip((page - 1) * 20).limit(20).toArray(),
    users(db).countDocuments({ role: 'customer' }),
  ]);
  send(res, { items: docs.map(publicUser), total, page, pages: Math.ceil(total / 20) });
}
export async function detail(req, res) {
  const id = objectId(req.params.id);
  if (!id) throw new ApiError(400, 'Invalid customer ID.');
  const db = await getDb();
  const user = await users(db).findOne({ _id: id, role: 'customer' }, { projection: { passwordHash: 0 } });
  if (!user) throw new ApiError(404, 'Customer not found.');
  const [requests, customerOrders] = await Promise.all([
    purchaseRequests(db).find({ customerId: user._id }).sort({ createdAt: -1 }).limit(25).toArray(),
    orders(db).find({ customerId: user._id }).sort({ createdAt: -1 }).limit(25).toArray(),
  ]);
  send(res, {
    user: publicUser(user),
    requests: requests.map(r => ({ requestId: r.requestId, status: r.status, totalPaise: r.totalPaise, createdAt: r.createdAt })),
    orders: customerOrders.map(o => ({ orderId: o.orderId, status: o.status, paymentStatus: o.paymentStatus, paymentMethod: o.paymentMethod, totalPaise: o.totalPaise, items: o.items?.length || 0, createdAt: o.createdAt })),
  });
}
export async function remove(req, res) {
  const id = objectId(req.params.id);
  if (!id) throw new ApiError(400, 'Invalid customer ID.');
  if (String(req.actor._id) === String(id)) throw new ApiError(409, 'You cannot delete your own account.');
  const db = await getDb();
  const user = await users(db).findOne({ _id: id });
  if (!user) throw new ApiError(404, 'Customer not found.');
  if (user.role !== 'customer') throw new ApiError(409, 'Only customer accounts can be deleted from this screen.');
  const [sessionResult, resetResult] = await Promise.all([
    sessions(db).deleteMany({ userId: id }),
    passwordResets(db).deleteMany({ userId: id }),
  ]);
  await users(db).deleteOne({ _id: id, role: 'customer' });
  // Orders and legacy requests keep their immutable customer snapshots for
  // accounting, but the live login record and all active sessions are removed.
  await auditLogs(db).insertOne({ type: 'delete_customer', actorId: req.actor._id, customerId: id, email: user.email, sessionsRemoved: sessionResult.deletedCount, resetLinksRemoved: resetResult.deletedCount, createdAt: new Date() });
  send(res, { deleted: true, sessionsRemoved: sessionResult.deletedCount });
}
