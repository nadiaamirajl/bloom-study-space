import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import vm from 'node:vm';

const scriptDir = new URL('../public/js/', import.meta.url);
const scripts = readdirSync(scriptDir).filter(name => /^0[1-7]-/.test(name)).sort();

function setup(compact = false, locale = null) {
 const elements = new Map();
 const listeners = {};
 let resize;
 const media = {matches: compact, addEventListener(type, fn) { resize = fn; }};
 const doc = {
  activeElement: null,
  querySelector(selector) {
   if (!elements.has(selector)) elements.set(selector, element());
   return elements.get(selector);
  },
  querySelectorAll() { return []; },
  addEventListener(type, fn) { (listeners[type] ||= []).push(fn); }
 };
 function element() {
  const classes = new Set();
  return {
   innerHTML: '', textContent: '', dataset: {}, style: {}, inert: false,
   isConnected: true, tabIndex: 0,
   classList: {
    add: name => classes.add(name),
    remove: name => classes.delete(name),
    contains: name => classes.has(name),
    toggle(name, value) { if (value) classes.add(name); else classes.delete(name); }
   },
   addEventListener() {}, setAttribute() {}, removeAttribute() {},
   querySelectorAll() { return []; }, querySelector() { return null; },
   matches() { return false; }, getClientRects() { return [{}]; },
   focus() { doc.activeElement = this; }
  };
 }
 doc.documentElement = element();
 const stored = new Map();
 const context = vm.createContext({
  document: doc,
  window: {addEventListener() {}, matchMedia: () => media},
  localStorage: {getItem: key => stored.get(key) || null, setItem: (key, value) => stored.set(key, value)},
  setTimeout: () => 0, setInterval: () => 0, clearTimeout() {},
  console, Date, Math, confirm: () => true
 });
 if(locale){stored.set('bloom.ui.language.v1',locale);for(const file of ['bloom-copy-id.js','bloom-i18n.js'])vm.runInContext(readFileSync(new URL(file,scriptDir),'utf8'),context,{filename:file});}
 for (const file of scripts) vm.runInContext(readFileSync(new URL(file, scriptDir), 'utf8'), context, {filename:file});
 const run = code => vm.runInContext(code, context);
 run('startWelcomeDemo()');
 function key(key, shiftKey = false) {
  const event = {key, shiftKey, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }};
  for (const fn of listeners.keydown) fn(event);
  return event;
 }
 return {
  run, doc, element, key,
  get: selector => doc.querySelector(selector),
  html: () => doc.querySelector('#view').innerHTML,
  resize: compact => { media.matches = compact; resize(); }
 };
}

test('the Petal Fern stylesheet loads after base and responsive styles', () => {
 const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
 assert.ok(html.includes('href="css/responsive.css"'));
 assert.match(html, /<title>Bloom — Study Space<\/title>/);
 assert.ok(html.indexOf('href="css/bloom.css"') < html.indexOf('href="css/responsive.css"'));
 assert.ok(html.indexOf('href="css/petal-fern.css"') > html.indexOf('href="css/responsive.css"'));
 assert.match(html, /id="modal" tabindex="-1"/);
});

test('desktop Overview preserves upcoming goals and the independent left column', () => {
 const c = setup();
 const html = c.html();
 assert.match(html, /overview-desktop-order/);
 assert.ok(html.indexOf('Your upcoming goals') < html.indexOf("Today's focus"));
 assert.ok(html.indexOf("Today's focus") < html.indexOf('Course progress'));
 assert.ok(html.indexOf('Course progress') < html.indexOf('Review timeline'));
 assert.ok(html.indexOf('Review timeline') < html.indexOf("What's ahead"));
});

test('on compact widths Overview reorders the same sections without losing any of the seven days', () => {
 const c = setup();
 c.resize(true);
 const html = c.html();
 assert.match(html, /overview-mobile-order/);
 assert.ok(html.indexOf('Your upcoming goals') < html.indexOf("Today's focus"));
 assert.ok(html.indexOf("Today's focus") < html.indexOf("What's ahead"));
 assert.ok(html.indexOf("What's ahead") < html.indexOf('Course progress'));
 assert.ok(html.indexOf('Course progress') < html.indexOf('Review timeline'));
 assert.equal((html.match(/class="ahead-day"/g) || []).length, 7);
 c.resize(false);
 assert.match(c.html(), /overview-desktop-order/);
});

test('Today focus puts remaining work before completed review history without changing the workspace', () => {
 const c=setup(true);
 c.run(`state.exams=[];state.prepHistory=[];state.extraSessions=[];state.dailyTopicLimit=10;
 const first=state.topics[0],second=state.topics[1];
 state.topics=[first,second];first.learned=today;first.due=addDays(today,2);
 second.learned=addDays(today,-1);second.due=today;second.notBefore=null;second.manualDate=null;
 state.courses.forEach(c=>{c.strategy='spaced';});
 state.history=[{topic:first.id,date:today,rating:'good',minutes:10}];render()`);
 const focus=c.html().split('class="focus-tasks"')[1].split('class="today-footer"')[0];
 assert.match(focus,/class="btn primary focus-start" data-review/);
 assert.match(focus,/class="focus-task completed-task"/);
 assert.ok(focus.indexOf('data-review=')<focus.indexOf('class="focus-task completed-task"'));
 const snapshot=c.run('JSON.stringify(state)');
 c.resize(false);
 assert.equal(c.run('JSON.stringify(state)'),snapshot);
});

test('calendar retains both a six-row month grid and seven-day mobile week', () => {
 const c = setup(true);
 c.run('setPage("calendar")');
 const html = c.html();
 assert.match(html, /data-mobile-view="week"/);
 assert.equal((html.match(/class="cal-cell /g) || []).length, 42);
 assert.equal((html.match(/class="mobile-week-cell /g) || []).length, 7);
 c.run('mobileCalendarView="month";render()');
 assert.match(c.html(), /data-mobile-view="month"/);
 assert.match(c.html(), /data-cal-view="month" aria-pressed="true"/);
});

test('More exposes the remaining workspace pages in a dialog', () => {
 const c = setup(true);
 c.run('mobileMore()');
 const html = c.get('#modal').innerHTML;
 for (const destination of ['assessments','grades','settings']) {
  assert.ok(html.includes(`data-mobile-destination="${destination}"`));
 }
 assert.equal(c.run('modalIsOpen()'), true);
});

test('modal blocks background interaction, loops Tab and restores trigger focus on Escape', () => {
 const c = setup();
 const trigger = c.element();
 trigger.focus();
 const close = c.element(), input = c.element(), submit = c.element();
 const hidden = c.element();
 hidden.getClientRects = () => [];
 const modal = c.get('#modal');
 modal.querySelector = () => close;
 modal.querySelectorAll = () => [close, input, hidden, submit];
 c.run('openModal("Test", "<input>")');
 assert.equal(c.doc.activeElement, close);
 for (const selector of ['#workspaceApp', '#welcomeGate', '#mobileNav']) {
  assert.equal(c.get(selector).inert, true);
 }
 assert.equal(c.doc.documentElement.classList.contains('modal-open'), true);
 assert.equal(c.key('Tab', true).defaultPrevented, true);
 assert.equal(c.doc.activeElement, submit);
 assert.equal(c.key('Tab').defaultPrevented, true);
 assert.equal(c.doc.activeElement, close);
 input.focus();
 assert.equal(c.key('Tab').defaultPrevented, false);
 assert.equal(c.key('Escape').defaultPrevented, true);
 assert.equal(c.doc.activeElement, trigger);
 assert.equal(c.run('modalIsOpen()'), false);
 assert.equal(c.get('#workspaceApp').inert, false);
 assert.equal(c.get('#welcomeGate').inert, false);
 assert.equal(c.get('#mobileNav').inert, false);
 assert.equal(c.doc.documentElement.classList.contains('modal-open'), false);
});

test('replacing an open dialog retains the original trigger and skips disconnected triggers', () => {
 const c = setup();
 const trigger = c.element(), close = c.element();
 trigger.focus();
 c.get('#modal').querySelector = () => close;
 c.run('openModal("More", "Menu");openModal("Account", "Details");closeModal()');
 assert.equal(c.doc.activeElement, trigger);
 c.run('openModal("More", "Menu")');
 trigger.isConnected = false;
 c.run('closeModal()');
 assert.notEqual(c.doc.activeElement, trigger);
});

test('Escape closes a dialog before cancelling a pending calendar move', () => {
 const c = setup();
 c.run('setPage("calendar");globalThis.cancelled=0;calendarMoveTopic=()=>true;cancelCalendarMove=()=>cancelled++');
 c.run('openModal("Daily limit", "Edit limits")');
 c.key('Escape');
 assert.equal(c.run('cancelled'), 0);
 assert.equal(c.run('modalIsOpen()'), false);
 c.key('Escape');
 assert.equal(c.run('cancelled'), 1);
});

test('learning and review wording stays consistent across the dashboard and dialogs', () => {
 const c = setup();
 assert.match(c.html(), /Daily study limit/);
 assert.match(c.html(), /data-first-learn><svg[^>]*>[\s\S]*?<\/svg> Record learning/);
 const before = c.run('JSON.stringify(state)');
 c.run('learningChooser()');
 assert.match(c.get('#modal').innerHTML, /Learned a new topic/);
 assert.match(c.get('#modal').innerHTML, /Regular reviews follow your course strategy/);
 c.run('closeModal();firstLearn()');
 assert.match(c.get('#modal').innerHTML, /Record learning/);
 assert.match(c.get('#modal').innerHTML, /Save learning/);
 c.run('closeModal();setPage("calendar")');
 assert.match(c.html(), /Daily study limit/);
 c.run('setPage("settings")');
 assert.match(c.html(), /maximum, not a daily goal/);
 assert.match(c.html(), /Set a daily time budget \(optional\)/);
 assert.equal(c.run('JSON.stringify(state)'), before);
});

test('onboarding measures three required steps and keeps assessment setup optional', () => {
 const c=setup();
 c.run('leaveSample();startPersonalWorkspace("Personal semester")');
 assert.match(c.html(), /<b>1\/3<\/b><small>required steps<\/small>/);
 c.run('state.courses.push(makeSeed().courses[0]);state.topics.push({...makeSeed().topics[0],learned:null,due:null,reviews:0});render()');
 assert.match(c.html(), /<b>2\/3<\/b>/);
 c.run('state.topics[0].learned=today;state.topics[0].due=addDays(today,1);render()');
 assert.match(c.html(), /<b>3\/3<\/b>/);
 assert.match(c.html(), /aria-valuemax="3" aria-valuenow="3"/);
 assert.match(c.html(), /Add an assessment <small>\(optional\)<\/small>/);
 assert.match(c.html(), /data-hide-guide/);
 c.run('state.exams.push({...makeSeed().exams[0]});render()');
 assert.doesNotMatch(c.html(), /class="panel onboarding-panel/);
});

test('grade terminology explains scores without changing actual grades or GPA', () => {
 const c=setup();
 c.run(`state.courses=[{...makeSeed().courses[0],id:'grade',credits:3,target:85,maxScore:100,letter:'A'}];
 state.topics=[];state.exams=[];state.history=[];state.prepHistory=[];
 state.gradeItems=[{id:'mid',course:'grade',name:'Midterm',weight:40,score:90,whatIf:null},
 {id:'final',course:'grade',name:'Final',weight:60,score:null,whatIf:85}];
 normalizeNew(state);setPage("grades")`);
 const html=c.html();
 assert.match(html, /Target final score/);
 assert.match(html, /Max future score/);
 assert.match(html, /Final letter grade/);
 assert.match(html, /<th>Simulated score<\/th>/);
 assert.match(html, /<label>Simulated score<input/);
 assert.match(html, /Projected final score: <b>87<\/b>/);
 assert.match(html, /Maximum possible final score: <b>96<\/b>/);
 assert.match(html, /without changing your actual grades or GPA/);
 assert.equal(c.run('gpaMath(state).gpa'),4);
 assert.equal(c.run('gradeMath(state.gradeItems,85,100).needed'),(85-36)*100/60);
 c.run('state.gradeItems[1].whatIf=50;render()');
 assert.match(c.html(), /Projected final score: <b>66<\/b>/);
 assert.equal(c.run('state.gradeItems[1].score'),null);
 assert.equal(c.run('gpaMath(state).gpa'),4);
});

test('Grade settings retains the course table and treats blank credits as unknown', () => {
 const c=setup();
 c.run('state.courses[0].credits=0;normalizeNew(state);setPage("grades");openFeature("prefs")');
 assert.match(c.html(), /<th>Code<\/th><th>Course name<\/th><th>Credits \(SKS\)<\/th><th>Target final score<\/th><th>Max future score<\/th><th>Final letter grade<\/th>/);
 assert.match(c.html(), /Grade point scale/);
 assert.equal(c.run('ensureDraft().courses[0].credits'),null);
 assert.match(c.html(), /aria-label="Credits \(SKS\)" type="number" value="" min="0.5"/);
 c.run('updateDraftField({draftGroup:"courses",draftId:state.courses[0].id,draftKey:"credits"},"0")');
 assert.equal(c.run('featureIssues().fatal.some(x=>x.includes("credits must be"))'),true);
 c.run('updateDraftField({draftGroup:"courses",draftId:state.courses[0].id,draftKey:"credits"},"")');
 assert.equal(c.run('featureIssues().fatal.some(x=>x.includes("credits must be"))'),false);
 c.run('updateDraftField({draftGroup:"courses",draftId:state.courses[0].id,draftKey:"credits"},"3")');
 assert.equal(c.run('featureIssues().fatal.some(x=>x.includes("credits must be"))'),false);
});

test('first-visit sample work is temporary and returns to welcome without importing progress', () => {
 const c=setup();
 const before=c.run('JSON.stringify(window.BloomApp.snapshot())');
 assert.equal(c.get('#sampleBanner').hidden,false);
 assert.equal(c.get('#sampleBack').textContent,'Back to welcome');
 c.run('state.courses[0].name="Sample-only edit";save();persistArchive()');
 assert.equal(c.run('JSON.stringify(window.BloomApp.snapshot())'),before);
 assert.equal(c.run('JSON.stringify(window.BloomApp.cache(null))'),before);
 assert.equal(c.run('archiveCurrent()'),false);
 c.run('leaveSample()');
 assert.equal(c.get('#welcomeGate').hidden,false);
 c.run('startPersonalWorkspace("My real semester")');
 assert.equal(c.run('state.courses.length'),0);
 assert.equal(c.run('semesterArchive.length'),0);
 assert.equal(c.get('#sampleBanner').hidden,true);
});

test('guest and Google workspaces can explore samples without changing local or cloud data', () => {
 const c=setup();
 c.run('leaveSample();startPersonalWorkspace("Guest semester");state.courses.push(makeSeed().courses[0]);render();save()');
 const guest=c.run('JSON.stringify(window.BloomApp.snapshot())');
 c.run('semesterMenu()');
 assert.match(c.get('#modal').innerHTML,/Explore sample semester/);
 c.run('startWelcomeDemo();state.courses=[];state.deadlines=[];save();leaveSample()');
 assert.equal(c.run('JSON.stringify(window.BloomApp.snapshot())'),guest);
 c.run('window.BloomApp.switchWorkspace("account-test");state.semesterName="My account";state.courses.push(makeSeed().courses[1]);semesterArchive=[normalizeNew({...makeSeed(),semesterId:"archive-test",setupMode:"personal"})];persistArchive();render();save()');
 const account=c.run('JSON.stringify(window.BloomApp.snapshot())');
 c.run('window.BloomCloud={onLocalSave:()=>{globalThis.saveCalls=(globalThis.saveCalls||0)+1}};globalThis.saveCalls=0;startWelcomeDemo()');
 c.run('state.courses[0].name="Not my real course";save();state.history=[];save();persistArchive()');
 assert.equal(c.run('saveCalls'),0);
 assert.equal(c.run('JSON.stringify(window.BloomApp.snapshot())'),account);
 assert.equal(c.run('JSON.stringify(window.BloomApp.cache("account-test"))'),account);
 assert.equal(c.run('JSON.stringify(window.BloomApp.cache(null))'),guest);
 assert.equal(c.get('#sampleBack').textContent,'Back to my workspace');
 c.run('leaveSample()');
 assert.equal(c.run('JSON.stringify(window.BloomApp.snapshot())'),account);
 c.run('backToWelcome()');
 assert.equal(c.get('#welcomeGate').hidden,false);
 assert.equal(c.get('#entryGuestLabel').textContent,'Continue to my workspace');
 assert.equal(c.get('[data-welcome-google]').hidden,true);
 c.run('welcomeGuest()');
 assert.equal(c.get('#welcomeGate').hidden,true);
 assert.equal(c.run('JSON.stringify(window.BloomApp.snapshot())'),account);
 // Account/session hydration may exit the temporary view; it must not persist sample changes.
 c.run('startWelcomeDemo();state.semesterName="Temporary";save();window.BloomApp.switchWorkspace(null)');
 assert.equal(c.run('JSON.stringify(window.BloomApp.snapshot())'),guest);
 assert.equal(c.get('#sampleBanner').hidden,true);
});

test('same-course review, deadline, exam, and preparation have different readable colors', () => {
 const c=setup();
 for(const color of ['#8B66CA','#FFFFFF','#000000','#C29751','#FFF4A0']){
  const p=JSON.parse(c.run('JSON.stringify(["review","deadline","exam","prep","done"].map(type=>eventPalette({color:'+JSON.stringify(color)+'},type)))'));
  assert.notEqual(p[0].bg,p[1].bg);
  assert.notEqual(p[1].bg,p[2].bg);
  assert.ok(c.run('eventLuminance('+JSON.stringify(p[2].bg)+')')>.30,'Exam fill stays soft');
  for(const tone of p){
   const contrast=c.run('(()=>{const a=eventLuminance('+JSON.stringify(tone.bg)+'),b=eventLuminance('+JSON.stringify(tone.ink)+');return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)})()');
   assert.ok(contrast>=4.5,'Contrast '+contrast+' for '+JSON.stringify(tone));
  }
 }
 c.run('state.deadlines.push({id:"visual-test",title:"Assignment",course:"ddp",kind:"assignment",date:today,time:"",done:false});state.exams.push({id:"visual-exam",name:"Quiz",course:"ddp",date:today,kind:"quiz",scope:[],scopeMode:"unknown"});save();setPage("calendar")');
 assert.match(c.html(),/cal-event cal-deadline event-tone deadline-tone/);
 assert.match(c.html(),/cal-lock event-tone exam-tone/);
 assert.match(c.html(),/datebox event-tone exam-tone/);
 assert.match(c.html(),/deadline-row event-tone deadline-tone/);
 assert.doesNotMatch(c.run('nextWeekHTML()'),/event-tone/);
 assert.match(c.run('nextWeekHTML()'),/class="ahead-event exam-event"/);
 assert.doesNotMatch(c.run('todayDeadlinesHTML()'),/event-tone/);
 c.run('setPage("dashboard")');
 assert.doesNotMatch(c.html(),/event-tone/);
 c.run('setPage("calendar")');
 assert.match(c.html(),/datebox event-tone exam-tone/);
});

test('Overview uses the same plus icon for record learning and extra study', () => {
 const c=setup();
 const footer=c.html().match(/<div class="today-footer">(.*?)<\/div>/s)?.[1];
 assert.ok(footer);
 const record=footer.match(/data-first-learn>(<svg.*?<\/svg>) Record learning/s)?.[1];
 const extra=footer.match(/data-add-extra="[^"]+">(<svg.*?<\/svg>) Extra study/s)?.[1];
 assert.ok(record && extra);
 assert.equal(record,extra);
 assert.match(record,/width="15" height="15"/);
});

test('Settings lists only applicable actions and avoids duplicate sample exit options', () => {
 const c=setup();
 const snapshot=c.run('JSON.stringify(window.BloomApp.snapshot())');
 const has=(attr)=>c.html().includes('data-'+attr);
 c.run('setPage("settings")');
 for (const attr of ['show-guide','back-welcome']) assert.ok(has(attr),attr);
 for (const attr of ['cloud-account','export','sample-back','welcome-demo']) assert.ok(!has(attr),attr);
 assert.equal((c.html().match(/class="settings-action"/g)||[]).length,2);
 c.run('backToWelcome()');
 assert.equal(c.get('#welcomeGate').hidden,false);
 assert.equal(c.run('JSON.stringify(window.BloomApp.snapshot())'),snapshot);
 c.run('startPersonalWorkspace("Petal Fern semester");setPage("settings")');
 for (const attr of ['cloud-account','export','show-guide','welcome-demo','back-welcome']) assert.ok(has(attr),attr);
 assert.ok(!has('sample-back'));
 assert.equal((c.html().match(/class="settings-action"/g)||[]).length,5);
 const real=c.run('JSON.stringify(window.BloomApp.snapshot())');
 c.run('startWelcomeDemo();setPage("settings")');
 for (const attr of ['show-guide','back-welcome','sample-back']) assert.ok(has(attr),attr);
 for (const attr of ['cloud-account','export','welcome-demo']) assert.ok(!has(attr),attr);
 assert.equal((c.html().match(/class="settings-action"/g)||[]).length,3);
 c.run('leaveSample()');
 assert.equal(c.run('JSON.stringify(window.BloomApp.snapshot())'),real);
 assert.equal(c.get('#welcomeGate').hidden,true);
});

test('Petal Fern keeps rendering workspace pages in Studio and Minimal modes', () => {
 const c=setup();
 for (const style of ['studio','minimal']) {
  c.run('state.visualStyle='+JSON.stringify(style));
  for (const page of ['dashboard','calendar','courses','assessments','grades','garden','settings']) {
   c.run('setPage('+JSON.stringify(page)+')');
   assert.ok(c.html().length>0,page);
   assert.equal(c.get('#view').dataset.page,page);
   assert.equal(c.doc.documentElement.dataset.visual,style);
  }
 }
});

test('a new personal workspace uses the Petal Fern starter state without importing sample data', () => {
 const c=setup();
 c.run('leaveSample();startPersonalWorkspace("Empty semester")');
 const html=c.html();
 assert.match(html,/studio-hero starter-hero/);
 assert.match(html,/id="miniGarden"[^>]*aria-label="0 flowers bloomed, 0 scheduled buds"/);
 assert.match(html,/My garden · 0 blooms/);
 assert.match(html,/onboarding-panel onboarding-empty/);
 assert.match(html,/aria-valuemax="3" aria-valuenow="1"/);
 assert.equal(c.run('state.courses.length'),0);
 assert.equal(c.run('state.topics.length'),0);
 assert.equal(c.run('gardenEntries().length'),0);
 const snapshot=c.run('JSON.stringify(window.BloomApp.snapshot())');
 c.run('setPage("courses")');
 assert.match(c.html(),/panel workspace-empty course-empty/);
 assert.match(c.html(),/data-feature-import="topics"/);
 assert.match(c.html(),/data-add-course/);
 assert.doesNotMatch(c.html(),/data-course-filter="all"/);
 c.run('setPage("grades")');
 assert.match(c.html(),/aria-label="GPA not yet available"/);
 assert.match(c.html(),/panel workspace-empty grades-empty/);
 assert.match(c.html(),/data-feature-import="gradeItems"/);
 assert.doesNotMatch(c.html(),/data-grade-filter="all"/);
 c.run('setPage("garden")');
 assert.match(c.html(),/garden-bed-panel-empty/);
 assert.match(c.html(),/No course beds yet/);
 assert.doesNotMatch(c.html(),/data-garden-filter="all"/);
 assert.equal(c.run('JSON.stringify(window.BloomApp.snapshot())'),snapshot);
 c.run('state.courses.push(makeSeed().courses[0]);setPage("dashboard")');
 assert.doesNotMatch(c.html(),/starter-hero/);
 assert.match(c.html(),/Your study space/);
});

test('the populated workspace keeps the original dashboard and useful course-bed filters', () => {
 const c=setup();
 assert.doesNotMatch(c.html(),/starter-hero/);
 assert.match(c.html(),/Your study space/);
 c.run('setPage("garden")');
 assert.doesNotMatch(c.html(),/No course beds yet/);
 assert.match(c.html(),/data-garden-filter="all"/);
 c.run('setPage("grades")');
 assert.match(c.html(),/data-grade-filter="all"/);
});

test('the four-step reference quest only offers the next setup action and tracks real progress', () => {
 const c=setup();
 c.run('leaveSample();startPersonalWorkspace("My new semester")');
 const quest=()=>c.html().split('class="onboarding-list"')[1].split('</section>')[0];
 assert.equal((quest().match(/class="onboarding-step /g)||[]).length,4);
 assert.equal((quest().match(/aria-current="step"/g)||[]).length,1);
 assert.equal((quest().match(/<button class="btn primary"/g)||[]).length,1);
 assert.match(quest(),/Completed/);
 assert.match(quest(),/data-page="courses"/);
 assert.match(quest(),/onboarding-check" aria-hidden="true">2</);
 assert.match(quest(),/onboarding-check" aria-hidden="true">3</);
 c.run('state.courses.push(makeSeed().courses[0]);state.topics.push({...makeSeed().topics[0],learned:null,due:null,reviews:0});render()');
 assert.equal((quest().match(/<button class="btn primary"/g)||[]).length,1);
 assert.match(quest(),/data-first-learn/);
 c.run('state.topics[0].learned=today;state.topics[0].due=addDays(today,1);render()');
 assert.match(quest(),/data-add-exam/);
 assert.match(c.html(),/aria-valuemax="3" aria-valuenow="3"/);
 c.run('setPage("courses");state.courses=[];state.topics=[];render()');
 assert.match(c.html(),/owl-scene/);
 assert.equal((c.html().match(/src="assets\/owl-garden.png"/g)||[]).length,2);
});

test('sample mode never displays personal first-run UI, including after clearing its data', () => {
 const c=setup();
 for (const page of ['dashboard','courses','grades','garden']) {
  c.run('setPage('+JSON.stringify(page)+')');
  assert.doesNotMatch(c.html(),/starter-hero|onboarding-quest|workspace-empty|garden-bed-panel-empty|grade-gpa-reading/);
 }
 c.run('state.courses=[];state.topics=[];state.exams=[];state.history=[];state.prepHistory=[];state.gradeItems=[];normalizeNew(state)');
 for (const page of ['dashboard','courses','grades','garden']) {
  c.run('setPage('+JSON.stringify(page)+')');
  assert.doesNotMatch(c.html(),/starter-hero|onboarding-quest|workspace-empty|garden-bed-panel-empty|grade-gpa-reading/);
 }
});


test('first-run hero shares the regular layout and has a next-step action', () => {
 const c=setup();
 c.run('leaveSample();startPersonalWorkspace("New semester")');
 const hero=c.html().split('</section>')[0];
 assert.match(hero,/studio-title-row/);
 assert.match(hero,/studio-actions/);
 assert.match(hero,/class="btn primary studio-cta" data-page="courses">Add course/);
 assert.match(hero,/Your study space/);
 assert.match(hero,/My garden · 0 blooms/);
 const css=readFileSync(new URL('../public/css/petal-fern.css',import.meta.url),'utf8');
 assert.doesNotMatch(css,/onboarding-step:not\(:last-child\)::after/);
 assert.doesNotMatch(css,/starter-hero[^{}]*\{[^{}]*min-height:\s*320px/);
 assert.match(css,/animation: bloom-first-run-owl-water 2.4s steps\(2,end\) infinite/);
 assert.match(css,/prefers-reduced-motion: reduce/);
});

test('Indonesian workspace renders without changing stored study data or names',()=>{
 const c=setup(false,'id');
 assert.match(c.html(),/Fokus hari ini/);
 assert.match(c.html(),/Target berikutnya/);
 assert.match(c.get('#nav').innerHTML,/Kalender/);
 c.run("state.courses[0].name='Calendar';state.topics[0].title='Settings';setPage('courses')");
 assert.match(c.html(),/>Calendar</);
 assert.match(c.html(),/>Settings <span>/);
 const snapshot=c.run('JSON.stringify(state)');
 c.run("const originalModalForLocaleTest=openModal;let hookTitle;openModal=(title,body)=>{hookTitle=title;originalModalForLocaleTest(title,body)};timeline(state.topics[0].id)");
 assert.equal(c.run('hookTitle'),'Review timeline');
 assert.match(c.get('#modal').innerHTML,/Jadwal Review/);
 c.run("closeModal();setPage('calendar');setPage('garden');setPage('settings')");
 assert.match(c.html(),/Bahasa tampilan/);
 assert.match(c.html(),/data-bloom-language/);
 assert.equal(c.run('JSON.stringify(state)'),snapshot);
});
