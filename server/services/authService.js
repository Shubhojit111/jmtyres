import bcrypt from 'bcryptjs';
import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { getDb, objectId, withTransaction } from '../config/db.js';
import { env } from '../config/env.js';
import { ApiError, email, parse } from '../utils/validation.js';
import { users, registrationSchema, loginSchema, profileSchema } from '../models/UserModel.js';
import { sessions } from '../models/SessionModel.js';
import { passwordResets, resetSchema } from '../models/PasswordResetModel.js';
import { otpCodes, otpRequestSchema, otpVerifySchema } from '../models/OtpModel.js';
import { newSessionId, newResetToken, signSession, verifySession, readSessionToken, tokenHash } from '../utils/token.js';
import { notify } from './notificationService.js';

export async function createSession(user) {
  const db = await getDb();
  const id = newSessionId();
  const expiresAt = new Date(Date.now() + (user.role === 'admin' ? 8 : 7 * 24) * 3600000);
  await sessions(db).insertOne({id,userId:user._id,createdAt:new Date(),expiresAt});
  const token = await signSession(user,id,expiresAt);
  return {token,expiresAt};
}
export async function getActor(req, required = null) {
  const token = readSessionToken(req);
  if (!token) {if (required) throw new ApiError(401,'Please sign in to continue.','AUTH_REQUIRED');return null;}
  let payload;
  try {payload = await verifySession(token);}
  catch {if (required) throw new ApiError(401,'Your session has expired. Please sign in again.','AUTH_REQUIRED');return null;}
  const userId = objectId(payload.sub);
  if (!userId || !payload.jti) {if (required) throw new ApiError(401,'Please sign in again.','AUTH_REQUIRED');return null;}
  const db = await getDb();
  const [session,user] = await Promise.all([
    sessions(db).findOne({id:payload.jti,userId,expiresAt:{$gt:new Date()}}),
    users(db).findOne({_id:userId,accountStatus:'active'}),
  ]);
  if (!session || !user) {if (required) throw new ApiError(401,'Please sign in again.','AUTH_REQUIRED');return null;}
  if (required === 'buyer' && !['customer','admin'].includes(user.role)) throw new ApiError(403,'A customer or admin account is required.','FORBIDDEN');
  if (required === 'admin' && user.role !== 'admin') throw new ApiError(403,'Admin access required.','FORBIDDEN');
  if (required === 'customer' && user.role !== 'customer') throw new ApiError(403,'Customer access required.','FORBIDDEN');
  return user;
}
export function publicUser(user) {
  return {id:String(user._id),name:user.name,email:user.email,phone:user.phone,role:user.role,createdAt:user.createdAt};
}
export async function register(input) {
  const data = parse(registrationSchema,input);
  const db = await getDb();
  const user = {...data,passwordHash:await bcrypt.hash(data.password,12),role:'customer',accountStatus:'active',emailVerified:false,createdAt:new Date(),updatedAt:new Date()};
  delete user.password;
  try {const result=await users(db).insertOne(user);user._id=result.insertedId;}
  catch(error){if(error.code===11000)throw new ApiError(409,'An account already exists for this email address.');throw error;}
  return user;
}
export async function authenticate(input) {
  const data = parse(loginSchema,input);
  const db = await getDb();
  const user = await users(db).findOne({email:data.email,accountStatus:'active'});
  // Verify a fixed dummy hash for unknown accounts to avoid address timing leaks.
  const hash = user?.passwordHash || '$2a$12$C95kGE5dWbZjgIixYYRxhuh.9ct4cRvCLLyA.gP75.YWIOItxRRGe';
  if (!await bcrypt.compare(data.password,hash) || !user) throw new ApiError(401,'Email or password is incorrect.','INVALID_LOGIN');
  return user;
}
const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
export async function authenticateGoogle(input) {
  if (!env.googleClientId) throw new ApiError(503,'Google sign-in is not configured yet.','GOOGLE_NOT_CONFIGURED');
  const credential = typeof input?.credential === 'string' ? input.credential : '';
  if (!credential || credential.length > 10000) throw new ApiError(400,'A valid Google sign-in credential is required.','INVALID_GOOGLE_CREDENTIAL');
  let claims;
  try {
    ({payload:claims}=await jwtVerify(credential,googleKeys,{issuer:['https://accounts.google.com','accounts.google.com'],audience:env.googleClientId}));
  } catch {
    throw new ApiError(401,'Google sign-in could not be verified. Please try again.','INVALID_GOOGLE_CREDENTIAL');
  }
  if (claims.email_verified !== true || typeof claims.sub !== 'string' || typeof claims.email !== 'string') {
    throw new ApiError(401,'Use a Google account with a verified email address.','UNVERIFIED_GOOGLE_EMAIL');
  }
  const value=claims.email.trim().toLowerCase();
  const parsed=email.safeParse(value);
  if (!parsed.success) throw new ApiError(401,'Google did not provide a valid email address.','INVALID_GOOGLE_EMAIL');
  const db=await getDb();
  let user=await users(db).findOne({googleSub:claims.sub,accountStatus:'active'});
  if (!user) {
    user=await users(db).findOne({email:parsed.data});
    if (user) {
      if (user.googleSub && user.googleSub !== claims.sub) throw new ApiError(409,'This email is linked to a different Google account.','GOOGLE_ACCOUNT_CONFLICT');
      // Never silently attach a Google identity to an existing password account:
      // an attacker could pre-register the victim's email and keep password access.
      // Only auto-link accounts whose email ownership was already verified.
      if (user.emailVerified !== true) throw new ApiError(409,'An account already exists for this email. Sign in with your existing method first.','GOOGLE_ACCOUNT_EXISTS');
      await users(db).updateOne({_id:user._id,emailVerified:true},{$set:{googleSub:claims.sub,updatedAt:new Date()}});
      user={...user,googleSub:claims.sub};
    } else {
      user={name:(typeof claims.name==='string' && claims.name.trim() ? claims.name.trim().slice(0,90) : parsed.data.split('@')[0]),email:parsed.data,phone:'',googleSub:claims.sub,emailVerified:true,role:'customer',accountStatus:'active',createdAt:new Date(),updatedAt:new Date()};
      try {const result=await users(db).insertOne(user);user._id=result.insertedId;}
      catch(error){if(error.code===11000)throw new ApiError(409,'An account already exists for this Google email. Try signing in again.','GOOGLE_ACCOUNT_CONFLICT');throw error;}
    }
  }
  if (user.accountStatus !== 'active') throw new ApiError(403,'This account is not active.','ACCOUNT_DISABLED');
  return user;
}
const normalizePhone = value => {
  const trimmed = value.trim();
  return (trimmed.startsWith('+') ? '+' : '') + trimmed.replace(/\D/g, '');
};
export async function requestOtp(input) {
  const data = parse(otpRequestSchema,input);
  const phone = normalizePhone(data.phone);
  const code = String(randomInt(0,1000000)).padStart(6,'0');
  const db = await getDb();
  await otpCodes(db).deleteMany({phone});
  await otpCodes(db).insertOne({phone,codeHash:tokenHash(code),attempts:0,expiresAt:new Date(Date.now()+5*60000),createdAt:new Date()});
  await notify({
    key:`otp:${phone}:${Date.now()}`,channel:'sms',recipient:phone,
    subject:'Your J.M. Tyres login code',
    message:`Your one-time login code is ${code}. It expires in 5 minutes. Never share it.`,
    sensitiveMessage:true,
  });
  return {sent:true,phone,devCode:env.allowDevOtpCode ? code : undefined};
}
export async function authenticateOtp(input) {
  const data = parse(otpVerifySchema,input);
  const phone = normalizePhone(data.phone);
  const db = await getDb();
  const otp = await otpCodes(db).findOne({phone});
  if (!otp || otp.expiresAt <= new Date()) throw new ApiError(400,'This code has expired. Request a new one.','OTP_EXPIRED');
  if (otp.attempts >= 5) throw new ApiError(429,'Too many incorrect attempts. Request a new code.','OTP_LOCKED');
  const givenHash=tokenHash(data.code);
  const storedHash=typeof otp.codeHash === 'string' ? otp.codeHash : '';
  const hashMatches=Buffer.byteLength(givenHash,'utf8')===Buffer.byteLength(storedHash,'utf8') && timingSafeEqual(Buffer.from(givenHash,'utf8'),Buffer.from(storedHash,'utf8'));
  if (!hashMatches) {
    await otpCodes(db).updateOne({_id:otp._id},{$inc:{attempts:1}});
    throw new ApiError(401,'That code is incorrect.','OTP_INVALID');
  }
  await otpCodes(db).deleteMany({phone});
  const user = await users(db).findOne({phone,accountStatus:'active'});
  if (user) return user;
  if (await users(db).findOne({phone})) throw new ApiError(403,'This account is not active.','ACCOUNT_DISABLED');
  const base = String(phone).replace(/\D/g,'');
  let email = `${base}@otp.jmtyres.local`;
  if (await users(db).findOne({email})) email = `${base}.${randomBytes(4).toString('hex')}@otp.jmtyres.local`;
  const created = {name:'Customer',email,phone,phoneVerified:true,role:'customer',accountStatus:'active',createdAt:new Date(),updatedAt:new Date()};
  try {const result=await users(db).insertOne(created);created._id=result.insertedId;}
  catch(error){
    if(error.code===11000){
      const existing = await users(db).findOne({email});
      if (existing) {if (existing.accountStatus !== 'active') throw new ApiError(403,'This account is not active.','ACCOUNT_DISABLED'); return existing;}
    }
    throw error;
  }
  return created;
}
export async function logout(req) {
  const token = readSessionToken(req);
  if (!token) return;
  try {const payload=await verifySession(token);const db=await getDb();await sessions(db).deleteOne({id:payload.jti});}
  catch { /* Clearing the cookie still signs the user out. */ }
}
export async function updateProfile(user,input) {
  const data = parse(profileSchema,input);
  const db = await getDb();
  await users(db).updateOne({_id:user._id},{$set:{...data,updatedAt:new Date()}});
  return {...publicUser(user),...data};
}
export async function issueReset(emailAddress) {
  const value = parse(email,emailAddress);
  const db = await getDb();
  const user = await users(db).findOne({email:value,accountStatus:'active'});
  if (!user) return null;
  const token = newResetToken();
  // Only the newest reset link may stay valid.
  await passwordResets(db).deleteMany({userId:user._id});
  await passwordResets(db).insertOne({tokenHash:tokenHash(token),userId:user._id,expiresAt:new Date(Date.now()+30*60000),createdAt:new Date()});
  return {user,token};
}
export async function resetPassword(input) {
  const data = parse(resetSchema,input);
  const db = await getDb();
  const hash = await bcrypt.hash(data.password,12);
  return withTransaction(async session => {
    const reset = await passwordResets(db).findOneAndDelete({tokenHash:tokenHash(data.token),expiresAt:{$gt:new Date()}},{session});
    if (!reset) throw new ApiError(400,'This reset link has expired or has already been used.');
    await users(db).updateOne({_id:reset.userId},{$set:{passwordHash:hash,updatedAt:new Date()}},{session});
    await sessions(db).deleteMany({userId:reset.userId},{session});
    return true;
  });
}
