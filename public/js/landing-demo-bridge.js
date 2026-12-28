/* All actions run on R11 sample data in a sandboxed, memory-only frame. */
const landingDemoMode="__BLOOM_DEMO_MODE__";
document.documentElement.dataset.landingDemo=landingDemoMode;
const chosenModes=['courses','reviews','assessments','calendar','grades','garden'];
function seedLandingSample(){
 if(!sampleContext)startWelcomeDemo();
 if(!sampleContext)return;
 if(landingDemoMode==='grades'){
  const md=state.courses.find(c=>c.id==='md');
  if(md&&!state.gradeItems.some(g=>g.course==='md')){
   Object.assign(md,{credits:3,target:85,maxScore:100});
   for(const [name,weight,score,whatIf] of [['Assignment',20,90,null],['Quiz',20,80,null],['Midterm',30,82,null],['Final exam',30,null,90]]){
    state.gradeItems.push({id:uid(),course:'md',name,weight,score,whatIf,examId:''});
   }
  }
  const ppsi=state.courses.find(c=>c.id==='ppsi');
  if(ppsi&&!ppsi.credits)Object.assign(ppsi,{credits:3,letter:'A-'});
 }
}
const previewImport=importFiles;
importFiles=async function(files){
 const accepted=[...files].filter(f=>!/\.pdf$/i.test(f.name));
 if(accepted.length!==files.length)notify('PDF import is available in the full app, not this standalone preview.');
 if(accepted.length)await previewImport(accepted);
};
let lastDemoPage=page;
const originalRender=render;
render=function(...args){
 const result=originalRender(...args);
 if(page!==lastDemoPage){lastDemoPage=page;const view=document.querySelector('#view');if(view){view.classList.remove('preview-page-enter');void view.offsetWidth;view.classList.add('preview-page-enter')}}
 return result;
};
const originalRate=rate;
rate=function(id,r){
 if(landingDemoMode==='reviews'){journeyId=id;overviewExpanded.progress=true;}
 const result=originalRate(id,r);
 if(landingDemoMode==='reviews'&&page==='dashboard'){
   const journey=document.querySelector('#journey');
   if(journey?.scrollIntoView)journey.scrollIntoView({block:'start',behavior:'smooth'});
 }
 return result;
};
const pageFor={courses:'courses',reviews:'dashboard',assessments:'assessments',calendar:'calendar',grades:'grades',garden:'garden'};
function openRoot(){
 if(!sampleContext)seedLandingSample();
 if(!sampleContext||!chosenModes.includes(landingDemoMode))return;
 if(landingDemoMode==='reviews')overviewExpanded.progress=true;
 if(landingDemoMode==='grades')gradeFilter='md';
 const p=pageFor[landingDemoMode];
 if(page!==p){closeModal();setPage(p);}
 else render();
}
function demoAction(action){
 openRoot();
 if(!sampleContext)return;
 if(action==='home')return;
 switch(landingDemoMode){
  case 'courses':
    if(action==='topic')firstLearn();else courseForm();
    break;
  case 'reviews':{
    const t=forDate(today)[0];if(t)reviewTopic(t.id);else notify('No regular review left today. Reset to try another rating.');break;
  }
  case 'assessments':{
    const e=state.exams.find(x=>majorExam(x))||state.exams[0];if(action==='topics')openAssessmentMapping(e?.course||'md');else if(e)examForm(e.id);else examForm();break;
  }
  case 'calendar':{
    const t=forDate(today)[0]||state.topics.find(t=>scheduled(t)&&!topicReviewPaused(t));if(t){selectedDate=scheduled(t)||today;calendarMonth=parse(selectedDate);setPage('calendar');startCalendarMove(t.id);document.querySelector('#view')?.scrollIntoView({block:'start',behavior:'smooth'})}else notify('No pending review to move.');break;
  }
  case 'grades':{
    const input=document.querySelector('[data-grade-field="whatIf"]:not([disabled])')||document.querySelector('[data-grade-field="target"]');if(input){input.scrollIntoView({block:'center',behavior:'smooth'});input.focus()}break;
  }
  case 'garden':{
    if(action==='flower'){gardenPlantModal('md');break}
    const t=forDate(today)[0];if(t)reviewTopic(t.id);else notify('All sample reviews are finished. Reset to grow another flower.');break;
  }
 }
}
seedLandingSample();openRoot();
window.addEventListener('message',e=>{
 if(e.source!==window.parent||e.data?.type!=='bloom-feature-command')return;
 if(['try','home','topic','topics','flower'].includes(e.data.action))demoAction(e.data.action);
});
window.parent.postMessage({type:'bloom-feature-ready',mode:landingDemoMode},'*');
