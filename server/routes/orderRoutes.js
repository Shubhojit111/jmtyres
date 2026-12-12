import { Router } from 'express';
import * as order from '../controllers/orderController.js';
import { requireBuyer } from '../middleware/authMiddleware.js';
import { jsonBody } from '../middleware/validationMiddleware.js';
import { rateLimit } from '../middleware/rateLimitMiddleware.js';
import { asyncRoute } from '../utils/http.js';

const router = Router();
router.use(requireBuyer);
router.get('/my', asyncRoute(order.listMine));
router.post('/', rateLimit(req => `order:${req.actor._id}`, 20), jsonBody, asyncRoute(order.create));
router.post('/:idOrCode/payment', asyncRoute(order.pay));
router.post('/:idOrCode/payment/verify', jsonBody, asyncRoute(order.verify));
router.post('/:idOrCode/payment/demo', jsonBody, asyncRoute(order.demoPay));
router.post('/:idOrCode/cancel', jsonBody, asyncRoute(order.cancel));
router.get('/:idOrCode', asyncRoute(order.detail));
export default router;
