import { Router } from 'express';
import * as auth from '../controllers/authController.js';
import { requireCustomer } from '../middleware/authMiddleware.js';
import { jsonBody } from '../middleware/validationMiddleware.js';
import { rateLimit } from '../middleware/rateLimitMiddleware.js';
import { asyncRoute } from '../utils/http.js';

const router=Router();
const emailId = req => req.body?.email;
const phoneId = req => req.body?.phone;
router.get('/me',asyncRoute(auth.me));
// Body parsing runs before the limiter so per-identifier keys can be derived
// from email/phone. Malformed payloads still fail before any handler runs.
router.post('/register',jsonBody,rateLimit('register',8,60,{identifier:emailId,identifierMax:4}),asyncRoute(auth.register));
router.post('/login',jsonBody,rateLimit('login',20,60,{identifier:emailId,identifierMax:10}),asyncRoute(auth.login));
router.post('/google',jsonBody,rateLimit('google-login',20),asyncRoute(auth.google));
router.post('/otp/request',jsonBody,rateLimit('otp-request',5,60,{identifier:phoneId,identifierMax:3}),asyncRoute(auth.otpRequest));
router.post('/otp/verify',jsonBody,rateLimit('otp-verify',10,60,{identifier:phoneId,identifierMax:5}),asyncRoute(auth.otpVerify));
router.post('/logout',asyncRoute(auth.logout));
router.patch('/profile',requireCustomer,jsonBody,asyncRoute(auth.profile));
router.post('/forgot-password',jsonBody,rateLimit('password-reset',5,60,{identifier:emailId,identifierMax:3}),asyncRoute(auth.forgotPassword));
router.post('/reset-password',jsonBody,rateLimit('reset-confirm',8),asyncRoute(auth.reset));
export default router;
