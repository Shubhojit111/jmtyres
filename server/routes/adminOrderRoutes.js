import { Router } from 'express';
import * as order from '../controllers/adminOrderController.js';
import { jsonBody } from '../middleware/validationMiddleware.js';
import { asyncRoute } from '../utils/http.js';

const router = Router();
router.get('/', asyncRoute(order.list));
router.get('/:idOrCode', asyncRoute(order.detail));
router.patch('/:idOrCode/status', jsonBody, asyncRoute(order.updateStatus));
router.patch('/:idOrCode/paid', jsonBody, asyncRoute(order.markPaid));
router.patch('/:idOrCode/refund', jsonBody, asyncRoute(order.markRefunded));
router.patch('/:idOrCode/invoice', jsonBody, asyncRoute(order.editInvoice));
export default router;
