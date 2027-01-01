/* UX additions. All original scheduler actions and existing feature UI remain intact. */
(function(){
'use strict';
const view=()=>document.getElementById('view');
const icon=(size=17)=>`<svg class="bloom-icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/></svg>`;
const h=(text)=>esc(String(text));
const uiCopy=text=>h(bloomT(text));
const detail=(title,content,extra='')=>`<details class="bux-disclosure ${extra}"><summary>${icon(15)}<span>${uiCopy(title)}</span>${uiIcon('chevron',13)}</summary><div class="bux-detail-body">${content}</div></details>`;
const paragraphs=items=>items.map(([a,b])=>`<p><b>${uiCopy(a)}</b> ${uiCopy(b)}</p>`).join('');
const guideData={
 dashboard:{label:'Your study space',intro:'Start here for the study sessions you can do today.',tip:'Record learning after studying something new. Review recalls it later. Extra study adds practice without changing review intervals.',items:[
 ['Record learning','After a lecture or self-study, record a topic and the date you first learned it. Regular reviews are planned if its course strategy enables them.'],
 ['Review','Revisit a learned topic using its suggested method. Your rating changes the next recommended date.'],
 ['Extra study','Book an additional practice session. It uses a study block, but does not alter spaced-repetition intervals.'],
 ['Today’s focus','Complete the planned blocks in any order. The calendar shows what is coming next. If your plan is full, Bloom may move flexible reviews.']]},
 courses:{label:'Courses & topics',intro:'Organize your semester without filling every field at once.',tip:'Add just one course and topic to begin. You can import a syllabus or add topics as you go.',items:[
 ['Add or import','Create a course manually or import a syllabus (BRP). Review imported rows before saving. Add credits when you know them.'],
 ['Topics','Separate material into manageable lecture topics. Record the date you first learn each one.'],
 ['Spaced repetition','Regular reviews adapt to your ratings; they may pause when all mapped major exams have passed.'],
 ['Long-term learning','Keep reviewing knowledge after exams have finished.'],
 ['Exam-focused','Switch off regular reviews and follow exam preparation instead; extra study is still available.'],
 ['Exam topics','Link topics to the assessments that test them. This helps Bloom prioritize the correct material.']]},
 review:{label:'Spaced repetition & review',intro:'Recall the material before you check your notes.',items:[
 ['Review method','Follow the practice instructions in the review session. Bloom does not generate or test your course content automatically.'],
 ['Again','You could not recall or solve it without help. The next recommended interval is short.'],
 ['Hard','You needed hints or made mistakes. Use a shorter increase in the review interval.'],
 ['Good','You recalled or solved it independently. Bloom increases the interval.'],
 ['Easy','You recalled or solved it with ease. Bloom increases the interval further.'],
 ['Recommended vs scheduled','Recommended dates follow your rating and exam needs. Scheduled dates also account for actual availability. A projected timeline is an estimate, not a commitment.']]},
 calendar:{label:'Study calendar',intro:'See your reviews, study blocks, assessments and deadlines together.',tip:'Dates can move when your study limits are full. Open a topic’s review timeline to see its recommended and scheduled dates.',items:[
 ['Review dates','The recommended date reflects review intervals and exam needs. The scheduled date is an available study slot.'],
 ['Moving reviews','Choose Move from a review or drag it on desktop. A date must fit your limits and any exam constraints.'],
 ['Required preparation','Practice and final review dates stay fixed before linked assessments. Major exams also get earlier topic preparation.'],
 ['Deadline vs assessment','Add a deadline for work to submit; add an assessment to link tested topics and plan exam preparation.'],
 ['Schedule details','Inspect the generated plan. If a date cannot fit, adjust the relevant daily capacity rather than trying to do everything.'],
 ['Calendar filters','Combine a course and an activity. When you select Assessments, a type filter appears. Filters hide calendar items only; all activities still count toward study limits.']]},
 assessments:{label:'Assessments & exam prep',intro:'Bloom uses assessment dates and tested topics to prepare the study schedule.',tip:'Add the exam date, then select its tested topics. Bloom can plan preparation around those topics and your study limits.',items:[
 ['Select exam topics','Choose exactly which topics each quiz, midterm or final tests. You can update the list whenever the syllabus changes.'],
 ['Exam readiness','The percentage shows topics last rated Good or Easy. It is a learning indicator, not a predicted exam score.'],
 ['Preview preparation','Adjust topic confidence, difficulty, estimated minutes and dates when you cannot study. Review the draft before applying it to your plan.'],
 ['Confidence and difficulty','Confidence is an initial estimate for unrated topics. Recorded ratings take precedence; difficulty helps estimate study time.'],
 ['Preparation days','Major exams receive topic-study blocks ahead of the exam. Required practice (two days before) and final review (one day before) are fixed. Capacity conflicts are shown rather than silently moved.'],
 ['Deadlines tab','Track things to submit separately from exams. Add a deadline, mark it done, or plan work from its details. The urgent count includes deadlines due within three days or overdue.']]},
 grades:{label:'Grades & GPA',intro:'Track actual results and explore possible outcomes separately.',tip:'Enter grades as they are released. Simulated scores and projected GPA are estimates; they never replace confirmed grades.',items:[
 ['Current grade','The weighted average of the assessment components with recorded scores. Unreleased scores are not counted as zero.'],
 ['Confirmed GPA','Uses final letter grades and credits (SKS) entered for courses. It includes only confirmed courses.'],
 ['Projected GPA','Combines confirmed grades with complete score simulations. Coverage tells you how many credits are included. Set the projection grading scale to your own university rules.'],
 ['Target GPA / target score','Set the result you want. Bloom calculates what you need on remaining credits or assessments, provided their weights and credits are entered.'],
 ['What-if simulator','Try different possible scores for pending assignments or exams without recording them as actual grades.']]},
 cumulative:{label:'Cumulative GPA & graduation',intro:'Plan your cumulative GPA across multiple semesters.',items:[
 ['Semester history','Add completed semesters with actual GPA and credits (SKS). CGPA is credit-weighted, not a simple mean of semester GPAs.'],
 ['Current semester','Enter the expected GPA for all planned credits in this term. Treat it as a scenario until grades are confirmed.'],
 ['Graduation goal','Set the target GPA and total credits required by your program. Bloom estimates the average GPA required across the remaining credits.'],
 ['Forecast','Try a future average GPA. A target above 4.00 is not achievable on a 4.00 scale with the credits entered.'],
 ['Honors','Check your university’s full cum laude rules; the calculator plans GPA only.']]},
 garden:{label:'My garden',intro:'Watch your learning progress grow with completed study.',tip:'Each completed study session contributes to your garden. Missing a day never removes your flowers.',items:[
 ['Grow flowers','Complete a review, required preparation or extra study block. Your garden reflects recorded sessions, not how many times you open the app.'],
 ['Course beds','Each course has its own plot. Select a bed to explore its recorded learning activity.'],
 ['Take a rest','Missed days do not remove flowers. Your garden is progress, not a streak you have to protect.']]},
 settings:{label:'Settings, accounts & help',intro:'Choose a study workload that fits your own timetable.',tip:'Set a daily block limit and optionally a time budget. You can adjust a single day from Calendar without changing every day.',items:[
 ['Study limits','The block limit restricts daily sessions. If enabled, the minute budget adds a second limit. Study durations are estimates.'],
 ['Adjust a day','Use the day-specific limit from Calendar or Today’s focus for unusually busy days.'],
 ['Checks and conflicts','Fixed exam preparation cannot be moved automatically. If it does not fit, adjust limits or your study plan.'],
 ['Your data','Guest progress stays in this browser; sign in when account sync is configured. Sample semester is only for experimenting and does not change your workspace.']]}
};
const guideIcon={dashboard:'overview',courses:'courses',review:'refresh',calendar:'calendar',assessments:'assessment',grades:'grades',cumulative:'grades',garden:'seed',settings:'settings'};
const guidesForPage=p=>({dashboard:'dashboard',mapping:'assessments',setup:featureCtx?.origin||'settings'}[p]||p);
const pageHref={dashboard:'dashboard',courses:'courses',review:'dashboard',calendar:'calendar',assessments:'assessments',grades:'grades',cumulative:'grades',garden:'garden',settings:'settings'};
const learningActions=()=>paragraphs(guideData.dashboard.items.slice(0,3));
function journeySteps(){
 const named=onboardingSteps()[0].done,hasTopic=state.courses.length>0&&state.topics.length>0,
 learned=state.topics.some(t=>t.learned),reviewed=state.history.length>0,
 exam=state.exams.length>0,grade=state.gradeItems.some(g=>g.score!==null)||state.courses.some(c=>c.letter);
 return [
 {name:'Set up your semester',desc:'Name it, add one course, then add a topic.',done:named&&hasTopic,page:'courses'},
 {name:'Record your first learning session',desc:'Record the material after class or self-study.',done:learned,page:'dashboard'},
 {name:'Complete your first review',desc:'When a review is scheduled, try recalling it and choose a rating.',done:reviewed,page:'calendar'},
 {name:'Prepare for your first assessment',desc:'Enter its date and select the topics it tests.',done:exam,page:'assessments',optional:true},
 {name:'Plan your academic goals',desc:'Track grades or explore GPA scenarios when you are ready.',done:grade,page:'grades',optional:true}
 ];
}
function helpHTML(selected='start'){
 const steps=journeySteps(),startOpen=selected==='start';
 return bloomHTML`<div id="bux-help-center"><p class="helper">Learn one feature at a time. You can return to this guide whenever you need it.</p><details class="bux-guide-section bux-get-started" ${startOpen?'open':''}><summary><span class="bux-guide-icon">${uiIcon('seed',19)}</span><span><b>Getting started</b><small>${bloomT(sampleContext?'Try these steps in the sample, then create your own semester.':'A simple path through your first days.')}</small></span>${uiIcon('chevron',16)}</summary><div class="bux-guide-body"><ol class="bux-journey-list">${steps.map((s,i)=>bloomHTML`<li><span class="bux-journey-mark ${!sampleContext&&s.done?'done':''}">${!sampleContext&&s.done?uiIcon('check',14):i+1}</span><div><b>${uiCopy(s.name)}${s.optional?bloomMarkup(' <small>· Optional</small>'):''}</b><p>${uiCopy(s.desc)}</p><button type="button" class="text-btn" data-bux-nav="${s.page}">Open ${s.page==='dashboard'?bloomT('Overview'):bloomT(guideData[s.page]?.label||'page')} ${uiIcon('arrow',13)}</button></div></li>`).join('')}</ol>${sampleContext?'':bloomHTML`<button type="button" class="text-btn" data-bux-checklist>Show setup checklist ${uiIcon('arrow',13)}</button>`}</div></details>${Object.entries(guideData).map(([key,g])=>bloomHTML`<details class="bux-guide-section" ${selected===key?'open':''}><summary><span class="bux-guide-icon">${uiIcon(guideIcon[key],19)}</span><span><b>${uiCopy(g.label)}</b><small>${uiCopy(g.intro)}</small></span>${uiIcon('chevron',16)}</summary><div class="bux-guide-body">${paragraphs(g.items)}<button type="button" class="text-btn" data-bux-nav="${key==='cumulative'?'cumulative':pageHref[key]}">Open ${key==='review'?bloomT('Overview'):key==='cumulative'?bloomT('Cumulative GPA planner'):bloomT(g.label)} ${uiIcon('arrow',14)}</button></div></details>`).join('')}<div class="modal-actions"><button type="button" class="btn primary" data-close>Done</button></div></div>`;
}
function openHelp(key){openModal('Help &amp; guide',helpHTML(guideData[key]||key==='start'?key:'start'));}
/* The first-visit advice is separate from study state. It is never synced or recorded as learning. */
const preferences=new WeakMap();
let lastVisit=null;
function tipsFor(s){let p=preferences.get(s);if(!p){p={seen:new Set(),hidden:new Set()};if(!sampleContext)try{const saved=JSON.parse(localStorage.getItem(scopedKey('bloom.uxTips.v1.'+s.semesterId))||'[]');if(Array.isArray(saved))p.hidden=new Set(saved.filter(x=>typeof x==='string'));}catch{}preferences.set(s,p);}return p;}
function overviewHint(){
 if(sampleContext)return {key:'dashboard',text:guideData.dashboard.tip};
 if(!state.courses.length||state.guideDismissed)return null;
 if(!state.topics.some(t=>t.learned))return {key:'dashboard-learn',text:'After class, record one topic you have learned. Bloom can then plan your first review.'};
 if(!state.history.length){
  const available=forDate(today),future=state.topics.filter(t=>t.learned&&scheduled(t)).map(t=>scheduled(t)).sort()[0];
  const tip=available.length?'Your first review is ready. Try recalling the material without your notes, then select the rating that fits.':future?bloomText`Your first review is planned for ${fmt(future)}. You don’t have to relearn everything today.`:'Regular reviews are not planned yet. Check your course strategy, exam topics and available study time.';
  return {key:'dashboard-review',text:tip};
 }
 if(!state.exams.length)return {key:'dashboard-exam',text:'When your exam dates are announced, add an assessment and select tested topics so Bloom can prepare a plan.'};
 if(!state.gradeItems.length&&!state.courses.some(c=>c.letter))return {key:'dashboard-grades',text:'When scores are released, use Grades to track results and explore your target GPA. This is optional.'};
 return {key:'dashboard',text:guideData.dashboard.tip};
}
function getTip(){
 if(page==='dashboard')return overviewHint();
 if(page==='assessments'&&view()?.querySelector('#bpx-tab-deadlines[aria-selected="true"]'))return {key:'assessments',text:'Add deadlines for assignments and submissions. Use Assessments for exams that need preparation.'};
 const g=guideData[page];return g?.tip?{key:page,text:g.tip}:null;
}
function shouldShowTip(p,key){
 if(!key||p.hidden.has(key))return false;
 if(lastVisit?.prefs===p&&lastVisit.key===key)return lastVisit.visible;
 if(p.seen.has(key))return false;
 p.seen.add(key);return true;
}
function hintHTML(t,guide){
 return bloomHTML`<aside class="bux-first-tip" data-bux-tip="${h(t.key)}" aria-label="Helpful tip"><span class="bux-tip-icon">${icon(18)}</span><div><p>${uiCopy(t.text)}</p><button type="button" class="text-btn" data-bux-help="${h(guide)}">Learn more ${uiIcon('arrow',12)}</button></div><button type="button" class="bux-dismiss" data-bux-dismiss="${h(t.key)}" aria-label="Dismiss this tip">Got it</button></aside>`;
}
function insertTip(){
 const root=view(),p=tipsFor(state),t=getTip(),key=t?.key,visible=shouldShowTip(p,key);
 lastVisit={prefs:p,key,visible};
 if(!visible||!root||!t)return;
 const anchor=page==='dashboard'?root.querySelector('.today-head')||root.querySelector('.studio-hero'):root.querySelector('.heading');
 if(anchor)anchor.insertAdjacentHTML('afterend',hintHTML(t,guidesForPage(page)));
}
/* Explain actual scheduling inputs, without claiming a single cause when several constraints apply. */
function reviewExplanation(t){
 const r={kind:'normal',recommended:t?.due||null,scheduled:null,notes:[],day:null};
 if(!t?.learned){r.kind='unlearned';r.notes.push('Record first learning to start regular reviews for an eligible course.');return r;}
 if(!t.due){r.kind='waiting';r.notes.push('No review date has been generated for this topic. Check the course strategy and review history.');return r;}
 r.recommended=effectiveDue(t);r.scheduled=scheduled(t);
 if(examFocused(t)){r.kind='focused';r.notes.push('This course uses Exam-focused. Regular reviews are off; use assessment preparation or extra study.');return r;}
 if(topicReviewPaused(t)){r.kind='paused';r.notes.push('Regular reviews are paused after mapped exams have passed. Your study history is saved.');return r;}
 const ex=nextExam(t);
 if(ex&&r.recommended<t.due)r.notes.push(bloomText`The recommended date moved earlier from ${fmt(t.due)} because ${ex.name} is approaching.`);
 if(t.manualDate&&r.scheduled===t.manualDate){r.kind='manual';r.notes.push(bloomText`You manually selected ${fmt(t.manualDate)}, and it fits your study plan.`);return r;}
 const pin=validManualDate(t);
 let eligible=[today,pin||r.recommended,pin?'':(t.notBefore||'')].filter(Boolean).sort().at(-1);
 r.day=eligible;
 if(r.recommended<today)r.notes.push('The recommended date has passed. Bloom does not schedule a new review in the past.');
 if(t.notBefore&&t.notBefore>r.recommended)r.notes.push(bloomText`You postponed this review until ${fmt(t.notBefore)} or later.`);
 if(t.manualDate&&r.scheduled!==t.manualDate){
   const valid=validManualDate(t);r.notes.push(valid?bloomText`Your requested date (${fmt(t.manualDate)}) no longer fits the current plan.`:bloomText`Your previous requested date is no longer eligible: ${bloomT(manualDateReason(t,t.manualDate))}`);
 }
 if(!r.scheduled||r.scheduled>eligible){
   r.kind=r.scheduled?'deferred':'waiting';
   if(eligible<=addDays(today,90)){
    const pp=prepPlanFor(eligible),regular=forDate(eligible),limits=dayLimits(eligible);
    const room=pp.slots-regular.length,minutes=pp.minutes-regular.reduce((sum,x)=>sum+x.minutes,0);
    const label=fmt(eligible);
    if(distributedScheduled(t,eligible)||distributedCompleted(t,eligible))r.notes.push(bloomText`On ${label}, this topic is already covered by a topic-preparation block.`);
    else{
     const parts=[];if(pp.booked.length)parts.push((pp.booked.length===1?bloomText`${pp.booked.length} exam-prep block`:bloomText`${pp.booked.length} exam-prep blocks`));if(pp.extras.length)parts.push((pp.extras.length===1?bloomText`${pp.extras.length} extra study block`:bloomText`${pp.extras.length} extra study blocks`));if(regular.length)parts.push((regular.length===1?bloomText`${regular.length} regular review`:bloomText`${regular.length} regular reviews`));if(usedSlots(eligible))parts.push((usedSlots(eligible)===1?bloomText`${usedSlots(eligible)} completed block`:bloomText`${usedSlots(eligible)} completed blocks`));
     if(parts.length)r.notes.push(bloomText`On ${label}, the plan includes ${parts.join(', ')}.`);
     if(pp.conflicts.length)r.notes.push(bloomText`Required exam preparation cannot fit on ${label}. Bloom reserves this day instead of assigning ordinary reviews.`);
     else if(limits.slots===0)r.notes.push(bloomText`No study blocks are available on ${label}.`);
     else if(room<=0)r.notes.push(bloomText`No study block remains on that date (daily limit: ${limits.slots}).`);
     else if(minutes<t.minutes)r.notes.push(bloomText`The review needs ${t.minutes} minutes, but only ${Math.max(0,minutes)} minutes remain within that day’s time budget.`);
     else r.notes.push('The scheduler checks available blocks, urgency, and assessment preparation before allocating a review.');
    }
   }
   if(!r.scheduled)r.notes.push(eligible>addDays(today,90)?'The next eligible date lies outside the 90-day planning window.':'No eligible review slot has been allocated within the next 90 days. Check study limits and any exam-prep conflicts.');
   else r.notes.push(bloomText`The next allocated slot is ${fmt(r.scheduled)}. The original spaced-repetition interval is preserved.`);
 }else if(r.scheduled){
   r.kind=r.scheduled>r.recommended?'deferred':'normal';
   r.notes.push(bloomText`The review fits on ${fmt(r.scheduled)} with your current study limits and preparation plan.`);
 }
 return r;
}
function explanationHTML(t){
 const r=reviewExplanation(t);
 return bloomHTML`<div class="bux-date-pair"><div><small>Recommended</small><b>${r.recommended?h(fmt(r.recommended)):'—'}</b></div><span aria-hidden="true">${uiIcon('arrow',16)}</span><div><small>Scheduled</small><b>${r.scheduled?h(fmt(r.scheduled)):bloomT(r.kind==='paused'||r.kind==='focused'?'Paused':'Not scheduled')}</b></div></div>${r.notes.map(n=>`<p>${uiCopy(n)}</p>`).join('')}`;
}
function replanExplanation(topics){
 if(!topics.length)return '';
 return detail('Why were reviews moved?',`<div class="bux-replan-list">${topics.map(t=>bloomHTML`<details class="bux-topic-reason"><summary><b>${h(course(t.course).code+' · '+t.title)}</b><small>${scheduled(t)?h(fmt(scheduled(t))):bloomT('Needs a slot')} ${uiIcon('chevron',12)}</small></summary><div>${explanationHTML(t)}<button type="button" class="text-btn" data-timeline="${h(t.id)}">Review timeline ${uiIcon('arrow',13)}</button></div></details>`).join('')}</div>`);
}
const pageDetails={
 courses:['Study strategies explained',()=>paragraphs(guideData.courses.items.slice(2,5))],
 calendar:['How are dates chosen?',()=>paragraphs(guideData.calendar.items.slice(0,3))],
 grades:['Understand your GPA calculation',()=>paragraphs(guideData.grades.items.slice(0,4))],
 assessments:['Understand exam readiness & preparation',()=>paragraphs(guideData.assessments.items.slice(1,5))],
 garden:['How does my garden grow?',()=>paragraphs(guideData.garden.items)],
 settings:['How study limits work',()=>paragraphs(guideData.settings.items.slice(0,3))]
};
const append=(el,markup,where='beforeend')=>{if(el&&!el.querySelector('.bux-disclosure'))el.insertAdjacentHTML(where,markup);};
function decoratePage(){
 const root=view();if(!root)return;
 insertTip();
 if(page==='dashboard'){
  const actions=root.querySelector('.today-footer'),replan=root.querySelector('.replan-note');
  if(actions&&!root.querySelector('.bux-learning-actions'))actions.insertAdjacentHTML('afterend',detail('Which study action should I use?',learningActions(),'bux-learning-actions'));
  if(replan)replan.insertAdjacentHTML('afterend',replanExplanation(actualDue().filter(t=>scheduled(t)!==today)));
 }else if(page==='calendar'){
  const selected=root.querySelector('.cal-list');
  const shifted=bcalFilterList(forDate(selectedDate),'reviews').filter(t=>t.manualDate||scheduled(t)!==effectiveDue(t));
  if(selected&&shifted.length)append(selected,replanExplanation(shifted).replace('Why were reviews moved?','Why these review dates?'));
  append(root.querySelector('.calendar-wrap'),detail(pageDetails.calendar[0],pageDetails.calendar[1]()));
 }else if(page==='grades'){
  append(root.querySelector('#bpx-gpa-overview'),detail(pageDetails.grades[0],pageDetails.grades[1]()));
 }else if(page==='assessments'){
  append(root.querySelector('.bpx-readiness'),detail(pageDetails.assessments[0],pageDetails.assessments[1]()));
  append(root.querySelector('#bpx-planning'),detail('How to use the preparation preview',paragraphs(guideData.assessments.items.slice(2,5))));
 }else if(page==='courses'||page==='garden'||page==='settings'){
  const head=root.querySelector('.heading'),d=pageDetails[page];
  if(page==='garden')append(root.querySelector('.garden-map-panel'),detail(d[0],d[1]()));
  else if(page==='settings')append(root.querySelector('.settings'),detail(d[0],d[1]()));
  else if(head&&d)head.insertAdjacentHTML('afterend',detail(d[0],d[1](),'bux-page-disclosure'));
  if(page==='settings'){
   const original=root.querySelector('[data-show-guide]');if(original)original.insertAdjacentHTML('afterend',settingsActionRow('bux-help','courses','Help & guide','Find instructions for every feature.'));
  }
 }else if(page==='mapping'){
  const head=root.querySelector('.heading');if(head)head.insertAdjacentHTML('afterend',detail('Why select exam topics?',paragraphs([guideData.courses.items[5],guideData.assessments.items[0],guideData.assessments.items[4]]),'bux-page-disclosure'));
 }
}
const oldRender=render;
render=function(){
 oldRender();
 if(!sampleContext&&(welcomeOpen||state.entryPending===true)){lastVisit=null;return;}
 if(!document.getElementById('bux-help-top')){
  const top=document.querySelector('.topright');if(top)top.insertAdjacentHTML('afterbegin',bloomHTML`<button type="button" id="bux-help-top" class="bux-top-help" data-bux-help aria-label="Help and guide">${icon(18)}<span>Help</span></button>`);
 }
 decoratePage();
};
const oldMobileMore=mobileMore;
mobileMore=function(){oldMobileMore();const l=document.getElementById('modal')?.querySelector('.mobile-more-list');if(l)l.insertAdjacentHTML('beforeend',bloomHTML`<button type="button" class="mobile-more-row" data-bux-help=""><span class="mobile-more-icon">${icon(22)}</span><span><b>Help &amp; guide</b><small>How to use every feature</small></span><span aria-hidden="true">›</span></button>`);};
/* Collapsed just-in-time help in existing dialogues, no interrupting coach marks. */
let timelineTopic=null;
const oldTimeline=timeline;
timeline=function(id){const t=state.topics.find(x=>x.id===id);timelineTopic=t||null;try{return oldTimeline(id);}finally{timelineTopic=null;}};
const modalGuide={
 'Record learning':['Which learning should I record?',()=>learningActions()],
 'Review session':['What do the review ratings mean?',()=>paragraphs(guideData.review.items.slice(1,6))],
 'Add extra study':['How is extra study different?',()=>learningActions()],
 'Edit extra study':['How is extra study different?',()=>learningActions()],
 'Add a topic':['How do I choose a review method?',()=>paragraphs([['Concept or active recall','Try recalling facts, definitions or explanations without looking at notes.'],['Problem solving or coding practice','Solve a problem or write and test a small program yourself.'],['Mixed practice','Combine recall and application. You can change the review method later.']])],
 'Add course':['Which study strategy should I choose?',()=>paragraphs(guideData.courses.items.slice(2,5))],
 'Edit course':['Which study strategy should I choose?',()=>paragraphs(guideData.courses.items.slice(2,5))],
 'Add an assessment':['How will Bloom prepare me?',()=>paragraphs(guideData.assessments.items.slice(0,5))],
 'Edit assessment':['How will Bloom prepare me?',()=>paragraphs(guideData.assessments.items.slice(0,5))],
 'Assessment goal':['What does readiness mean?',()=>paragraphs(guideData.assessments.items.slice(0,2))],
 'Topic preparation':['How does topic preparation work?',()=>paragraphs(guideData.assessments.items.slice(2,5))],
 'Required exam preparation':['Why are these dates fixed?',()=>paragraphs([guideData.assessments.items[4]])],
 'Projection grading scale':['Which grade scale should I use?',()=>paragraphs([guideData.grades.items[2]])],
 'Cumulative GPA planner':['How are GPA and graduation goals calculated?',()=>paragraphs(guideData.cumulative.items)],
 'Review unavailable today':['Why can’t I start now?',()=>paragraphs([guideData.settings.items[0],guideData.calendar.items[2]])]
};
const oldOpenModal=openModal;
openModal=function(title,body){
 oldOpenModal(title,body);
 const modal=document.getElementById('modal');
 if(!modal)return;
 if(title==='Review timeline'&&timelineTopic){const target=modal.querySelector('.timeline-summary')||modal.querySelector('.modal-head');target?.insertAdjacentHTML('afterend',detail('Why this review date?',explanationHTML(timelineTopic)));return;}
 if(title==='Cumulative GPA planner'){
  const header=modal.querySelector('#bpx-history-planner .bpx-history-intro');
  if(header)header.insertAdjacentHTML('afterend',detail(modalGuide[title][0],modalGuide[title][1](),'bux-modal-disclosure'));
  return;
 }
 const note=modalGuide[title]||(title.startsWith('Study limit for ')?['How daily limits work',()=>paragraphs(guideData.settings.items.slice(0,3))]:null);if(note)modal.querySelector('.modal-head')?.insertAdjacentHTML('afterend',detail(note[0],note[1](),'bux-modal-disclosure'));
};
const originalRate=rate;
rate=function(id,rating){
 const count=state.history.length;originalRate(id,rating);
 if(state.history.length===count)return;
 const t=state.topics.find(x=>x.id===id);if(!t)return;
 const due=effectiveDue(t),next=scheduled(t);
 const when=topicReviewPaused(t)?'Regular reviews are paused.':next===due?'Next review: '+fmt(next)+'.':next?'Recommended '+fmt(due)+' · scheduled '+fmt(next)+'.':'No available review slot yet.';
 notify('Review recorded · '+KEYS[rating]+'. '+when,'bloom');
};
const oldNotify=notify;
notify=function(msg,variant=''){
 if(typeof msg==='string'&&msg.startsWith('Review planned for '))msg='First learning saved. '+msg;
 else if(msg==='Topic saved. No review slot yet.')msg='First learning saved. No available review slot yet; check your study limits.';
 return oldNotify(msg,variant);
};
document.addEventListener('click',ev=>{
 const b=ev.target.closest?.('button');if(!b)return;const d=b.dataset;
 if('buxHelp'in d){ev.preventDefault();openHelp(d.buxHelp||guidesForPage(page));}
 else if(d.buxDismiss){
  const p=tipsFor(state);p.hidden.add(d.buxDismiss);if(!sampleContext)try{localStorage.setItem(scopedKey('bloom.uxTips.v1.'+state.semesterId),JSON.stringify([...p.hidden]));}catch{}if(lastVisit?.prefs===p&&lastVisit.key===d.buxDismiss)lastVisit.visible=false;
  const tip=b.closest('.bux-first-tip');tip?.remove();
  // Move focus to the persistent help affordance rather than losing it after dismissal.
  const help=document.getElementById('bux-help-top');if(help?.getClientRects().length)help.focus({preventScroll:true});else {const heading=view()?.querySelector('h1');if(heading){heading.setAttribute('tabindex','-1');heading.focus({preventScroll:true});}}
 }
 else if(d.buxNav){closeModal();if(d.buxNav==='cumulative'){setPage('grades');if(page==='grades')view()?.querySelector('[data-bpx-cumulative]')?.click();}else setPage(d.buxNav);}
 else if('buxChecklist'in d){closeModal();state.guideDismissed=false;save();setPage('dashboard');}
},true);
// Refresh only the current view; preserve welcome, sample and guest state.
render();
})();
