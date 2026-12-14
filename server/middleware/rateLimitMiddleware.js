import { getDb } from '../config/db.js';
import { rateLimits } from '../models/RateLimitModel.js';
import { ApiError } from '../utils/validation.js';
import { asyncRoute } from '../utils/http.js';

// Counters live in MongoDB so rate limits work across Express replicas.
// req.ip uses only the socket by default; configure TRUST_PROXY for known
// reverse proxies rather than accepting spoofable forwarded IP headers.
export const rateLimit = (label,max=12,windowMinutes=60) => asyncRoute(async(req,_res,next)=>{
  const ip=String(req.ip || 'local').slice(0,80);
  const windowId=Math.floor(Date.now()/(windowMinutes*60000));
  const name=typeof label==='function'?label(req):label;
  const key=`${name}:${ip}:${windowId}`;
  const db=await getDb();let doc;
  const expiresAt=new Date((windowId+1)*windowMinutes*60000+3600000);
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
  if (!doc) return next();
  if (doc.count>max) throw new ApiError(429,'Too many attempts. Please try again later.','RATE_LIMITED');
  next();
});
