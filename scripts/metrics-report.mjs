// Maintainer-only report. No HTTP endpoint, new tables, or write permissions needed.
import {pathToFileURL} from 'node:url';
import pg from 'pg';
import dotenv from 'dotenv';
import {ACCOUNT_LIMIT,GLOBAL_LIMIT} from '../server/library-repository.mjs';

export async function collectMetrics(client,mode,excludeEmails=[]){
  if(!['staging','production'].includes(mode))throw Error('Select staging or production.');
  const exclude=[...new Set(excludeEmails.map(s=>s.trim().toLowerCase()).filter(Boolean))];
  const pattern=mode==='production'?'bloom-live-%':'bloom-sbx-%';
  await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  try{
    await client.query("SET LOCAL statement_timeout = '30s'");
    const {rows:[marker]}=await client.query('SELECT mode FROM bloom_release_environment WHERE id=1');
    if(marker?.mode!==mode)throw Error('Database release mismatch.');
    const {rows:[accounts]}=await client.query(`
      SELECT now() AS as_of,
        count(*)::int AS registered_accounts,
        count(*) FILTER (WHERE lower(trim(u.email))=ANY($1::text[]))::int AS excluded_accounts,
        count(*) FILTER (WHERE NOT lower(trim(u.email))=ANY($1::text[]))::int AS included_accounts,
        count(*) FILTER (WHERE NOT lower(trim(u.email))=ANY($1::text[]) AND u.created_at>=now()-interval '30 days')::int AS new_accounts_last_30_days,
        count(*) FILTER (WHERE NOT lower(trim(u.email))=ANY($1::text[]) AND u.last_login_at>=now()-interval '30 days')::int AS accounts_signed_in_last_30_days,
        count(*) FILTER (WHERE NOT lower(trim(u.email))=ANY($1::text[]) AND (u.last_login_at>=now()-interval '30 days' OR w.updated_at>=now()-interval '30 days'))::int AS accounts_login_or_workspace_save_last_30_days,
        count(w.user_id) FILTER (WHERE NOT lower(trim(u.email))=ANY($1::text[]))::int AS accounts_with_saved_workspace
      FROM bloom_users u LEFT JOIN bloom_workspaces w ON w.user_id=u.id`,[exclude]);
    const {rows:[payments]}=await client.query(`
      SELECT count(*)::int AS orders,
        count(*) FILTER (WHERE o.state='paid' AND o.transaction_id IS NOT NULL AND o.access_from IS NOT NULL)::int AS verified_paid_orders,
        count(DISTINCT o.user_id) FILTER (WHERE o.state='paid' AND o.transaction_id IS NOT NULL AND o.access_from IS NOT NULL)::int AS accounts_with_verified_paid_orders,
        count(DISTINCT o.user_id) FILTER (WHERE o.state='paid' AND o.transaction_id IS NOT NULL AND o.access_from<=now() AND o.access_until>now())::int AS active_paid_accounts,
        coalesce(sum(o.amount) FILTER (WHERE o.state='paid' AND o.transaction_id IS NOT NULL AND o.access_from IS NOT NULL),0)::text AS verified_paid_order_value_idr,
        count(*) FILTER (WHERE o.state='refunded')::int AS refunded_orders
      FROM bloom_payment_orders o JOIN bloom_users u ON u.id=o.user_id
      WHERE o.order_id LIKE $1 AND NOT lower(trim(u.email))=ANY($2::text[])`,[pattern,exclude]);
    const {rows:states}=await client.query(`
      SELECT o.state,count(*)::int AS orders FROM bloom_payment_orders o JOIN bloom_users u ON u.id=o.user_id
      WHERE o.order_id LIKE $1 AND NOT lower(trim(u.email))=ANY($2::text[])
      GROUP BY o.state ORDER BY o.state`,[pattern,exclude]);
    const {rows:[storage]}=await client.query(`
      SELECT count(*)::int AS file_records,coalesce(sum(size_bytes),0)::text AS reserved_bytes,
        count(*) FILTER (WHERE status='ready')::int AS ready_files,
        coalesce(sum(size_bytes) FILTER (WHERE status='ready'),0)::text AS ready_bytes,
        count(*) FILTER (WHERE status='pending')::int AS pending_files,
        count(*) FILTER (WHERE status='failed')::int AS failed_files,
        count(*) FILTER (WHERE status='deleting')::int AS deleting_files
      FROM bloom_library_files`);
    const {rows:[seats]}=await client.query('SELECT count(*)::int AS reserved_accounts FROM bloom_plus_seats');
    await client.query('COMMIT');
    const {as_of,...users}=accounts;
    const reservedBytes=Number(storage.reserved_bytes);
    const readyBytes=Number(storage.ready_bytes);
    return {
      environment:mode,as_of,
      accounts:users,
      payments:{
        scope:mode==='production'?'LIVE VERIFIED DATABASE ORDERS':'SANDBOX SIMULATION — NO REAL REVENUE',
        ...payments,by_state:Object.fromEntries(states.map(r=>[r.state,r.orders]))
      },
      capacity_all_accounts:{
        ...seats,configured_account_cap:10,
        ...storage,reserved_bytes:reservedBytes,ready_bytes:readyBytes,
        per_account_limit_mib:ACCOUNT_LIMIT/1048576,global_limit_mib:GLOBAL_LIMIT/1048576,
        reserved_mib:Number((reservedBytes/1048576).toFixed(2)),
        reserved_percent_of_bloom_limit:Number((reservedBytes/GLOBAL_LIMIT*100).toFixed(2))
      },
      notes:[
        'Account counts are current database records, not browsers or deleted accounts. Activity means sign-in or saved workspace in the rolling 30 days; read-only returning sessions are not counted.',
        'Exclusions affect user and payment metrics only, not storage or seat usage. No email addresses or account IDs are displayed.',
        'Paid order value is the sum of current verified paid orders, before provider fees, not settlement or net revenue. Refunded orders are excluded; verify actual payouts in Midtrans.',
        'Storage reserved bytes include all file records. This is the Bloom application quota, not the provider bill or a bucket inventory.'
      ]
    };
  }catch(e){
    await client.query('ROLLBACK').catch(()=>{});
    throw e;
  }
}

async function main(){
  const mode=process.argv[2];
  if(!['staging','production'].includes(mode)||process.argv.length!==3){
    console.error('Usage: npm run metrics:report -- staging|production');process.exitCode=1;return;
  }
  dotenv.config({quiet:true});
  const value=process.env[mode==='production'?'BLOOM_LIVE_DATABASE_URL':'BLOOM_STAGE_DATABASE_URL'];
  let client;
  try{
    const url=new URL(value);
    if(!['postgres:','postgresql:'].includes(url.protocol)||!url.hostname)throw Error('Invalid database URL.');
    client=new pg.Client({connectionString:value,connectionTimeoutMillis:30000});
    await client.connect();
    const excludes=(process.env.BLOOM_METRICS_EXCLUDE_EMAILS||'').split(',');
    console.log(JSON.stringify(await collectMetrics(client,mode,excludes),null,2));
  }catch{
    console.error('Metrics unavailable. Check the selected database URL, connectivity and release marker. No credentials or private rows displayed.');
    process.exitCode=1;
  }finally{await client?.end().catch(()=>{})}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
