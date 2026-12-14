import { Router } from 'express';
import { home, business } from '../controllers/contentController.js';
import { asyncRoute } from '../utils/http.js';
const router=Router();
router.get('/home',asyncRoute(home));
router.get('/business',asyncRoute(business));
export default router;
