import { getDb } from '../config/db.js';
import { products } from '../models/ProductModel.js';
import { users } from '../models/UserModel.js';
import { purchaseRequests } from '../models/PurchaseRequestModel.js';
import { payments } from '../models/PaymentModel.js';
import { orders } from '../models/OrderModel.js';
import { publicProduct } from '../services/catalogService.js';
import { send } from '../utils/http.js';

const IST_OFFSET = '+05:30';
const dayKey = (date) => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(date);
const trendDays = () => Array.from({ length: 7 }, (_, index) => dayKey(new Date(Date.now() - (6 - index) * 86400000)));

export async function dashboard(_req, res) {
  const db = await getDb();
  const days = trendDays();
  const windowStart = new Date(`${days[0]}T00:00:00${IST_OFFSET}`);
  const product = products(db), request = purchaseRequests(db), payment = payments(db), order = orders(db);
  const [
    totalProducts, totalCustomers, totalRequests, pending, approved, paid, rejected,
    lowStock, outOfStock, recentRequests, recentTransactions, aggregate,
    totalOrders, pendingOrders, recentOrders, orderAggregate, stockByBrand, stockByCategory,
    stockBands, orderTrend,
  ] = await Promise.all([
    product.countDocuments({ active: true }), users(db).countDocuments({ role: 'customer' }), request.countDocuments(),
    request.countDocuments({ status: 'pending' }), request.countDocuments({ status: 'awaiting_payment' }),
    request.countDocuments({ status: { $in: ['paid', 'completed'] } }), request.countDocuments({ status: 'rejected' }),
    product.find({ active: true, stockQty: { $gt: 0, $lt: 5 } }).sort({ stockQty: 1 }).limit(8).toArray(),
    product.countDocuments({ active: true, stockQty: 0 }),
    request.find().sort({ createdAt: -1 }).limit(6).toArray(),
    payment.find().sort({ createdAt: -1 }).limit(6).toArray(),
    payment.aggregate([{ $match: { status: 'successful', mode: 'live' } }, { $group: { _id: null, totalPaise: { $sum: '$amountPaise' }, count: { $sum: 1 } } }]).toArray(),
    order.countDocuments(),
    order.countDocuments({ status: { $in: ['placed', 'confirmed', 'packed'] } }),
    order.find().sort({ createdAt: -1 }).limit(6).toArray(),
    // Demo-mode orders are simulated and must not inflate real revenue.
    order.aggregate([{ $match: { paymentStatus: 'paid', paymentMode: { $ne: 'demo' } } }, { $group: { _id: null, totalPaise: { $sum: '$totalPaise' }, count: { $sum: 1 } } }]).toArray(),
    product.aggregate([
      { $match: { active: true } },
      { $group: { _id: '$brand', stock: { $sum: '$stockQty' }, products: { $sum: 1 }, out: { $sum: { $cond: [{ $eq: ['$stockQty', 0] }, 1, 0] } } } },
      { $sort: { stock: -1, products: -1 } },
      { $limit: 8 },
      { $project: { _id: 0, name: '$_id', stock: 1, products: 1, out: 1 } },
    ]).toArray(),
    product.aggregate([
      { $match: { active: true } },
      { $group: { _id: '$category', stock: { $sum: '$stockQty' }, products: { $sum: 1 } } },
      { $sort: { stock: -1 } },
      { $project: { _id: 0, name: '$_id', stock: 1, products: 1 } },
    ]).toArray(),
    product.aggregate([
      { $match: { active: true } },
      { $bucket: { groupBy: '$stockQty', boundaries: [0, 1, 5, 20, 100001], default: 'other', output: { count: { $sum: 1 }, stock: { $sum: '$stockQty' } } } },
    ]).toArray(),
    order.aggregate([
      { $match: { createdAt: { $gte: windowStart } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: IST_OFFSET } }, orders: { $sum: 1 }, valuePaise: { $sum: '$totalPaise' } } },
      { $sort: { _id: 1 } },
    ]).toArray(),
  ]);
  const trendMap = new Map(orderTrend.map((day) => [day._id, day]));
  const trend = days.map((key) => {
    const hit = trendMap.get(key);
    return { date: key, orders: hit?.orders || 0, valuePaise: hit?.valuePaise || 0 };
  });
  const bandLabels = { 0: 'Out of stock', 1: '1–4 units', 5: '5–19 units', 20: '20+ units' };
  send(res, {
    totalProducts, totalCustomers, totalRequests, pending, approved, paid, rejected, outOfStock,
    lowStock: lowStock.map(publicProduct),
    realSuccessfulPayments: aggregate[0] || { totalPaise: 0, count: 0 },
    recentRequests: recentRequests.map(r => ({ requestId: r.requestId, name: r.customerSnapshot.name, product: r.productSnapshot.name, status: r.status, totalPaise: r.totalPaise, createdAt: r.createdAt })),
    recentTransactions: recentTransactions.map(r => ({ id: String(r._id), status: r.status, mode: r.mode, amountPaise: r.amountPaise, createdAt: r.createdAt })),
    totalOrders, pendingOrders,
    orderRevenue: orderAggregate[0] || { totalPaise: 0, count: 0 },
    recentOrders: recentOrders.map(o => ({ orderId: o.orderId, name: o.address?.name || 'Customer', items: o.items?.length || 0, totalPaise: o.totalPaise, status: o.status, paymentStatus: o.paymentStatus, paymentMethod: o.paymentMethod, createdAt: o.createdAt })),
    stockByBrand, stockByCategory,
    totalStockUnits: stockBands.reduce((sum, band) => sum + band.stock, 0),
    stockBands: stockBands.map(band => ({ label: bandLabels[band._id] || 'Other', count: band.count, stock: band.stock })),
    orderTrend: trend,
  });
}
