import { randomBytes, createHash } from 'node:crypto';

export const randomToken = () => randomBytes(32).toString('base64url');
export const tokenHash = (value) => createHash('sha256').update(value).digest('hex');
export const pkceChallenge = (value) => createHash('sha256').update(value).digest('base64url');
export const SESSION_SECONDS = 7 * 24 * 60 * 60;
export const ATTEMPT_SECONDS = 10 * 60;
export const SESSION_COOKIE = 'bloom_session';
export const ATTEMPT_COOKIE = 'bloom_oauth';
export const MAX_WORKSPACE_BYTES = 1_500_000;

export function readCookie(req, name) {
  const source = req.headers.cookie || '';
  for (const part of source.split(';')) {
    const [key, ...value] = part.trim().split('=');
    if (key !== name) continue;
    try {
      const decoded = decodeURIComponent(value.join('='));
      return /^[A-Za-z0-9_-]{43}$/.test(decoded) ? decoded : null;
    } catch { return null; }
  }
  return null;
}

export function cookieOptions(config, path = '/') {
  return { httpOnly: true, sameSite: 'lax', secure: config.secureCookie, path };
}

export function isSameOrigin(req, origin) {
  return req.headers.origin === origin;
}

export function googleAuthorizationUrl(config, attempt) {
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search = new URLSearchParams({
    client_id: config.googleClientId,
    redirect_uri: config.callback,
    response_type: 'code',
    scope: 'openid email profile',
    state: attempt.state,
    nonce: attempt.nonce,
    code_challenge: pkceChallenge(attempt.verifier),
    code_challenge_method: 'S256',
    prompt: 'select_account'
  });
  return url.toString();
}

export function googleIdentity(payload, expectedNonce) {
  if (!payload || payload.nonce !== expectedNonce || typeof payload.sub !== 'string' ||
      !payload.sub || typeof payload.email !== 'string' || !payload.email ||
      payload.email_verified !== true) {
    throw new Error('Google identity is incomplete or invalid.');
  }
  return {
    googleSub: payload.sub,
    email: payload.email,
    displayName: typeof payload.name === 'string' && payload.name.trim() ? payload.name.trim().slice(0, 200) : payload.email
  };
}

const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const id = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,200}$/.test(value) && !['__proto__','constructor','prototype'].includes(value);
const color = value => value===undefined || typeof value==='string' && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value);
function safeTree(value,depth=0){
  if(depth>40)return false;
  if(value===null||['string','number','boolean'].includes(typeof value))return true;
  if(Array.isArray(value))return value.every(v=>safeTree(v,depth+1));
  return object(value)&&Object.entries(value).every(([k,v])=>!['__proto__','constructor','prototype'].includes(k)&&safeTree(v,depth+1));
}
const row = value => object(value) && id(value.id);
const arrays = ['courses', 'topics', 'exams', 'history'];
export function validSemester(s) {
  return object(s) && arrays.every(k => Array.isArray(s[k])) &&
    s.courses.every(c => row(c) && typeof c.name === 'string' && color(c.color) && color(c.pale)) &&
    s.topics.every(t => row(t) && typeof t.title === 'string' && id(t.course)) &&
    s.exams.every(e => row(e) && typeof e.name === 'string' && id(e.course)) &&
    s.history.every(object) &&
    ['deadlines','extraSessions','gradeItems','prepHistory'].every(k => s[k] === undefined || (Array.isArray(s[k]) && s[k].every(object)));
}

export function validateWorkspace(workspace) {
  if (!object(workspace) || !validSemester(workspace.state) ||
      !Array.isArray(workspace.archive) || workspace.archive.length > 100 ||
      !workspace.archive.every(validSemester) || workspace.state.entryPending === true) {
    return false;
  }
  return safeTree(workspace) && Buffer.byteLength(JSON.stringify(workspace), 'utf8') <= MAX_WORKSPACE_BYTES;
}

export const validRevision = revision => Number.isSafeInteger(revision) && revision >= 0 && revision < 2147483647;
