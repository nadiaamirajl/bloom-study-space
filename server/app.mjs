import express from 'express';
import {securityHeaders,isBillingPath,publicBurstAllowed,accountQuota} from './http-protection.mjs';
import {registerCalendarRoutes} from './calendar-routes.mjs';
import {registerPaymentRoutes,paymentEnabled} from './payment-routes.mjs';
import {registerLibraryRoutes} from './library-routes.mjs';
import { fileURLToPath } from 'node:url';
import {
  randomToken,tokenHash,SESSION_SECONDS,ATTEMPT_SECONDS,SESSION_COOKIE,ATTEMPT_COOKIE,
  readCookie,cookieOptions,isSameOrigin,googleAuthorizationUrl,googleIdentity,
  validRevision,validateWorkspace
} from './security.mjs';

const publicDir = fileURLToPath(new URL('../public/', import.meta.url));
const attemptPath = '/api/auth/google';
const publicUser = row => ({id:row.id,email:row.email,displayName:row.display_name});
const err = (res, status, code, message) => res.status(status).json({code,message});
const expiry = seconds => new Date(Date.now() + seconds * 1000);

export function createApp({config,repo,googleClient,libraryRepo,storage,paymentRepo,midtrans,calendarRepo,calendarProvider,releaseGuard,rateLimit,worker=false,app=express()}) {
  app.disable('x-powered-by');
  app.use((req,res,next) => {
    res.set({
      ...securityHeaders({https:config.secureCookie,billing:isBillingPath(req.path)}),
      'Cache-Control':'no-store'
    });
    next();
  });
  if(!worker)app.use('/api',(req,res,next)=>{
    if(publicBurstAllowed(req.originalUrl.split('?')[0],req.socket.remoteAddress,req.method))return next();
    return res.set('Retry-After','60').status(429).json({code:'RATE_LIMIT',message:'Too many requests. Try again shortly.'});
  });
  app.use('/api/feedback', express.json({limit:'12kb',strict:true}));
  app.use('/api', express.json({limit:'2mb',strict:true}));

  if(releaseGuard)app.use('/api',async(req,res,next)=>{
    if(req.path==='/health')return next();
    if(!await releaseGuard())return err(res,503,'RELEASE_DATABASE','Release database has not been verified. Contact support.');
    next();
  });
  const googleConfigured = Boolean(config.googleClientId && config.googleClientSecret && googleClient);
  const allowedAccount = email => !config.allowedGoogleEmails?.length ||
    config.allowedGoogleEmails.includes(String(email).trim().toLowerCase());
  async function dbReady() {
    if (!repo) return false;
    try { return await repo.ready(); } catch { return false; }
  }
  // The cookie alone determines ownership. The expected account header is a
  // safety check against stale tabs, never a way to select a user's workspace.
  const accountChanged = res => err(res,409,'ACCOUNT_CHANGED',
    'Account changed in another tab. Local data is kept. Export a backup if needed, then reload this tab.');
  function checkExpectedAccount(req,res,next) {
    const expected=req.get('X-Bloom-Account');
    if (!expected && req.method==='PUT') {
      return err(res,400,'ACCOUNT_REQUIRED','Reload Bloom before saving your workspace.');
    }
    if (expected && expected!==req.bloomUser.id) return accountChanged(res);
    next();
  }
  async function requireUser(req,res,next) {
    const raw = readCookie(req,SESSION_COOKIE);
    if (!raw) return err(res,401,'LOGIN_REQUIRED','Sign in to access your workspace.');
    if (!repo) return err(res,503,'DATABASE_OFFLINE','PostgreSQL is not configured.');
    try {
      const user = await repo.sessionUser(tokenHash(raw));
      if (!user) return err(res,401,'SESSION_EXPIRED','Sign in again to continue syncing.');
      if (!allowedAccount(user.email)) return err(res,403,'ACCESS_RESTRICTED','This account is not approved for the hosted preview.');
      req.bloomUser=user;
      const quota=accountQuota(req.originalUrl.split('?')[0],req.method);
      if(rateLimit&&quota){
        try{
          if(!await rateLimit(user.id,quota))return res.set('Retry-After',String(quota.seconds)).status(429).json({code:'RATE_LIMIT',message:'Too many requests. Try again shortly.'});
        }catch{return err(res,503,'SECURITY_OFFLINE','Request protection is temporarily unavailable. Try again.');}
      }
      next();
    } catch {return err(res,503,'DATABASE_OFFLINE','Database temporarily unavailable. Local changes are kept.');}
  }
  function sameOrigin(req,res,next) {
    if (!isSameOrigin(req,config.origin)) return err(res,403,'ORIGIN_MISMATCH','Open Bloom using its configured URL.');
    next();
  }

  app.get('/api/health',(_req,res) => res.json({status:'ok'}));

  app.get('/api/config',async (_req,res) => {
    const databaseReady = await dbReady();
    res.json({googleConfigured,databaseReady,configured:googleConfigured&&databaseReady,
      loginUrl:config.origin+'/api/auth/google',billingAvailable:paymentEnabled(config,paymentRepo,midtrans),managedPlus:!!config.release?.strict&&paymentEnabled(config,paymentRepo,midtrans),paymentSandbox:!config.release?.live});
  });

  app.get('/api/auth/session',async (req,res) => {
    const token=readCookie(req,SESSION_COOKIE);
    if (!token) return res.json({user:null});
    if (!repo) return err(res,503,'DATABASE_OFFLINE','Database not configured.');
    try {
      const user=await repo.sessionUser(tokenHash(token));
      if (!user || !allowedAccount(user.email)) {
        res.clearCookie(SESSION_COOKIE,cookieOptions(config));
        return res.json({user:null});
      }
      res.json({user:publicUser(user)});
    } catch {err(res,503,'DATABASE_OFFLINE','Cannot check your account right now.');}
  });

  const loginResult=(res,state)=>res.redirect(303,config.origin+'/app?auth='+state);
  app.get('/api/auth/google',async (req,res) => {
    if (!googleConfigured || !(await dbReady())) return loginResult(res,'unavailable');
    // Use the exact canonical origin so the callback reads the same host's cookie.
    if (req.get('host') !== new URL(config.origin).host) return res.redirect(303,config.origin+'/api/auth/google');
    try {
      const browser=randomToken(), state=randomToken(), verifier=randomToken(), nonce=randomToken();
      await repo.cleanup();
      await repo.createAttempt({
        stateHash:tokenHash(state),browserHash:tokenHash(browser),verifier,nonce,
        expiresAt:expiry(ATTEMPT_SECONDS)
      });
      res.cookie(ATTEMPT_COOKIE,browser,{...cookieOptions(config,attemptPath),maxAge:ATTEMPT_SECONDS*1000});
      return res.redirect(302,googleAuthorizationUrl(config,{state,verifier,nonce}));
    } catch {return loginResult(res,'unavailable');}
  });

  app.get('/api/auth/google/callback',async (req,res) => {
    const browser=readCookie(req,ATTEMPT_COOKIE);
    res.clearCookie(ATTEMPT_COOKIE,cookieOptions(config,attemptPath));
    const state=req.query.state;
    if (!repo || !googleConfigured || !browser ||
        typeof state !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(state)) {
      return loginResult(res,'invalid');
    }
    try {
      // Consume once, before exchanging the code. A replay or another browser is rejected.
      const attempt=await repo.consumeAttempt(tokenHash(state),tokenHash(browser));
      if (!attempt) return loginResult(res,'invalid');
      if (req.query.error) return loginResult(res,'cancelled');
      if (typeof req.query.code !== 'string' || !req.query.code || req.query.code.length>4000) return loginResult(res,'invalid');
      const {tokens}=await googleClient.getToken({code:req.query.code,codeVerifier:attempt.code_verifier,redirect_uri:config.callback});
      if (!tokens.id_token) return loginResult(res,'invalid');
      const ticket=await googleClient.verifyIdToken({idToken:tokens.id_token,audience:config.googleClientId});
      const identity=googleIdentity(ticket.getPayload(),attempt.nonce);
      if (!allowedAccount(identity.email)) return loginResult(res,'restricted');
      const user=await repo.upsertUser(identity);
      // Rotate the session. Google access/refresh tokens are never sent to the browser or stored.
      const old=readCookie(req,SESSION_COOKIE);
      if (old) await repo.deleteSession(tokenHash(old));
      const raw=randomToken();
      await repo.createSession(tokenHash(raw),user.id,expiry(SESSION_SECONDS));
      res.cookie(SESSION_COOKIE,raw,{...cookieOptions(config),maxAge:SESSION_SECONDS*1000});
      return loginResult(res,'success');
    } catch {
      // Do not log OAuth codes, ID tokens, connection strings, or client secrets.
      console.warn('Bloom Google login could not complete.');
      return loginResult(res,'failed');
    }
  });

  app.post('/api/auth/logout',sameOrigin,async (req,res) => {
    const token=readCookie(req,SESSION_COOKIE);
    try {
      if (token) {
        if (!repo) return err(res,503,'DATABASE_OFFLINE','Could not sign out. Try again.');
        const expected=req.get('X-Bloom-Account');
        if (expected) {
          const current=await repo.sessionUser(tokenHash(token));
          if (current && current.id!==expected) return accountChanged(res);
        }
        await repo.deleteSession(tokenHash(token));
      }
      res.clearCookie(SESSION_COOKIE,cookieOptions(config));
      res.json({ok:true});
    } catch {err(res,503,'DATABASE_OFFLINE','Could not sign out. Try again.');}
  });

  app.get('/api/workspace',requireUser,checkExpectedAccount,async (req,res) => {
    try {res.json(await repo.readWorkspace(req.bloomUser.id));}
    catch {err(res,503,'DATABASE_OFFLINE','Cloud workspace unavailable. Local changes are kept.');}
  });
  app.put('/api/workspace',sameOrigin,requireUser,checkExpectedAccount,async (req,res) => {
    const {revision,workspace}=req.body||{};
    if (!validRevision(revision)||!validateWorkspace(workspace)) {
      return err(res,400,'INVALID_WORKSPACE','Invalid or oversized workspace. Export a local backup.');
    }
    try {
      const result=await repo.writeWorkspace(req.bloomUser.id,revision,workspace);
      if (!result) return err(res,409,'REVISION_CONFLICT','Another device saved a newer workspace. Local changes are preserved.');
      res.json(result);
    } catch {err(res,503,'DATABASE_OFFLINE','Could not save to PostgreSQL. Local changes are kept.');}
  });

  // Anonymous, write-only feedback. Never attach cookies/account IDs or study data.
  app.post('/api/feedback',sameOrigin,async (req,res) => {
    if (!req.is('application/json')) return err(res,415,'INVALID_TYPE','Send feedback as JSON.');
    const body=req.body;
    if (!body || typeof body!=='object' || Array.isArray(body) ||
        Object.keys(body).some(key=>!['category','area','message','replyEmail','website'].includes(key)) ||
        (body.website!==undefined && body.website!=='') ||
        !['suggestion','bug','general','privacy'].includes(body.category) ||
        !['general','landing','workspace','courses','calendar','assessments','grades','garden','tools','account'].includes(body.area) ||
        typeof body.message!=='string' || body.message.trim().length<10 || body.message.trim().length>2000 ||
        body.message.includes('\u0000') ||
        (body.replyEmail!==undefined && typeof body.replyEmail!=='string')) {
      return err(res,400,'INVALID_FEEDBACK','Choose a category and write a message of 10–2000 characters.');
    }
    const replyEmail=(body.replyEmail||'').trim();
    if (replyEmail && (replyEmail.length>254 || !/^[^\s@\x00-\x1f]+@[^\s@\x00-\x1f]+\.[^\s@\x00-\x1f]+$/.test(replyEmail))) {
      return err(res,400,'INVALID_EMAIL','Enter a valid reply email or leave it blank.');
    }
    if (!repo) return err(res,503,'FEEDBACK_OFFLINE','Feedback is not available here. Please try the live Bloom website.');
    try {
      const id=await repo.submitFeedback({category:body.category,area:body.area,message:body.message.trim(),replyEmail:replyEmail||null});
      if (!id) return err(res,429,'FEEDBACK_LIMIT','Feedback is busy right now. Please try again later.');
      res.status(201).json({ok:true,id});
    } catch {
      return err(res,503,'FEEDBACK_OFFLINE','Feedback could not be saved. Please try again later.');
    }
  });

  registerPaymentRoutes(app,{config,paymentRepo,midtrans,requireUser,sameOrigin,libraryRepo,calendarAvailable:!!(calendarRepo&&calendarProvider),servicesReady:!!(libraryRepo&&storage&&calendarRepo&&calendarProvider)});
  registerLibraryRoutes(app,{config,libraryRepo,storage,requireUser,sameOrigin});
  registerLibraryRoutes(app,{config,libraryRepo,storage,requireUser,sameOrigin,prefix:'/api/paid-library',paidGate:async(req,res,next)=>{
    if(!paymentEnabled(config,paymentRepo,midtrans)||!config.release?.managed&&!config.paymentBeta.emails.includes(String(req.bloomUser.email).trim().toLowerCase()))return err(res,404,'PAYMENT_DISABLED','Local payment sandbox is unavailable.');
    try{
      if(!(await paymentRepo.entitlement(req.bloomUser.id)).active)return err(res,403,'PLUS_REQUIRED','An active Plus pass is required. Open billing.');
      next();
    }catch{return err(res,503,'BILLING_OFFLINE','Unable to verify Plus access. Try again.')}
  }});
  registerLibraryRoutes(app,{config,libraryRepo,storage,requireUser,sameOrigin,prefix:'/api/library-recovery',recovery:true,paidGate:async(req,res,next)=>{
    if(!paymentEnabled(config,paymentRepo,midtrans))return err(res,404,'PAYMENT_DISABLED','Billing is unavailable.');
    try{
      if(!await paymentRepo.hasHistory(req.bloomUser.id)&&!await libraryRepo?.hasSavedMaterials?.(req.bloomUser.id))return err(res,403,'NO_LIBRARY_HISTORY','No paid Study Library history.');
      next();
    }catch{return err(res,503,'BILLING_OFFLINE','Unable to check access. Try again.')}
  }});
  registerCalendarRoutes(app,{config,calendarRepo,calendarProvider,paymentRepo,midtrans,requireUser,sameOrigin});
  app.use('/api',(_req,res)=>err(res,404,'NOT_FOUND','API endpoint not found.'));
  // Static files are restricted to public/. The .env file, schema and source backend are never served.
  app.get(/^\/$/,(_req,res)=>res.sendFile('landing.html',{root:publicDir}));
  app.get(/^\/app\/$/,(req,res)=>res.redirect(308,'/app'+new URL(req.originalUrl,'http://localhost').search));
  app.get('/app',(_req,res)=>res.sendFile('index.html',{root:publicDir}));
  for(const slug of ['gpa-calculator','exam-study-planner','privacy','privacy-request','feedback','pricing','terms','refunds']){
    app.get(new RegExp('^/'+slug+'/$'),(req,res)=>res.redirect(308,'/'+slug+new URL(req.originalUrl,'http://localhost').search));
    app.get('/'+slug,(_req,res)=>res.sendFile(slug+'.html',{root:publicDir}));
  }
  app.get(['/billing','/billing/','/billing.html'],(_req,res)=>{
    if(!paymentEnabled(config,paymentRepo,midtrans))return res.status(404).type('text/plain').send('Not found');
    return res.sendFile('billing.html',{root:publicDir});
  });
  app.use(express.static(publicDir,{dotfiles:'deny',index:'index.html',maxAge:0}));
  app.use((_req,res)=>res.status(404).type('text/plain').send('Not found'));
  app.use((error,_req,res,_next)=>{
    if (error.type==='entity.too.large') return err(res,413,'TOO_LARGE',_req.path==='/api/feedback'?'Feedback is too long.':'Workspace is too large. Export a backup.');
    if (error instanceof SyntaxError && error.status===400) return err(res,400,'INVALID_JSON','Invalid request.');
    console.error('Bloom request failed.');
    err(res,500,'SERVER_ERROR','Something went wrong on the server.');
  });
  return app;
}
