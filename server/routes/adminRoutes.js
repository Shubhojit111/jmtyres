import { Router } from 'express';
import { requireAdmin } from '../middleware/authMiddleware.js';
import { rateLimit } from '../middleware/rateLimitMiddleware.js';
import { settings, seedDemo, notifications, audit, getMailSettings, updateMailSettings, sendTestMail } from '../controllers/adminController.js';
import { jsonBody } from '../middleware/validationMiddleware.js';
import { dashboard } from '../controllers/dashboardController.js';
import { healthDetailed } from '../controllers/healthController.js';
import { asyncRoute } from '../utils/http.js';
import contentRoutes from './adminContentRoutes.js';
import productRoutes from './adminProductRoutes.js';
import requestRoutes from './adminRequestRoutes.js';
import enquiryRoutes from './adminEnquiryRoutes.js';
import customerRoutes from './adminCustomerRoutes.js';
import orderRoutes from './adminOrderRoutes.js';
import oemSyncRoutes from './adminOemSyncRoutes.js';
import * as adminOrder from '../controllers/adminOrderController.js';

const router=Router();
router.use(requireAdmin);
// Every admin endpoint is already authenticated; these ceilings only blunt
// credential stuffing, runaway clients and scripted scraping. Reads get a
// generous budget (a dashboard page load issues several GETs), writes a
// tighter one — a shop owner never performs 60 mutations in an hour.
const readLimit=rateLimit(req=>`admin-read:${req.actor?._id||'unknown'}`,2400);
const writeLimit=rateLimit(req=>`admin-write:${req.actor?._id||'unknown'}`,240);
router.use((req,res,next)=>(req.method==='GET'?readLimit:writeLimit)(req,res,next));
router.get('/settings',settings);
router.get('/health',asyncRoute(healthDetailed));
router.post('/demo-seed',asyncRoute(seedDemo));
router.get('/dashboard',asyncRoute(dashboard));
router.use('/content',contentRoutes);
router.use('/products',productRoutes);
router.use('/requests',requestRoutes);
router.use('/orders',orderRoutes);
router.get('/invoices',asyncRoute(adminOrder.invoices));
router.patch('/invoice-logo',jsonBody,asyncRoute(adminOrder.updateInvoiceLogo));
router.use('/oem-sync',oemSyncRoutes);
router.use('/enquiries',enquiryRoutes);
router.use('/customers',customerRoutes);
router.get('/notifications',asyncRoute(notifications));
router.get('/audit',asyncRoute(audit));
router.get('/mail-settings',asyncRoute(getMailSettings));
router.patch('/mail-settings',jsonBody,asyncRoute(updateMailSettings));
router.post('/mail-settings/test',jsonBody,asyncRoute(sendTestMail));
export default router;
