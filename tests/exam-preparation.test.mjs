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
function setup(workspace=majorFixture()){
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


function majorFixture(strategy='exam'){
 const w=fixture();w.courses=[{...course,reviewRetention:strategy}];
 w.topics=[{...topic('Relations'),learned:null,due:null},{...topic('Functions'),learned:null,due:null},topic('Modular Arithmetic'),{...topic('Recursion'),learned:null,due:null}];
 w.exams=[{id:'uts',course:'md',name:'UTS MD2',date:'2027-01-10',scopeMode:'all',scope:[]}];
 w.dailyLimit=90;return w;
}

test('legacy midterm defaults start at H−14, target H−7, and retain fixed prep',()=>{
 const c=setup();
 assert.equal(c.run('prepStart(state.exams[0])'),TODAY);
 assert.equal(c.run('prepEnd(state.exams[0])'),'2027-01-07');
 assert.equal(c.run('prepPreferredEnd(state.exams[0])'),'2027-01-03');
 assert.equal(c.run('prepTopicsPerBlock(state.exams[0])'),2);
 assert.deepEqual(c.json('majorPreparation(state.exams[0]).groups.map(g=>g.date)'),[TODAY,'2027-01-03']);
 assert.deepEqual(c.json('groupScope(prepPlanFor(today).booked[0]).map(t=>t.id)'),['Relations','Functions']);
 assert.deepEqual(c.json('forDate(today).map(t=>t.id)'),['Modular Arithmetic']);
 assert.equal(c.run('prepPlanFor(today).booked[0].minutes'),50);
 assert.equal(c.run('prepPlanFor("2027-01-08").booked[0].items[0].stage'),'study');
 assert.equal(c.run('prepPlanFor("2027-01-09").booked[0].items[0].stage'),'review');
 assert.match(c.html(),/0\/4 topics covered/);
 assert.match(c.html(),/Topic prep · UTS MD2/);
});

test('Good review and two actually covered topics give 3/4, preserve real SRS and replan remaining topic',()=>{
 const c=setup();
 c.run('rate("Modular Arithmetic","good")');
 assert.equal(c.run('majorPreparation(state.exams[0]).covered.length'),1);
 assert.equal(c.run('state.topics[2].due'),'2026-12-29');
 c.run('globalThis.prepId=groupId(prepPlanFor(today).booked[0]);prepModal(prepId,today)');
 assert.match(c.els.get('#modal').innerHTML,/Relations/);
 assert.doesNotMatch(c.els.get('#modal').innerHTML,/data-cover="Recursion"/);
 c.els.get('#modal').querySelectorAll=()=>['Relations','Functions'].map(id=>({dataset:{cover:id}}));
 c.run('finishPrep(prepId,today)');
 assert.equal(c.run('majorPreparation(state.exams[0]).covered.length'),3);
 assert.equal(c.run('state.history.length'),1);
 assert.equal(c.run('state.prepHistory.length'),1);
 assert.equal(c.run('state.topics[0].learned'),TODAY);
 assert.equal(c.run('state.topics[0].due'),'2026-12-28');
 assert.equal(c.run('state.topics[0].reviews'),0);
 assert.equal(c.run('state.topics[2].due'),'2026-12-29');
 assert.equal(c.run('usedSlots(today)'),2);
 assert.equal(c.run('gardenEntries().length'),2);
 assert.deepEqual(c.json('majorPreparation(state.exams[0]).groups.flatMap(g=>groupScope(g).map(t=>t.id))'),['Recursion']);
 assert.deepEqual(c.json('majorPreparation(state.exams[0]).groups.map(g=>g.date)'),['2026-12-28']);
 assert.match(c.html(),/3\/4 topics covered/);
 assert.match(c.html(),/2<span> \/ 2<\/span>/);
 assert.match(c.html(),/All done/);
});
test('partial preparation records only checked topics; empty selection never completes a block',()=>{
 const c=setup();c.run('globalThis.prepId=groupId(prepPlanFor(today).booked[0]);finishPrep(prepId,today)');
 assert.equal(c.run('state.prepHistory.length'),0);
 c.els.get('#modal').querySelectorAll=()=>[{dataset:{cover:'Relations'}},{dataset:{cover:'Recursion'}}];
 c.run('finishPrep(prepId,today)');
 assert.deepEqual(c.json('state.prepHistory[0].covered'),['Relations']);
 assert.equal(c.run('state.topics[1].learned'),null);
 assert.equal(c.run('state.history.length'),0);
 assert.equal(c.run('majorPreparation(state.exams[0]).covered.length'),1);
 assert.equal(c.run('majorPreparation(state.exams[0]).groups.some(g=>groupScope(g).some(t=>t.id==="Functions"))'),true);
});
test('all study strategies retain major prep; only exam-focused suppresses ordinary reviews',()=>{
 for(const strategy of ['exam','longterm','exam-focused']){
  const c=setup(majorFixture(strategy));
  assert.equal(c.run('majorPreparation(state.exams[0]).groups.length'),2);
  assert.equal(c.run('forDate(today).length'),strategy==='exam-focused'?0:1);
 }
});
test('fixed quiz and existing manual review reserve blocks before flexible topic prep',()=>{
 const w=majorFixture();w.topics[2].manualDate=TODAY;
 w.exams.push({id:'quiz',course:'md',name:'Quiz 1',date:'2026-12-29',scope:['Modular Arithmetic']});
 const c=setup(w);
 assert.equal(c.run('prepPlanFor(today).booked.length'),1);
 assert.equal(c.run('prepPlanFor(today).booked[0].items[0].exam.id'),'quiz');
 assert.equal(c.run('scheduled(state.topics[2])'),TODAY);
 assert.equal(c.run('majorPreparation(state.exams[0]).groups.every(g=>g.date>today)'),true);
});
test('optional minutes split groups, insufficient capacity is visible without a false rest day',()=>{
 const w=majorFixture();w.timeBudgetEnabled=true;w.dailyLimit=25;
 const c=setup(w);
 assert.equal(c.run('majorPreparation(state.exams[0]).groups.length'),4);
 assert.equal(c.run('majorPreparation(state.exams[0]).groups.every(g=>g.minutes===25)'),true);
 c.run('state.dailyLimit=10;render()');
 assert.equal(c.run('majorPreparation(state.exams[0]).status'),'Insufficient capacity');
 assert.equal(c.run('majorPreparation(state.exams[0]).missing.length'),4);
 assert.match(c.html(),/Exam preparation needs attention/);
 assert.doesNotMatch(c.html(),/class="today-chip">Rest day/);
});
test('explicit exam type, custom period, and unknown scopes are handled safely',()=>{
 const w=majorFixture();Object.assign(w.exams[0],{name:'Assessment A',kind:'final',prepDays:7,prepTopicsPerBlock:1});
 const c=setup(w);
 assert.equal(c.run('assessmentKind(state.exams[0])'),'final');
 assert.equal(c.run('majorPreparation(state.exams[0]).start'),'2027-01-03');
 assert.equal(c.run('majorPreparation(state.exams[0]).groups.length'),4);
 c.run('state.exams[0].scopeMode="unknown";render()');
 assert.equal(c.run('majorPreparation(state.exams[0]).status'),'Map topics first');
 assert.equal(c.run('majorPreparation(state.exams[0]).groups.length'),0);
 c.run('state.exams[0].kind="quiz";render()');
 assert.equal(c.run('majorPreparation(state.exams[0])'),undefined);
});
test('coverage requires a real recent Good/Easy or covered prep; stale and future ratings do not count',()=>{
 const w=majorFixture();w.history=[{topic:'Modular Arithmetic',date:'2026-12-25',rating:'easy',minutes:25},{topic:'Recursion',date:'2026-12-29',rating:'good',minutes:25}];
 const c=setup(w);
 assert.equal(c.run('coveredExamTopics(state.exams[0]).size'),0);
 c.run('state.history.push({topic:"Modular Arithmetic",date:today,rating:"good",minutes:25});render()');
 assert.equal(c.run('coveredExamTopics(state.exams[0]).size'),1);
 c.run('state.history.push({topic:"Modular Arithmetic",date:today,rating:"hard",minutes:25});render()');
 assert.equal(c.run('coveredExamTopics(state.exams[0]).size'),0);
});
test('study strategy cards show prior agreed labels, note, and actual radio choice',()=>{
 const c=setup();
 c.run('editCourseModal("md")');
 const html=c.els.get('#modal').innerHTML;
 assert.match(html,/Exam preparation is included in every strategy/);
 assert.match(html,/Keep reviewing even after exams/);
 assert.match(html,/Skip regular reviews. Follow the preparation plan for upcoming exams/);
 assert.match(html,/value="exam" checked/);
 c.run('$("#editCourseStrategyChoices").onchange({target:{name:"editCourseStrategyOption",value:"longterm"}})');
 assert.equal(c.run('$("#editCourseStrategy").value'),'longterm');
 c.run('openAssessmentMapping("md");$("#mapRetentionChoices").onchange({target:{name:"mapRetentionOption",value:"exam-focused"}});saveMapping()');
 assert.equal(c.run('studyStrategy(state.courses[0])'),'exam-focused');
 assert.equal(c.run('state.history.length'),0);
 assert.equal(c.run('majorPreparation(state.exams[0]).groups.length'),2);
});

test('multiple overlapping major exams cannot exceed daily capacity; only mapped topics get blocks',()=>{
 const w=majorFixture();
 w.exams[0].scopeMode='custom';w.exams[0].scope=['Relations','Functions'];
 w.courses.push({...course,id:'pp',code:'PPSI'});
 w.topics.push({...topic('PPSI topic'),course:'pp',learned:null,due:null});
 w.exams.push({id:'final',course:'pp',name:'UAS PPSI',date:'2027-01-09',scopeMode:'all',scope:[]});
 w.dailyTopicLimit=1;
 const c=setup(w);
 assert.deepEqual(c.json('majorPreparation(state.exams[0]).groups.flatMap(g=>groupScope(g).map(t=>t.id))'),['Relations','Functions']);
 assert.equal(c.run('majorPreparation(state.exams[1]).groups.length'),1);
 assert.equal(c.run('Array.from({length:16},(_,i)=>addDays(today,i)).every(d=>usedSlots(d)+prepPlanFor(d).booked.length+prepPlanFor(d).extras.length+forDate(d).length<=dayLimits(d).slots)'),true);
 assert.equal(c.run('majorPreparation(state.exams[0]).status'),'Plan fits');
});
test('assessment dialog explicitly creates a major exam with custom preparation settings',()=>{
 const c=setup();c.run('examForm(null,"md")');
 assert.match(c.els.get('#modal').innerHTML,/Midterm exam \(UTS\)/);
 c.run('$("#examName").value="Major test";$("#examKind").value="midterm";$("#examKind").onchange()');
 assert.equal(c.run('$("#majorPrepSettings").hidden'),false);
 c.run('$("#examCourse").value="md";$("#examDate").value="2027-01-15";$("#examPrepDays").value="9";$("#examPrepTopics").value="1";$("#scopeChoice").value="all";$("#examForm").onsubmit({preventDefault(){}})');
 assert.equal(c.run('state.exams.at(-1).kind'),'midterm');
 assert.equal(c.run('state.exams.at(-1).prepDays'),9);
 assert.equal(c.run('state.exams.at(-1).prepTopicsPerBlock'),1);
 assert.equal(c.run('majorPreparation(state.exams.at(-1)).start'),'2027-01-06');
});


test('four single-topic sessions spread over H−14 to H−7, leaving buffer days open',()=>{
 const w=majorFixture();w.exams[0].prepTopicsPerBlock=1;
 const c=setup(w);
 assert.deepEqual(c.json('majorPreparation(state.exams[0]).groups.map(g=>g.date)'),[TODAY,'2026-12-29','2027-01-01','2027-01-03']);
 assert.equal(c.run('majorPreparation(state.exams[0]).missing.length'),0);
});

test('buffer is used only when earlier dates have no available blocks, starting at H−6',()=>{
 const w=majorFixture();w.dailyTopicLimit=1;
 const early=['2026-12-27','2026-12-28','2026-12-29','2026-12-30','2026-12-31','2027-01-01','2027-01-02','2027-01-03'];
 w.extraSessions=early.map((d,i)=>extra('reserved'+i,25,d));
 const c=setup(w);
 assert.deepEqual(c.json('majorPreparation(state.exams[0]).groups.map(g=>g.date)'),['2027-01-04','2027-01-05']);
 assert.equal(c.run('majorPreparation(state.exams[0]).status'),'Plan fits');
});

test('a smaller block in the early window takes precedence over a full batch in the buffer',()=>{
 const w=majorFixture();w.timeBudgetEnabled=true;w.dailyLimit=80;w.dailyTopicLimit=1;
 const early=['2026-12-27','2026-12-28','2026-12-29','2026-12-30','2026-12-31','2027-01-01','2027-01-02','2027-01-03'];
 for(const d of early)w.dayOverrides[d]={slots:1,minutes:25,timeBudgetEnabled:true};
 const c=setup(w);
 assert.equal(c.run('majorPreparation(state.exams[0]).groups.length'),4);
 assert.equal(c.run('majorPreparation(state.exams[0]).groups.every(g=>g.date<=prepPreferredEnd(state.exams[0])&&g.minutes===25)'),true);
 assert.equal(c.run('majorPreparation(state.exams[0]).missing.length'),0);
});

test('custom preparation periods use a proportional buffer and short windows stay valid',()=>{
 const w=majorFixture();w.exams[0].prepDays=10;
 const c=setup(w);
 assert.equal(c.run('prepStart(state.exams[0])'),'2026-12-31');
 assert.equal(c.run('prepPreferredEnd(state.exams[0])'),'2027-01-05');
 assert.deepEqual(c.json('majorPreparation(state.exams[0]).groups.map(g=>g.date)'),['2026-12-31','2027-01-05']);
 c.run('state.exams[0].prepDays=3;render()');
 assert.equal(c.run('prepStart(state.exams[0])'),'2027-01-07');
 assert.equal(c.run('prepPreferredEnd(state.exams[0])'),'2027-01-07');
 assert.deepEqual(c.json('majorPreparation(state.exams[0]).groups.map(g=>g.date)'),['2027-01-07','2027-01-07']);
});

test('when opening after H−7, remaining work can still fit into the buffer',()=>{
 const w=majorFixture();w.dailyTopicLimit=1;
 const c=setup(w);c.run('today="2027-01-05";render()');
 assert.deepEqual(c.json('majorPreparation(state.exams[0]).groups.map(g=>g.date)'),['2027-01-05','2027-01-06']);
 assert.equal(c.run('majorPreparation(state.exams[0]).status'),'Plan fits');
 c.run('today="2027-01-08";render()');
 assert.equal(c.run('majorPreparation(state.exams[0]).status'),'Preparation window ended');
 assert.equal(c.run('majorPreparation(state.exams[0]).missing.length'),4);
});

test('exam status wording is clearer without changing internal status or dates',()=>{
 const c=setup();
 assert.deepEqual(c.json('examPrepItems(state.exams[0]).map(x=>[x.date,prepStatus(x)])'),[['2027-01-08','Reserved'],['2027-01-09','Reserved']]);
 c.run('goalModal("uts")');
 let html=c.els.get('#modal').innerHTML;
 assert.match(html,/Practice \(D−2\)/);
 assert.match(html,/Final review \(D−1\)/);
 assert.match(html,/>Scheduled<\/span>/);
 assert.doesNotMatch(html,/>Reserved<\/span>/);
 c.run('state.timeBudgetEnabled=true;state.dailyLimit=10;render();goalModal("uts")');
 assert.equal(c.run('prepStatus(examPrepItems(state.exams[0])[0])'),'Conflict');
 html=c.els.get('#modal').innerHTML;
 assert.match(html,/Over study limit/);
 assert.match(html,/Not enough study time/);
 assert.match(html,/not a predicted exam score/);
});

test('unknown exam topics stay unknown until the user saves their selection',()=>{
 const w=majorFixture();w.exams[0].scopeMode='unknown';
 const c=setup(w);
 assert.match(c.html(),/Exam topics not selected/);
 c.run('openAssessmentMapping("md")');
 assert.match(c.html(),/<h1>Select exam topics<\/h1>/);
 assert.match(c.html(),/Save exam topics/);
 assert.match(c.html(),/Not selected/);
 assert.equal(c.run('scopeMode(state.exams[0])'),'unknown');
 c.run('mapChange("uts","all");saveMapping()');
 assert.equal(c.run('scopeMode(state.exams[0])'),'all');
 assert.equal(c.run('examTopics(state.exams[0]).length'),4);
 assert.equal(c.run('state.history.length'),0);
});

test('quiz progress describes the last rating rather than exam mastery',()=>{
 const w=majorFixture();w.exams[0].kind='quiz';
 w.history=[{topic:'Modular Arithmetic',date:TODAY,rating:'good',minutes:25}];
 const c=setup(w);
 assert.match(c.html(),/1\/4 topics last rated Good\/Easy/);
 c.run('setPage("courses")');
 assert.match(c.html(),/1\/4 topics last rated Good\/Easy/);
 assert.match(c.html(),/Select exam topics/);
 assert.match(c.html(),/Import syllabus/);
});
