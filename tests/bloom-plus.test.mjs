import {readFileSync} from 'node:fs';
import {File} from "node:buffer";
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {test} from 'node:test';
const read=name=>readFileSync(new URL('../public/'+name,import.meta.url),'utf8');
const modules=['01-state-scheduler','02-workspace-ui','03-garden','04-calendar-filters','04-dashboard-calendar','05-study-actions','06-grades-import','07-bootstrap','08-workspace-upgrades','09-ux-refinements'];
function workspace(hostname='localhost',search='?plus=preview',fetcher=undefined){
 const elements=new Map(),listeners={},storage=new Map();
 function elem(){
  const classes=new Set(),children=new Map();
  return {innerHTML:'',outerHTML:'',textContent:'',dataset:{},style:{},hidden:false,
   classList:{add:n=>classes.add(n),remove:n=>classes.delete(n),contains:n=>classes.has(n),toggle(n,v){v?classes.add(n):classes.delete(n)}},
   addEventListener(){},setAttribute(){},removeAttribute(){},querySelectorAll(){return []},
   querySelector(sel){if(sel==='.bp-toolbar-title small'||sel==='.bp-toolbar-actions'){if(!children.has(sel))children.set(sel,elem());return children.get(sel)}if(['.heading','.bloom-context-plus','.mobile-more-list','.modal-actions'].includes(sel)&&this.innerHTML.includes('class="'+sel.slice(1)))return this;return null;},
   matches(){return false},getClientRects(){return [{}]},focus(){},insertAdjacentHTML(_,s){this.innerHTML+=s;},append(){},before(){},remove(){}};
 }
 const document={querySelector(sel){if(!elements.has(sel))elements.set(sel,elem());return elements.get(sel)},
  getElementById(sel){return this.querySelector('#'+sel)},querySelectorAll(){return []},addEventListener(k,fn){(listeners[k]??=[]).push(fn)},documentElement:elem(),head:elem(),body:elem(),createElement:()=>elem()};
 const window={addEventListener(){},matchMedia:()=>({matches:false,addEventListener(){}}),scrollTo(){}};window.top=window.self=window;
 const location={hostname,search};
 const context=vm.createContext({document,window,location,URL,URLSearchParams,TextEncoder,Blob,File,fetch:fetcher,setTimeout:()=>0,setInterval:()=>0,clearTimeout(){},console,Date,Math,confirm:()=>true});
 context.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)};
 const run=s=>vm.runInContext(s,context);
 for(const name of modules)vm.runInContext(read('js/'+name+'.js'),context,{filename:name});
 const guest=run('JSON.stringify(state)');
 vm.runInContext(read('js/bloom-plus-discovery.js'),context,{filename:'bloom-plus-discovery.js'});
 // Test seam is injected into the module only in the test VM; no private test API is shipped.
 const source=read('js/bloom-plus.js').replace(/\}\)\(\);\s*$/, `window.plusTest={calEnsure,calPanel,calSync,calEvents,calMoveCheck,calReview,calTick,getCalendar:()=>calCurrent,betaReady,betaSave,betaRemove,betaBlob,betaManage,betaSnapshot,records8,scope8,setScope8,forTopic8,mapped8,filtered8,topicData,v5topic,v5store,parseMap,addFiles5,validateQs,prepareImport6,calendarEntries,reminderContent6,remPrefs6,reminderWhen6,reviewBlock8,icsText,calendarDiff,normalizedRem6,finishSession,libOpen,libraryPage8,openAdd8,exams,reviewChooser8,startSession,startQuiz,answer,prepareImport6,getData:()=>data(),getSession:()=>session,getAttempt:()=>attempt,choose:id=>topicId=id,setTier:t=>tier=t,chooseExam:id=>examId=id,setLibrary(c,t,f,s){libCourse=c;libTopic8=t;libFilter=f;libSearch=s}};})();`);
 vm.runInContext(source,context,{filename:'bloom-plus.js'});
 return {run,guest,context,document,listeners,storage};
}
test('ordinary Free and live URLs never initialize Plus, even with the preview query',()=>{
 for(const [host,query] of [['bloomlrn.app','?plus=preview'],['staging.bloomlrn.app','?plus=preview'],['bloom-study-space.vercel.app','?plus=preview'],['localhost','']]){
  const {run,guest}=workspace(host,query);
  assert.equal(run('typeof window.BloomPlus'),'undefined');
  assert.equal(run('JSON.stringify(state)'),guest);
  assert.equal(run('navs.some(n=>n[0]==="library")'),false);
 }
});
test('explicit local Plus initializes the real sample and restores the original workspace',()=>{
 const {run,guest}=workspace();
 assert.equal(run('window.BloomPlus.canOpen()'),true);
 assert.equal(run('JSON.stringify(sampleContext.state)'),guest);
 assert.equal(run('navs.some(n=>n[0]==="library")'),true);
 run('setPage("library")');
 assert.match(run('document.getElementById("view").innerHTML'),/Study Library[\s\S]*Add material[\s\S]*All courses/);
 run('leaveSample()');
 assert.equal(run('window.BloomPlus.canOpen()'),false);
 assert.equal(run('JSON.stringify(state)'),guest);
 assert.equal(run('navs.some(n=>n[0]==="library")'),false);
});
test('materials, cross-topic scope, import and calendar preview use the original sample without mutating it',()=>{
 const {run}=workspace();const old=run('JSON.stringify(state)');
 run('window.plusTest.choose("md-0")');
 const t='window.plusTest';
 const note=run(`${t}.records8().find(r=>r.owner==="md-0"&&r.kind==="note").key`);
 run(`${t}.setScope8(${JSON.stringify(note)},"topics",["md-1","ddp-0"])`);
 assert.equal(run(`${t}.scope8(${t}.records8().find(r=>r.key===${JSON.stringify(note)})).ids.includes("ddp-0")`),false);
 assert.equal(run(`${t}.forTopic8("md-1").some(r=>r.key===${JSON.stringify(note)})`),true);
 run(`${t}.setScope8(${JSON.stringify(note)},"course")`);
 assert.equal(run(`${t}.scope8(${t}.records8().find(r=>r.key===${JSON.stringify(note)})).ids.length`),run('state.topics.filter(t=>t.course==="md").length'));
 assert.equal(run(`${t}.parseMap('{"title":"Root","children":[{"title":"Branch"}]}').children.length`),1);
 assert.throws(()=>run(`${t}.parseMap('{"title":"Root","children":17}')`));
 run(`${t}.addFiles5([new File(["hello"],"notes.txt",{type:"text/plain"})])`);
 assert.ok(run(`${t}.records8().some(r=>r.title==="notes.txt")`));
 assert.throws(()=>run(`${t}.addFiles5([{name:"huge",size:21*1048576}])`),/larger than 20 MB/);
 assert.equal(run(`${t}.validateQs([{question:"2+2?",choices:["4","5"],answer:"4"}]).length`),1);
 assert.throws(()=>run(`${t}.validateQs([{question:"2+2?",choices:["4","5"],answer:"6"}])`));
 assert.ok(run(`${t}.calendarEntries().length>0`));
 assert.match(run(`${t}.icsText(${t}.calendarEntries(),true)`),/BEGIN:VCALENDAR[\s\S]*BEGIN:VEVENT[\s\S]*END:VCALENDAR/);
 const prepared=run(`${t}.prepareImport6([{question:"Unique?",choices:["yes","no"],answer:"yes"},{question:"Unique?",choices:["yes","no"],answer:"yes"},{question:"Invalid",choices:["yes","no"],answer:"maybe"}],"test")`);
 assert.equal(prepared.valid.length,1);assert.equal(prepared.skipped.length,2);
 const {when}=run(`${t}.reminderContent6({... ${t}.remPrefs6(),quiet:true,time:"23:00",quietStart:"22:00",quietEnd:"07:00"})`);
 assert.equal(when.time,'07:00');
 assert.equal(run(`${t}.normalizedRem6({channels:{app:true,email:true,calendar:true}},false).channels.email`),false);
 run(`${t}.startSession("practice"); ${t}.getSession().flipped=true; ${t}.answer("missed"); ${t}.finishSession()`);
 assert.equal(run(`${t}.getData().sessions.at(-1).results[0].result`),'missed');
 run(`${t}.startSession("retry")`);
 assert.equal(run(`${t}.getSession().cards.length`),1);
 run(`${t}.v5topic().questions.push(...${t}.validateQs([{question:"Unique quiz?",choices:["yes","no"],answer:"yes"}])); ${t}.startQuiz()`);
 assert.ok(run(`${t}.getAttempt().questions.some(q=>q.question==="Unique quiz?")`));
 assert.match(run(`${t}.reviewBlock8(state.topics.find(t=>t.id==="md-0"))`),/Flashcards/);
 assert.equal(run('JSON.stringify(state)'),old);
});

test('Free workspace discovery is contextual, non-duplicating and does not change study state',()=>{
 const {run,listeners}=workspace('localhost','');
 assert.equal(run('document.getElementById("bloomSidebarPlus").hidden'),true);
 run('startWelcomeDemo()');
 assert.equal(run('document.getElementById("bloomSidebarPlus").hidden'),false);
 const snapshot=run('JSON.stringify(state)');
 for(const [page,feature] of [['courses','library'],['assessments','practice'],['calendar','calendar']]){
  run('setPage('+JSON.stringify(page)+')');
  assert.ok(run('document.getElementById("view").innerHTML').includes('/pricing?feature='+feature+'#bp-experience'));
  run('render();render()');
  assert.equal((run('document.getElementById("view").innerHTML').match(/class="bloom-context-plus"/g)||[]).length,1);
 }
 run('setPage("grades")');
 assert.doesNotMatch(run('document.getElementById("view").innerHTML'),/class="bloom-context-plus"/);
 run('mobileMore()');
 assert.match(run('document.getElementById("modal").innerHTML'),/Explore Bloom Plus/);
 run('closeModal();setPage("settings")');
 assert.match(run('document.getElementById("view").innerHTML'),/Manage subscription/);
 const listener=listeners.click.find(fn=>String(fn).includes('data-bloom-plus-plan'));
 assert.ok(listener);
 listener({target:{closest:s=>s==='[data-bloom-plus-plan]'?{}:null},preventDefault(){}});
 assert.match(run('document.getElementById("modal").innerHTML'),/Bloom Free · Your current plan[\s\S]*Purchases and subscription management are not available yet[\s\S]*Try local Plus sample/);
 assert.equal(run('JSON.stringify(state)'),snapshot);
 run('closeModal();leaveSample(true)');
 assert.equal(run('document.getElementById("bloomSidebarPlus").hidden'),true);
});
test('live plan is informational and explicit Plus sample does not duplicate Free promotions',()=>{
 const live=workspace('bloomlrn.app','');
 live.run('startWelcomeDemo();setPage("settings")');
 const listener=live.listeners.click.find(fn=>String(fn).includes('data-bloom-plus-plan'));
 listener({target:{closest:s=>s==='[data-bloom-plus-plan]'?{}:null},preventDefault(){}});
 assert.doesNotMatch(live.run('document.getElementById("modal").innerHTML'),/Try local Plus sample/);
 const {run}=workspace();
 assert.equal(run('document.getElementById("bloomSidebarPlus").hidden'),true);
 run('setPage("courses")');
 assert.doesNotMatch(run('document.getElementById("view").innerHTML'),/class="bloom-context-plus"/);
 run('mobileMore()');
 assert.doesNotMatch(run('document.getElementById("modal").innerHTML'),/Explore Bloom Plus/);
});
test('pricing contextual links select the matching story with no public upgrade action',()=>{
 for(const [feature,story] of [['library',0],['practice',1],['calendar',2],['unknown',0]]){
  const elements=new Map(),featureButton={disabled:false,textContent:''},plusText={};
  const tabs=[0,1,2].map(i=>({dataset:{bpStory:String(i)},setAttribute(k,v){this[k]=v}}));
  const document={getElementById(id){if(!elements.has(id))elements.set(id,{innerHTML:'',textContent:'',querySelector:s=>s==='[data-bp-feature]'?featureButton:plusText});return elements.get(id)},querySelectorAll:s=>s==='[data-bp-story]'?tabs:[],addEventListener(){}};
  vm.runInNewContext(read('js/bloom-plus-pricing.js'),{document,location:{hostname:'bloomlrn.app',search:'?feature='+feature},URLSearchParams});
  assert.equal(tabs[story]['aria-pressed'],'true');
  assert.equal(featureButton.disabled,true);
 }
});

test('storage beta uses account/semester records, never sample seed, and restores native materials after reload',async()=>{
 const docs=new Map(),files=new Map();
 const id='3dbb2f20-bf10-4131-bae9-f39c605ffd11';
 const mock=async(path,opts)=>{
  const user=opts.headers['X-Bloom-Account'],key=user+':'+path.split('/')[3];
  if(opts.method==='PUT'){const body=JSON.parse(opts.body);docs.set(key,{document:body.document,revision:body.revision+1});return Response.json({revision:body.revision+1})}
  if(opts.method==='POST'){
   const f={id,semester_id:path.split('/')[3],topic_id:opts.headers['X-Bloom-Topic'],name:decodeURIComponent(opts.headers['X-Bloom-Filename']),mime:'text/plain',category:'files',size_bytes:opts.body.size,status:'ready'};
   files.set(user,[f]);return Response.json(f);
  }
  if(opts.method==='DELETE'){files.delete(user);return Response.json({ok:true})}
  if(path.includes('/files/'))return new Response('hello');
  return Response.json({...docs.get(key)||{document:null,revision:0},files:files.get(user)||[],limit:60*1048576});
 };
 const wait=()=>new Promise(r=>setTimeout(r,15));
 const init=async()=>{
  const w=workspace('localhost','?plus=storage',mock);
  assert.equal(w.run('window.BloomPlus.canOpen()'),false);
  w.run('window.BloomApp.switchWorkspace("account-a",{state:{...makeSeed(),semesterId:"semester-a",setupMode:"personal",entryPending:false},archive:[]})');
  await wait();assert.equal(w.run('window.BloomPlus.canOpen()'),true);
  return w;
 };
 const w=await init();
 assert.equal(w.run('window.plusTest.records8().length'),0);
 w.run('window.plusTest.choose("md-0");window.plusTest.topicData().note="Saved study notes";window.plusTest.v5topic().questions.push(...window.plusTest.validateQs([{question:"Q?",choices:["yes","no"],answer:"yes"}]));window.plusTest.betaSave()');
 await wait();
 await w.run('window.plusTest.addFiles5([new File(["hello"],"notes.txt",{type:"text/plain"})])');
 w.run('setPage("library")');
 assert.match(w.run('document.getElementById("view").innerHTML'),/Storage & account information/);
 assert.ok(w.run('window.plusTest.records8().some(r=>r.title==="notes.txt")'));
 const w2=await init();
 assert.ok(w2.run('window.plusTest.records8().some(r=>r.kind==="note"&&r.datum==="Saved study notes")'));
 assert.ok(w2.run('window.plusTest.records8().some(r=>r.kind==="bank")'));
 assert.ok(w2.run('window.plusTest.records8().some(r=>r.title==="notes.txt")'));
 await w2.run('window.plusTest.betaRemove(window.plusTest.records8().find(r=>r.kind==="file").id)');
 assert.equal(w2.run('window.plusTest.records8().some(r=>r.title==="notes.txt")'),false);
 w2.run('window.BloomApp.switchWorkspace("account-b",{state:{...makeSeed(),semesterId:"semester-a",setupMode:"personal",entryPending:false},archive:[]})');
 await wait();
 assert.equal(w2.run('window.plusTest.records8().length'),0);
 assert.equal(w2.run('sampleContext'),null);
});


test('R27 paid Calendar UI uses scheduler output and keeps sample/Free unchanged',async()=>{
 const calls=[];
 const fake=async(path,opts)=>{
  calls.push({path,opts});
  if(path.includes('/calendar/google/sync'))return Response.json({result:{added:3,updated:0,removed:0,unchanged:0},lastSync:'2026-12-30T00:00:00Z'});
  if(path.includes('/calendar/google'))return Response.json({connected:true,active:true,prefs:null,lastSync:null,result:null});
  return Response.json({document:null,revision:0,files:[],limit:60*1048576});
 };
 const w=workspace('localhost','?plus=payment',fake);
 w.run('window.BloomCloud={libraryReady:true,calendarRevision:1};window.BloomApp.switchWorkspace("account-a",{state:{...makeSeed(),semesterId:"semester-a",setupMode:"personal",entryPending:false},archive:[]});setPage("calendar")');
 await new Promise(r=>setTimeout(r,25));
 assert.ok(w.run('window.plusTest.getCalendar().status.connected'));
 w.run('window.plusTest.calPanel()');
 const html=w.run('document.getElementById("modal").innerHTML');
 for(const text of ['Google Calendar','Sync now','Google Calendar email reminder','Keep updated while this Plus workspace is open','Download .ics'])assert.ok(html.includes(text),text);
 const before=w.run('JSON.stringify(state)');
 await w.run('window.plusTest.calSync(window.plusTest.getCalendar(),window.plusTest.getCalendar().prefs,true)');
 assert.equal(w.run('JSON.stringify(state)'),before);
 const request=calls.find(c=>c.path.endsWith('/sync'));
 assert.ok(request);const data=JSON.parse(request.opts.body);
 assert.equal(data.semester,'semester-a');assert.equal(data.revision,1);assert.ok(data.events.length>0);assert.equal(request.opts.headers['X-Bloom-Account'],'account-a');
 assert.ok(data.events.every(e=>Object.keys(e).sort().join(',')==='date,id,minutes,title,type'));
 const sample=workspace('localhost','?plus=preview',()=>{throw Error('No live Calendar calls in sample')});
 assert.equal(sample.run('window.plusTest.getCalendar()'),null);
});

test('R28 Calendar approval uses the real scheduler, retains intervals and blocks unavailable days',async()=>{
 let proposal=null,checks=0,syncs=0;
 const fake=async(path,opts)=>{
  if(path.endsWith('/sync')){
   const payload=JSON.parse(opts.body);if(payload.check)checks++;else syncs++;
   return Response.json({result:{added:0,updated:0,removed:0,unchanged:1},changes:proposal?[proposal]:[],lastSync:new Date().toISOString()});
  }
  if(path.includes('/calendar/google'))return Response.json({connected:true,active:true,prefs:null});
  return Response.json({document:null,revision:0,files:[],limit:60*1048576});
 };
 const w=workspace('localhost','?plus=payment',fake),t='window.plusTest';
 w.run('window.BloomCloud={libraryReady:true,calendarRevision:1};window.BloomApp.switchWorkspace("account-a",{state:{...makeSeed(),semesterId:"semester-a",setupMode:"personal",entryPending:false},archive:[]});setPage("calendar")');
 await new Promise(r=>setTimeout(r,25));
 const candidate=w.run(`(()=>{for(const e of ${t}.calEvents(${t}.getCalendar().prefs).filter(e=>e.type==='review')){const t=state.topics.find(t=>'review-'+t.id===e.id);for(let i=0;i<30;i++){const d=addDays(today,i);if(d!==e.date&&checkCalendarMove(t,d).ok)return {...e,from:e.date,to:d,token:'a'.repeat(64)}}}})()`);
 assert.ok(candidate,'sample should have an available review date');
 proposal=JSON.parse(JSON.stringify(candidate));
 const before=w.run('JSON.stringify(state)');
 await w.run(`${t}.calSync(${t}.getCalendar(),${t}.getCalendar().prefs,true)`);
 assert.equal(w.run('JSON.stringify(state)'),before);
 w.run(`${t}.calPanel()`);
 assert.match(w.run('document.getElementById("modal").innerHTML'),/Review calendar changes[\s\S]*Apply change[\s\S]*Keep Bloom date[\s\S]*Preferred reminder time/);
 w.run(`state.__bpxUnavailable=[${JSON.stringify(candidate.to)}];planCache=null`);
 const blocked=w.run(`${t}.calMoveCheck(${JSON.stringify(proposal)},${t}.getCalendar().prefs)`);
 assert.equal(blocked.ok,false);
 assert.match(blocked.reason,/full|minutes|available|changed|prep/i);
 w.run('state.__bpxUnavailable=[];planCache=null');
 const interval=w.run(`state.topics.find(t=>'review-'+t.id===${JSON.stringify(candidate.id)}).interval`);
 await w.run(`${t}.calReview(${t}.getCalendar(),${JSON.stringify(proposal.token)},true)`);
 assert.equal(checks,1);
 assert.equal(w.run(`scheduled(state.topics.find(t=>'review-'+t.id===${JSON.stringify(candidate.id)}))`),candidate.to);
 assert.equal(w.run(`state.topics.find(t=>'review-'+t.id===${JSON.stringify(candidate.id)}).interval`),interval);
 assert.equal(w.run(`${t}.getCalendar().changes.length`),0);
 assert.equal(syncs,1);
});

test('R28 assessment preview checks new prep conflicts without changing the planner',()=>{
 const w=workspace(),t='window.plusTest';
 w.run('state.exams=[{id:"exam1",course:state.courses[0].id,name:"Quiz",kind:"quiz",scopeMode:"unknown",scope:[],date:addDays(today,10)}];state.topics.forEach(t=>{t.learned=null;t.due=null});state.extraSessions=[];state.dayOverrides={};state.history=[];state.prepHistory=[];state.__bpxUnavailable=[];planCache=null');
 const proposal=w.run('({id:"assessment-exam1",type:"assessment",from:addDays(today,10),to:addDays(today,16)})');
 const prefs={days:30,types:['assessment'],lead:1};
 const before=w.run('JSON.stringify(state)');
 assert.equal(w.run(`${t}.calMoveCheck(${JSON.stringify(proposal)},${JSON.stringify(prefs)}).ok`),true);
 assert.equal(w.run('JSON.stringify(state)'),before);
 w.run('state.__bpxUnavailable=[addDays(today,15)];planCache=null');
 const blocked=w.run(`${t}.calMoveCheck(${JSON.stringify(proposal)},${JSON.stringify(prefs)})`);
 assert.equal(blocked.ok,false);
 assert.match(blocked.reason,/required exam preparation/i);
 assert.equal(w.run('state.exams[0].date'),proposal.from);
});
