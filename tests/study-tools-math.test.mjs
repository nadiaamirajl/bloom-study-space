import vm from 'node:vm';import fs from 'node:fs';import assert from 'node:assert/strict';
const code=fs.readFileSync(new URL('../public/js/study-tools.js',import.meta.url),'utf8');
const context=vm.createContext({Date,Intl,Math,Number,Set,Map});
vm.runInContext(code.replace("if(typeof document==='undefined')return;","globalThis.test={gradeMath,gpaMath,cumulativeMath,makePlan,csvCell,dateNum}; return;"),context);
const {gradeMath,gpaMath,cumulativeMath,makePlan,csvCell,dateNum}=context.test;
const rows=[{weight:'20',score:'90',scenario:'80'},{weight:'30',score:'80',scenario:'80'},{weight:'50',score:'',scenario:'80'}];
const grade=gradeMath(rows,85);assert.equal(grade.current,84);assert.ok(Math.abs(grade.required-86)<1e-8);assert.equal(grade.projected,82);
assert.equal(gradeMath([{weight:'100',score:'0',scenario:'80'}],85).current,0);assert.equal(gradeMath([{weight:'90',score:'',scenario:'80'}],85).projected,null);assert.equal(gradeMath(rows,100).required,116);
assert.equal(gradeMath([{weight:'100',score:'',scenario:'90'}],85).current,null);
const gpa=gpaMath([{credits:'3',grade:'4',type:'confirmed'},{credits:'3',grade:'3.7',type:'projected'},{credits:'3',grade:'',type:'projected'}]);assert.ok(Math.abs(gpa.gpa-3.85)<1e-8);assert.equal(gpa.confirmed,4);assert.equal(gpa.credit,6);
const cumulative=cumulativeMath(3.5,20,3.75,22,3.7);assert.ok(Math.abs(cumulative.projected-3.63095238095)<1e-8);assert.ok(Math.abs(cumulative.needed-3.881818181818)<1e-8);
const options={from:'2026-12-29',to:'2027-01-06',blocks:2,minutes:25,days:[0,1,2,3,4,5,6],blocked:new Set(['2027-01-01']),topics:[{name:'A',confidence:'struggling',difficulty:'high'},{name:'B',confidence:'confident',difficulty:'low'}]};
const schedule=makePlan(options);assert.equal(schedule.covered,2);assert.equal(schedule.totalBlocks,7);assert.ok(schedule.schedules.every(d=>d.sessions.length<=2));assert.ok(schedule.schedules.every(d=>d.date!==dateNum('2027-01-01')));assert.equal(schedule.schedules[0].sessions[0].name,'A · 1/4');assert.equal(schedule.schedules.at(-2).sessions[0].kind,'final');
const urgent=makePlan({...options,to:'2026-12-30'});assert.equal(urgent.covered,0);assert.equal(urgent.missingPrep,1);assert.equal(urgent.schedules.length,2);
assert.throws(()=>makePlan({...options,to:'2026-12-29'}));assert.throws(()=>makePlan({...options,days:[]}));assert.throws(()=>makePlan({...options,topics:[{...options.topics[0],name:''}]}));
for(let length=1;length<=45;length++)for(let blocks=1;blocks<=6;blocks++){
  const to=new Date(dateNum(options.from)+length*86400000).toISOString().slice(0,10);
  const p=makePlan({...options,to,blocks,topics:Array.from({length:30},(_,i)=>({name:'Topic '+i,confidence:'struggling',difficulty:'high'}))});
  assert.ok(p.schedules.every(d=>d.sessions.length<=blocks));assert.ok(p.schedules.every(d=>d.date<=dateNum(to)));assert.ok(p.schedules.every(d=>d.date!==dateNum('2027-01-01')||d.date===dateNum(to)));
  assert.equal(p.totalBlocks,p.schedules.flatMap(d=>d.sessions).filter(s=>s.kind!=='exam').length);
}
assert.equal(csvCell('=SUM(A1:A2)'),'"\'=SUM(A1:A2)"');
console.log('PASS: target grade, ungraded/zero scores, weighted GPA, cumulative GPA, priority scheduling, unavailable dates, capacity, fixed preparation, CSV');
