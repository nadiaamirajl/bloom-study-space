import pg from 'pg';
import {config} from '../server/config.mjs';
import {releaseMatches} from '../server/release-db.mjs';
import {ACCOUNT_LIMIT,GLOBAL_LIMIT} from '../server/library-repository.mjs';
if(!config.databaseUrl){console.error('Configure the release database first.');process.exit(1)}
const pool=new pg.Pool({connectionString:config.databaseUrl,connectionTimeoutMillis:4000,max:1});
try{
 if(!await releaseMatches(pool,config.release.mode))throw Error('Run db:init against the correct environment first.');
 const pattern=config.release.live?'bloom-live-%':'bloom-sbx-%';
 const {rows:[seats]}=await pool.query('SELECT count(*)::int AS n FROM bloom_plus_seats');
 const {rows:[files]}=await pool.query('SELECT coalesce(sum(size_bytes),0) AS bytes,count(*)::int AS n FROM bloom_library_files');
 const {rows:orders}=await pool.query('SELECT state,count(*)::int AS orders FROM bloom_payment_orders WHERE order_id LIKE $1 GROUP BY state ORDER BY state',[pattern]);
 const {rows:[active]}=await pool.query("SELECT count(DISTINCT user_id)::int AS n FROM bloom_payment_orders WHERE order_id LIKE $1 AND state='paid' AND access_from<=now() AND access_until>now()",[pattern]);
 console.log(JSON.stringify({environment:config.release.mode,checkoutConfiguredOpen:config.release.purchasesOpen,
  reservedAccounts:seats.n,accountCap:config.release.maxAccounts,activeAccounts:active.n,
  fileCount:files.n,usedMiB:Math.round(Number(files.bytes)/1048576*10)/10,
  accountQuotaMiB:ACCOUNT_LIMIT/1048576,globalQuotaMiB:GLOBAL_LIMIT/1048576,orders},null,2));
}catch{console.error('Could not read commercial status. Check database initialization and release mode.');process.exitCode=1}
finally{await pool.end()}
