import { Router } from 'express';
import * as catalog from '../controllers/catalogController.js';
import { jsonBody } from '../middleware/validationMiddleware.js';
import { rateLimit } from '../middleware/rateLimitMiddleware.js';
import { asyncRoute } from '../utils/http.js';

const router=Router();
// Coarse ceiling for unauthenticated catalogue reads and aggregations.
const browseLimit=rateLimit('catalog',600);
router.get('/products',browseLimit,asyncRoute(catalog.list));
router.get('/products/search',browseLimit,asyncRoute(catalog.list));
router.get('/products/:idOrSlug',browseLimit,asyncRoute(catalog.detail));
router.get('/categories',browseLimit,asyncRoute(catalog.listCategories));
router.get('/brands',browseLimit,asyncRoute(catalog.listBrands));
router.get('/tyre-finder/vehicle-options',browseLimit,asyncRoute(catalog.listVehicles));
router.post('/tyre-finder/search',rateLimit('finder',60),jsonBody,asyncRoute(catalog.searchTyres));
export default router;
