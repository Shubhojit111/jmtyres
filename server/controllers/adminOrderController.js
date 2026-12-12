import { listOrders, getOrder, updateOrderStatus, markOrderPaid, markOrderRefunded } from '../services/orderService.js';
import { searchParams, send } from '../utils/http.js';

export async function list(req, res) { send(res, await listOrders(req.actor, searchParams(req), true)); }
export async function detail(req, res) { send(res, { order: await getOrder(req.params.idOrCode, req.actor, true) }); }
export async function updateStatus(req, res) { send(res, { order: await updateOrderStatus(req.params.idOrCode, req.actor, req.body) }); }
export async function markPaid(req, res) { send(res, { order: await markOrderPaid(req.params.idOrCode, req.actor) }); }
export async function markRefunded(req, res) { send(res, { order: await markOrderRefunded(req.params.idOrCode, req.actor) }); }
