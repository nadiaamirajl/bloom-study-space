import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const sources=['01-state-scheduler.js','06-grades-import.js'].map(file=>
 readFileSync(new URL('../public/js/'+file,import.meta.url),'utf8'));
const TODAY='2026-12-27';
const course=id=>({id,code:id,reviewRetention:'exam'});
const topic=(id,course,due=TODAY,mastery=2)=>({
 id,course,title:id,learned:'2026-12-01',due,interval:3,mastery,reviews:1,minutes:25
});
const exam=(id,course,date,scope)=>({id,course,date,scope,name:'Quiz 1'});
const fixture=()=>({
 courses:['MD2','PPSI','DDP2','ALIN'].map(course),
 topics:[
  topic('modular','MD2'),
  topic('systems','PPSI','2026-12-26'),
  topic('oop','DDP2')
 ],
 exams:[
  exam('md-quiz','MD2','2027-01-03',['modular']),
  exam('ppsi-quiz','PPSI','2027-01-06',['systems']),
  exam('ddp-quiz','DDP2','2027-01-13',['oop'])
 ],
 history:[],prepHistory:[],extraSessions:[],dayOverrides:{},dailyTopicLimit:2,
 dailyLimit:90,prepStudyMinutes:45,prepReviewMinutes:30,goalPlannerVersion:1
});
function setup(workspace=fixture()){
 const context=vm.createContext({
  document:{querySelector:()=>null},window:{},
  localStorage:{getItem:()=>null,setItem(){}},console,Date,Math
 });
 for(const source of sources)vm.runInContext(source,context);
 context.input=structuredClone(workspace);
 const run=code=>vm.runInContext(code,context);
 run(`today='${TODAY}';state=input;planCache=null;`);
 return {run,json:code=>JSON.parse(JSON.stringify(run(code)))};
}
const todayIds=ctx=>ctx.json('forDate(today).map(t=>t.id)');

test('mapped H-7 review (61) precedes H-10 review one day overdue (54)',()=>{
 const ctx=setup();
 assert.equal(ctx.run('priority(state.topics[0],today)'),61);
 assert.equal(ctx.run('priority(state.topics[1],today)'),54);
 assert.deepEqual(todayIds(ctx),['modular','systems']);
 assert.deepEqual(ctx.json('actualDue().map(t=>t.id)'),['modular','systems','oop']);
 assert.equal(ctx.run('scheduled(state.topics[2])'),'2026-12-28');
});

test('only confirmed topic mappings contribute exam urgency',()=>{
 const ws=fixture();
 ws.topics.push(topic('unrelated','MD2'),topic('unknown','ALIN'));
 ws.exams.push({...exam('unknown-scope','ALIN','2026-12-29',[]),scopeMode:'unknown'});
 const ctx=setup(ws);
 assert.equal(ctx.run('priority(state.topics[3],today)'),6);
 assert.equal(ctx.run('priority(state.topics[4],today)'),6);
 assert.equal(ctx.run('nextExam(state.topics[3])'),undefined);
});

test('a much older overdue review can outrank an approaching exam',()=>{
 const ws=fixture();
 ws.topics.push(topic('algebra','ALIN','2026-12-10'));
 const ctx=setup(ws);
 assert.equal(ctx.run('priority(state.topics[3],today)'),142);
 assert.equal(todayIds(ctx)[0],'algebra');
});

test('weaker mastery increases score and allocation does not mutate learning data',()=>{
 const ctx=setup();
 const before=ctx.run('JSON.stringify(state)');
 assert.equal(ctx.run('priority({...state.topics[0],mastery:0},today)-priority(state.topics[0],today)'),6);
 assert.equal(ctx.run('priority({...state.topics[0],mastery:undefined},today)'),67);
 assert.equal(ctx.run('priority({...state.topics[0],due:null},today)'),0);
 ctx.run('buildPlan()');
 assert.equal(ctx.run('JSON.stringify(state)'),before);
});

test('manual review reservations precede automatic priority',()=>{
 const ws=fixture();
 ws.topics[2].manualDate=TODAY;
 const ctx=setup(ws);
 assert.deepEqual(todayIds(ctx),['oop','modular']);
});

test('required exam prep and extra sessions reserve capacity before automatic reviews',()=>{
 const ws=fixture();
 ws.exams.push(exam('alin-quiz','ALIN','2026-12-29',[]));
 const ctx=setup(ws);
 assert.equal(ctx.run('prepPlanFor(today).booked[0].course'),'ALIN');
 assert.equal(ctx.run('prepPlanFor(today).slots'),1);
 assert.deepEqual(todayIds(ctx),['modular']);
 ws.extraSessions.push({id:'extra',course:'MD2',date:TODAY,minutes:20,done:false});
 const withExtra=setup(ws);
 assert.equal(withExtra.run('prepPlanFor(today).extras.length'),1);
 assert.deepEqual(todayIds(withExtra),[]);
});

test('required prep conflicts are not hidden by a regular review',()=>{
 const ws=fixture();
 ws.exams.push(exam('alin-quiz','ALIN','2026-12-29',[]),exam('ddp-other','DDP2','2026-12-29',[]));
 ws.dailyTopicLimit=1;
 const ctx=setup(ws);
 assert.equal(ctx.run('prepPlanFor(today).conflicts.length'),1);
 assert.deepEqual(todayIds(ctx),[]);
});

test('future review is not eligible early merely because it has a higher score',()=>{
 const ws=fixture();
 ws.topics[0].due='2026-12-28';
 const ctx=setup(ws);
 assert.ok(!todayIds(ctx).includes('modular'));
 assert.equal(ctx.run("Object.values(buildPlan().byDate).flat().filter(t=>t.id==='modular').length"),1);
});

test('H-3 assessment target remains unchanged by priority scoring',()=>{
 const ws=fixture();
 ws.topics[0].due='2027-01-20';
 const ctx=setup(ws);
 assert.equal(ctx.run('effectiveDue(state.topics[0])'),'2026-12-31');
 assert.equal(ctx.run('state.topics[0].due'),'2027-01-20');
 assert.ok(!todayIds(ctx).includes('modular'));
});

test('fresh sample semester presents MD2 before PPSI',()=>{
 const ctx=setup();
 ctx.run('state=makeSeed();planCache=null;');
 assert.deepEqual(todayIds(ctx),['md-0','ppsi-0']);
});
