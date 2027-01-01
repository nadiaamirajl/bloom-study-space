/* Display-only calendar filters.
   These preferences never enter semester state or the planning algorithm. */
const bcalPrefsByState=new WeakMap();
const bcalActivityOptions=[
 ['all','All activities'],['reviews','Reviews'],['preparation','Exam preparation'],
 ['assessments','Assessments'],['deadlines','Deadlines'],['extra','Extra study'],['classes','Classes']
];
const bcalExamOptions=[['all','All assessments'],['quiz','Quiz'],['midterm','Midterm (UTS)'],['final','Final exam (UAS)'],['other','Other exam']];
function bcalCourseOptions(){
 const options=[['all','All courses'],...state.courses.map(c=>['course:'+c.id,c.code])];
 if(state.extraSessions.some(x=>!x.course||!state.courses.some(c=>c.id===x.course)))options.push(['general','General study']);
 return options;
}
function bcalPrefs(){
 let p=bcalPrefsByState.get(state);
 if(!p){p={course:'all',activity:'all',assessment:'all'};bcalPrefsByState.set(state,p);}
 if(!bcalCourseOptions().some(([v])=>v===p.course))p.course='all';
 return p;
}
function bcalActive(p=bcalPrefs()){return p.course!=='all'||p.activity!=='all';}
function bcalCourseMatch(id,p=bcalPrefs()){
 return p.course==='all'||p.course==='general'&&(!id||!state.courses.some(c=>c.id===id))||p.course==='course:'+id;
}
function bcalMatch(id,activity,kind='',p=bcalPrefs()){
 return bcalCourseMatch(id,p)&&(p.activity==='all'||p.activity===activity)&&
 (p.activity!=='assessments'||p.assessment==='all'||kind===p.assessment);
}
function bcalActivity(e){
 if(e.calendarActivity)return e.calendarActivity;
 if(e.type==='review')return 'reviews';
 if(e.type==='exam')return 'assessments';
 if(e.type==='deadline')return 'deadlines';
 if(e.type==='class')return 'classes';
 if(e.type.startsWith('extra'))return 'extra';
 if(['prep','conflict','missed'].includes(e.type))return 'preparation';
 return e.type==='done'?'reviews':'';
}
function bcalVisibleEvents(eventsForDay,p=bcalPrefs()){
 return eventsForDay.filter(e=>bcalMatch(e.course,bcalActivity(e),e.assessmentType||'',p));
}
function bcalFilterList(list,activity,p=bcalPrefs()){
 return list.filter(x=>bcalMatch(x.course,activity,activity==='assessments'?assessmentKind(x):'',p));
}
function bcalCompletedReviews(day,p=bcalPrefs()){
 return completed(day).filter(h=>{const t=state.topics.find(x=>x.id===h.topic);return t&&bcalMatch(t.course,'reviews','',p);});
}
function bcalDayView(day,p=bcalPrefs()){
 const allPrep=prepPlanFor(day),
  pp={...allPrep,booked:bcalFilterList(allPrep.booked,'preparation',p),conflicts:bcalFilterList(allPrep.conflicts,'preparation',p),missed:bcalFilterList(allPrep.missed,'preparation',p),extras:bcalFilterList(allPrep.extras,'extra',p),extraConflicts:bcalFilterList(allPrep.extraConflicts,'extra',p),extraMissed:bcalFilterList(allPrep.extraMissed,'extra',p)};
 const allEvents=events(day);
 return {
  items:bcalFilterList(forDate(day),'reviews',p),
  exams:bcalFilterList(state.exams.filter(e=>e.date===day),'assessments',p),
  classes:bcalFilterList(state.topics.filter(t=>t.classDate===day),'classes',p),
  deadlines:bcalFilterList(deadlinesOn(day),'deadlines',p),
  donePrep:bcalFilterList(completedPrep(day),'preparation',p),
  doneExtra:bcalFilterList(completedExtra(day),'extra',p),
  extras:bcalFilterList(extraSessionsFor(day),'extra',p),
  doneReviews:bcalCompletedReviews(day,p),pp,
  total:allEvents.length,visible:bcalVisibleEvents(allEvents,p).length
 };
}
function bcalDaySummary(dayData,p=bcalPrefs()){
 if(!bcalActive(p)){
  return bloomText`${dayData.items.length} spaced reviews · ${dayData.pp.booked.length} exam prep · ${dayData.extras.length} extra study · ${dayData.exams.length} assessments · ${dayData.deadlines.length} deadlines`;
 }
 return 'Showing '+dayData.visible+' of '+dayData.total+' activit'+(dayData.total===1?'y':'ies')+' · study limits include all activities.';
}
function bcalStudyMarker(ev,p=bcalPrefs()){
 return ev.some(e=>['reviews','extra','preparation','classes'].includes(bcalActivity(e)));
}
function bcalFilterHTML(){
 if(window.__bloomLandingDemo)return "";
 const p=bcalPrefs();
 const select=(name,label,options,value)=>bloomHTML`<label class="bcal-filter-field"><span class="bcal-filter-label">${bloomT(label)}</span><select id="bcal-${name}" data-bcal-field="${name}" aria-label="${bloomT(label)}">${options.map(([v,l])=>`<option value="${esc(v)}" ${v===value?'selected':''}>${esc(bloomT(l))}</option>`).join('')}</select></label>`;
 return bloomHTML`<div class="bcal-filter-area"><div class="bcal-filter-row" role="group" aria-label="Calendar display filters">${select('course','Course',bcalCourseOptions(),p.course)}${select('activity','Activity',bcalActivityOptions,p.activity)}${p.activity==='assessments'?select('assessment','Assessment type',bcalExamOptions,p.assessment):''}${bcalActive(p)?bloomMarkup('<button type="button" class="text-btn bcal-filter-reset" data-bcal-reset>Reset filters</button>'):''}</div>${bcalActive(p)?bloomMarkup('<p class="bcal-filter-note" role="status">Filtered view · daily study limits still include all activities.</p>'):''}</div>`;
}
function bcalSet(field,value){
 const p=bcalPrefs();
 const allowed=field==='course'?bcalCourseOptions():field==='activity'?bcalActivityOptions:field==='assessment'&&p.activity==='assessments'?bcalExamOptions:[];
 if(!allowed.some(([v])=>v===value))return false;
 p[field]=value;
 if(field==='activity'&&value!=='assessments')p.assessment='all';
 return true;
}
function bcalReset(){
 const p=bcalPrefs();p.course='all';p.activity='all';p.assessment='all';
}
document.addEventListener('change',e=>{
 const field=e.target?.dataset?.bcalField;
 if(!field||page!=='calendar'||!bcalSet(field,e.target.value))return;
 render();document.getElementById('bcal-'+field)?.focus({preventScroll:true});
});
document.addEventListener('click',e=>{
 const btn=e.target.closest?.('[data-bcal-reset]');
 if(!btn||page!=='calendar')return;
 bcalReset();render();document.getElementById('bcal-course')?.focus({preventScroll:true});
},true);
