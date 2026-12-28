const vm=require('vm'),fs=require('fs'),assert=require('assert');

const els=new Map(),listeners={};
const element=()=>({innerHTML:'',textContent:'',dataset:{},style:{},classList:{add(){},remove(){},contains(){return false},toggle(){}},addEventListener(){},querySelectorAll(){return []},querySelector(){return element()},setAttribute(){},removeAttribute(){},focus(){}});
const doc={documentElement:element(),querySelector(s){if(!els.has(s))els.set(s,element());return els.get(s)},querySelectorAll(){return []},addEventListener(type,fn){(listeners[type]||=[]).push(fn)}};
const store=new Map();
const ctx={document:doc,window:{addEventListener(){}},localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},setTimeout:()=>0,setInterval:()=>0,clearTimeout(){},console,Date,Math,confirm:()=>true};
vm.createContext(ctx);for (const file of fs.readdirSync(require('path').join(__dirname,'../public/js')).filter(f=>/^0[1-7]-/.test(f)).sort()) vm.runInContext(fs.readFileSync(require('path').join(__dirname,'../public/js',file),'utf8'),ctx,{filename:file});
const r=s=>vm.runInContext(s,ctx);
const j=s=>JSON.parse(JSON.stringify(r(s)));
assert.equal(r('state.entryPending'),true);
assert.equal(els.get('#welcomeGate').hidden,false);
assert.equal(els.get('#workspaceApp').hidden,true);
r('startWelcomeDemo()');
assert.equal(els.get('#welcomeGate').hidden,true);
assert.equal(r('state.setupMode'),'demo');
assert(els.get('#nav').innerHTML.includes('My garden'));assert(els.get('#view').innerHTML.includes('miniGarden'));
const nav=els.get('#mobileNav').innerHTML;
assert(nav.includes('data-mobile-more'));assert(nav.includes('Today'));assert((nav.match(/<button/g)||[]).length===5);
assert(els.get('#nav').innerHTML.includes('Assessments'));
r('mobileMore()');assert(els.get('#modal').innerHTML.includes('data-mobile-destination="grades"'));assert(els.get('#modal').innerHTML.includes('data-mobile-destination="assessments"'));assert(els.get('#modal').innerHTML.includes('data-mobile-destination="settings"'));
r('setPage("calendar")');assert(els.get('#view').innerHTML.includes('id="mobileWeekGrid"'));assert(els.get('#view').innerHTML.includes('data-mobile-view="week"'));assert(els.get('#view').innerHTML.includes('id="calendarGrid"'));
r('globalThis.beforeDay=selectedDate;shiftCalendarWeek(1)');assert(r('selectedDate===addDays(beforeDay,7)'));
r('calendarDayClick(addDays(selectedDate,1))');assert(r('selectedDate===addDays(beforeDay,8)'));
r('mobileCalendarView="month";render()');assert(els.get('#view').innerHTML.includes('data-mobile-view="month"'));r('mobileCalendarView="week";render()');
r('globalThis.t=state.topics.find(x=>x.learned&&x.due);globalThis.oldSrs=JSON.stringify([t.due,t.interval]);globalThis.slot=Array.from({length:30},(_,i)=>addDays(today,i)).find(d=>checkCalendarMove(t,d).ok&&scheduled(t)!==d);');assert(r('slot'));
r('startCalendarMove(t.id);calendarDayClick(slot)');assert(r('scheduled(t)===slot'));assert(r('JSON.stringify([t.due,t.interval])===oldSrs'));
r('undoCalendarMove()');assert(r('JSON.stringify([t.due,t.interval])===oldSrs'));
r('openAssessmentMapping("ddp")');assert(els.get('#view').innerHTML.includes('id="mobileExamSelect"'));assert(els.get('#view').innerHTML.includes('class="map-table"'));r('mobileMappingExam=mappingDraft.at(-1).id;render()');assert(els.get('#view').innerHTML.includes('value="'+r('mobileMappingExam')+'" selected'));
r('globalThis.mid=mappingDraft[0].id;mapChange(mid,"all")');assert(r('mappingDraft[0].scopeMode==="all"'));assert(r('state.exams.find(e=>e.id===mid).scopeMode!=="all"'));r('saveMapping()');assert(r('state.exams.find(e=>e.id===mid).scopeMode==="all"'));r('setPage("dashboard")');
assert.equal((r('nextWeekHTML()').match(/class="ahead-day"/g)||[]).length,7);
assert(r('nextWeekHTML()').includes('Next 7 days'));
assert(!r('nextWeekHTML()').includes('data-mobile-ahead'));
r('state.deadlines.push({id:"urgent",title:"Lab deadline",date:addDays(today,-1),course:"ddp",kind:"assignment",time:"",done:false});render()');
assert(els.get('#view').innerHTML.includes('View next deadline'));assert(els.get('#view').innerHTML.includes('Deadline due'));assert(els.get('#view').innerHTML.includes('Deadlines to finish'));
console.log('PASS: desktop navigation preserved, mobile More menu, default Week and Month selection, move and undo without SRS change, single-exam mapping saves shared draft, full ahead timeline, urgent deadline priority');

// Basic account isolation and explicit guest import via the integration bridge.
r('setPage("settings")');
assert(!els.get('#view').innerHTML.includes('data-cloud-account'));
assert(els.get('#view').innerHTML.includes('data-show-guide'));
assert(els.get('#view').innerHTML.includes('data-back-welcome'));
// Sample changes are temporary; create a real guest fixture before testing account isolation.
r('leaveSample();startPersonalWorkspace("Guest semester");state.courses.push(makeSeed().courses[0]);save();render()');
r('setPage("settings")');
assert(els.get('#view').innerHTML.includes('data-cloud-account'));
assert(els.get('#view').innerHTML.includes('data-export'));
const guestCourseCount=r('state.courses.length');
r('window.BloomApp.switchWorkspace("test-account")');
assert.equal(r('state.courses.length'),0);
assert(r('window.BloomApp.currentScope()==="test-account"'));
r('state.semesterName="Account semester";save();window.BloomApp.switchWorkspace(null)');
assert.equal(r('state.courses.length'),guestCourseCount);
assert(r('state.semesterName!=="Account semester"'));
r('window.BloomApp.switchWorkspace("test-account")');
assert(r('state.semesterName==="Account semester"'));
r('window.BloomApp.switchWorkspace(null);setPage("grades")');
r('state.gradeItems.push({id:"testgrade",course:"ddp",name:"Lab 1",weight:100,score:90,whatIf:null,examId:""});render()');assert(els.get('#view').innerHTML.includes('Lab 1'));
console.log('PASS: account cache isolation and grades');

// Bloom mascot uses the selected sprite art without adding planner state.
r('state=normalizeNew(makeSeed());ensureSemesterId(state);setPage("dashboard");');
assert(els.get('#view').innerHTML.includes('assets/owl-idle.png'));
const historyBefore=r('state.history.length');
const bloomsBefore=r('gardenEntries().length');
r('globalThis.reviewable=forDate(today)[0];');
assert(r('Boolean(reviewable)'));
r('reviewTopic(reviewable.id)');
assert(els.get('#modal').innerHTML.includes('assets/owl-study.png'));
assert.equal(r('state.history.length'),historyBefore);
r('rate(reviewable.id,"good")');
assert.equal(r('state.history.length'),historyBefore+1);
assert.equal(r('gardenEntries().length'),bloomsBefore+1);
assert(els.get('#toast').innerHTML.includes('assets/owl-complete.png'));
r('setPage("garden")');
assert(els.get('#view').innerHTML.includes('assets/owl-garden.png'));
r('setPage("calendar")');
assert(!els.get('#view').innerHTML.includes('assets/owl-'));
for(const file of ['bloom-icon.png','owl-idle.png','owl-study.png','owl-garden.png','owl-complete.png']){
 const asset=fs.readFileSync(require('path').join(__dirname,'../public/assets',file));
 assert(asset.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])));
}
console.log('PASS: new logo assets, contextual owl poses, study completion creates exactly one bloom, no mascot on calendar');

// Overview: goals first, independent desktop columns, seven days and a collapsed timeline.
const layoutCards='{today:"[TODAY]",ahead:"[AHEAD]",journey:"[JOURNEY]",exams:"[EXAMS]",progress:"[PROGRESS]"}';
const wideOverview=r('overviewDashboardGrid('+layoutCards+',false)');
const narrowOverview=r('overviewDashboardGrid('+layoutCards+',true)');
assert(wideOverview.includes('overview-desktop-order'));
assert(narrowOverview.includes('overview-mobile-order'));
assert(wideOverview.indexOf('[EXAMS]')<wideOverview.indexOf('[TODAY]'));
assert(wideOverview.indexOf('[TODAY]')<wideOverview.indexOf('[PROGRESS]'));
assert(wideOverview.indexOf('[PROGRESS]')<wideOverview.indexOf('[JOURNEY]'));
assert(wideOverview.indexOf('[JOURNEY]')<wideOverview.indexOf('[AHEAD]'));
assert(wideOverview.includes('</details></div>')&&wideOverview.includes('<div class="overview-column">[AHEAD]</div>'));
for(const [a,b] of [['EXAMS','TODAY'],['TODAY','AHEAD'],['AHEAD','PROGRESS'],['PROGRESS','JOURNEY']]){
 assert(narrowOverview.indexOf('['+a+']')<narrowOverview.indexOf('['+b+']'));
}
assert(!/id="overviewProgress"\s+open/.test(wideOverview));
r('setPage("dashboard")');
const overviewMarkup=els.get('#view').innerHTML;
assert(overviewMarkup.includes('overview-rebalanced'));
assert(overviewMarkup.includes('overview-goal-list'));
assert.equal((overviewMarkup.match(/class="ahead-day"/g)||[]).length,7);
assert(!overviewMarkup.includes('id="overviewAhead"'));
const selectedTopic=r('state.topics.find(t=>t.learned).id');
for(const click of listeners.click){
 click({target:{closest:selector=>selector==='button'?{dataset:{journey:selectedTopic}}:null}});
}
assert.equal(r('journeyId'),selectedTopic);
assert(/id="overviewProgress"\s+open/.test(els.get('#view').innerHTML));
r('overviewExpanded.progress=false;render()');
console.log('PASS: goals first, independent desktop columns, seven-day preview, mobile order and timeline opens from a review');

// Garden inherits the workspace's shared page heading and action styles.
r('setPage("garden")');
const gardenMarkup=els.get('#view').innerHTML;
assert(gardenMarkup.includes('<div class="garden-page"><div class="heading"><div><h1>My garden</h1>'));
assert(gardenMarkup.includes('<div class="setup-buttons"><button class="btn" data-page="dashboard">'));
assert(!gardenMarkup.includes('garden-page-heading'));
assert(!fs.readFileSync(require('path').join(__dirname,'../public/css/bloom.css'),'utf8').includes('garden-page-heading'));
console.log('PASS: shared garden heading and responsive workspace action');

// Strategies are course-specific. Changing them updates the schedule, not learning records.
r('state=normalizeNew(makeSeed());ensureSemesterId(state);setPage("dashboard");globalThis.strategyCourse=course("ddp");globalThis.strategyTopic=state.topics.find(t=>t.course==="ddp"&&t.learned);globalThis.strategyExam=state.exams.find(e=>e.course==="ddp"&&e.scope.includes(strategyTopic.id));');
assert.equal(r('studyStrategy(strategyCourse)'),'exam');
assert(r('scheduled(strategyTopic)'));
const oldTopics=r('JSON.stringify(state.topics)'),oldReviews=r('JSON.stringify(state.history)'),oldFlowers=r('gardenEntries().length');
r('setCourseStrategy(strategyCourse,"exam-focused")');
assert(r('Object.values(plan().byDate).flat().every(t=>t.course!=="ddp")'));
assert(r('actualDue().every(t=>t.course!=="ddp")'));
assert(r('state.topics.some(t=>t.course!=="ddp"&&scheduled(t))'));
assert(r('examPrepItems(strategyExam).every(x=>prepStatus(x)==="Reserved")'));
assert(r('manualDateReason(strategyTopic,addDays(today,1)).includes("Exam-focused")'));
assert(r('targetLine(strategyTopic).includes("data-goal")'));
assert(r('targetBlock(strategyTopic).includes("Practice:") && targetBlock(strategyTopic).includes("Final review:")'));
assert.equal(r('JSON.stringify(state.topics)'),oldTopics);
assert.equal(r('JSON.stringify(state.history)'),oldReviews);
assert.equal(r('gardenEntries().length'),oldFlowers);
r('setPage("courses","ddp")');
assert(els.get('#view').innerHTML.includes('Regular reviews off · Exam-focused'));
assert(els.get('#view').innerHTML.includes('Plan study'));
r('editCourseModal("ddp")');
assert(els.get('#modal').innerHTML.includes('value="exam-focused" checked'));
r('courseForm()');
assert(els.get('#modal').innerHTML.includes('value="exam" checked'));
r('openAssessmentMapping("ddp")');
assert.equal(r('mappingRetention'),'exam-focused');
assert(els.get('#view').innerHTML.includes('value="exam-focused" checked'));
r('saveMapping()');
assert.equal(r('studyStrategy(strategyCourse)'),'exam-focused');
r('timeline(strategyTopic.id)');
assert(els.get('#modal').innerHTML.includes('Next exam prep'));
assert(els.get('#modal').innerHTML.includes('Plan extra study'));
assert(!els.get('#modal').innerHTML.includes('Projected review'));
r('reviewTopic(strategyTopic.id)');
assert(els.get('#modal').innerHTML.includes('Add extra study'));
assert(els.get('#modal').innerHTML.includes('Study '+r('strategyTopic.title')));
r('rate(strategyTopic.id,"good")');
assert.equal(r('JSON.stringify(state.history)'),oldReviews);
r('globalThis.freeStrategyDay=Array.from({length:30},(_,i)=>addDays(today,i)).find(d=>checkExtraRoom(d,15,null,false).ok)');
assert(r('freeStrategyDay'));
assert(r('saveExtraSession({title:"Extra exam prep",course:"ddp",date:freeStrategyDay,minutes:15})'));
assert(r('state.extraSessions.some(x=>x.course==="ddp"&&x.title==="Extra exam prep")'));
assert.equal(r('JSON.stringify(state.topics)'),oldTopics);
assert.equal(r('gardenEntries().length'),oldFlowers);
r('setCourseStrategy(strategyCourse,"exam")');
assert(r('scheduled(strategyTopic)'));
r('state.exams=[{id:"past",course:"ddp",name:"Midterm exam",date:addDays(today,-1),scopeMode:"custom",scope:[strategyTopic.id]}];planCache=null;');
assert(r('topicReviewPaused(strategyTopic)'));
r('setCourseStrategy(strategyCourse,"longterm")');
assert(!r('topicReviewPaused(strategyTopic)'));
assert(r('scheduled(strategyTopic)'));
assert.equal(r('JSON.stringify(state.topics)'),oldTopics);
console.log('PASS: course study strategies, exam prep reservation, extra study, mapping persistence, and learning / garden history preservation');

// New guest: welcome choice, no leaked demo courses, adaptive checklist.
r('state={...makeSeed(),entryPending:true};render()');
assert.equal(els.get('#workspaceApp').hidden,true);
r('startPersonalWorkspace("Semester 1 · 2027")');
assert.equal(r('state.setupMode'),'personal');
assert.equal(r('state.courses.length'),0);
assert.equal(r('state.history.length'),0);
assert.equal(r('gardenEntries().length'),0);
assert.equal(els.get('#workspaceApp').hidden,false);
assert(els.get('#view').innerHTML.includes('onboarding-panel'));
assert(els.get('#view').innerHTML.includes('Add your first course'));
assert(!els.get('#view').innerHTML.includes("Today's focus"));
assert.equal(r('onboardingSteps().filter(x=>x.done).length'),1);
r('state.courses.push({...makeSeed().courses[0]});render()');
assert(els.get('#view').innerHTML.includes('Add a topic'));
r('state.topics.push({...makeSeed().topics[0],learned:null,due:null,reviews:0});render()');
assert.equal(r('onboardingSteps().filter(x=>x.done).length'),2);
r('learningChooser()');
assert(els.get('#modal').innerHTML.includes('Learned a new topic'));
assert(els.get('#modal').innerHTML.includes('Extra study session'));
r('state.topics[0].learned=today; state.topics[0].due=addDays(today,1);render()');
assert.equal(r('onboardingSteps().filter(x=>x.done).length'),3);
r('state.exams.push({...makeSeed().exams.find(e=>e.course==="ddp")});render()');
assert.equal(r('onboardingSteps().filter(x=>x.done).length'),4);
assert(!els.get('#view').innerHTML.includes('onboarding-panel'));
console.log('PASS: first-entry demo/guest choice, clean personal workspace, adaptive setup steps and learning choice');
