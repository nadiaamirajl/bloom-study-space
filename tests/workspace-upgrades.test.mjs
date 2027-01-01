import {readFileSync} from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
// Exercise the existing workspace logic plus preview additions without a browser renderer.
const elements=new Map(),listeners={};
let media={matches:false,addEventListener(){}};
const elem=()=>{let classes=new Set();return {innerHTML:'',outerHTML:'',textContent:'',dataset:{},style:{},classList:{add:n=>classes.add(n),remove:n=>classes.delete(n),contains:n=>classes.has(n),toggle(n,v){v?classes.add(n):classes.delete(n)}},addEventListener(){},setAttribute(){},removeAttribute(){},querySelectorAll(){return []},querySelector(){return null},matches(){return false},getClientRects(){return [{}]},focus(){},insertAdjacentHTML(_,s){this.innerHTML+=s;}}};
const doc={querySelector(sel){if(!elements.has(sel))elements.set(sel,elem());return elements.get(sel)},getElementById(sel){return this.querySelector('#'+sel)},querySelectorAll(){return []},addEventListener(k,fn){(listeners[k]??=[]).push(fn)},documentElement:elem()};
const context=vm.createContext({document:doc,window:{addEventListener(){},matchMedia:()=>media},setTimeout:()=>0,setInterval:()=>0,clearTimeout(){},console,Date,Math,confirm:()=>true});
const storage=new Map();context.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)};
const names=['01-state-scheduler','02-workspace-ui','03-garden','04-calendar-filters','04-dashboard-calendar','05-study-actions','06-grades-import','07-bootstrap','08-workspace-upgrades','09-ux-refinements'];
for(const name of names){
 let code=readFileSync(new URL('../public/js/'+name+'.js',import.meta.url),'utf8');
 if(name==='08-workspace-upgrades')code=code.replace(/\}\)\(\);\s*$/, "globalThis.test={gpaProjection,estimateCourse,readiness,gpaSummaryHTML,projectionText,readinessHTML,initDraft,getDraftPlan,applyDraft,plannerHTML,resultHTML,previewScale,gradePrefs,storeGradePrefs,historyGpa,graduationPlan,cumulativeRows,requiredGpaText,block:d=>examDraft.blocked.add(d),getDraft:()=>examDraft,configureGradeDisclosures,gradeDisclosureSet,courseDisclosureSet,ogCourses,assessmentView,filterAssessmentGroups,assessmentGoalsHTML,assessmentGoalResults,assessmentGoalCount,bindAssessmentGoals,assessmentTabsHTML,bindAssessmentTabs};\n})();");
 if(name==='09-ux-refinements')code=code.replace(/\}\)\(\);\s*$/, "globalThis.ux={reviewExplanation,explanationHTML,replanExplanation,guideData,helpHTML,openHelp,journeySteps,tipsFor,shouldShowTip,getTip,overviewHint,hintHTML,setLast:(p,key,visible)=>{lastVisit={prefs:p,key,visible}}};\n})();");
 vm.runInContext(code,context,{filename:name});
}
assert.equal(vm.runInContext('sampleContext===null',context),true);
const beforeDemo=vm.runInContext('JSON.stringify(state)',context);vm.runInContext('startWelcomeDemo()',context);
const run=s=>vm.runInContext(s,context);
assert.equal(run("sampleContext!==null"),true);
assert.equal(run('JSON.stringify(sampleContext.state)'),beforeDemo);
assert.equal(run("gradeComponentsOf(state,'md').length"),3);
assert.equal(run("gradeMath(gradeComponentsOf(state,'md'),85,100).average"),84);
assert.equal(run("gradeMath(gradeComponentsOf(state,'md'),85,100).needed"),86);
assert.equal(run("test.estimateCourse(course('md')).point"),3.5);
assert.equal(run("test.gpaProjection().current.credits"),6);
assert.equal(run("test.gpaProjection().credits"),13);
assert.equal(run("test.gpaProjection().all"),16);
assert.match(run("test.gpaSummaryHTML()"),/Confirmed GPA[\s\S]*Projected GPA[\s\S]*Target GPA/);
const before=run("JSON.stringify(state)");run("test.initDraft(state.exams.find(e=>e.id==='e3'))");
const plan=run("test.getDraftPlan(state.exams.find(e=>e.id==='e3'))");
assert.equal(plan.major,true);assert.ok(plan.rows.some(x=>x.kind==='practice'));assert.ok(plan.rows.some(x=>x.kind==='final'));assert.equal(run("JSON.stringify(state)"),before);
run("test.block(addDays(state.exams.find(e=>e.id==='e3').date,-2))");
const blocked=run("test.getDraftPlan(state.exams.find(e=>e.id==='e3'))");assert.equal(blocked.rows.find(r=>r.kind==='practice').status,'Conflict');assert.equal(run("JSON.stringify(state)"),before);
assert.match(run("test.resultHTML(test.getDraftPlan(state.exams.find(e=>e.id==='e3')))"),/required preparation session/);
assert.match(run("test.plannerHTML(state.exams.find(e=>e.id==='e3'))"),/Confidence[\s\S]*Difficulty[\s\S]*Unavailable dates/);
run("test.applyDraft(state,test.getDraft());save()");
assert.equal(run("dayLimits(addDays(state.exams.find(e=>e.id==='e3').date,-2)).slots"),0);
assert.equal(run("state.history.length"),JSON.parse(before).history.length);
assert.match(run("test.readinessHTML(state.exams.find(e=>e.id==='e2'))"),/Exam readiness/);
console.log('PASS: sample startup, grade calculations, projection coverage, actual scheduler draft isolation, fixed-day conflicts and applying preferences without changing review history.');

// Cumulative planner: weighted transcript, editable history, target feasibility, no credits left.
const checkNear=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-9,actual+' != '+expected);
const example=run("test.graduationPlan({history:[{credits:'20',gpa:'3.50'},{credits:'22',gpa:'3.74'},{credits:'18',gpa:'3.80'}],termCredits:'20',termGpa:'3.80',gradCredits:'144',cumulativeTarget:'3.70',futureGpa:'3.80'})");
checkNear(example.h.gpa,(70+82.28+68.4)/60);
checkNear(example.after,(70+82.28+68.4+76)/80);
assert.equal(example.remaining,64);
checkNear(example.required,(3.70*144-(70+82.28+68.4+76))/64);
checkNear(example.estimated,(70+82.28+68.4+76+64*3.8)/144);
checkNear(run("test.graduationPlan({history:[],termCredits:'0',termGpa:'',gradCredits:'144',cumulativeTarget:'3.70',futureGpa:'3.80'}).required"),3.7);
assert.equal(run("test.graduationPlan({history:[{credits:'20',gpa:'0'}],termCredits:'0',termGpa:'',gradCredits:'20',cumulativeTarget:'3.50',futureGpa:'4'}).estimated"),0);
assert.ok(run("test.graduationPlan({history:[{credits:'120',gpa:'2.50'}],termCredits:'0',termGpa:'',gradCredits:'144',cumulativeTarget:'3.50',futureGpa:'4'}).required")>4);
assert.equal(run("test.graduationPlan({history:[{credits:'20',gpa:''}],termCredits:'0',termGpa:'',gradCredits:'144',cumulativeTarget:'3.50',futureGpa:'4'}).after"),null);
assert.equal(run("test.graduationPlan({history:[{credits:'20',gpa:'3.50'}],termCredits:'0',termGpa:'',gradCredits:'19',cumulativeTarget:'3.50',futureGpa:'4'}).remaining"),null);
assert.match(run("test.cumulativeRows([{name:'Semester 1',credits:'20',gpa:'3.5'}])"),/data-history-remove="0"/);
assert.equal(run("test.requiredGpaText(3.701)"),'3.71');
assert.equal(run("test.gradePrefs().history.length"),2);
console.log('PASS: weighted semester history and running CGPA, graduation forecast, required future average, impossible targets, no future credits, invalid inputs, and upward rounding for target GPA.');

// UX refinements: guide coverage, contextual scheduling facts, non-mutating explanations and one-time tips.
assert.equal(run("typeof ux"),'object');
assert.equal(run("page"),'dashboard');
assert.match(run("ux.helpHTML('grades')"),/Getting started[\s\S]*Spaced repetition &amp; review[\s\S]*Projected GPA[\s\S]*Cumulative GPA planner/);
assert.match(run("ux.helpHTML('grades')"),/bux-guide-section" open><summary>[\s\S]*Grades &amp; GPA/);
assert.match(run("ux.helpHTML('start')"),/bux-get-started" open/);
assert.equal(run("ux.journeySteps().length"),5);
assert.match(run("ux.hintHTML({key:'calendar',text:'Test'},'calendar')"),/data-bux-help="calendar"[\s\S]*data-bux-dismiss="calendar"/);
const stateBeforeUX=run("JSON.stringify(state)");
const sampleReason=run("actualDue().map(t=>({id:t.id,r:ux.reviewExplanation(t),html:ux.explanationHTML(t)}))");
assert.ok(sampleReason.length>0);
assert.ok(sampleReason.some(x=>x.r.scheduled&&x.r.scheduled>x.r.recommended));
for(const x of sampleReason){assert.ok(x.r.notes.length);assert.match(x.html,/Recommended[\s\S]*Scheduled/);}
assert.equal(run("JSON.stringify(state)"),stateBeforeUX);
assert.equal(run("ux.reviewExplanation({learned:null}).kind"),'unlearned');
assert.match(run("ux.reviewExplanation({learned:null}).notes[0]"),/Record first learning/);
assert.equal(run("(()=>{const p=ux.tipsFor({});return ux.shouldShowTip(p,'grades')&&!ux.shouldShowTip(p,'grades');})()"),true);
assert.equal(run("(()=>{const p=ux.tipsFor({});ux.shouldShowTip(p,'calendar');ux.setLast(p,'calendar',true);return ux.shouldShowTip(p,'calendar');})()"),true);
assert.equal(run("(()=>{const p=ux.tipsFor({});ux.shouldShowTip(p,'grades');p.hidden.add('grades');return ux.shouldShowTip(p,'grades');})()"),false);
assert.equal(run("JSON.stringify(state)"),stateBeforeUX);
run("ux.openHelp('grades')");
assert.match(run("document.getElementById('modal').innerHTML"),/Help &amp; guide[\s\S]*Confirmed GPA/);
assert.equal(run("JSON.stringify(state)"),stateBeforeUX);
console.log('PASS: full contextual help, getting started steps, one-time hints, live scheduler reasons, and no study-state changes from explanations.');

// Calendar display filters: exercise the actual original renderer and scheduler with sample & synthetic events.
run("closeModal(); setPage('calendar'); bcalReset()");
assert.match(run("document.getElementById('view').innerHTML"),/id="bcal-course"[\s\S]*All courses[\s\S]*id="bcal-activity"[\s\S]*All activities/);
assert.doesNotMatch(run("bcalFilterHTML()"),/id="bcal-assessment"|data-bcal-reset/);
assert.equal(run("bcalSet('assessment','quiz')"),false);
run("globalThis.bcalOriginal=copy(state);globalThis.bcalTestDay=addDays(today,42);selectedDate=bcalTestDay;calendarMonth=parse(selectedDate)");
run(`state.exams.push(
 ...['midterm','final','other','quiz'].map((kind,i)=>({id:'filter-exam-'+i,course:'ddp',name:'ZZ-OTHER-'+i,kind,date:bcalTestDay,scopeMode:'unknown',scope:[]})),
 {id:'filter-quiz-target',course:'md',name:'ZZ-QUIZ-TARGET',kind:'quiz',date:bcalTestDay,scopeMode:'unknown',scope:[]},
 {id:'filter-midterm-target',course:'md',name:'ZZ-MIDTERM-TARGET',kind:'midterm',date:bcalTestDay,scopeMode:'unknown',scope:[]},
 {id:'filter-final-target',course:'md',name:'ZZ-FINAL-TARGET',kind:'final',date:bcalTestDay,scopeMode:'unknown',scope:[]},
 {id:'filter-other-target',course:'md',name:'ZZ-TYPE-OTHER',kind:'other',date:bcalTestDay,scopeMode:'unknown',scope:[]});
 state.deadlines.push({id:'filter-deadline',course:'md',title:'ZZ-DEADLINE-TARGET',kind:'assignment',date:bcalTestDay,done:false});
 state.deadlines.push({id:'filter-deadline-done',course:'md',title:'ZZ-DEADLINE-DONE',kind:'assignment',date:bcalTestDay,done:true});
 state.extraSessions.push({id:'filter-extra',course:'md',title:'ZZ-EXTRA-TARGET',date:bcalTestDay,minutes:20,done:false});
 state.extraSessions.push({id:'filter-extra-general',course:'',title:'ZZ-EXTRA-GENERAL',date:bcalTestDay,minutes:10,done:false});
 state.topics.find(t=>t.course==='md').classDate=bcalTestDay;
 normalizeNew(state);planCache=null;`);
const calStateBefore=run("JSON.stringify(state)"),planBefore=run("JSON.stringify(plan())");
const fullCalendar=run("render();document.getElementById('view').innerHTML");
const monthGrid=s=>s.split('id="calendarGrid">')[1].split('</section>')[0];
const targetDate=run('bcalTestDay');
const selectedCell=s=>monthGrid(s).split('data-cal-drop="'+targetDate+'">')[1].split('<div class="cal-cell ')[0];
const loadBadges=s=>Array.from(monthGrid(s).matchAll(/class="cal-load[^"]*" title="([^"]+)"/g),m=>m[1]);
assert.doesNotMatch(selectedCell(fullCalendar),/ZZ-QUIZ-TARGET/); // target initially beyond the four visible month events
assert.equal(run("bcalDayView(bcalTestDay).visible"),run("events(bcalTestDay).length"));
assert.equal(run("bcalSet('course','course:md')"),true);
assert.equal(run("bcalSet('activity','assessments')"),true);
assert.match(run("bcalFilterHTML()"),/id="bcal-assessment"[\s\S]*All assessments[\s\S]*Midterm \(UTS\)[\s\S]*Final exam \(UAS\)/);
assert.equal(run("bcalSet('assessment','quiz')"),true);
const filteredCal=run("render();document.getElementById('view').innerHTML");
assert.match(selectedCell(filteredCal),/ZZ-QUIZ-TARGET/); // filter before truncation, not after rendering
assert.match(filteredCal,/ZZ-QUIZ-TARGET/);
assert.doesNotMatch(filteredCal,/ZZ-OTHER-|ZZ-MIDTERM-TARGET|ZZ-FINAL-TARGET|ZZ-TYPE-OTHER|ZZ-DEADLINE-TARGET|ZZ-EXTRA-TARGET/);
assert.equal(run("bcalDayView(bcalTestDay).exams.length"),1);
assert.equal(run("bcalDayView(bcalTestDay).visible"),1);
assert.match(filteredCal,/Showing 1 of \d+ activities/);
assert.deepEqual(loadBadges(filteredCal),loadBadges(fullCalendar)); // all courses remain in the capacity numbers
assert.equal(run("JSON.stringify(plan())"),planBefore);
assert.equal(run("JSON.stringify(state)"),calStateBefore);
assert.match(run("mobileCalendarWeek()"),/matching activities/);
for(const [kind,title] of [['midterm','ZZ-MIDTERM-TARGET'],['final','ZZ-FINAL-TARGET'],['other','ZZ-TYPE-OTHER']]){
 run("bcalSet('assessment',"+JSON.stringify(kind)+")");
 assert.equal(run("bcalDayView(bcalTestDay).exams[0].name"),title);
}
run("bcalSet('activity','deadlines')");
assert.equal(run("bcalPrefs().assessment"),'all');
assert.doesNotMatch(run("bcalFilterHTML()"),/id="bcal-assessment"/);
assert.equal(run("bcalDayView(bcalTestDay).deadlines.length"),2);
assert.equal(run("bcalDayView(bcalTestDay).visible"),2);
assert.match(run("render();document.getElementById('view').innerHTML"),/ZZ-DEADLINE-TARGET[\s\S]*ZZ-DEADLINE-DONE|ZZ-DEADLINE-DONE[\s\S]*ZZ-DEADLINE-TARGET/);
run("bcalSet('activity','extra')");
assert.equal(run("bcalDayView(bcalTestDay).extras.length"),1);
assert.match(run("bcalFilterHTML()"),/General study/);
run("bcalSet('course','general')");
assert.equal(run("bcalDayView(bcalTestDay).extras[0].title"),'ZZ-EXTRA-GENERAL');
run("bcalSet('course','course:md');bcalSet('activity','classes')");
assert.equal(run("bcalDayView(bcalTestDay).classes.length"),1);
assert.equal(run("bcalStudyMarker(bcalVisibleEvents(events(bcalTestDay)))"),true);
run("bcalSet('course','course:ddak')");
assert.match(run("render();document.getElementById('view').innerHTML"),/No activities match these filters for this date/);
assert.equal(run("JSON.stringify(plan())"),planBefore);
assert.equal(run("JSON.stringify(state)"),calStateBefore);
run("bcalReset();render()");
assert.equal(run("bcalPrefs().activity"),'all');
assert.equal(run("bcalPrefs().course"),'all');
assert.equal(run("bcalDayView(bcalTestDay).visible"),run("events(bcalTestDay).length"));
assert.equal(run("document.getElementById('view').innerHTML"),fullCalendar);
assert.equal(run("JSON.stringify(state)"),calStateBefore);

// Completed prep and reviews have distinct display metadata; they retain the same 'done' visual treatment.
const histDay=run("state.history[0]?.date||null");
if(histDay)assert.equal(run("bcalVisibleEvents(events("+JSON.stringify(histDay)+"),{course:'all',activity:'reviews',assessment:'all'}).every(e=>bcalActivity(e)==='reviews')"),true);
assert.equal(run("bcalActivity({type:'done',calendarActivity:'preparation'})"),'preparation');
assert.equal(run("bcalActivity({type:'done'})"),'reviews');
// Simulate select change & Reset using the actual handlers, then ensure preferred state is independent of workspace data.
const selectHandler=listeners.change.find(fn=>fn.toString().includes('bcalField'));
assert.ok(selectHandler);
selectHandler({target:{dataset:{bcalField:'course'},value:'course:md'}});
assert.equal(run("bcalPrefs().course"),'course:md');
const resetHandler=listeners.click.find(fn=>fn.toString().includes('data-bcal-reset'));
assert.ok(resetHandler);
resetHandler({target:{closest:()=>({})}});
assert.equal(run("bcalPrefs().course"),'all');
assert.equal(run("JSON.stringify(state)"),calStateBefore);
console.log('PASS: course/activity/subtype filters, pre-truncation month results, day details, mobile markers, completed activities, general study, empty matches, reset, event handlers, unchanged capacity and unchanged scheduler/state.');

run('leaveSample();');assert.equal(run('sampleContext===null'),true);assert.equal(run('JSON.stringify(state)'),beforeDemo);
run('state.entryPending=false; state.setupMode="personal"; test.gradePrefs().target=3.92; test.storeGradePrefs();');
assert.equal(run('state.bloomGradePlanner.target'),3.92);
run('state=copy(state)');assert.equal(run('test.gradePrefs().target'),3.92);
console.log('PASS: personal grade preferences survive state reload; example data is isolated.');


// Grade disclosure contract: exercise the installed DOM decorator with a
// minimal tree that preserves element identities, children and event handlers.
function gradeElement(className=''){
 const attrs=new Map(),classes=new Set(className.split(' ').filter(Boolean));
 const el={className,children:[],parent:null,hidden:false,textContent:'',innerHTML:'',dataset:{},id:'',
  classList:{add:n=>classes.add(n),contains:n=>classes.has(n)},
  setAttribute:(n,v)=>attrs.set(n,String(v)),getAttribute:n=>attrs.get(n)??null,
  append(...nodes){for(const node of nodes){if(node.parent)node.parent.children.splice(node.parent.children.indexOf(node),1);node.parent=this;this.children.push(node);}},
  querySelectorAll(selector){const result=[];const match=node=>selector.startsWith('.')?node.className.split(' ').includes(selector.slice(1)):selector==='[data-grade-edit]'&&!!node.dataset.gradeEdit;for(const child of this.children){if(match(child))result.push(child);result.push(...child.querySelectorAll(selector));}return result;},
  querySelector(selector){return this.querySelectorAll(selector)[0]??null;}
 };
 return el;
}
function disclosureFixture(){
 const root=gradeElement(),filter=gradeElement('filter-row');root.append(filter);
 const courses=[{id:'one',code:'ONE'},{id:'two',code:'TWO'},{id:'empty',code:'EMPTY'}];
 function courseCard(c,hasGrades){
  const card=gradeElement('grade-card'),head=gradeElement('panel-head'),title=gradeElement('heading'),edit=gradeElement('btn');edit.dataset.gradeEdit=c.id;head.append(title,edit);card.append(head);
  if(!hasGrades){const empty=gradeElement('empty');card.append(empty);return {card,head,edit,empty};}
  const summary=gradeElement('g-summary'),controls=gradeElement('grade-controls'),input=gradeElement('input'),table=gradeElement('grade-desktop-scroll'),mobile=gradeElement('mobile-grade-items'),help=gradeElement('grade-help'),foot=gradeElement('grade-foot'),sim=gradeElement('bpx-simulator');
  input.value='83';controls.append(input);card.append(summary,controls,mobile,table,help,foot,sim);
  return {card,head,edit,summary,controls,input,table,mobile,help,foot,sim};
 }
 const cards=courses.map((c,i)=>courseCard(c,i<2));root.append(...cards.map(c=>c.card));return {root,filter,courses,cards};
}
doc.createElement=()=>gradeElement();
const fixture=disclosureFixture();context.gradeFixture=fixture;
run("gradeFilter='all'; test.configureGradeDisclosures(gradeFixture.root,gradeFixture.courses)");
const [one,two,empty]=fixture.cards,bulk=fixture.filter.querySelector('.bpx-grade-bulk');
const body=one.card.querySelector('.bpx-grade-detail'),toggle=one.card.querySelector('.bpx-grade-toggle');
assert.equal(body.hidden,false);assert.equal(toggle.getAttribute('aria-expanded'),'true');assert.match(toggle.innerHTML,/Hide grade details/);
assert.equal(toggle.getAttribute('aria-controls'),body.id);
assert.equal(one.summary.parent,one.card);assert.equal(one.head.parent,one.card);
for(const el of [one.controls,one.mobile,one.table,one.help,one.foot,one.sim])assert.equal(el.parent,body);
assert.equal(one.edit.parent.parent,body);assert.equal(one.input.value,'83');
assert.equal(empty.edit.parent,empty.head);assert.equal(empty.card.querySelector('.bpx-grade-toggle'),null);
assert.equal(two.card.querySelector('.bpx-grade-detail').hidden,true);
const savedBeforeDisclosure=run('JSON.stringify(state)');const storageBeforeDisclosure=JSON.stringify([...storage]);
toggle.onclick();assert.equal(body.hidden,true);assert.equal(toggle.getAttribute('aria-expanded'),'false');assert.match(toggle.getAttribute('aria-label'),/Show grade details for ONE/);
const allClosed=disclosureFixture();context.gradeFixture=allClosed;
run('test.configureGradeDisclosures(gradeFixture.root,gradeFixture.courses)');
assert.equal(allClosed.cards[0].card.querySelector('.bpx-grade-detail').hidden,true);
assert.equal(allClosed.cards[1].card.querySelector('.bpx-grade-detail').hidden,true);
assert.equal(two.card.querySelector('.bpx-grade-detail').hidden,true);
assert.equal(bulk.textContent,'Expand all');bulk.onclick();
assert.equal(body.hidden,false);assert.equal(two.card.querySelector('.bpx-grade-detail').hidden,false);assert.equal(bulk.textContent,'Collapse all');
bulk.onclick();assert.equal(body.hidden,true);assert.equal(two.card.querySelector('.bpx-grade-detail').hidden,true);assert.equal(bulk.textContent,'Expand all');
toggle.onclick();const rerendered=disclosureFixture();context.gradeFixture=rerendered;
run('test.configureGradeDisclosures(gradeFixture.root,gradeFixture.courses)');
assert.equal(rerendered.cards[0].card.querySelector('.bpx-grade-detail').hidden,false);
assert.equal(rerendered.cards[1].card.querySelector('.bpx-grade-detail').hidden,true);
const individual=disclosureFixture();context.gradeFixture=individual;
run("gradeFilter='one'; test.configureGradeDisclosures(gradeFixture.root,gradeFixture.courses)");
assert.equal(individual.root.querySelector('.bpx-grade-toggle'),null);assert.equal(individual.cards[0].controls.parent,individual.cards[0].card);
assert.equal(individual.cards[0].sim.parent,individual.cards[0].card);assert.equal(individual.filter.querySelector('.bpx-grade-bulk'),null);
assert.equal(run('JSON.stringify(state)'),savedBeforeDisclosure);assert.equal(JSON.stringify([...storage]),storageBeforeDisclosure);
const nextSemester=disclosureFixture();context.gradeFixture=nextSemester;
run("state=copy(state); gradeFilter='all'; test.configureGradeDisclosures(gradeFixture.root,gradeFixture.courses)");
assert.equal(nextSemester.cards[0].card.querySelector('.bpx-grade-detail').hidden,false);
assert.equal(nextSemester.cards[1].card.querySelector('.bpx-grade-detail').hidden,true);
assert.match(readFileSync(new URL('../public/css/study-upgrades.css',import.meta.url),'utf8'),/\[data-page="grades"\] .bpx-grade-detail\[hidden\]\{display:none!important\}/);
console.log('PASS: collapsed all-course summaries, accessible independent and bulk controls, detail identity, individual course unchanged, open-state rerenders, empty courses, workspace isolation and no saved-data edits.');


// R19: exercise the real workspace page renderers, filter list and handlers.
run('startWelcomeDemo();filter="all";state.deadlines.push({id:"r19-due",course:"ddp",title:"R19 deadline",kind:"assignment",date:today,done:false});state.exams.push({id:"r19-past",course:"md",name:"R19 Past Quiz",kind:"quiz",date:addDays(today,-12),scope:[]},{id:"r19-urgent",course:"ddp",name:"R19 Urgent Quiz",kind:"quiz",date:addDays(today,1),scope:[]},{id:"r19-upcoming",course:"md",name:"R19 Upcoming Final",kind:"final",date:addDays(today,30),scope:[]});planCache=null;');
const r19Before=run('JSON.stringify(state)'),r19Storage=JSON.stringify([...storage]);
const compactCourses=run("courses();$('#view').innerHTML");
assert.equal((compactCourses.match(/class="bpx-course-details"/g)||[]).length,run('state.courses.filter(c=>state.topics.some(t=>t.course===c.id)).length'));
assert.equal((compactCourses.match(/data-bpx-course-details="[^"]+" data-topic-count="\d+" open/g)||[]).length,1);
assert.match(compactCourses,/Next assessment/);assert.match(compactCourses,/deadline due or overdue/);
assert.match(compactCourses,/data-edit-deadline="r19-due"/);
assert.match(compactCourses,/data-add-topic="ddp"/);assert.match(compactCourses,/data-feature-edit="topics"/);assert.match(compactCourses,/data-feature-import="topics"/);assert.match(compactCourses,/data-add-exam="ddp"/);assert.match(compactCourses,/data-add-deadline="ddp"/);assert.match(compactCourses,/data-timeline=/);
const expanded=run("test.courseDisclosureSet(state).add('ddp');courses();$('#view').innerHTML");
assert.match(expanded,/data-bpx-course-details="ddp" data-topic-count="\d+" open/);
const single=run("filter='ddp';courses();$('#view').innerHTML");
assert.doesNotMatch(single,/class="bpx-course-details"/);assert.equal(single,run("test.ogCourses();$('#view').innerHTML"));
run("filter='all';state.courses.push({id:'r19-empty',code:'EMPTY',name:'Empty',color:'#719c79',pale:'#e3efdf'});");
const extra=run("courses();$('#view').innerHTML");assert.match(extra,/data-add-topic="r19-empty"/);assert.doesNotMatch(extra,/data-bpx-course-details="r19-empty"/);
run("state.courses.pop();");
const all=run("test.assessmentGoalsHTML(state.exams)");
assert.match(all,/id="bpx-goal-course"/);assert.match(all,/id="bpx-goal-kind"/);assert.match(all,/Upcoming/);assert.match(all,/Past assessments \(/);
assert.doesNotMatch(all,/id="bpx-past-assessments" open/);
const grouped=run("test.filterAssessmentGroups(state.exams,{course:'md',kind:'final',past:false})");
assert.ok(grouped.upcoming.some(e=>e.id==='r19-upcoming'));assert.ok(grouped.upcoming.every(e=>e.course==='md'&&e.kind==='final'));assert.equal(grouped.past.length,0);assert.ok(grouped.attention.some(e=>e.id==='r19-urgent'));
const warning=run("test.assessmentGoalResults(state.exams,{course:'md',kind:'final',past:false})");
assert.match(warning,/R19 Urgent Quiz/);assert.match(warning,/attention outside this filter/);assert.match(warning,/data-bpx-show-all/);assert.match(warning,/R19 Upcoming Final/);assert.doesNotMatch(warning,/R19 Past Quiz/);
const history=run("test.assessmentGoalResults(state.exams,{course:'md',kind:'quiz',past:true})");assert.match(history,/id="bpx-past-assessments" open/);assert.match(history,/R19 Past Quiz/);
run("test.bindAssessmentGoals(state.exams);document.getElementById('bpx-goal-course').value='md';document.getElementById('bpx-goal-course').onchange();document.getElementById('bpx-goal-kind').value='final';document.getElementById('bpx-goal-kind').onchange();");
assert.equal(run('test.assessmentView(state).course'),'md');assert.equal(run('test.assessmentView(state).kind'),'final');
assert.match(run("document.getElementById('bpx-goal-results').innerHTML"),/R19 Upcoming Final/);assert.match(run("document.getElementById('bpx-goal-count').textContent"),/\d+ of \d+/);
const filteredPage=run("assessments();$('#view').innerHTML");
assert.match(run("document.getElementById('bpx-assessment-panel').innerHTML"),/Exam readiness/);assert.match(filteredPage,/Exam topics/);assert.match(filteredPage,/Deadlines/);assert.doesNotMatch(filteredPage,/R19 deadline/);
assert.match(filteredPage,/id="bpx-tab-assessments" role="tab" aria-selected="true"/);
assert.match(filteredPage,/bpx-tab-urgent/);
const deadlinePane=run("test.assessmentView(state).tab='deadlines';assessments();$('#view').innerHTML");
assert.match(deadlinePane,/id="bpx-tab-deadlines" role="tab" aria-selected="true"/);
assert.match(deadlinePane,/R19 deadline/);assert.match(deadlinePane,/data-add-deadline/);assert.match(deadlinePane,/data-toggle-deadline/);
assert.doesNotMatch(deadlinePane,/Exam topics|Assessment goals|data-feature-import="exams"/);
const back=run("test.assessmentView(state).tab='assessments';assessments();$('#view').innerHTML");
assert.match(back,/Exam topics/);assert.match(back,/R19 Upcoming Final/);assert.doesNotMatch(back,/R19 deadline/);
assert.equal(run('test.assessmentView(state).kind'),'final');
assert.match(run("todayDeadlinesHTML()"),/data-assessment-tab="deadlines"/);
assert.equal(run("test.courseDisclosureSet(state).size")>0,true);
const closed=run("test.courseDisclosureSet(state).clear();courses();$('#view').innerHTML");
assert.doesNotMatch(closed,/data-bpx-course-details="[^"]+" data-topic-count="\d+" open/);
assert.match(closed,/Show course details/);
assert.equal(run('JSON.stringify(state)'),r19Before);assert.equal(JSON.stringify([...storage]),r19Storage);
// Exercise tab event handlers and source links through the real click router.
run("page='assessments'; test.bindAssessmentTabs(test.assessmentView(state)); document.getElementById('bpx-tab-deadlines').onclick()");
assert.equal(run('test.assessmentView(state).tab'),'deadlines');
assert.match(run("$('#view').innerHTML"),/R19 deadline/);
run("document.getElementById('bpx-tab-deadlines').onkeydown({key:'Home',preventDefault(){}})");
assert.equal(run('test.assessmentView(state).tab'),'assessments');
assert.match(run("$('#view').innerHTML"),/Exam topics/);
run("page='dashboard'; newClick({target:{closest:()=>({dataset:{page:'assessments',assessmentTab:'deadlines'}})}})");
assert.equal(run('page'),'assessments');assert.equal(run('test.assessmentView(state).tab'),'deadlines');
assert.match(run("$('#view').innerHTML"),/R19 deadline/);
run("state=copy(state);state.exams=[];test.assessmentView(state).tab='deadlines';assessments()");
assert.match(run("$('#view').innerHTML"),/R19 deadline/);
assert.doesNotMatch(run("$('#view').innerHTML"),/Assessment goals/);
run("test.assessmentView(state).tab='assessments';assessments()");
assert.match(run("$('#view').innerHTML"),/No assessments/);
assert.doesNotMatch(run("$('#view').innerHTML"),/R19 deadline/);
console.log('PASS: accessible Assessment/Deadlines tab switching by click and keyboard, direct links, urgent count, empty assessment state, course default disclosure and user-controlled re-collapse.');

run('state=copy(state);');assert.equal(run('test.assessmentView(state).course'),'all');assert.equal(run('test.assessmentView(state).past'),false);assert.equal(run('test.assessmentView(state).tab'),'assessments');assert.equal(run('test.courseDisclosureSet(state).size'),0);
console.log('PASS: Course overview collapses topics and course actions without hiding urgent deadline alerts; selected course is unchanged; assessment filters, chronological grouping, past disclosure, hidden-attention warning, deadlines/readiness and sample isolation.');

// Render the real contextual guide in Indonesian. Language is UI-only.
storage.set('bloom.ui.language.v1','id');
for(const name of ['bloom-copy-id','bloom-i18n'])vm.runInContext(readFileSync(new URL('../public/js/'+name+'.js',import.meta.url),'utf8'),context);
const beforeLocale=run('JSON.stringify(state)'),guideID=run("ux.helpHTML('start')");
assert.match(guideID,/Pelajari satu fitur dulu/);
assert.match(guideID,/Bagi bahan belajar menjadi materi kuliah/);
assert.match(guideID,/Rencanakan IPK dari beberapa semester/);
assert.doesNotMatch(guideID,/After a lecture|Choose exactly which topics|The weighted average|Guest progress stays/);
assert.equal(run('JSON.stringify(state)'),beforeLocale);
assert.match(run("ux.hintHTML({key:'courses',text:ux.guideData.courses.tip},'courses')"),/Mulai dengan satu mata kuliah dan satu materi/);
console.log('PASS: Indonesian guide and contextual hints render without changing study data.');
