import { Router } from 'express';
import * as payment from '../controllers/paymentController.js';
import { requireBuyer } from '../middleware/authMiddleware.js';
import { jsonBody } from '../middleware/validationMiddleware.js';
import { rateLimit } from '../middleware/rateLimitMiddleware.js';
import { webhookBody } from '../middleware/uploadMiddleware.js';
import { asyncRoute } from '../utils/http.js';

const router=Router();
router.get('/config',rateLimit('payment-config',120),payment.config);
// Signed webhook bytes must be read before any JSON/body parser.
router.post('/webhook',rateLimit('webhook',1200),webhookBody,asyncRoute(payment.webhook));
router.use(requireBuyer);
router.post('/create-order',jsonBody,asyncRoute(payment.createOrder));
router.post('/verify',jsonBody,asyncRoute(payment.verify));
router.post('/demo/accept',jsonBody,asyncRoute(payment.acceptDemo));
router.post('/demo/verify',jsonBody,asyncRoute(payment.verifyDemo));
router.post('/demo/fail',jsonBody,asyncRoute(payment.failDemo));
export default router;
