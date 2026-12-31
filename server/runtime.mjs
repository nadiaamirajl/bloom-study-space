import pg from 'pg';
import { OAuth2Client } from 'google-auth-library';
import { repository } from './repository.mjs';
import {libraryRepository} from './library-repository.mjs';
import {supabaseStorage} from './storage.mjs';
import {paymentRepository} from './payment-repository.mjs';
import {releaseMatches} from './release-db.mjs';
import {midtransProvider} from './midtrans.mjs';
import {calendarRepository} from './calendar-repository.mjs';
import {googleCalendar} from './google-calendar.mjs';
import { createApp } from './app.mjs';
import {rateLimitRepository} from './http-protection.mjs';

export function createRuntime(app,config,{worker=false}={}) {
  const pool = config.databaseUrl
    ? new pg.Pool({connectionString:config.databaseUrl,connectionTimeoutMillis:4000,max:worker?1:process.env.VERCEL==='1'?3:10})
    : null;
  if(pool) pool.on('error',()=>console.warn('PostgreSQL connection interrupted.'));
  const repo = pool ? repository(pool) : null;
  const googleClient = config.googleClientId && config.googleClientSecret
    ? new OAuth2Client(config.googleClientId,config.googleClientSecret,config.callback)
    : null;
  let storage=null;
  if(config.storageBeta.enabled&&(config.release.managed||config.storageBeta.emails.length)){try{storage=supabaseStorage(config.storageBeta)}catch{console.warn('Study Library beta configuration incomplete.')}}
  const libraryRepo=storage&&pool?libraryRepository(pool,{managed:config.release.strict}):null;
  let midtrans=null;
  if(config.paymentBeta.enabled&&(config.release.managed||config.paymentBeta.emails.length)){try{midtrans=midtransProvider(config.paymentBeta)}catch{console.warn('Bloom payment sandbox configuration incomplete.')}}
  const paymentRepo=midtrans&&pool?paymentRepository(pool,{live:config.release.live,managed:config.release.strict,maxAccounts:config.release.maxAccounts}):null;
  const calendarProvider=config.calendarBeta.enabled&&config.calendarBeta.clientId&&config.calendarBeta.clientSecret&&paymentRepo?googleCalendar(config.calendarBeta):null;
  const calendarRepo=calendarProvider&&pool?calendarRepository(pool):null;
  const releaseGuard=config.release.strict&&(!config.release.managed||config.release.enabled)?()=>pool&&releaseMatches(pool,config.release.mode):null;
  return {app:createApp({config,releaseGuard,worker,rateLimit:pool&&config.release.managed?rateLimitRepository(pool):null,repo,googleClient,app,libraryRepo,storage,paymentRepo,midtrans,calendarProvider,calendarRepo}),pool,repo,googleClient,paymentRepo,midtrans};
}
