import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {collectMetrics} from '../scripts/metrics-report.mjs';
import {monitorResponse,responseDiagnostic} from '../server/monitoring.mjs';

test('Aggregate reports validate release, isolate payment modes, exclude internal accounts and leave storage totals intact',async()=>{
 const db=new PGlite();
 try{
  for(const f of ['schema.sql','study-library.sql','payments.sql','commercial.sql'])await db.exec(await readFile(new URL('../db/'+f,import.meta.url),'utf8'));
  await db.query("INSERT INTO bloom_release_environment VALUES (1,'production')");
  const a=randomUUID(),b=randomUUID(),c=randomUUID(),d=randomUUID();
  for(const [id,email,days] of [[a,'a@example.test',2],[b,'b@example.test',60],[c,'c@example.test',60],[d,'internal@example.test',1]]){
   await db.query("INSERT INTO bloom_users(id,google_sub,email,display_name,created_at,last_login_at) VALUES ($1::uuid,$1::uuid::text,$2,'Name',now()-interval '90 days',now()-$3::int*interval '1 day')",[id,email,days]);
  }
  await db.query("INSERT INTO bloom_workspaces(user_id,revision,data,updated_at) VALUES($1,1,'{}',now()-interval '1 day')",[b]);
  for(const [prefix,id,state,amount,plan,months] of [
    ['bloom-live-',a,'paid',12900,'monthly',1],['bloom-live-',a,'paid',49000,'semester',6],
    ['bloom-live-',b,'refunded',12900,'monthly',1],['bloom-live-',b,'pending',12900,'monthly',1],
    ['bloom-live-',d,'paid',12900,'monthly',1],['bloom-sbx-',c,'paid',49000,'semester',6]
  ]){
   const verified=state==='paid'||state==='refunded';
   await db.query(`INSERT INTO bloom_payment_orders(order_id,user_id,state,amount,plan_id,months,transaction_id,access_from,access_until)
      VALUES($1,$2,$3,$4,$5,$6,$7,CASE WHEN $7::text IS NOT NULL THEN now()-interval '1 day' END,CASE WHEN $7::text IS NOT NULL THEN now()+interval '1 day' END)`,
      [prefix+randomUUID(),id,state,amount,plan,months,verified?randomUUID():null]);
  }
  for(const [id,status,size] of [[a,'ready',4096],[d,'pending',1024]])await db.query("INSERT INTO bloom_library_files(id,user_id,semester_id,topic_id,name,mime,category,size_bytes,status) VALUES($1,$2,'semester','topic','private.pdf','application/pdf','files',$3,$4)",[randomUUID(),id,size,status]);
  await db.query('INSERT INTO bloom_plus_seats(user_id) VALUES($1),($2)',[a,d]);
  const r=await collectMetrics(db,'production',[' INTERNAL@example.test ']);
  assert.equal(r.accounts.registered_accounts,4);
  assert.equal(r.accounts.included_accounts,3);
  assert.equal(r.accounts.accounts_signed_in_last_30_days,1);
  assert.equal(r.accounts.accounts_login_or_workspace_save_last_30_days,2);
  assert.equal(r.payments.orders,4);
  assert.equal(r.payments.verified_paid_orders,2);
  assert.equal(r.payments.accounts_with_verified_paid_orders,1);
  assert.equal(r.payments.active_paid_accounts,1);
  assert.equal(r.payments.verified_paid_order_value_idr,'61900');
  assert.equal(r.payments.refunded_orders,1);
  assert.equal(r.capacity_all_accounts.reserved_accounts,2);
  assert.equal(r.capacity_all_accounts.reserved_bytes,5120);
  assert.equal(r.capacity_all_accounts.ready_bytes,4096);
  const json=JSON.stringify(r);
  assert.doesNotMatch(json,/example\.test|private\.pdf/);
  for(const id of [a,b,c,d])assert.ok(!json.includes(id));
  await assert.rejects(collectMetrics(db,'staging'),/mismatch/);
  // A staging report in a staging-marked fixture must ignore live orders.
  await db.query("UPDATE bloom_release_environment SET mode='staging'");
  const sandbox=await collectMetrics(db,'staging');
  assert.equal(sandbox.payments.verified_paid_order_value_idr,'49000');
  assert.match(sandbox.payments.scope,/NO REAL REVENUE/);
  assert.equal((await db.query('SELECT count(*)::int AS n FROM bloom_payment_orders')).rows[0].n,6);
 }finally{await db.close()}
});
test('Error diagnostics expose only allowlisted categories and contain no URL, token, IDs or user input',()=>{
 const path='/api/billing/orders/bloom-live-private/check?token=secret';
 assert.deepEqual(responseDiagnostic('production',path,'POST',503),{event:'bloom_http_error',release:'production',area:'billing',method:'POST',status:503});
 assert.equal(responseDiagnostic('staging','/api/calendar/google/sync','POST',200),null);
 assert.equal(responseDiagnostic('production','/api/workspace','GET',429),null);
 assert.equal(responseDiagnostic('local','/api/auth/google','GET',500),null);
 assert.equal(responseDiagnostic('production','/api/unrecognized/private','arbitrary-private',500).method,'OTHER');
 const sent=[];
 const r=Response.json({secret:'never-log'},{status:503});
 assert.equal(monitorResponse('production',path,'POST',r,v=>sent.push(v)),r);
 assert.equal(sent.length,1);
 assert.doesNotMatch(sent[0],/private|token|secret|\/api\//);
 assert.equal(monitorResponse('production',path,'POST',r,()=>{throw Error('logging unavailable')}),r);
});
