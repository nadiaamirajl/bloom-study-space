import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {calculateGpa,generatePlan,planCsv} from '../public/js/free-tools.mjs';
const read=path=>readFileSync(new URL('../public/'+path,import.meta.url),'utf8');
test('GPA uses credit weights, including a zero grade',()=>{
 const a=calculateGpa([{credits:3,grade:4},{credits:3,grade:3.7},{credits:2,grade:0}]);
 assert.equal(a.credits,8);assert.equal(a.count,3);assert.ok(Math.abs(a.gpa-2.8875)<1e-10);
 assert.equal(calculateGpa([{credits:3,grade:4},{credits:3,grade:3.7}]).gpa,3.85);
});
test('GPA omits blanks and invalid inputs while accepting custom points',()=>{
 const a=calculateGpa([{credits:4,grade:3.75},{credits:'',grade:4},{credits:2,grade:''},{credits:-1,grade:3},{credits:2,grade:4.1}]);
 assert.equal(a.gpa,3.75);assert.equal(a.invalid,2);assert.equal(a.credits,4);
 assert.equal(calculateGpa([]).gpa,null);
});
test('exam planner spreads topics without exceeding the daily capacity',()=>{
 for(let days=1;days<=30;days++){
  const exam=new Date(Date.UTC(2027,0,1+days)).toISOString().slice(0,10);
  for(let blocks=1;blocks<=6;blocks++){
   const plan=generatePlan({start:'2027-01-01',exam,topics:Array.from({length:100},(_,i)=>'Topic '+i),blocks,minutes:25});
   assert.equal(plan.scheduled,Math.min(100,Math.max(0,days-2)*blocks));
   assert.equal(plan.scheduled+plan.unscheduled.length,100);
   assert.equal(plan.days.filter(d=>d.type==='study').flatMap(d=>d.tasks).length,plan.scheduled);
   assert.ok(plan.days.every(d=>d.tasks.length<=blocks));
   assert.equal(plan.days.at(-1).date,exam);
   assert.equal(plan.days.at(-1).type,'exam');
   assert.equal(plan.days.at(-2).type,'final');
   assert.equal(plan.missingPractice,days===1);
   if(days>=2)assert.equal(plan.days.at(-3).type,'practice');
   assert.equal(plan.minutes,(plan.scheduled+(days>=2?2:1))*25);
  }
 }
});
test('planner handles actual dates including leap day, insufficient time and invalid dates',()=>{
 const base={start:'2028-02-27',exam:'2028-03-02',topics:['First','Second','Third'],blocks:1,minutes:30};
 const p=generatePlan(base);
 assert.equal(p.scheduled,2);assert.deepEqual(p.unscheduled,['Third']);
 assert.deepEqual(p.days.map(d=>d.date),['2028-02-27','2028-02-28','2028-02-29','2028-03-01','2028-03-02']);
 for(const bad of [{exam:base.start},{start:'2028-02-30'},{blocks:0},{minutes:121},{topics:[]}])assert.throws(()=>generatePlan({...base,...bad}));
});
test('CSV escapes embedded quotes and mitigates spreadsheet formula injection',()=>{
 const plan=generatePlan({start:'2027-01-01',exam:'2027-01-05',topics:['=1+1','Topic "A", B'],blocks:2,minutes:25});
 const csv=planCsv(plan,'@exam');assert.match(csv,/"'@exam"/);assert.match(csv,/"'=1\+1"/);assert.match(csv,/"Topic ""A"", B"/);
});
test('both tools have distinct public metadata, real landing links and static help text',()=>{
 const landing=read('landing.html');
 assert.ok(landing.indexOf('id="features"')<landing.indexOf('id="free-tools"'));
 assert.ok(landing.indexOf('id="free-tools"')<landing.indexOf('id="guide"'));
 for(const slug of ['gpa-calculator','exam-study-planner']){
  const html=read(slug+'.html'),url='https://bloom-study-space.vercel.app/'+slug;
  assert.ok(landing.includes('href="/'+slug+'"'));
  assert.ok(html.includes('<link rel="canonical" href="'+url+'">'));
  assert.match(html,/<meta name="description"/);assert.match(html,/<h1>/);
  assert.match(html,/Load example/);assert.match(html,/\/js\/study-tools.js/);
  assert.doesNotMatch(html,/noindex|landing-demo-loader/);
  const schema=JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);
  assert.equal(schema['@graph'][1].isAccessibleForFree,true);
  assert.equal(schema['@graph'][1].url,url);
 }
});
