import 'dotenv/config';

const port = Number(process.env.PORT || 5173);
const onRender = process.env.RENDER === 'true';
const onVercel = process.env.VERCEL === '1' && process.env.VERCEL_ENV !== 'development';
// Production sign-in must use a stable domain (not each deployment's unique URL).
const vercelHost = onVercel && (process.env.VERCEL_ENV === 'production'
  ? (process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL)
  : (process.env.VERCEL_BRANCH_URL || process.env.VERCEL_URL));
const host = process.env.HOST || (onRender ? '0.0.0.0' : '127.0.0.1');
const originUrl = new URL(process.env.APP_ORIGIN || (onRender && process.env.RENDER_EXTERNAL_URL) || (vercelHost && 'https://' + vercelHost) || 'http://localhost:' + port);
if (!['http:', 'https:'].includes(originUrl.protocol) || originUrl.pathname !== '/' || originUrl.search || originUrl.hash || originUrl.username || originUrl.password) {
  throw new Error('APP_ORIGIN must be a base URL like http://localhost:5173.');
}
if (process.env.NODE_ENV === 'production' && originUrl.protocol !== 'https:') {
  throw new Error('Production APP_ORIGIN must use HTTPS.');
}
// Preview builds remain a guest-only workspace; production credentials stay separate.
const guestPreview = onVercel && process.env.VERCEL_ENV !== 'production';
export const config = Object.freeze({
  port, host,
  origin: originUrl.origin,
  secureCookie: originUrl.protocol === 'https:',
  callback: originUrl.origin + '/api/auth/google/callback',
  databaseUrl: guestPreview ? '' : process.env.DATABASE_URL?.trim() || '',
  googleClientId: guestPreview ? '' : process.env.GOOGLE_CLIENT_ID?.trim() || '',
  googleClientSecret: guestPreview ? '' : process.env.GOOGLE_CLIENT_SECRET?.trim() || '',
  allowedGoogleEmails: Object.freeze((process.env.BLOOM_ALLOWED_GOOGLE_EMAILS || '')
    .split(',').map(email => email.trim().toLowerCase()).filter(Boolean))
});
