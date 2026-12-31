import 'dotenv/config';
import pg from 'pg';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';

export async function reviewAccount(db,id){
  const {rows:[r]}=await db.query(`SELECT
     EXISTS(SELECT 1 FROM bloom_users WHERE id=$1) AS exists,
     (SELECT count(*)::int FROM bloom_workspaces WHERE user_id=$1) AS workspaces,
     (SELECT count(*)::int FROM bloom_library_documents WHERE user_id=$1) AS library_documents,
     (SELECT count(*)::int FROM bloom_library_files WHERE user_id=$1) AS files,
     (SELECT count(*)::int FROM bloom_payment_orders WHERE user_id=$1) AS payment_orders,
     (SELECT count(*)::int FROM bloom_plus_seats WHERE user_id=$1) AS seats,
     EXISTS(SELECT 1 FROM bloom_calendar_connections WHERE user_id=$1 AND refresh_cipher IS NOT NULL) AS calendar_connected,
     (SELECT count(*)::int FROM bloom_sessions WHERE user_id=$1 AND expires_at>now()) AS active_sessions`,[id]);
  return r;
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1])){
  const [mode,id]=process.argv.slice(2);
  if(!['staging','production'].includes(mode)||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id||'')){console.error('Usage: privacy-review.mjs staging|production verified-account-uuid');process.exit(1)}
  const url=process.env[(mode==='production'?'BLOOM_LIVE_':'BLOOM_STAGE_')+'DATABASE_URL'];
  if(!url){console.error('Release database URL is missing.');process.exit(1)}
  const db=new pg.Client({connectionString:url,connectionTimeoutMillis:5000});
  try{
    await db.connect();await db.query('BEGIN READ ONLY');
    if((await db.query('SELECT mode FROM bloom_release_environment WHERE id=1')).rows[0]?.mode!==mode)throw Error('Wrong release');
    const summary=await reviewAccount(db,id);
    await db.query('COMMIT');
    console.log(JSON.stringify(summary,null,2));
    console.log('Read-only review. No account data was deleted.');
  }catch{console.error('Privacy review failed. Verify release, account ID and database configuration.');process.exitCode=1}
  finally{await db.end().catch(()=>{})}
}
