import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { randomUUID } from 'node:crypto';

const source=readFileSync(new URL('../public/js/bloom-analytics.js',import.meta.url),'utf8');
const key='bloom.analytics.v1.';
function boot({path='/',host='bloomlrn.app',protocol='https:',iframe=false,dnt=false,gpc=false,stored=new Map(),day='2026-12-29',enabled=true}={}){
 const requests=[],head=[],body=[],docHandlers={},winHandlers={};
 function element(){
  const children=new Map(),handlers={};
  return {handlers,setAttribute(){},focus(){},remove(){this.removed=true},addEventListener(n,f){handlers[n]=f},querySelector(s){if(!children.has(s))children.set(s,element());return children.get(s)}};
 }
 const document={createElement:element,head:{append:n=>head.push(n)},body:{append:n=>body.push(n)},querySelectorAll:()=>[],addEventListener:(n,f)=>docHandlers[n]=f,visibilityState:'visible'};
 const origin=protocol+'//'+host;
 const window={location:{pathname:path,hostname:host,protocol,origin},addEventListener:(n,f)=>winHandlers[n]=f};
 window.top=iframe?{}:window;
 const localStorage={getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,v),removeItem:k=>stored.delete(k)};
 const context={window,document,localStorage,URL,navigator:{doNotTrack:dnt?'1':null,globalPrivacyControl:gpc},crypto:{randomUUID},Date:class extends Date{constructor(){super(day+'T12:00:00Z')}},fetch:(url,opts)=>{requests.push({url,opts,payload:JSON.parse(opts.body)});return Promise.resolve({ok:true})}};
 runInNewContext(enabled?source.replace('const COLLECTION_ENABLED=false;','const COLLECTION_ENABLED=true;'):source,context);
 const select=value=>{const notice=body.findLast(n=>!n.removed);assert.ok(notice);notice.handlers.click({target:{closest:()=>({dataset:{analyticsChoice:value}})}})};
 const preferences=()=>docHandlers.click({target:{closest:s=>s==='[data-analytics-preferences]'?{}:null},preventDefault(){}});
 return {stored,requests,head,body,window,analytics:window.BloomAnalytics,select,preferences,docHandlers,winHandlers};
}
const events=b=>b.requests.map(r=>r.payload.event);
test('Release gate pauses all analytics even with previously stored consent',()=>{
 const b=boot({enabled:false,stored:new Map([[key+'consent','allow']])});
 assert.equal(b.analytics,undefined);assert.equal(b.requests.length,0);assert.equal(b.body.length,0);
});
test('Only the top-level official HTTPS site can initialize analytics',()=>{
 for(const o of [{host:'localhost',protocol:'http:'},{host:'preview.vercel.app'},{host:'bloom-study-space.vercel.app'},{host:'staging.bloomlrn.app'},{host:'bloom.hellobloomlrn.workers.dev'},{host:'bloom-staging.hellobloomlrn.workers.dev'},{host:'random.hellobloomlrn.workers.dev'},{iframe:true},{path:'/api/workspace'},{protocol:'http:'}]){
  const b=boot(o);assert.equal(b.analytics,undefined);assert.equal(b.requests.length,0);assert.equal(b.head.length,0);
 }
});
test('Consent is optional; declining sends no data or analytics requests',()=>{
 const b=boot();assert.equal(b.requests.length,0);assert.equal(b.analytics.track('landing_viewed'),false);
 b.select('deny');assert.equal(b.stored.get(key+'consent'),'deny');assert.equal(b.requests.length,0);
 assert.equal(b.stored.has(key+'browser'),false);assert.equal(b.head.some(n=>n.tagName==='script'||n.src),false);
 const again=boot({stored:b.stored});assert.equal(again.requests.length,0);assert.equal(again.body.length,0);
});
test('Explicit opt-in enables anonymous manual events without a Vercel collector',()=>{
 const b=boot();b.select('allow');assert.deepEqual(events(b),['landing_viewed']);
 assert.equal(b.analytics.track('unknown'),false);
 b.analytics.once('demo_started','overview');b.analytics.once('demo_started','overview');
 b.analytics.track('demo_started',{email:'private@example.com',score:99});
 assert.deepEqual(events(b),['landing_viewed','demo_started','demo_started']);
 const [first,second,third]=b.requests.map(r=>r.payload);
 assert.match(first.distinct_id,/^bloom-[a-f0-9-]{36}$/);assert.equal(first.distinct_id,second.distinct_id);
 assert.deepEqual(second.properties,{surface:'landing',deployment:'cloudflare_production',$process_person_profile:false,$geoip_disable:true,feature:'overview'});
 assert.deepEqual(third.properties,{surface:'landing',deployment:'cloudflare_production',$process_person_profile:false,$geoip_disable:true});
 assert.equal(b.requests[0].opts.credentials,'omit');assert.equal(b.requests[0].opts.referrerPolicy,'no-referrer');
 assert.equal(b.head.some(n=>n.src),false);
 assert.equal(b.window.vaq,undefined);
 b.preferences();b.select('deny');
 assert.equal(b.analytics.track('landing_viewed'),false);assert.equal(b.stored.has(key+'browser'),false);
});
test('Global privacy signals override stored consent',()=>{
 for(const o of [{gpc:true},{dnt:true}]){
  const b=boot({...o,stored:new Map([[key+'consent','allow'],[key+'browser','bloom-'+randomUUID()]])});
  assert.equal(b.requests.length,0);assert.equal(b.stored.has(key+'browser'),false);
  b.preferences();b.select('allow');assert.equal(b.requests.length,0);
 }
});
test('Sample actions are never counted as real workspace actions; first course and daily activity are deduplicated',()=>{
 const stored=new Map([[key+'consent','allow']]);
 const b=boot({path:'/app',stored});
 b.analytics.workspaceMode('sample');b.analytics.track('review_completed');b.analytics.firstCourse();b.analytics.workspaceMode('sample');
 assert.deepEqual(events(b),['workspace_opened','sample_semester_opened']);
 b.analytics.workspaceMode('guest');b.analytics.track('guest_workspace_created');b.analytics.firstCourse();b.analytics.firstCourse();b.analytics.track('learning_recorded');b.analytics.track('review_completed');b.analytics.workspaceMode('guest');
 assert.deepEqual(events(b).slice(2),['workspace_active','guest_workspace_created','first_course_added','learning_recorded','review_completed']);
 const next=boot({path:'/app',stored,day:'2026-12-30'});
 next.analytics.workspaceMode('guest');next.analytics.firstCourse();next.analytics.workspaceMode('guest');
 assert.deepEqual(events(next),['workspace_opened','workspace_active','workspace_returned']);
 assert.equal(next.requests[0].payload.distinct_id,b.requests[0].payload.distinct_id);
});
test('Standalone calculators cannot submit input values as analytics properties',()=>{
 const b=boot({path:'/gpa-calculator',stored:new Map([[key+'consent','allow']])});
 b.analytics.once('gpa_calculated','cumulative');b.analytics.track('gpa_calculated',{grade:4,course:'private'});
 assert.deepEqual(events(b),['gpa_tool_opened','gpa_calculated','gpa_calculated']);
 assert.deepEqual(b.requests[1].payload.properties,{surface:'gpa',deployment:'cloudflare_production',$process_person_profile:false,$geoip_disable:true,calculation:'cumulative'});
 assert.deepEqual(b.requests[2].payload.properties,{surface:'gpa',deployment:'cloudflare_production',$process_person_profile:false,$geoip_disable:true});
});
test('Production pages install the opt-in script; embedded demos exclude it',()=>{
 for(const path of ['index.html','landing.html','gpa-calculator.html','exam-study-planner.html','pricing.html','billing.html']){
  const html=readFileSync(new URL('../public/'+path,import.meta.url),'utf8');
  assert.match(html,/<script defer src="\/js\/bloom-analytics\.js"><\/script>/);
 }
 const loader=readFileSync(new URL('../public/js/landing-demo-loader.js',import.meta.url),'utf8');
 assert.doesNotMatch(loader,/bloom-analytics\.js/);
 assert.match(loader,/connect-src 'none'/);
});

test('Pricing and checkout funnel only sends fixed categories after consent',()=>{
 const stored=new Map([[key+'consent','allow']]);
 const p=boot({path:'/pricing',stored});
 p.analytics.once('billing_open_clicked');p.analytics.once('billing_open_clicked');
 p.analytics.track('checkout_started');
 assert.deepEqual(events(p),['pricing_viewed','billing_open_clicked']);
 const b=boot({path:'/billing',stored});
 b.analytics.once('checkout_started');
 b.analytics.once('checkout_paid_observed',{order:'private',amount:12900});
 b.analytics.once('checkout_paid_observed',{order:'another-private'});
 assert.deepEqual(events(b),['billing_viewed','checkout_started','checkout_paid_observed']);
 assert.equal(b.requests[0].payload.distinct_id,p.requests[0].payload.distinct_id);
 assert.deepEqual(b.requests[2].payload.properties,{surface:'billing',deployment:'cloudflare_production',$process_person_profile:false,$geoip_disable:true});
 assert.equal(JSON.stringify(b.requests).includes('private'),false);
 const denied=boot({path:'/billing'});denied.analytics.once('checkout_started');assert.equal(denied.requests.length,0);
});

test('Real billing handler observes only server-verified matching orders; popup callbacks grant nothing',async()=>{
 const billing=readFileSync(new URL('../public/js/bloom-billing.js',import.meta.url),'utf8');
 const handler=billing.slice(billing.indexOf('async function openCheckout('),billing.indexOf('function button('));
 for(const [sandbox,serverOrder,expected] of [
  [false,{id:'test-order',state:'paid'},['checkout_started','checkout_paid_observed']],
  [false,{id:'test-order',state:'pending'},['checkout_started']],
  [false,{id:'different-order',state:'paid'},['checkout_started']],
  [true,{id:'test-order',state:'paid'},[]]
 ]){
  const events=[];
  const open=runInNewContext(handler+'\nopenCheckout',{
   data:{sandbox},validSnapToken:()=>true,
   request:async()=>({order:serverOrder}),refresh:async()=>{},
   window:{BloomAnalytics:{once:event=>events.push(event)}}
  });
  await open({id:'test-order',snapToken:'test-token'},{pay:(_token,callbacks)=>callbacks.onSuccess({status:'paid'})});
  assert.deepEqual(events,expected);
 }
});
