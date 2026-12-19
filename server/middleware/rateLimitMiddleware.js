import { createHash } from 'node:crypto';
import { getDb } from '../config/db.js';
import { rateLimits } from '../models/RateLimitModel.js';
import { ApiError } from '../utils/validation.js';
import { asyncRoute } from '../utils/http.js';

// Counters live in MongoDB so rate limits work across Express replicas.
// req.ip uses the socket by default; configure TRUST_PROXY for known
// reverse proxies rather than accepting spoofable forwarded IP headers.
// opts.identifier derives a per-account secondary key (email/phone) so one
// client cannot lock out every user sharing the same proxy IP.
export const rateLimit = (label,max=12,windowMinutes=60,opts={}) => asyncRoute(async(req,_res,next)=>{
  const ip=String(req.ip || 'local').slice(0,80);
  const windowId=Math.floor(Date.now()/(windowMinutes*60000));
  const name=typeof label==='function'?label(req):label;
  const keys=[`${name}:${ip}:${windowId}`];
  if (typeof opts.identifier === 'function') {
    const raw=opts.identifier(req);
    const normalized=typeof raw === 'string' ? raw.trim().toLowerCase().slice(0,254) : '';
    if (normalized) {
      const digest=createHash('sha256').update(normalized).digest('hex').slice(0,32);
      keys.push(`${name}:id:${digest}:${windowId}`);
    }
  }
  const idMax=Number.isFinite(opts.identifierMax) ? opts.identifierMax : max;
  const db=await getDb();
  const expiresAt=new Date((windowId+1)*windowMinutes*60000+3600000);
  for (let index=0; index<keys.length; index+=1) {
    const key=keys[index];
    let doc;
    try {
      doc=await rateLimits(db).findOneAndUpdate({key},{$inc:{count:1},$setOnInsert:{expiresAt}},{upsert:true,returnDocument:'after'});
    } catch(error) {
      // 11000: a concurrent request inserted the window document first. Re-read
      // and increment it (the $setOnInsert is a no-op there but repairs any
      // legacy document that was written without an expiry).
      if (error.code===11000) doc=await rateLimits(db).findOneAndUpdate({key},{$inc:{count:1},$setOnInsert:{expiresAt}},{returnDocument:'after'});
      else throw error;
    }
    // If the TTL index deleted the document between the two writes, fail open —
    // rate limiting is best-effort and must never turn into a 500.
    if (!doc) continue;
    const limit=index===0 ? max : idMax;
    if (doc.count>limit) throw new ApiError(429,'Too many attempts. Please try again later.','RATE_LIMITED');
  }
  next();
});
