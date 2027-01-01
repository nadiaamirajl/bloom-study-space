/* Workspace additions: the original workspace continues to render and handle its other pages. */
(function(){
'use strict';
const node=(id)=>document.getElementById(id);
const f2=v=>Number.isFinite(v)?v.toFixed(2):'—';
const f1=v=>Number.isFinite(v)?v.toFixed(1):'—';
const requiredGpaText=v=>Number.isFinite(v)?(Math.ceil((v-1e-10)*100)/100).toFixed(2):'—';
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const isNum=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const totalLabel=(num,total)=>disp(num)+' / '+disp(total)+' credits';
const scaleOrder=['A','A-','B+','B','B-','C+','C','C-','D+','D','E','F'];
const thresholdExample={'A':85,'A-':80,'B+':75,'B':70,'B-':65,'C+':60,'C':55,'C-':50,'D+':45,'D':40,'E':0,'F':0};
const settingsByState=new WeakMap();
function gradePrefs(){
  let p=settingsByState.get(state);
  if(!p){
    const archived=semesterArchive.filter(s=>s.semesterId!==state.semesterId&&s.courses.length&&s.courses.every(c=>isNum(c.credits,.01,1000))).map(s=>({s,g:gpaMath(s)})).filter(({g})=>g.credits>0&&g.credits===g.total&&isNum(g.gpa,0,4));
    const history=sampleContext?[{name:'Semester 1',credits:'20',gpa:'3.50'},{name:'Semester 2',credits:'22',gpa:'3.74'}]:archived.map(({s,g},i)=>({name:s.semesterName||'Semester '+(i+1),credits:String(g.credits),gpa:String(Number(g.gpa.toFixed(6)))}));
    p={target:3.85,thresholds:{},history,gradCredits:sampleContext?'144':'',cumulativeTarget:'3.70',termGpa:null,termCredits:null,futureGpa:sampleContext?'3.80':'',archivedCount:sampleContext?0:archived.length};const stored=state.bloomGradePlanner;
    if(stored&&typeof stored==='object'&&!Array.isArray(stored)){
      if(isNum(stored.target,0,4))p.target=stored.target;
      if(stored.thresholds&&typeof stored.thresholds==='object')p.thresholds=Object.fromEntries(Object.entries(stored.thresholds).filter(([k,v])=>scaleOrder.includes(k)&&isNum(v,0,100)));
      if(Array.isArray(stored.history))p.history=stored.history.slice(0,100).filter(r=>r&&typeof r==='object').map(r=>({name:String(r.name??'').slice(0,120),credits:String(r.credits??'').slice(0,20),gpa:String(r.gpa??'').slice(0,20)}));
      for(const key of ['gradCredits','cumulativeTarget','termGpa','termCredits','futureGpa'])if(stored[key]===null||typeof stored[key]==='string'||typeof stored[key]==='number')p[key]=stored[key]===null?null:String(stored[key]).slice(0,20);
    }
    settingsByState.set(state,p);
  }
  return p;
}
function storeGradePrefs(){state.bloomGradePlanner=copy(gradePrefs());save();}
function previewScale(){
 const p=gradePrefs(),rows=state.gradeScale||[];
 return rows.map((r,i)=>({letter:r.letter,point:r.point,threshold:p.thresholds[r.letter]??thresholdExample[r.letter]??Math.round(100*(rows.length-1-i)/Math.max(1,rows.length-1))}));
}
function scaleValid(rows){return rows.length>0&&rows.every(r=>isNum(r.threshold,0,100)&&isNum(r.point,0,4))&&new Set(rows.map(r=>r.threshold)).size===rows.length&&rows.some(r=>r.threshold===0);}
function estimateCourse(c){
 const confirmed=state.gradeScale.find(r=>r.letter===c.letter&&isNum(r.point,0,4));
 if(confirmed)return {point:confirmed.point,letter:confirmed.letter,kind:'Confirmed'};
 const gs=gradeComponentsOf(state,c.id),m=gradeMath(gs,c.target,c.maxScore);
 if(!m.valid||!m.scenarioComplete||!isNum(m.scenario,0,100))return null;
 const scale=previewScale();
 if(!scaleValid(scale))return null;
 const r=[...scale].sort((a,b)=>b.threshold-a.threshold).find(r=>m.scenario>=r.threshold);
 return r?{point:r.point,letter:r.letter,kind:'Projected',score:m.scenario}:null;
}
function gpaProjection(){
 const current=gpaMath(state),rows=state.courses.filter(c=>isNum(c.credits,.0001,1000)).map(c=>({c,result:estimateCourse(c)}));
 const available=rows.filter(r=>r.result),credits=available.reduce((n,r)=>n+r.c.credits,0),points=available.reduce((n,r)=>n+r.c.credits*r.result.point,0);
 const all=rows.reduce((n,r)=>n+r.c.credits,0),gpa=credits?points/credits:null;
 const target=gradePrefs().target;
 const need=all>current.credits&&isNum(target,0,4)?Math.max(0,(target*all-(current.gpa||0)*current.credits)/(all-current.credits)):null;
 return {current,available,rows,credits,all,gpa,target,need};
}
const stat=(label,val,detail,cls='')=>`<div class="bpx-stat ${cls}"><small>${label}</small><div class="bpx-value">${val}<span>/ 4.00</span></div><p>${detail}</p></div>`;
function gpaSummaryHTML(){
 const r=gpaProjection(),p=gradePrefs(),confirmed=r.current.gpa;
 const projLabel=r.credits===r.all&&r.all?'All known credits included':totalLabel(r.credits,r.all)+' included';
 let needText=r.need===null?'Set credits and confirmed grades to calculate.':r.need>4?'Goal is beyond the remaining credits.':`Average needed on unconfirmed credits: <b>${requiredGpaText(r.need)}</b>`;
 const targetHTML=bloomHTML`<div class="bpx-target-inline"><label for="bpx-target-gpa">Target GPA</label><div><input type="number" id="bpx-target-gpa" min="0" max="4" step=".01" value="${p.target??''}" aria-label="Target semester GPA"><span>/ 4.00</span></div><p id="bpx-need-text">${needText}</p></div>`;
 return bloomHTML`<section class="panel bpx-panel bpx-gpa-overview" id="bpx-gpa-overview"><div class="bpx-head"><div><h2>Semester GPA</h2><p>See where your grades stand and where they could go.</p></div><button class="btn small" data-feature-edit="prefs">Edit credits &amp; grade scale</button></div><div class="bpx-stat-grid">${stat('Confirmed GPA',f2(confirmed),totalLabel(r.current.credits,r.all)+' confirmed','bpx-sage')}${stat('Projected GPA',f2(r.gpa),projLabel,'bpx-petal')}${targetHTML}</div><div class="bpx-summary-footer"><span class="helper">Projections use confirmed grades and complete simulations. Missing scores are not treated as zero.</span><div class="bpx-actions"><button class="text-btn" data-bpx-thresholds>Projection scale ${uiIcon('arrow',15)}</button><button class="btn small" data-bpx-cumulative>Cumulative GPA ${uiIcon('arrow',15)}</button></div></div></section>`;
}
function updateGpaHeadline(){
 const r=gpaProjection(),root=node('bpx-gpa-overview');if(!root)return;
 const vals=root.querySelectorAll('.bpx-stat .bpx-value');const details=root.querySelectorAll('.bpx-stat p');
 vals[0].innerHTML=f2(r.current.gpa)+'<span>/ 4.00</span>';vals[1].innerHTML=f2(r.gpa)+'<span>/ 4.00</span>';
 details[0].textContent=totalLabel(r.current.credits,r.all)+' confirmed';
 details[1].textContent=r.credits===r.all&&r.all?'All known credits included':totalLabel(r.credits,r.all)+' included';
 node('bpx-need-text').innerHTML=r.need===null?'Set credits and confirmed grades to calculate.':r.need>4?'Goal is beyond the remaining credits.':`Average needed on unconfirmed credits: <b>${requiredGpaText(r.need)}</b>`;
}
function projectionText(c){
 const m=gradeMath(gradeComponentsOf(state,c.id),c.target,c.maxScore),estimate=estimateCourse(c);
 return {m,estimate,status:!m.valid?'Check assessment weights':!m.scenarioComplete?'Enter all simulated scores':!Number.isFinite(c.target)?'Set a score target':m.scenario>=c.target?'On track for your target':disp(c.target-m.scenario)+' points below target'};
}
function scenarioResult(c){
 const {m,estimate,status}=projectionText(c);
 return bloomHTML`<div class="bpx-projection-score"><div><small>Projected final score</small><strong>${m.valid&&m.scenarioComplete?f1(m.scenario):'—'} <span>/ 100</span></strong></div><div><small>Estimated letter grade</small><strong>${estimate&&estimate.kind==='Projected'?esc(estimate.letter)+' <span>· '+f2(estimate.point)+'</span>':c.letter?esc(c.letter)+bloomMarkup(' <span>confirmed</span>'):'—'}</strong></div><span class="tag ${m.valid&&m.scenarioComplete&&Number.isFinite(c.target)&&m.scenario>=c.target?'done':'overdue'}">${esc(status)}</span></div>`;
}
// Course disclosure is deliberately view-only. Retain the user's open cards
// through score edits/renders, but never save or share them across workspaces.
const openedGradeCards=new WeakMap();
const seededGradeCards=new WeakSet();
function gradeDisclosureSet(s){
 let opened=openedGradeCards.get(s);
 if(!opened){opened=new Set();openedGradeCards.set(s,opened);}
 return opened;
}
function gradeCourseDisclosure(card,c,index,opened,onToggle){
 const head=card.querySelector('.panel-head'),summary=card.querySelector('.g-summary');
 const edit=head?.querySelector('[data-grade-edit]');
 // Leave empty courses actionable: their existing edit button and empty state stay visible.
 if(!head||!summary||!edit)return null;
 const children=[...card.children],after=children.slice(children.indexOf(summary)+1);
 const body=document.createElement('div');
 body.className='bpx-grade-detail';body.id='bpx-grade-detail-'+index;
 const tools=document.createElement('div');tools.className='bpx-grade-detail-actions';
 tools.append(edit);body.append(tools,...after);
 const toggle=document.createElement('button');
 toggle.type='button';toggle.className='text-btn bpx-grade-toggle';
 toggle.setAttribute('aria-controls',body.id);
 const setOpen=(open,announce=true)=>{
  body.hidden=!open;
  if(open)opened.add(c.id);else opened.delete(c.id);
  toggle.setAttribute('aria-expanded',String(open));
  toggle.setAttribute('aria-label',(open?'Hide':'Show')+' grade details for '+c.code);
  toggle.innerHTML=(open?'Hide grade details':'Show grade details')+' '+uiIcon('chevron',16);
  if(announce)onToggle();
 };
 toggle.onclick=()=>setOpen(body.hidden);
 card.append(toggle,body);card.classList.add('bpx-grade-collapsible');
 setOpen(opened.has(c.id),false);
 return {id:c.id,body,toggle,setOpen};
}
function configureGradeDisclosures(root,shown){
 if(gradeFilter!=='all')return;
 const opened=gradeDisclosureSet(state),cards=[];
 let bulk=null;
 const update=()=>{
  if(!bulk)return;
  const allOpen=cards.length>0&&cards.every(x=>!x.body.hidden);
  bulk.textContent=allOpen?'Collapse all':'Expand all';
  bulk.setAttribute('aria-label',allOpen?'Collapse all course details':'Expand all course details');
 };
 root.querySelectorAll('.grade-card').forEach((card,index)=>{
  if(!shown[index])return;
  const item=gradeCourseDisclosure(card,shown[index],index,opened,update);
  if(item){
   if(!seededGradeCards.has(state)){seededGradeCards.add(state);item.setOpen(true,false);}
   cards.push(item);
  }
 });
 const filterRow=root.querySelector('.filter-row');
 if(!filterRow||cards.length<2)return;
 bulk=document.createElement('button');bulk.type='button';bulk.className='text-btn bpx-grade-bulk';
 bulk.onclick=()=>{
  const expand=cards.some(x=>x.body.hidden);
  cards.forEach(x=>x.setOpen(expand,false));update();
 };
 filterRow.append(bulk);update();
}
const ogGrades=grades;
grades=function(){
 ogGrades();
 const old=$('#view .grade-gpa');if(old)old.outerHTML=gpaSummaryHTML();
 const target=node('bpx-target-gpa');if(target)target.oninput=()=>{const v=numOrNull(target.value);if(isNum(v,0,4)){gradePrefs().target=v;storeGradePrefs();updateGpaHeadline();}else node('bpx-need-text').textContent='Enter a GPA between 0 and 4.';};
 const shown=gradeFilter==='all'?state.courses:state.courses.filter(c=>c.id===gradeFilter);
 $('#view').querySelectorAll('.grade-card').forEach((card,index)=>{
  const c=shown[index];if(!c)return;const items=gradeComponentsOf(state,c.id),m=gradeMath(items,c.target,c.maxScore);
  const first=card.querySelector('.g-summary > div');
  if(first){first.innerHTML=bloomHTML`<small>Current grade</small><b>${f1(m.average)}</b><small>${m.valid?disp(m.earned)+' earned points / 100':'Check weights'}</small>`;}
  if(!items.length)return;
  const pending=items.filter(g=>g.score===null&&g.weight>0);
  const simulator=document.createElement('div');simulator.className='bpx-simulator';simulator.dataset.bpxCourse=c.id;
  simulator.innerHTML=bloomHTML`<div class="bpx-sim-head"><div><h3>What-if simulator</h3><p>Try different scores for pending assessments without changing actual grades.</p></div>${pending.length?'<button class="text-btn" data-bpx-reset-sim="'+esc(c.id)+bloomMarkup('">Clear simulations</button>'):''}</div>
  ${pending.length?`<div class="bpx-slider-grid">${pending.map(g=>bloomHTML`<div class="bpx-slider"><div><label for="bpx-slider-${esc(g.id)}">${esc(g.name)}</label><small>${disp(g.weight)}% weight</small></div><b data-bpx-slider-label="${esc(g.id)}">${g.whatIf===null?'—':disp(g.whatIf)}</b><input id="bpx-slider-${esc(g.id)}" type="range" min="0" max="${clamp(c.maxScore??100,0,1000)}" step=".5" value="${clamp(g.whatIf??80,0,c.maxScore??100)}" data-bpx-slider="${esc(g.id)}" aria-label="Simulated score for ${esc(g.name)}"></div>`).join('')}</div>`:bloomMarkup('<p class="helper">No ungraded components to simulate.</p>')}<div class="bpx-course-estimate">${scenarioResult(c)}</div>`;
  card.append(simulator);
 });
 configureGradeDisclosures($('#view'),shown);
};
function refreshGradeSimulation(c,g){
 const card=$('#view').querySelector('[data-bpx-course="'+CSS.escape(c.id)+'"]');if(!card)return;
 const label=card.querySelector('[data-bpx-slider-label="'+CSS.escape(g.id)+'"]');if(label)label.textContent=disp(g.whatIf);
 const parent=card.closest('.grade-card');
 for(const i of parent.querySelectorAll('[data-grade-item="'+CSS.escape(g.id)+'"][data-grade-field="whatIf"]'))i.value=g.whatIf;
 card.querySelector('.bpx-course-estimate').innerHTML=scenarioResult(c);
 const m=gradeMath(gradeComponentsOf(state,c.id),c.target,c.maxScore);
 const footer=parent.querySelector('.grade-foot');
 if(footer)footer.innerHTML=`<span>${m.valid&&m.scenarioComplete?bloomT('Projected final score:')+' <b>'+disp(m.scenario)+'</b>':bloomT('Enter simulated scores for all pending components to see a projected final score.')}</span><span>${m.valid?bloomT('Maximum possible final score:')+' <b>'+disp(m.possible)+'</b>':bloomT('Fix weights to enable projections.')}</span>`;
 updateGpaHeadline();
}
function openThresholds(){
 const rows=previewScale();
 openModal('Projection grading scale',bloomHTML`<p class="helper">These example score thresholds are only used for predicted grades. Enter your university's actual cutoffs. Confirmed letter grades and grade points stay unchanged.</p><form id="bpx-scale-form"><div class="bpx-scale-rows">${rows.map((r,i)=>bloomHTML`<div class="bpx-scale-row"><b>${esc(r.letter)}</b><label for="bpx-scale-${i}">Minimum score</label><input type="number" min="0" max="100" step=".01" required id="bpx-scale-${i}" value="${r.threshold}"><small>${f2(r.point)} points</small></div>`).join('')}</div><p class="helper" id="bpx-scale-error" role="status"></p><div class="modal-actions"><button type="button" class="btn" data-close>Cancel</button><button class="btn primary" type="submit">Use this scale</button></div></form>`);
 node('bpx-scale-form').onsubmit=e=>{e.preventDefault();const updated=rows.map((r,i)=>({...r,threshold:numOrNull(node('bpx-scale-'+i).value)}));if(!scaleValid(updated)){node('bpx-scale-error').textContent='Each cutoff must be distinct; include a minimum of 0.';return;}gradePrefs().thresholds=Object.fromEntries(updated.map(r=>[r.letter,r.threshold]));storeGradePrefs();closeModal();render();notify('Projection grading scale updated.');};
}
function historyGpa(rows){
 let credits=0,points=0,valid=true;const running=[];
 for(const row of rows){
   const c=numOrNull(row.credits),g=numOrNull(row.gpa);
   if(c===null&&g===null){running.push(null);continue;}
   if(!isNum(c,.01,1000)||!isNum(g,0,4)){valid=false;running.push(null);continue;}
   credits+=c;points+=c*g;running.push(valid?points/credits:null);
 }
 return {credits,points,gpa:valid&&credits?points/credits:null,valid,running};
}
function graduationPlan(p){
 const h=historyGpa(p.history),c=numOrNull(p.termCredits),g=numOrNull(p.termGpa),total=numOrNull(p.gradCredits),goal=numOrNull(p.cumulativeTarget),future=numOrNull(p.futureGpa);
 const termValid=isNum(c,0,1000)&&(c===0||isNum(g,0,4)),afterCredits=termValid&&h.valid?h.credits+c:null,afterPoints=afterCredits===null?null:h.points+(c===0?0:c*g);
 const after=afterCredits>0?afterPoints/afterCredits:null;
 const remaining=afterCredits!==null&&isNum(total,.01,1000)&&total+1e-8>=afterCredits?Math.max(0,total-afterCredits):null;
 const ready=remaining!==null&&isNum(goal,0,4);
 const required=ready&&remaining>1e-8?Math.max(0,(goal*total-afterPoints)/remaining):null;
 const estimated=remaining===null?null:remaining<=1e-8?after:isNum(future,0,4)?(afterPoints+future*remaining)/total:null;
 const termNeed=h.valid&&isNum(c,.01,1000)&&isNum(goal,0,4)?Math.max(0,(goal*(h.credits+c)-h.points)/c):null;
 return {h,termValid,afterCredits,after,remaining,ready,required,estimated,termNeed,goal};
}
function cumulativeRows(rows){
 return rows.length?rows.map((row,i)=>bloomHTML`<div class="bpx-history-row" data-history-row="${i}"><label><span class="bpx-row-label">Semester</span><input data-history-field="name" aria-label="Semester ${i+1} name" value="${esc(row.name)}" placeholder="Semester ${i+1}"></label><label><span class="bpx-row-label">Credits</span><input data-history-field="credits" aria-label="Semester ${i+1} credits" type="number" min=".01" max="1000" step="any" value="${esc(row.credits)}" placeholder="20"></label><label><span class="bpx-row-label">GPA</span><input data-history-field="gpa" aria-label="Semester ${i+1} GPA" type="number" min="0" max="4" step="any" value="${esc(row.gpa)}" placeholder="3.50"></label><div class="bpx-running"><span class="bpx-row-label">CGPA</span><b data-history-running="${i}">—</b></div><button type="button" class="bpx-history-remove" data-history-remove="${i}" aria-label="Remove semester ${i+1}">×</button></div>`).join(''):bloomMarkup('<div class="bpx-history-empty">No previous semesters yet. Add your completed semesters or start from the current one.</div>');
}
function openCumulative(){
 const p=gradePrefs(),r=gpaProjection();
 if(p.termCredits===null)p.termCredits=r.all?String(r.all):'0';
 if(p.termGpa===null)p.termGpa=r.all&&r.credits===r.all&&r.gpa!==null?String(Number(r.gpa.toFixed(6))):sampleContext?'3.65':'';
 const field=(label,id,key,max=4,min=0,step='.01',placeholder='')=>bloomHTML`<div class="field"><label for="${id}">${label}</label><input type="number" id="${id}" data-grad-field="${key}" min="${min}" max="${max}" step="${step}" value="${esc(p[key])}" placeholder="${placeholder}"></div>`;
 const cs=(label,id,detail,cls)=>`<div class="bpx-stat ${cls}"><small>${label}</small><div class="bpx-value"><b id="${id}">—</b><span>/ 4.00</span></div><p id="${id}-detail">${detail}</p></div>`;
 openModal('Cumulative GPA planner',bloomHTML`<div id="bpx-history-planner"><p class="helper bpx-history-intro">Track your completed semesters and plan your graduation GPA. ${sampleContext?'All history and graduation assumptions shown here are sample values.':p.archivedCount?'Fully graded archived semesters are prefilled; check and complete your history before planning.':'Enter actual semester GPAs from your transcript.'}</p><div class="bpx-history-layout"><div class="bpx-history-left"><section class="bpx-history-section"><div class="bpx-history-section-head"><div><h3>Semester history</h3><p>Completed semesters only · weighted by credits</p></div><button class="btn small" type="button" id="bpx-add-semester">${uiIcon('plus',15)} Add semester</button></div><div class="bpx-history-cols" aria-hidden="true"><span>Semester</span><span>Credits</span><span>GPA</span><span>CGPA</span><span></span></div><div id="bpx-history-rows">${cumulativeRows(p.history)}</div><div class="bpx-history-total"><span>Completed credits <b id="bpx-history-credit">—</b></span><span>Cumulative GPA <b id="bpx-history-gpa">—</b></span></div><p class="helper" id="bpx-history-error" role="status"></p></section><section class="bpx-history-section"><h3>Current semester <span class="bpx-history-tag">Projection</span></h3><div class="form-grid bpx-grad-fields">${field('Expected GPA','bpx-next-gpa','termGpa',4,0,'any','3.80')}${field('Planned credits','bpx-next-credits','termCredits',1000,0,'any','20')}</div><p class="helper">${r.credits<r.all?'Only '+r.credits+' of '+r.all+' current credits have a grade projection. Enter an expected GPA for the whole term.':r.all?'Adjust the prefilled current semester estimate as needed.':'Enter your planned GPA and credits, or use 0 credits if you have no current semester.'}</p></section><section class="bpx-history-section"><h3>Graduation goal</h3><div class="form-grid bpx-grad-fields">${field('Target graduation GPA','bpx-cum-goal','cumulativeTarget',4,0,'.01','3.70')}${field('Total graduation credits','bpx-grad-credits','gradCredits',1000,.01,'any','144')}</div><p class="helper">Use your program’s own credit and honors requirements.</p><div class="bpx-current-need"><span>GPA needed this term to reach the target now</span><b id="bpx-term-need">—</b></div></section></div><div class="bpx-history-right"><div class="bpx-history-right-head"><h3>Path to your goal</h3><span class="bpx-history-tag" id="bpx-grad-status">Estimate</span></div><div class="bpx-history-result-grid">${cs('Current CGPA','bpx-history-result','Completed semesters','bpx-sage')}${cs('After this semester','bpx-cum-result','Including planned grades','bpx-petal')}</div><div class="bpx-grad-required"><div><small>Average GPA needed after this semester</small><div class="bpx-value" id="bpx-cum-needed">—</div><p id="bpx-grad-left">Enter your graduation credit requirement.</p></div><div class="bpx-grad-meter" aria-hidden="true"><i id="bpx-grad-bar"></i></div><div class="bpx-grad-axis"><span>0.00</span><span>4.00</span></div><p class="helper" id="bpx-cum-note" role="status"></p></div><div class="bpx-history-section bpx-future-scenario"><h3>What if you keep this GPA?</h3>${field('Expected average GPA in remaining semesters','bpx-future-gpa','futureGpa',4,0,'.01','3.80')}<div class="bpx-forecast"><span>Projected graduation GPA</span><strong id="bpx-grad-prediction">—</strong></div><p class="helper" id="bpx-grad-prediction-note"></p></div><p class="helper bpx-honors-note">GPA projections help with planning, but do not establish cum laude eligibility. Check the full academic rules of your university.</p></div></div><div class="modal-actions"><button class="btn primary" data-close>Done</button></div></div>`);
 const el=node('bpx-history-planner'),rowsEl=node('bpx-history-rows'),out=(id,t)=>{node(id).textContent=t;};
 const update=()=>{
   const a=graduationPlan(p),h=a.h;
   h.running.forEach((g,i)=>{const cell=rowsEl.querySelector('[data-history-running="'+i+'"]');if(cell)cell.textContent=f2(g);});
   out('bpx-history-credit',h.valid?disp(h.credits):'—');
   out('bpx-history-gpa',f2(h.gpa));out('bpx-history-result',f2(h.gpa));out('bpx-history-result-detail',h.valid?disp(h.credits)+' completed credits':'Check semester history');
   out('bpx-history-error',h.valid?'':'Enter both valid credits and GPA (0–4) for each started row.');
   out('bpx-cum-result',f2(a.after));out('bpx-cum-result-detail',a.afterCredits===null?'Enter valid term values':disp(a.afterCredits)+' credits after this term');
   out('bpx-grad-left',a.remaining===null?'Set valid graduation credits':disp(a.remaining)+' credits remaining after this term');
   const over=a.required!==null&&a.required>4+1e-8,done=a.ready&&a.remaining<=1e-8,hit=done&&a.after!==null&&a.after+1e-8>=a.goal;
   out('bpx-cum-needed',a.required===null?'—':requiredGpaText(a.required)+(over?' (above 4.00)':''));
   out('bpx-term-need',a.termNeed===null?'—':a.termNeed>4+1e-8?'Not reachable this term':requiredGpaText(a.termNeed));
   node('bpx-grad-bar').style.width=(a.required===null?0:clamp(a.required/4*100,0,100))+'%';
   node('bpx-grad-bar').classList.toggle('is-over',over);
   out('bpx-grad-status',!a.ready?'Needs input':done?(hit?'Target met':'Below target'):over?'Not reachable':a.required===0?'Target secured':'Achievable');
   out('bpx-cum-note',!h.valid?'Complete your semester history.':!a.termValid?'Enter valid current semester inputs.':a.remaining===null?'Graduation credits must be at least your completed and planned credits.':!a.ready?'Enter a target GPA between 0 and 4.':done?(hit?'Your projected final GPA meets the target.':'No remaining credits to raise the projected GPA.'):over?'Even a 4.00 average on remaining credits would not reach this target.':a.required===0?'Your projected points already cover the target.':'Aim for at least this credit-weighted average across remaining semesters.');
   out('bpx-grad-prediction',f2(a.estimated));out('bpx-grad-prediction-note',a.estimated===null?'Enter a valid future GPA and graduation credits.':!a.ready?'Set a valid graduation target to compare.':a.estimated+1e-8>=a.goal?'Meets the GPA target in this scenario.':(a.goal-a.estimated<.01?'Less than 0.01':f2(a.goal-a.estimated))+' below your GPA target.');
   node('bpx-grad-status').classList.toggle('is-over',over||(done&&!hit));
 };
 const refreshRows=()=>{rowsEl.innerHTML=cumulativeRows(p.history);update();};
 el.addEventListener('input',e=>{
   const t=e.target;if(t.dataset.historyField){p.history[Number(t.closest('[data-history-row]').dataset.historyRow)][t.dataset.historyField]=t.value;}
   else if(t.dataset.gradField)p[t.dataset.gradField]=t.value;
   else return;storeGradePrefs();update();
 });
 node('bpx-add-semester').onclick=()=>{let i=p.history.length+1;while(p.history.some(x=>x.name==='Semester '+i))i++;if(p.history.length>=100)return;p.history.push({name:'Semester '+i,credits:'',gpa:''});storeGradePrefs();refreshRows();rowsEl.querySelector('[data-history-row="'+(p.history.length-1)+'"] [data-history-field="credits"]')?.focus();};
 rowsEl.addEventListener('click',e=>{const b=e.target.closest('[data-history-remove]');if(!b)return;p.history.splice(Number(b.dataset.historyRemove),1);storeGradePrefs();refreshRows();node('bpx-add-semester').focus();});
 update();
}
// Assessments: show recorded readiness, separate initial-confidence planning hints,
// and run the actual scheduler on an isolated draft before applying any changes.
let selectedExam=null,plannerOpen=false,examDraft=null,draftResult=null,plannerState=null,draftBaseState=null;
const readiness=(e)=>{const ts=examTopics(e),ready=ts.filter(t=>t.learned&&independent(t)).length,learned=ts.filter(t=>t.learned).length;return {ts,ready,review:learned-ready,newTopics:ts.length-learned,total:ts.length,percent:ts.length?Math.round(ready/ts.length*100):0};};
const ratingLabel=t=>t.learned?(lastRating(t)?KEYS[lastRating(t)]:'Learned, not reviewed'):'Not learned';
const selectExam=()=>state.exams.find(e=>e.id===selectedExam)||[...state.exams].filter(e=>e.date>=today).sort((a,b)=>a.date.localeCompare(b.date))[0]||state.exams[0];
const option=(val,label,cur)=>`<option value="${esc(val)}" ${val===cur?'selected':''}>${esc(label)}</option>`;
function readinessHTML(e){
 const r=readiness(e),c=course(e.course),upcoming=e.date>=today;
 return bloomHTML`<section class="panel bpx-panel bpx-readiness"><div class="bpx-head"><div><h2>Exam readiness</h2><p>Understand which topics need your attention before an assessment.</p></div><label class="bpx-exam-select"><span>Assessment</span><select id="bpx-exam-select">${[...state.exams].sort((a,b)=>a.date.localeCompare(b.date)).map(x=>option(x.id,course(x.course).code+' · '+x.name+' ('+fmt(x.date)+')',e.id)).join('')}</select></label></div><div class="bpx-readiness-inner"><div class="bpx-readiness-left"><div class="bpx-exam-label"><div class="datebox" style="background:${cleanColor(c.pale)};color:${cleanColor(c.color)}"><b>${parse(e.date).getDate()}</b>${fmt(e.date,{month:'short'})}</div><div><b>${esc(e.name)} · ${esc(c.code)}</b><small>${countdown(e.date)} · ${scopeKnown(e)?bloomText`${r.total} topics assessed`:bloomT('Select exam topics')}</small></div></div><div class="bpx-ready-number"><strong>${scopeKnown(e)&&r.total?r.percent+'%':'—'}</strong><span>topics last rated Good / Easy</span></div><div class="bpx-meter" aria-hidden="true"><i style="width:${r.percent}%"></i></div><p class="helper">Based on recorded review ratings, not a predicted exam score.</p></div><div class="bpx-readiness-right"><div class="bpx-readiness-stats"><div class="bpx-mini bpx-sage"><strong>${r.ready}</strong><small>Good / Easy</small></div><div class="bpx-mini bpx-gold"><strong>${r.review}</strong><small>Needs review</small></div><div class="bpx-mini bpx-petal"><strong>${r.newTopics}</strong><small>Not learned</small></div></div><div class="bpx-actions bpx-readiness-actions"><button class="btn small" data-goal="${esc(e.id)}">View exam topics</button><button class="btn primary small" data-bpx-plan ${!upcoming||!r.total?'disabled':''}>${plannerOpen?'Hide preparation preview':bloomT('Preview preparation')} ${uiIcon('arrow',15)}</button></div></div></div></section>`;
}
function initDraft(e){
 draftBaseState=null;examDraft={examId:e.id,blocked:new Set(state.__bpxUnavailable||[]),topics:Object.fromEntries(examTopics(e).map(t=>[t.id,{difficulty:t.__bpxDifficulty||'normal',confidence:t.__bpxConfidence||'unknown',minutes:t.minutes}]))};draftResult=null;
}
function draftTopicHTML(e){
 return examTopics(e).map(t=>{const d=examDraft.topics[t.id],rated=!!lastRating(t);return bloomHTML`<tr><td><b>${esc(t.title)}</b><small>${esc(ratingLabel(t))}</small></td><td><select aria-label="Initial confidence for ${esc(t.title)}" data-bpx-conf="${esc(t.id)}" ${rated?'disabled':''}>${rated?option('recorded','From review','recorded'):option('unknown','Not set',d.confidence)+option('low','Struggling',d.confidence)+option('medium','Need practice',d.confidence)+option('high','Confident',d.confidence)}</select></td><td><select aria-label="Difficulty for ${esc(t.title)}" data-bpx-diff="${esc(t.id)}">${option('easy','Easy',d.difficulty)+option('normal','Medium',d.difficulty)+option('hard','Hard',d.difficulty)}</select></td><td><input aria-label="Minutes for ${esc(t.title)}" type="number" min="5" max="180" step="5" value="${d.minutes}" data-bpx-minutes="${esc(t.id)}"></td></tr>`;}).join('');
}
function plannerHTML(e){
 return bloomHTML`<section class="panel bpx-panel bpx-planning" id="bpx-planning"><div class="bpx-head"><div><h2>Preparation preview</h2><p>Try different topic estimates and unavailable dates before updating your study plan.</p></div><button class="text-btn" data-bpx-plan-reset>Reset draft</button></div><div class="bpx-plan-grid"><div class="bpx-plan-input"><h3>Topic preferences</h3><p class="helper">Initial confidence is a planning hint, never a recorded review. Difficulty suggests study time; you can adjust minutes.</p><div class="bpx-topic-scroll"><table class="bpx-topic-table"><thead><tr><th>Topic</th><th>Confidence</th><th>Difficulty</th><th>Min.</th></tr></thead><tbody>${draftTopicHTML(e)}</tbody></table></div><div class="bpx-availability"><h3>Unavailable dates</h3><p class="helper">No new study blocks on these dates. Fixed D−2 and D−1 sessions stay on their original dates and show conflicts if necessary.</p><div class="bpx-block-row"><input id="bpx-block-date" type="date" min="${today}" max="${addDays(e.date,-1)}" value="${today}"><button class="btn small" data-bpx-block-add>Add date</button></div><div class="bpx-chips" id="bpx-blocked-list"></div></div><div class="bpx-actions bpx-plan-actions"><button type="button" class="btn primary" data-bpx-build>Update preview ${uiIcon('refresh',15)}</button><button class="btn" data-bpx-apply disabled>${sampleContext?'Apply to sample plan':'Apply to my study plan'}</button></div><p class="helper" id="bpx-plan-notice" role="status"></p></div><div class="bpx-plan-output" id="bpx-plan-output"><div class="bpx-plan-empty"><p>Preview the preparation plan using your current course schedule.</p></div></div></div></section>`;
}
function applyDraft(s,draft){
 s.__bpxUnavailable=[...draft.blocked].sort();
 for(const t of s.topics){const pref=draft.topics[t.id];if(!pref)continue;t.minutes=pref.minutes;t.__bpxDifficulty=pref.difficulty;t.__bpxConfidence=pref.confidence;}
}
function getDraftPlan(e){
 const live=state,liveCache=planCache,clone=copy(state);
 try{
  applyDraft(clone,examDraft);state=clone;planCache=null;
  const ex=state.exams.find(x=>x.id===e.id),p=plan(),r=readiness(ex),rows=[];
  const distribution=p.distribution.byExam[ex.id];
  for(const g of distribution?.groups||[]){const ids=g.items[0].topicIds;rows.push({date:g.date,kind:'topic',title:'Topic preparation',names:ids.map(id=>state.topics.find(t=>t.id===id)?.title||id),minutes:g.minutes,status:'Scheduled'});}
  for(const [date,ts] of Object.entries(p.byDate))if(date<ex.date)for(const t of ts)if(examIncludes(ex,t))rows.push({date,kind:'review',title:'Spaced repetition',names:[t.title],minutes:t.minutes,status:'Scheduled'});
  for(const x of examPrepItems(ex)){rows.push({date:x.date,kind:x.stage==='study'?'practice':'final',title:prepStageLabel(x.stage),names:[],minutes:x.minutes,status:prepStatus(x)});}
  const coveredIds=new Set(distribution?.covered||[]);for(const g of distribution?.groups||[])for(const id of g.items[0].topicIds)coveredIds.add(id);
  for(const t of r.ts)if((t.learned&&independent(t))||p.dateById[t.id]&&p.dateById[t.id]<ex.date)coveredIds.add(t.id);
  const missing=r.ts.filter(t=>!coveredIds.has(t.id)).map(t=>t.title);
  rows.sort((a,b)=>a.date.localeCompare(b.date)||a.kind.localeCompare(b.kind));rows.push({date:ex.date,kind:'exam',title:ex.name,names:[],minutes:0,status:'Exam'});
  const conflicts=rows.filter(r=>r.status==='Conflict'||r.status==='Missed');
  return {rows,missing,conflicts,topicCount:r.total,covered:coveredIds.size,minutes:rows.filter(r=>r.status==='Scheduled'||r.status==='Reserved').reduce((n,r)=>n+r.minutes,0),major:majorExam(ex),distributionStatus:distribution?.status};
 }finally{state=live;planCache=liveCache;}
}
function resultHTML(result){
 const {rows,missing,conflicts}=result;
 const warning=conflicts.length||missing.length;
 return bloomHTML`<div class="bpx-plan-head"><div><h3>Your preparation plan</h3><p class="helper">Based on the existing Bloom scheduler and your draft preferences.</p></div><span class="tag ${warning?'overdue':'done'}">${warning?'Needs attention':bloomT('Plan fits')}</span></div><div class="bpx-plan-results"><div class="bpx-mini bpx-sage"><strong>${result.covered}/${result.topicCount}</strong><small>Ready or scheduled</small></div><div class="bpx-mini bpx-petal"><strong>${result.minutes}</strong><small>Planned minutes</small></div></div>${warning?`<div class="bpx-plan-warning">${conflicts.length?'<b>'+conflicts.length+bloomMarkup(' required preparation session(s) need attention.</b> Fixed dates have not been moved. '):''}${missing.length?'<b>'+missing.length+' topic(s) without an individual study block:</b> '+missing.map(esc).join(', ')+'. '+(!result.major?'Quizzes use regular reviews and fixed exam prep.':'Adjust capacity or study estimates.'):''}</div>`:''}<div class="bpx-journey">${rows.map(r=>`<div class="bpx-journey-row ${r.kind}"><div class="bpx-journey-date"><b>${parse(r.date).getDate()}</b><small>${fmt(r.date,{month:'short'})}</small></div><div class="bpx-session"><div><b>${esc(r.title)}</b><small>${r.names.length?r.names.map(esc).join(' · '):r.kind==='exam'?'Assessment day':fmt(r.date,{weekday:'long'})+' · '+r.minutes+' min'}</small>${r.names.length?'<small>'+r.minutes+' min</small>':''}</div><span class="tag ${r.status==='Conflict'||r.status==='Missed'?'overdue':r.status==='Completed'?'done':''}">${esc(r.status)}</span></div></div>`).join('')}</div>`;
}
function renderBlocked(){
 const holder=node('bpx-blocked-list');if(!holder)return;
 holder.innerHTML=[...examDraft.blocked].sort().map(d=>bloomHTML`<span class="bpx-chip">${fmt(d)} <button type="button" data-bpx-unblock="${esc(d)}" aria-label="Remove unavailable date ${esc(d)}">×</button></span>`).join('')||bloomMarkup('<small class="helper">No unavailable dates added.</small>');
}
function buildPreview(){
 const e=selectExam();if(!e||!examDraft)return;
 if(Object.values(examDraft.topics).some(x=>!isNum(x.minutes,5,180))){node('bpx-plan-notice').textContent='Enter 5–180 minutes for every topic.';return;}
 try{draftResult=getDraftPlan(e);draftBaseState=JSON.stringify(state);node('bpx-plan-output').innerHTML=resultHTML(draftResult);node('bpx-plan-notice').textContent='This draft has not changed your calendar.';$('[data-bpx-apply]').disabled=false;}
 catch(error){node('bpx-plan-notice').textContent='Could not build the draft: '+error.message;}
}
function markDraft(){draftResult=null;const btn=$('[data-bpx-apply]');if(btn)btn.disabled=true;const notice=node('bpx-plan-notice');if(notice)notice.textContent='Preferences changed. Update the preview to see the new plan.';}
// Courses: keep the overview lightweight while preserving every original
// course action in the native disclosure. The selected-course layout is unchanged.
const openedCourseCards=new WeakMap();
const seededCourseCards=new WeakSet();
function courseDisclosureSet(s){
 let opened=openedCourseCards.get(s);
 if(!opened){opened=new Set();openedCourseCards.set(s,opened);}
 return opened;
}
const ogCourses=courses;
courses=function(){
 if(filter!=='all'){ogCourses();return;}
 const opened=courseDisclosureSet(state);
 if(!seededCourseCards.has(state)){
  const first=state.courses.find(c=>state.topics.some(t=>t.course===c.id));
  if(first){opened.add(first.id);seededCourseCards.add(state);}
 }
 ogCourses(opened);
 const root=$('#view'),details=[...root.querySelectorAll('[data-bpx-course-details]')];
 let bulk=null;
 function update(){
  if(bulk){const all=details.every(d=>d.open);bulk.textContent=all?'Collapse all':'Expand all';bulk.setAttribute('aria-label',all?'Collapse all course details':'Expand all course details');}
 }
 function remember(detail){
  if(!detail.isConnected)return;
  if(detail.open)opened.add(detail.dataset.bpxCourseDetails);
  else opened.delete(detail.dataset.bpxCourseDetails);
  const label=detail.querySelector('[data-bpx-course-label]');
  if(label)label.textContent=bloomT(detail.open?'Hide course details':'Show course details')+' · '+bloomText`${detail.dataset.topicCount} topics`;
  update();
 }
 details.forEach(detail=>{detail.ontoggle=()=>remember(detail);});
 const row=root.querySelector('.filter-row');
 if(details.length>1&&row){
  bulk=document.createElement('button');bulk.type='button';bulk.className='text-btn bpx-course-bulk';
  bulk.onclick=()=>{const expand=details.some(d=>!d.open);details.forEach(d=>{d.open=expand;remember(d);});};
  row.append(bulk);update();
 }
};
// Assessment list filters are independent of readiness, preparation drafts,
// deadlines, stored study data and the scheduler.
const assessmentViews=new WeakMap();
const assessmentKinds=[['all','All types'],['quiz','Quiz'],['midterm','Midterm / UTS'],['final','Final / UAS'],['other','Other assessment']];
function assessmentView(s){
 let p=assessmentViews.get(s);
 if(!p){p={course:'all',kind:'all',past:false,tab:'assessments'};assessmentViews.set(s,p);}
 if(!s.courses.some(c=>c.id===p.course))p.course='all';
 if(!assessmentKinds.some(([k])=>k===p.kind))p.kind='all';
 return p;
}
function filterAssessmentGroups(es,p){
 const matches=e=>(p.course==='all'||e.course===p.course)&&(p.kind==='all'||assessmentKind(e)===p.kind);
 const upcoming=es.filter(e=>e.date>=today),past=es.filter(e=>e.date<today);
 const shown=upcoming.filter(matches).sort((a,b)=>a.date.localeCompare(b.date));
 const hidden=upcoming.filter(e=>!matches(e));
 const attention=hidden.filter(e=>dayDiff(e.date,today)<=7||!scopeKnown(e)||examPrepItems(e).some(x=>['Conflict','Missed'].includes(prepStatus(x)))||(majorExam(e)&&['Insufficient capacity','Preparation window ended'].includes(majorPreparation(e)?.status)));
 return {upcoming:shown,past:past.filter(matches).sort((a,b)=>b.date.localeCompare(a.date)),hidden,attention};
}
function assessmentGoalCount(es,p){
 const n=es.filter(e=>(p.course==='all'||e.course===p.course)&&(p.kind==='all'||assessmentKind(e)===p.kind)).length;
 return p.course==='all'&&p.kind==='all'?es.length+' total':n+' of '+es.length;
}
function assessmentGoalResults(es,p){
 const g=filterAssessmentGroups(es,p),filtered=p.course!=='all'||p.kind!=='all';
 const alert=g.attention.length?bloomHTML`<div class="bpx-goal-attention"><div><b>${g.attention.length} upcoming assessment${g.attention.length===1?' needs':'s need'} attention outside this filter</b><small>${g.attention.map(e=>esc(course(e.course).code+' · '+e.name)).join(' · ')}</small></div><button type="button" class="text-btn" data-bpx-show-all>Show all ${uiIcon('arrow',14)}</button></div>`:'';
 const rows=g.upcoming.map(e=>examRow(e,true)).join('')||`<div class="empty">${filtered?'No upcoming assessments match these filters.':'No upcoming assessments.'}</div>`;
 return alert+bloomHTML`<div class="bpx-goal-group-heading"><h3>Upcoming</h3><span>${g.upcoming.length}</span></div>${rows}`+
 (g.past.length?bloomHTML`<details class="bpx-past-assessments" id="bpx-past-assessments" ${p.past?'open':''}><summary><span>Past assessments (${g.past.length})</span>${uiIcon('chevron',17)}</summary><div>${g.past.map(e=>examRow(e,true)).join('')}</div></details>`:'');
}
function assessmentGoalsHTML(es){
 if(!es.length)return bloomMarkup('<section class="panel panel-body"><div class="panel-head"><h2>Assessment goals</h2><span class="helper">0 total</span></div><div class="empty">No assessments. Add your first quiz or exam.</div></section>');
 const p=assessmentView(state);
 return bloomHTML`<section class="panel panel-body bpx-assessment-goals"><div class="panel-head"><h2>Assessment goals</h2><span class="helper" id="bpx-goal-count">${assessmentGoalCount(es,p)}</span></div><div class="bpx-goal-filters"><label>Course<select id="bpx-goal-course">${option('all','All courses',p.course)}${state.courses.map(c=>option(c.id,c.code,p.course)).join('')}</select></label><label>Assessment type<select id="bpx-goal-kind">${assessmentKinds.map(([k,l])=>option(k,l,p.kind)).join('')}</select></label></div><div id="bpx-goal-results">${assessmentGoalResults(es,p)}</div></section>`;
}
function bindAssessmentGoals(es){
 if(!es.length)return;
 const p=assessmentView(state),result=node('bpx-goal-results'),courseSelect=node('bpx-goal-course'),kindSelect=node('bpx-goal-kind');
 if(!result||!courseSelect||!kindSelect)return;
 function bindPast(){
  const past=node('bpx-past-assessments');if(past)past.ontoggle=()=>{p.past=past.open;};
  const reset=result.querySelector('[data-bpx-show-all]');
  if(reset)reset.onclick=()=>{p.course='all';p.kind='all';courseSelect.value='all';kindSelect.value='all';refresh();courseSelect.focus({preventScroll:true});};
 }
 function refresh(){result.innerHTML=assessmentGoalResults(es,p);const count=node('bpx-goal-count');if(count)count.textContent=assessmentGoalCount(es,p);bindPast();}
 courseSelect.onchange=()=>{p.course=courseSelect.value;refresh();};
 kindSelect.onchange=()=>{p.kind=kindSelect.value;refresh();};
 bindPast();
}
// Two dedicated views: counts include all pending deadlines / upcoming exams,
 // independently of the assessment goal filters.
function assessmentTabsHTML(s,p){
 const pending=(s.deadlines||[]).filter(d=>!d.done);
 const urgent=pending.filter(d=>d.date<=addDays(today,3)).length;
 const upcoming=s.exams.filter(e=>e.date>=today).length;
 const button=(tab,label,count,extra='')=>`<button type="button" id="bpx-tab-${tab}" role="tab" aria-selected="${p.tab===tab}" aria-controls="bpx-assessment-panel" tabindex="${p.tab===tab?0:-1}" data-bpx-assessment-tab="${tab}"><span>${label}</span><span class="bpx-tab-count">${count}</span>${extra}</button>`;
 return bloomHTML`<div class="bpx-assessment-tabs" role="tablist" aria-label="Assessments and deadlines">${button('assessments','Assessments',upcoming)}${button('deadlines','Deadlines',pending.length,urgent?bloomHTML`<span class="bpx-tab-urgent" title="Due within 3 days or overdue" aria-label="${urgent} deadlines due within 3 days or overdue">${urgent} urgent</span>`:'')}</div>`;
}
function bindAssessmentTabs(p){
 function activate(tab){
  if(tab===p.tab)return;
  p.tab=tab;render();node('bpx-tab-'+tab)?.focus({preventScroll:true});
 }
 for(const tab of ['assessments','deadlines']){
  const el=node('bpx-tab-'+tab);if(!el)continue;
  el.onclick=()=>activate(tab);
  el.onkeydown=e=>{
   if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
   e.preventDefault();
   activate(e.key==='Home'?'assessments':e.key==='End'?'deadlines':tab==='assessments'?'deadlines':'assessments');
  };
 }
}
// A deadline link should always open the deadlines view, even if the source
// is the Overview or a course. Legacy landing previews still use data-page.
const ogNewClick=newClick;
newClick=function(e){
 const d=e.target.closest('button')?.dataset;
 if(d?.page==='assessments'&&d.assessmentTab==='deadlines'){
  if(page==='mapping'||(page==='setup'&&featureCtx))return ogNewClick(e);
  assessmentView(state).tab='deadlines';setPage('assessments');return true;
 }
 if(d?.page==='assessments'&&page==='mapping')assessmentView(state).tab='assessments';
 return ogNewClick(e);
};
const ogAssessments=assessments;
assessments=function(){
 if(plannerState!==state){plannerState=state;selectedExam=null;plannerOpen=false;examDraft=null;draftResult=null;}
 const p=assessmentView(state);
 ogAssessments(assessmentGoalsHTML,{tab:p.tab,tabs:assessmentTabsHTML(state,p)});
 bindAssessmentTabs(p);
 if(p.tab==='deadlines'||!state.exams.length)return;
 bindAssessmentGoals(state.exams);
 const e=selectExam();selectedExam=e.id;
 const panel=node('bpx-assessment-panel');
 panel.insertAdjacentHTML('afterbegin',readinessHTML(e));
 node('bpx-exam-select').onchange=()=>{selectedExam=node('bpx-exam-select').value;examDraft=null;draftResult=null;render();};
 const readiness=$('#view .bpx-readiness');
 if(plannerOpen&&scopeKnown(e)&&examTopics(e).length&&e.date>=today){
  if(!examDraft||examDraft.examId!==e.id||Object.keys(examDraft.topics).length!==examTopics(e).length||examTopics(e).some(t=>!examDraft.topics[t.id])||(draftBaseState!==null&&draftBaseState!==JSON.stringify(state)))initDraft(e);
  readiness.insertAdjacentHTML('afterend',plannerHTML(e));
  renderBlocked();if(draftResult&&draftBaseState===JSON.stringify(state)){node('bpx-plan-output').innerHTML=resultHTML(draftResult);$('[data-bpx-apply]').disabled=false;}else buildPreview();
 }
};
document.addEventListener('input',ev=>{
 const input=ev.target,ds=input.dataset;
 if(ds.bpxSlider){const g=state.gradeItems.find(g=>g.id===ds.bpxSlider);const c=state.courses.find(c=>c.id===g?.course);if(g&&c){g.whatIf=Number(input.value);refreshGradeSimulation(c,g);save();}}
 if(examDraft&&ds.bpxMinutes){examDraft.topics[ds.bpxMinutes].minutes=numOrNull(input.value);markDraft();}
});
document.addEventListener('change',ev=>{
 const d=ev.target.dataset;if(!examDraft)return;
 if(d.bpxConf){examDraft.topics[d.bpxConf].confidence=ev.target.value;markDraft();}
 if(d.bpxDiff){const p=examDraft.topics[d.bpxDiff],t=state.topics.find(t=>t.id===d.bpxDiff);p.difficulty=ev.target.value;p.minutes=clamp(Math.round(t.minutes*({easy:.75,normal:1,hard:1.5}[p.difficulty])/5)*5,5,180);const row=ev.target.closest('tr');row.querySelector('[data-bpx-minutes]').value=p.minutes;markDraft();}
});
document.addEventListener('click',ev=>{
 const b=ev.target.closest('button');if(!b)return;const d=b.dataset;
 if('bpxThresholds'in d){openThresholds();}
 else if('bpxCumulative'in d){openCumulative();}
 else if(d.bpxResetSim){gradeComponentsOf(state,d.bpxResetSim).forEach(g=>{if(g.score===null)g.whatIf=null;});save();render();}
 else if('bpxPlan'in d){plannerOpen=!plannerOpen;examDraft=null;draftResult=null;render();if(plannerOpen)node('bpx-planning')?.scrollIntoView({block:'start',behavior:'smooth'});}
 else if('bpxPlanReset'in d){initDraft(selectExam());render();}
 else if('bpxBlockAdd'in d){const v=node('bpx-block-date').value,e=selectExam();if(validDate(v)&&v>=today&&v<e.date){examDraft.blocked.add(v);renderBlocked();markDraft();}else node('bpx-plan-notice').textContent='Choose a date from today to before the exam.';}
 else if(d.bpxUnblock){examDraft.blocked.delete(d.bpxUnblock);renderBlocked();markDraft();}
 else if('bpxBuild'in d){buildPreview();}
 else if('bpxApply'in d&&draftResult&&examDraft){if(plannerState!==state||draftBaseState!==JSON.stringify(state)){notify('Your saved plan changed. Reopen the preparation preview.');plannerOpen=false;examDraft=null;draftResult=null;render();return;}applyDraft(state,examDraft);save();plannerOpen=false;examDraft=null;draftResult=null;render();notify(sampleContext?'Sample preparation preferences applied. Your real workspace is unchanged.':'Preparation preferences saved. Your study calendar is updated.');}
},true);
function seedExampleGrades(){
 if(!sampleContext||state.gradeItems.length)return;
 const values={ddp:{credits:4,target:85,assessment:[['Assignment',20,85,null],['Quiz',20,78,null],['Midterm exam',30,82,null],['Final exam',30,null,90]]},md:{credits:3,target:85,assessment:[['Assignments',20,90,null],['Midterm exam',30,80,null],['Final exam',50,null,80]]},ddak:{credits:3,target:85,letter:'A',assessment:[['Assignment',40,90,null],['Final exam',60,87,null]]},ppsi:{credits:3,target:85,letter:'A-',assessment:[['Assignment',40,87,null],['Final exam',60,82,null]]},alin:{credits:3,target:85,assessment:[['Assignments',25,null,null],['Midterm exam',35,null,null],['Final exam',40,null,null]]}};
 for(const c of state.courses){const v=values[c.id];if(!v)continue;c.credits=v.credits;c.target=v.target;if(v.letter)c.letter=v.letter;for(const [name,weight,score,whatIf] of v.assessment)state.gradeItems.push({id:uid(),course:c.id,name,weight,score,whatIf,examId:''});}
}
const previousStartDemo=startWelcomeDemo;
startWelcomeDemo=function(){const wasSample=sampleContext;previousStartDemo();if(!wasSample&&sampleContext){seedExampleGrades();render();}};
})();
