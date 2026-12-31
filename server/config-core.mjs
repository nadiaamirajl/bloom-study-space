import {releaseSettings} from './release.mjs';

export function buildConfig(env){
const port = Number(env.PORT || 5173);
const onRender = env.RENDER === 'true';
const onVercel = env.VERCEL === '1' && env.VERCEL_ENV !== 'development';
// Production sign-in must use a stable domain (not each deployment's unique URL).
const vercelHost = onVercel && (env.VERCEL_ENV === 'production'
  ? (env.VERCEL_PROJECT_PRODUCTION_URL || env.VERCEL_URL)
  : (env.VERCEL_BRANCH_URL || env.VERCEL_URL));
const host = env.HOST || (onRender ? '0.0.0.0' : '127.0.0.1');
const originUrl = new URL(env.APP_ORIGIN || (onRender && env.RENDER_EXTERNAL_URL) || (vercelHost && 'https://' + vercelHost) || 'http://localhost:' + port);
if (!['http:', 'https:'].includes(originUrl.protocol) || originUrl.pathname !== '/' || originUrl.search || originUrl.hash || originUrl.username || originUrl.password) {
  throw new Error('APP_ORIGIN must be a base URL like http://localhost:5173.');
}
if (env.NODE_ENV === 'production' && originUrl.protocol !== 'https:') {
  throw new Error('Production APP_ORIGIN must use HTTPS.');
}
// Preview builds remain a guest-only workspace; production credentials stay separate.
const guestPreview = onVercel && env.VERCEL_ENV !== 'production';
const release=releaseSettings(env,originUrl,{onVercel,onRender,host});
const managed=release.managed, val=release.value;
const local=release.local;
const available=managed?release.enabled:local;
const payEmails=managed?release.invited:Object.freeze((env.BLOOM_PAYMENT_BETA_EMAILS||env.BLOOM_STORAGE_BETA_EMAILS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean));
const storeEmails=managed?release.invited:Object.freeze((env.BLOOM_STORAGE_BETA_EMAILS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean));
const configuredDatabase=managed?val('DATABASE_URL'):env.DATABASE_URL?.trim()||'';
function destination(value){
  try{const u=new URL(value);return ['postgres:','postgresql:'].includes(u.protocol)?u.hostname.replace(/-pooler(?=\.)/,'')+':'+(u.port||5432)+decodeURIComponent(u.pathname):null;}catch{return null}
}
if(managed&&configuredDatabase){
  for(const other of [env.DATABASE_URL,env[release.live?'BLOOM_STAGE_DATABASE_URL':'BLOOM_LIVE_DATABASE_URL']]){
    if(other?.trim()&&(configuredDatabase===other.trim()||destination(configuredDatabase)&&destination(configuredDatabase)===destination(other.trim())))throw Error('Use a separate database URL for the managed release.');
  }
}
const calendarTokenKey=val('CALENDAR_TOKEN_KEY');
if(calendarTokenKey&&!/^[0-9a-f]{64}$/i.test(calendarTokenKey))throw Error('Calendar token key must be 32 random bytes encoded as hex.');
return Object.freeze({
  release,
  port, host,
  origin: originUrl.origin,
  secureCookie: originUrl.protocol === 'https:',
  callback: originUrl.origin + '/api/auth/google/callback',
  databaseUrl: guestPreview || (managed&&!available) ? '' : configuredDatabase,
  googleClientId: guestPreview || (managed&&!available) ? '' : val('GOOGLE_CLIENT_ID'),
  googleClientSecret: guestPreview || (managed&&!available) ? '' : val('GOOGLE_CLIENT_SECRET'),
  storageBeta: Object.freeze({
    enabled: available&&(managed||env.BLOOM_STORAGE_BETA==='true'),
    developerBypass:!release.strict,
    url:val('SUPABASE_URL'),key:val('SUPABASE_SECRET_KEY'),bucket:managed?(release.live?'study-materials-live':'study-materials-staging'):val('SUPABASE_BUCKET')||'study-materials',
    emails:storeEmails
  }),
  paymentBeta: Object.freeze({
    enabled: available&&(managed||env.BLOOM_PAYMENT_BETA==='true'&&env.MIDTRANS_IS_PRODUCTION==='false'),
    isProduction: managed?release.live:env.MIDTRANS_IS_PRODUCTION!=='false',
    serverKey:val('MIDTRANS_SERVER_KEY'),signatureSecret:val('MIDTRANS_SIGNATURE_SECRET_KEY'),clientKey:val('MIDTRANS_CLIENT_KEY'),
    emails:payEmails
  }),
  calendarBeta: Object.freeze({
    enabled: available&&(managed||env.BLOOM_CALENDAR_BETA==='true')&&val('GOOGLE_CALENDAR_REDIRECT_URI')===originUrl.origin+'/api/calendar/google/callback',
    clientId:val('GOOGLE_CALENDAR_CLIENT_ID'),clientSecret:val('GOOGLE_CALENDAR_CLIENT_SECRET'),tokenKey:calendarTokenKey,
    redirectUri: originUrl.origin+'/api/calendar/google/callback'
  }),
  allowedGoogleEmails: managed&&release.mode==='staging'?release.invited:Object.freeze((env.BLOOM_ALLOWED_GOOGLE_EMAILS || '')
    .split(',').map(email => email.trim().toLowerCase()).filter(Boolean))
});

}
