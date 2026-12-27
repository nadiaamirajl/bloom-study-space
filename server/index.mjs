import pg from 'pg';
import { OAuth2Client } from 'google-auth-library';
import { config } from './config.mjs';
import { repository } from './repository.mjs';
import { createApp } from './app.mjs';

const pool = config.databaseUrl
  ? new pg.Pool({connectionString:config.databaseUrl,connectionTimeoutMillis:4000,max:10})
  : null;
if(pool) pool.on('error',()=>console.warn('PostgreSQL connection interrupted.'));
const repo = pool ? repository(pool) : null;
const googleClient = config.googleClientId && config.googleClientSecret
  ? new OAuth2Client(config.googleClientId,config.googleClientSecret,config.callback)
  : null;
const app = createApp({config,repo,googleClient});
const server = app.listen(config.port,config.host,async()=>{
  console.log('Bloom is running at '+config.origin);
  let ready=false;
  try {ready=!!repo&&await repo.ready();} catch {}
  console.log('PostgreSQL:',ready?'ready':'not ready (guest mode still works; run npm run db:init after setup)');
  console.log('Google login:',googleClient&&ready?'configured; test in your browser':'not ready (guest mode still works)');
});
server.on('error',err=>{console.error(err.code==='EADDRINUSE'?'Port is busy. Stop the previous Bloom server with Ctrl+C.':'Could not start Bloom.');process.exitCode=1;});
async function stop() {
  server.close(async()=>{if(pool)await pool.end();process.exit(0);});
}
process.on('SIGINT',stop);
process.on('SIGTERM',stop);
