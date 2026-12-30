import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {createApp} from '../server/app.mjs';
import {repository} from '../server/repository.mjs';
import {paymentRepository} from '../server/payment-repository.mjs';
import {midtransSandbox,verifyStatus,verifiesNotification,validCheckoutURL,validSnapToken,savedSnapToken,MidtransSandboxError} from '../server/midtrans.mjs';
import {randomToken,tokenHash,SESSION_COOKIE} from '../server/security.mjs';

test('Midtrans adapter only talks to sandbox, verifies order, amount and fraud status',async()=>{
 const order={order_id:'bloom-sbx-12345678-1234-1234-1234-123456789abc',amount:12900,months:1,plan_id:'monthly'};
 const base={order_id:order.order_id,gross_amount:'12900.00',currency:'IDR',transaction_id:'provider-txn',status_code:'200',fraud_status:'accept',transaction_status:'settlement'};
 assert.equal(verifyStatus(order,base).state,'paid');
 for(const change of [{gross_amount:'100.00'},{currency:'USD'},{order_id:'another'},{transaction_id:''}])assert.throws(()=>verifyStatus(order,{...base,...change}));
 assert.equal(verifyStatus(order,{...base,fraud_status:'challenge'}).state,'review');
 assert.equal(verifyStatus(order,{...base,status_code:'201',transaction_status:'pending'}).state,'pending');
 assert.equal(verifyStatus(order,{...base,transaction_status:'refund'}).state,'refunded');
 const key='fake-signature-secret';const notification={...base,signature_key:createHash('sha512').update(order.order_id+'200'+'12900.00'+key).digest('hex')};
 assert.ok(verifiesNotification(notification,key));assert.ok(!verifiesNotification(notification,'wrong'));
 const calls=[],url='https://app.sandbox.midtrans.com/snap/v3/redirection/fake-token';
 const mt=midtransSandbox({serverKey:'fake-server-key',signatureSecret:key,isProduction:false},async(u,o)=>{
  calls.push({u,o});return Response.json(o.method==='POST'?{redirect_url:url,token:"fake-token"}:base);
 });
 assert.deepEqual(await mt.create(order,'http://localhost:5173'),{redirectUrl:url,token:'fake-token'});assert.equal((await mt.status(order)).state,'paid');
 assert.equal(calls[0].u,'https://app.sandbox.midtrans.com/snap/v1/transactions');
 assert.equal(calls[1].u,'https://api.sandbox.midtrans.com/v2/'+order.order_id+'/status');
 assert.equal(JSON.parse(calls[0].o.body).transaction_details.gross_amount,12900);
 assert.ok(calls.every(c=>c.o.redirect==='error'&&c.o.headers.Authorization.startsWith('Basic ')));
 assert.equal(validCheckoutURL('https://app.midtrans.com/snap/v2/vtweb/fake'),false);
 assert.equal(validCheckoutURL('https://app.sandbox.midtrans.com.evil.test/snap/v2/vtweb/fake'),false);
 assert.throws(()=>midtransSandbox({serverKey:'fake',signatureSecret:key,isProduction:true}));
});


test('Snap tokens and legacy sandbox URLs are validated without browser redirects',async()=>{
 const source=await readFile(new URL('../public/js/bloom-billing.js',import.meta.url),'utf8');
 const line=source.split('\n').find(l=>l.startsWith('function validSnapToken('));
 const client=vm.runInNewContext(line+';validSnapToken');
 for(const token of ['fake-token','12345_ABC']){
   assert.equal(validSnapToken(token),true);assert.equal(client(token),true);
 }
 for(const token of ['https://evil.test','<script>','',null,'x'.repeat(181)]){
   assert.equal(validSnapToken(token),false);assert.equal(client(token),false);
 }
 for(const url of ['https://app.sandbox.midtrans.com/snap/v3/redirection/fake-token','https://app.sandbox.midtrans.com/snap/v2/vtweb/fake-token']){
   assert.equal(validCheckoutURL(url),true);
   assert.equal(savedSnapToken({state:'pending',checkout_url:url}),'fake-token');
   assert.equal(savedSnapToken({state:'paid',checkout_url:url}),null);
 }
 for(const url of ['https://app.midtrans.com/snap/v3/redirection/a','https://app.sandbox.midtrans.com.evil.test/snap/v3/redirection/a','https://app.sandbox.midtrans.com/snap/v3/redirection/a#bad','https://app.sandbox.midtrans.com/evil/a','https://evil@app.sandbox.midtrans.com/snap/v3/redirection/a']){
   assert.equal(validCheckoutURL(url),false);assert.equal(savedSnapToken({state:'pending',checkout_url:url}),null);
 }
 assert.ok(!source.includes('location.assign(order.checkoutUrl)'));
});
test('sandbox errors are actionable without exposing raw Midtrans responses or credentials',async()=>{
 const config={serverKey:'fake-private-key',signatureSecret:'fake-signature',isProduction:false};
 const order={order_id:'bloom-sbx-12345678-1234-1234-1234-123456789abc',amount:12900,months:1,plan_id:'monthly'};
 for(const [status,code] of [[401,'MIDTRANS_AUTH'],[403,'MIDTRANS_AUTH'],[400,'MIDTRANS_REQUEST'],[502,'MIDTRANS_HTTP']]){
   const mt=midtransSandbox(config,async()=>Response.json({error_messages:['raw private data']},{status}));
   await assert.rejects(()=>mt.create(order,'http://localhost:5173'),e=>e instanceof MidtransSandboxError&&e.code===code&&!e.message.includes('private'));
 }
 const unexpected=midtransSandbox(config,async()=>Response.json({redirect_url:'https://app.midtrans.com/snap/v3/redirection/bad'}));
 await assert.rejects(()=>unexpected.create(order,'http://localhost:5173'),e=>e.code==='MIDTRANS_REDIRECT');
 const offline=midtransSandbox(config,async()=>{throw Error('fake-private-key')});
 await assert.rejects(()=>offline.create(order,'http://localhost:5173'),e=>e.code==='MIDTRANS_NETWORK'&&!e.message.includes('private'));
});

test('sandbox billing real SQL: ownership, pending, payment, repeat, renewal, refund and isolation',async t=>{
 const db=new PGlite();
 for(const f of ['schema.sql','payments.sql','payments.sql'])await db.exec(await readFile(new URL('../db/'+f,import.meta.url),'utf8'));
 const repo=repository(db),pay=paymentRepository({query:db.query.bind(db),connect:async()=>({query:db.query.bind(db),release(){}})});
 const a=await repo.upsertUser({googleSub:'a',email:'a@example.test',displayName:'A'});
 const b=await repo.upsertUser({googleSub:'b',email:'b@example.test',displayName:'B'});
 const cookies={};for(const u of [a,b]){const token=randomToken();await repo.createSession(tokenHash(token),u.id,new Date(Date.now()+600000));cookies[u.id]=SESSION_COOKIE+'='+token}
 const statuses=new Map();let created=0,failNext=false;
 const midtrans={async create(o){if(failNext){failNext=false;throw new MidtransSandboxError('MIDTRANS_AUTH','Midtrans rejected sandbox credentials (HTTP 401).')}created++;return {redirectUrl:'https://app.sandbox.midtrans.com/snap/v3/redirection/'+o.order_id,token:o.order_id}},async status(o){return statuses.get(o.order_id)||null},validNotification:b=>b.signature_key==='fake-valid'};
 const config={origin:'http://127.0.0.1',paymentBeta:{enabled:true,clientKey:'Mid-client-test',emails:[a.email,b.email]},storageBeta:{enabled:true,emails:[a.email,b.email]}};
 const libraryRepo={read:async()=>({revision:0,document:null,files:[]})};
 const server=createApp({config,repo,paymentRepo:pay,midtrans,libraryRepo,storage:{}}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));config.origin+=':'+server.address().port;
 t.after(async()=>{await new Promise(r=>server.close(r));await db.close()});
 const call=(u,path,body)=>fetch(config.origin+'/api/'+path,{method:body===undefined?'GET':'POST',headers:{Cookie:cookies[u.id],Origin:config.origin,'X-Bloom-Account':u.id,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
 assert.equal((await fetch(config.origin+'/api/billing')).status,401);
 assert.equal((await call(a,'paid-library/sem1')).status,403);
 assert.equal((await call(a,'library/sem1')).status,200); // R25 developer bypass deliberately preserved
 assert.equal((await call(a,'billing/checkout',{planId:'monthly',amount:1})).status,400);
 assert.equal((await call(a,'billing/checkout',{planId:'unknown'})).status,400);
 failNext=true;
 const rejected=await call(a,'billing/checkout',{planId:'monthly'});
 assert.equal(rejected.status,503);assert.equal((await rejected.json()).code,'MIDTRANS_AUTH');
 const failedHistory=await (await call(a,'billing')).json();assert.equal(failedHistory.orders[0].state,'failed');assert.equal(failedHistory.entitlement.active,false);
 const o=await (await call(a,'billing/checkout',{planId:'monthly'})).json();assert.equal(o.amount,12900);assert.equal(o.snapToken,o.id);assert.equal(o.checkoutUrl,undefined);
 assert.equal((await (await call(a,'billing/checkout',{planId:'monthly'})).json()).id,o.id);assert.equal(created,1);
 const check=(u,id=o.id)=>call(u,'billing/orders/'+id+'/check',{});
 assert.equal((await check(b)).status,404);
 let result=await (await check(a)).json();assert.equal(result.entitlement.active,false);
 statuses.set(o.id,{state:'pending',transactionId:'t1'});
 assert.equal((await (await check(a)).json()).entitlement.active,false);
 statuses.set(o.id,{state:'paid',transactionId:'t1'});
 result=await (await check(a)).json();assert.equal(result.entitlement.active,true);
 const expiry=result.entitlement.expiresAt;
 assert.equal((await call(a,'paid-library/sem1')).status,200);
 assert.equal((await call(b,'paid-library/sem1')).status,403);
 assert.equal((await (await check(a)).json()).entitlement.expiresAt,expiry);
 statuses.set(o.id,{state:'pending',transactionId:'t1'});
 assert.equal((await (await check(a)).json()).entitlement.expiresAt,expiry);
 const second=await (await call(a,'billing/checkout',{planId:'semester'})).json();assert.equal(second.amount,49000);
 statuses.set(second.id,{state:'paid',transactionId:'t2'});
 const renewed=await (await check(a,second.id)).json();assert.equal(renewed.order.accessFrom,expiry);
 assert.ok(Date.parse(renewed.entitlement.expiresAt)>Date.parse(expiry));
 const notify=body=>fetch(config.origin+'/api/billing/notification',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 assert.equal((await notify({order_id:second.id,signature_key:'wrong'})).status,403);
 assert.equal((await notify({order_id:second.id,signature_key:'fake-valid'})).status,200);
 assert.equal((await (await call(a,'billing')).json()).entitlement.expiresAt,renewed.entitlement.expiresAt);
 statuses.set(second.id,{state:'refunded',transactionId:'t2'});await check(a,second.id);
 assert.equal((await (await call(a,'billing')).json()).entitlement.expiresAt,expiry);
 // Expired grants no longer unlock the library; existing free workspace remains available.
 await db.query("UPDATE bloom_payment_orders SET access_from=now()-interval '2 months',access_until=now()-interval '1 month' WHERE order_id=$1",[o.id]);
 assert.equal((await call(a,'paid-library/sem1')).status,403);
 assert.equal((await call(a,'library/sem1')).status,200);
 assert.equal((await fetch(config.origin+'/billing')).status,200);
});
test('billing routes are disabled on hosted origin',async t=>{
 const server=createApp({config:{origin:'https://example.vercel.app',paymentBeta:{enabled:true,emails:['a@example.test']}},repo:{},paymentRepo:{},midtrans:{}}).listen(0,'127.0.0.1');
 await new Promise(r=>server.once('listening',r));t.after(()=>new Promise(r=>server.close(r)));
 for(const path of ['/billing','/billing.html','/api/billing'])assert.equal((await fetch('http://127.0.0.1:'+server.address().port+path)).status,404);
});
