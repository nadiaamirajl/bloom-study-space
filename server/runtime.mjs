import pg from 'pg';
import { OAuth2Client } from 'google-auth-library';
import { config } from './config.mjs';
import { repository } from './repository.mjs';
import { createApp } from './app.mjs';

export function createRuntime(app) {
  const pool = config.databaseUrl
    ? new pg.Pool({connectionString:config.databaseUrl,connectionTimeoutMillis:4000,max:process.env.VERCEL==='1'?3:10})
    : null;
  if(pool) pool.on('error',()=>console.warn('PostgreSQL connection interrupted.'));
  const repo = pool ? repository(pool) : null;
  const googleClient = config.googleClientId && config.googleClientSecret
    ? new OAuth2Client(config.googleClientId,config.googleClientSecret,config.callback)
    : null;
  return {app:createApp({config,repo,googleClient,app}),pool,repo,googleClient};
}
