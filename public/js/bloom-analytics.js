/* Optional product analytics. Do not read study data, account IDs, URLs or form values.
   Only trusted top-level production pages can enable the optional collector. */
(function(){
 'use strict';
 // Keep collection paused until the privacy and provider review is approved.
 const COLLECTION_ENABLED=false;
 if(!COLLECTION_ENABLED)return;
 const hosts=new Set(['bloom.hellobloomlrn.workers.dev']);
 const routes={'/':'landing','/landing.html':'landing','/app':'workspace','/app/':'workspace','/index.html':'workspace','/gpa-calculator':'gpa','/gpa-calculator.html':'gpa','/exam-study-planner':'exam','/exam-study-planner.html':'exam','/pricing':'pricing','/pricing/':'pricing','/pricing.html':'pricing','/billing':'billing','/billing/':'billing','/billing.html':'billing'};
 const route=routes[window.location.pathname];
 if(window.top!==window||window.__bloomLandingDemo||window.location.protocol!=='https:'||!hosts.has(window.location.hostname)||!route)return;
 const KEY='bloom.analytics.v1.',TOKEN='phc_tmHQgKmAAZVS4abJkW6BhqakqmvMnXzx5EDgNNtp8pUk',ENDPOINT='https://us.i.posthog.com/i/v0/e/';
 const actions={
  landing:new Set(['landing_viewed','demo_started','open_workspace_clicked','study_tool_clicked','pricing_open_clicked']),
  workspace:new Set(['workspace_opened','sample_semester_opened','guest_workspace_created','personal_workspace_created','first_course_added','learning_recorded','review_completed','workspace_active','workspace_returned','pricing_open_clicked','billing_open_clicked']),
  gpa:new Set(['gpa_tool_opened','gpa_calculated','open_workspace_clicked','demo_started','study_tool_clicked']),
  exam:new Set(['exam_tool_opened','exam_plan_generated','open_workspace_clicked','demo_started','study_tool_clicked']),
  pricing:new Set(['pricing_viewed','billing_open_clicked','open_workspace_clicked']),
  billing:new Set(['billing_viewed','checkout_started','checkout_paid_observed','open_workspace_clicked','pricing_open_clicked'])
 };
 const privateSignal=()=>navigator.globalPrivacyControl===true||navigator.doNotTrack==='1'||window.doNotTrack==='1';
 const read=k=>{try{return localStorage.getItem(KEY+k)}catch{return null}};
 const write=(k,v)=>{try{localStorage.setItem(KEY+k,v);return true}catch{return false}};
 const remove=k=>{try{localStorage.removeItem(KEY+k)}catch{}};
 let choice=read('consent'),visitor=null,mode=null,lastMode=null,activeDay=null,viewSent=false,notice=null;
 const sent=new Set();
 const enabled=()=>choice==='allow'&&!privateSignal();
 const getID=()=>{
  if(visitor)return visitor;
  const stored=read('browser');
  visitor=stored&&/^bloom-[0-9a-f-]{36}$/i.test(stored)?stored:'bloom-'+crypto.randomUUID();
  write('browser',visitor);
  return visitor;
 };
 function track(event,detail){
  try{
   if(!enabled()||!actions[route].has(event))return false;
   // Never accept an arbitrary property object or identifier from the caller.
   // These small enums describe the interface, not a student's data.
   const properties={surface:route,deployment:'cloudflare_production',$process_person_profile:false,$geoip_disable:true};
   if(route==='workspace'&&['welcome','sample','guest','account'].includes(mode))properties.mode=mode;
   if(event==='demo_started'&&['overview','courses','reviews','assessment','calendar','grades','garden','gpa','exam'].includes(detail))properties.feature=detail;
   if(event==='study_tool_clicked'&&['gpa','exam'].includes(detail))properties.tool=detail;
   if(event==='gpa_calculated'&&['course','semester','cumulative'].includes(detail))properties.calculation=detail;
   if(['guest_workspace_created','personal_workspace_created','first_course_added','learning_recorded','review_completed','workspace_active','workspace_returned'].includes(event)&&!['guest','account'].includes(mode))return false;
   const payload={api_key:TOKEN,event,distinct_id:getID(),properties};
   // Keepalive covers a navigation immediately after a click. No credentials,
   // referrer, account information, form values, or document text are sent.
   Promise.resolve(fetch(ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),credentials:'omit',referrerPolicy:'no-referrer',keepalive:true})).catch(()=>{});
   return true;
  }catch{return false}
 }
 function once(event,detail){
  const key=event+':'+(typeof detail==='string'?detail:'');
  if(sent.has(key))return false;
  if(track(event,detail)){sent.add(key);return true}
  return false;
 }
 function firstCourse(){
  if(read('first-course')==='1')return;
  if(once('first_course_added'))write('first-course','1');
 }
 function activeWorkspace(){
  if(!enabled()||!['guest','account'].includes(mode))return;
  const day=new Date().toISOString().slice(0,10);
  const prior=read('active-day')||activeDay;
  if(prior===day)return;
  if(track('workspace_active')){
   if(prior&&prior<day)track('workspace_returned');
   activeDay=day;write('active-day',day);
  }
 }
 function workspaceMode(next){
  if(route!=='workspace'||!['welcome','sample','guest','account'].includes(next))return;
  mode=next;
  if(!enabled())return;
  if(mode==='sample'&&lastMode!=='sample')once('sample_semester_opened');
  lastMode=mode;
  activeWorkspace();
 }
 function activate(){
  if(!enabled())return;
  if(!viewSent){
   const event={landing:'landing_viewed',workspace:'workspace_opened',gpa:'gpa_tool_opened',exam:'exam_tool_opened',pricing:'pricing_viewed',billing:'billing_viewed'}[route];
   viewSent=track(event);
  }
  if(mode)workspaceMode(mode);
 }
 function choose(value){
  if(value==='allow'&&privateSignal())value='deny';
  choice=value;write('consent',value);
  if(value==='allow')activate();
  else{
   visitor=null;activeDay=null;lastMode=null;viewSent=false;sent.clear();
   for(const key of ['browser','active-day','first-course'])remove(key);
  }
  if(notice){notice.remove();notice=null}
 }
 function openPreferences(){
  if(notice){notice.querySelector('button')?.focus();return}
  notice=document.createElement('aside');
  notice.className='bloom-analytics-notice'+(route==='workspace'?' bloom-analytics-workspace':'');
  notice.setAttribute('aria-label','Optional analytics preferences');
  notice.innerHTML='<h2>Help Bloom grow?</h2><p>Optional analytics count visits and feature use to improve Bloom. They use a random browser ID and PostHog—not your name, email, grades or study notes. No session recordings. <a href="/privacy" target="_blank" rel="noopener" style="text-decoration:underline">Privacy policy</a>.</p><p class="bloom-analytics-status"></p><div class="bloom-analytics-actions"><button type="button" data-analytics-choice="allow">Allow analytics</button><button type="button" data-analytics-choice="deny">No thanks</button></div>';
  const status=notice.querySelector('.bloom-analytics-status');
  status.textContent=privateSignal()?'Your browser privacy preference is respected. Analytics are off.':choice==='allow'?'Analytics are currently allowed.':choice==='deny'?'Analytics are currently off.':'You can change this choice any time.';
  notice.querySelector('[data-analytics-choice="allow"]').disabled=privateSignal();
  notice.addEventListener('click',event=>{
   const button=event.target.closest('[data-analytics-choice]');if(button)choose(button.dataset.analyticsChoice);
  });
  document.body.append(notice);
 }
 window.BloomAnalytics=Object.freeze({track,once,firstCourse,workspaceMode});
 const style=document.createElement('link');style.rel='stylesheet';style.href='/css/analytics.css';document.head.append(style);
 for(const button of document.querySelectorAll('[data-analytics-preferences]'))button.hidden=false;
 document.addEventListener('click',event=>{
  const button=event.target.closest?.('[data-analytics-preferences]');
  if(button){event.preventDefault();openPreferences();return}
  const link=event.target.closest?.('a[href]');if(!link)return;
  try{
   const url=new URL(link.href,window.location.origin);
   if(url.origin!==window.location.origin)return;
   const next=routes[url.pathname];
   if(next==='workspace'&&route!=='workspace')once('open_workspace_clicked');
   if(next==='pricing'&&route!=='pricing')once('pricing_open_clicked');
   if(next==='billing'&&route!=='billing')once('billing_open_clicked');
   if(next==='gpa'||next==='exam')once('study_tool_clicked',next);
  }catch{}
 });
 window.addEventListener('storage',event=>{
  if(event.key!==KEY+'consent'&&event.key!==null)return;
  choice=read('consent');
  if(enabled())activate();
  else{visitor=null;activeDay=null;sent.clear();viewSent=false;lastMode=null}
 });
 // A new day in an already open personal workspace counts only when it is visible.
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')activeWorkspace()});
 if(privateSignal()){
  for(const key of ['browser','active-day','first-course'])remove(key);
 }else if(choice==='allow')activate();
 else if(choice!=='deny')openPreferences();
})();
