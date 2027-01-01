// Bloom | 04-dashboard-calendar.js
function studioHero(planCount,planMinutes,doneCount,limit,pp,planned,focus){
 const urgent=pendingDeadlines(),dueFirst=urgent.length&&(deadlineLate(urgent[0])||!planCount);
 const learned=state.topics.some(t=>t.learned);
 const action=pp.conflicts.length?bloomHTML`<button class="btn primary studio-cta" data-day-limit="${today}">Resolve today's plan</button>`:dueFirst?bloomHTML`<button class="btn primary studio-cta" data-edit-deadline="${esc(urgent[0].id)}">View next deadline</button>`:pp.booked.length?bloomHTML`<button class="btn primary studio-cta" data-prep="${esc(groupId(pp.booked[0]))}" data-prep-date="${today}">Start exam prep</button>`:planned.length?bloomHTML`<button class="btn primary studio-cta" data-review="${esc(planned[0].id)}">Start next review</button>`:pp.extras.length?bloomHTML`<button class="btn primary studio-cta" data-edit-extra="${esc(pp.extras[0].id)}">View extra study</button>`:pp.extraConflicts.length?bloomHTML`<button class="btn primary studio-cta" data-edit-extra="${esc(pp.extraConflicts[0].id)}">Reschedule extra study</button>`:learned?bloomHTML`<button class="btn primary studio-cta" data-page="calendar">View upcoming study</button>`:bloomHTML`<button class="btn primary studio-cta" data-first-learn>Record learning</button>`;
 return bloomHTML`<section class="studio-hero" aria-label="Today's study overview"><div class="studio-content"><div class="studio-date"><span class="studio-sun">${uiIcon('calendar',17)}</span><span>${fmt(today,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</span></div><div class="studio-title-row"><h1>Your study space<span>.</span></h1>${bloomOwl(focus.status==='All done'?'complete':'idle','hero')}</div><p>${pp.conflicts.length?bloomT('Required exam blocks need attention.'):pp.extraConflicts.length?bloomT('An extra session needs a new slot.'):planCount?(planCount===1?bloomText`${planCount} study block remaining today · ${planMinutes} min`:bloomText`${planCount} study blocks remaining today · ${planMinutes} min`):bloomT(focus.message)}</p>${urgent.length?bloomHTML`<button class="studio-deadline-line" data-edit-deadline="${esc(urgent[0].id)}">${uiIcon('clock',16)} <span>${urgent.length} deadline${urgent.length===1?'':'s'} to finish${urgent.some(deadlineLate)?' · overdue':''}</span><span aria-hidden="true">›</span></button>`:''}<div class="studio-actions">${action}</div></div>${gardenWidget(doneCount,planCount,pp.conflicts.length+pp.extraConflicts.length)}</section>`;
}
// Upcoming goals lead; desktop columns size independently.
const overviewMedia=typeof window.matchMedia==='function'?window.matchMedia('(max-width:900px)'):null;
const overviewExpanded={progress:false};

function overviewDashboardGrid(cards,compact=overviewMedia?.matches??false){
 const {today,ahead,journey,exams,progress}=cards;
 const timeline=bloomHTML`
  <details class="overview-expand overview-timeline" id="overviewProgress" ${overviewExpanded.progress?'open':''}>
   <summary>${uiIcon('grades',19)}<span><b>Review timeline</b><small>See your next review intervals</small></span></summary>
   <div class="overview-expand-body">${journey}</div>
  </details>`;

 const columns=compact
  ? bloomHTML`<div class="overview-columns overview-mobile-order">${today}${ahead}${progress}${timeline}</div>`
  : bloomHTML`<div class="overview-columns overview-desktop-order">
      <div class="overview-column">${today}${progress}${timeline}</div>
      <div class="overview-column">${ahead}</div>
     </div>`;

 return `<div class="overview-rebalanced">${exams}${columns}</div>`;
}
if(overviewMedia){
 const onOverviewLayoutChange=()=>{if(page==='dashboard')render();};
 if(typeof overviewMedia.addEventListener==='function')overviewMedia.addEventListener('change',onOverviewLayoutChange);
 else if(typeof overviewMedia.addListener==='function')overviewMedia.addListener(onOverviewLayoutChange);
}
function dailyFocusState({done,remaining,minutes,learned,conflicts,deadlines,attention,otherActivities,deferred}){
 const total=done+remaining,percent=total?Math.round(done/total*100):null;
 const remainingText=remaining===1?bloomText`${remaining} study block to do · ${minutes} min remaining`:bloomText`${remaining} study blocks to do · ${minutes} min remaining`;
 let status,message;
 if(conflicts){status='Resolve conflict';message=remaining?remainingText+' · Check your study limits.':'Some study sessions do not fit today’s limits.';}
 else if(deadlines){status='Deadline due';message=remaining?remainingText:'No study blocks left; check your deadlines.';}
 else if(attention){status='Check your plan';message=remaining?remainingText:'Some study needs attention. Check the plan below.';}
 else if(remaining){status='Ready to study';message=remainingText;}
 else if(otherActivities){status='Activities today';message='No study blocks left; check your calendar for classes or exams.';}
 else if(done){status='All done';message='You finished your scheduled blocks.';}
 else if(deferred){status='Reviews replanned';message='Your due reviews have been moved to later dates.';}
 else if(learned){status='Rest day';message='No study blocks scheduled today.';}
 else {status='Start learning';message='No topics recorded as learned yet.';}
 return {total,percent,status,message};
}
function dailyProgressHTML(done,remaining,used,limits,focus){
 if(!focus.total)return '';
 const time=limits.timeBudgetEnabled?used+'/'+limits.storedMinutes+' min':used+' min';
 return bloomHTML`<div class="focus-progress"><div class="focus-progress-head"><div><strong>${done}<span> / ${focus.total}</span></strong><small>study blocks completed</small></div><div class="focus-time"><b>${time}</b><small>estimated study time</small><small>Max ${limits.slots} blocks/day</small></div></div><div class="focus-meter" role="progressbar" aria-label="Daily study block progress" aria-valuemin="0" aria-valuemax="${focus.total}" aria-valuenow="${done}" aria-valuetext="${done} of ${focus.total} scheduled study blocks completed"><div class="focus-meter-fill" style="width:${focus.percent}%"></div></div><div class="focus-progress-foot"><small>${remaining?(remaining===1?bloomText`${remaining} scheduled block remaining`:bloomText`${remaining} scheduled blocks remaining`):focus.status==='All done'?bloomT('All scheduled blocks completed'):bloomT('No scheduled blocks remaining')}</small><b>${focus.percent}%</b></div></div>`;
}
function dailyEmptyHTML(focus){
 if(focus.total)return '';
 if(focus.status==='Rest day')return bloomHTML`<div class="focus-empty"><b>Take a little break.</b><p>You’re all caught up! Check What’s ahead for your next study sessions.</p></div>`;
 if(focus.status==='Start learning')return bloomHTML`<div class="focus-empty"><b>Record your first topic</b><p>Choose a topic and enter the date you first studied it.</p><button class="btn primary" data-first-learn>Record learning →</button></div>`;
 return '';
}
function dashboard(){
 if(!sampleContext&&state.setupMode==='personal'&&!state.courses.length){
  const garden=gardenToday(),blooms=garden.filter(entry=>entry.bloom).length;
  const next=onboardingSteps().find(step=>!step.optional&&!step.done);
  $('#view').innerHTML=bloomHTML`<section class="studio-hero starter-hero" aria-label="Your study space"><div class="studio-content"><div class="studio-date"><span class="studio-sun">${uiIcon('calendar',17)}</span><span>${fmt(today,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</span></div><div class="studio-title-row"><h1>Your study space<span>.</span></h1>${bloomOwl('garden','hero')}</div><p>Start with one course and grow your garden as you learn.</p><div class="studio-actions"><button class="btn primary studio-cta" ${next.action}>${next.button}</button></div></div>${gardenWidget(blooms,garden.length-blooms,0,true)}</section>${guideHTML(true)}`;
  return;
 }
 const due=actualDue(),done=completed(today),prepDoneToday=completedPrep(today),pp=prepPlanFor(today),doneCount=usedSlots(today),used=usedMinutes(today),planned=forDate(today),later=due.filter(t=>scheduled(t)!==today),missed=due.filter(t=>t.due<today),limits=dayLimits(today),limit=limits.slots,learned=state.topics.filter(t=>t.learned).length;
 const risks=state.topics.filter(t=>t.learned&&t.due&&!topicReviewPaused(t)&&nextExam(t)&&!recentIndependent(t,nextExam(t))&&(!scheduled(t)||scheduled(t)>=nextExam(t).date)&&!['Reserved','Completed'].includes(prepStatus(examPrepItems(nextExam(t))[1])));
 const missedPrep=state.exams.filter(e=>e.date>=today).flatMap(examPrepItems).filter(x=>x.date<today&&!prepDone(x.key));
 const planCount=planned.length+pp.booked.length+pp.extras.length,planMinutes=planned.reduce((n,t)=>n+t.minutes,0)+pp.booked.reduce((n,g)=>n+g.minutes,0)+pp.extras.reduce((n,x)=>n+x.minutes,0);
 const prepRisks=state.exams.filter(e=>e.date>=today&&majorExam(e)&&['Insufficient capacity','Preparation window ended'].includes(majorPreparation(e)?.status));
 const missedExtra=state.extraSessions.filter(x=>!x.done&&x.date<today);
 const focus=dailyFocusState({done:doneCount,remaining:planCount,minutes:planMinutes,learned,conflicts:pp.conflicts.length+pp.extraConflicts.length,deadlines:pendingDeadlines().length,attention:later.some(t=>!scheduled(t))||missedPrep.length||risks.length||prepRisks.length||missedExtra.length,deferred:later.length,otherActivities:state.exams.some(e=>e.date===today)||state.topics.some(t=>t.classDate===today)});
 const nextExams=state.exams.filter(e=>e.date>=today).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,3);
 const focusHTML=bloomHTML`<section class="panel today-panel">
   <div class="today-head"><div><div class="today-heading"><h2>Today's focus</h2><span class="today-chip">${focus.status==='Reviews replanned'?bloomT('Reviews rescheduled'):focus.status}</span></div><p>${focus.message}</p></div><button class="text-btn" data-day-limit="${today}">Daily study limit ↗</button></div>
   ${todayDeadlinesHTML()}${dailyProgressHTML(doneCount,planCount,used,limits,focus)}
   ${doneCount>limit||used>limits.minutes?bloomMarkup('<div class="risk-note">Completed study exceeds your current daily limit. Your progress is still saved.</div>'):''}
   <div class="focus-tasks">${pp.conflicts.map(g=>prepCard(g)).join('')}${pp.booked.map(g=>prepCard(g)).join('')}${planned.map(miniTask).join('')}${pp.extraConflicts.map(x=>extraCard(x,'conflict')).join('')}${pp.extras.map(x=>extraCard(x)).join('')}${dailyEmptyHTML(focus)}${prepDoneToday.map(prepDoneCard).join('')}${done.map(doneTask).join('')}${completedExtra(today).map(x=>extraCard(x,'done')).join('')}</div>
   ${later.length?bloomHTML`<div class="replan-note"><span>${uiIcon('refresh',20)}</span><div><b>${later.some(t=>!scheduled(t))?(later.length===1?bloomText`${later.length} due review waiting for study time`:bloomText`${later.length} due reviews waiting for study time`):(later.length===1?bloomText`${later.length} due review moved to later days`:bloomText`${later.length} due reviews moved to later days`)}</b><small>${missed.length?bloomText`${missed.length} missed from earlier dates.`+' ':''}Your ${limit}-block limit is protected; exam prep takes priority.</small></div><button class="text-btn" data-page="calendar">See plan →</button></div>`:''}
   ${conflictNote(today)}${prepRisks.length?bloomHTML`<div class="risk-note"><b>Exam preparation needs attention.</b> Some topics have no available preparation slot. <button class="text-btn" data-goal="${esc(prepRisks[0].id)}">View plan →</button></div>`:''}${missedPrep.length?bloomHTML`<div class="risk-note"><b>${missedPrep.length} required preparation session${missedPrep.length===1?' was':'s were'} missed.</b> The fixed dates are preserved. Check the assessment before its exam. <button class="text-btn" data-goal="${esc(missedPrep[0].exam.id)}">View goal →</button></div>`:''}${risks.length?bloomHTML`<div class="risk-note"><b>${risks.length} topic${risks.length===1?'':'s'} may miss an exam deadline.</b> Increase your limit or review time in Settings.</div>`:''}
   ${missedExtra.length?bloomHTML`<div class="risk-note"><b>Missed extra study</b> ${missedExtra.map(x=>bloomHTML`<button class="text-btn" data-edit-extra="${esc(x.id)}">${esc(x.title)} · Reschedule →</button>`).join(' ')}</div>`:''}
   <div class="today-footer">${focus.status==='Start learning'?'':'<button class="btn" data-first-learn>'+uiIcon('plus',15)+' Record learning</button>'}<button class="btn" data-add-extra="${today}">${uiIcon("plus",15)} Extra study</button><span>Extra study uses a block without changing review intervals.</span></div>
 </section>`;
 const aheadHTML=`<div class="ahead-column">${nextWeekHTML()}</div>`;
 const journey=journeyHTML();
 const examsHTML=bloomHTML`<section class="panel overview-exams"><div class="panel-head"><div><h2>Your upcoming goals</h2><p>What your reviews are preparing you for</p></div><button class="text-btn" data-add-exam>${uiIcon("plus",15)} Add</button></div>${nextExams.length?`<div class="overview-goal-list" style="--goal-count:${nextExams.length}">${nextExams.map(e=>examRow(e)).join('')}</div>`:bloomMarkup('<div class="empty"><strong>No assessments yet</strong>Add an exam when the date is announced.</div>')}</section>`;
 const progressHTML=bloomHTML`<section class="panel overview-progress"><div class="panel-head"><div><h2>Course progress</h2><p>${learned} of ${state.topics.length} topics learned</p></div><button class="text-btn" data-page="courses">Courses →</button></div>${state.courses.map(c=>{const a=state.topics.filter(t=>t.course===c.id),l=a.filter(t=>t.learned).length,p=a.length?Math.round(l/a.length*100):0;return `<div class="summary-row"><b><span class="dot" style="background:${c.color};margin-right:7px"></span>${esc(c.code)}</b><span class="helper">${p}%</span><div class="track"><div style="background:${c.color};width:${p}%"></div></div></div>`}).join('')}</section>`;
 $('#view').innerHTML=`${studioHero(planCount,planMinutes,doneCount,limit,pp,planned,focus)}${guideHTML()}${overviewDashboardGrid({today:focusHTML,ahead:aheadHTML,journey,exams:examsHTML,progress:progressHTML})}`;
 const sel=$('#journeySelect');if(sel)sel.onchange=()=>{journeyId=sel.value;render()};
 const progressDetail=$('#overviewProgress');
 if(progressDetail)progressDetail.ontoggle=()=>{overviewExpanded.progress=progressDetail.open;};
}
// Calendar move mode: native desktop drag/drop, plus click/tap destinations and keyboard buttons.
let calMoveId=null,calMoveSemester=null,calDragging=false,calUndo=null,calHoverDay=null;
function calendarSemesterKey(){return state.semesterId||state.semesterName||'current';}
function calendarMoveTopic(){return calMoveSemester===calendarSemesterKey()?state.topics.find(t=>t.id===calMoveId&&t.learned&&t.due):null;}
function checkCalendarMove(t,day){
 const reason=manualDateReason(t,day);if(reason)return {ok:false,reason};
 if(scheduled(t)===day)return {ok:true,same:true,reason:'Already scheduled here.'};
 const pp=prepPlanFor(day),other=forDate(day).filter(x=>x.id!==t.id);
 if(distributedScheduled(t,day)||distributedCompleted(t,day))return {ok:false,reason:"This topic already has preparation on this date."};
 if(pp.conflicts.length)return {ok:false,reason:'Required exam prep exceeds this day’s limit. Resolve that first.'};
 if(other.length>=pp.slots)return {ok:false,reason:'This day is full. Choose a day with an available study block.'};
 if(other.reduce((n,x)=>n+x.minutes,0)+t.minutes>pp.minutes)return {ok:false,reason:'Not enough study minutes left on this day.'};
 return {ok:true,reason:'Available — move review to '+fmt(day)};
}
function calendarMoveNotice(){
 const t=calendarMoveTopic();
 if(t)return bloomHTML`<div class="cal-move-strip active"><span class="cal-grip large" aria-hidden="true"></span><div class="cal-move-copy"><b>Moving ${esc(t.title)}</b><span>${esc(course(t.course).code)} · ${t.minutes} min · choose a highlighted date</span></div><button class="btn small" data-cancel-cal-move>Cancel</button></div>`;
 const undo=calUndo&&calUndo.semester===calendarSemesterKey()&&state.topics.some(t=>t.id===calUndo.id&&(t.manualDate||null)===calUndo.after&&(t.notBefore||null)===calUndo.afterNotBefore&&t.reviews===calUndo.reviews);
 if(undo)return bloomHTML`<div class="cal-move-strip success"><span class="cal-move-icon">${uiIcon('check',17)}</span><div class="cal-move-copy"><b>${esc(calUndo.message)}</b><span>Schedule updated. Your spaced repetition interval is unchanged.</span></div><button class="btn small" data-undo-cal-move>Undo</button></div>`;
 return bloomHTML`<div class="cal-move-strip"><span class="cal-grip large" aria-hidden="true"></span><div class="cal-move-copy"><b>Move reviews directly on the calendar</b><span>Use Move on a review and select a date, or drag a review on desktop. Required exam preparation stays fixed.</span></div></div>`;
}
function refreshCalendarMove(){
 const t=calendarMoveTopic(),box=$('#calendarMoveNotice');
 if(box)box.innerHTML=calendarMoveNotice();
 const grids=[$('#calendarGrid'),$('#mobileWeekGrid')].filter(Boolean);if(!grids.length)return;
 grids.forEach(grid=>{grid.classList.toggle('move-active',!!t);
 grid.querySelectorAll('[data-cal-drop]').forEach(cell=>{
  cell.classList.remove('can-drop','cannot-drop','same-drop','drop-hover','drop-denied');
  cell.removeAttribute('title');const header=cell.querySelector('[data-date]');if(header)header.removeAttribute('title');
  if(!t)return;
  const check=checkCalendarMove(t,cell.dataset.calDrop);
  cell.classList.add(check.same?'same-drop':check.ok?'can-drop':'cannot-drop');
  cell.title=check.reason;if(header)header.title=check.reason;
 });});
 $('#view').querySelectorAll('[data-cal-move]').forEach(b=>{b.classList.toggle('moving',!!t&&b.dataset.calMove===t.id);b.setAttribute('aria-pressed',String(!!t&&b.dataset.calMove===t.id));});
}
function startCalendarMove(id,dragging=false){
 const t=state.topics.find(x=>x.id===id&&x.learned&&x.due);if(!t)return false;
 calMoveId=id;calMoveSemester=calendarSemesterKey();calDragging=dragging;calHoverDay=null;
 refreshCalendarMove();return true;
}
function cancelCalendarMove(){calMoveId=null;calMoveSemester=null;calDragging=false;calHoverDay=null;refreshCalendarMove();}
function setMoveUndo(t,after,message,from){
 calUndo={semester:calendarSemesterKey(),id:t.id,old:t.manualDate||null,oldNotBefore:t.notBefore||null,after,afterNotBefore:null,reviews:t.reviews,from,message};
}
function moveCalendarTopic(id,day){
 const t=state.topics.find(x=>x.id===id),check=checkCalendarMove(t,day);
 if(!check.ok){notify(check.reason);return false;}
 if(check.same){cancelCalendarMove();selectedDate=day;calendarMonth=parse(day);render();return true;}
 const from=scheduled(t),old=t.manualDate||null,oldNotBefore=t.notBefore||null;
 setMoveUndo(t,day,'Moved to '+fmt(day),from);
 t.manualDate=day;t.notBefore=null;planCache=null;
 if(scheduled(t)!==day){t.manualDate=old;t.notBefore=oldNotBefore;calUndo=null;planCache=null;notify('That date is no longer available. Choose another day.');return false;}
 save();calMoveId=null;calMoveSemester=null;calDragging=false;selectedDate=day;calendarMonth=parse(day);render();notify(t.title+' moved to '+fmt(day)+'.');return true;
}
function clearManualReview(id){
 const t=state.topics.find(x=>x.id===id);if(!t||!t.manualDate)return;
 setMoveUndo(t,null,'Automatic scheduling restored',scheduled(t));
 t.manualDate=null;t.notBefore=null;save();calMoveId=null;calMoveSemester=null;calDragging=false;planCache=null;
 const day=scheduled(t);if(day){selectedDate=day;calendarMonth=parse(day);}render();notify('Automatic scheduling restored.');
}
function undoCalendarMove(){
 const u=calUndo;if(!u||u.semester!==calendarSemesterKey())return;
 const t=state.topics.find(x=>x.id===u.id);if(!t||t.reviews!==u.reviews||(t.manualDate||null)!==u.after||(t.notBefore||null)!==u.afterNotBefore){calUndo=null;refreshCalendarMove();notify('This review has changed since the move.');return;}
 t.manualDate=u.old;t.notBefore=u.oldNotBefore;calUndo=null;calMoveId=null;calMoveSemester=null;calDragging=false;save();planCache=null;
 const d=scheduled(t)||u.from;if(d){selectedDate=d;calendarMonth=parse(d);}render();notify('Schedule change undone.');
}
document.addEventListener('click',e=>{if(page!=='calendar'||e.target.closest?.('button'))return;const cell=e.target.closest?.('[data-cal-drop]');if(cell)calendarDayClick(cell.dataset.calDrop);});
function calendarDayClick(day){const t=calendarMoveTopic();if(t){moveCalendarTopic(t.id,day);return;}selectedDate=day;calendarMonth=parse(day);render();}
document.addEventListener('dragstart',e=>{
 const b=e.target.closest?.('[data-cal-move][draggable="true"]');if(page!=='calendar'||!b||!e.dataTransfer)return;
 if(!startCalendarMove(b.dataset.calMove,true)){e.preventDefault();return;}
 e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',b.dataset.calMove);
});
document.addEventListener('dragover',e=>{
 const t=calendarMoveTopic(),cell=e.target.closest?.('[data-cal-drop]');if(!calDragging||!t||!cell)return;
 const check=checkCalendarMove(t,cell.dataset.calDrop);e.preventDefault();
 if(e.dataTransfer)e.dataTransfer.dropEffect=check.ok?'move':'none';
 cell.classList.toggle('drop-hover',check.ok);cell.classList.toggle('drop-denied',!check.ok);if(calHoverDay!==cell.dataset.calDrop){calHoverDay=cell.dataset.calDrop;const hint=$('#calendarMoveNotice .cal-move-copy span');if(hint)hint.textContent=check.reason;}
});
document.addEventListener('dragleave',e=>{const cell=e.target.closest?.('[data-cal-drop]');if(cell&&!cell.contains(e.relatedTarget))cell.classList.remove('drop-hover','drop-denied');});
document.addEventListener('drop',e=>{
 const t=calendarMoveTopic(),cell=e.target.closest?.('[data-cal-drop]');if(!calDragging||!t||!cell)return;e.preventDefault();
 calDragging=false;calHoverDay=null;cell.classList.remove('drop-hover','drop-denied');if(!moveCalendarTopic(t.id,cell.dataset.calDrop))refreshCalendarMove();
});
document.addEventListener('dragend',()=>{if(calDragging)cancelCalendarMove();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!modalIsOpen()&&page==='calendar'&&calendarMoveTopic())cancelCalendarMove();});
function calendarEventHTML(e){
 if(e.type==='deadline'){const x=e.deadline,c=course(x.course);return bloomHTML`<button type="button" class="cal-event cal-deadline event-tone ${x.done?'deadline-done done-tone':'deadline-tone'}" data-edit-deadline="${esc(x.id)}" style="${eventTone(c,x.done?'done':'deadline')}" title="${esc(c.code+' · '+x.title+' · '+deadlineDue(x))}">${uiIcon(x.done?'check':'clock',11)}<span class="event-title">${x.done?'Done · ':'Due · '}${esc(x.title)}</span></button>`;}
 if(e.type.startsWith('extra')){const c=extraCourse(e),status=e.type==='extra-done'?'Done':e.type==='extra-missed'?'Missed':e.type==='extra-conflict'?'Over limit':'Extra';return bloomHTML`<button type="button" class="cal-event cal-extra ${e.type==='extra-conflict'||e.type==='extra-missed'?'extra-alert':''}" data-edit-extra="${esc(e.id)}" title="${esc(c.code)} · ${esc(e.title)} · ${status}"><span class="event-title">${uiIcon(e.type==='extra-done'?'check':'plus',11)} ${status} · ${esc(e.title)}</span></button>`;}
 const c=course(e.course),t=e.type==='review'?state.topics.find(x=>x.id===e.id):null,manual=t&&t.manualDate;
 const title=esc(c.code)+' · '+esc(e.title);
 if(t)return bloomHTML`<button type="button" class="cal-event cal-review event-tone ${manual?'manual-review':''}" draggable="true" data-cal-move="${esc(t.id)}" style="${eventTone(c,'review')}" aria-label="Move ${esc(c.code)}: ${esc(t.title)}" aria-pressed="false" title="Drag or select to move ${esc(t.title)}"><span class="cal-grip" aria-hidden="true"></span><span class="event-title">${title}</span>${manual?'<span class="manual-dot" aria-hidden="true"></span>':''}</button>`;
 return bloomHTML`<span class="cal-event cal-lock event-tone ${e.type}-tone" style="${eventTone(c,e.type)}" title="${title} · Fixed activity">${e.type==='exam'?uiIcon('goal',11):e.type==='prep'?uiIcon('assessment',11):e.type==='conflict'||e.type==='missed'?uiIcon('alert',11):e.type==='done'?uiIcon('check',11):e.type==='class'?uiIcon('concept',11):''}<span class="event-title">${e.type==='exam'?'Exam · ':''}${title}</span></span>`;
}
function calendar(){
 const y=calendarMonth.getFullYear(),m=calendarMonth.getMonth(),first=dateKey(new Date(y,m,1)),start=addDays(first,-((parse(first).getDay()+6)%7)),days=Array.from({length:42},(_,i)=>addDays(start,i));
 const dayData=bcalDayView(selectedDate),{items,exams,pp,classes,deadlines,donePrep,doneExtra,doneReviews}=dayData,unplaced=bcalFilterList(plan().unplaced,'reviews');
 $('#view').innerHTML=bloomHTML`<div class="heading"><div><h1>Study calendar</h1><p>Plan your next reviews around your life and upcoming assessments.</p></div><div class="setup-buttons"><button class="btn" data-feature-edit="preview">Schedule details</button><button class="btn" data-today>Today</button><button class="btn" data-add-deadline="" data-deadline-date="${selectedDate}">${uiIcon("plus",15)} Deadline</button><button class="btn primary" data-add-extra="${selectedDate}">${uiIcon("plus",17)} Extra study</button></div></div>
 <section class="panel calendar-wrap" data-mobile-view="${mobileCalendarView}"><div class="mobile-cal-switch" role="group" aria-label="Calendar view"><button class="${mobileCalendarView==='week'?'active':''}" data-cal-view="week" aria-pressed="${mobileCalendarView==='week'}">Week</button><button class="${mobileCalendarView==='month'?'active':''}" data-cal-view="month" aria-pressed="${mobileCalendarView==='month'}">Month</button></div><div class="cal-toolbar cal-month-toolbar"><h2>${calendarMonth.toLocaleDateString(globalThis.BloomI18n?.locale||'en-US',{month:'long',year:'numeric'})}</h2><div style="display:flex;gap:6px"><button class="btn icon" data-month="-1" aria-label="Previous month">‹</button><button class="btn icon" data-month="1" aria-label="Next month">›</button></div></div>
 ${bcalFilterHTML()}<div id="calendarMoveNotice" role="status" aria-live="polite">${calendarMoveNotice()}</div>${mobileCalendarWeek()}
 <div class="cal-month-scroll"><div class="cal-grid" id="calendarGrid">${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(x=>`<div class="cal-dow">${x}</div>`).join('')}${days.map(d=>{
   const allEvents=events(d),ev=bcalVisibleEvents(allEvents),reviews=ev.filter(e=>e.type==='review'),critical=ev.filter(e=>e.type==='exam'||(e.type==='deadline'&&!e.deadline.done)),fixed=ev.filter(e=>e.type!=='review'&&!critical.includes(e)),visible=[...critical,...fixed.slice(0,Math.max(0,4-critical.length-reviews.length)),...reviews].slice(0,4),prep=prepPlanFor(d),limits=dayLimits(d),load=usedSlots(d)+prep.booked.length+prep.extras.length+allEvents.filter(e=>e.type==='review').length;
   const hasConflict=prep.conflicts.length||prep.extraConflicts.length;const badge=load||hasConflict?bloomHTML`<span class="cal-load ${load>=limits.slots||hasConflict?'full':''}" title="${load} of ${limits.slots} study blocks${hasConflict?' · Over study limit':''}">${hasConflict?'! ':''}${load}/${limits.slots}</span>`:'';
   return bloomHTML`<div class="cal-cell ${parse(d).getMonth()!==m?'outside':''} ${d===today?'today':''} ${d===selectedDate?'selected':''}" data-cal-drop="${d}"><div class="cal-cell-head"><button type="button" class="cal-date-btn" data-date="${d}" aria-label="${fmt(d,{weekday:'long',month:'long',day:'numeric',year:'numeric'})}, ${load} of ${limits.slots} study blocks" ${d===selectedDate?'aria-current="date"':''}><span class="daynum">${parse(d).getDate()}</span></button>${badge}</div><div class="cal-day-markers" aria-hidden="true">${(bcalActive()?bcalStudyMarker(ev):load)?'<i class="study"></i>':''}${ev.some(x=>x.type==='deadline'&&(bcalActive()||!x.deadline.done))?'<i class="due"></i>':''}${ev.some(x=>x.type==='exam')?'<i class="exam"></i>':''}${hasConflict?'<i class="conflict"></i>':''}</div>${visible.map(calendarEventHTML).join('')}${ev.length>visible.length?bloomHTML`<button type="button" class="cal-more" data-date="${d}">+${ev.length-visible.length} more</button>`:''}</div>`;
 }).join('')}</div></div>
 ${unplaced.length?bloomHTML`<div class="cal-unscheduled"><h3>${unplaced.length} review${unplaced.length===1?'':'s'} waiting for a slot</h3><p>Select a review and choose a day with enough room.</p><div class="cal-unscheduled-list">${unplaced.map(t=>`<button type="button" class="cal-event cal-review" data-cal-move="${esc(t.id)}" draggable="true" aria-pressed="false"><span class="cal-grip" aria-hidden="true"></span><span class="event-title">${esc(course(t.course).code)} · ${esc(t.title)}</span></button>`).join('')}</div></div>`:''}</section>
 <section class="panel cal-list"><div class="panel-head"><div><h2>${fmt(selectedDate,{weekday:'long',month:'long',day:'numeric'})}</h2><p>${bcalDaySummary(dayData)}</p></div><div class="setup-buttons"><button class="btn small" data-day-limit="${selectedDate}">Daily study limit</button><button class="btn small" data-add-extra="${selectedDate}">${uiIcon("plus",15)} Extra study</button></div></div>${deadlines.map(x=>deadlineRow(x,false,true)).join('')}${exams.map(e=>examRow(e,true,true)).join('')}${classes.map(t=>bloomHTML`<div class="task"><span class="tag">Class</span><div class="taskcontent"><b>${esc(t.title)}</b><div class="taskmeta">${esc(course(t.course).code)} · Planned learning${t.learned?' · Logged':''}</div></div>${!t.learned&&selectedDate<=today?bloomHTML`<button class="btn small" data-learn="${esc(t.id)}">Record learning</button>`:''}</div>`).join('')}${conflictNote(selectedDate)}<div class="tasks">${donePrep.map(prepDoneCard).join('')}${[...pp.booked,...pp.conflicts,...pp.missed].map(g=>prepCard(g)).join('')}${items.map(t=>taskRow(t,selectedDate)).join('')}${doneExtra.map(x=>extraCard(x,'done')).join('')}${pp.extras.map(x=>extraCard(x)).join('')}${pp.extraConflicts.map(x=>extraCard(x,'conflict')).join('')}${pp.extraMissed.map(x=>extraCard(x,'missed')).join('')}${doneReviews.map(h=>{const t=state.topics.find(t=>t.id===h.topic);return t?bloomHTML`<div class="task"><span class="tag done">Done</span><div class="taskcontent"><button class="topic-link" data-timeline="${esc(t.id)}">${esc(t.title)} ↗</button><div class="taskmeta">${esc(course(t.course).code)} · ${KEYS[h.rating]}</div></div></div>`:''}).join('')}${dayData.visible===0?'<div class="empty">'+(bcalActive()&&dayData.total?'No activities match these filters for this date.':'Nothing scheduled for this date.')+'</div>':''}</div></section>`;
 refreshCalendarMove();
}

function workspaceEmptyCard({title,description,icon,actions,kind=''}) {
 return `<section class="panel workspace-empty ${kind}"><div class="workspace-empty-copy"><div class="workspace-empty-heading"><span class="feature-step-icon">${uiIcon(icon,24)}</span><h2>${esc(title)}</h2></div><p>${esc(description)}</p><div class="setup-buttons">${actions}</div></div><div class="workspace-empty-illustration" aria-hidden="true"><div class="owl-scene">${bloomOwl('garden','empty')}${bloomOwl('garden','empty')}<i class="owl-water-drop"></i></div></div></section>`;
}
function courses(compact=null){
 if(!sampleContext&&!state.courses.length){
  $('#view').innerHTML=bloomHTML`<div class="heading"><div><h1>My courses</h1><p>Link each topic to its assessment. Record learning and track preparation toward your next goal.</p></div></div>${workspaceEmptyCard({title:'Add your first course',description:'Import a syllabus (BRP) or add a course manually. Add topics and exams as you go.',icon:'courses',kind:'course-empty',actions:bloomHTML`<button class="btn primary" data-feature-import="topics">${uiIcon('upload',17)} Import syllabus</button><button class="btn" data-add-course>${uiIcon('plus',15)} Add course</button>`})}`;
  return;
 }
 const cs=filter==='all'?state.courses:state.courses.filter(c=>c.id===filter);$('#view').innerHTML=bloomHTML`<div class="heading"><div><h1>My courses</h1><p>Link each topic to its assessment. Record learning and track preparation toward your next goal.</p></div><div class="setup-buttons"><button class="btn" data-feature-import="topics">${uiIcon('upload',17)} Import syllabus</button><button class="btn primary" data-add-course>${uiIcon('plus',17)} Course</button></div></div><div class="filter-row"><button class="filter ${filter==='all'?'active':''}" data-course-filter="all">All courses</button>${state.courses.map(c=>`<button class="filter ${filter===c.id?'active':''}" data-course-filter="${esc(c.id)}"><span class="dot" style="background:${c.color};margin-right:5px"></span>${esc(c.code)}</button>`).join('')}</div><div class="course-grid">${cs.map(c=>{const ts=state.topics.filter(t=>t.course===c.id),n=ts.filter(t=>t.learned).length;const head=bloomHTML`<section class="panel course" style="--course-ink:${c.color};--course-paper:${c.pale}"><div class="course-top"><span class="course-icon" style="background:${c.pale};color:${c.color}">${courseIcon(c,24)}</span><div style="flex:1;min-width:0"><h2>${esc(c.code)}</h2><p>${esc(c.name)}</p><small class="course-strategy-label">${esc(strategyLabel(c))}</small></div><button class="btn small course-edit-button" data-course-edit="${esc(c.id)}" aria-label="Edit course">${uiIcon('edit',16)}</button></div>`,actions=bloomHTML`<div class="course-inline-actions"><button class="btn small" data-add-topic="${esc(c.id)}">${uiIcon('plus',15)} Topic</button><button class="text-btn" data-feature-edit="topics" data-feature-course="${esc(c.id)}">Edit topics</button><button class="text-btn" data-feature-import="topics" data-feature-course="${esc(c.id)}">Import</button></div>`,goals=`${courseGoalsHTML(c)}${deadlineCourseHTML(c)}`,progress=bloomHTML`<span class="helper">${n}/${ts.length} topics learned</span><div class="track"><div style="width:${ts.length?n/ts.length*100:0}%;background:${c.color}"></div></div>`,topics=`${ts.map(t=>bloomHTML`<div class="topic-row"><div><button class="topic-link" data-timeline="${esc(t.id)}">${esc(t.title)} <span>↗</span></button><small>${t.learned?(examFocused(t)?bloomT('Regular reviews off · Exam-focused'):bloomText`Next review: ${topicReviewPaused(t)?bloomT('Paused'):scheduled(t)?fmt(scheduled(t)):bloomT('Not scheduled')}`+' · '+bloomT(modes[t.mode])):bloomT('Not learned yet')+' · '+bloomT(modes[t.mode])}</small>${targetLine(t)}</div><div class="topic-controls">${t.learned?`<button class="btn small" data-review="${esc(t.id)}">${examFocused(t)?'Plan study':'Review'}</button>`:bloomHTML`<button class="btn small" data-learn="${esc(t.id)}">Record learning</button>`}<button class="btn small" data-edit-topic="${esc(t.id)}" aria-label="Edit topic">⋯</button></div></div>`).join('')||bloomMarkup('<div class="empty">No topics added yet.</div>')}`;
 if(compact&&ts.length){
  const next=state.exams.filter(e=>e.course===c.id&&e.date>=today).sort((a,b)=>a.date.localeCompare(b.date))[0];
  const due=(state.deadlines||[]).filter(x=>x.course===c.id&&!x.done&&x.date<=today).sort(deadlineSort);
  const preview=next?bloomHTML`<div class="bpx-course-next"><small>Next assessment</small><button type="button" class="topic-link" data-goal="${esc(next.id)}">${esc(next.name)} · ${fmt(next.date)} ${uiIcon('arrow',13)}</button>${!scopeKnown(next)?bloomMarkup('<small>Exam topics not selected</small>'):''}</div>`:'';
  const urgent=due.length?bloomHTML`<button type="button" class="text-btn bpx-course-urgent" data-edit-deadline="${esc(due[0].id)}">${uiIcon('clock',15)} ${due.length} deadline${due.length===1?'':'s'} due or overdue</button>`:'';
  return head+progress+preview+urgent+bloomHTML`<details class="bpx-course-details" data-bpx-course-details="${esc(c.id)}" data-topic-count="${ts.length}" ${compact.has(c.id)?'open':''}><summary><span data-bpx-course-label>${compact.has(c.id)?bloomT('Hide course details'):bloomT('Show course details')} · ${ts.length} topics</span>${uiIcon('chevron',17)}</summary><div class="bpx-course-details-body">${actions}${goals}${topics}</div></details></section>`;
 }
 return head+actions+goals+progress+topics+'</section>';
}).join('')||'<section class="panel course-empty"><div class="feature-step-icon">'+uiIcon('courses',30)+bloomMarkup('</div><h2>Add your first course</h2><p>Import a syllabus (BRP) or add a course manually. Add topics and exams as you go.</p><div class="setup-buttons"><button class="btn primary" data-feature-import="topics">Import syllabus</button><button class="btn" data-add-course>')+uiIcon('plus',15)+' Add course</button></div></section>'}</div>`}
function assessments(goalsRenderer=null,layout=null){
 const es=[...state.exams].sort((a,b)=>a.date.localeCompare(b.date));
 const deadlineTab=layout?.tab==='deadlines';
 const heading=bloomHTML`<div class="heading"><div><h1>Assessments</h1><p>Track exam dates, assignments and pre-class quizzes.</p></div>${deadlineTab?'':bloomHTML`<div class="setup-buttons"><button class="btn" data-feature-import="exams">${uiIcon('upload',16)} Import dates</button><button class="btn" data-feature-edit="exams">Edit dates</button><button class="btn primary" data-add-exam>${uiIcon('plus',17)} Assessment</button></div>`}</div>`;
 const examContent=()=>bloomHTML`<section class="panel panel-body map-entry"><div><h2>Exam topics</h2><p>${es.filter(e=>!scopeKnown(e)).length?es.filter(e=>!scopeKnown(e)).length+(es.filter(e=>!scopeKnown(e)).length===1?" assessment needs topic selection.":" assessments need topic selection."):bloomT("See which topics are tested in each exam.")}</p></div><button class="btn primary" data-open-mapping="">Select exam topics →</button></section>${goalsRenderer?goalsRenderer(es):bloomHTML`<section class="panel panel-body"><div class="panel-head"><h2>Assessment goals</h2><span class="helper">${es.length} total</span></div>${es.map(e=>examRow(e,true)).join('')||bloomMarkup('<div class="empty">No assessments. Add your first quiz or exam.</div>')}</section>`}`;
 const body=layout?`${layout.tabs}<div class="bpx-assessment-panel" id="bpx-assessment-panel" role="tabpanel" aria-labelledby="bpx-tab-${layout.tab}">${deadlineTab?deadlineSection():examContent()}</div>`:examContent()+deadlineSection();
 $('#view').innerHTML=heading+body;
}
function settingsActionRow(action,icon,label,detail=''){
 const trailing=action==='export'?'<span aria-hidden="true">↓</span>':uiIcon('arrow',16);
 return '<button type="button" class="settings-action" data-'+action+'><span class="settings-action-icon" aria-hidden="true">'+uiIcon(icon,19)+'</span><span class="settings-action-copy"><b>'+esc(bloomT(label))+'</b>'+(detail?'<small>'+esc(bloomT(detail))+'</small>':'')+'</span><span class="settings-action-arrow" aria-hidden="true">'+trailing+'</span></button>';
}
function settingsAccountHTML(){
 const account=sampleContext?'':(bloomMarkup('<div class="settings-action-group settings-action-list" role="group" aria-label="Account and backups">')+
 settingsActionRow('cloud-account','refresh','Account & cloud sync','Manage your Google account and workspace sync.')+
 settingsActionRow('export','sample','Export JSON backup')+'</div>');
 const note=sampleContext?bloomMarkup('<p class="settings-account-note">Account and backup options are available in your own workspace.</p>'):'';
 let navigation=settingsActionRow('show-guide','courses','Show getting started guide');
 if(!sampleContext){
  navigation+=settingsActionRow('welcome-demo','seed','Explore sample semester');
 }else if(!sampleContext.returnToWelcome){
  navigation+=settingsActionRow('sample-back','overview','Back to my workspace');
 }
 // A sample opened directly from Welcome has only one distinct return target.
 navigation+=settingsActionRow('back-welcome','overview','Back to welcome');
 if(globalThis.window?.BloomAnalytics)navigation+=settingsActionRow('analytics-preferences','settings','Analytics preferences','Choose whether to share optional usage statistics.');
 const support=sampleContext?'':bloomMarkup('<div class="settings-action-group settings-action-list" role="group" aria-label="Privacy and feedback">')+
 '<a class="settings-action bloom-support-action" href="/privacy" target="_blank" rel="noopener"><span class="settings-action-icon" aria-hidden="true">'+uiIcon('settings',19)+bloomMarkup('</span><span class="settings-action-copy"><b>Privacy policy</b><small>Learn how Bloom handles your information.</small></span><span class="settings-action-arrow" aria-hidden="true">')+uiIcon('arrow',16)+'</span></a>'+
 '<a class="settings-action bloom-support-action" href="/privacy-request" target="_blank" rel="noopener"><span class="settings-action-icon" aria-hidden="true">'+uiIcon('settings',19)+bloomMarkup('</span><span class="settings-action-copy"><b>Privacy &amp; data requests</b><small>Request access to your data or account deletion.</small></span><span class="settings-action-arrow" aria-hidden="true">')+uiIcon('arrow',16)+'</span></a>'+
 '<a class="settings-action bloom-support-action" href="/feedback" target="_blank" rel="noopener"><span class="settings-action-icon" aria-hidden="true">'+uiIcon('courses',19)+bloomMarkup('</span><span class="settings-action-copy"><b>Share feedback</b><small>Suggest an improvement, report a bug or ask a question.</small></span><span class="settings-action-arrow" aria-hidden="true">')+uiIcon('arrow',16)+'</span></a></div>';
 return bloomMarkup('<div class="settings-account"><h2>Account &amp; data</h2>')+note+account+
 bloomMarkup('<div class="settings-action-group settings-action-list" role="group" aria-label="Help and navigation">')+navigation+'</div>'+support+'</div>';
}

function settings(){ $('#view').innerHTML=bloomHTML`<div class="heading"><div><h1>Settings</h1><p>Make your study plan work around your life.</p></div></div><section class="panel settings bloom-language-panel"><h2>Language</h2><label class="bloom-language-control"><span>Display language</span><select data-bloom-language aria-label="Language"><option value="en" ${globalThis.BloomI18n?.lang!=='id'?'selected':''}>English</option><option value="id" ${globalThis.BloomI18n?.lang==='id'?'selected':''}>Indonesia</option></select></label></section><section class="panel settings"><h2>Study preferences</h2><form id="settingsForm"><div class="field"><label for="dailyTopics">Maximum study blocks per day</label><input id="dailyTopics" type="number" min="1" max="10" value="${state.dailyTopicLimit}" required><small>A block is one topic review, extra study session or exam prep session. This is a maximum, not a daily goal.</small></div>${timeBudgetFields('default',state.timeBudgetEnabled,state.dailyLimit)}<p class="helper">Day-specific limits in Calendar keep their own settings until you choose Use default.</p><div class="form-grid"><div class="field"><label for="prepStudy">Practice (D−2, min)</label><input id="prepStudy" type="number" min="10" max="240" value="${state.prepStudyMinutes}" required></div><div class="field"><label for="prepReview">Final review (D−1, min)</label><input id="prepReview" type="number" min="5" max="180" value="${state.prepReviewMinutes}" required></div></div><p class="helper" style="margin:10px 0">Practice is 2 days before an exam; final review is 1 day before. These sessions are planned first.</p><button class="btn primary" type="submit">Save preferences</button></form><hr><h2>Workspace appearance</h2><div class="field"><label for="visualStyle">Visual style</label><select id="visualStyle"><option value="studio" ${state.visualStyle==='studio'?'selected':''}>Studio — cozy</option><option value="minimal" ${state.visualStyle==='minimal'?'selected':''}>Minimal — compact</option></select><small>Choose a cozy workspace or a simpler, compact version. Study rules and data stay the same.</small></div><hr>${settingsAccountHTML()}</section>`;bindTimeBudget('default');$('#settingsForm').onsubmit=e=>{e.preventDefault();const budget=readTimeBudget('default',state.dailyLimit);state.timeBudgetEnabled=budget.timeBudgetEnabled;state.dailyLimit=budget.minutes;state.dailyTopicLimit=Number($('#dailyTopics').value);state.prepStudyMinutes=Number($('#prepStudy').value);state.prepReviewMinutes=Number($('#prepReview').value);save();notify('Preferences saved.');render()};$('#visualStyle').onchange=()=>{state.visualStyle=$('#visualStyle').value;save();render();notify('Appearance updated.')}}
function render(){if(page==='library'&&!globalThis.window?.BloomPlus?.canOpen())page='dashboard';$('#view').dataset.page=page;planCache=null;document.documentElement.dataset.visual=state.visualStyle;normalizeNew(state);renderAccountUI();const entry=renderEntryGate();globalThis.window?.BloomAnalytics?.workspaceMode(entry?'welcome':(sampleContext||state.setupMode==='demo')?'sample':storageScope==='guest'?'guest':'account');if(entry)return;renderNav();if(page!=='setup')updatePondDay();({dashboard,calendar,courses,assessments,grades,garden,settings,setup,mapping,library:()=>window.BloomPlus.libraryPage()}[page])();paintMiniGarden();applyLotusPalettes()}
