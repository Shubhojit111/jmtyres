import { createOrder, listOrders, getOrder, startOrderPayment, verifyOrderPayment, demoOrderPayment, cancelOrder } from '../services/orderService.js';
import { searchParams, send } from '../utils/http.js';

export async function listMine(req, res) { send(res, await listOrders(req.actor, searchParams(req))); }
export async function create(req, res) { send(res, { order: await createOrder(req.actor, req.body) }, 201); }
export async function detail(req, res) { send(res, { order: await getOrder(req.params.idOrCode, req.actor) }); }
export async function pay(req, res) { send(res, await startOrderPayment(req.params.idOrCode, req.actor)); }
export async function verify(req, res) { send(res, { order: await verifyOrderPayment(req.params.idOrCode, req.actor, req.body) }); }
export async function demoPay(req, res) { send(res, { order: await demoOrderPayment(req.params.idOrCode, req.actor) }); }
export async function cancel(req, res) { send(res, { order: await cancelOrder(req.params.idOrCode, req.actor, false, req.body?.reason) }); }
