// Localize presentation copy only; data and scheduler enums remain canonical.
const bloomT=value=>globalThis.BloomI18n?.t(value)??value;
const bloomHTML=(parts,...values)=>globalThis.BloomI18n?.html(parts,...values)??parts.reduce((out,part,i)=>out+part+(i<values.length?String(values[i]):''),'');
const bloomMarkup=value=>globalThis.BloomI18n?.markup(value)??value;
const bloomText=(parts,...values)=>globalThis.BloomI18n?.text(parts,...values)??parts.reduce((out,part,i)=>out+part+(i<values.length?String(values[i]):''),'');
// Bloom | 01-state-scheduler.js

const $=s=>document.querySelector(s), esc=x=>String(x??'').replace(/[&<>"']/g,a=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[a]));
const dateKey=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const parse=d=>new Date(d+'T12:00:00');
const addDays=(s,n)=>{let d=parse(s);d.setDate(d.getDate()+n);return dateKey(d)};
const dayDiff=(a,b)=>Math.round((parse(a)-parse(b))/86400000);
let today=dateKey();
const fmt=(s,opt={day:'numeric',month:'short'})=>parse(s).toLocaleDateString(globalThis.BloomI18n?.locale||'en-US',opt);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const KEYS={again:'Again',hard:'Hard',good:'Good',easy:'Easy'};
const modes={concept:'Concept recall',memory:'Active recall',math:'Problem solving',code:'Coding practice',mixed:'Mixed practice'};
const instructions={concept:'Close the notes. Explain the concept in your own words, then check what you missed and give an example.',memory:'Recall the key facts and definitions without notes. Check your answers, then retry anything you forgot.',math:'Solve 2–4 new problems without seeing the solution. Check your reasoning and write down any mistakes.',code:'Write a small solution from scratch or trace/debug a program. Run tests, then explain what you got wrong.',mixed:'Combine active recall with a short applied exercise. Check both the explanation and the solution.'};
const makeSeed=()=>{
 const cs=[
 {id:'ddp',code:'DDP2',name:'Dasar-Dasar Pemrograman 2',color:'#8B66CA',pale:'#eee7fa',icon:'⌘',method:'code'},
 {id:'md',code:'MD2',name:'Matematika Diskrit 2',color:'#D16A91',pale:'#f8e4ed',icon:'∑',method:'math'},
 {id:'ddak',code:'DDAK',name:'Dasar-Dasar Arsitektur Komputer',color:'#7296C1',pale:'#e6eef9',icon:'▣',method:'mixed'},
 {id:'ppsi',code:'PPSI',name:'Prinsip-Prinsip Sistem Informasi',color:'#5C9C7A',pale:'#e3f2e8',icon:'◫',method:'concept'},
 {id:'alin',code:'ALIN',name:'Aljabar Linear',color:'#C29751',pale:'#f8edd8',icon:'⨉',method:'math'}];
 const list={
 ddp:['Basic OOP','Inheritance','Concurrency','Single & Multi-dimensional Array','Unit Testing','Recursion','Polymorphism','Abstract Class & Interface','I/O & Exception','Generic','Declarative Java'],
 md:['Modular Arithmetic','Integer Representation & Modular Exponentiation','Primes, GCD & LCM','Linear Congruences','Recurrence Relations','Generating Functions','Relations','Graph Theory'],
 ddak:['Computer Systems & Data Representation','Boolean Algebra','Karnaugh Map','Logic Gates & Combinational Circuits','Sequential Circuits','Register & Memory','Computer Architecture & Datapath','AVR','Interrupts'],
 ppsi:['System & Information Concepts','Organization and Management Theory','Information Systems','Information Technology','Data Management & Business Intelligence','Ethics & Information Systems Security','Networks, Cloud Computing & IoT','Business Information Systems','Knowledge Management & AI','System Development & Project Management'],
 alin:['Sistem Persamaan Linear','Aljabar Matriks','Determinan','Vektor','Ruang Vektor Umum','Ruang Hasil Kali Dalam','Nilai dan Vektor Eigen','Transformasi Linear']};
 const topics=[];for(const c of cs)list[c.id].forEach((title,i)=>{
  let learned=i<2?addDays(today,i?0:-4):null;
  let due=i<2?addDays(today,i?1:0):null;
  if(c.id==='ppsi'&&i===0)due=addDays(today,-1);
  if(c.id==='ddak'&&i===0)due=addDays(today,2);
  if(c.id==='alin'&&i===1){due=today;learned=addDays(today,-1)}
  if(i===0)learned=addDays(due,-4);
  topics.push({id:c.id+'-'+i,course:c.id,title,mode:c.method,minutes:c.method==='math'?25:c.method==='code'?30:c.method==='concept'?15:20,learned,due,interval:i?1:3,mastery:learned?(i?0:2):0,reviews:learned&&!i?1:0});
 });
 const exams=[
 {id:'e1',course:'ppsi',name:'Quiz 1',date:addDays(today,10),scope:['ppsi-0','ppsi-1','ppsi-2','ppsi-3','ppsi-4','ppsi-5']},
 {id:'e2',course:'md',name:'Quiz 1',date:addDays(today,7),scope:['md-0','md-1']},
 {id:'e3',course:'ddp',name:'Midterm exam',date:addDays(today,42),scope:topics.filter(t=>t.course==='ddp').slice(0,6).map(t=>t.id)}, {id:'e4',course:'ddp',name:'Quiz 1',date:addDays(today,17),scope:['ddp-0','ddp-1']}, {id:'e5',course:'ddp',name:'Final exam',date:addDays(today,84),scope:topics.filter(t=>t.course==='ddp').slice(6).map(t=>t.id)}];
 const history=topics.filter(t=>t.reviews).map(t=>({topic:t.id,date:addDays(t.due,-3),rating:'good',minutes:t.minutes,dueBefore:addDays(t.due,-3),demo:true}));
 return {courses:cs,topics,exams,history,prepHistory:[],visualStyle:'studio',dayOverrides:{},prepStudyMinutes:45,prepReviewMinutes:30,dailyLimit:90,timeBudgetEnabled:false,dailyTopicLimit:2,setupMode:null,goalPlannerVersion:1};
};
let storageScope = "guest";
// View-only state: never stored with a personal workspace.
let sampleContext=null,welcomeOpen=false;
const scopedKey = base => storageScope === "guest" ? base : "bloom.account."+storageScope+"."+base;
let state;
try{state=JSON.parse(localStorage.getItem(scopedKey('bloom.study.v1')))}catch{}
if(!state){state=makeSeed();state.entryPending=true;}
if(!state.goalPlannerVersion){for(const t of state.topics){if(!t.learned||!t.due)continue;const h=state.history.filter(x=>x.topic===t.id).sort((a,b)=>a.date.localeCompare(b.date)).at(-1);if(h&&t.reviews>0&&t.interval>0)t.due=addDays(h.date,t.interval);else if(!t.reviews)t.due=addDays(t.learned,1)}state.goalPlannerVersion=1}
state.visualStyle=state.visualStyle==='minimal'?'minimal':'studio';state.prepHistory=Array.isArray(state.prepHistory)?state.prepHistory:[];state.dayOverrides=state.dayOverrides||{};state.prepStudyMinutes=Number(state.prepStudyMinutes)||45;state.prepReviewMinutes=Number(state.prepReviewMinutes)||30;
state.dailyTopicLimit=Number.isInteger(state.dailyTopicLimit)&&state.dailyTopicLimit>=1?Math.min(10,state.dailyTopicLimit):2;
let page='dashboard',filter='all',selectedDate=today,calendarMonth=parse(today),planCache=null,journeyId=null;
const course=id=>state.courses.find(c=>c.id===id)||{code:'?',name:'Unknown course',color:'#777',pale:'#eee',method:'mixed',icon:'•'};
const studyStrategies=Object.freeze({
 exam:{label:'Spaced repetition',description:'Review at intervals that adapt to your results. Pause a topic after a midterm or final if no upcoming exam needs it.'},
 longterm:{label:'Long-term learning',description:'Keep reviewing even after exams, for knowledge you want to remember in future courses.'},
 'exam-focused':{label:'Exam-focused',description:'Skip regular reviews. Follow the preparation plan for upcoming exams.'}
});
const normalizeStrategy=value=>Object.prototype.hasOwnProperty.call(studyStrategies,value)?value:'exam';
const studyStrategy=c=>normalizeStrategy(c?.reviewRetention);
const examFocused=t=>studyStrategy(course(t.course))==='exam-focused';
const strategyLabel=c=>studyStrategies[studyStrategy(c)].label;
function setCourseStrategy(c,value){c.reviewRetention=normalizeStrategy(value);planCache=null;}
function strategyField(id,value='exam'){
 const current=normalizeStrategy(value);
 return bloomHTML`<fieldset class="field strategy-field" id="${id}Choices"><legend>Study strategy</legend><div class="strategy-note"><b>Exam preparation is included in every strategy.</b><small>Add an exam date and select its topics. Your choice below controls regular reviews.</small></div><input type="hidden" id="${id}" value="${current}">${Object.entries(studyStrategies).map(([key,option])=>`<label class="strategy-option"><input type="radio" name="${id}Option" value="${key}" ${key===current?'checked':''}><span><b>${bloomT(option.label)}</b><small>${bloomT(option.description)}</small></span></label>`).join('')}<small>You can change this anytime. Your completed study history stays saved.</small></fieldset>`;
}
function bindStrategyField(id,onChange){
 const field=$('#'+id+'Choices'),value=$('#'+id);if(!field||!value)return;
 field.onchange=event=>{if(event.target.name!==id+'Option')return;value.value=normalizeStrategy(event.target.value);onChange?.(value.value);};
}
const save=()=>{
 planCache=null;
 if(sampleContext)return; // Sample edits stay in memory only.
 try{localStorage.setItem(scopedKey('bloom.study.v1'),JSON.stringify(state))}catch{}
 // Only committed state changes reach the optional account gateway.
 window.BloomCloud?.onLocalSave?.();
};
function scopeMode(e){return e.scopeMode==='all'?'all':e.scopeMode==='unknown'?'unknown':(e.scope||[]).length?'custom':'unknown'}
function scopeKnown(e){return scopeMode(e)!=='unknown'}
function examIncludes(e,t){return e.course===t.course&&(scopeMode(e)==='all'||(scopeMode(e)==='custom'&&(e.scope||[]).includes(t.id)))}
function scopeLabel(e){return scopeMode(e)==='all'?'All course topics':scopeKnown(e)?e.scope.length+' topic'+(e.scope.length===1?'':'s')+' selected':'Exam topics not selected'}
function assessmentKind(e){if(['midterm','final','quiz','other'].includes(e.kind))return e.kind;const n=e.name.toLowerCase();return /\b(uts|mid[ -]?term)\b|ujian tengah/.test(n)?'midterm':/\b(uas|final)\b|ujian akhir/.test(n)?'final':/\b(quiz|kuis)\b/.test(n)?'quiz':'other'}
function topicReviewPaused(t,when=today){if(examFocused(t))return true;if(studyStrategy(course(t.course))==='longterm')return false;const es=state.exams.filter(e=>e.course===t.course);return es.some(e=>validDate(e.date)&&e.date<when&&['midterm','final'].includes(assessmentKind(e))&&examIncludes(e,t))&&!es.some(e=>(!validDate(e.date)||e.date>=when)&&(!scopeKnown(e)||examIncludes(e,t)));}
function suggestScope(e,s=state){if(!validDate(e.date))return {ids:[],reason:'Add an assessment date first.'};const kind=assessmentKind(e),prior=s.exams.filter(x=>x.course===e.course&&x.id!==e.id&&validDate(x.date)&&x.date<e.date&&(kind==='final'?assessmentKind(x)==='midterm':kind==='quiz'?['quiz','midterm','final'].includes(assessmentKind(x)):false)).sort((a,b)=>b.date.localeCompare(a.date))[0];const ts=s.topics.filter(t=>t.course===e.course&&validDate(t.classDate)&&t.classDate<e.date&&(!prior||t.classDate>prior.date));const undated=s.topics.filter(t=>t.course===e.course&&!validDate(t.classDate)).length;return {ids:ts.map(t=>t.id),reason:(prior?'Classes after '+prior.name+' before '+e.name:'Classes before '+e.name)+(kind==='final'?' · Check if cumulative.':'. Verify with your syllabus.')+(undated?' '+undated+' undated topics need manual checking.':'')};}
let mappingCourse=null,mappingDraft=[],mappingBase='',mappingRetention='exam';
function mappingSnapshot(){return JSON.stringify([mappingDraft,mappingRetention])}
function mapDirty(){return mappingSnapshot()!==mappingBase}
function openAssessmentMapping(cid){if(!state.courses.length){notify('Add a course first.');return;}if(page==='mapping'&&mapDirty()&&!confirm(bloomT('Discard unsaved exam topic changes?')))return;mappingCourse=state.courses.some(c=>c.id===cid)?cid:(state.exams.find(e=>!scopeKnown(e))?.course||state.courses[0].id);mappingDraft=state.exams.filter(e=>e.course===mappingCourse).map(e=>({...e,scope:[...(e.scope||[])],scopeMode:scopeMode(e)})).sort((a,b)=>a.date.localeCompare(b.date));mappingRetention=studyStrategy(course(mappingCourse));mappingBase=mappingSnapshot();mobileMappingExam=null;closeModal();setPage('mapping');}
function mapChange(id,mode){let e=mappingDraft.find(e=>e.id===id);if(!e)return;if(mode==='suggest'){let x=suggestScope(e);if(!x.ids.length){notify('No dated topics to suggest. Select topics manually.');return;}e.scope=x.ids;e.scopeMode='custom';e.suggested=true;}else{e.scope=[];e.scopeMode=mode;delete e.suggested;}render();}
function saveMapping(){for(const d of mappingDraft){const e=state.exams.find(x=>x.id===d.id);if(e){e.scope=[...d.scope];e.scopeMode=scopeMode(d);delete d.suggested;}}const c=state.courses.find(c=>c.id===mappingCourse);if(c)setCourseStrategy(c,mappingRetention);mappingBase=mappingSnapshot();save();render();notify('Exam topics saved. Your study plan is updated.');}
function mapping(){const c=course(mappingCourse),ts=state.topics.filter(t=>t.course===mappingCourse),es=mappingDraft,unknown=es.filter(e=>!scopeKnown(e)).length;
$('#view').innerHTML=bloomHTML`<div class="heading"><div><button class="text-btn" data-page="assessments">← Assessments</button><h1>Select exam topics</h1><p>Choose a course and select the topics tested in each exam. A topic can belong to several exams.</p></div></div><section class="panel map-panel"><div class="map-toolbar"><div class="field"><label for="mapCourse">Course</label><select id="mapCourse">${courseOptions(mappingCourse)}</select></div>${es.length?bloomHTML`<button class="btn small" id="mapSuggest">Suggest exam topics</button>`:''}</div>${es.length? bloomHTML`<div class="map-hint"><span class="dot" style="background:${c.color}"></span><div><b>${unknown?unknown+' assessment'+(unknown===1?' needs':'s need')+' topic selection':bloomT('All exam topics selected')}</b><p>Suggestions use class dates. Check your syllabus (BRP) before saving.</p></div></div>${mobileMappingHTML(es,ts)}<div class="map-scroll"><table class="map-table"><thead><tr><th>Topic <small>${ts.length} topics</small></th>${es.map(e=>bloomHTML`<th><b>${esc(e.name)}</b><small>${validDate(e.date)?fmt(e.date):bloomT('Date missing')}</small><span class="map-status ${scopeKnown(e)?'known':'pending'}">${e.suggested?'Suggested · '+e.scope.length:scopeLabel(e)}</span>${e.suggested?`<small class="map-reason">${esc(suggestScope(e).reason)}</small>`:''}<div class="map-actions"><button class="text-btn" data-map-suggest="${esc(e.id)}" title="${esc(suggestScope(e).reason)}">Suggest</button><button class="text-btn" data-map-all="${esc(e.id)}">All topics</button><button class="text-btn" data-map-clear="${esc(e.id)}">Clear</button></div></th>`).join('')}</tr></thead><tbody>${ts.map(t=>`<tr><th><b>${esc(t.title)}</b><small>${t.classDate?fmt(t.classDate):'No class date'}</small></th>${es.map(e=>bloomHTML`<td><input type="checkbox" aria-label="${esc(t.title+' in '+e.name)}" data-map-exam="${esc(e.id)}" data-map-topic="${esc(t.id)}" ${examIncludes(e,t)?'checked':''}></td>`).join('')}</tr>`).join('')||bloomMarkup('<tr><td colspan="99">No topics yet. Add or import topics in Courses.</td></tr>')}</tbody></table></div><div class="map-footer">${strategyField('mapRetention',mappingRetention)}<button class="btn primary" data-map-save>Save exam topics</button></div>`:bloomMarkup('<div class="empty">No assessments for this course yet. Add a quiz or exam in Assessments first.</div>')}</section>`;
$('#mapCourse').onchange=()=>{const old=mappingCourse;openAssessmentMapping($('#mapCourse').value);if(mappingCourse===old)$('#mapCourse').value=old;};
if($('#mobileExamSelect'))$('#mobileExamSelect').onchange=()=>{mobileMappingExam=$('#mobileExamSelect').value;render();};
bindStrategyField('mapRetention',value=>mappingRetention=value);
if($('#mapSuggest'))$('#mapSuggest').onclick=()=>{let n=0;for(const e of es.filter(x=>!scopeKnown(x))){const x=suggestScope(e);if(x.ids.length){e.scope=x.ids;e.scopeMode='custom';e.suggested=true;n++;}}render();notify(n?n+' exams have suggested topics. Check and save.':'No dated topics to suggest. Select them manually.');};
}
function scopeFields(e,topics){return bloomHTML`<div class="field"><label for="scopeChoice">Which topics will be tested?</label><select id="scopeChoice"><option value="unknown" ${scopeMode(e)==='unknown'?'selected':''}>Choose later</option><option value="custom" ${scopeMode(e)==='custom'?'selected':''}>Select specific topics</option><option value="all" ${scopeMode(e)==='all'?'selected':''}>All course topics</option></select><small>Select the topics tested, or choose them later. Practice is planned 2 days before the exam (D−2), final review 1 day before (D−1). Midterms and finals also get earlier topic study.</small></div><div class="field" id="scopeChecks"><div class="checklist" id="scopeList">${topics.map(t=>`<label><input type="checkbox" value="${esc(t.id)}" ${(e.scope||[]).includes(t.id)?'checked':''}>${esc(t.title)}</label>`).join('')||bloomMarkup('<p>No topics yet.</p>')}</div></div>`;}
function initScopeChoice(){const update=()=>{$('#scopeChecks').hidden=$('#scopeChoice').value!=='custom';};$('#scopeChoice').onchange=update;update();}
function readScope(){const mode=$('#scopeChoice').value,scope=mode==='custom'?[...$('#scopeList').querySelectorAll('input:checked')].map(x=>x.value):[];if(mode==='custom'&&!scope.length){notify('Select a topic or choose Choose later.');return null;}return {scope,scopeMode:mode};}

const targetsFor=(t,when=today)=>state.exams.filter(e=>validDate(e.date)&&e.date>=when&&examIncludes(e,t)).sort((a,b)=>a.date.localeCompare(b.date));
const nextExam=(t,when=today)=>targetsFor(t,when)[0];
const examTopics=e=>state.topics.filter(t=>examIncludes(e,t));
const lastSession=t=>state.history.filter(h=>h.topic===t.id).sort((a,b)=>a.date.localeCompare(b.date)).at(-1);
const lastRating=t=>lastSession(t)?.rating;
const independent=t=>['good','easy'].includes(lastRating(t));
const assessmentStats=e=>{const ts=examTopics(e);return {total:ts.length,learned:ts.filter(t=>t.learned).length,reviewed:ts.filter(t=>t.learned&&t.reviews>0).length,independent:ts.filter(t=>t.learned&&independent(t)).length}};
const countdown=(d,when=today)=>{const n=dayDiff(d,when);return n===0?bloomT('Today'):n===1?bloomT('Tomorrow'):n<0?bloomText`${Math.abs(n)} days ago`:bloomText`${n} days left`};
const recentIndependent=(t,e)=>{const h=lastSession(t);return !!(h&&['good','easy'].includes(h.rating)&&h.date>=addDays(e.date,-3)&&h.date<e.date)};
function effectiveDue(t){
 if(!t.due||!t.learned)return t.due;const exam=nextExam(t);if(!exam||recentIndependent(t,exam))return t.due;
 const target=addDays(exam.date,-3),first=addDays(t.learned,1),last=lastSession(t),earliest=last&&addDays(last.date,1)>first?addDays(last.date,1):first,adjusted=target<earliest?earliest:target;
 return adjusted<t.due?adjusted:t.due;
}
function targetStatus(t,e=nextExam(t)){if(!e)return 'No exam date linked';const prep=topicPrepGroup(t,e);if(prep)return 'Topic preparation · '+fmt(prep.date);if(examFocused(t))return 'Exam-focused · Final review '+prepStatusLabel(prepStatus(examPrepItems(e)[1])).toLowerCase();if(!t.learned)return 'Learn this topic first';const n=scheduled(t),h1=examPrepItems(e)[1],status=prepStatus(h1);if(recentIndependent(t,e)&&(!n||n>=e.date))return 'Recent Good / Easy review completed';if(n&&n<e.date)return 'Topic review planned before exam';if(status==='Reserved')return 'Final review scheduled';if(status==='Completed')return 'Final review completed';return 'Needs a review slot before exam'}
function targetLine(t){if(topicReviewPaused(t)&&!examFocused(t))return bloomMarkup('<span class="target-line no-target">Exams passed · reviews paused</span>');const e=nextExam(t);return e?`<button class="target-line" data-goal="${esc(e.id)}"><span class="target-symbol">${uiIcon('goal',14)}</span> ${esc(e.name)} · ${fmt(e.date)} · ${countdown(e.date)}</button>`:bloomHTML`<button class="target-line no-target" data-open-mapping="${esc(t.course)}">Select exam topics</button>`}
function targetBlock(t){if(topicReviewPaused(t)&&!examFocused(t))return bloomHTML`<div class="target-block no-goal"><div><b>Reviews paused</b><small>Your linked exams have passed. Study history is saved.</small></div><button class="btn small" data-open-mapping="${esc(t.course)}">Select exam topics</button></div>`;const goals=targetsFor(t),e=goals[0];if(!e)return bloomHTML`<div class="target-block no-goal"><div><span class="target-kicker">TARGET ASSESSMENT</span><b>No upcoming exam linked</b><small>${examFocused(t)?bloomT('Regular reviews are off. Select exam topics to see exam preparation.'):bloomT('Select which exam tests this topic.')}</small></div><button class="btn small" data-open-mapping="${esc(t.course)}">Select exam topics</button></div>`;
return bloomHTML`<div class="target-block"><div class="target-date"><b>${parse(e.date).getDate()}</b><span>${fmt(e.date,{month:'short'})}</span></div><div class="target-main"><span class="target-kicker">NEXT TARGET</span><b>${esc(e.name)} · ${esc(course(e.course).code)}</b><small>${countdown(e.date)} · ${bloomT(targetStatus(t,e))}</small><small>${examPrepDates(e)}</small>${goals.length>1?bloomHTML`<small>Also assessed in ${goals.slice(1).map(x=>esc(x.name)+' · '+fmt(x.date)).join(', ')}</small>`:''}</div><button class="text-btn" data-goal="${esc(e.id)}">View goal →</button></div>`}

// Score eligible reviews; do not alter their ideal SRS dates or intervals.
const priority=(t,day)=>{
 const ideal=effectiveDue(t);
 if(!ideal)return 0;
 const exam=nextExam(t,day),until=exam?dayDiff(exam.date,day):999;
 const overdue=Math.max(0,dayDiff(day,ideal))*8;
 const examUrgency=Math.max(0,30-until)+Math.max(0,15-until)*4+(until<=2?100:0);
 const mastery=Number.isFinite(t.mastery)?Math.max(0,Math.min(3,t.mastery)):0;
 return overdue+examUrgency+(4-mastery)*3;
};
const dueSort=(a,b)=>priority(b,today)-priority(a,today)||effectiveDue(a).localeCompare(effectiveDue(b))||a.id.localeCompare(b.id);
const actualDue=()=>state.topics.filter(t=>t.learned&&t.due&&!topicReviewPaused(t)&&effectiveDue(t)<=today).sort(dueSort);
const completed=d=>state.history.filter(h=>h.date===d);
const completedPrep=d=>state.prepHistory.filter(h=>h.date===d);
const extraSessionsFor=d=>(state.extraSessions||[]).filter(x=>x.date===d);
const completedExtra=d=>extraSessionsFor(d).filter(x=>x.done);
const extraCourse=e=>state.courses.find(c=>c.id===e.course)||{code:'General study',color:'#78628f',pale:'#eee7f4'};
// Blocks always constrain the plan. The time budget is an optional second constraint.
const validBudget=n=>Number.isInteger(n)&&n>=10&&n<=600;
function normalizeStudyLimits(s){
 s.dailyTopicLimit=Number.isInteger(s.dailyTopicLimit)&&s.dailyTopicLimit>=1?Math.min(10,s.dailyTopicLimit):2;
 s.dailyLimit=validBudget(s.dailyLimit)?s.dailyLimit:90;
 if(typeof s.timeBudgetEnabled!=='boolean')s.timeBudgetEnabled=true;
 if(!s.dayOverrides||typeof s.dayOverrides!=='object'||Array.isArray(s.dayOverrides))s.dayOverrides={};
 for(const [day,o] of Object.entries(s.dayOverrides)){
  if(!o||typeof o!=='object'||Array.isArray(o)){delete s.dayOverrides[day];continue;}
  if(typeof o.timeBudgetEnabled!=='boolean')o.timeBudgetEnabled=true;
  o.slots=Number.isInteger(o.slots)&&o.slots>=1?Math.min(10,o.slots):s.dailyTopicLimit;
  o.minutes=validBudget(o.minutes)?o.minutes:s.dailyLimit;
 }
 return s;
}
function studyLimits(s,d){
 const o=s.dayOverrides?.[d],enabled=o?.timeBudgetEnabled??(o?true:s.timeBudgetEnabled!==false);
 const storedMinutes=validBudget(o?.minutes)?o.minutes:validBudget(s.dailyLimit)?s.dailyLimit:90;
 return {slots:o?.slots??s.dailyTopicLimit,timeBudgetEnabled:enabled,storedMinutes,minutes:enabled?storedMinutes:Infinity};
}
const dayLimits=d=>state.__bpxUnavailable?.includes(d)?{...studyLimits(state,d),slots:0,minutes:0}:studyLimits(state,d);
const capacityText=(slots,minutes)=>Math.max(0,slots)+' free block'+(slots===1?'':'s')+(Number.isFinite(minutes)?' · '+Math.max(0,minutes)+' min available':' · No time limit');
const usedSlots=d=>completed(d).length+completedPrep(d).length+completedExtra(d).length;
const usedMinutes=d=>completed(d).reduce((n,h)=>n+h.minutes,0)+completedPrep(d).reduce((n,h)=>n+h.minutes,0)+completedExtra(d).reduce((n,h)=>n+h.minutes,0);
const prepKey=(e,stage,day)=>e.id+'|'+stage+'|'+day;
const prepDone=k=>state.prepHistory.some(h=>h.keys.includes(k));
function examPrepItems(e){return [{key:prepKey(e,'study',addDays(e.date,-2)),stage:'study',date:addDays(e.date,-2),minutes:state.prepStudyMinutes,exam:e},{key:prepKey(e,'review',addDays(e.date,-1)),stage:'review',date:addDays(e.date,-1),minutes:state.prepReviewMinutes,exam:e}]}
function prepGroups(day){
 const pending=state.exams.filter(e=>validDate(e.date)).flatMap(examPrepItems).filter(x=>x.date===day&&!prepDone(x.key));
 const map=new Map();for(const x of pending){const cid=x.exam.course;if(!map.has(cid))map.set(cid,{course:cid,date:day,items:[],minutes:0});const g=map.get(cid);g.items.push(x);g.minutes+=x.minutes}
 return [...map.values()].sort((a,b)=>Math.min(...a.items.map(x=>dayDiff(x.exam.date,day)))-Math.min(...b.items.map(x=>dayDiff(x.exam.date,day)))||a.course.localeCompare(b.course));
}
function fixedPrepPlanFor(day){
 let {slots,minutes}=dayLimits(day);slots=Math.max(0,slots-usedSlots(day));minutes=Math.max(0,minutes-usedMinutes(day));
 const groups=prepGroups(day),booked=[],conflicts=[],extras=[],extraConflicts=[],pendingExtra=extraSessionsFor(day).filter(x=>!x.done);
 if(day<today)return {booked,conflicts,missed:groups,extras,extraConflicts,extraMissed:pendingExtra,slots:0,minutes:0};
 for(const g of groups){if(slots>=1&&minutes>=g.minutes){booked.push({...g,status:'booked'});slots--;minutes-=g.minutes}else conflicts.push({...g,status:'conflict'})}
 // Do not fill leftover time with ordinary reviews when mandatory sessions do not fit.
 if(conflicts.length){slots=0;minutes=0}
 for(const x of pendingExtra){if(slots>=1&&minutes>=x.minutes){extras.push(x);slots--;minutes-=x.minutes;}else extraConflicts.push(x);}
 return {booked,conflicts,missed:[],extras,extraConflicts,extraMissed:[],slots,minutes};
}
// Major exam topic preparation is a separate layer; D−2/D−1 stay fixed.
const majorExam=e=>['midterm','final'].includes(assessmentKind(e));
const prepDays=e=>Number.isInteger(e.prepDays)&&e.prepDays>=3&&e.prepDays<=60?e.prepDays:14;
const prepTopicsPerBlock=e=>Number.isInteger(e.prepTopicsPerBlock)&&e.prepTopicsPerBlock>=1&&e.prepTopicsPerBlock<=3?e.prepTopicsPerBlock:2;
const prepStart=e=>addDays(e.date,-prepDays(e));
const prepEnd=e=>addDays(e.date,-3);
// Prefer completion by D−7 for the default 14-day preparation period.
// For custom periods, reserve roughly the latter half as a buffer, until D−3.
const prepPreferredEnd=e=>addDays(e.date,-Math.max(3,Math.ceil(prepDays(e)/2)));
const groupId=g=>g.id||g.course;
const groupScope=g=>[...new Map(g.items.flatMap(x=>x.stage==='distributed'?examTopics(x.exam).filter(t=>x.topicIds.includes(t.id)):examTopics(x.exam)).map(t=>[t.id,t])).values()];
// Translate internal scheduling states only at the presentation boundary.
const prepStatusLabel=status=>status==='Reserved'?'Scheduled':status==='Conflict'?'Over study limit':status;
const majorPrepStatusLabel=status=>({
 'Map topics first':'Select exam topics',
 'Insufficient capacity':'Not enough study time',
 'Outside planning window':'Beyond planning window',
 'Preparation window ended':'Preparation period ended'
}[status]||status);
const prepStageLabel=stage=>bloomT(stage==='distributed'?'Topic prep':stage==='study'?'Practice (D−2)':'Final review (D−1)');
const examPrepDates=e=>bloomText`Practice: ${fmt(addDays(e.date,-2))} · Final review: ${fmt(addDays(e.date,-1))}`;
const groupLabel=g=>g.items.map(x=>prepStageLabel(x.stage)+' · '+x.exam.name).join(' / ');
const prepStatus=x=>prepDone(x.key)?'Completed':x.date<today?'Missed':fixedPrepPlanFor(x.date).booked.some(g=>g.items.some(i=>i.key===x.key))?'Reserved':'Conflict';
function coveredExamTopics(e){
 const start=prepStart(e),end=today<e.date?today:e.date,covered=new Set();
 for(const t of examTopics(e)){
  const latest=state.history.filter(h=>h.topic===t.id&&h.date>=start&&h.date<=end).sort((a,b)=>a.date.localeCompare(b.date)).at(-1);
  if(latest&&['good','easy'].includes(latest.rating))covered.add(t.id);
  if(state.prepHistory.some(h=>h.date>=start&&h.date<=end&&h.keys.some(k=>k.split('|')[0]===e.id)&&h.covered.includes(t.id)))covered.add(t.id);
 }
 return covered;
}
function buildDistributedPlan(pending,pins){
 const byDate={},byExam={},capacity=new Map(),horizon=addDays(today,365);
 const room=day=>{
  if(!capacity.has(day)){
   const p=fixedPrepPlanFor(day);
   const r={slots:p.slots,minutes:p.minutes,topics:new Set()};
   // Honor feasible explicit review dates before placing flexible preparation.
   for(const t of pending.filter(t=>pins.get(t.id)===day).sort((a,b)=>priority(b,day)-priority(a,day)||a.id.localeCompare(b.id))){
    if(r.slots&&r.minutes>=t.minutes){r.slots--;r.minutes-=t.minutes;r.topics.add(t.id);}
   }
   capacity.set(day,r);
  }
  return capacity.get(day);
 };
 const exams=state.exams.filter(e=>validDate(e.date)&&majorExam(e)).sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
 for(const e of exams){
  const topics=examTopics(e),covered=coveredExamTopics(e),start=prepStart(e),end=prepEnd(e),first=start>today?start:today;
  // Unintroduced material first, then weaker topics; preserve course order for ties.
  const todo=topics.filter(t=>!covered.has(t.id)).sort((a,b)=>Number(!!a.learned)-Number(!!b.learned)||((!lastRating(a)&&a.__bpxConfidence&&a.__bpxConfidence!=='unknown')?({low:0,medium:1,high:2}[a.__bpxConfidence]??0):(a.mastery||0))-((!lastRating(b)&&b.__bpxConfidence&&b.__bpxConfidence!=='unknown')?({low:0,medium:1,high:2}[b.__bpxConfidence]??0):(b.mastery||0))||(({hard:2,normal:1,easy:0}[b.__bpxDifficulty]??1)-({hard:2,normal:1,easy:0}[a.__bpxDifficulty]??1)));
  const max=prepTopicsPerBlock(e),groups=[],missing=[];
  const preferredEnd=prepPreferredEnd(e);
  const info=byExam[e.id]={start,end,preferredEnd,total:topics.length,covered:[...covered],groups,missing,status:'Plan fits'};
  if(e.date<today){info.status='Assessment passed';continue;}
  if(!scopeKnown(e)||!topics.length){info.status='Map topics first';continue;}
  if(!todo.length){info.status='All topics covered';continue;}
  if(first>horizon){info.status='Outside planning window';continue;}
  if(first>end){missing.push(...todo.map(t=>t.id));info.status='Preparation window ended';continue;}
  const last=end<horizon?end:horizon,days=Array.from({length:dayDiff(last,first)+1},(_,i)=>addDays(first,i));
  const earlyDays=days.filter(d=>d<=preferredEnd),bufferDays=days.filter(d=>d>preferredEnd);
  const estimated=Math.ceil(todo.length/max);
  let index=0;
  while(todo.length){
   // Spread the initial batches over the earlier window, not up to D−3.
   const preferred=estimated===1?0:Math.round(Math.min(index,estimated-1)*Math.max(0,earlyDays.length-1)/(estimated-1));
   const alreadyUsed=(a,b)=>Number(groups.some(g=>g.date===a))-Number(groups.some(g=>g.date===b));
   const earlyOrder=[...earlyDays].sort((a,b)=>alreadyUsed(a,b)||Math.abs(dayDiff(a,earlyDays[preferred]))-Math.abs(dayDiff(b,earlyDays[preferred]))||a.localeCompare(b));
   // Only use the buffer if the next topic cannot fit in the early window.
   // Split a batch before spilling over; the earliest available buffer day wins.
   let chosen=null;
   for(const ordered of [earlyOrder,bufferDays]){
    for(let n=Math.min(max,todo.length);n>=1&&!chosen;n--){
     const batch=todo.slice(0,n),minutes=batch.reduce((sum,t)=>sum+t.minutes,0);
     const day=ordered.find(d=>{const r=room(d);return r.slots>0&&r.minutes>=minutes&&batch.every(t=>!r.topics.has(t.id)&&!completed(d).some(h=>h.topic===t.id)&&!completedPrep(d).some(h=>h.covered.includes(t.id)));});
     if(day)chosen={day,batch,minutes};
    }
    if(chosen)break;
   }
   if(!chosen){missing.push(todo.shift().id);continue;}
   const {day,batch,minutes}=chosen,topicIds=batch.map(t=>t.id),r=room(day);
   const key=prepKey(e,'distributed',day)+'|'+topicIds.map(encodeURIComponent).join(',');
   const g={id:key,course:e.course,date:day,status:'booked',minutes,items:[{key,stage:'distributed',date:day,minutes,exam:e,topicIds}]};
   (byDate[day]??=[]).push(g);groups.push(g);
   r.slots--;r.minutes-=minutes;topicIds.forEach(id=>r.topics.add(id));todo.splice(0,batch.length);index++;
  }
  groups.sort((a,b)=>a.date.localeCompare(b.date));
  if(missing.length)info.status='Insufficient capacity';
 }
 return {byDate,byExam};
}
function prepPlanFor(day,distribution=plan().distribution){
 const p=fixedPrepPlanFor(day),groups=distribution.byDate[day]||[];
 return {...p,booked:[...p.booked,...groups],slots:p.slots-groups.length,minutes:p.minutes-groups.reduce((n,g)=>n+g.minutes,0)};
}
const distributedScheduled=(t,day,distribution=plan().distribution)=>(distribution.byDate[day]||[]).some(g=>g.items[0].topicIds.includes(t.id));
const distributedCompleted=(t,day)=>completedPrep(day).some(h=>h.stage==='distributed'&&h.covered.includes(t.id));
const majorPreparation=e=>plan().distribution.byExam[e.id];
const topicPrepGroup=(t,e)=>majorExam(e)?majorPreparation(e)?.groups.find(g=>g.items[0].topicIds.includes(t.id)):null;

// Keep the original due date for spaced repetition; allocate a separate actionable date.
// Recomputed each time the app opens or data changes. Missed reviews cannot stay on a past date.
// Manual scheduling is a preference for the next review, not a change to its SRS due date.
function earliestReview(t){const first=addDays(t.learned,1),last=lastSession(t),after=last?addDays(last.date,1):first;return after>first?after:first;}
function manualDateReason(t,day){
 if(!t||!t.learned||!t.due)return 'Only learned topics with a pending review can be moved.';
 if(examFocused(t))return 'This course uses Exam-focused. Add an extra study session instead.';
 if(topicReviewPaused(t))return 'This topic is paused because its mapped exams have finished.';
 if(!validDate(day))return 'Choose a valid date.';
 if(day<today)return 'Reviews cannot be scheduled in the past.';
 if(day>addDays(today,90))return 'Choose a date within the 90-day planning window.';
 if(day<earliestReview(t))return 'Choose at least one day after learning or your last completed review.';
 if(completed(day).some(h=>h.topic===t.id))return 'This topic was already reviewed on that date.';
 const exam=nextExam(t);if(exam&&day>=exam.date&&!recentIndependent(t,exam))return 'Choose a date before '+exam.name+' ('+fmt(exam.date)+').';
 return '';
}
function validManualDate(t){return t.manualDate&&!manualDateReason(t,t.manualDate)?t.manualDate:null;}
function buildPlan(){
 const pending=state.topics.filter(t=>t.learned&&t.due&&!topicReviewPaused(t)),remaining=new Set(pending.map(t=>t.id)),byDate={},dateById={},unplaced=[];
 const pins=new Map(pending.map(t=>[t.id,validManualDate(t)]));
 const distribution=buildDistributedPlan(pending,pins);
 for(let i=0;i<91&&remaining.size;i++){
  const day=addDays(today,i),prep=prepPlanFor(day,distribution);let capacity=prep.minutes,slots=prep.slots;
  byDate[day]=[];
  const order=(a,b)=>priority(b,day)-priority(a,day)||effectiveDue(a).localeCompare(effectiveDue(b))||a.id.localeCompare(b.id);
  const allocate=t=>{if(slots>0&&t.minutes<=capacity&&!distributedScheduled(t,day,distribution)&&!distributedCompleted(t,day)){capacity-=t.minutes;slots--;remaining.delete(t.id);dateById[t.id]=day;byDate[day].push(t);}};
  // Required D−2/D−1 blocks have already reserved capacity. Respect an exact manual date when it still fits.
  pending.filter(t=>remaining.has(t.id)&&pins.get(t.id)===day).sort(order).forEach(allocate);
  const eligible=pending.filter(t=>remaining.has(t.id)&&(pins.get(t.id)?pins.get(t.id)<=day:effectiveDue(t)<=day&&(!t.notBefore||t.notBefore<=day))&&!completed(day).some(h=>h.topic===t.id)).sort(order);
  eligible.forEach(allocate);
 }
 for(const t of pending)if(remaining.has(t.id)&&(pins.get(t.id)||effectiveDue(t))<=addDays(today,90))unplaced.push(t);
 return {byDate,dateById,unplaced,distribution};
}
const plan=()=>planCache||(planCache=buildPlan());
const scheduled=t=>plan().dateById[t.id]||null;
const forDate=d=>plan().byDate[d]||[];
const events=d=>{let ts=forDate(d).map(t=>({id:t.id,course:t.course,title:t.title,type:'review'}));let es=state.exams.filter(e=>e.date===d).map(e=>({course:e.course,title:e.name,type:'exam',assessmentType:assessmentKind(e)}));let hs=completed(d).map(h=>state.topics.find(t=>t.id===h.topic)).filter(Boolean).map(t=>({course:t.course,title:t.title,type:'done'}));const pp=prepPlanFor(d);let prep=[...pp.booked,...pp.conflicts,...pp.missed].map(g=>({course:g.course,title:groupLabel(g),type:g.status==='conflict'?'conflict':d<today?'missed':'prep'}));let ph=completedPrep(d).map(h=>({course:h.course,title:h.label,type:'done',calendarActivity:'preparation'}));const cls=state.topics.filter(t=>t.classDate===d).map(t=>({course:t.course,title:'Class: '+t.title,type:'class'}));const extra=extraSessionsFor(d).map(x=>({id:x.id,course:x.course,title:x.title,type:x.done?'extra-done':d<today?'extra-missed':pp.extraConflicts.some(z=>z.id===x.id)?'extra-conflict':'extra'}));const dl=deadlinesOn(d).map(x=>({id:x.id,course:x.course,title:x.title,type:"deadline",deadline:x}));return [...es,...dl,...prep,...extra,...ts,...cls,...ph,...hs]};
// The mascot is purely presentational; completed sessions still control garden growth.
function bloomOwl(pose='idle',placement=''){
 const safePose=['idle','study','garden','complete'].includes(pose)?pose:'idle';
 return bloomHTML`<img class="bloom-owl bloom-owl--${safePose}${placement?' bloom-owl--'+esc(placement):''}" src="assets/owl-${safePose}.png" alt="" aria-hidden="true" width="192" height="192" decoding="async">`;
}
let bloomToastTimer;
function notify(msg,variant=''){
 msg=bloomT(msg);
 const t=$('#toast');clearTimeout(bloomToastTimer);
 t.classList.toggle('bloom-toast',variant==='bloom');
 if(variant==='bloom')t.innerHTML=`${bloomOwl('complete','toast')}<span>${esc(msg)}</span>`;
 else t.textContent=msg;
 t.classList.add('show');bloomToastTimer=setTimeout(()=>{t.classList.remove('show');t.classList.remove('bloom-toast');},variant==='bloom'?4200:3000);
}
function setPage(p,c='all'){if(page==='mapping'&&p!=='mapping'&&mapDirty()&&!confirm(bloomT('Discard unsaved exam topic changes?')))return;if(page==='setup'&&p!=='setup'&&featureCtx){if(draft&&JSON.stringify(draft)!==draftBase&&!confirm(bloomT('Leave this editor and discard unsaved changes?')))return;draft=null;featureCtx=null;}if(page==='calendar'&&p!=='calendar'){calMoveId=null;calMoveSemester=null;calDragging=false;}const changed=page!==p;page=p;filter=c;render();if(changed&&typeof window.scrollTo==='function')window.scrollTo(0,0)}
const navs=[['dashboard','overview','Overview'],['calendar','calendar','Calendar'],['courses','courses','Courses'],['assessments','assessment','Assessments'],['grades','grades','Grades'],['garden','seed','My garden'],['settings','settings','Settings']];
