// Bloom | 03-garden.js
/* Bloom Pond: one original lotus per study day. Actual completion drives the frame. */
const POND_FRAMES=19;
const pondSeen=new Map();
function pondModel(done,remaining,conflicts=0){
 const goal=done+remaining+conflicts,allDone=done>0&&done===goal;
 const frame=goal>0?Math.round((POND_FRAMES-1)*Math.min(1,done/goal)):0;
 return {goal,frame,allDone};
}
// Preserve a day's course colors; recolor only the original pink petal pixels.
function bloomPalette(day){
 const ids=[...completed(day).map(h=>state.topics.find(t=>t.id===h.topic)?.course),...completedPrep(day).map(h=>h.course),...completedExtra(day).map(h=>h.course)];
 return [...new Set(ids.filter(x=>x!==undefined))].map(id=>{const c=extraCourse({course:id});return {course:id,code:c.code,color:/^#[0-9a-f]{6}$/i.test(c.color)?c.color:'#d16a91'};});
}
const lotusPalettes=new Map();let lotusAtlasPromise;
function petalHue(hex){
 const a=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255),[r,g,b]=a,max=Math.max(...a),min=Math.min(...a),d=max-min,l=(max+min)/2;
 let h=d===0?330:max===r?60*((g-b)/d%6):max===g?60*((b-r)/d+2):60*((r-g)/d+4);return [(h+360)%360,d===0?0:d/(1-Math.abs(2*l-1))];
}
function petalRGB(h,s,l){
 const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs(h/60%2-1)),m=l-c/2;
 const a=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];return a.map(v=>Math.round((v+m)*255));
}
function tintedLotus(colors){
 if(lotusPalettes.has(colors))return lotusPalettes.get(colors);
 if(!lotusAtlasPromise)lotusAtlasPromise=new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=reject;im.src=new URL('assets/lotus-atlas.png',document.baseURI).href;});
 const job=lotusAtlasPromise.then(im=>{const canvas=document.createElement('canvas');canvas.width=im.width;canvas.height=im.height;const ctx=canvas.getContext('2d');ctx.drawImage(im,0,0);const img=ctx.getImageData(0,0,canvas.width,canvas.height),d=img.data,w=canvas.width,palette=colors.split(',').map(petalHue);
 for(let i=0;i<d.length;i+=4){const [r,g,b,a]=[d[i],d[i+1],d[i+2],d[i+3]];if(a&&r>g*1.08&&r>b*.85&&b>g*1.05){const x=(i/4%w)%126,slot=Math.min(palette.length-1,Math.max(0,Math.floor((x-13)/100*palette.length))),[h,s]=palette[slot],l=(Math.max(r,g,b)+Math.min(r,g,b))/510;const rgb=petalRGB(h,Math.min(.79,Math.max(.30,s*.9)),l);d[i]=rgb[0];d[i+1]=rgb[1];d[i+2]=rgb[2];}}
 ctx.putImageData(img,0,0);return canvas.toDataURL('image/png');});
 lotusPalettes.set(colors,job);return job;
}
function applyLotusPalettes(){
 if(typeof Image==='undefined'||typeof getComputedStyle==='undefined')return;
 document.querySelectorAll('.lotus-sprite[data-bloom-colors]').forEach(el=>{const colors=el.dataset.bloomColors;if(!/^#[a-f0-9]{6}(,#[a-f0-9]{6})*$/i.test(colors))return;tintedLotus(colors).then(url=>{if(el.isConnected&&el.dataset.bloomColors===colors)el.style.backgroundImage='url("'+url+'")';}).catch(()=>{});});
}
function bloomCourseLegend(palette){return palette.length?bloomHTML`<div class="bloom-colors" aria-label="Course colors">${palette.map(c=>`<span><i style="background:${esc(c.color)}"></i>${esc(c.code)}</span>`).join('')}</div>`:'';}
function lotusSprite(frame,previous=frame,glints=true,palette=[]){
 const now=Math.max(0,Math.min(POND_FRAMES-1,frame)),from=Math.max(0,Math.min(POND_FRAMES-1,previous)),animate=now>from,steps=Math.max(1,now-from);
 const pct=n=>(n/(POND_FRAMES-1)*100).toFixed(8)+'%';
 return `<div class="lotus-sprite" data-frame="${now}" data-animate="${animate}" data-bloom-colors="${esc(palette.map(c=>c.color).join(","))}" style="--start:${pct(from)};--end:${pct(now)};--steps:${steps};--duration:${Math.max(.7,steps*.085).toFixed(2)}s" aria-hidden="true"></div>${glints?`<span class="lotus-glints" aria-hidden="true"><i></i><i></i><i></i></span>`:''}`;
}
function pondDays(){
 if(!state.pondDays||typeof state.pondDays!=='object'||Array.isArray(state.pondDays))state.pondDays={};
 return state.pondDays;
}
function updatePondDay(){
 // Track the observed plan for this day, not a fabricated historical goal.
 const pp=prepPlanFor(today),done=usedSlots(today),remaining=forDate(today).length+pp.booked.length+pp.extras.length;
 const {goal,allDone}=pondModel(done,remaining,pp.conflicts.length+pp.extraConflicts.length),records=pondDays();
 if(!done){if(records[today]){delete records[today];save();}return;}
 const next={done,goal,allDone,palette:bloomPalette(today)},old=records[today];
 if(!old||old.done!==done||old.goal!==goal||old.allDone!==allDone||JSON.stringify(old.palette)!==JSON.stringify(next.palette)){records[today]=next;save();}
}
function earnedPondDays(){
 return Object.entries(pondDays()).filter(([day,r])=>/^\d{4}-\d{2}-\d{2}$/.test(day)&&day<=today&&r&&r.allDone===true&&Number.isInteger(r.goal)&&r.goal>0&&usedSlots(day)>=r.goal).sort(([a],[b])=>b.localeCompare(a));
}
/* Bloom Garden: session-derived, interactive isometric botanical garden.
   Original pixel sprites and landscape drawn on Canvas; no external assets. */
const GARDEN_FLOWERS={tulip:'Tulip',lotus:'Lotus',daisy:'Daisy',hydrangea:'Hydrangea',clover:'Clover',wildflower:'Wildflower'};
const GARDEN_GENERAL='__general__';
const GARDEN_DEFAULTS={ddp:'tulip',md:'lotus',ddak:'hydrangea',ppsi:'clover',alin:'daisy'};
let gardenPeriod='all',gardenCourse='all',gardenArea=0,gardenSemesterKey='',gardenDetailPage=0;
const gardenSeen=new Map();
function gardenCid(id){return id||GARDEN_GENERAL;}
function gardenCourseInfo(id){
 if(id===GARDEN_GENERAL)return {id,code:'General study',name:'General study',color:'#9B9185'};
 const c=state.courses.find(c=>c.id===id);return c||{id,code:'Former course',name:'Former course',color:'#9B9185'};
}
function gardenHash(s){let h=2166136261;for(const c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;}
function gardenSpecies(id){const chosen=state.gardenPlants?.[id];if(GARDEN_FLOWERS[chosen])return chosen;return id===GARDEN_GENERAL?'wildflower':GARDEN_DEFAULTS[id]||Object.keys(GARDEN_FLOWERS)[gardenHash(id)%6];}
function gardenEntries(){
 const rows=[];
 for(const [i,h] of state.history.entries()){
  const t=state.topics.find(t=>t.id===h.topic);if(!t||!validDate(h.date)||h.date>today)continue;
  rows.push({id:'r-'+i+'-'+t.id,cid:gardenCid(t.course),date:h.date,title:t.title,kind:'Spaced review',minutes:Number(h.minutes)||0,rating:KEYS[h.rating]||'',topic:t.id,demo:!!h.demo});
 }
 for(const [i,h] of state.prepHistory.entries()){
  if(!validDate(h.date)||h.date>today)continue;
  rows.push({id:'p-'+i+'-'+h.date,cid:gardenCid(h.course),date:h.date,title:h.label||'Exam preparation',kind:'Exam prep',minutes:Number(h.minutes)||0,covered:(h.covered||[]).length});
 }
 for(const h of state.extraSessions||[]){
  if(!h.done||!validDate(h.date)||h.date>today)continue;
  rows.push({id:'x-'+h.id,cid:gardenCid(h.course),date:h.date,title:h.title,kind:'Extra study',minutes:Number(h.minutes)||0,extra:h.id});
 }
 return rows.sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
}
function gardenToday(){
 const pp=prepPlanFor(today),done=gardenEntries().filter(e=>e.date===today);
 const pending=[...pp.booked.map(g=>({cid:gardenCid(g.course),title:groupLabel(g),kind:'Exam prep'})),...forDate(today).map(t=>({cid:gardenCid(t.course),title:t.title,kind:'Spaced review'})),...pp.extras.map(x=>({cid:gardenCid(x.course),title:x.title,kind:'Extra study'}))];
 return [...done.map(e=>({...e,bloom:true})),...pending.map((e,i)=>({...e,id:'bud-'+i,bloom:false}))];
}
function gardenSyncFilters(){
 const key=state.semesterId||state.semesterName||'current';
 if(gardenSemesterKey!==key){gardenSemesterKey=key;gardenPeriod='all';gardenCourse='all';gardenArea=0;gardenDetailPage=0;}
}
function gardenDataset(){
 gardenSyncFilters();
 const all=gardenEntries(),periodRows=all.filter(e=>gardenPeriod==='all'||e.date.startsWith(gardenPeriod));
 const ids=[...state.courses.map(c=>c.id),...new Set(all.map(e=>e.cid).filter(id=>!state.courses.some(c=>c.id===id)))];
 if(gardenCourse!=='all'&&!ids.includes(gardenCourse))gardenCourse='all';
 const selectedIds=gardenCourse==='all'?ids:[gardenCourse];
 const filtered=periodRows.filter(e=>gardenCourse==='all'||gardenCourse===e.cid);
 const plots=[],overflow=[];
 for(const id of selectedIds){
  const es=filtered.filter(e=>e.cid===id),chunks=Math.max(1,Math.ceil(es.length/20));
  plots.push({cid:id,entries:es.slice(0,20),part:1,parts:chunks});
  for(let n=1;n<chunks;n++)overflow.push({cid:id,entries:es.slice(n*20,n*20+20),part:n+1,parts:chunks});
 }
 plots.push(...overflow);
 const pages=Math.max(1,Math.ceil(plots.length/6));gardenArea=Math.max(0,Math.min(pages-1,gardenArea));
 return {all,periodRows,ids,filtered,plots,visiblePlots:plots.slice(gardenArea*6,gardenArea*6+6),pages};
}
// Learning progress uses the learned date and the last actually logged rating,
 // never session duration. Older-month views are snapshots as of that month's end.
function gardenProgressCutoff(period=gardenPeriod,asOf=today){
 if(period==='all')return asOf;
 const start=parse(period+'-01'),end=dateKey(new Date(start.getFullYear(),start.getMonth()+1,0,12));return end>asOf?asOf:end;
}
function gardenTopicProgress(cid='all',cutoff=gardenProgressCutoff()){
 const topics=state.topics.filter(t=>cid==='all'||t.course===cid);
 const latest=new Map();
 for(const h of state.history){if(!validDate(h.date)||h.date>cutoff)continue;const previous=latest.get(h.topic);if(!previous||h.date>=previous.date)latest.set(h.topic,h);}
 const stats={total:topics.length,learned:0,good:0,practice:0,unreviewed:0,notLearned:0};
 for(const t of topics){
  if(!t.learned||!validDate(t.learned)||t.learned>cutoff){stats.notLearned++;continue;}
  stats.learned++;
  const rating=latest.get(t.id)?.rating;
  if(rating==='good'||rating==='easy')stats.good++;
  else if(rating==='hard'||rating==='again')stats.practice++;
  else stats.unreviewed++;
 }
 return stats;
}
function gardenLearningProgress(cutoff){
 const courses=state.courses.filter(c=>gardenCourse==='all'||c.id===gardenCourse);
 const list=courses.map(c=>({c,stats:gardenTopicProgress(c.id,cutoff)}));
 const statusColors=[['good','Good / Easy','#85AE86'],['practice','Hard / Again','#D5AB71'],['unreviewed','Learned, not reviewed','#C5B3DC'],['notLearned','Not learned','#E4E8DD']];
 return bloomHTML`<section class="panel garden-learning"><div class="garden-learning-head"><div><h2>Learning progress</h2><p>Latest review results as of ${fmt(cutoff,{day:'numeric',month:'long',year:'numeric'})}</p></div><button class="text-btn" data-page="courses">My courses ${uiIcon('arrow',13)}</button></div>
 ${list.length?`<div class="garden-progress-legend">${statusColors.map(([,label,color])=>`<span><i style="background:${color}"></i>${label}</span>`).join('')}</div><div class="garden-progress-list">${list.map(({c,stats})=>{
 const next=state.exams.filter(e=>e.course===c.id&&e.date>=today).sort((a,b)=>a.date.localeCompare(b.date))[0],showNext=gardenPeriod==='all'||gardenPeriod===today.slice(0,7);
 const segments=statusColors.map(([key,label,color])=>stats[key]?bloomHTML`<span style="width:${(stats[key]/stats.total*100).toFixed(3)}%;background:${color}" title="${esc(bloomT(label))}: ${stats[key]}"></span>`:'').join('');
 const description=statusColors.map(([key,label])=>label+': '+stats[key]).join(', ');
 return `<article class="garden-progress-row"><div class="garden-progress-row-head"><div class="garden-progress-course"><span class="garden-progress-dot" style="background:${esc(c.color)}"></span><div><b>${esc(c.code)}</b><small>${esc(c.name)}</small></div></div>${next&&showNext?bloomHTML`<button class="garden-progress-exam" data-goal="${esc(next.id)}" title="View upcoming assessment">${uiIcon('goal',13)} ${esc(next.name)} · ${fmt(next.date)}</button>`:''}</div>
 ${stats.total?bloomHTML`<div class="garden-progress-total"><span>Topics learned</span><b>${stats.learned}/${stats.total}</b></div><div class="garden-progress-track" role="img" aria-label="${esc(description)}">${segments}</div><div class="garden-progress-values">${statusColors.map(([key,label,color])=>bloomHTML`<span title="${esc(bloomT(label))}"><i style="background:${color}"></i><b>${stats[key]}</b></span>`).join('')}</div><p class="garden-progress-hint">${stats.practice?(stats.practice===1?bloomText`${stats.practice} topic needs more practice.`:bloomText`${stats.practice} topics need more practice.`):stats.unreviewed?(stats.unreviewed===1?bloomText`${stats.unreviewed} learned topic is waiting for a review.`:bloomText`${stats.unreviewed} learned topics are waiting for a review.`):stats.learned===0?bloomT('Mark a topic as learned to begin.'):stats.notLearned?bloomT('Continue with the remaining topics.'):bloomT('All recorded topics are currently rated Good / Easy.')}</p>`:bloomMarkup('<p class="garden-progress-hint">Add topics to start tracking learning progress.</p>')}
 </article>`;
 }).join('')}</div>`:`<div class="garden-journal-empty">${gardenCourse===GARDEN_GENERAL?'General study does not have linked course topics.':'Add a course and its topics to see learning progress here.'}</div>`}
 <p class="garden-progress-disclaimer">Ratings reflect your latest logged review, not an exam score prediction.</p></section>`;
}
function gardenMonthLabel(month){return parse(month+'-01').toLocaleDateString(globalThis.BloomI18n?.locale||'en-US',{month:'long',year:'numeric'});}
function gardenEntry(id){return gardenEntries().find(e=>e.id===id);}
function gardenDetail(id){
 const e=gardenEntry(id);if(!e)return;const c=gardenCourseInfo(e.cid);
 openModal('Garden bloom',bloomHTML`<div class="garden-detail-head"><canvas width="80" height="80" data-garden-detail-plant="${esc(e.cid)}" aria-hidden="true"></canvas><div><div class="garden-detail-type" style="color:${esc(c.color)}">${esc(c.code)} · ${GARDEN_FLOWERS[gardenSpecies(e.cid)]}</div><h2>${esc(e.title)}</h2><small>${fmt(e.date,{weekday:'short',day:'numeric',month:'long',year:'numeric'})}</small></div></div><div class="garden-detail-facts"><span><b>${esc(e.kind)}</b><small>Activity</small></span><span><b>Completed</b><small>Session status</small></span>${e.rating?bloomHTML`<span><b>${esc(e.rating)}</b><small>Review rating</small></span>`:''}</div>${e.demo?bloomMarkup('<p class="helper">Example history in the demo semester.</p>'):''}<div class="modal-actions"><button class="btn" data-close>Close</button>${e.topic?bloomHTML`<button class="btn primary" data-timeline="${esc(e.topic)}">Review timeline</button>`:e.extra?bloomHTML`<button class="btn primary" data-edit-extra="${esc(e.extra)}">Session details</button>`:''}</div>`);
 paintGardenDetail();
}
function gardenPlantModal(id){
 const c=gardenCourseInfo(id),chosen=gardenSpecies(id);
 openModal('Choose a plant',bloomHTML`<p>Choose the flower for ${esc(c.code)}. Its petals use the course's color.</p><form id="gardenPlantForm"><div class="garden-plant-picker">${Object.entries(GARDEN_FLOWERS).map(([k,v])=>`<label><input type="radio" name="gardenSpecies" value="${k}" ${k===chosen?'checked':''}><canvas width="76" height="62" aria-hidden="true" data-garden-picker="${k}" data-garden-palette="${esc(c.color)}"></canvas><span>${v}</span></label>`).join('')}</div><div class="modal-actions"><button type="button" class="btn" data-close>Cancel</button><button type="submit" class="btn primary">Save plant</button></div></form>`);
 document.querySelectorAll('[data-garden-picker]').forEach(canvas=>{const ctx=canvas.getContext('2d');if(ctx)gardenDrawFlower(ctx,38,54,canvas.dataset.gardenPicker,c.color,true,2.3);});
 $('#gardenPlantForm').onsubmit=ev=>{ev.preventDefault();const value=$('input[name="gardenSpecies"]:checked')?.value;if(!GARDEN_FLOWERS[value])return;state.gardenPlants=state.gardenPlants||{};state.gardenPlants[id]=value;save();closeModal();render();notify('Your garden plant was updated.');};
}
function garden(){
 const d=gardenDataset(),months=[...new Set([today.slice(0,7),...d.all.map(e=>e.date.slice(0,7)),...state.topics.filter(t=>validDate(t.learned)&&t.learned<=today).map(t=>t.learned.slice(0,7))])].sort().reverse(),count=d.filtered.length,days=new Set(d.filtered.map(e=>e.date)).size,cutoff=gardenProgressCutoff(),topicProgress=gardenTopicProgress(gardenCourse,cutoff);
 const history=[...d.filtered].reverse(),historyPages=Math.max(1,Math.ceil(history.length/12));gardenDetailPage=Math.min(gardenDetailPage,historyPages-1);
 $('#view').innerHTML=bloomHTML`<div class="garden-page"><div class="heading"><div><h1>My garden</h1><p>${esc(state.semesterName||'My semester')} · A living record of your completed study sessions.</p></div><div class="setup-buttons"><button class="btn" data-page="dashboard">${uiIcon('overview',17)} Today's plan</button></div></div>
 <div class="garden-top"><section class="panel garden-map-panel"><div class="garden-map-header"><div><h2>Botanical garden</h2><p>One bloom for each completed study block.</p></div><div class="garden-period-controls"><label for="gardenPeriod">Period</label><select id="gardenPeriod"><option value="all" ${gardenPeriod==='all'?'selected':''}>Entire semester</option>${months.map(m=>`<option value="${m}" ${gardenPeriod===m?'selected':''}>${gardenMonthLabel(m)}</option>`).join('')}</select></div></div>
 <div class="garden-stats"><div><b>${count}</b><span>flowers planted</span></div><div><b>${topicProgress.total?topicProgress.learned+'/'+topicProgress.total:'—'}</b><span>${gardenPeriod==='all'?bloomT('topics learned'):bloomT('topics learned by period end')}</span></div><div><b>${days}</b><span>active study days</span></div></div>
 <div class="garden-landscape" id="gardenLandscape"><canvas id="gardenMap" width="580" height="345" aria-label="Isometric garden showing ${count} completed study sessions across the selected course beds. Use session history below for keyboard access."></canvas><div id="gardenTip" class="garden-tip" hidden role="status"></div></div>
 <div class="garden-map-footer"><span>${count?bloomT('Select a flower to view its study session.'):bloomT('Complete a study block to plant your first flower.')}</span>${d.pages>1?bloomHTML`<div class="garden-pages"><button class="btn small" data-garden-area="-1" ${gardenArea===0?'disabled':''} aria-label="Previous garden area">‹</button><span>Area ${gardenArea+1} of ${d.pages}</span><button class="btn small" data-garden-area="1" ${gardenArea===d.pages-1?'disabled':''} aria-label="Next garden area">›</button></div>`:''}</div></section>
 <aside class="panel garden-bed-panel${(sampleContext||d.ids.length)?'':' garden-bed-panel-empty'}"><div class="garden-bed-head"><h2>Course beds</h2>${(sampleContext||d.ids.length)?bloomHTML`<button class="text-btn" data-garden-filter="all" ${gardenCourse==='all'?'disabled':''}>Show all</button>`:''}</div>
 ${d.ids.length?d.ids.map(id=>{const c=gardenCourseInfo(id),es=d.periodRows.filter(e=>e.cid===id),species=gardenSpecies(id);return bloomHTML`<div class="garden-bed-row ${gardenCourse===id?'selected':''}"><button class="garden-bed-select" data-garden-filter="${esc(id)}" aria-pressed="${gardenCourse===id}"><canvas width="48" height="48" aria-hidden="true" data-garden-legend="${esc(id)}"></canvas><span class="garden-bed-meta"><b>${esc(c.code)}</b><small>${esc(GARDEN_FLOWERS[species])} · ${es.length} bloom${es.length===1?'':'s'}</small><span class="garden-bed-share" title="${d.periodRows.length?Math.round(es.length/d.periodRows.length*100):0}% of completed sessions"><i style="width:${d.periodRows.length?es.length/d.periodRows.length*100:0}%;background:${esc(c.color)}"></i></span></span></button><button class="btn garden-edit-plant" data-garden-plant="${esc(id)}" title="Change plant for ${esc(c.code)}" aria-label="Change plant for ${esc(c.code)}">${uiIcon('edit',15)}</button></div>`;}).join(''):sampleContext?bloomMarkup('<p class="helper">Add courses to create their garden beds.</p><button class="btn primary" data-page="courses">My courses</button>'):bloomHTML`<div class="garden-bed-empty"><span class="garden-empty-icon" aria-hidden="true">${uiIcon('seed',26)}</span><b>No course beds yet</b><p>Add a course to create its garden bed and grow your first flower.</p><button class="btn primary" data-page="courses">My courses ${uiIcon('arrow',15)}</button></div>`}
 <div class="garden-bed-note bloom-garden-note">${bloomOwl('garden','bed')}<span>${(sampleContext||d.ids.length)?bloomT('Bars show each course’s share of completed sessions.'):bloomT('Each completed study block grows a flower.')} Missed days never remove flowers.</span></div></aside></div>
 ${gardenLearningProgress(cutoff)}
 <section class="panel garden-journal"><div class="garden-journal-header"><div><h2>Study journal</h2><p>${gardenCourse==='all'?bloomT('All courses'):esc(gardenCourseInfo(gardenCourse).code)} · ${gardenPeriod==='all'?bloomT('Entire semester'):gardenMonthLabel(gardenPeriod)}</p></div><span class="garden-journal-count">${history.length} sessions</span></div>${history.length?`<div class="garden-journal-list">${history.slice(gardenDetailPage*12,gardenDetailPage*12+12).map(e=>{const c=gardenCourseInfo(e.cid);return bloomHTML`<button class="garden-journal-row" data-garden-entry="${esc(e.id)}"><span class="garden-journal-dot" style="background:${esc(c.color)}"></span><span class="garden-journal-title"><b>${esc(e.title)}</b><small>${esc(c.code)} · ${esc(e.kind)}${e.demo?' · Demo':''}</small></span><span class="garden-journal-date">${fmt(e.date)}${e.rating?'<small>'+esc(e.rating)+'</small>':''}</span>${uiIcon('arrow',16)}</button>`;}).join('')}</div>${historyPages>1?bloomHTML`<div class="garden-pages journal-pagination"><button class="btn small" data-garden-history="-1" ${gardenDetailPage===0?'disabled':''}>Previous</button><span>${gardenDetailPage+1} / ${historyPages}</span><button class="btn small" data-garden-history="1" ${gardenDetailPage===historyPages-1?'disabled':''}>Next</button></div>`:''}`:bloomMarkup('<div class="garden-journal-empty">Your journal will fill up when you complete reviews, exam prep or extra study.</div>')}</section></div>`;
 $('#gardenPeriod').onchange=()=>{gardenPeriod=$('#gardenPeriod').value;gardenArea=0;gardenDetailPage=0;render();};
 paintGardenPage(d);
}
function gardenWidget(done,remaining,conflicts=0,starter=false){
 const total=done+remaining,n=gardenEntries().length;
 return bloomHTML`<aside class="mini-garden-widget" aria-label="${starter?'Your garden':"Today's garden"}"><div class="mini-garden-head"><b>${starter?bloomT('Your garden'):bloomT("Today's garden")}</b><span>${conflicts?bloomT('Plan needs attention'):total?bloomText`${done}/${total} done`:starter?bloomT('Ready to grow'):bloomT('No study planned')}</span></div><canvas id="miniGarden" width="336" height="150" aria-label="${done} flowers bloomed, ${remaining} scheduled buds"></canvas><div class="mini-garden-foot"><span>${conflicts?bloomT('Resolve study conflicts to grow more.'):total?done===total?bloomT('All today’s flowers are in bloom.'):bloomT('Finish a study block to grow a flower.'):starter?bloomT('Complete your first study block to grow a flower.'):'A quiet day in your garden.'}</span><button class="pond-collection" data-page="garden">My garden · ${n} bloom${n===1?'':'s'} ${uiIcon('arrow',12)}</button></div></aside>`;
}
function openPond(){setPage('garden');}

/* Botanical sprite system */
function gardenColor(hex,factor=0){hex=/^#[0-9a-f]{6}$/i.test(hex)?hex:'#9B9185';return '#'+[1,3,5].map(i=>{const v=parseInt(hex.slice(i,i+2),16);return Math.round(factor>=0?v+(255-v)*factor:v*(1+factor)).toString(16).padStart(2,'0');}).join('');}
function gp(ctx,points,color){ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(...points[0]);for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);ctx.closePath();ctx.fill();}
function gr(ctx,x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));}
function gardenPetal(ctx,x,y,pattern,scale,colors){
 for(let j=0;j<pattern.length;j++)for(let i=0;i<pattern[j].length;i++){const k=pattern[j][i];if(k!=='.'&&colors[k])gr(ctx,x+i*scale,y+j*scale,scale,scale,colors[k]);}
}
const GARDEN_PETALS={
 tulip:['.d...d.','dd..ddd','dmd.dmd','dmmmdmd','dmmhmd.','.dmmmd.','..dd...'],
 lotus:['....h....','...hmd...','d..hmd..d','dmmhmhmmd','.dmmhmd.','dmdmmmdmd','.dmmmmmmd','..dddd...'],
 daisy:['...hhh...','..hmmmh..','h..h.h..h','hmhyyyhmh','.hyyyyyh.','hmhyyyhmh','h..h.h..h','..hmmmh..','...hhh...'],
 hydrangea:['..mmm....','.mhmhm...','mmmhmmm..','.mmdmmmmm','..mmmhmmh','mmmdmmmmm','mhmhmdmm.','.mmmddd..','..dd.....'],
 clover:['.mmm.mmm.','mhmmmmhmm','mmhmmhmmm','.mmmmmmm.','..mmmmm..','.mmmdmmm.','mmhmdmhmm','mmmm.mmmm','.mm...mm.'],
 wildflower:['....h....','..hmmmh..','...hmd...','hmdyyy dmh'.replace(' ',''),'..dyyy d..'.replace(' ',''),'..hmmd...','.hmmmdh..','..ddd....']
};
function gardenDrawFlower(ctx,x,y,species,color,bloom=true,scale=1,phase=1){
 const s=scale;const shadow='#536a4355';gp(ctx,[[x-7*s,y],[x,y-3*s],[x+8*s,y],[x+1*s,y+3*s]],shadow);
 const stem='#4d7750',leaf='#80a86a',leafLight='#a9c48b';
 if(species==='lotus'&&bloom){gp(ctx,[[x-8*s,y-3*s],[x-4*s,y-7*s],[x+3*s,y-6*s],[x+8*s,y-2*s],[x+3*s,y+1*s],[x-4*s,y+1*s]],'#6e9a71');gr(ctx,x-4*s,y-2*s,5*s,1*s,'#9db37a');}
 gr(ctx,x-1*s,y-13*s,2*s,13*s,stem);gr(ctx,x,y-12*s,1*s,10*s,leaf);
 gp(ctx,[[x,y-4*s],[x-6*s,y-5*s],[x-8*s,y-9*s],[x-4*s,y-9*s],[x,y-7*s]],leaf);gr(ctx,x-5*s,y-8*s,3*s,1*s,leafLight);
 gp(ctx,[[x,y-7*s],[x+5*s,y-11*s],[x+8*s,y-10*s],[x+6*s,y-6*s],[x,y-5*s]],'#5f905c');gr(ctx,x+3*s,y-9*s,3*s,1*s,'#a9c48b');
 const colors={d:gardenColor(color,-.26),m:gardenColor(color,.15),h:gardenColor(color,.55),y:'#eecb70'};
 if(!bloom||phase<.35){gardenPetal(ctx,x-2*s,y-17*s,['.hh.','hmmd','hmmd','.dd.'],s,colors);return;}
 const pat=GARDEN_PETALS[species]||GARDEN_PETALS.tulip,petalScale=s*(phase<1?.62+.38*phase:1),width=Math.max(...pat.map(r=>r.length))*petalScale;
 gardenPetal(ctx,x-width/2,y-13*s-pat.length*petalScale+2*s,pat,petalScale,colors);
 // A few discrete highlight pixels give the layered bloom a hand-painted feel.
 if(species==='hydrangea'){gr(ctx,x-1*s,y-18*s,1*s,1*s,'#f8e7ef');gr(ctx,x+3*s,y-21*s,1*s,1*s,'#faeacb');}
}
function gardenBush(ctx,p,seed){
 const [x,y]=p;gp(ctx,[[x-10,y],[x,y-5],[x+11,y],[x,y+5]],'#50674366');
 const c=seed%3===0?'#67975e':seed%3===1?'#7fa466':'#58865c';
 gp(ctx,[[x-9,y-3],[x-11,y-9],[x-7,y-16],[x-3,y-18],[x+4,y-18],[x+10,y-12],[x+11,y-5],[x+6,y],[x-5,y]],gardenColor(c,-.15));
 gp(ctx,[[x-8,y-7],[x-8,y-12],[x-4,y-17],[x+3,y-17],[x+8,y-12],[x+6,y-7],[x-2,y-4]],c);
 gr(ctx,x-5,y-13,3,2,gardenColor(c,.3));gr(ctx,x+1,y-15,3,2,gardenColor(c,.2));gr(ctx,x+4,y-7,3,1,gardenColor(c,-.13));
}
function gardenRock(ctx,p,size=1){
 const [x,y]=p;gp(ctx,[[x-6*size,y],[x-4*size,y-4*size],[x+2*size,y-6*size],[x+6*size,y-3*size],[x+4*size,y+1*size]],'#9caa94');gp(ctx,[[x-4*size,y-4*size],[x+2*size,y-6*size],[x+5*size,y-3*size],[x-1*size,y-2*size]],'#d2d4be');
}
function gardenProject(ox,oy,tw,th,u,v){return [ox+(u-v)*tw,oy+(u+v)*th];}
function gardenDrawLandscape(ctx,W,H,plots,opts={}){
 ctx.clearRect(0,0,W,H);ctx.imageSmoothingEnabled=false;
 const mini=!!opts.mini,cols=mini?Math.max(8,Math.min(12,plots.length+5)):16,rows=mini?6:19;
 const tw=mini?Math.min(16,250/(cols+rows)):14,th=mini?tw*.46:7,ox=mini?W/2-(cols-rows)*tw/2:W/2+(rows-cols)*tw/2,oy=mini?20:31;
 const at=(u,v)=>gardenProject(ox,oy,tw,th,u,v);
 const tile=(u,v,c,z=0)=>gp(ctx,[at(u,v),at(u+1,v),at(u+1,v+1),at(u,v+1)].map(([x,y])=>[x,y-z]),c);
 const poly=(pts,c)=>gp(ctx,pts.map(([u,v,z=0])=>{const [x,y]=at(u,v);return[x,y+z];}),c);
 const [lx,ly]=at(0,rows),[fx,fy]=at(cols,rows),[rx,ry]=at(cols,0);
 gp(ctx,[[lx-8,ly+9],[fx,fy+22],[rx+8,ry+9],[fx,fy+5]],'#58715b24');
 // Earthen raised island with shaded soil and grass rim.
 poly([[0,rows],[cols,rows],[cols,rows,11],[0,rows,11]],'#b18a62');
 poly([[cols,0],[cols,rows],[cols,rows,11],[cols,0,11]],'#876949');
 poly([[0,rows,1],[cols,rows,1],[cols,rows,4],[0,rows,4]],'#789960');
 poly([[cols,0,1],[cols,rows,1],[cols,rows,4],[cols,0,4]],'#567a47');
 for(let u=0;u<cols;u++){const [x,y]=at(u+.5,rows);gr(ctx,x-3,y+7,2+(u%3),1,u%2?'#c2a17b':'#8d7151');}
 for(let v=0;v<rows;v++){const [x,y]=at(cols,v+.5);gr(ctx,x+2,y+7,2,1,v%3?'#a4855e':'#6f5a43');}
 const grass=['#a3b97a','#a8be82','#adbf83','#a0b77a','#b1c38a','#a8bd7f'];
 const patches=mini?[]:plots.map((p,i)=>({...p,u:i%2?10:1,v:1+Math.floor(i/2)*6}));
 const patchAt=(u,v)=>patches.find(p=>u>=p.u&&u<p.u+5&&v>=p.v&&v<p.v+4);
 const waterAt=(u,v)=>mini?u>=cols-3&&u<cols-1&&v>=1&&v<3:u>=7&&u<9&&v>=7&&v<12;
 const pathAt=(u,v)=>mini?v===4||u===cols-4:((u===6||u===9)&&v>0&&v<18)||[5,11,17].includes(v)&&u>0&&u<15&&!(waterAt(u,v));
 for(let v=0;v<rows;v++)for(let u=0;u<cols;u++){
  const seed=gardenHash(u+':'+v),p=patchAt(u,v),water=waterAt(u,v),path=pathAt(u,v);
  tile(u,v,water?['#80b6ae','#8ec4b7','#91c8bb','#78b1ac'][seed%4]:p?['#b6aa75','#c1ad78','#c7b785','#bdab78'][seed%4]:path?['#e0d4aa','#e9dbb6','#d9cda1','#e5d7ad'][seed%4]:grass[seed%grass.length]);
  const [x,y]=at(u+.5,v+.5);
  if(water){if(seed%3===0)gr(ctx,x-4,y,8,1,'#d1e3cb');if(seed%3===1)gr(ctx,x+2,y+2,4,1,'#5f9e9e');}
  else if(p){gr(ctx,x-4,y+1,2,1,'#9f945e');gr(ctx,x+3,y-1,2,1,'#d8c58f');}
  else if(path){gr(ctx,x-4,y-1,5,1,'#f3e4b8');gr(ctx,x+3,y+2,3,1,'#bcae7e');}
  else if(seed%3===0){gr(ctx,x-3,y,2,1,'#849f61');gr(ctx,x-1,y-2,1,2,'#789c5d');gr(ctx,x+5,y+2,2,1,'#c3d294');}else if(seed%5===0){gr(ctx,x-5,y,3,1,'#cad79d');gr(ctx,x+3,y-2,1,2,'#8ca669');}
 }
 // Pond rim, lily pads and ripples are permanent landscape, not earned rewards.
 const waterCells=[];for(let v=0;v<rows;v++)for(let u=0;u<cols;u++)if(waterAt(u,v))waterCells.push([u,v]);
 for(const [u,v] of waterCells){
  const [x,y]=at(u+.5,v+.5),seed=gardenHash('pond'+u+':'+v);
  if(seed%2===0){gp(ctx,[[x-6,y],[x-2,y-3],[x+4,y-3],[x+7,y],[x+2,y+3],[x-3,y+2]],'#6e9d75');gr(ctx,x-2,y-2,4,1,'#b1c68d');gr(ctx,x+2,y,2,1,'#578b71');}
  if(!waterAt(u-1,v)){const [a,b]=at(u,v),[c,d]=at(u,v+1);gp(ctx,[[a,b-1],[c,d-1],[c,d+1],[a,b+1]],'#d3d8b1');}
  if(!waterAt(u,v-1)){const [a,b]=at(u,v),[c,d]=at(u+1,v);gp(ctx,[[a,b-1],[c,d-1],[c,d+1],[a,b+1]],'#e2e1bc');}
 }
 // Thin timber bed edging keeps courses legible as connected garden plots.
 for(const p of patches){
  const border=(a,b,c)=>{const [x,y]=at(...a),[u,v]=at(...b);gp(ctx,[[x,y],[u,v],[u,v+2],[x,y+2]],c);};
  border([p.u,p.v+4],[p.u+5,p.v+4],'#9e8f61');border([p.u+5,p.v],[p.u+5,p.v+4],'#887e51');
  border([p.u,p.v],[p.u+5,p.v],'#d1c18a');border([p.u,p.v],[p.u,p.v+4],'#cbb98a');
 }
 if(!mini){
  // A small wood bridge across the middle pond; use alternating stepped planks.
  for(let u=7;u<9;u++)for(let k=0;k<4;k++){
   const a=u+k/4,b=u+(k+1)/4;
   gp(ctx,[at(a,9),at(b,9),at(b,10),at(a,10)].map(([x,y])=>[x,y-2]),k%2?'#be976d':'#d4af82');
   const [x,y]=at(a,9),[X,Y]=at(a,10);gp(ctx,[[x,y-2],[X,Y-2],[X,Y-1],[x,y-1]],'#9c7753');
  }
  for(const v of [9,10]){const [x,y]=at(7,v),[X,Y]=at(9,v);gp(ctx,[[x,y-5],[X,Y-5],[X,Y-3],[x,y-3]],'#947a50');for(const u of [7,9]){const [a,b]=at(u,v);gr(ctx,a-1,b-8,2,7,'#a58a5f');}}
 }
 const objects=[];
 const decor=(u,v,type,seed=0)=>objects.push({u,v,type,seed});
 for(const [u,v] of mini?[[.4,.6],[.5,4.9],[cols-.4,5.5],[cols-.5,.5]]:[[.4,.5],[15.4,.4],[.4,5.7],[15.5,5.5],[.4,11.6],[15.4,11.6],[.4,17.8],[15.35,17.8],[6.9,2.2],[8.9,14.9]])decor(u,v,'bush',gardenHash(u+','+v));
 for(const [u,v] of mini?[[cols-2,3.8],[1.1,5.5]]:[[6.7,6.1],[9.25,12.05],[7.1,16.3],[2.4,18.1],[13.5,18.1],[8.5,1.1]])decor(u,v,'rock');
 const hits=[];
 if(mini){
  const arranged=plots.slice(0,10);
  const n=arranged.length;
  arranged.forEach((e,i)=>{const a=i%5,b=Math.floor(i/5),perRow=Math.min(5,n),spread=Math.min(1.8,(cols-4)/Math.max(1,perRow-1));const u=1.25+a*spread,v=1.8+b*2+(i%2)*.18;objects.push({type:'plant',u,v,e,bloom:e.bloom,phase:opts.newIds?.has(e.id)?opts.phase:1,scale:1.6});});
  // small empty planting row, visible before the first session.
  if(!n)for(let i=0;i<3;i++){const [x,y]=at(1.5+i*1.25,2.8);gp(ctx,[[x-6,y],[x,y-3],[x+6,y],[x,y+3]],'#b59e6e');gr(ctx,x-2,y,4,1,'#927d57');}
 }else{
  patches.forEach(p=>{
   for(let i=0;i<20;i++){
    const u=p.u+.5+i%5,v=p.v+.55+Math.floor(i/5),[x,y]=at(u,v);
    // A light seed divot marks unplanted spots without representing a completed task.
    if(i>=p.entries.length){gr(ctx,x-2,y,4,1,'#a19664');gr(ctx,x-1,y-1,2,1,'#d2bd87');}
    else objects.push({type:'plant',u,v,e:p.entries[i],bloom:true,scale:1.05});
   }
   objects.push({type:'sign',u:p.u+2.5,v:p.v+4.25,p});
  });
 }
 objects.sort((a,b)=>(a.u+a.v)-(b.u+b.v)||a.u-b.u);
 for(const o of objects){const [x,y]=at(o.u,o.v);if(o.type==='bush')gardenBush(ctx,[x,y],o.seed);else if(o.type==='rock')gardenRock(ctx,[x,y],.85);else if(o.type==='plant'){
   const c=gardenCourseInfo(o.e.cid);gardenDrawFlower(ctx,x,y,gardenSpecies(o.e.cid),c.color,o.bloom,o.scale,o.phase??1);if(!mini)hits.push({x:x-11,y:y-28,w:22,h:29,id:o.e.id,title:o.e.title,cid:o.e.cid});
  }else if(o.type==='sign'){const c=gardenCourseInfo(o.p.cid),label=c.code.length>10?c.code.slice(0,9)+'…':c.code,txt=label+(o.p.parts>1?' '+o.p.part:'');ctx.font='bold 9px Arial';const w=Math.min(92,Math.max(30,ctx.measureText(txt).width+12));gr(ctx,x-1,y-8,3,10,'#856b4a');gr(ctx,x-w/2,y-15,w,11,'#585f43');gr(ctx,x-w/2+1,y-14,w-2,8,'#f7edd0');gr(ctx,x-w/2+2,y-14,3,8,c.color);ctx.fillStyle='#485b40';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(txt,Math.round(x+1),Math.round(y-9),w-8);}}
 return hits;
}
function paintGardenPage(d){
 const canvas=$('#gardenMap');if(!canvas||!canvas.getContext)return;const ctx=canvas.getContext('2d');if(!ctx)return;
 const hits=gardenDrawLandscape(ctx,canvas.width,canvas.height,d.visiblePlots),tip=$('#gardenTip');
 const find=e=>{const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*canvas.width/r.width,y=(e.clientY-r.top)*canvas.height/r.height;return [...hits].reverse().find(h=>x>=h.x&&x<=h.x+h.w&&y>=h.y&&y<=h.y+h.h);};
 canvas.onpointermove=e=>{const h=find(e);canvas.style.cursor=h?'pointer':'default';if(!tip)return;if(!h){tip.hidden=true;return;}tip.hidden=false;tip.textContent=gardenCourseInfo(h.cid).code+' · '+h.title;const bounds=canvas.parentElement.getBoundingClientRect();tip.style.left=Math.max(8,Math.min(bounds.width-180,e.clientX-bounds.left+8))+'px';tip.style.top=Math.max(5,e.clientY-bounds.top-40)+'px';};
 canvas.onpointerleave=()=>{if(tip)tip.hidden=true;};canvas.onclick=e=>{const h=find(e);if(h)gardenDetail(h.id);};
 document.querySelectorAll('[data-garden-legend]').forEach(c=>{const cx=c.getContext('2d');if(cx){const id=c.dataset.gardenLegend,info=gardenCourseInfo(id);gardenDrawFlower(cx,24,41,gardenSpecies(id),info.color,true,1.5);}});
}
function paintGardenDetail(){const canvas=$('[data-garden-detail-plant]');if(!canvas||!canvas.getContext)return;const ctx=canvas.getContext('2d'),id=canvas.dataset.gardenDetailPlant;if(ctx)gardenDrawFlower(ctx,40,68,gardenSpecies(id),gardenCourseInfo(id).color,true,2.6);}
function paintMiniGarden(){
 const canvas=$('#miniGarden');if(!canvas||!canvas.getContext)return;const ctx=canvas.getContext('2d');if(!ctx)return;
 const entries=gardenToday(),key=(state.semesterId||state.semesterName)+'|'+today,ids=new Set(entries.filter(e=>e.bloom).map(e=>e.id)),prev=gardenSeen.get(key),newIds=new Set(prev?[...ids].filter(x=>!prev.has(x)):[]);gardenSeen.set(key,ids);
 if(newIds.size&&typeof requestAnimationFrame==='function'&&!(typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches)){
  const start=performance.now();const frame=now=>{if(!canvas.isConnected)return;const p=Math.min(1,(now-start)/680);gardenDrawLandscape(ctx,canvas.width,canvas.height,entries,{mini:true,newIds,phase:p});if(p<1)requestAnimationFrame(frame);};requestAnimationFrame(frame);
 }else gardenDrawLandscape(ctx,canvas.width,canvas.height,entries,{mini:true,phase:1});
}

