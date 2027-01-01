import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {buildConfig} from '../server/config-core.mjs';
import {servePublic} from '../server/worker-assets.mjs';
import {midtransProvider} from '../server/midtrans.mjs';
import {createApp} from '../server/app.mjs';
import {request} from 'node:http';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const production='https://bloomlrn.app',staging='https://staging.bloomlrn.app';
const oldProduction='https://bloom.hellobloomlrn.workers.dev',oldStaging='https://bloom-staging.hellobloomlrn.workers.dev';
const stage=JSON.parse(read('wrangler.jsonc')),live=JSON.parse(read('wrangler.production.jsonc'));

test('Custom domains, OAuth origins and checkout environments persist in Wrangler',()=>{
 for(const [cfg,origin,mode,prefix,worker,old] of [[stage,staging,'staging','BLOOM_STAGE_','bloom-staging',oldStaging],[live,production,'production','BLOOM_LIVE_','bloom',oldProduction]]){
  const isLive=mode==='production';
  assert.equal(cfg.name,worker);
  assert.deepEqual(cfg.routes,[{pattern:new URL(origin).hostname,custom_domain:true}]);
  assert.equal(cfg.workers_dev,true,old+' remains available');
  assert.equal(cfg.preview_urls,false);
  for(const path of ['/api/*','/robots.txt','/sitemap.xml','/privacy*'])assert.ok(cfg.assets.run_worker_first.includes(path));
  const config=buildConfig({...cfg.vars,[prefix+'DATABASE_URL']:'postgres://fake:fake@'+mode+'.example.test/db',[prefix+'GOOGLE_CLIENT_ID']:'fake',[prefix+'GOOGLE_CLIENT_SECRET']:'fake',[prefix+'EMAILS']:'tester@example.test'});
  assert.equal(config.origin,origin);
  assert.equal(config.callback,origin+'/api/auth/google/callback');
  assert.equal(config.calendarBeta.redirectUri,origin+'/api/calendar/google/callback');
  assert.equal(config.calendarBeta.enabled,true);
  assert.equal(config.release.mode,mode);
  assert.equal(config.paymentBeta.isProduction,isLive);
  assert.equal(config.release.purchasesOpen,!isLive);
  assert.equal(config.secureCookie,true);
 }
 assert.equal(buildConfig({APP_ORIGIN:'http://localhost:5173'}).callback,'http://localhost:5173/api/auth/google/callback');
});

test('Production metadata and sitemap use the custom domain exclusively',()=>{
 for(const [file,path] of [['landing','/'],['gpa-calculator','/gpa-calculator'],['exam-study-planner','/exam-study-planner'],['privacy','/privacy'],['terms','/terms'],['refunds','/refunds']]){
  const html=read('public/'+file+'.html');
  assert.ok(html.includes('rel="canonical" href="'+production+path+'"'),file);
  assert.doesNotMatch(html,/bloom-study-space\.vercel\.app|hellobloomlrn\.workers\.dev|staging\.bloomlrn\.app/);
 }
 const sitemap=read('public/sitemap.xml');
 assert.deepEqual([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]),['/','/gpa-calculator','/exam-study-planner'].map(path=>production+path));
 assert.ok(read('public/robots.txt').includes('Sitemap: '+production+'/sitemap.xml'));
});

test('Legacy and staging pages remain reachable but do not publish a sitemap',async()=>{
 const assets={async fetch(req){return new Response('asset '+new URL(req.url).pathname)}};
 for(const [origin,canonicalOrigin,isStaging] of [[production,production,false],[oldProduction,production,false],[staging,staging,true],[oldStaging,staging,true]]){
  const options={staging:isStaging,canonicalOrigin,billingAvailable:async()=>false};
  const indexed=origin===production;
  for(const page of ['/','/app','/pricing','/privacy-request','/terms']){
   const r=await servePublic(new Request(origin+page),assets,options);
   assert.equal(r.status,200);
   assert.equal(r.headers.get('x-robots-tag'),indexed?null:'noindex, nofollow');
  }
  const robots=await servePublic(new Request(origin+'/robots.txt'),assets,options);
  if(!indexed)assert.doesNotMatch(await robots.text(),/Sitemap:/);
  const sitemap=await servePublic(new Request(origin+'/sitemap.xml'),assets,options);
  assert.equal(sitemap.status,indexed?200:404);
 }
});

test('New Snap sessions keep sandbox and live return origins separate',async()=>{
 for(const [cfg,isLive] of [[stage,false],[live,true]]){
  const origin=buildConfig(cfg.vars).origin;
  const snap=isLive?'https://app.midtrans.com':'https://app.sandbox.midtrans.com';
  const provider=midtransProvider({isProduction:isLive,serverKey:'fake',signatureSecret:'fake'},async(url,opts)=>{
   assert.equal(url,snap+'/snap/v1/transactions');
   const payload=JSON.parse(opts.body);
   assert.equal(payload.callbacks.finish,origin+'/billing');
   return Response.json({redirect_url:snap+'/snap/v1/vtweb/test-token',token:'test-token'});
  });
  await provider.create({order_id:'bloom-'+(isLive?'live':'sbx')+'-'+randomUUID(),amount:12900,months:1,plan_id:'month'},origin);
 }
});


test('Legacy merchant notifications reach the same signature gate while sign-in moves to the new origin',async t=>{
 const config=buildConfig({...stage.vars,BLOOM_STAGE_DATABASE_URL:'postgres://fake:fake@stage.example.test/db',BLOOM_STAGE_GOOGLE_CLIENT_ID:'fake',BLOOM_STAGE_GOOGLE_CLIENT_SECRET:'fake',BLOOM_STAGE_EMAILS:'tester@example.test'});
 const accepted=[];
 const server=createApp({config,worker:true,repo:{ready:async()=>true},googleClient:{},paymentRepo:{findForWebhook:async id=>{accepted.push(id);return null}},midtrans:{validNotification:body=>body.signature_key==='test-valid'}}).listen(0,'127.0.0.1');
 await new Promise(resolve=>server.once('listening',resolve));
 t.after(()=>new Promise(resolve=>server.close(resolve)));
 function call(origin,path,body){
  return new Promise((resolve,reject)=>{
   const req=request({hostname:'127.0.0.1',port:server.address().port,path,method:body?'POST':'GET',headers:{host:new URL(origin).host,...(body?{'Content-Type':'application/json',Origin:origin}:{})}},res=>{
    res.resume();res.on('end',()=>resolve({status:res.statusCode,location:res.headers.location}));
   });
   req.on('error',reject);req.end(body?JSON.stringify(body):undefined);
  });
 }
 for(const origin of [oldStaging,staging]){
  assert.equal((await call(origin,'/api/billing/notification',{order_id:'test-order',signature_key:'wrong'})).status,403);
  assert.equal((await call(origin,'/api/billing/notification',{order_id:'test-order',signature_key:'test-valid'})).status,200);
 }
 assert.equal(accepted.length,2);
 assert.deepEqual(await call(oldStaging,'/api/auth/google'),{status:303,location:staging+'/api/auth/google'});
 assert.equal((await call(oldStaging,'/api/feedback',{category:'general',area:'landing',message:'Test feedback'})).status,403);
});
