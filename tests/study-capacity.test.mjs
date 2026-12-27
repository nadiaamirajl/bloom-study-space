import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import vm from 'node:vm';

const sources=readdirSync(new URL('../public/js/',import.meta.url))
 .filter(name=>/^0[1-7]-/.test(name)).sort().map(name=>readFileSync(new URL('../public/js/'+name,import.meta.url),'utf8'));
const TODAY='2026-12-27';
const course={id:'md',code:'MD2',name:'Discrete Math',method:'math',color:'#D16A91',pale:'#f8e4ed',reviewRetention:'exam'};
const topic=(id,minutes=25,due=TODAY)=>({id,course:'md',title:id,mode:'math',minutes,learned:'2026-12-26',due,interval:1,mastery:0,reviews:0});
const extra=(id,minutes=25,date=TODAY)=>({id,title:id,course:'md',minutes,date,done:false});
const fixture=()=>({courses:[course],topics:[topic('Relations'),topic('Functions'),topic('Recursion')],exams:[],history:[],prepHistory:[],extraSessions:[],deadlines:[],dayOverrides:{},dailyTopicLimit:2,dailyLimit:30,timeBudgetEnabled:false,prepStudyMinutes:45,prepReviewMinutes:30,goalPlannerVersion:1,setupMode:'personal',semesterName:'Semester 2',guideDismissed:true});
function setup(workspace=fixture()){
 const els=new Map();
 const element=()=>({innerHTML:'',textContent:'',dataset:{},style:{},classList:{add(){},remove(){},contains(){return false},toggle(){}},addEventListener(){},querySelectorAll(){return []},querySelector(){return element()},setAttribute(){},removeAttribute(){},focus(){}});
 const doc={documentElement:element(),querySelector(s){if(!els.has(s))els.set(s,element());return els.get(s)},querySelectorAll(){return []},addEventListener(){}};
 const storage=new Map(),ctx=vm.createContext({document:doc,window:{addEventListener(){}},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},setTimeout:()=>0,setInterval:()=>0,clearTimeout(){},console,Date,Math,confirm:()=>true});
 for(const source of sources)vm.runInContext(source,ctx);
 ctx.input=structuredClone(workspace);
 const run=code=>vm.runInContext(code,ctx);
 run(`today='${TODAY}';state=normalizeNew(input);selectedDate=today;calendarMonth=parse(today);planCache=null;render();`);
 return {run,html:()=>els.get('#view').innerHTML,json:code=>JSON.parse(JSON.stringify(run(code))),els};
}

test('new workspace has optional budget off; old settings and overrides retain their constraints',()=>{
 const w=fixture();delete w.timeBudgetEnabled;w.dayOverrides[TODAY]={slots:3,minutes:50};
 const c=setup(w);
 assert.equal(c.run('makeSeed().timeBudgetEnabled'),false);
 assert.equal(c.run('blankWorkspace().state.timeBudgetEnabled'),false);
 assert.equal(c.run('state.timeBudgetEnabled'),true);
 assert.equal(c.run('dayLimits(today).minutes'),50);
 assert.equal(c.run('state.dayOverrides[today].timeBudgetEnabled'),true);
 assert.equal(c.run('dayLimits(addDays(today,1)).minutes'),30);
});
test('budget off allows two 25-minute reviews, not three; original intervals stay unchanged',()=>{
 const c=setup();
 const before=c.run('JSON.stringify(state.topics)');
 assert.equal(c.run('dayLimits(today).minutes'),Infinity);
 assert.equal(c.run('forDate(today).length'),2);
 assert.equal(c.run('forDate(addDays(today,1)).length'),1);
 assert.equal(c.run('JSON.stringify(state.topics)'),before);
 assert.equal(c.run('JSON.parse(JSON.stringify(state)).dailyLimit'),30);
});
test('budget on limits two 25-minute reviews to one at a 30-minute budget',()=>{
 const w=fixture();w.timeBudgetEnabled=true;
 const c=setup(w);
 assert.equal(c.run('forDate(today).length'),1);
 assert.equal(c.run('forDate(addDays(today,1)).length'),1);
 assert.equal(c.run('forDate(addDays(today,2)).length'),1);
});
test('per-date budget off/on is independent; deleting override restores default',()=>{
 const c=setup();
 c.run('state.dayOverrides[today]={slots:3,minutes:30,timeBudgetEnabled:true};planCache=null');
 assert.equal(c.run('forDate(today).length'),1);
 c.run('state.dayOverrides[today].timeBudgetEnabled=false;planCache=null');
 assert.equal(c.run('forDate(today).length'),3);
 c.run('delete state.dayOverrides[today];planCache=null');
 assert.equal(c.run('forDate(today).length'),2); // default two blocks
});
test('required exam preparation ignores minutes only when budget is off',()=>{
 const w=fixture();w.exams=[{id:'quiz',course:'md',name:'Quiz 1',date:'2026-12-29',scope:['Relations']}];
 const c=setup(w);
 assert.equal(c.run('prepPlanFor(today).booked.length'),1);
 assert.equal(c.run('forDate(today).length'),1);
 c.run('state.timeBudgetEnabled=true;planCache=null');
 assert.equal(c.run('prepPlanFor(today).conflicts.length'),1);
 assert.equal(c.run('forDate(today).length'),0);
 assert.match(c.run('dailyFocusState({done:0,remaining:0,conflicts:1,learned:1}).status'),/Resolve conflict/);
});
test('extra study uses blocks, minutes only when enabled, and does not print Infinity',()=>{
 const w=fixture();w.topics=[];const c=setup(w);
 assert.equal(c.run('checkExtraRoom(today,120).ok'),true);
 assert.doesNotMatch(c.run('checkExtraRoom(today,120).text'),/Infinity/);
 c.run('state.timeBudgetEnabled=true;planCache=null');
 assert.equal(c.run('checkExtraRoom(today,120).ok'),false);
 c.run('state.timeBudgetEnabled=false;state.extraSessions=[{id:"a",title:"a",course:"md",date:today,minutes:120,done:false},{id:"b",title:"b",course:"md",date:today,minutes:120,done:false}];planCache=null');
 assert.equal(c.run('checkExtraRoom(today,5).ok'),false);
});
test('manual moves enforce optional minutes and preserve original review dates',()=>{
 const w=fixture();w.topics=[topic('Long topic',60,'2026-12-29')];
 const c=setup(w);
 assert.equal(c.run('checkCalendarMove(state.topics[0],today).ok'),true);
 c.run('state.timeBudgetEnabled=true;planCache=null;');
 assert.equal(c.run('checkCalendarMove(state.topics[0],today).ok'),false);
 assert.equal(c.run('state.topics[0].due'),'2026-12-29');
});
test('one planned block completes as 1/1 and 100%, not 1/2',()=>{
 const w=fixture();w.topics=[topic('Relations')];
 const c=setup(w);
 assert.match(c.html(),/0<span> \/ 1<\/span>/);
 c.run('rate("Relations","good")');
 assert.match(c.html(),/1<span> \/ 1<\/span>/);
 assert.match(c.html(),/width:100%/);
 assert.match(c.html(),/All done/);
 assert.match(c.html(),/Max 2 blocks\/day/);
 assert.equal(c.run('state.dailyTopicLimit'),2);
 assert.match(c.html(),/1\/1 done/);
});
test('two planned blocks with one done stay 1/2, then 2/2 including extra study',()=>{
 const w=fixture();w.topics=[topic('Relations')];w.extraSessions=[extra('Practice')];
 const c=setup(w);c.run('rate("Relations","good")');
 assert.match(c.html(),/1<span> \/ 2<\/span>/);
 assert.match(c.html(),/width:50%/);
 c.run('completeExtra("Practice")');
 assert.match(c.html(),/2<span> \/ 2<\/span>/);
 assert.match(c.html(),/2\/2 done/);
 assert.equal(c.run('usedSlots(today)'),2);
});
test('rest day shows no fake progress or garden 0/0, and keeps history',()=>{
 const w=fixture();w.topics=[topic('Relations',25,'2026-12-29')];w.history=[{topic:'Relations',date:'2026-12-26',rating:'good',minutes:25}];
 const c=setup(w);assert.match(c.html(),/Rest day/);
 assert.match(c.html(),/No study blocks scheduled today\./);
 assert.match(c.html(),/Take a little break\./);
 assert.match(c.html(),/Check What’s ahead for your next study sessions\./);
 assert.doesNotMatch(c.html(),/Daily study limit: \d+ blocks \(maximum\)/);
 assert.doesNotMatch(c.html(),/class="focus-meter"|0\/0 done/);
 assert.match(c.html(),/No study planned/);
 assert.equal(c.run('state.history.length'),1);
 assert.equal(c.run('gardenEntries().length'),1);
});
test('first learning empty state has one action and changes to rest day after recording learning',()=>{
 const w=fixture();w.topics=[{...topic('Relations'),learned:null,due:null}];
 const c=setup(w);
 const focusPanel=()=>c.html().match(/<section class="panel today-panel">[\s\S]*?<\/section>/)[0];
 assert.match(focusPanel(),/Start learning/);
 assert.match(focusPanel(),/No topics recorded as learned yet\./);
 assert.equal((focusPanel().match(/data-first-learn/g)||[]).length,1);
 assert.match(focusPanel(),/data-day-limit=/);
 assert.match(focusPanel(),/data-add-extra=/);
 assert.doesNotMatch(focusPanel(),/Daily study limit:|class="focus-meter"/);
 c.run('firstLearn();$("#logTopic").value="Relations";$("#logDate").value=today;$("#logForm").onsubmit({preventDefault(){}})');
 assert.equal(c.run('state.topics[0].learned'),TODAY);
 assert.equal(c.run('state.topics[0].due'),'2026-12-28');
 assert.match(focusPanel(),/Rest day/);
 assert.match(focusPanel(),/Take a little break\./);
 assert.doesNotMatch(focusPanel(),/Start learning|Daily study limit:|class="focus-meter"/);
});
test('no false rest day if deadline, missed prep, exam, conflict or unlearned workspace',()=>{
 const w=fixture();w.topics=[topic('Relations',25,'2026-12-29')];
 for(const change of [
  s=>s.deadlines=[{id:'d',title:'Lab',course:'md',date:TODAY,kind:'assignment',done:false}],
  s=>s.exams=[{id:'exam',course:'md',name:'Exam',date:TODAY,scope:['Relations']}],
  s=>s.extraSessions=[extra('Missed',25,'2026-12-26')],
  s=>{s.timeBudgetEnabled=true;s.extraSessions=[extra('Conflict',60)];},
  s=>s.topics=[{...topic('Relations'),learned:null,due:null}]
 ]){
  const candidate=structuredClone(w);change(candidate);
  assert.doesNotMatch(setup(candidate).html(),/class="today-chip">Rest day/);
 }
});
test('a completed block remains recorded when limits change; conflicts stay visible',()=>{
 const w=fixture();w.topics=[topic('Relations')];
 const c=setup(w);c.run('rate("Relations","good");state.dailyLimit=10;state.timeBudgetEnabled=true;render()');
 assert.equal(c.run('usedSlots(today)'),1);
 assert.equal(c.run('usedMinutes(today)'),25);
 assert.match(c.html(),/1<span> \/ 1<\/span>/);
 assert.match(c.html(),/25\/10 min/);
 c.run('state.extraSessions=[{id:"must-move",title:"Extra",date:today,minutes:30,done:false}];render()');
 assert.match(c.html(),/Resolve conflict/);
 assert.match(c.html(),/Plan needs attention/);
 assert.doesNotMatch(c.html(),/class="today-chip">All done/);
});
test('budget setting and daily override forms persist on/off and preserve finite stored minutes',()=>{
 const c=setup();c.run('setPage("settings")');
 assert.match(c.html(),/id="defaultBudget"/);assert.match(c.html(),/id="defaultMinuteField" hidden/);
 c.run('$("#defaultBudget").checked=true;$("#defaultBudget").onchange();$("#defaultMinutes").value="45";$("#dailyTopics").value="3";$("#prepStudy").value="45";$("#prepReview").value="30";$("#settingsForm").onsubmit({preventDefault(){}})');
 assert.equal(c.run('state.timeBudgetEnabled'),true);assert.equal(c.run('state.dailyLimit'),45);
 c.run('dayLimitModal(today);$("#dayBudget").checked=false;$("#dayBudget").onchange();$("#daySlots").value="2";$("#dayLimitForm").onsubmit({preventDefault(){}})');
 assert.equal(c.run('dayLimits(today).minutes'),Infinity);assert.equal(c.run('state.dayOverrides[today].minutes'),45);
 assert.equal(c.run('dayLimits(addDays(today,1)).minutes'),45);
});
