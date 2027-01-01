(function(){
'use strict';
// Localize presentation copy only; data and scheduler enums remain canonical.
const bloomT=value=>globalThis.BloomI18n?.t(value)??value;
const bloomHTML=(parts,...values)=>globalThis.BloomI18n?.html(parts,...values)??parts.reduce((out,part,i)=>out+part+(i<values.length?String(values[i]):''),'');
const bloomMarkup=value=>globalThis.BloomI18n?.markup(value)??value;
const bloomText=(parts,...values)=>globalThis.BloomI18n?.text(parts,...values)??parts.reduce((out,part,i)=>out+part+(i<values.length?String(values[i]):''),'');

const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;};
const set=(id,value)=>{$(id).textContent=id==='st-plan-title'?value:bloomT(value);};
const num=v=>v===''||v===null||v===undefined?null:Number(v);
const valid=(v,min,max)=>v!==null&&Number.isFinite(v)&&v>=min&&v<=max;
const round=(v,d=1)=>v===null||!Number.isFinite(v)?'—':v.toFixed(d);
const fmt=(v,d=1)=>v===null||!Number.isFinite(v)?'—':String(Number(v.toFixed(d)));
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const listen=(id,event,fn)=>$(id).addEventListener(event,fn);
const bar=(id,p)=>$(id).style.width=clamp(p||0,0,100)+'%';
const mark=(id,text,kind='')=>{$(id).className='st-status'+(kind?' '+kind:'');set(id,text);};
const makeInput=(value,label,type='text',min,max,step)=>{let i=el('input');i.type=type;i.value=value??'';i.setAttribute('aria-label',bloomT(label));if(type==='text')i.maxLength=120;if(min!==undefined)i.min=min;if(max!==undefined)i.max=max;if(step!==undefined)i.step=step;return i;};
const cell=(row,node)=>{const td=el('td');td.append(node);row.append(td);return td;};
const removeBtn=(label,fn)=>{let b=el('button','st-remove','×');b.type='button';b.setAttribute('aria-label',bloomT(label));b.onclick=fn;return b;};
const select=(values,label,value)=>{let s=el('select');s.setAttribute('aria-label',bloomT(label));for(const [v,name] of values){let op=el('option','',bloomT(name));op.value=v;s.append(op);}s.value=value;return s;};
let uid=1;
let assessments=[],gpaRows=[],scale=[],topics=[],blocked=new Set(),latestPlan=null;
const defaultScale=[['A',85,4],['A−',80,3.7],['B+',75,3.3],['B',70,3],['B−',65,2.7],['C+',60,2.3],['C',55,2],['D',45,1],['E',0,0]];
function gradeMath(rows,target){
  const completeWeights=rows.every(r=>valid(num(r.weight),0,100));
  const weight=rows.reduce((s,r)=>s+(valid(num(r.weight),0,100)?num(r.weight):0),0);
  const badScores=rows.some(r=>r.score!==''&&!valid(num(r.score),0,100));
  const validWeights=completeWeights && Math.abs(weight-100)<0.00001 && !badScores;
  let gradedWeight=0,earned=0,remaining=0,scenarioPoints=0,badScenario=false;
  for(const r of rows){const w=num(r.weight),score=num(r.score);
    if(!valid(w,0,100))continue;
    if(valid(score,0,100)){gradedWeight+=w;earned+=w*score/100;}
    else if(r.score===''){remaining+=w;if(valid(num(r.scenario),0,100))scenarioPoints+=w*num(r.scenario)/100;else if(w>0)badScenario=true;}
  }
  const current=!badScores&&completeWeights&&gradedWeight>0?earned/(gradedWeight/100):null;
  const required=validWeights&&remaining>0&&valid(target,0,100)?Math.max(0,(target-earned)/(remaining/100)):null;
  const projected=validWeights&&!badScenario?earned+scenarioPoints:null;
  return {weight,gradedWeight,earned,remaining,current,required,projected,validWeights,badScores,completeWeights,badScenario};
}
function pointsFor(score){
  if(score===null||!validScale())return null;
  for(const r of [...scale].sort((a,b)=>num(b.threshold)-num(a.threshold)))if(score>=num(r.threshold))return {points:num(r.points),letter:r.letter};
  return null;
}
function validScale(){return scale.every(r=>valid(num(r.threshold),0,100)&&valid(num(r.points),0,4))&&new Set(scale.map(r=>num(r.threshold))).size===scale.length&&scale.some(r=>num(r.threshold)===0);}
function renderScale(){
  const box=$('st-scale-rows');box.replaceChildren();
  for(const r of scale){
    const div=el('div','st-scale-row');div.append(el('b','',r.letter));
    for(const [key,label,max] of [['threshold','Min. score',100],['points','Grade points',4]]){
      const lab=el('label','',bloomT(label)),input=makeInput(r[key],r.letter+' '+label,'number',0,max,'.01');lab.append(input);div.append(lab);input.oninput=()=>{r[key]=input.value;updateGrade();};
    }box.append(div);
  }
}
function resetScale(){// Record use only after an edited numerical input produces a valid calculation.
document.addEventListener?.('change',event=>{
 if(!event.target.matches?.('input[type="number"],input[type="range"],select'))return;
 if(!$('st-course-panel').hidden){
  const r=gradeMath(assessments,num($('st-target-input').value));
  if(r.validWeights&&(r.current!==null||r.projected!==null||r.required!==null))globalThis.BloomAnalytics?.once('gpa_calculated','course');
 }else if(!$('st-semester-panel').hidden){
  const r=gpaMath(gpaRows);if(r.gpa!==null&&!r.invalid)globalThis.BloomAnalytics?.once('gpa_calculated','semester');
 }else if(cumulativeMath(...['st-prev-gpa','st-prev-credits','st-next-gpa','st-next-credits','st-cum-target'].map(id=>num($(id).value))))globalThis.BloomAnalytics?.once('gpa_calculated','cumulative');
});
scale=defaultScale.map(([letter,threshold,points])=>({letter,threshold:String(threshold),points:String(points)}));renderScale();updateGrade();}
function addAssessment(name='',weight='',score='',scenario='80'){assessments.push({id:uid++,name,weight:String(weight),score:String(score),scenario:String(scenario)});}
function loadGradeExample(){assessments=[];addAssessment(bloomT('Assignments'),20,90);addAssessment(bloomT('Midterm exam'),30,80);addAssessment(bloomT('Final exam'),50,'',80);$('st-course-name').value=bloomT('Discrete Mathematics');$('st-course-credits').value=3;$('st-target-input').value=85;$('st-target-range').value=85;renderAssessments();updateGrade();}
function renderAssessments(){
  const body=$('st-assessment-rows');body.replaceChildren();
  for(const r of assessments){
    const tr=el('tr');const name=makeInput(r.name,'Assessment name');name.placeholder=bloomT('e.g. Quiz');name.oninput=()=>{r.name=name.value;renderScenarios();};cell(tr,name);
    const weight=makeInput(r.weight,bloomText`Weight for ${r.name||bloomT('Assessment')}`,'number',0,100,'.1');weight.placeholder='0';weight.oninput=()=>{r.weight=weight.value;renderScenarios();updateGrade();};cell(tr,weight);
    const score=makeInput(r.score,bloomText`Score for ${r.name||bloomT('Assessment')}`,'number',0,100,'.1');score.placeholder=bloomT('Not graded');score.oninput=()=>{const wasBlank=r.score==='';r.score=score.value;if(wasBlank!==(r.score===''))renderScenarios();updateGrade();};cell(tr,score);
    let rm=removeBtn(bloomText`Remove ${r.name||bloomT('Assessment')}`,()=>{assessments=assessments.filter(x=>x.id!==r.id);renderAssessments();updateGrade();});rm.disabled=assessments.length===1;cell(tr,rm);body.append(tr);
  }
  $('st-add-assessment').disabled=assessments.length>=30;renderScenarios();
}
function renderScenarios(){
  const box=$('st-scenario-rows');box.replaceChildren();
  const missing=assessments.filter(r=>r.score===''&&num(r.weight)!==0);
  if(!missing.length){box.append(el('p','st-note',bloomT('All weighted assessments have scores. There is no ungraded work to simulate.')));return;}
  for(const r of missing){
    const line=el('div','st-scenario-row');const title=el('div');title.append(el('b','',r.name||bloomT('Ungraded assessment')),el('small','',r.weight===''?bloomT('Weight not set'):bloomText`${r.weight}% of course`));
    const input=makeInput(r.scenario,bloomText`Estimated score for ${r.name||bloomT('Assessment')}`,'number',0,100,'.1');
    const slider=makeInput(valid(num(r.scenario),0,100)?r.scenario:80,bloomText`Simulate ${r.name||bloomT('Assessment')}`,'range',0,100,'.1');slider.className='st-range';
    input.oninput=()=>{r.scenario=input.value;if(valid(num(input.value),0,100))slider.value=input.value;updateGrade();};
    slider.oninput=()=>{r.scenario=slider.value;input.value=slider.value;updateGrade();};line.append(title,input,slider);box.append(line);
  }
}
function updateGrade(){
  const target=num($('st-target-input').value),r=gradeMath(assessments,target),gp=pointsFor(r.projected);
  set('st-total-weight',bloomText`Total weight: ${fmt(r.weight)}%`);
  $('st-total-weight').style.color=r.validWeights?'var(--fern)':'#9b395b';
  set('st-grade-error',r.badScores?'Scores must be between 0 and 100.':!r.completeWeights?'Every assessment needs a valid weight.':Math.abs(r.weight-100)>0.00001?'Weights must add up to 100% for target and projection calculations.':r.badScenario?'Enter a valid score for every remaining assessment to see the projection.':'');
  set('st-current-grade',round(r.current));set('st-current-caption',r.current===null?'Enter at least one valid graded score.':bloomText`Based on ${fmt(r.gradedWeight)}% of the course`);set('st-completed-weight',fmt(r.gradedWeight)+'%');bar('st-graded-bar',r.gradedWeight);
  set('st-needed-grade',round(r.required));set('st-target-label',valid(target,0,100)?fmt(target):'—');
  set('st-needed-caption',!valid(target,0,100)?'Enter a target from 0 to 100.':!r.validWeights?'Complete the assessment weights to calculate this.':r.remaining===0?'All grades are confirmed; no remaining assessments.':r.required>100?'This target is not achievable with the remaining scores.':r.required===0?'Your target is already secured even if remaining scores are zero.':bloomT('Required average on remaining assessments.'));
  set('st-projected-grade',round(r.projected));let delta=r.projected===null||!valid(target,0,100)?null:r.projected-target;
  if(delta===null)mark('st-projected-status','Add valid weights and scores','warn');else if(delta>=-0.00001)mark('st-projected-status',delta<.05?'Target reached':bloomText`${fmt(delta)} points above target`);else mark('st-projected-status',bloomText`${fmt(-delta)} points below target`,'warn');
  set('st-projected-gp',gp?round(gp.points,2)+' · '+gp.letter:'—');set('st-scale-message',validScale()?'':'Use distinct thresholds, including 0, and points between 0 and 4.');
  $('st-add-to-gpa').disabled=!gp||!valid(num($('st-course-credits').value),.01,100);
}
function tab(name,focus=false){for(const n of ['course','semester','cumulative']){let active=n===name;$('st-tab-'+n).setAttribute('aria-selected',String(active));$('st-tab-'+n).classList.toggle('active',active);$('st-tab-'+n).tabIndex=active?0:-1;$('st-'+n+'-panel').hidden=!active;}if(focus)$('st-tab-'+name).focus();}
function addGpa(name='',credits='',grade='',type='projected',source=null){gpaRows.push({id:uid++,name,credits:String(credits),grade:String(grade),type,source});}
function gpaMath(rows){
  let credit=0,points=0,confirmedCredit=0,confirmedPoints=0,projected=0,invalid=0;
  for(const row of rows){if(row.grade==='')continue;const c=num(row.credits),g=num(row.grade);if(!valid(c,.01,100)||!valid(g,0,4)){invalid++;continue;}credit+=c;points+=c*g;if(row.type==='confirmed'){confirmedCredit+=c;confirmedPoints+=c*g;}else projected++;}
  return {credit,gpa:credit?points/credit:null,confirmed:confirmedCredit?confirmedPoints/confirmedCredit:null,projected,invalid};
}
function renderGpa(){const body=$('st-gpa-rows');body.replaceChildren();for(const r of gpaRows){const tr=el('tr');for(const [key,label,type,min,max,step] of [['name','Course name','text'],['credits','Credits','number',.01,100,'any'],['grade','Grade points','number',0,4,'any']]){
  const input=makeInput(r[key],label,type,min,max,step);input.placeholder=key==='name'?bloomT('Course'):key==='credits'?'3':'—';input.oninput=()=>{r[key]=input.value;updateGpa();};cell(tr,input);}
  const s=select([['confirmed','Confirmed'],['projected','Projected']],'Grade type',r.type);s.onchange=()=>{r.type=s.value;updateGpa();};cell(tr,s);let rm=removeBtn('Remove course',()=>{gpaRows=gpaRows.filter(x=>x.id!==r.id);renderGpa();updateGpa();});rm.disabled=gpaRows.length===1;cell(tr,rm);body.append(tr);}
  $('st-add-course').disabled=gpaRows.length>=100;
}
function loadGpaExample(){gpaRows=[];addGpa(bloomT('Programming'),4,4,'confirmed');addGpa(bloomT('Discrete Mathematics'),3,3.7,'projected','course-projection');addGpa(bloomT('Linear Algebra'),3,3.3,'projected');renderGpa();updateGpa();}
function updateGpa(){const r=gpaMath(gpaRows);set('st-sem-gpa',round(r.gpa,2));bar('st-sem-bar',r.gpa===null?0:r.gpa/4*100);set('st-sem-credits',fmt(r.credit,2));set('st-confirmed-gpa',round(r.confirmed,2));set('st-projected-count',r.projected);set('st-gpa-message',r.invalid?'Invalid credits or grade points were excluded.':'');$('st-use-in-cumulative').disabled=r.gpa===null;}
function cumulativeMath(pg,pc,ng,nc,target){
 if(!valid(pc,0,500)||!valid(nc,.01,100)||!valid(ng,0,4)||!valid(target,0,4)||(pc>0&&!valid(pg,0,4)))return null;
 const past=(pg||0)*pc,total=pc+nc;return {total,projected:(past+ng*nc)/total,needed:Math.max(0,(target*total-past)/nc)};
}
function updateCumulative(){let r=cumulativeMath(...['st-prev-gpa','st-prev-credits','st-next-gpa','st-next-credits','st-cum-target'].map(id=>num($(id).value)));set('st-cum-gpa',round(r?.projected??null,2));set('st-cum-credits',fmt(r?.total??null,2));set('st-cum-needed',round(r?.needed??null,2));set('st-cum-message',!r?'Enter valid credits and grades on a 4.00 scale.':r.needed>4?'This target cannot be reached within this semester alone.':r.needed===0?'Your target is already secured this semester.':'Semester GPA needed to reach your target cumulative GPA.');}
// Exam schedule (date-only UTC arithmetic, no server or account storage).
const DAY=86400000;
const dateStr=n=>new Date(n).toISOString().slice(0,10);
function localDay(offset=0){const d=new Date();return dateStr(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())+DAY*offset);}
function dateNum(value){if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;const n=Date.parse(value+'T00:00:00Z');return Number.isFinite(n)&&dateStr(n)===value?n:null;}
const confidenceLevel={struggling:3,practice:2,confident:1},difficultyLevel={high:3,medium:2,low:1};
function makePlan({from,to,blocks,minutes,days,blocked,topics}){
 const start=dateNum(from),end=dateNum(to);
 if(start===null||end===null||end<=start||end-start>DAY*180)throw Error('Choose an exam date 1–180 days after your start date.');
 if(!Number.isInteger(blocks)||blocks<1||blocks>6||!Number.isInteger(minutes)||minutes<10||minutes>120)throw Error('Choose 1–6 daily blocks and 10–120 minutes per block.');
 if(!days.length)throw Error('Choose at least one available weekday.');
 if(!topics.length||topics.length>60||topics.some(t=>!t.name.trim()))throw Error('Enter a name for every topic (up to 60).');
 const available=[];for(let n=start;n<end;n+=DAY)if(days.includes(new Date(n).getUTCDay())&&!blocked.has(dateStr(n)))available.push(n);
 const work=topics.map((t,index)=>({...t,index,rank:confidenceLevel[t.confidence]*3+difficultyLevel[t.difficulty],required:Math.min(4,difficultyLevel[t.difficulty]+(t.confidence==='struggling'?1:0)-(t.confidence==='confident'?1:0))})).map(t=>({...t,required:Math.max(1,t.required),scheduled:0})).sort((a,b)=>b.rank-a.rank||a.index-b.index);
 const preparation=available.slice(-2),studyDates=available.slice(0,Math.max(0,available.length-2));
 const schedules=[];let queue=work.flatMap(t=>Array.from({length:t.required},(_,i)=>({topic:t,part:i+1})));
 // Protect the highest priority topics while spreading work over available dates.
 const wanted=queue.length,scheduled=Math.min(wanted,studyDates.length*blocks);
 const groups=new Map();for(let i=0;i<scheduled;i++){
   const date=studyDates[Math.floor(i*studyDates.length/scheduled)],task=queue[i];task.topic.scheduled++;
   if(!groups.has(date))groups.set(date,[]);groups.get(date).push({name:task.topic.name+(task.topic.required>1?' · '+task.part+'/'+task.topic.required:''),kind:'study',priority:task.topic.confidence==='struggling'||task.topic.difficulty==='high'});
 }
 for(const [date,sessions] of groups)schedules.push({date,sessions});
 if(preparation.length===2)schedules.push({date:preparation[0],sessions:[{name:'Practice questions & check weak topics',kind:'practice'}]});
 if(preparation.length>=1)schedules.push({date:preparation.at(-1),sessions:[{name:'Final review & recall',kind:'final'}]});
 schedules.push({date:end,sessions:[{name:'Exam day',kind:'exam'}]});schedules.sort((a,b)=>a.date-b.date);
 const finished=work.filter(t=>t.scheduled===t.required).length;
 return {schedules,covered:finished,total:work.length,studyBlocks:scheduled,totalBlocks:scheduled+preparation.length,totalMinutes:(scheduled+preparation.length)*minutes,minutes,uncovered:work.filter(t=>t.scheduled<t.required).map(t=>({name:t.name,missing:t.required-t.scheduled})),missingPrep:2-preparation.length};
}
function topic(name='',confidence='practice',difficulty='medium'){topics.push({id:uid++,name,confidence,difficulty});}
function renderTopics(){const body=$('st-topic-rows');body.replaceChildren();for(const r of topics){const tr=el('tr');const input=makeInput(r.name,'Topic name');input.placeholder=bloomT('Topic name');input.oninput=()=>{r.name=input.value;stale();};cell(tr,input);
 const confidence=select([['struggling','Struggling'],['practice','Need practice'],['confident','Confident']],'Confidence',r.confidence);confidence.onchange=()=>{r.confidence=confidence.value;stale();};cell(tr,confidence);
 const difficulty=select([['high','High'],['medium','Medium'],['low','Low']],'Difficulty',r.difficulty);difficulty.onchange=()=>{r.difficulty=difficulty.value;stale();};cell(tr,difficulty);
 const rm=removeBtn('Remove topic',()=>{topics=topics.filter(x=>x.id!==r.id);renderTopics();stale();});rm.disabled=topics.length===1;cell(tr,rm);body.append(tr);}
 set('st-topic-count',topics.length===1?bloomText`${topics.length} topic`:bloomText`${topics.length} topics`);$('st-add-topic').disabled=topics.length>=60;
}
function renderBlocked(){const box=$('st-blocked-list');box.replaceChildren();for(const date of [...blocked].sort()){const chip=el('span','st-blocked-chip',date);const rm=el('button','','×');rm.type='button';rm.setAttribute('aria-label','Remove unavailable date '+date);rm.onclick=()=>{blocked.delete(date);renderBlocked();stale();};chip.append(rm);box.append(chip);}}
function loadExamExample(){topics=[];topic(bloomT('Modular arithmetic'),'struggling','high');topic(bloomT('Graph theory'),'practice','medium');topic(bloomT('Relations & functions'),'confident','low');$('st-exam-name').value=bloomT('Discrete Mathematics');$('st-exam-start').value=localDay();$('st-exam-date').value=localDay(8);$('st-exam-blocks').value=2;$('st-exam-minutes').value=25;for(const c of $('st-available-days').querySelectorAll('input'))c.checked=true;blocked=new Set();$('st-blocked-date').value='';renderTopics();renderBlocked();generatePlan();}
function stale(){if(latestPlan){$('st-plan-stale').hidden=false;$('st-download-plan').disabled=true;}}
function generatePlan(interactive=false){
 try{
  const opts={from:$('st-exam-start').value,to:$('st-exam-date').value,blocks:num($('st-exam-blocks').value),minutes:num($('st-exam-minutes').value),days:[...$('st-available-days').querySelectorAll('input:checked')].map(c=>Number(c.value)),blocked,topics};
  latestPlan=makePlan(opts);latestPlan.name=$('st-exam-name').value.trim()||bloomT('My exam');latestPlan.end=opts.to;
  set('st-plan-error','');$('st-plan-stale').hidden=true;$('st-download-plan').disabled=false;renderPlan(latestPlan);if(interactive)globalThis.BloomAnalytics?.track('exam_plan_generated');
 }catch(e){set('st-plan-error',e.message);stale();}
}
const weekday=n=>new Intl.DateTimeFormat(globalThis.BloomI18n?.locale||'en',{weekday:'short',timeZone:'UTC'}).format(new Date(n));
const month=n=>new Intl.DateTimeFormat(globalThis.BloomI18n?.locale||'en',{month:'short',timeZone:'UTC'}).format(new Date(n));
function renderPlan(p){
 set('st-plan-title',p.name);set('st-plan-topics',p.covered+'/'+p.total);set('st-plan-duration',(p.totalMinutes>=60?Math.floor(p.totalMinutes/60)+'h ':'')+(p.totalMinutes%60)+'m');set('st-plan-blocks',p.totalBlocks);bar('st-plan-progress',p.total?p.covered/p.total*100:0);set('st-plan-date-label',bloomText`Exam · ${month(dateNum(p.end))} ${new Date(dateNum(p.end)).getUTCDate()}`);
 const warnings=[];if(p.uncovered.length)warnings.push(bloomText`Not enough time for ${p.uncovered.map(t=>t.name+' ('+(t.missing===1?bloomText`${t.missing} block`:bloomText`${t.missing} blocks`)+')').join(', ')}. Start earlier or adjust your study capacity.`);if(p.missingPrep)warnings.push(p.missingPrep===2?'No available days for practice or final review.':'No separate practice day available.');
 $('st-plan-warning').hidden=!warnings.length;set('st-plan-warning',warnings.map(bloomT).join(' '));mark('st-plan-fit',warnings.length?'Needs more time':'Plan fits',warnings.length?'warn':'');
 const box=$('st-journey');box.replaceChildren();
 for(const day of p.schedules){const node=el('div','st-journey-day');const date=el('div','st-journey-date');date.append(el('strong','',new Date(day.date).getUTCDate()),el('span','',month(day.date)));node.append(date);
 const label=el('h3','',weekday(day.date)+' · '+bloomT(day.sessions[0].kind==='exam'?'Exam day':day.sessions[0].kind==='practice'?'Practice':day.sessions[0].kind==='final'?'Final review':'Study topics'));
 if(day.sessions[0].kind!=='exam')label.append(el('small','',' · '+day.sessions.length*p.minutes+' min'));node.append(label);
 for(const task of day.sessions){let label=task.kind==='study'?task.name:bloomT(task.name);if(task.kind==='practice'||task.kind==='final'){const delta=(dateNum(p.end)-day.date)/DAY;label=(globalThis.BloomI18n?.lang==='id'?'H':'D')+'−'+delta+' · '+label;}const session=el('div','st-session '+task.kind);session.append(el('span','',label));if(task.priority)session.append(el('span','st-priority',bloomT('Priority')));node.append(session);}box.append(node);}
}
const csvCell=v=>'"'+String(v).replace(/^[\s]*[=+\-@\t\r]/,m=>"'"+m).replace(/"/g,'""')+'"';
function downloadPlan(){if(!latestPlan||$('st-download-plan').disabled)return;const rows=[['Exam','Date','Session','Task','Minutes']];for(const d of latestPlan.schedules)for(const s of d.sessions)rows.push([latestPlan.name,dateStr(d.date),s.kind,s.name,s.kind==='exam'?0:latestPlan.minutes]);const link=el('a');const url=URL.createObjectURL(new Blob(['\ufeff',rows.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));link.href=url;link.download='bloom-exam-study-plan.csv';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
if(typeof document==='undefined')return;
if($('st-grade-page')){
for(const b of document.querySelectorAll('[data-st-tab]')){b.onclick=()=>tab(b.dataset.stTab);b.onkeydown=e=>{const keys=['course','semester','cumulative'];let i=keys.indexOf(b.dataset.stTab);if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();tab(keys[(i+(e.key==='ArrowRight'?1:2))%3],true);}};}
listen('st-grade-example','click',loadGradeExample);listen('st-add-assessment','click',()=>{addAssessment();renderAssessments();updateGrade();$('st-assessment-rows').lastElementChild.querySelector('input').focus();});
listen('st-target-input','input',()=>{let v=num($('st-target-input').value);if(valid(v,0,100))$('st-target-range').value=v;updateGrade();});
listen('st-target-range','input',()=>{$('st-target-input').value=$('st-target-range').value;updateGrade();});
listen('st-reset-scenarios','click',()=>{for(const r of assessments)r.scenario='80';renderScenarios();updateGrade();});
listen('st-course-credits','input',updateGrade);listen('st-scale-reset','click',resetScale);
listen('st-add-to-gpa','click',()=>{const r=gradeMath(assessments,num($('st-target-input').value)),gp=pointsFor(r.projected),c=num($('st-course-credits').value);if(!gp||!valid(c,.01,100))return;
 const name=$('st-course-name').value.trim()||'My course';const existing=gpaRows.find(x=>x.source==='course-projection'&&x.name.toLowerCase()===name.toLowerCase());if(existing){existing.name=name;existing.credits=String(c);existing.grade=String(gp.points);existing.type=r.remaining===0?'confirmed':'projected';}else addGpa(name,c,gp.points,r.remaining===0?'confirmed':'projected','course-projection');renderGpa();updateGpa();globalThis.BloomAnalytics?.once('gpa_calculated','course');tab('semester',true);});
listen('st-gpa-example','click',loadGpaExample);listen('st-add-course','click',()=>{addGpa();renderGpa();updateGpa();$('st-gpa-rows').lastElementChild.querySelector('input').focus();});
listen('st-use-in-cumulative','click',()=>{const r=gpaMath(gpaRows);if(r.gpa===null)return;$('st-next-gpa').value=r.gpa.toFixed(3);$('st-next-credits').value=r.credit;updateCumulative();globalThis.BloomAnalytics?.once('gpa_calculated','semester');tab('cumulative',true);});
for(const id of ['st-prev-gpa','st-prev-credits','st-next-gpa','st-next-credits','st-cum-target'])listen(id,'input',updateCumulative);
scale=defaultScale.map(([letter,threshold,points])=>({letter,threshold:String(threshold),points:String(points)}));renderScale();loadGradeExample();loadGpaExample();updateCumulative();tab('course');
}
if($('st-exam-page')){
listen('st-exam-example','click',loadExamExample);listen('st-add-topic','click',()=>{topic();renderTopics();stale();$('st-topic-rows').lastElementChild.querySelector('input').focus();});
listen('st-block-date','click',()=>{const value=$('st-blocked-date').value;if(dateNum(value)!==null){blocked.add(value);$('st-blocked-date').value='';renderBlocked();stale();}});
for(const id of ['st-exam-name','st-exam-start','st-exam-date','st-exam-blocks','st-exam-minutes','st-available-days'])listen(id,'input',stale);
listen('st-generate-plan','click',()=>generatePlan(true));listen('st-download-plan','click',downloadPlan);
loadExamExample();
}
})();
