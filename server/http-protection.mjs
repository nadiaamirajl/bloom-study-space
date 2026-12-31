import {createHash} from 'node:crypto';

export function securityHeaders({https=false,billing=false}={}){
  // Existing planner controls and isolated HTML quizzes still use inline scripts/styles.
  const snap=billing?' https://app.midtrans.com https://app.sandbox.midtrans.com':'';
  const provider=billing?snap+' https://api.midtrans.com https://api.sandbox.midtrans.com':'';
  return {
    'X-Content-Type-Options':'nosniff',
    'Referrer-Policy':'no-referrer',
    'X-Frame-Options':'DENY',
    'Permissions-Policy':'camera=(), microphone=(), geolocation=()',
    'Content-Security-Policy':[
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'"+snap,
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' data: https://fonts.gstatic.com",
      "img-src 'self' data: blob:"+provider,
      "connect-src 'self' https://us.i.posthog.com"+provider,
      "frame-src 'self' blob:"+snap,
      "worker-src 'self' blob:",
      "object-src 'none'",
      "base-uri 'none'",
      "frame-ancestors 'none'",
      "form-action 'self'"+snap
    ].join('; '),
    ...(https?{'Strict-Transport-Security':'max-age=86400'}:{})
  };
}

export function isBillingPath(path){
  return /^\/billing(?:\.html|\/)?$/i.test(path);
}

// Local/isolate-local burst protection. The persistent account limiter below
// handles expensive operations across instances; this map is deliberately bounded.
export function createBurstLimiter({now=Date.now,maxKeys=2048}={}){
  const entries=new Map();
  return function allow(key,limit,seconds=60){
    const time=now(),window=seconds*1000;
    let entry=entries.get(key);
    if(entry&&time>=entry.until){entries.delete(key);entry=null}
    if(!entry){
      if(entries.size>=maxKeys){
        for(const [k,v] of entries)if(time>=v.until)entries.delete(k);
      }
      if(entries.size>=maxKeys)return false;
      entry={count:0,until:time+window};entries.set(key,entry);
    }
    if(entry.count>=limit)return false;
    entry.count++;
    return true;
  };
}
const burst=createBurstLimiter();
export function publicBurstAllowed(path,ip,method='GET'){
  const subject=createHash('sha256').update(String(ip||'unknown')).digest('hex');
  const p=path.toLowerCase().replace(/\/+$/,'');
  // A valid Midtrans notification must not be rate-limited by shared provider IP.
  if(p==='/api/billing/notification'&&method==='POST')return true;
  if(!burst('api:'+subject,300))return false;
  if(p==='/api/auth/google'||p==='/api/auth/google/callback')return burst('login:'+subject,30);
  if(p==='/api/feedback'&&method==='POST')return burst('feedback:'+subject,30);
  return true;
}
export function accountQuota(path,method){
  const p=path.toLowerCase().replace(/\/+$/,'');
  if(method==='POST'&&p==='/api/calendar/google/sync')return {scope:'calendar-sync',limit:12,seconds:60};
  if(method==='POST'&&p==='/api/calendar/google/connect')return {scope:'calendar-connect',limit:8,seconds:600};
  if(method==='POST'&&p==='/api/billing/checkout')return {scope:'checkout',limit:10,seconds:600};
  if(method==='POST'&&/^\/api\/billing\/orders\/[^/]+\/check$/.test(p))return {scope:'payment-check',limit:30,seconds:60};
  if(method==='POST'&&/^\/api\/(?:paid-library|library)\/[^/]+\/files$/.test(p))return {scope:'file-upload',limit:12,seconds:60};
  if(method==='GET'&&/^\/api\/(?:paid-library|library|library-recovery)\/files\/[^/]+$/.test(p))return {scope:'file-download',limit:60,seconds:60};
  if(method==='PUT'&&(/^\/api\/(?:paid-library|library)\/[^/]+$/.test(p)||p==='/api/workspace'))return {scope:'save',limit:100,seconds:60};
  return null;
}
export function rateLimitRepository(pool){
  return async function allow(user,{scope,limit,seconds}){
    const {rows}=await pool.query(`
      INSERT INTO bloom_security_quota(user_id,scope,window_start,hits)
      VALUES ($1,$2,now(),1)
      ON CONFLICT (user_id,scope) DO UPDATE SET
        window_start=CASE WHEN bloom_security_quota.window_start <= now()-($4::int * interval '1 second') THEN now() ELSE bloom_security_quota.window_start END,
        hits=CASE WHEN bloom_security_quota.window_start <= now()-($4::int * interval '1 second') THEN 1 ELSE bloom_security_quota.hits+1 END
      WHERE bloom_security_quota.window_start <= now()-($4::int * interval '1 second') OR bloom_security_quota.hits<$3
      RETURNING hits`,[user,scope,limit,seconds]);
    return rows.length>0;
  };
}
