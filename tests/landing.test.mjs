import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
import {createApp} from '../server/app.mjs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
const publicRoot=new URL('../public/',import.meta.url);
const read=path=>fs.readFileSync(new URL(path.replace(/^\//,''),publicRoot),'utf8');
const assetType=name=>name.endsWith('.svg')?'image/svg+xml':'image/png';
const fixtureFetch=async path=>({
 ok:true,text:async()=>read(path),
 blob:async()=>({data:fs.readFileSync(new URL(path.replace(/^\//,''),publicRoot)),type:assetType(path)})
});
class FixtureReader {
 readAsDataURL(blob){this.result='data:'+blob.type+';base64,'+blob.data.toString('base64');this.onload();}
}
test('landing demo loads the workspace styles declared in index.html, even without a separate theme file',async()=>{
 const requested=[];
 const workspace=read('index.html').replace(/<link\b[^>]*href=["'](?:\.\/|\/)?css\/[^"']+["'][^>]*>/gi,'')
  .replace('</head>',"<link href='/css/bloom.css' rel='stylesheet'><link rel=stylesheet href=./css/responsive.css></head>");
 const sources={'/index.html':workspace,'/css/bloom.css':'.workspace-base{color:green}',
  '/css/responsive.css':'.workspace-responsive{color:blue}'};
 const fetchFixture=async path=>{
  requested.push(path);
  if(path==='/css/petal-fern.css')throw new Error('Separate theme does not exist');
  if(Object.hasOwn(sources,path))return {ok:true,text:async()=>sources[path]};
  return fixtureFetch(path);
 };
 const context=vm.createContext({fetch:fetchFixture,FileReader:FixtureReader});
 vm.runInContext(read('js/landing-demo-loader.js'),context);
 const template=await vm.runInContext('getLandingDemo()',context);
 assert.deepEqual(requested.filter(path=>path.startsWith('/css/')),['/css/bloom.css','/css/responsive.css','/css/landing-preview.css']);
 assert.match(template,/workspace-base[\s\S]*workspace-responsive/);
 assert.doesNotMatch(template,/<link[^>]*href=["']?\/?(?:\.\/)?css\//i);
 assert.match(template,/connect-src 'none'/);
});
test('landing feature controls, sandbox content, connectors and in-memory sample data',async()=>{

const listeners={},elements=new Map(),btnMap={},frames=[];
const initial={examTopics:'6',examDays:'14',examSlots:'2',calSlots:'2',calBudget:'0',gradeAssignment:'90',gradeQuiz:'80',gradeMidterm:'82',gradeTarget:'85',gradeScenario:'90'};
const canvas=new Proxy({measureText:()=>({width:20})},{get:(o,k)=>k in o?o[k]:()=>{},set:(o,k,v)=>(o[k]=v,true)});
function el(extra={}){const cls=new Set();return {innerHTML:'',textContent:'',dataset:{},value:'',style:{setProperty(){}},classList:{add:x=>cls.add(x),remove:x=>cls.delete(x),contains:x=>cls.has(x),toggle(x,v){v?cls.add(x):cls.delete(x)}},setAttribute(){},append(){},replaceChildren(){},getContext:()=>canvas,width:300,height:155,hidden:false,focus(){},...extra}}
function get(id){if(!elements.has(id))elements.set(id,el({value:initial[id]||''}));return elements.get(id)}
for(const mode of ['courses','reviews','garden']){
 const posts=[],frame=el({contentWindow:{postMessage:m=>posts.push(m)}}),loading=el(),reset=el(),tryBtn=el({dataset:{action:'try'}}),back=el({dataset:{action:'home'}});
 const container=el({dataset:{feature:mode},querySelector:s=>({'iframe':frame,'.feature-loading':loading,'[data-reset]':reset})[s],querySelectorAll:()=>[tryBtn,back]});
 frames.push({mode,posts,frame,container,loading,reset,tryBtn,back});
}
const doc={getElementById:get,createElement:()=>el(),querySelectorAll:s=>{
 if(s==='[data-hero]')return [0,1].map(i=>btnMap['h'+i]??=el({dataset:{hero:String(i)}}))
 if(s==='[data-owl-pose]')return ['study','garden','complete'].map(p=>btnMap[p]??=el({dataset:{owlPose:p}}))
 if(s==='.live-feature')return frames.map(f=>f.container)
 const match=s.match(/^\[data-([a-z-]+)\]$/);
 if(match){
   const key=match[1],prop=key.replace(/-([a-z])/g,(_,x)=>x.toUpperCase()),ids=[];
   for(const elem of elements.values()){for(const m of elem.innerHTML.matchAll(new RegExp('data-'+key+'="([^"]+)"','g')))ids.push(m[1])}
   return ids.map(v=>btnMap[key+v]??=el({dataset:{[prop]:v}}))
 }
 return []
},documentElement:el(),addEventListener(){}};
const win={addEventListener:(t,f)=>listeners[t]=f};
const context=vm.createContext({document:doc,window:win,matchMedia:()=>({matches:true}),requestAnimationFrame(){},clearTimeout(){},setTimeout:()=>0,console,Date,Math,fetch:fixtureFetch,FileReader:FixtureReader});
vm.runInContext(read('js/landing-demo-loader.js'),context);
vm.runInContext(read('js/landing.js'),context);
await vm.runInContext('getLandingDemo()',context);
await new Promise(resolve=>setImmediate(resolve));
const template=frames[0].frame.srcdoc;
assert.ok(template, 'demo HTML was assembled');
assert.match(template,/connect-src 'none'/);
assert.match(template,/const previewStorage=/);
assert.doesNotMatch(template,/<script[^>]*src=/);
assert.doesNotMatch(template,/\blocalStorage\b/);
assert.match(template,/journey-step:not\(:last-child\)::after/);
assert.match(template,/flex-wrap:nowrap!important/);
new vm.Script(template.match(/<script>([\s\S]*?)<\/script>/)[1]);
const landing=read('landing.html');
assert.equal((landing.match(/sandbox="allow-scripts allow-modals allow-downloads"/g)||[]).length,3);
assert.equal((landing.match(/href="\/app"/g)||[]).length,4);
assert.doesNotMatch(landing,/data:image\//);

assert.equal(get('heroDone').textContent,'0 / 2');btnMap.h0.onclick();assert.equal(get('heroDone').textContent,'1 / 2');
for(const r of frames){assert.match(r.frame.srcdoc,new RegExp('const landingDemoMode="'+r.mode+'"'));listeners.message({source:r.frame.contentWindow,data:{type:'bloom-feature-ready',mode:r.mode}});assert.equal(r.loading.hidden,true);r.tryBtn.onclick();assert.equal(r.posts.at(-1).action,'try')}
assert.equal(get('examStatus').textContent,'Plan fits');
assert.equal(get('examCoverageText').textContent,'6/6 topics scheduled');
assert.match(get('examGroups').innerHTML,/Practice \(D−2\)/);
assert.match(get('examGroups').innerHTML,/Final review \(D−1\)/);
assert.equal((get('examTimeline').innerHTML.match(/data-exam-day/g)||[]).length,15);
assert.match(get('examTimeline').innerHTML,/<span>D−2<\/span>/);
assert.match(get('examTimeline').innerHTML,/<span>D−1<\/span>/);
let examDay=Object.entries(btnMap).find(([k])=>k.startsWith('exam-day'));assert.ok(examDay);examDay[1].onclick();assert.ok(get('examDayDetail').textContent);
get('examTopics').value='10';get('examTopics').onchange();get('examDays').value='4';get('examDays').onchange();get('examSlots').value='1';get('examSlots').onchange();assert.equal(get('examStatus').textContent,'Needs more time');assert.match(get('examSummary').textContent,/need.*more preparation time/);assert.match(get('examCoverageText').textContent,/4\/10/);
get('examReset').onclick();assert.equal(get('examCoverageText').textContent,'6/6 topics scheduled');btnMap.scopet0.checked=false;btnMap.scopet0.onchange();assert.equal(get('examScopeCount').textContent,'5 selected');assert.equal(get('examTopics').value,'custom');
assert.equal((get('calGrid').innerHTML.match(/class="cal-cell/g)||[]).length,6);get('calSlots').value='1';get('calSlots').onchange();assert.match(get('calStatus').textContent,/fit/);get('calBudget').value='30';get('calBudget').onchange();assert.match(get('calGrid').innerHTML,/Over daily limit/);
get('calReset').onclick();const mv=Object.entries(btnMap).find(([k])=>k.startsWith('movet'));assert.ok(mv);mv[1].onclick();assert.match(get('moveDay').innerHTML,/option/);get('moveCancel').onclick();
assert.equal(get('gradeNeeded').textContent,'88.0');assert.equal(get('gradeProjected').textContent,'85.6');assert.match(get('gradeProjectionState').textContent,/Meets target/);
get('gradeScenario').value='70';get('gradeScenario').oninput();assert.match(get('gradeProjectionState').textContent,/Below target/);get('gradeReset').onclick();assert.equal(get('gradeProjected').textContent,'85.6');
});

test('SEO metadata points to the public landing page and excludes the workspace',()=>{
 const origin='https://bloom-study-space.vercel.app';
 const landing=read('landing.html'),workspace=read('index.html');
 assert.ok(landing.includes('<link rel="canonical" href="'+origin+'/">'));
 assert.ok(landing.includes('<meta name="robots" content="index, follow, max-image-preview:large">'));
 assert.ok(workspace.includes('<meta name="robots" content="noindex, follow">'));
 assert.ok(landing.includes('property="og:image" content="'+origin+'/assets/bloom-icon.png"'));
 assert.match(landing,/name="twitter:card" content="summary"/);
 const schema=JSON.parse(landing.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
 assert.equal(schema['@graph'][0].url,origin+'/');
 assert.equal(schema['@graph'][1]['@type'],'WebApplication');
 assert.equal(schema['@graph'][1].applicationCategory,'EducationalApplication');
 assert.deepEqual([...read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]),[origin+'/',origin+'/gpa-calculator',origin+'/exam-study-planner']);
 assert.ok(read('robots.txt').includes('Sitemap: '+origin+'/sitemap.xml'));
 assert.doesNotMatch(read('robots.txt'),/^Disallow: \/app/m);
});
async function verifyRoutes(origin){
 const landing=await fetch(origin+'/');
 assert.equal(landing.status,200);
 assert.match(await landing.text(),/id="heroDone"/);
 const app=await fetch(origin+'/app');
 assert.equal(app.status,200);
 assert.equal(await app.text(),read('index.html'));
 const normalized=await fetch(origin+'/app/?auth=success',{redirect:'manual'});
 assert.equal(normalized.status,308);
 assert.equal(normalized.headers.get('location'),'/app?auth=success');
 for(const path of ['/index.html','/css/landing.css','/js/landing-demo-loader.js','/js/landing-demo-bridge.js','/js/landing.js','/css/landing-preview.css','/css/bloom-plus-discovery.css','/js/bloom-plus-discovery.js','/assets/owl-garden.png']){
  assert.equal((await fetch(origin+path)).status,200,path);
 }
 for(const slug of ['gpa-calculator','exam-study-planner','pricing']){
  const page=await fetch(origin+'/'+slug);
  assert.equal(page.status,200);
  assert.equal(await page.text(),read(slug+'.html'));
  const normalized=await fetch(origin+'/'+slug+'/?x=1',{redirect:'manual'});
  assert.equal(normalized.status,308);
  assert.equal(normalized.headers.get('location'),'/'+slug+'?x=1');
 }
 for(const path of ['/css/free-tools.css','/js/free-tools.mjs','/css/study-tools.css','/js/study-tools.js','/css/study-upgrades.css','/js/04-calendar-filters.js','/js/08-workspace-upgrades.js','/js/09-ux-refinements.js'])assert.equal((await fetch(origin+path)).status,200);
 const robots=await fetch(origin+'/robots.txt');
 assert.equal(robots.status,200);
 assert.match(robots.headers.get('content-type'),/^text\/plain/);
 assert.equal(await robots.text(),read('robots.txt'));
 const sitemap=await fetch(origin+'/sitemap.xml');
 assert.equal(sitemap.status,200);
 assert.match(sitemap.headers.get('content-type'),/^(application|text)\/xml/);
 assert.equal(await sitemap.text(),read('sitemap.xml'));
 assert.equal((await fetch(origin+'/api/config')).status,200);
}
test('Express serves landing and unchanged workspace on separate routes',async t=>{
 const config={origin:'http://localhost',secureCookie:false,googleClientId:'',googleClientSecret:''};
 const server=createApp({config,repo:null,googleClient:null}).listen(0,'127.0.0.1');
 await once(server,'listening');
 t.after(()=>new Promise(resolve=>server.close(resolve)));
 config.origin='http://127.0.0.1:'+server.address().port;
 await verifyRoutes(config.origin);
});
test('standalone guest server serves the same landing and workspace routes',{timeout:10000},async t=>{
 const child=spawn(process.execPath,[fileURLToPath(new URL('../scripts/dev-server.mjs',import.meta.url))],{env:{...process.env,PORT:'0'},stdio:['ignore','pipe','pipe']});
 t.after(async()=>{if(child.exitCode===null&&child.signalCode===null){const exited=once(child,'exit');child.kill();await exited;}});
 const origin=await new Promise((resolve,reject)=>{
  let output='';
  child.stdout.on('data',chunk=>{output+=chunk.toString();const match=output.match(/http:\/\/localhost:(\d+)/);if(match)resolve('http://127.0.0.1:'+match[1]);});
  child.on('error',reject);child.on('exit',code=>reject(new Error('Guest server exited '+code)));
 });
 await verifyRoutes(origin);
});
test('Vercel rewrites keep landing and workspace distinct',()=>{
 const config=JSON.parse(fs.readFileSync(new URL('../vercel.json',import.meta.url),'utf8'));
 assert.equal(config.rewrites.find(r=>r.source==='/').destination,'/landing.html');
 assert.equal(config.rewrites.find(r=>r.source==='/app').destination,'/index.html');
 assert.equal(config.rewrites.find(r=>r.source==='/gpa-calculator').destination,'/gpa-calculator.html');
 assert.equal(config.rewrites.find(r=>r.source==='/exam-study-planner').destination,'/exam-study-planner.html');
 assert.equal(config.trailingSlash,false);
});


test('landing footer arrows and floating back-to-top behavior are consistent and accessible',()=>{
 const html=read('landing.html'),css=read('css/landing.css');
 assert.doesNotMatch(html,/github\.com\/nadiaamirajl\/bloom-study-space/i);
 assert.match(html,/class="landing-arrow arrow-up" aria-hidden="true"><\/span> Back to top/);
 assert.doesNotMatch(html,/GitHub ↗|↑ Back to top|↶ Back/);
 assert.match(html,/id="landingBackTop"[^>]*aria-label="Back to top" hidden/);
 assert.match(html,/<main id="top" tabindex="-1">/);
 assert.match(css,/\.landing-back-top\[hidden\]\{display:none!important\}/);
 const listeners={},calls=[],button={hidden:true},top={focus:opts=>calls.push(['focus',opts.preventScroll])};
 let reduce=false;
 const window={scrollY:0,innerHeight:800,addEventListener:(name,fn)=>listeners[name]=fn,scrollTo:opts=>calls.push(['scroll',opts.top,opts.behavior])};
 const context=vm.createContext({window,$:id=>id==='landingBackTop'?button:top,reduced:()=>reduce});
 const source=read('js/landing.js');
 vm.runInContext(source.slice(source.indexOf('(function initLandingBackTop(){')),context);
 assert.equal(button.hidden,true);
 window.scrollY=800;listeners.scroll();assert.equal(button.hidden,false);
 button.onclick();assert.deepEqual(calls,[['focus',true],['scroll',0,'smooth']]);
 reduce=true;button.onclick();assert.deepEqual(calls.at(-1),['scroll',0,'instant']);
 window.scrollY=0;listeners.scroll();assert.equal(button.hidden,true);
 window.scrollY=700;listeners.pageshow();assert.equal(button.hidden,false);
 for(const name of ['gpa-calculator.html','exam-study-planner.html'])assert.match(read(name),/class="landing-arrow arrow-left" aria-hidden="true"><\/span> All study tools/);
});

test('pricing discovery is accessible on landing without embedding a checkout or replacing existing CTAs',()=>{
 const landing=read('landing.html'),workspace=read('index.html'),pricing=read('pricing.html');
 assert.match(landing,/<nav class="nav-links"[^>]*>[\s\S]*?href="\/pricing">Pricing<\/a><\/nav>/);
 assert.match(landing,/class="mobile-pricing-link" href="\/pricing">Pricing/);
 assert.match(landing,/<section class="section bloom-plan-section"[\s\S]*?Bloom Free[\s\S]*?Bloom Plus[\s\S]*?Coming soon[\s\S]*?Rp12\.900[\s\S]*?Rp49\.000[\s\S]*?Purchases are not open yet[\s\S]*?class="final-cta"/);
 assert.match(landing,/<footer[\s\S]*?href="\/pricing">Pricing/);
 assert.match(workspace,/id="bloomSidebarPlus"[^>]*hidden/);
 assert.match(pricing,/name="robots" content="noindex, *follow"/);
});
