import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {servePublic} from '../server/worker-assets.mjs';
import {buildConfig} from '../server/config-core.mjs';
import {validSnapClientKey,midtransProvider} from '../server/midtrans.mjs';
import {stagingSecrets} from '../scripts/upload-staging-secrets.mjs';

const host='https://bloom-staging.hellobloomlrn.workers.dev';
const config=JSON.parse(await readFile(new URL('../wrangler.jsonc',import.meta.url),'utf8'));

test('staging defaults are closed and the release uses its own public client key and credentials',()=>{
 const c=buildConfig(config.vars);
 assert.equal(c.origin,host);assert.equal(c.release.enabled,false);assert.equal(c.release.purchasesOpen,false);
 assert.equal(c.databaseUrl,'');assert.equal(c.paymentBeta.clientKey,'');assert.equal(c.paymentBeta.isProduction,false);
 const stage=buildConfig({...config.vars,BLOOM_STAGE_CHECKOUT_OPEN:'false',BLOOM_STAGE_READY:'true',BLOOM_STAGE_EMAILS:'test@example.test',BLOOM_STAGE_DATABASE_URL:'postgres://fake:fake@stage.example.test/db',BLOOM_STAGE_GOOGLE_CLIENT_ID:'fake',BLOOM_STAGE_GOOGLE_CLIENT_SECRET:'fake',BLOOM_STAGE_MIDTRANS_CLIENT_KEY:'Mid-client-test',MIDTRANS_CLIENT_KEY:'Mid-client-unused'});
 assert.equal(stage.release.enabled,true);assert.equal(stage.release.purchasesOpen,false);
 assert.equal(stage.paymentBeta.clientKey,'Mid-client-test');assert.equal(stage.paymentBeta.isProduction,false);
 assert.equal(validSnapClientKey(stage.paymentBeta.clientKey),true);
 assert.equal(validSnapClientKey('SB-Mid-client-test'),true);
 assert.equal(validSnapClientKey('SB-Mid-client-test',true),false);
 assert.equal(validSnapClientKey('Mid-server-secret',true),false);
 assert.equal(validSnapClientKey('Mid-client-test',true),true);
 assert.equal(validSnapClientKey('Mid-client-test'),true);
 assert.equal(validSnapClientKey('SB-Mid-server-secret'),false);
 assert.equal(validSnapClientKey('Mid-server-secret'),false);
 assert.equal(validSnapClientKey('https://evil.test'),false);
 assert.throws(()=>buildConfig({...config.vars,BLOOM_STAGE_DATABASE_URL:'postgres://same',DATABASE_URL:'postgres://same'}));
});

test('public Workers routes map to the existing HTML and keep billing gated',async()=>{
 const seen=[];
 const assets={async fetch(req){seen.push(new URL(req.url).pathname);return new Response(req.method==='HEAD'?null:'page',{headers:{'Content-Type':'text/html'}})}};
 const options={staging:true,billingAvailable:async()=>false};
 for(const [url,target] of [['/','/landing.html'],['/app','/index.html'],['/pricing','/pricing.html'],['/privacy','/privacy.html'],['/terms','/terms.html'],['/refunds','/refunds.html'],['/feedback','/feedback.html'],['/gpa-calculator','/gpa-calculator.html'],['/exam-study-planner','/exam-study-planner.html']]){
  const r=await servePublic(new Request(host+url),assets,options);assert.equal(r.status,200);assert.equal(seen.at(-1),target);assert.equal(r.headers.get('X-Robots-Tag'),'noindex, nofollow');
 }
 for(const path of ['/billing','/billing.html','/billing/','/billing%2ehtml'])assert.equal((await servePublic(new Request(host+path),assets,options)).status,404);
 const r=await servePublic(new Request(host+'/billing'),assets,{...options,billingAvailable:async()=>true});assert.equal(r.status,200);assert.equal(seen.at(-1),'/billing.html');assert.equal(r.headers.get('Cache-Control'),'no-store');
 assert.equal((await servePublic(new Request(host+'/app/?plus=payment'),assets,options)).headers.get('Location'),host+'/app?plus=payment');
 assert.equal((await servePublic(new Request(host+'/terms',{method:'POST'}),assets,options)).status,405);
});

test('merchant pages link to terms, refunds, contact and accurate prices; legal version matches billing',async()=>{
 const page=async name=>readFile(new URL('../public/'+name+'.html',import.meta.url),'utf8');
 const [landing,pricing,billing,terms,refunds,privacy,feedback]=await Promise.all(['landing','pricing','billing','terms','refunds','privacy','feedback'].map(page));
 for(const content of [landing,pricing,billing])for(const path of ['terms','refunds','privacy','feedback'])assert.ok(content.includes('href="/'+path+'"'));
 for(const content of [terms,refunds,privacy,feedback,billing])assert.match(content,/mailto:hellobloomlrn@gmail\.com/);
 for(const content of [terms,refunds])assert.match(content,/2026-12-31-r30a/);
 for(const content of [terms,pricing])assert.match(content,/Rp49\.000/);
 assert.match(terms,/Rp12\.900/);assert.match(terms,/lang="id"/);assert.match(refunds,/lang="id"/);
 assert.match(privacy,/Cloudflare/);assert.match(privacy,/Staging, local development and embedded demos do not send these events/);
});

test('provider rejects missing Snap token even if a redirect looks valid',async()=>{
 const mt=midtransProvider({isProduction:false,serverKey:'fake',signatureSecret:'fake'},async()=>Response.json({redirect_url:'https://app.sandbox.midtrans.com/snap/v3/redirection/token'}));
 await assert.rejects(()=>mt.create({order_id:'bloom-sbx-12345678-1234-1234-1234-123456789abc',amount:12900,months:1,plan_id:'monthly'},host),e=>e.code==='MIDTRANS_TOKEN');
});

test('staging secret upload permits the existing sandbox key and never includes unrelated secrets',()=>{
 const env={...Object.fromEntries(['DATABASE_URL','GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET','SUPABASE_URL','SUPABASE_SECRET_KEY','MIDTRANS_CLIENT_KEY','MIDTRANS_SERVER_KEY','MIDTRANS_SIGNATURE_SECRET_KEY','GOOGLE_CALENDAR_CLIENT_ID','GOOGLE_CALENDAR_CLIENT_SECRET'].map(name=>['BLOOM_STAGE_'+name,'example'])),BLOOM_STAGE_DATABASE_URL:'postgresql://fake:fake@stage.example.test/bloom_staging',BLOOM_STAGE_SUPABASE_SECRET_KEY:'sb_secret_fake',BLOOM_STAGE_MIDTRANS_CLIENT_KEY:'Mid-client-example',DATABASE_URL:'postgresql://fake:fake@stage.example.test/bloom',MIDTRANS_SERVER_KEY:'not-for-staging',BLOOM_LIVE_DATABASE_URL:'postgresql://fake:fake@live.example.test/bloom_staging',BLOOM_STAGE_READY:'true'};
 const result=stagingSecrets(env);
 assert.equal(Object.keys(result).length,10);
 assert.equal(result.BLOOM_STAGE_MIDTRANS_CLIENT_KEY,'Mid-client-example');
 assert.equal(result.MIDTRANS_SERVER_KEY,undefined);
 assert.equal(result.BLOOM_STAGE_READY,undefined);
 assert.equal(stagingSecrets({...env,BLOOM_STAGE_MIDTRANS_CLIENT_KEY:'SB-Mid-client-example'}).BLOOM_STAGE_MIDTRANS_CLIENT_KEY,'SB-Mid-client-example');
 assert.throws(()=>stagingSecrets({...env,BLOOM_STAGE_MIDTRANS_CLIENT_KEY:'Mid-server-example'}),/Client Key/);
 assert.throws(()=>stagingSecrets({...env,BLOOM_STAGE_GOOGLE_CLIENT_ID:''}),/Missing staging variables/);
 assert.throws(()=>stagingSecrets({...env,DATABASE_URL:'postgresql://another:pwd@stage-pooler.example.test/bloom_staging'}),/must not share/);
 assert.throws(()=>stagingSecrets({...env,BLOOM_STAGE_DATABASE_URL:env.DATABASE_URL}),/bloom_staging database/);
});
