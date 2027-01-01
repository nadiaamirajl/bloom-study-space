// Independent public tools. No API calls or workspace storage.
export const grades = [['A',4],['A−',3.7],['B+',3.3],['B',3],['B−',2.7],['C+',2.3],['C',2],['C−',1.7],['D+',1.3],['D',1],['F / E',0]];
export function calculateGpa(rows) {
  let credits=0, points=0, count=0, invalid=0;
  for(const row of rows){
    if(String(row.credits ?? '').trim()==='' || String(row.grade ?? '').trim()==='')continue;
    const c=Number(row.credits), g=Number(row.grade);
    if(!Number.isFinite(c)||c<=0||c>100||!Number.isFinite(g)||g<0||g>4){invalid++;continue;}
    credits+=c;points+=c*g;count++;
  }
  return {gpa:credits?points/credits:null,credits,points,count,invalid};
}
const DAY=86400000;
function dateNumber(value){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value))throw new Error('Choose valid start and exam dates.');
  const n=Date.parse(value+'T00:00:00Z');
  if(!Number.isFinite(n)||new Date(n).toISOString().slice(0,10)!==value)throw new Error('Choose valid dates.');
  return n;
}
const dateString=n=>new Date(n).toISOString().slice(0,10);
export function generatePlan({start,exam,topics,blocks,minutes}){
  const from=dateNumber(start), end=dateNumber(exam);
  const days=(end-from)/DAY;
  if(days<1 || days>180)throw new Error('Choose an exam date 1–180 days after your start date.');
  if(!Number.isInteger(blocks)||blocks<1||blocks>6||!Number.isInteger(minutes)||minutes<10||minutes>120)throw new Error('Enter 1–6 blocks per day and 10–120 minutes per block.');
  const list=topics.map(t=>String(t).trim()).filter(Boolean);
  if(!list.length||list.length>100)throw new Error('Enter between 1 and 100 topics.');
  const studyDays=Math.max(0,days-2), capacity=studyDays*blocks, scheduled=Math.min(list.length,capacity);
  const groups=new Map();
  for(let i=0;i<scheduled;i++){
    const dayIndex=Math.floor(i*studyDays/scheduled);
    const date=dateString(from+dayIndex*DAY);
    if(!groups.has(date))groups.set(date,{date,type:'study',tasks:[]});
    groups.get(date).tasks.push(list[i]);
  }
  if(days>=2)groups.set(dateString(end-2*DAY),{date:dateString(end-2*DAY),type:'practice',tasks:['Practice (D−2): work through exam-style questions']});
  groups.set(dateString(end-DAY),{date:dateString(end-DAY),type:'final',tasks:['Final review (D−1): revisit weak topics']});
  groups.set(exam,{date:exam,type:'exam',tasks:[]});
  const preparationBlocks=days>=2?2:1;
  return {days:[...groups.values()],total:list.length,scheduled,unscheduled:list.slice(scheduled),missingPractice:days<2,minutes:(scheduled+preparationBlocks)*minutes,blockMinutes:minutes};
}
const csvCell=value=>'"'+String(value).replace(/^[\s]*[=+\-@\t\r]/,m=>"'"+m).replace(/"/g,'""')+'"';
export function planCsv(plan,name){
  const rows=[['Exam','Date','Session','Topic / task','Minutes']];
  for(const day of plan.days){
    if(day.type==='exam')rows.push([name,day.date,'Exam','Exam day',0]);
    else day.tasks.forEach(task=>rows.push([name,day.date,day.type,task,plan.blockMinutes]));
  }
  return rows.map(row=>row.map(csvCell).join(',')).join('\r\n');
}
const byId=id=>document.getElementById(id);
function initializeGpa(){
  const list=byId('course-list');let serial=0;
  function update(){
    const rows=[...list.querySelectorAll('.course-row')].map(row=>{
      const selected=row.querySelector('select').value;
      return {credits:row.querySelector('.credit-input').value,grade:selected==='custom'?row.querySelector('.grade-input').value:selected};
    });
    const result=calculateGpa(rows);
    byId('gpa-value').textContent=result.gpa===null?'—':result.gpa.toFixed(2);
    byId('gpa-bar').style.width=(result.gpa===null?0:result.gpa/4*100)+'%';
    byId('gpa-credits').textContent=Number(result.credits.toFixed(2)).toString();
    byId('gpa-points').textContent=result.points.toFixed(2);
    byId('gpa-message').textContent=result.invalid?'Some rows contain invalid credits or grade points and are excluded.':!result.count?'Add credits and a grade to calculate your GPA.':'';
    const buttons=list.querySelectorAll('.remove-course');buttons.forEach(button=>button.disabled=buttons.length===1);
    byId('add-course').disabled=buttons.length>=100;
  }
  function addRow(course='',credits='',grade=''){
    if(list.children.length>=100)return;
    const id=++serial,row=document.createElement('div');row.className='course-row';
    row.innerHTML='<div class="course-name"><label for="course-'+id+'">Course (optional)</label><input id="course-'+id+'" maxlength="100" placeholder="Course name"></div><div><label for="credits-'+id+'">Credits</label><input class="credit-input" id="credits-'+id+'" type="number" min="0.01" max="100" step="any" placeholder="3"></div><div><label for="grade-'+id+'">Grade</label><select id="grade-'+id+'"><option value="">Select</option>'+grades.map(([letter,value])=>'<option value="'+value+'">'+letter+' ('+value.toFixed(2)+')</option>').join('')+'<option value="custom">Custom</option></select></div><button class="remove-course" aria-label="Remove course" type="button">×</button><div class="custom-grade" hidden><label for="custom-'+id+'">Custom grade points (0–4)</label><input class="grade-input" id="custom-'+id+'" type="number" min="0" max="4" step="any" placeholder="3.75"></div>';
    row.querySelector('.course-name input').value=course;row.querySelector('.credit-input').value=credits;
    const select=row.querySelector('select');select.value=grade;
    select.addEventListener('change',()=>{row.querySelector('.custom-grade').hidden=select.value!=='custom';update();});
    row.addEventListener('input',update);
    row.querySelector('button').addEventListener('click',()=>{if(list.children.length>1){row.remove();update();}});
    list.append(row);update();
    return row;
  }
  function reset(example=false){list.replaceChildren();if(example){addRow('Programming','3','4');addRow('Discrete mathematics','3','3.7');}else{addRow();addRow();}update();}
  byId('add-course').addEventListener('click',()=>addRow()?.querySelector('input').focus());
  byId('gpa-example').addEventListener('click',()=>reset(true));
  byId('gpa-reset').addEventListener('click',()=>reset());
  reset();
}
function localDate(offset=0){
  const now=new Date();return dateString(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())+offset*DAY);
}
function humanDate(date){return new Intl.DateTimeFormat('en',{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'));}
function initializePlanner(){
  const form=byId('plan-form');let latest=null;
  function clear(){latest=null;byId('plan-output').hidden=true;byId('plan-empty').hidden=false;byId('plan-error').textContent='';}
  function reset(){form.reset();byId('start-date').value=localDate();byId('exam-date').value=localDate(14);clear();}
  function render(){
    clear();
    try{
      const plan=generatePlan({start:byId('start-date').value,exam:byId('exam-date').value,topics:byId('topics').value.split(/\r?\n/),blocks:Number(byId('daily-blocks').value),minutes:Number(byId('block-minutes').value)});
      const name=byId('exam-name').value.trim()||'My exam';
      latest={plan,name};
      byId('plan-name').textContent=name;
      byId('plan-coverage').textContent=plan.scheduled+' / '+plan.total;
      byId('plan-time').textContent=(plan.minutes>=60?Math.floor(plan.minutes/60)+'h ':'')+(plan.minutes%60)+'m';
      const warning=[];
      if(plan.unscheduled.length)warning.push(plan.unscheduled.length+' topic(s) could not fit: '+plan.unscheduled.join(', ')+'. Start earlier or increase the daily block limit.');
      if(plan.missingPractice)warning.push(globalThis.BloomI18n?.t('There is no separate D−2 practice day available.')??'There is no separate D−2 practice day available.');
      byId('plan-warning').textContent=warning.join(' ');byId('plan-warning').hidden=!warning.length;
      const container=byId('plan-days');container.replaceChildren();
      for(const day of plan.days){
        const card=document.createElement('article');card.className='plan-day '+day.type;
        const title=document.createElement('h3');title.textContent=humanDate(day.date)+(day.type==='exam'?' · Exam day':' · '+day.tasks.length+' block'+(day.tasks.length===1?'':'s')+' · '+day.tasks.length*plan.blockMinutes+' min');
        card.append(title);
        if(day.tasks.length){const list=document.createElement('ul');for(const task of day.tasks){const item=document.createElement('li');item.textContent=day.type==='practice'||day.type==='final'?(globalThis.BloomI18n?.t(task)??task):task;list.append(item);}card.append(list);}
        container.append(card);
      }
      byId('plan-output').hidden=false;byId('plan-empty').hidden=true;
    }catch(error){byId('plan-error').textContent=error.message;}
  }
  form.addEventListener('submit',event=>{event.preventDefault();render();});
  form.addEventListener('input',()=>{if(latest)clear();});
  byId('plan-reset').addEventListener('click',reset);
  byId('plan-example').addEventListener('click',()=>{reset();byId('exam-name').value='Discrete mathematics quiz';byId('topics').value='Modular arithmetic\nInteger representation\nRelations\nFunctions\nGraph theory\nProof techniques';render();});
  byId('download-plan').addEventListener('click',()=>{if(!latest)return;const url=URL.createObjectURL(new Blob(['\ufeff',planCsv(latest.plan,latest.name)],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='bloom-exam-study-plan.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);});
  reset();
}
if(typeof document!=='undefined'){
  if(document.body.dataset.tool==='gpa-calculator')initializeGpa();
  if(document.body.dataset.tool==='exam-study-planner')initializePlanner();
}
