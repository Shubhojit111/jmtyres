import { z } from 'zod';
import { phone } from '../utils/validation.js';

/** Hashed one-time login codes; phone-keyed; TTL cleans up expiry. */
export const otpCodes = db => db.collection('otp_codes');
export const otpIndexes = [{key:{phone:1}},{key:{expiresAt:1},expireAfterSeconds:0}];
export const otpRequestSchema = z.object({phone});
export const otpVerifySchema = z.object({phone,code:z.string().trim().regex(/^\d{6}$/,'Enter the 6-digit code.')});
