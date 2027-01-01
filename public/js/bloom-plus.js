/* Bloom Plus V8 — local sample integration. No AI services or live paid integrations. */
(function(){
'use strict';
// Localize presentation copy only; data and scheduler enums remain canonical.
const bloomT=value=>globalThis.BloomI18n?.t(value)??value;
const bloomHTML=(parts,...values)=>globalThis.BloomI18n?.html(parts,...values)??parts.reduce((out,part,i)=>out+part+(i<values.length?String(values[i]):''),'');
const bloomMarkup=value=>globalThis.BloomI18n?.markup(value)??value;
const bloomText=(parts,...values)=>globalThis.BloomI18n?.text(parts,...values)??parts.reduce((out,part,i)=>out+part+(i<values.length?String(values[i]):''),'');

// Local sample entitlement only. Never enable Plus on the deployed site.
const managedMode=!!window.__bloomPaidMode;
if (!managedMode&&(!['localhost','127.0.0.1','[::1]'].includes(location.hostname) ||
    !['preview','storage','payment'].includes(new URLSearchParams(location.search).get('plus'))) || window.top !== window.self) return;
const PREVIEW_ASSETS=Object.fromEntries(['bloom-icon.png','owl-study.png','owl-garden.png','owl-complete.png'].map(n=>[n,'/assets/'+n]));
// Separate local account beta. Never seed or copy sample materials into a real workspace.
const paymentMode=managedMode||new URLSearchParams(location.search).get('plus')==='payment';
const storageBeta=paymentMode||new URLSearchParams(location.search).get('plus')==='storage';
const betaSessions=new Map();
let managedAccess=managedMode?window.__bloomPaidMode:null;
const accessNow=()=>!managedMode||managedAccess?.account===storageScope&&Date.parse(managedAccess.expiresAt)>Date.now();
async function checkPass(){
 if(!managedMode||document.hidden||storageScope==='guest')return;
 const account=storageScope;
 try{
  const response=await fetch('/api/billing',{credentials:'same-origin',headers:{'X-Bloom-Account':account}}),d=await response.json();
  if(storageScope!==account)return;
  const previous=accessNow();
  managedAccess=response.ok&&d.entitlement?.active?{account,expiresAt:d.entitlement.expiresAt,sandbox:d.sandbox}:null;
  if(previous!==accessNow()||!accessNow()&&betaCurrent){if(modalIsOpen())closeModal();render()}
 }catch{if(storageScope===account&&!accessNow())render()}
}
if(managedMode){
 setInterval(checkPass,30000);
 document.addEventListener('visibilitychange',checkPass);
}

let betaCurrent=null;
const betaKey=()=>storageBeta&&accessNow()&&storageScope!=='guest'&&!sampleContext&&state.semesterId&&window.BloomCloud?.libraryReady!==false?storageScope+':'+state.semesterId:'';
const betaLive=s=>!!s&&betaCurrent===s&&betaKey()===s.key;
const betaReady=()=>betaLive(betaCurrent)&&betaCurrent.ready;
function betaDoc(){return {topics:{},sessions:[],library:{topics:{},results:[]},v8:{scopes:{},guideDismissed:false}}}
function betaRequest(s,path,opts={}){
 return fetch((paymentMode?'/api/paid-library/':'/api/library/')+path,{...opts,credentials:'same-origin',headers:{'X-Bloom-Account':s.account,...opts.headers}}).then(async r=>{
  if(!r.ok){let error;try{error=await r.json()}catch{}throw Error(error?.message||'Storage request failed. Try again.')}
  return opts.binary?r.blob():r.json();
 });
}
function betaSnapshot(s){
 const doc=JSON.parse(JSON.stringify(s.doc,(k,v)=>k==='files'&&Array.isArray(v)?[]:v));
 // Simulated integrations are not part of the storage beta.
 delete doc.rem;delete doc.calendar;delete doc.v6;
 return JSON.stringify(doc);
}
function betaFile(f){return {id:f.id,name:f.name,type:f.mime,source:'Uploaded',category:f.category,file:{size:Number(f.size_bytes),type:f.mime}}}
function betaManifest(s,files){
 s.files=files;
 for(const v of Object.values(s.doc.library.topics))v.files=[];
 for(const f of files)if(f.semester_id===s.semester&&f.status==='ready'){
  const v=s.doc.library.topics[f.topic_id]??(s.doc.library.topics[f.topic_id]={files:[],maps:[],questions:[]});
  v.files.push(betaFile(f));
 }
}
function betaStatus(s=betaCurrent){
 const label=q('bp-storage-status');if(!label)return;if(!s){label.textContent='· Local test only';return}if(!betaLive(s))return;
 label.textContent=s.error?'· '+s.error:s.busy?'· Working…':s.saving?'· Saving…':!s.ready?'· Loading library…':betaSnapshot(s)!==s.saved?'· Changes pending':'· Saved to your account';
}
function betaLoad(){
 const key=betaKey();if(!key){betaCurrent=null;return}
 if(betaCurrent?.key===key)return;
 let s=betaSessions.get(key);
 if(s){betaCurrent=s;if(s.ready||s.loading)return}
 else{s={key,account:storageScope,semester:state.semesterId,ready:false,loading:false,error:'',busy:false,saving:false,files:[]};betaSessions.set(key,s);betaCurrent=s}
 s.loading=true;s.error='';
 betaRequest(s,encodeURIComponent(s.semester)).then(r=>{
  s.doc=r.document||betaDoc();s.revision=r.revision;s.limit=r.limit;
  betaManifest(s,r.files);s.saved=betaSnapshot(s);s.ready=true;
 }).catch(e=>{s.error=e.message}).finally(()=>{s.loading=false;if(betaLive(s))render()});
}
function betaDirty(s){return s?.ready&&betaSnapshot(s)!==s.saved}
function betaSave(s=betaCurrent){
 if(!s?.ready||s.saving||s.conflict||!betaDirty(s))return;
 const snapshot=betaSnapshot(s);s.saving=true;s.error='';betaStatus(s);
 betaRequest(s,encodeURIComponent(s.semester),{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision:s.revision,document:JSON.parse(snapshot)})}).then(r=>{
  s.revision=r.revision;s.saved=snapshot;s.error='';
 }).catch(e=>{s.error=e.message;s.conflict=e.message.includes('newer library')}).finally(()=>{
  s.saving=false;betaStatus(s);if(!s.error&&betaDirty(s))betaSave(s);
 });
}
function betaQueue(s=betaCurrent){if(!storageBeta||!s?.ready)return;clearTimeout(s.timer);s.timer=setTimeout(()=>betaSave(s),200);betaStatus(s)}
function betaBackup(s=betaCurrent){
 if(!s?.ready)return notify('Open the library first.');
 saveDownload(new Blob([JSON.stringify({semester:s.semester,document:JSON.parse(betaSnapshot(s))},null,2)],{type:'application/json'}),'bloom-library-metadata-backup.json');
}
async function betaBusy(s,fn){
 if(!betaLive(s)||!s.ready||s.busy)throw Error('Wait for the current storage operation to finish.');
 s.busy=true;betaStatus(s);
 try{return await fn()}finally{s.busy=false;betaStatus(s);betaQueue(s)}
}
async function betaUpload(files,category){
 const s=betaCurrent,tid=topicId,owner=state;
 if(!files.length)throw Error('Choose at least one file.');
 if(files.some(f=>!f.size||f.size>20*1048576))throw Error('Each file must be between 1 byte and 20 MB.');
 return betaBusy(s,async()=>{
  let last;
  for(const file of files){
   if(!betaLive(s)||state!==owner)throw Error('Workspace changed. Uploaded files remain in their original semester.');
   const f=await betaRequest(s,encodeURIComponent(s.semester)+'/files',{method:'POST',headers:{'Content-Type':'application/octet-stream','X-Bloom-Filename':encodeURIComponent(file.name),'X-Bloom-Topic':tid,'X-Bloom-Category':category},body:file});
   betaManifest(s,[...s.files,f]);last=f.id;
  }
  return last;
 });
}
async function betaBlob(f){
 const s=betaCurrent;
 return betaBusy(s,async()=>{
  const blob=await betaRequest(s,'files/'+f.id,{binary:true});
  if(!betaLive(s))throw Error('Workspace changed. Open the file again.');
  return new Blob([blob],{type:f.type});
 });
}
async function betaRemove(id){
 const s=betaCurrent;
 return betaBusy(s,async()=>{
  await betaRequest(s,'files/'+id,{method:'DELETE'});
  betaManifest(s,s.files.filter(f=>f.id!==id));
  for(const key of Object.keys(s.doc.v8.scopes))try{if(JSON.parse(key)[2]===id)delete s.doc.v8.scopes[key]}catch{}
 });
}
function betaManage(){
 const s=betaCurrent;if(!betaReady())return;
 active='beta-files';
 panel('Manage uploaded files','All semesters · Files are private to your account.',
 '<p class="bp-note">'+size5(s.files.reduce((n,f)=>n+Number(f.size_bytes),0))+' of 60 MB used. Deleting a file removes its stored copy and all topic links.</p><div class="bp-list">'+(s.files.map(f=>'<div class="bp-row"><div><b>'+h(f.name)+'</b><small>'+size5(Number(f.size_bytes))+' · '+h(f.semester_id===s.semester?(topic(f.topic_id)?.title||'Original topic removed'):'Another semester')+' · '+h(f.status)+'</small></div>'+ (f.status==='ready'?b8('Download','beta-download','',a8(f.id)):'')+b8('Remove','beta-delete','',a8(f.id))+'</div>').join('')||empty('No uploaded files.'))+'</div><div class="bp-actions">'+b8('Refresh list','beta-refresh')+b8('Close','beta-close')+'</div>');
}

const eligible=()=>storageBeta?betaReady():storageScope==='guest'&&!!sampleContext;
const canOpen=()=>accessNow()&&eligible()&&tier==='plus';

const q=id=>document.getElementById(id), h=v=>esc(String(v??''));
const button=(label,action,cls='',attrs='')=>`<button type="button" class="btn ${cls}" data-v4-action="${action}" ${attrs}>${bloomT(label)}</button>`;
const empty=message=>`<div class="bp-blank">${h(bloomT(message))}</div>`;
const panel=(title,sub,body)=>openModal(title,`<div class="bp-dialog v4-dialog"><p class="bp-lead">${bloomT(sub)}</p>${body}</div>`);
let tier='plus',period='semester',screen='workspace',active='',topicId='',examId='',draftImport=null,session=null,editingCard=null;
const stores=new WeakMap();
function data(){
 if(storageBeta){if(!betaReady())throw Error('Study Library is not loaded.');return betaCurrent.doc}
 if(!stores.has(state)){
  const d={topics:{},sessions:[],rem:{daily:true,deadline:true,missed:true,practice:true,weekly:true,time:'19:00',lead:3,quiet:true,quietStart:'22:00',quietEnd:'07:00'},calendar:{connected:false,last:null,types:['review','prep','extra','assessment','deadline'],days:30,mirror:[],alerts:false}};
  stores.set(state,d);
  if(sampleContext){
   const seed={
    'md-0':[['What does a ≡ b (mod n) mean?','n divides a − b. Equivalently, a and b have the same remainder modulo n.'],['What is 17 mod 5?','2, because 17 = 3 × 5 + 2.'],['Is 23 ≡ 3 (mod 5) true?','Yes. 23 − 3 = 20, a multiple of 5.'],['Find (8 + 9) mod 7.','3, since 17 = 2 × 7 + 3.'],['Find (6 × 5) mod 7.','2, since 30 = 4 × 7 + 2.'],['When does a multiplicative inverse of a modulo n exist?','Exactly when gcd(a,n) = 1.'],['What is the inverse of 3 modulo 7?','5, since 3 × 5 = 15 ≡ 1 (mod 7).'],['Why can large powers be reduced modulo n along the way?','Congruence is preserved under multiplication, so intermediate residues can be used.']],
    'md-1':[['Convert binary 1011 to decimal.','11 = 8 + 0 + 2 + 1.'],['Compute 2⁵ mod 7.','4, because 32 mod 7 = 4.'],['What is repeated squaring used for?','Computing powers efficiently by repeatedly squaring and combining selected powers.'],['How many binary digits does the positive integer 16 need?','5 digits: 10000.']],
    'ddp-0':[['What is a class?','A blueprint defining data and behavior for its objects.'],['What is an object?','An instance of a class.'],['What is encapsulation?','Bundling state and behavior and managing access to internal details.'],['What does a constructor do?','Initializes a newly created object.'],['How does an instance field differ from a static field?','An instance field belongs to each object; a static field belongs to the class.']],
    'ddp-1':[['What is inheritance?','A subclass can reuse and extend behavior from a superclass.'],['What does method overriding mean?','A subclass provides its own implementation of an inherited instance method.'],['What is the difference between is-a and has-a relationships?','Is-a represents a subtype; has-a represents composition or aggregation.']],
    'ppsi-0':[['How does data differ from information?','Data are observations or facts; information is data interpreted in context.'],['What is an information system?','People, processes, data and technology working together to support operations or decisions.'],['What is an example of feedback in a system?','Using measured outcomes to adjust the system’s inputs or processes.']],
    'alin-1':[['When can matrix A be multiplied by matrix B?','When the number of columns in A equals the number of rows in B.'],['What is an identity matrix?','A square matrix with 1 on the main diagonal and 0 elsewhere.'],['Is matrix multiplication generally commutative?','No. AB may differ from BA, and one product may be undefined.']]
   };
   for(const [id,cards] of Object.entries(seed))if(state.topics.some(t=>t.id===id))d.topics[id]={note:id==='md-0'?'Review the definition of congruence, then solve modular addition, multiplication and inverse examples without notes.':'Practice recalling the definitions and work through examples from class.',links:[],cards:cards.map(([front,back])=>({id:uid(),front,back,source:'Sample'})),outcomes:{}};
  }
 }
 return stores.get(state);
}
function topic(id=topicId){return state.topics.find(t=>t.id===id)}
function topicData(id=topicId){const d=data();return d.topics[id]??(d.topics[id]={note:'',links:[],cards:[],outcomes:{}})}
function deckCards(id){const d=data().topics[id];return d?d.cards:[]}
function chosenTopic(id=''){
 if(topic(id))return id;
 if(topic(topicId))return topicId;
 return forDate(today).find(t=>deckCards(t.id).length)?.id||state.topics.find(t=>deckCards(t.id).length)?.id||state.topics[0]?.id||'';
}
function options(list,value,display){return list.map(x=>`<option value="${h(x.id)}" ${x.id===value?'selected':''}>${h(display(x))}</option>`).join('')}
function examLinks(t){return state.exams.filter(e=>e.date>=today&&examIncludes(e,t)).sort((a,b)=>a.date.localeCompare(b.date))}
function nextLabel(t){if(!t.learned)return 'Not learned yet';if(examFocused(t))return 'Exam-focused course';if(topicReviewPaused(t))return 'Regular review paused';return scheduled(t)?(scheduled(t)===today?'Review today':'Next review '+fmt(scheduled(t))):'No review scheduled'}
function countMissed(id){const d=topicData(id);return d.cards.filter(c=>d.outcomes[c.id]?.result==='missed').length}
function hub(id=''){
 active='hub';topicId=chosenTopic(id);
 if(!topicId){panel('Study Hub','Add course topics to connect study materials with your Bloom schedule.',button('Open Courses','page','','data-v4-page="courses"'));return;}
 const t=topic(),d=topicData(),c=course(t.course),topics=state.topics.filter(x=>x.course===c.id),ex=examLinks(t)[0],miss=countMissed(t.id),last=data().sessions.slice().reverse().find(s=>s.results.some(x=>x.tid===t.id)||s.topic===t.id);
 const covered=d.cards.filter(x=>d.outcomes[x.id]?.result==='got').length;
 panel('Study Hub','Your materials, flashcards and active recall — connected to the topic you already study in Bloom.',bloomHTML`
 <div class="bp-grid v4-selects"><div class="field"><label for="v4-course">Course</label><select id="v4-course">${options(state.courses,c.id,x=>x.code+' · '+x.name)}</select></div><div class="field"><label for="v4-topic">Topic</label><select id="v4-topic">${options(topics,t.id,x=>x.title)}</select></div></div>
 <div class="v4-topic-hero" style="--v4-accent:${h(c.color)}"><div><span class="v4-subject">${h(c.code)} · ${h(nextLabel(t))}</span><h3>${h(t.title)}</h3><p>${ex?h(ex.name)+' · '+(dayDiff(ex.date,today)===0?'Today':dayDiff(ex.date,today)+' days left'):'No upcoming linked assessment'}</p></div><img src="${PREVIEW_ASSETS['owl-study.png']}" width="64" height="64" alt=""></div>
 <div class="v4-study-tiles"><div><h3>Study materials</h3><p>${d.note?'Notes added':'No notes yet'} · ${d.links.length} saved link${d.links.length===1?'':'s'}</p>${button('Open materials','materials')}</div><div><h3>Flashcards</h3><p>${d.cards.length} cards · ${miss} to revisit</p>${button('Manage flashcards','deck')}</div></div>
 <div class="v4-practice-card"><div><h3>Study this topic</h3><p>${d.cards.length?(covered+' understood on last attempts · '+miss+' to revisit · '+(d.cards.length-covered-miss)+' unpracticed'): 'Review your own notes at your own pace.'}</p></div>
 ${d.cards.length?bloomHTML`<div class="v4-progress" aria-label="${covered} of ${d.cards.length} cards understood"><span style="width:${covered/d.cards.length*100}%"></span><i style="width:${miss/d.cards.length*100}%"></i></div>`:''}
 <div class="bp-actions">${d.cards.length?button('Practice flashcards','practice','primary'):button('Add flashcards','deck','primary')}${miss?button('Review missed ('+miss+')','retry'):''}</div></div>
 ${last?bloomHTML`<div class="v4-last"><b>Last study session</b><small>${last.date===today?bloomT('Today'):fmt(last.date)} · ${last.results.filter(r=>r.result==='got').length}/${last.results.length} got it</small></div>`:''}
 <div class="bp-actions">${button('Practice for an assessment','exams')}${button('Practice history','activity')}</div>
 <p class="bp-note">Flashcard results are stored in this preview. They inform your own review rating; Bloom’s spaced repetition and garden update only through the original review flow.</p>`);
}
function safeLink(s){try{const u=new URL(s);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:null}catch{return null}}
function materials(){
 active='materials';const t=topic(),d=topicData();
 panel('Study materials',h(t.title)+' · Keep the resources you use when this topic appears in your schedule.',bloomHTML`
 <div class="field"><label for="v4-note">Your study notes</label><textarea id="v4-note" rows="5" maxlength="16000" placeholder="Paste your own notes or key points…">${h(d.note)}</textarea></div>
 <div class="bp-actions">${button('Save notes','save-note','primary')}</div>
 <h3>Saved links</h3><div class="bp-list">${d.links.map(x=>`<div class="bp-row"><div style="min-width:0;flex:1"><a class="v4-link" href="${h(x.url)}" target="_blank" rel="noopener noreferrer">${h(x.label)}</a><small class="v4-url">${h(x.url)}</small></div>${button('Remove','remove-link','','data-v4-id="'+h(x.id)+'"')}</div>`).join('')||empty('Save a NotebookLM notebook, lecture slides or another trusted source.')}</div>
 <div class="bp-grid"><div class="field"><label for="v4-link-label">Name</label><input id="v4-link-label" maxlength="120" placeholder="e.g. Week 1 notes"></div><div class="field"><label for="v4-link-url">URL</label><input id="v4-link-url" type="url" placeholder="https://…"></div></div><div class="bp-actions">${button('Add link','add-link','primary')}</div><p id="v4-material-status" role="status"></p>
 <details><summary>Use NotebookLM with Bloom</summary><p>Keep a link to your notebook here. Generate flashcards there and import their CSV in Manage flashcards. Bloom does not read your Google account or send your notes to an AI service.</p><a class="v4-link" href="https://notebooklm.google.com/" target="_blank" rel="noopener noreferrer">Open NotebookLM</a></details>
 <div class="bp-actions">${button('Back to Study Hub','hub')}</div>`);
}
function addLink(){
 const label=q('v4-link-label').value.trim(),url=safeLink(q('v4-link-url').value.trim()),status=q('v4-material-status');
 if(!label||!url){status.textContent='Enter a name and a valid http or https URL.';return;}
 const d=topicData();d.note=q('v4-note').value;if(!d.links.some(x=>x.url===url))d.links.push({id:uid(),label,url});materials();notify(storageBeta?'Resource updated. Saving to your account…':'Resource saved in the preview.');
}
function deck(){
 active='deck';draftImport=null;editingCard=null;const t=topic(),d=topicData();
 panel('Manage flashcards',h(t.title)+' · Bring your own cards or import a deck you already created.',bloomHTML`
 <div class="bp-metrics"><div><b>${d.cards.length}</b><small>Total cards</small></div><div><b>${d.cards.filter(x=>d.outcomes[x.id]?.result==='got').length}</b><small>Got it</small></div><div><b>${countMissed(t.id)}</b><small>To revisit</small></div></div>
 <div class="bp-actions">${button('Import CSV','import','primary')}${button('Add a card','add-card')}${d.cards.length?button('Practice','practice'):''}</div>
 <div class="v4-deck-list">${d.cards.map((x,i)=>`<details><summary><span>${i+1}. ${h(x.front)}</span><span class="v4-deck-state">${d.outcomes[x.id]?.result==='missed'?'Revisit':d.outcomes[x.id]?.result==='got'?'Got it':'New'}</span></summary><p class="v4-answer-text">${h(x.back)}</p><div class="bp-actions">${button('Edit','edit-card','','data-v4-id="'+h(x.id)+'"')}${button('Delete','delete-card','','data-v4-id="'+h(x.id)+'"')}</div></details>`).join('')||empty('No flashcards for this topic yet. Import a CSV or add cards manually.')}</div>
 <div class="bp-actions">${button('Back to Study Hub','hub')}</div>`);
}
function cardForm(id=''){
 active='card';editingCard=id;const d=topicData(),x=d.cards.find(c=>c.id===id);
 panel(x?'Edit flashcard':'Add a flashcard','Use a short question and a clear answer.',bloomHTML`
 <div class="field"><label for="v4-card-front">Question / front</label><textarea id="v4-card-front" rows="3" maxlength="2000">${h(x?.front||'')}</textarea></div><div class="field"><label for="v4-card-back">Answer / back</label><textarea id="v4-card-back" rows="4" maxlength="5000">${h(x?.back||'')}</textarea></div><p id="v4-card-status" role="status"></p><div class="bp-actions">${button('Cancel','deck')}${button('Save card','save-card','primary')}</div>`);
}
function saveCard(){
 const front=q('v4-card-front').value.trim(),back=q('v4-card-back').value.trim(),d=topicData();
 if(!front||!back){q('v4-card-status').textContent='Enter both a question and answer.';return;}
 if(d.cards.some(c=>c.id!==editingCard&&c.front===front&&c.back===back)){q('v4-card-status').textContent='This card already exists.';return}
 const c=d.cards.find(c=>c.id===editingCard);if(c){if(c.front!==front||c.back!==back)delete d.outcomes[c.id];Object.assign(c,{front,back})}else{if(d.cards.length>=500){q('v4-card-status').textContent='This preview supports 500 cards per topic.';return;}d.cards.push({id:uid(),front,back,source:'Manual'})}deck();notify('Flashcard saved.');
}
function deleteCard(id){
 const d=topicData();if(!confirm('Delete this flashcard from the topic?'))return;d.cards=d.cards.filter(c=>c.id!==id);delete d.outcomes[id];deck();
}
function parseCards(text){
 if(typeof text!=='string'||text.length>2e6)throw Error('Choose a CSV or TSV smaller than 2 MB.');
 text=text.replace(/^\uFEFF/,'').replace(/\r\n/g,'\n').replace(/\r/g,'\n');
 let counts={',':0,'\t':0,';':0},inside=false;
 for(let i=0;i<text.length;i++){const ch=text[i];if(ch==='"'){if(inside&&text[i+1]==='"')i++;else inside=!inside;}else if(ch==='\n'&&!inside)break;else if(!inside&&ch in counts)counts[ch]++;}
 const delim=Object.keys(counts).sort((a,b)=>counts[b]-counts[a])[0];
 if(!counts[delim])throw Error('Use at least two columns, such as Question and Answer.');
 let rows=[],row=[],value='',quote=false,closed=false,started=false;
 function finishField(){row.push(value.trim());value='';closed=false;started=false;}
 function finishRow(){finishField();if(row.some(Boolean))rows.push(row);row=[];}
 for(let i=0;i<text.length;i++){
  const ch=text[i];
  if(quote){if(ch==='"'){if(text[i+1]==='"'){value+='"';i++;}else{quote=false;closed=true;}}else value+=ch;continue}
  if(ch===delim){finishField();continue}
  if(ch==='\n'){finishRow();continue}
  if(closed){if(!/\s/.test(ch))throw Error('Unexpected text after a quoted cell. Check your CSV formatting.');continue}
  if(ch==='"'&&!started&&!value.trim()){quote=true;started=true;value='';continue}
  started=true;value+=ch;
 }
 if(quote)throw Error('A quoted cell is not closed. Check your CSV formatting.');
 if(row.length||value||started)finishRow();
 if(!rows.length)throw Error('No cards found.');
 const normalize=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
 const heads=rows[0].map(normalize),fi=heads.findIndex(s=>['front','question','term','prompt','flashcardquestion','side1'].includes(s)),bi=heads.findIndex(s=>['back','answer','definition','response','flashcardanswer','side2'].includes(s));
 const hasHeader=fi>=0&&bi>=0;
 if((fi>=0)!==(bi>=0))throw Error('A column header is missing. Use Question and Answer, Front and Back, or Term and Definition.');
 if(!hasHeader&&rows.some(r=>r.length!==2))throw Error('For CSVs with extra columns include recognized Question and Answer headers.');
 const records=(hasHeader?rows.slice(1):rows).map((r,i)=>({front:r[hasHeader?fi:0]||'',back:r[hasHeader?bi:1]||'',row:i+(hasHeader?2:1)}));
 if(!records.length)throw Error('The CSV contains a header but no flashcards.');
 const bad=records.find(x=>!x.front||!x.back||x.front.length>2000||x.back.length>5000);
 if(bad)throw Error('Row '+bad.row+' needs both a question (max 2,000 chars) and an answer (max 5,000 chars).');
 if(records.length>500)throw Error('Import at most 500 cards at a time in this preview.');
 return records.map(({front,back})=>({front,back}));
}
const demoCSV='Question,Answer\n"What is a congruence relation?","Two integers have the same remainder modulo n."\n"What is 37 mod 6?","1"\n"Find (10 + 12) mod 5.","2"';
function importForm(){
 active='import';draftImport=null;const t=topic();
 panel('Import flashcards',h(t.title)+' · Import CSV or TSV from another tool, or paste a two-column deck.',bloomHTML`
 <div class="v4-import-drop"><label for="v4-file"><b>Choose a CSV / TSV file</b><small>Files stay in this browser preview.</small></label><input type="file" id="v4-file" accept=".csv,.tsv,text/csv,text/tab-separated-values,text/plain"></div><div class="field"><label for="v4-csv">Or paste your flashcards</label><textarea id="v4-csv" rows="6" placeholder="Question,Answer&#10;What is…?,An explanation…"></textarea></div>
 <div class="bp-actions">${button('Try sample CSV','sample-csv')}${button('Preview import','parse','primary')}</div><div id="v4-import-result" aria-live="polite"></div><details><summary>Bring cards from other study tools</summary><p>Use a CSV or TSV export if your tool supports it. For Anki, export notes as plain text and use the front and back columns. If NotebookLM, Gizmo or another app does not offer an export in your interface, copy the questions and answers into a two-column file. Two-column Question/Answer, Front/Back and Term/Definition are supported. No live integration is included.</p></details><div class="bp-actions">${button('Cancel','deck')}</div>`);
}
function previewImport(){
 const out=q('v4-import-result');draftImport=null;
 try{
  const records=parseCards(q('v4-csv').value),d=topicData(),seen=new Set(d.cards.map(c=>JSON.stringify([c.front,c.back]))),unique=[];
  for(const r of records){const key=JSON.stringify([r.front,r.back]);if(!seen.has(key)){unique.push(r);seen.add(key)}}
  if(d.cards.length+unique.length>500)throw Error('Import would exceed 500 cards for this topic.');
  draftImport={owner:state,tid:topicId,text:q('v4-csv').value,cards:unique};
  out.innerHTML=bloomHTML`<div class="bp-result"><h3>${unique.length} new flashcard${unique.length===1?'':'s'}</h3><p>${records.length-unique.length} duplicates skipped. Existing cards stay unchanged.</p></div><div class="bp-list">${unique.slice(0,4).map(x=>`<div class="bp-row"><div><b>${h(x.front)}</b><small>${h(x.back)}</small></div></div>`).join('')}</div>${unique.length>4?bloomMarkup('<p class="bp-note">Showing first four cards.</p>'):''}${unique.length?button('Import '+unique.length+' cards','commit-import','primary'):''}`;
 }catch(e){out.innerHTML=empty(e.message)}
}
function commitImport(){
 const v=draftImport;if(!v||v.owner!==state||v.tid!==topicId||v.text!==q('v4-csv').value){previewImport();return;}
 const d=topicData();d.cards.push(...v.cards.map(c=>({...c,id:uid(),source:'CSV import'})));const n=v.cards.length;deck();notify(n+' flashcards imported.');
}
function exams(){
 active='exams';const es=state.exams.filter(e=>e.date>=today).sort((a,b)=>a.date.localeCompare(b.date));
 if(!es.some(e=>e.id===examId))examId=es[0]?.id||'';
 const e=es.find(x=>x.id===examId),ts=e?examTopics(e):[],withCards=ts.filter(t=>deckCards(t.id).length),total=withCards.reduce((n,t)=>n+deckCards(t.id).length,0);
 panel('Assessment practice','Practice cards belonging to the topics you already mapped to an assessment. No new exam or schedule is created.',`
 ${es.length?bloomHTML`<div class="field"><label for="v4-exam">Assessment</label><select id="v4-exam">${options(es,examId,x=>course(x.course).code+' · '+x.name+' · '+fmt(x.date))}</select></div>
 <div class="bp-result"><h3>${total} available flashcards</h3><p>${withCards.length} of ${ts.length} mapped topics have cards. ${ts.length?'Practice coverage is based on attached cards, not a prediction of exam results.':'Select topics in Assessments first.'}</p></div>
 <div class="bp-list">${ts.map(t=>bloomHTML`<div class="bp-row"><div><b>${h(t.title)}</b><small>${deckCards(t.id).length} cards · ${h(nextLabel(t))}</small></div>${button(deckCards(t.id).length?'Open topic':'Add cards','topic','','data-v4-id="'+h(t.id)+'"')}</div>`).join('')}</div>
 <div class="bp-actions">${total?button('Practice all available cards','exam-practice','primary'):''}${button('Open Assessments','page','','data-v4-page="assessments"')}</div>`:empty('No upcoming assessment yet. Add one and map its topics in Bloom.')}
 <div class="bp-actions">${button('Back to Study Hub','hub')}</div>`);
}
function startSession(mode,ids=null){
 const ts=ids?ids.map(topic).filter(Boolean):[topic()].filter(Boolean);
 let cards=ts.flatMap(t=>deckCards(t.id).filter(c=>mode!=='retry'||topicData(t.id).outcomes[c.id]?.result==='missed').map(c=>({tid:t.id,...c})));
 if(!cards.length){notify('Add flashcards for this practice first.');return}
 session={owner:state,mode,topic:ts[0]?.id||topicId,cards,index:0,flipped:false,results:[],finished:false};practice();
}
function practice(){
 active='practice';const s=session;if(!s||s.owner!==state)return hub();
 const card=s.cards[s.index];
 if(!card){finishSession();return}
 const current=topic(card.tid);
 panel(s.mode==='exam'?'Assessment practice':'Flashcard practice',h(current.title)+' · Answer from memory before revealing the solution.',bloomHTML`
 <div class="v4-session-step"><b>Card ${s.index+1} of ${s.cards.length}</b><span>${s.results.filter(x=>x.result==='got').length} got it · ${s.results.filter(x=>x.result==='missed').length} to revisit</span></div><div class="v4-progress"><span style="width:${s.index/s.cards.length*100}%"></span></div>
 <div class="v4-flashcard ${s.flipped?'revealed':''}"><small>${s.flipped?'ANSWER':'QUESTION'}</small><div class="v4-flash-text">${h(s.flipped?card.back:card.front)}</div>${s.flipped?bloomHTML`<details><summary>Show original question</summary><p>${h(card.front)}</p></details>`:''}</div>
 ${s.flipped?`<div class="v4-grade-buttons">${button('Review again','answer-missed')}${button('Got it','answer-got','primary')}</div>`:`<div class="bp-actions">${button('Reveal answer','flip','primary')}</div>`}
 <div class="bp-actions">${button('End session','end-session')}</div><p class="bp-note">Take as much time as you need. Flashcard results do not automatically complete a Bloom review.</p>`);
}
function answer(result){
 const s=session,c=s?.cards[s.index];if(!s||s.owner!==state||!c||!s.flipped||s.finished)return;
 s.results.push({tid:c.tid,cid:c.id,front:c.front,result});
 topicData(c.tid).outcomes[c.id]={result,date:today};s.index++;s.flipped=false;practice();
}
function finishSession(){
 const s=session;if(!s||s.owner!==state||s.finished)return;s.finished=true;
 const record={id:uid(),topic:s.topic,mode:s.mode,date:today,results:s.results.map(x=>({...x}))};
 if(record.results.length)data().sessions.push(record);session=null;sessionSummary(record);
}
function sessionSummary(record){
 active='summary';const got=record.results.filter(x=>x.result==='got').length,miss=record.results.filter(x=>x.result==='missed'),total=record.results.length;
 const ts=[...new Set([record.topic,...record.results.map(x=>x.tid)])].map(topic).filter(Boolean);
 panel('Session complete','Your practice is recorded in the local Study Hub. Decide how well you understood the topic before recording a Bloom review.',bloomHTML`
 <div class="v4-summary"><img src="${PREVIEW_ASSETS['owl-complete.png']}" width="78" height="78" alt=""><h3>Nice work!</h3><p>${total?got+' of '+total+' cards understood on this attempt.':'No cards answered yet. You can return whenever you are ready.'}</p></div>
 <div class="bp-metrics"><div><b>${total}</b><small>Cards answered</small></div><div><b>${got}</b><small>Got it</small></div><div><b>${miss.length}</b><small>To revisit</small></div></div>
 ${miss.length?bloomHTML`<details open><summary>Cards to revisit</summary><div class="bp-list">${miss.map(x=>`<div class="bp-row"><div><b>${h(x.front)}</b><small>${h(topic(x.tid)?.title||'Topic')}</small></div></div>`).join('')}</div></details>`:''}
 <h3>Connect to your Bloom schedule</h3><div class="bp-list">${(reviewOrigin8&&topic(reviewOrigin8)?[topic(reviewOrigin8)]:ts).map(t=>{const can=t.learned&&!examFocused(t)&&!topicReviewPaused(t)&&scheduled(t)===today;return `<div class="bp-row"><div><b>${h(t.title)}</b><small>${h(nextLabel(t))}</small></div>${button(can?'Rate review':'View topic',can?'rate-review':'topic','','data-v4-id="'+h(t.id)+'"')}</div>`}).join('')}</div>
 <p class="bp-note">Use Again, Hard, Good or Easy in the original review based on your overall understanding, not solely on flashcard accuracy. The existing scheduler calculates your next review, checks daily capacity and grows your garden as usual.</p>
 <div class="bp-actions">${ts.length===1&&miss.length?button('Practice missed cards','retry-topic','','data-v4-id="'+h(ts[0].id)+'"'):''}${button('Back to Study Hub','hub','primary')}</div>`);
}
function activity(){
 active='activity';const rows=data().sessions.filter(s=>s.date>=addDays(today,-6)&&s.date<=today),cards=rows.flatMap(s=>s.results);
 panel('Practice history','Flashcard results from the last seven days, and your saved quiz results. These are separate from completed Bloom reviews.',bloomHTML`
 <div class="bp-metrics"><div><b>${cards.filter(c=>c.result==='got').length}</b><small>Got it</small></div><div><b>${cards.length}</b><small>Card attempts</small></div><div><b>${rows.length}</b><small>Sessions</small></div></div>
 <div class="bp-list">${rows.slice().reverse().map(s=>bloomHTML`<div class="bp-row"><div><b>${h(topic(s.topic)?.title||'Assessment practice')}</b><small>${fmt(s.date)} · ${s.results.length} card attempts</small></div>${button('View','session-summary','','data-v4-id="'+h(s.id)+'"')}</div>`).join('')||empty('Complete a flashcard practice to see your results here.')}</div><div class="bp-actions">${button('Back to Study Hub','hub')}</div>`);
}
const types=[['review','Reviews'],['prep','Exam preparation'],['extra','Extra study'],['assessment','Assessments'],['deadline','Deadlines'],['class','Classes']];
function calendarEntries(days=30,kinds=types.map(x=>x[0])){
 const events=[],push=(id,date,title,type,minutes=0)=>{if(kinds.includes(type))events.push({id,date,title,type,minutes})};
 for(let i=0;i<days;i++){
  const d=addDays(today,i),p=prepPlanFor(d);
  for(const t of forDate(d))push('review-'+t.id,d,'Review · '+course(t.course).code+' · '+t.title,'review',t.minutes);
  for(const g of p.booked)push('prep-'+g.course+'-'+g.items.map(x=>x.key).sort().join('-'),d,'Exam preparation · '+course(g.course).code,'prep',g.minutes);
  for(const x of p.extras)push('extra-'+x.id,d,x.title,'extra',x.minutes);
  for(const e of state.exams.filter(e=>e.date===d))push('assessment-'+e.id,d,course(e.course).code+' · '+e.name,'assessment');
  for(const x of (state.deadlines||[]).filter(x=>x.date===d&&!x.done))push('deadline-'+x.id,d,'Deadline · '+x.title,'deadline');
  for(const t of state.topics.filter(t=>t.classDate===d))push('class-'+t.id,d,'Class · '+course(t.course).code+' · '+t.title,'class');
 }
 return events;
}
function calendarDiff(now,old){
 const oldMap=new Map(old.map(e=>[e.id,e])),nowMap=new Map(now.map(e=>[e.id,e]));
 return {added:now.filter(e=>!oldMap.has(e.id)),updated:now.filter(e=>oldMap.has(e.id)&&JSON.stringify(e)!==JSON.stringify(oldMap.get(e.id))).map(e=>({before:oldMap.get(e.id),after:e})),removed:old.filter(e=>!nowMap.has(e.id))};
}
function calendarPrefs(){
 const c=data().calendar;
 if(tier==='plus'&&q('v4-sync-days')){c.days=Number(q('v4-sync-days').value);c.types=[...document.querySelectorAll('[data-v4-caltype]:checked')].map(el=>el.dataset.v4Caltype);c.alerts=q('v4-alerts').checked;}
 return c;
}
function calendarSync(){
 active='calendar';const c=data().calendar,items=calendarEntries(c.days,c.types),diff=calendarDiff(items,c.mirror);
 panel('Calendar connection','Keep Bloom’s study dates and deadlines in the calendar you already use. This HTML exports a real calendar file; the connected calendar below is a local simulation.',bloomHTML`
 ${tier==='plus'?bloomHTML`<div class="v4-sync-box"><div class="v4-sync-head"><div class="v4-calendar-icon">${uiIcon('calendar',23)}</div><div style="flex:1"><h3>Google Calendar</h3><small>${c.connected?'Connected to demo calendar':'Not connected · Demo only'}</small></div><span class="v4-status-chip ${c.connected?'on':''}">${c.connected?'Demo connected':bloomT('Demo')}</span></div>
 <div class="field"><label for="v4-sync-days">Sync window</label><select id="v4-sync-days">${[7,30,90].map(x=>bloomHTML`<option value="${x}" ${c.days===x?'selected':''}>Next ${x} days</option>`).join('')}</select></div><details open><summary>Choose what to sync</summary><div class="v4-check-grid">${types.map(([k,label])=>`<label class="bp-line-check"><input type="checkbox" data-v4-caltype="${k}" ${c.types.includes(k)?'checked':''}> ${label}</label>`).join('')}</div></details><label class="bp-line-check"><input type="checkbox" id="v4-alerts" ${c.alerts?'checked':''}> Include a one-day alert in calendar export</label><div class="bp-actions">${button('Update selection','sync-refresh')}${c.connected?button('Disconnect','sync-disconnect')+button('Sync now','sync-now','primary'):button('Connect demo calendar','sync-connect','primary')}</div>
 ${c.connected?bloomHTML`<div class="v4-sync-stat"><div><b>${diff.added.length}</b><small>New events</small></div><div><b>${diff.updated.length}</b><small>Changed</small></div><div><b>${diff.removed.length}</b><small>Removed</small></div></div><p class="bp-note">${c.last?'Last simulated sync: '+h(c.last):'Ready for first simulated sync.'} · ${c.mirror.length} events in demo calendar.</p>`:''}
 </div>`:bloomHTML`<div class="bp-result rose"><h3>Connected calendar · Plus</h3><p>Sync upcoming reviews and updated dates into a demo calendar. The one-off export below is available in Free.</p>${button('Try connected calendar','try-plus','primary','data-v4-tool="calendar"')}</div>`}
 ${tier==='plus'&&c.connected?bloomHTML`<details ${diff.added.length+diff.updated.length+diff.removed.length?'open':''}><summary>Changes waiting to sync</summary><div class="bp-list">${[...diff.added.map(e=>({message:'Add '+e.title,date:fmt(e.date)})),...diff.updated.map(({before,after})=>({message:'Update '+after.title,date:fmt(before.date)+' → '+fmt(after.date)})),...diff.removed.map(e=>({message:'Remove '+e.title,date:fmt(e.date)}))].slice(0,12).map(x=>`<div class="bp-row"><div><b>${h(x.message)}</b><small>${h(x.date)}</small></div></div>`).join('')||empty('Your demo calendar is up to date.')}</div></details><details><summary>Demo calendar · ${c.mirror.length} events</summary><div class="bp-list">${c.mirror.slice(0,20).map(e=>`<div class="bp-row"><div><b>${h(e.title)}</b><small>${h(types.find(t=>t[0]===e.type)?.[1]||e.type)}</small></div><span class="bp-label ok">${fmt(e.date)}</span></div>`).join('')||empty('Sync the selected events first.')}</div></details>`:''}
 <div class="bp-result"><h3>Download calendar file</h3><p>Export ${tier==='plus'?items.length:calendarEntries(30).length} scheduled events as .ics. Dates are all-day because Bloom stores dates, not exact hours. Import the file into your preferred calendar; it won't update automatically.</p>${button('Download .ics','calendar-export','primary')}</div>
 <div class="bp-actions">${button('Open Bloom calendar','page','','data-v4-page="calendar"')}${button('Reminder preferences','reminders')}</div>`);
}
function icsText(events,alerts=false){
 const escapeI=s=>String(s).replaceAll('\\','\\\\').replace(/\r?\n/g,'\\n').replaceAll(';','\\;').replaceAll(',','\\,');
 const date=d=>d.replaceAll('-',''),stamp=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Bloom Study Space//Preview//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH'];
 for(const e of events){lines.push('BEGIN:VEVENT','UID:'+escapeI(e.id)+'@bloom-preview','DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+date(e.date),'DTEND;VALUE=DATE:'+date(addDays(e.date,1)),'SUMMARY:'+escapeI(e.title),'DESCRIPTION:'+escapeI(e.minutes?e.minutes+' min study block':'Bloom study calendar'));if(alerts)lines.push('BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:-P1D','DESCRIPTION:'+escapeI(e.title),'END:VALARM');lines.push('END:VEVENT')}
 lines.push('END:VCALENDAR');
 // RFC5545 text folded on UTF-8 byte boundaries.
 const enc=new TextEncoder();
 return lines.map(line=>{let out='',part='',size=0;for(const ch of line){const n=enc.encode(ch).length;if(size+n>75){out+=part+'\r\n ';part='';size=1}part+=ch;size+=n}return out+part}).join('\r\n')+'\r\n';
}
function downloadFile(content,type,name){
 const url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
}
function calendarExport(){
 const c=tier==='plus'?calendarPrefs():{days:30,types:types.map(x=>x[0]),alerts:false};
 downloadFile(icsText(calendarEntries(c.days,c.types),c.alerts),'text/calendar;charset=utf-8','bloom-study-calendar.ics');notify('Calendar file downloaded. Import it in your calendar app.');
}
function timeMinutes(time){let [h,m]=String(time).split(':').map(Number);return h*60+m}
function reminderTime(r){
 if(!r.quiet)return {time:r.time,deferred:false};
 const start=timeMinutes(r.quietStart),end=timeMinutes(r.quietEnd),x=timeMinutes(r.time);
 if(start===end)return {time:r.time,deferred:false};
 const inside=start<end?x>=start&&x<end:x>=start||x<end;
 return inside?{time:r.quietEnd,deferred:true}: {time:r.time,deferred:false};
}
function reminderItems(r,plus=tier==='plus'){
 const out=[],when=reminderTime(plus?r:{...r,quiet:false});
 const time=when.time;
 const due=forDate(today),pp=prepPlanFor(today),blocks=due.length+pp.booked.length+pp.extras.length;
 if(r.daily&&blocks)out.push({title:'Today’s study plan',detail:blocks+' study blocks still on your calendar. Start with '+(due[0]?.title||'your planned preparation or extra study')+'.',time,action:'page',page:'calendar'});
 if(r.deadline){
  for(const e of state.exams.filter(e=>e.date>=today&&dayDiff(e.date,today)<=r.lead).sort((a,b)=>a.date.localeCompare(b.date)))out.push({title:course(e.course).code+' · '+e.name,detail:e.date===today?'Assessment today':dayDiff(e.date,today)+' days until assessment',time,action:'page',page:'assessments'});
  for(const d of (state.deadlines||[]).filter(d=>!d.done&&d.date>=today&&dayDiff(d.date,today)<=r.lead))out.push({title:d.title,detail:d.date===today?'Deadline today':dayDiff(d.date,today)+' days until deadline',time,action:'page',page:'calendar'});
 }
 if(plus&&r.missed){
  const late=state.topics.filter(t=>t.learned&&!topicReviewPaused(t)&&t.due&&effectiveDue(t)<today&&!completed(today).some(x=>x.topic===t.id));
  if(late.length){const t=late.sort((a,b)=>effectiveDue(a).localeCompare(effectiveDue(b)))[0];out.push({title:'A review needs attention',detail:late.length+' overdue topic(s) · '+t.title+' · '+nextLabel(t)+'.',time,action:'page',page:'calendar'})}
 }
 if(plus&&r.practice){
  const candidate=state.topics.filter(t=>deckCards(t.id).length&&countMissed(t.id)>0&&examLinks(t).some(e=>dayDiff(e.date,today)<=r.lead)).sort((a,b)=>examLinks(a)[0].date.localeCompare(examLinks(b)[0].date))[0];
  if(candidate)out.push({title:'Revisit practice before your exam',detail:course(candidate.course).code+' · '+candidate.title+' · '+countMissed(candidate.id)+' cards marked Review again.',time,action:'topic',id:candidate.id});
 }
 if(plus&&r.weekly){
  const list=data().sessions.filter(s=>s.date>=addDays(today,-6)&&s.date<=today);
  out.push({title:'Your weekly study summary',detail:list.length+' flashcard practice session'+(list.length===1?'':'s')+' · '+list.reduce((n,s)=>n+s.results.length,0)+' cards answered in the past week',time,action:'activity'});
 }
 return {out,when};
}
function reminderForm(){
 active='reminders';const r=data().rem;
 panel(tier==='plus'?'Smart reminders':'Basic reminders','Set when and why Bloom should remind you. The preview shows examples in-app; it does not deliver email, browser push, or background reminders.',bloomHTML`
 <div class="bp-grid"><div class="field"><label for="v4-rem-time">Preferred reminder time</label><input id="v4-rem-time" type="time" value="${h(r.time)}"></div><div class="field"><label for="v4-rem-lead">Days before deadline</label><select id="v4-rem-lead">${[1,2,3,7].map(x=>bloomHTML`<option value="${x}" ${r.lead===x?'selected':''}>${x} day${x!==1?'s':''}</option>`).join('')}</select></div></div>
 <h3>Remind me about</h3>${[['daily','Today’s study plan'],['deadline','Upcoming assessments and deadlines'],...(tier==='plus'?[['missed','Overdue or carried-over reviews'],['practice','Missed flashcards before an assessment'],['weekly','Weekly study summary']]:[])].map(([k,label])=>`<label class="bp-line-check"><input type="checkbox" id="v4-rem-${k}" ${r[k]?'checked':''}> ${label}</label>`).join('')}
 ${tier==='plus'?bloomHTML`<details><summary>Quiet hours</summary><label class="bp-line-check"><input id="v4-rem-quiet" type="checkbox" ${r.quiet?'checked':''}> Avoid reminders during quiet hours</label><div class="bp-grid"><div class="field"><label for="v4-rem-start">Start</label><input id="v4-rem-start" type="time" value="${h(r.quietStart)}"></div><div class="field"><label for="v4-rem-end">End</label><input id="v4-rem-end" type="time" value="${h(r.quietEnd)}"></div></div></details>`:bloomHTML`<div class="bp-result rose"><b>Smart reminders · Plus</b><p>Contextual reminders from actual missed reviews, practice results and upcoming assessments.</p>${button('Try smart reminders','try-plus','','data-v4-tool="reminders"')}</div>`}
 <p id="v4-rem-status" role="status"></p><div class="bp-actions">${button('Preview reminders','rem-preview')}${button('Save preferences','rem-save','primary')}</div><div id="v4-rem-results"></div>`);
 renderReminders(r);
}
function readReminderForm(){
 const base=data().rem,valid=x=>/^([01]\d|2[0-3]):[0-5]\d$/.test(x);
 let r={...base,time:q('v4-rem-time').value,lead:Number(q('v4-rem-lead').value),daily:q('v4-rem-daily').checked,deadline:q('v4-rem-deadline').checked};
 if(tier==='plus')r={...r,missed:q('v4-rem-missed').checked,practice:q('v4-rem-practice').checked,weekly:q('v4-rem-weekly').checked,quiet:q('v4-rem-quiet').checked,quietStart:q('v4-rem-start').value,quietEnd:q('v4-rem-end').value};
 if(!valid(r.time)||!valid(r.quietStart)||!valid(r.quietEnd)||![1,2,3,7].includes(r.lead)){q('v4-rem-status').textContent='Choose valid reminder and quiet-hour times.';return null}
 q('v4-rem-status').textContent='';return r;
}
function renderReminders(r){
 const {out,when}=reminderItems(r);
 q('v4-rem-results').innerHTML=bloomMarkup('<h3 class="v4-rem-heading">Reminder preview</h3>')+(when.deferred?bloomMarkup('<p class="bp-note">Your preferred time is during quiet hours. This preview moves the reminder to ')+h(when.time)+' (next day if overnight).</p>':'')+'<div class="bp-list">'+(out.map(x=>bloomHTML`<div class="bp-row v4-notification"><div><small>Bloom · ${h(x.time)}${when.deferred?' · after quiet hours':''}</small><b>${h(x.title)}</b><p>${h(x.detail)}</p>${button('Open','rem-action','','data-v4-rem-action="'+h(x.action)+'" data-v4-id="'+h(x.id||'')+'" data-v4-page="'+h(x.page||'')+'"')}</div></div>`).join('')||empty('No reminders match your current preferences and study data.'))+'</div>';
}
function billing(){
 active='billing';panel('Your Bloom plan','This is a local preview; no subscription or payment is created.',bloomHTML`<div class="bp-result"><h3>Bloom ${tier==='plus'?'Plus':bloomT('Free')}</h3><div class="bp-big">${tier==='free'?'Rp0':period==='monthly'?'Rp12.900':'Rp49.000'}</div><p>${tier==='free'?'Your full study workspace':period==='monthly'?'Monthly preview':'Six-month preview'}</p></div><div class="bp-actions">${button('Compare plans','pricing')}${button(tier==='plus'?'Switch to Free':'Try Plus','switch','primary')}</div>`);
}
function offer(tool,id){
 const copy={hub:['Study Hub','Connect course materials, flashcards and practice results to your actual Bloom topic.'],exams:['Assessment practice','Practice imported flashcards across the exact topics mapped to an exam.'],activity:['Practice history','Revisit your saved flashcard and quiz results. Your Garden and review history remain available in Free.']};
 const s=copy[tool]||copy.hub;
 panel(s[0],s[1],bloomHTML`<div class="bp-result rose"><h3>Try Bloom Plus</h3><p>Your complete Free workspace stays available. This optional tool uses your local sample data.</p>${button('Try Plus preview','try-plus','primary','data-v4-tool="'+h(tool||'hub')+'" data-v4-id="'+h(id||'')+'"')}</div>${button('Compare plans','pricing')}`);
}
function openTool(tool,id=''){
 if(tier==='free'&&!['calendar','reminders','billing'].includes(tool)){offer(tool,id);return}
 if(tool==='hub')hub(id);else if(tool==='exams'){if(id)examId=id;exams();}else if(tool==='activity')activity();else if(tool==='calendar')calendarSync();else if(tool==='reminders')reminderForm();else if(tool==='billing')billing();
}
function featureCard(title,description,label,tool,id=''){
 return bloomHTML`<section class="bp-feature v4-feature"><img src="${PREVIEW_ASSETS['owl-study.png']}" width="54" height="54" alt=""><div class="bp-feature-copy"><b>${title} <span class="bp-plus-tag">Plus</span></b><p>${description}</p></div>${button(label,'open',tier==='plus'?'primary':'','data-v4-tool="'+tool+'" data-v4-id="'+h(id)+'"')}</section>`;
}
function decorate(){
 const toolbar=q('bp-toolbar'),root=q('view');if(!toolbar||!root)return;
 if(screen==='pricing'||q('workspaceApp').hidden){toolbar.hidden=true;return}
 toolbar.hidden=false;
 toolbar.innerHTML=bloomHTML`<div class="bp-toolbar-title"><b>Bloom ${tier==='plus'?'Plus':bloomT('Free')} preview</b><small>· Local sample</small></div><div class="bp-toolbar-actions">${button('Pricing','pricing')}${button(tier==='plus'?'Switch to Free':'Try Plus','switch')}</div>`;
 root.querySelectorAll('.v4-feature,.v4-context,.v4-settings').forEach(x=>x.remove());
 if(page==='dashboard'){
  const anchor=root.querySelector('.studio-hero')||root.querySelector('.heading');
  if(anchor)anchor.insertAdjacentHTML('afterend',featureCard('Study Hub','Bring your materials and practice flashcards inside Bloom, with each session connected to a course topic.','Open Study Hub','hub'));
 }else if(page==='courses'){
  const anchor=root.querySelector('.heading');if(anchor)anchor.insertAdjacentHTML('afterend',featureCard('Study Hub','Attach resources and flashcards to your existing course topics.','Open Study Hub','hub',filter==='all'?'':state.topics.find(t=>t.course===filter)?.id));
 }else if(page==='assessments'&&state.exams.length){
  const anchor=root.querySelector('.bpx-readiness')||root.querySelector('.heading');
  if(anchor)anchor.insertAdjacentHTML('afterend',featureCard('Assessment practice','Practice cards from the topics assigned to this assessment.','Open practice','exams',q('bpx-exam-select')?.value));
 }else if(page==='calendar'){
  const anchor=root.querySelector('.heading');if(anchor)anchor.insertAdjacentHTML('afterend',bloomHTML`<div class="v4-context"><div><b>Calendar connection</b><small>Export dates or preview calendar sync.</small></div>${button('Connect calendar','open','','data-v4-tool="calendar"')}${button('Reminders','open','','data-v4-tool="reminders"')}</div>`);
 }else if(page==='settings'){
  const anchor=root.querySelector('.settings')||root.querySelector('.panel');if(anchor)anchor.insertAdjacentHTML('afterend',bloomHTML`<section class="panel v4-settings"><div class="panel-head"><div><h2>Calendar &amp; reminders</h2><p>Manage calendar export, connection and notifications.</p></div></div><div class="bp-actions">${button('Reminder preferences','open','','data-v4-tool="reminders"')}${button('Calendar connection','open','','data-v4-tool="calendar"')}${button('Plan &amp; billing','open','','data-v4-tool="billing"')}</div></section>`);
 }
}
function modalHook(title){
 if(!['Review session','Review timeline'].includes(title)||screen!=='workspace')return;
 const m=q('modal'),id=m?.querySelector('[data-rate]')?.dataset.tid||m?.querySelector('[data-review]')?.dataset.review;
 if(!id||!topic(id))return;
 const link=bloomHTML`<div class="v4-review-entry"><div><b>Study Hub <span class="bp-plus-tag">Plus</span></b><small>Open your materials and practice cards before rating your review.</small></div>${button('Study this topic','open','','data-v4-tool="hub" data-v4-id="'+h(id)+'"')}</div>`;
 const anchor=title==='Review session'?m.querySelector('.rating'):m.querySelector('.modal-actions');
 if(anchor)anchor.insertAdjacentHTML('beforebegin',link);
}
window.BloomPlus={decorate,modalHook,onClose(){},canOpen};
function setPeriod(p){
 period=p;document.querySelectorAll('[data-bp-billing]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.bpBilling===p)));
 q('bp-price-number').innerHTML=p==='monthly'?bloomMarkup('Rp12.900 <small>/ month</small>'):bloomMarkup('Rp49.000 <small>/ 6 months</small>');
 q('bp-price-terms').textContent=p==='monthly'?'Monthly plan · Proposed pricing':bloomT('About Rp8.167/month · Six months paid once');
 q('bp-billing-save').textContent=p==='monthly'?bloomT('Save 37% with a semester pass'):bloomT('Save Rp28.400 versus six monthly passes');
}
function pricing(){window.open('/pricing','_blank','noopener');}
function enter(next,tool=''){
 if(modalIsOpen())closeModal();tier=next;screen='workspace';
 if(!sampleContext)startWelcomeDemo();
 setPage('dashboard');window.scrollTo(0,0);
 if(tool==='hub')openTool('hub',topic('md-0')?'md-0':'');else if(tool)openTool(tool);
}
function showStory(i){
 const stories=[['I already use NotebookLM.','“My flashcards are scattered across another app.”','Track topic reviews, deadlines and learning goals in Bloom.','Import your own flashcards into the right topic. Practice them when your Bloom review is due, then record understanding.','hub','Try Study Hub'],['I want to practice before a quiz.','“I don’t know which decks belong to this exam.”','Select exactly which topics an assessment covers, and follow its preparation schedule.','Practice imported cards from the mapped exam topics in one session. Revisit missed cards and see coverage.','exams','Try assessment practice'],['I keep forgetting to open my planner.','“I live in Google Calendar.”','See the complete study calendar and download a calendar file.','Preview a connected calendar, see date changes, and set contextual smart reminders.','calendar','Try calendar connection']];
 const s=stories[i];if(!s)return;document.querySelectorAll('[data-bp-story]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.bpStory)===i)));
 q('bp-story-output').innerHTML=bloomHTML`<div class="bp-story"><div><h3>${s[0]}</h3><p>${s[1]}</p><button class="btn primary" data-bp-feature="${s[4]}">${s[5]}</button></div><div><div class="bp-story-plan"><b>Bloom Free</b><p>${s[2]}</p></div><div class="bp-story-plan plus"><b>Bloom Plus</b><p>${s[3]}</p></div></div></div>`;
}
const compare=[['Your existing study space',[['Unlimited courses, topics and assessments',true],['Adaptive reviews and exam preparation',true],['Calendar filters, daily limits and automatic rescheduling',true],['Weighted scores, GPA, cumulative GPA and targets',true],['Botanical garden and learning history',true]]],['Integrated study',[['Search across courses; link materials to multiple topics',false],['Topic-linked files, notes and resource links',false],['Editable mind maps and active recall',false],['Manual flashcards and CSV import',false],['Native quizzes, JSON/CSV import and missed-question practice',false],['Assessment-linked flashcard and quiz practice',false],['Google Drive and Forms import (demo)',false]]],['Calendar & reminders',[['One-off .ics calendar export (preview addition)',true],['Basic reminder preferences (preview addition)',true],['Connected calendar with change tracking (demo)',false],['Smart reminders, email / calendar delivery and quiet hours (demo)',false]]]];
if(storageBeta){
 // Capture clicks before the Plus handlers to prevent overlapping async mutations or demo actions.
 document.addEventListener('click',ev=>{
  const el=ev.target.closest('[data-beta-control]');
  if(el){ev.preventDefault();const action=el.dataset.betaControl;if(action==='save')betaSave();else if(action==='backup')betaBackup();else if(action==='backup-expired'){const pending=[...betaSessions.values()].filter(s=>s.account===storageScope&&betaDirty(s));if(pending.length)saveDownload(new Blob([JSON.stringify(pending.map(s=>({semester:s.semester,document:JSON.parse(betaSnapshot(s))})),null,2)],{type:'application/json'}),'bloom-unsaved-library-backup.json');}else if(action==='reload'){if(betaCurrent?.busy||betaCurrent?.saving)return;if(betaDirty(betaCurrent)&&!confirm('Reload the saved library? Unsaved changes will be discarded. Back up metadata first if needed.'))return;betaSessions.delete(betaKey());betaCurrent=null;closeModal();render()}else if(action==='retry'){if(betaCurrent?.loading)return;betaSessions.delete(betaKey());betaCurrent=null;render()}return}
  const s=betaCurrent,b=ev.target.closest('[data-v4-action],[data-v5-action],[data-v6-action],[data-v8-action]');
  if(!b||!betaReady())return;
  if(s.busy||['pricing','switch','sync-connect','sync-now','forms-connect','forms-disconnect','forms-preview','drive-import','html-sample'].some(a=>Object.values(b.dataset).includes(a))){
   ev.preventDefault();ev.stopImmediatePropagation();notify(s.busy?'Wait for the storage operation to finish.':'This integration is not active in storage beta.');return;
  }
  setTimeout(()=>betaQueue(s),0);
 },true);
 window.addEventListener('beforeunload',ev=>{if([...betaSessions.values()].some(s=>s.busy||s.saving||betaDirty(s))){ev.preventDefault();ev.returnValue=''}});
 window.BloomPlus.storageBeta=true;
 window.BloomPlus.canLeave=()=>![...betaSessions.values()].some(s=>s.account===storageScope&&(s.busy||s.saving||betaDirty(s)));
 window.BloomPlus.refreshStorage=()=>{if((betaCurrent?.key||'')!==betaKey())render()};
}

document.addEventListener('click',ev=>{if(!eligible())return;
 const b=ev.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.bpBilling)setPeriod(d.bpBilling);else if(d.bpStory!==undefined)showStory(Number(d.bpStory));else if(d.bpEnter)enter(d.bpEnter);else if('bpGuideStart' in d)enter('plus','hub');else if(d.bpFeature)enter('plus',d.bpFeature);else if('bpPricing' in d)pricing();
 else if(d.v4Action){ev.preventDefault();const a=d.v4Action;
  if(a==='open')openTool(d.v4Tool,d.v4Id);
  else if(a==='pricing')pricing();
  else if(a==='switch'){if(modalIsOpen())closeModal();tier=tier==='free'?'plus':'free';render();notify('Bloom '+(tier==='plus'?'Plus':'Free')+' preview active.');}
  else if(a==='try-plus'){tier='plus';render();openTool(d.v4Tool,d.v4Id);}
  else if(a==='hub')hub();
  else if(a==='topic')hub(d.v4Id);
  else if(a==='page'){closeModal();setPage(d.v4Page);}
  else if(a==='materials')materials();
  else if(a==='save-note'){topicData().note=q('v4-note').value;notify(storageBeta?'Notes updated. Saving to your account…':'Notes saved in the preview.');}
  else if(a==='add-link')addLink();
  else if(a==='remove-link'){const t=topicData();t.note=q('v4-note').value;t.links=t.links.filter(x=>x.id!==d.v4Id);materials();}
  else if(a==='deck')deck();
  else if(a==='add-card')cardForm();
  else if(a==='edit-card')cardForm(d.v4Id);
  else if(a==='save-card')saveCard();
  else if(a==='delete-card')deleteCard(d.v4Id);
  else if(a==='import')importForm();
  else if(a==='sample-csv'){q('v4-csv').value=demoCSV;previewImport();}
  else if(a==='parse')previewImport();
  else if(a==='commit-import')commitImport();
  else if(a==='exams')exams();
  else if(a==='practice')startSession('practice');
  else if(a==='retry')startSession('retry');
  else if(a==='retry-topic'){topicId=d.v4Id;startSession('retry');}
  else if(a==='exam-practice'){const e=state.exams.find(x=>x.id===examId);if(e)startSession('exam',examTopics(e).map(t=>t.id));}
  else if(a==='flip'&&session){session.flipped=true;practice();}
  else if(a==='answer-got')answer('got');
  else if(a==='answer-missed')answer('missed');
  else if(a==='end-session')finishSession();
  else if(a==='rate-review'){const t=topic(d.v4Id);if(t&&scheduled(t)===today){reviewTopic(t.id)}else hub(d.v4Id);}
  else if(a==='activity')activity();
  else if(a==='session-summary'){const s=data().sessions.find(s=>s.id===d.v4Id);if(s)sessionSummary(s);}
  else if(a==='calendar-export')calendarExport();
  else if(a==='sync-refresh'){calendarPrefs();calendarSync();}
  else if(a==='sync-connect'){const c=calendarPrefs();c.connected=true;c.mirror=[];c.last=null;calendarSync();}
  else if(a==='sync-disconnect'){const c=calendarPrefs();c.connected=false;c.mirror=[];c.last=null;calendarSync();}
  else if(a==='sync-now'){const c=calendarPrefs();if(!c.connected)return;c.mirror=calendarEntries(c.days,c.types);c.last=new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'});calendarSync();notify('Demo calendar updated. No information was sent to Google.');}
  else if(a==='reminders')reminderForm();
  else if(a==='rem-preview'||a==='rem-save'){const r=readReminderForm();if(r){if(a==='rem-save'){data().rem=r;notify('Preferences saved in this preview.');}renderReminders(r)}}
  else if(a==='rem-action'){if(d.v4RemAction==='page'){closeModal();setPage(d.v4Page)}else if(d.v4RemAction==='topic')hub(d.v4Id);else if(d.v4RemAction==='activity')activity();}
 }
},true);
document.addEventListener('change',async ev=>{if(!eligible())return;
 const el=ev.target;
 if(el.id==='v4-course'){const t=state.topics.find(t=>t.course===el.value);if(t)hub(t.id);else{notify('Add topics to this course first.');hub();}}
 else if(el.id==='v4-topic')hub(el.value);
 else if(el.id==='v4-exam'){examId=el.value;exams()}
 else if(el.id==='v4-file'){
  const f=el.files?.[0];if(!f)return;const owner=state,tid=topicId;
  try{if(f.size>2e6)throw Error('Choose a CSV or TSV smaller than 2 MB.');const text=await f.text();if(owner===state&&tid===topicId&&active==='import'&&q('v4-csv')){q('v4-csv').value=text;previewImport()}}
  catch(e){if(q('v4-import-result'))q('v4-import-result').innerHTML=empty(e.message);}
 }
});
document.addEventListener('input',ev=>{if(!eligible())return;if(ev.target.id==='v4-csv'){draftImport=null;const r=q('v4-import-result');if(r)r.innerHTML='';}});
// Study Library — local-only interactive prototype.
const b5=(label,action,cls='',attrs='')=>'<button type="button" class="btn '+cls+'" data-v5-action="'+action+'" '+attrs+'>'+bloomT(label)+'</button>';
const attr5=(id)=>'data-v5-id="'+h(id)+'"';
const back5=()=>b5('Back to Study Library','library');
let libFilter='all',libCourse='all',libSearch='',mapRecall=false,mapHidden=new Set(),mapCollapsed=new Set(),mapEdit='',quizEdit='',quizDraft=null,attempt=null,driveChoice='0';
const mkNode=(title,children=[])=>({id:uid(),title,children});
const mkQ=(question,choices,answer,explanation='')=>({id:uid(),question,choices,answer,explanation});
function v5store(){
 const d=data();
 if(!d.library){
  d.library={topics:{},results:[]};
  if(sampleContext){
   const r=v5topic('md-0',d.library);
   r.files.push({id:uid(),name:'Modular arithmetic — quick notes.txt',file:new Blob(['Modular arithmetic\nCongruence: a ≡ b (mod n) iff n divides a − b.\nAddition and multiplication preserve congruence.\nAn inverse exists iff gcd(a,n)=1.'],{type:'text/plain'}),type:'text/plain',source:'Sample lecture notes'});
   r.files.push({id:uid(),name:'Quick practice — sample.html',file:new Blob([`<!doctype html><html><meta charset="utf-8"><style>body{font:16px system-ui,sans-serif;background:#f7f5eb;color:#365a43;padding:22px}button{padding:10px 15px;margin:4px;border:1px solid #aabca4;border-radius:9px;background:#edf1e4;color:#365a43;cursor:pointer}h2{margin-top:0}</style><h2>Modular arithmetic</h2><p>What is 23 mod 5?</p><button onclick="document.getElementById('r').textContent='Try again.'">2</button><button onclick="document.getElementById('r').textContent='Correct! 23 = 4 × 5 + 3.'">3</button><button onclick="document.getElementById('r').textContent='Try again.'">4</button><p id="r" role="status"></p>`],{type:'text/html'}),type:'text/html',source:'Sample interactive HTML quiz'});
   r.maps.push({id:uid(),root:mkNode('Modular arithmetic',[mkNode('Congruence',[mkNode('n divides a − b'),mkNode('Same remainder modulo n')]),mkNode('Operations',[mkNode('Addition'),mkNode('Multiplication'),mkNode('Modular exponentiation')]),mkNode('Multiplicative inverse',[mkNode('gcd(a,n) = 1'),mkNode('Extended Euclidean algorithm')])])});
   r.questions.push(mkQ('What is 17 mod 5?',['1','2','3','4'],'2','17 = 3 × 5 + 2.'),mkQ('When does a have an inverse modulo n?',['a is even','gcd(a,n) = 1','a > n','n is even'],'gcd(a,n) = 1','An inverse exists precisely when a and n are coprime.'),mkQ('Find the inverse of 3 modulo 7.',[],'5','3 × 5 = 15, which is 1 modulo 7.'));
   const r2=v5topic('md-1',d.library);r2.questions.push(mkQ('Convert binary 1011 to decimal.',[],'11','8 + 2 + 1 = 11.'),mkQ('Find 2⁵ mod 7.',['2','3','4','6'],'4','32 = 4 × 7 + 4.'));
   const r3=v5topic('ddp-0',d.library);r3.questions.push(mkQ('What describes a class?',['A blueprint for objects','One instance','A compiler','An output file'],'A blueprint for objects','Classes define state and behavior.'),mkQ('Which concept controls access to internal state?',['Inheritance','Encapsulation','Recursion','Iteration'],'Encapsulation','Encapsulation manages access to internal details.'));
   const r4=v5topic('ddp-1',d.library);r4.questions.push(mkQ('A subclass supplies its own inherited method implementation. This is called…',['Overloading','Overriding','Instantiation','Casting'],'Overriding','Overriding changes the inherited instance method implementation.'));
  }
 }
 return d.library;
}
function v5topic(id=topicId,store=v5store()){return store.topics[id]??(store.topics[id]={files:[],maps:[],questions:[]})}
function chooseLibrary(id=''){topicId=chosenTopic(id); if(topic())libCourse=topic().course;}
function libOpen(id=''){closeModal();chooseLibrary(id);setPage('library');}
function v5context(t){return '<div class="v5-topic-context"><span class="v5-dot" style="background:'+h(course(t.course).color)+'"></span><b>'+h(course(t.course).code)+'</b><span>'+h(t.title)+'</span><small>'+h(nextLabel(t))+'</small></div>';}
function libCounts(t){const d=topicData(t.id),v=v5topic(t.id);return [v.files.length+d.links.length+Number(!!d.note),v.maps.length,d.cards.length,v.questions.length]}
function libraryPage(){
 const r=q('view'); if(tier!=='plus'){r.innerHTML=bloomMarkup('<div class="heading"><div><h1>Study Library</h1><p>Keep resources and practice connected to your courses.</p></div></div><section class="panel v5-locked"><img src="')+PREVIEW_ASSETS['owl-study.png']+bloomMarkup('" alt="" width="86"><h2>Give your study materials a home.</h2><p>Organize files, mind maps, flashcards and quizzes by topic with Bloom Plus. All of your existing Free study features remain available.</p>')+button('Try Plus','switch','primary')+'</section>';return;}
 if(!topic())chooseLibrary();
 const t=topic(); if(!t){r.innerHTML=bloomMarkup('<div class="heading"><h1>Study Library</h1></div><section class="panel">')+empty('Add a course and topic to start your library.')+button('Open Courses','page','primary','data-v4-page="courses"')+'</section>';return;}
 const c=course(t.course),d=topicData(),v=v5topic(),ct=libCounts(t),ts=state.topics.filter(x=>x.course===c.id),last=v5store().results.filter(a=>a.entries.length&&a.entries.every(x=>x.tid===t.id)).at(-1);
 const filters=[['all','All materials'],['files','Files & links'],['maps','Mind maps'],['cards','Flashcards'],['quiz','Quizzes']];
 const match=(x)=>String(x).toLowerCase().includes(libSearch.toLowerCase());
 const row=(icon,title,sub,actions)=>'<div class="v5-resource"><div class="v5-res-icon">'+icon+'</div><div class="v5-resource-copy"><b>'+h(title)+'</b><small>'+h(sub)+'</small></div><div class="v5-resource-actions">'+actions+'</div></div>';
 const show=(type)=>libFilter==='all'||libFilter===type;
 let rows='';
 if(show('files')){
  if(d.note&&match('Study notes'))rows+=row('N','Study notes','Your notes · '+d.note.length+' characters',b5('Open','notes'));
  for(const f of v.files)if(match(f.name))rows+=row(/\.html?$/i.test(f.name)?'Q':'F',f.name,f.source+' · '+size5(f.file.size),b5('Open','file','',attr5(f.id)));
  for(const l of d.links)if(match(l.label))rows+=row('↗',l.label,'External link','<a class="btn" href="'+h(l.url)+bloomMarkup('" target="_blank" rel="noopener noreferrer">Open</a>')+b5('Remove','remove-link','',attr5(l.id)));
 }
 if(show('maps'))for(const m of v.maps)if(match(m.root.title))rows+=row('M',m.root.title,nodeList(m.root).length+' nodes · Mind map',b5('Open map','map','',attr5(m.id)));
 if(show('cards')&&match('Flashcards '+t.title))rows+=row('C','Flashcard deck',d.cards.length+' cards · '+countMissed(t.id)+' to revisit',b5('Manage','deck')+(d.cards.length?b5('Practice','practice','primary'):''));
 if(show('quiz')&&match('Quiz '+t.title))rows+=row('Q','Topic quiz',v.questions.length+' questions'+(last?' · Latest result '+last.correct+'/'+last.entries.length:''),b5('Manage','quiz')+(v.questions.length?b5('Start quiz','start-quiz','primary'):''));
 r.innerHTML=bloomMarkup('<div class="heading v5-head"><div><h1>Study Library</h1><p>Everything you study, in the right place.</p></div>')+b5('+ Add material','add','primary')+bloomMarkup('</div><section class="panel v5-library"><div class="v5-selects"><div class="field"><label for="v5-lib-course">Course</label><select id="v5-lib-course">')+options(state.courses,c.id,x=>x.code+' · '+x.name)+bloomMarkup('</select></div><div class="field"><label for="v5-lib-topic">Topic</label><select id="v5-lib-topic">')+options(ts,t.id,x=>x.title)+'</select></div></div>'+v5context(t)+'<div class="v5-summary"><div><b>'+ct[0]+bloomMarkup('</b><small>Files & notes</small></div><div><b>')+ct[1]+bloomMarkup('</b><small>Mind maps</small></div><div><b>')+ct[2]+bloomMarkup('</b><small>Flashcards</small></div><div><b>')+ct[3]+bloomMarkup('</b><small>Quiz questions</small></div></div><div class="v5-filterbar"><div class="v5-tabs" role="group" aria-label="Material types">')+filters.map(([id,label])=>b5(label,'filter',libFilter===id?'active':'',attr5(id)+' aria-pressed="'+(libFilter===id)+'"')).join('')+bloomMarkup('</div><input type="search" id="v5-lib-search" placeholder="Search materials" aria-label="Search materials" value="')+h(libSearch)+'"></div><div id="v5-resources" class="v5-resources">'+(rows||empty('Nothing here yet. Add a material or choose another topic.'))+bloomMarkup('</div></section><section class="panel v5-study-next"><div><h2>Ready to review?</h2><p>Recall first, practice, then use Bloom’s usual review rating.</p></div><div class="bp-actions">')+b5('Study this topic','hub','primary')+b5('Practice history','activity')+bloomMarkup('</div></section><p class="v5-muted">Preview data stays in this tab. Uploaded files are not sent to a server; they will reset when you reload.</p>');
}
function size5(n){return n<1024? n+' B':n<1048576?(n/1024).toFixed(1)+' KB':(n/1048576).toFixed(1)+' MB'}
function addMaterial(){
 active='v5-add';panel('Add study material',h(topic().title)+' · Choose an existing resource or create something here.', bloomMarkup('<div class="v6-destination v8-material-destination"><div><small>Original topic</small><b>')+h(course(topic().course).code+' · '+topic().title)+'</b></div>'+b8('Change','destination')+'</div><div class="v5-add-grid">'+[['file-upload','Upload a file','PDF, slides, images, documents or HTML quiz'],['link-add','Save a link','NotebookLM, Drive, Anki, Gizmo or other tools'],['notes','Study notes','Write or paste your notes'],['map-new','Mind map','Create a map or import structured JSON'],['deck','Flashcards','Create your own or import CSV / TSV'],['quiz-import','Quiz','Google Forms, HTML, CSV / JSON or create manually'],...(!storageBeta?[['drive','Google Drive (demo)','Try choosing a sample file']]:[])].map(([a,t,s])=>'<button class="v5-add-option" data-v5-action="'+a+'"><b>'+t+'</b><small>'+s+'</small><span>→</span></button>').join('')+bloomMarkup('</div><p class="bp-note">After saving, click the material’s linked-topics label to connect it to other topics or the entire course. No AI or live account connection is used.</p><div class="bp-actions">')+back5()+'</div>');
}
function addLink5(category='files'){active='v5-link';panel('Save a resource link',h(topic().title),bloomMarkup('<div class="field"><label for="v5-link-name">Resource name</label><input id="v5-link-name" placeholder="e.g. NotebookLM mind map"></div><div class="field"><label for="v5-link-url">Link</label><input id="v5-link-url" type="url" placeholder="https://…"></div><div class="field"><label for="v8-link-category">Material type</label><select id="v8-link-category">')+Object.entries({files:'Files & links',maps:'Mind map',cards:'Flashcards',quiz:'Quiz'}).map(([k,label])=>'<option value="'+k+'" '+(category===k?'selected':'')+'>'+label+'</option>').join('')+bloomMarkup('</select></div><p class="bp-note">Bloom opens the original resource. Access stays controlled by the original service; a private notebook still requires your account.</p><p class="v5-error" id="v5-status" role="status"></p><div class="bp-actions">')+b5('Save link','link-save','primary')+b5('Cancel','add')+'</div>');}
function upload5(category='files'){active='v5-upload';panel('Upload a material',h(topic().title)+' · Save a file inside this topic.', bloomMarkup('<div class="v4-import-drop"><label for="v5-file-input"><b>Choose file(s)</b><small>Up to 20 MB per file, 60 MB per ')+(storageBeta?'account':'preview workspace')+bloomMarkup('.</small></label><input type="file" id="v5-file-input" multiple></div><div class="field"><label for="v8-upload-category">Material type</label><select id="v8-upload-category">')+Object.entries({files:'Files & notes',maps:'Mind map screenshot / file',cards:'Flashcard file',quiz:'Quiz file'}).map(([k,label])=>'<option value="'+k+'" '+(category===k?'selected':'')+'>'+label+'</option>').join('')+bloomMarkup('</select><small class="v6-field-note">HTML quizzes are automatically grouped under Quizzes.</small></div><p class="bp-note">Images, text and PDF can be viewed in Bloom; other files can be downloaded. Interactive HTML quizzes use an isolated preview with external resource requests restricted. Only open quizzes from a trusted source.</p><p id="v5-status" class="v5-error" role="status"></p><div class="bp-actions">')+b5('Save files','file-save','primary')+b5('Cancel','add')+'</div>')}
function addFiles5(files,source='Uploaded',category='files'){
 if(storageBeta)return betaUpload(files,category);
 const store=v5store(),v=v5topic(),total=Object.values(store.topics).flatMap(x=>x.files).reduce((n,x)=>n+x.file.size,0);
 if(!files.length)throw Error('Choose at least one file.');
 if(files.some(f=>f.size>20*1048576))throw Error('A file is larger than 20 MB.');
 if(total+files.reduce((n,f)=>n+f.size,0)>60*1048576)throw Error('This preview has a 60 MB storage limit.');
 files.forEach(f=>v.files.push({id:uid(),name:f.name||'Study material',file:f,type:f.type,source,category}));
}
function saveDownload(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500)}
let resourceURL=null;
async function showFile5(id){
 const t=topic(),f=v5topic().files.find(x=>x.id===id);if(!f)return;
 const account=betaCurrent,owner=state,tid=topicId;
 let blob=f.file;
 if(storageBeta){try{blob=await betaBlob(f)}catch(e){notify(e.message);return}if(!betaLive(account)||state!==owner||topicId!==tid)return}
 active='v5-file';if(resourceURL)URL.revokeObjectURL(resourceURL);resourceURL=URL.createObjectURL(blob);
 const html=/\.html?$/i.test(f.name),img=/^image\/(png|jpeg|gif|webp|bmp|avif)$/.test(f.type),pdf=f.type==='application/pdf',txt=/\.(txt|md|csv|tsv|json)$/i.test(f.name)||f.type==='text/plain';
 const url=resourceURL;
 panel('Study material',h(t.title),'<h3 class="v5-filename">'+h(f.name)+'</h3><p class="bp-note">'+h(f.source)+' · '+size5(f.file.size)+'</p><div id="v5-file-view" class="v5-file-view">'+(img?'<img src="'+url+'" alt="'+h(f.name)+'">':pdf?bloomMarkup('<iframe title="PDF preview" sandbox src="')+url+'"></iframe>':html||txt?'Loading…':empty('Download this file to open it in a compatible application.'))+'</div>'+(html?bloomMarkup('<p class="bp-note">HTML runs in an isolated frame with external resource requests restricted. Only open trusted files. Bloom cannot read its score automatically.</p><div class="v5-selects"><div class="field"><label for="v5-external-score">Score (optional)</label><input id="v5-external-score" type="number" min="0" max="100" placeholder="0–100"></div><div class="field"><label for="v5-external-note">What to revisit</label><input id="v5-external-note" placeholder="e.g. inverses"></div></div>')+b5('Record result','file-result','',attr5(id)):'')+'<div class="bp-actions">'+b5('Download','download','primary',attr5(id))+b5('Remove file','file-delete','',attr5(id))+back5()+'</div>');
 if(html||txt){try{const s=await blob.text();if(!canOpen()||active!=='v5-file'||resourceURL!==url||!q('v5-file-view'))return;const view=q('v5-file-view');if(html){const frame=document.createElement('iframe');frame.title='Isolated HTML quiz';frame.setAttribute('sandbox','allow-scripts');frame.setAttribute('referrerpolicy','no-referrer');frame.srcdoc='<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;; script-src &apos;unsafe-inline&apos;; style-src &apos;unsafe-inline&apos;; img-src data: blob:; form-action &apos;none&apos;; base-uri &apos;none&apos;; connect-src &apos;none&apos;; frame-src &apos;none&apos;; object-src &apos;none&apos;">'+s;view.replaceChildren(frame)}else{const pre=document.createElement('pre');pre.textContent=s.slice(0,100000);view.replaceChildren(pre)}}catch{if(q('v5-file-view'))q('v5-file-view').textContent='Preview unavailable. Download the original file.'}}
}
function drive5(){
 if(storageBeta)return addLink5();
 active='v5-drive';panel('Import from Google Drive', 'Demo only · No Google account is connected.', bloomMarkup('<div class="bp-result"><b>Choose a sample file</b><p>This demonstrates how a future Google Picker connection could work. Your real Drive is not accessed.</p></div><div class="v5-drive-options">')+[['0','Week 1 lecture notes.txt','Text document'],['1','Concept review checklist.txt','Study checklist'],['2','Practice questions.csv','Question bank file']].map(([i,n,s])=>'<label class="v5-drive-option"><input type="radio" name="drive-demo" value="'+i+'" '+(i===driveChoice?'checked':'')+'><span><b>'+n+'</b><small>'+s+'</small></span></label>').join('')+'</div><div class="bp-actions">'+b5('Import selected sample','drive-import','primary')+b5('Save a real Drive link instead','link-add')+b5('Cancel','add')+'</div>');
}
function nodeList(n,parent=null,depth=0){return [{n,parent,depth},...n.children.flatMap(c=>nodeList(c,n,depth+1))]}
let mapId='';
function mapCurrent(){return v5topic().maps.find(x=>x.id===mapId)}
function mapNew(){active='v5-map-new';panel('Create a mind map',h(topic().title)+' · Organize the ideas and connections you want to recall.',bloomMarkup('<div class="field"><label for="v5-map-title">Central topic</label><input id="v5-map-title" maxlength="180" value="')+h(topic().title)+'"></div><div class="bp-actions">'+b5('Create blank map','map-create','primary')+b5('Import JSON','map-import')+b5('Save a mind map screenshot','file-upload','','data-v8-material-type="maps"')+bloomMarkup('</div><details><summary>Already use NotebookLM?</summary><p>Save a notebook link or screenshot if no structured export is available. For an editable map in Bloom, create the branches here or bring JSON from a tool that can produce it. No direct NotebookLM integration is used.</p>')+b5('Save original link','link-add','','data-v8-material-type="maps"')+'</details><div class="bp-actions">'+back5()+'</div>')}
function mapView(id=''){
 const m=v5topic().maps.find(x=>x.id===(id||mapId));if(!m)return mapNew();mapId=m.id;active='v5-map';
 const branch=(n,depth=0)=>{const hidden=mapRecall&&depth>0&&!n.children.length&&!mapHidden.has(n.id),fold=mapCollapsed.has(n.id);return '<div class="v5-map-branch"><div class="v5-map-node '+(depth===0?'root':'')+'">'+(n.children.length?b5(fold?'＋':'−','map-fold','v5-map-fold',attr5(n.id)+' aria-label="'+(fold?'Expand':'Collapse')+' branch"'):'')+'<span>'+ (hidden?b5('Reveal idea','map-reveal','v5-reveal',attr5(n.id)):h(n.title))+'</span>'+(!mapRecall?b5('Edit','map-node','v5-node-edit',attr5(n.id)):'')+'</div>'+(!fold&&n.children.length?'<div class="v5-map-children">'+n.children.map(c=>branch(c,depth+1)).join('')+'</div>':'')+'</div>'};
 panel('Mind map',h(topic().title)+' · Follow connections, then hide the details to test recall.','<div class="v5-map-top"><div class="v5-tabs">'+b5('Explore','map-mode',!mapRecall?'active':'',attr5('explore'))+b5('Active recall','map-mode',mapRecall?'active':'',attr5('recall'))+'</div>'+(!mapRecall?b5('+ Add branch','map-add','primary'):b5('Hide all answers','map-hide'))+'</div><div class="v5-map-canvas">'+branch(m.root)+'</div><p class="bp-note">'+(mapRecall?'Say what each branch contains before revealing the ideas.':'Expand or collapse branches, and edit any node to make your own connections.')+bloomMarkup('</p><details><summary>Manage map</summary><div class="bp-actions">')+b5('Export JSON','map-export')+b5('Import another map','map-import')+b5('Delete map','map-delete')+'</div></details><div class="bp-actions">'+back5()+'</div>');
}
function nodeForm(id=''){
 const m=mapCurrent();if(!m)return;const n=nodeList(m.root).find(x=>x.n.id===id);mapEdit=id;active='v5-node';
 panel(n?'Edit map node':'Add a branch',h(m.root.title),bloomMarkup('<div class="field"><label for="v5-node-title">Idea</label><input id="v5-node-title" maxlength="180" value="')+h(n?.n.title||'')+'"></div>'+(!n?bloomMarkup('<div class="field"><label for="v5-node-parent">Connect to</label><select id="v5-node-parent">')+nodeList(m.root).filter(x=>x.depth<7).map(x=>'<option value="'+h(x.n.id)+'">'+h('— '.repeat(x.depth)+x.n.title)+'</option>').join('')+'</select></div>':'')+'<div class="bp-actions">'+b5('Save','map-node-save','primary')+(n?.parent?b5('Delete branch','map-node-delete'):'')+b5('Cancel','map-back')+'</div><p id="v5-status" class="v5-error"></p>');
}
const sampleMap={title:'Information systems',children:[{title:'Components',children:[{title:'People'},{title:'Processes'},{title:'Data'},{title:'Technology'}]},{title:'Purpose',children:[{title:'Operations'},{title:'Decision support'}]}]};
const mapPrompt='Create a concise mind map from the material I provide. Return only JSON with the structure {"title":"Central idea","children":[{"title":"Branch","children":[{"title":"Detail"}]}]}. Use short meaningful labels, accurate relationships, and no Markdown fences. Do not invent facts.';
function mapImport(){active='v5-map-import';panel('Import a mind map','Paste structured JSON or choose a file. This creates a new editable map.', bloomMarkup('<div class="field"><label for="v5-map-json">Map JSON</label><textarea id="v5-map-json" rows="7" placeholder="{ ... }"></textarea></div><input type="file" id="v5-map-file" accept=".json,application/json"><div class="bp-actions">')+b5('Try sample JSON','map-sample')+b5('Import map','map-import-save','primary')+bloomMarkup('</div><details><summary>Generate the structure in another tool</summary><p>Use this prompt in an AI tool you already have, then paste the result into Bloom. Bloom does not call an AI service.</p><textarea readonly id="v5-map-prompt" rows="5">')+h(mapPrompt)+'</textarea>'+b5('Copy prompt','copy','',attr5('v5-map-prompt'))+'</details><p id="v5-status" class="v5-error"></p><div class="bp-actions">'+back5()+'</div>');}
function parseMap(raw){const obj=JSON.parse(raw);let count=0;function walk(x,depth){if(!x||typeof x.title!=='string'||!x.title.trim()||x.title.length>180||depth>7||++count>150||x.children!==undefined&&!Array.isArray(x.children))throw Error('Use valid titled nodes, with at most 150 nodes and 8 levels.');return mkNode(x.title.trim(),(x.children||[]).map(n=>walk(n,depth+1)))}return walk(obj,0)}
function quizBank(){
 active='v5-quiz';quizDraft=null;const v=v5topic(),t=topic(),last=v5store().results.filter(a=>a.entries.length&&a.entries.every(x=>x.tid===t.id)).at(-1);
 panel('Topic quiz',h(t.title)+' · Build a question bank once, then practise without looking at your notes.', '<div class="bp-metrics"><div><b>'+v.questions.length+bloomMarkup('</b><small>Questions</small></div><div><b>')+ (last?Math.round(last.correct/last.entries.length*100)+'%':'—')+bloomMarkup('</b><small>Latest native quiz</small></div></div><div class="bp-actions">')+(v.questions.length?b5('Start quiz','start-quiz','primary'):'')+b5('+ Add question','quiz-new')+b5('Import questions','quiz-import')+'</div><div class="v4-deck-list">'+(v.questions.map((x,i)=>'<details><summary>'+h((i+1)+'. '+x.question)+' <small>'+(x.choices.length?'Multiple choice':'Short answer')+bloomMarkup('</small></summary><p><b>Answer:</b> ')+h(x.answer)+'</p><p>'+h(x.explanation)+'</p><div class="bp-actions">'+b5('Edit','quiz-edit','',attr5(x.id))+b5('Delete','quiz-delete','',attr5(x.id))+'</div></details>').join('')||empty('Create questions or import a question bank.'))+bloomMarkup('</div><details><summary>Already have a quiz in another tool?</summary><p>Save a Google Forms quiz link, upload your self-contained HTML quiz, or import your own question bank using JSON.</p><div class="bp-actions">')+b5('Google Forms import demo','forms')+b5('Upload HTML quiz','file-upload')+b5('Save quiz link','link-add')+'</div></details><div class="bp-actions">'+back5()+'</div>');
}
function quizForm(id='',kind='mcq'){
 const x=v5topic().questions.find(x=>x.id===id);quizEdit=id;active='v5-quiz-form';if(x)kind=x.choices.length?'mcq':'short';
 panel(x?'Edit question':'Add a question',h(topic().title),bloomMarkup('<div class="field"><label for="v5-qtype">Question type</label><select id="v5-qtype"><option value="mcq" ')+(kind==='mcq'?'selected':'')+bloomMarkup('>Multiple choice</option><option value="short" ')+(kind==='short'?'selected':'')+bloomMarkup('>Short answer</option></select></div><div class="field"><label for="v5-question">Question</label><textarea id="v5-question" rows="3" maxlength="2000">')+h(x?.question||'')+'</textarea></div><div id="v5-choice-fields" '+(kind==='short'?'hidden':'')+'><div class="v5-selects">'+[0,1,2,3].map(i=>'<div class="field"><label for="v5-opt'+i+'">Option '+(i+1)+(i>1?' (optional)':'')+'</label><input id="v5-opt'+i+'" value="'+h(x?.choices[i]||'')+'"></div>').join('')+bloomMarkup('</div></div><div class="field"><label for="v5-answer">Correct answer (exact option text for multiple choice)</label><input id="v5-answer" value="')+h(x?.answer||'')+bloomMarkup('"></div><div class="field"><label for="v5-explain">Explanation (optional)</label><textarea id="v5-explain" rows="3">')+h(x?.explanation||'')+'</textarea></div><p id="v5-status" class="v5-error"></p><div class="bp-actions">'+b5('Save question','quiz-save','primary')+b5('Cancel','quiz')+'</div>');
}
const qSample=[{question:'What is 29 mod 6?',choices:['1','2','3','5'],answer:'5',explanation:'29 = 4 × 6 + 5.'},{question:'What is the gcd of 8 and 12?',choices:[],answer:'4',explanation:'4 divides both numbers.'}];
const qPrompt='Turn the provided material into a quiz. Return a JSON array only, with each object containing question, choices (2–4 strings, or [] for short answer), answer (exact correct option text or a short canonical answer), and explanation. Use clear questions with unambiguous answers; do not invent facts.';
function quizImport(){active='v5-quiz-import';quizDraft=null;panel('Import quiz questions','Preview your question bank before adding it to '+h(topic().title)+'.',bloomMarkup('<div class="field"><label for="v5-quiz-json">JSON or CSV</label><textarea id="v5-quiz-json" rows="7" placeholder="JSON array or CSV with question, option1, option2, option3, option4, answer, explanation"></textarea></div><input type="file" id="v5-quiz-file" accept=".json,.csv,application/json,text/csv"><div class="bp-actions">')+b5('Try sample JSON','quiz-sample')+b5('Preview import','quiz-preview','primary')+bloomMarkup('</div><div id="v5-quiz-preview"></div><details><summary>Create questions using an external tool</summary><textarea id="v5-quiz-prompt" readonly rows="5">')+h(qPrompt)+'</textarea>'+b5('Copy prompt','copy','',attr5('v5-quiz-prompt'))+'</details><div class="bp-actions">'+b5('Google Forms import demo','forms')+b5('Cancel','quiz')+'</div>')}
function csv5(raw){const rows=[];let row=[],cell='',quoted=false;for(let i=0;i<raw.length;i++){const c=raw[i];if(c==='"'){if(quoted&&raw[i+1]==='"'){cell+='"';i++}else quoted=!quoted}else if(!quoted&&c===','){row.push(cell.trim());cell=''}else if(!quoted&&c==='\n'){row.push(cell.trim());if(row.some(Boolean))rows.push(row);row=[];cell=''}else cell+=c}if(quoted)throw Error('Unclosed CSV quote.');row.push(cell.trim());if(row.some(Boolean))rows.push(row);const head=rows.shift()?.map(s=>s.toLowerCase())||[];if(!head.includes('question')||!head.includes('answer'))throw Error('CSV needs question and answer columns.');return rows.map(r=>({question:r[head.indexOf('question')],answer:r[head.indexOf('answer')],choices:[1,2,3,4].map(i=>r[head.indexOf('option'+i)]||'').filter(Boolean),explanation:r[head.indexOf('explanation')]||''}))}
function validateQs(a){if(!Array.isArray(a)||!a.length||a.length>200)throw Error('Import 1–200 questions at a time.');return a.map((x,i)=>{const question=typeof x.question==='string'?x.question.trim():'',answer=typeof x.answer==='string'?x.answer.trim():'',choices=x.choices||[];if(!question||!answer||question.length>2000||answer.length>2000||!Array.isArray(choices)||choices.some(c=>typeof c!=='string'||!c.trim()||c.length>500)||choices.length&&(choices.length<2||choices.length>4||new Set(choices).size!==choices.length||!choices.includes(answer)))throw Error('Question '+(i+1)+' needs a valid answer and either zero or 2–4 distinct choices.');return mkQ(question,choices,answer,String(x.explanation||'').slice(0,3000))})}
function quizPreview(source='File import',list=null){
 try{const raw=q('v5-quiz-json')?.value.trim()||'';const qs=validateQs(list|| (raw.startsWith('[')?JSON.parse(raw):csv5(raw)));if(v5topic().questions.length+qs.length>500)throw Error('Maximum 500 questions per topic.');quizDraft={owner:state,tid:topicId,questions:qs,raw,source};q('v5-quiz-preview').innerHTML='<div class="bp-result"><h3>'+qs.length+' questions ready to import</h3><p>'+h(source)+' · Existing questions are kept.</p></div><div class="bp-list">'+qs.slice(0,5).map(x=>'<div class="bp-row"><div><b>'+h(x.question)+'</b><small>'+h(x.answer)+'</small></div></div>').join('')+'</div>'+b5('Add '+qs.length+' questions','quiz-commit','primary')}catch(e){q('v5-quiz-preview').innerHTML=empty(e.message)}
}
function forms5(){active='v5-forms';quizDraft=null;panel('Google Forms quiz import','Demo only · Preview the import flow without connecting Google.', bloomMarkup('<div class="bp-result"><h3>Sample: Modular arithmetic quiz</h3><p>In a real integration, you would select a form that you own or have permission to read. This example uses bundled sample questions.</p></div><div class="bp-actions">')+b5('Preview sample questions','forms-preview','primary')+b5('Save a real Forms link','link-add')+'</div><div id="v5-quiz-preview"></div><div class="bp-actions">'+b5('Back to quiz','quiz')+'</div>')}
function startQuiz(ids=[topicId],entries=null,title='Topic quiz'){
 const questions=entries||ids.flatMap(id=>v5topic(id).questions.map(q=>({...q,tid:id})));
 if(!questions.length){notify('Add questions to the mapped topics first.');return}
 attempt={owner:state,title,questions:questions.map(x=>({...x,choices:[...x.choices]})),index:0,answer:null,checked:false,entries:[],saved:false};quizStep();
}
function quizStep(){
 if(!attempt||attempt.owner!==state)return;active='v5-attempt';const a=attempt,x=a.questions[a.index],ans=a.answer;
 panel(a.title,'Question '+(a.index+1)+' of '+a.questions.length+' · '+h(topic(x.tid)?.title||''),'<div class="v4-progress"><span style="width:'+((a.index+Number(a.checked))/a.questions.length*100)+'%"></span></div><div class="v5-question"><h3>'+h(x.question)+'</h3>'+(x.choices.length?'<div class="v5-options">'+x.choices.map((c,i)=>'<button class="v5-answer '+(ans===c?'selected':'')+(a.checked&&c===x.answer?' correct':'')+(a.checked&&ans===c&&c!==x.answer?' wrong':'')+'" data-v5-action="quiz-answer" '+attr5(i)+' '+(a.checked?'disabled':'')+'>'+h(c)+'</button>').join('')+'</div>':bloomMarkup('<div class="field"><label for="v5-short-answer">Your answer</label><input id="v5-short-answer" value="')+h(ans||'')+'" '+(a.checked?'disabled':'')+'></div>')+(a.checked?'<div class="bp-result '+(a.entries.at(-1).correct?'':'rose')+'"><b>'+(a.entries.at(-1).correct?'Correct!':'Not quite — '+h(x.answer))+'</b><p>'+h(x.explanation||'Review the correct answer before moving on.')+'</p></div>':'')+'</div><p id="v5-status" class="v5-error"></p><div class="bp-actions">'+(a.checked?b5(a.index+1===a.questions.length?'See results':'Next question','quiz-next','primary'):b5('Check answer','quiz-check','primary'))+b5('Exit quiz','quiz-exit')+'</div>');
}
function quizResults(){active='v5-results';const a=attempt,correct=a.entries.filter(x=>x.correct).length,missed=a.entries.filter(x=>!x.correct);if(!a.saved){v5store().results.push({id:uid(),date:today,title:a.title,entries:a.entries.map(x=>({...x})),correct});a.saved=true}
 panel('Quiz complete','Your practice result — not a grade prediction.', '<div class="v5-score"><img src="'+PREVIEW_ASSETS['owl-complete.png']+bloomMarkup('" alt="" width="80"><div><b>')+Math.round(correct/a.entries.length*100)+'%</b><p>'+correct+' of '+a.entries.length+' correct</p></div></div><h3>'+ (missed.length?'Review your mistakes':'All questions correct!')+'</h3><div class="bp-list">'+missed.map(x=>'<div class="bp-row"><div><b>'+h(x.question)+bloomMarkup('</b><small>Your answer: ')+h(x.given)+' · Correct: '+h(x.answer)+'</small><small>'+h(x.explanation)+'</small></div></div>').join('')+'</div><div class="bp-actions">'+(missed.length?b5('Retry missed questions','quiz-retry','primary'):'')+b5('Study topic','hub')+b5('Practice history','activity')+back5()+bloomMarkup('</div><p class="bp-note">Your usual Bloom review rating remains the final step. Quiz results do not automatically mark a review complete or change your garden.</p>'));
}
function examQuiz5(){const e=state.exams.find(x=>x.id===examId);if(!e)return;const ts=examTopics(e);startQuiz(ts.map(t=>t.id),null,'Exam practice · '+e.name)}
const oldHub5=hub,oldMaterials5=materials,oldExams5=exams,oldDecorate5=decorate,oldHook5=modalHook,oldActivity5=activity,oldOpen5=openTool,oldEnter5=enter,oldShowStory5=showStory;
hub=function(id=''){
 if(tier!=='plus'){offer('hub',id);return}topicId=chosenTopic(id);if(!topicId){oldHub5(id);return}const t=topic(),d=topicData(),v=v5topic(),c=course(t.course);active='hub';
 panel('Study this topic',h(t.title)+' · Choose how you want to review.', bloomMarkup('<div class="v5-selects"><div class="field"><label for="v4-course">Course</label><select id="v4-course">')+options(state.courses,c.id,x=>x.code+' · '+x.name)+bloomMarkup('</select></div><div class="field"><label for="v4-topic">Topic</label><select id="v4-topic">')+options(state.topics.filter(x=>x.course===c.id),t.id,x=>x.title)+'</select></div></div>'+v5context(t)+'<div class="v5-add-grid v7-study-picker">'+[['library','Open topic library','Notes, files and saved links'],['map-first','Recall with a mind map',v.maps.length+' saved mind maps'],['practice-or-deck','Practice flashcards',d.cards.length+' cards · '+countMissed(t.id)+' to revisit'],['start-or-quiz','Take a quiz',v.questions.length+' prepared questions'],['exams','Assessment practice','Practice across the assigned topics']].map(([a,b,s])=>'<button class="v5-add-option" data-v5-action="'+a+'"><b>'+b+'</b><small>'+s+'</small><span>→</span></button>').join('')+'</div><div class="bp-actions">'+b5('Practice history','activity')+(countMissed(t.id)?button('Retry missed cards','retry'):'')+(scheduled(t)===today?button('Return to review','rate-review','primary','data-v4-id="'+h(t.id)+'"'):'')+bloomMarkup('</div><p class="bp-note">Library practice complements Bloom’s original review schedule. Rate your understanding when you finish.</p>'));
}
materials=function(){oldMaterials5();const box=q('modal')?.querySelector('.v4-dialog');if(box)box.insertAdjacentHTML('beforeend','<div class="bp-actions">'+back5()+'</div>')};
exams=function(){oldExams5();const e=state.exams.find(x=>x.id===examId),box=q('modal')?.querySelector('.v4-dialog');if(!e||!box)return;const ts=examTopics(e),n=ts.reduce((sum,t)=>sum+v5topic(t.id).questions.length,0);box.insertAdjacentHTML('afterbegin',bloomMarkup('<div class="v5-exam-card"><div><h3>Exam simulation</h3><p>')+n+' saved quiz questions across '+ts.filter(t=>v5topic(t.id).questions.length).length+' of '+ts.length+' mapped topics. Practise only those topics.</p></div>'+b5('Start exam quiz','exam-quiz','primary',n?'':'disabled')+'</div>')};
activity=function(){oldActivity5();const box=q('modal')?.querySelector('.v4-dialog');if(!box)return;const results=v5store().results;box.insertAdjacentHTML('beforeend',bloomMarkup('<h3>Quiz activity</h3><div class="bp-list">')+(results.length?results.slice().reverse().map(x=>'<div class="bp-row"><div><b>'+h(x.title)+'</b><small>'+h(x.external?x.score+'% · Manually recorded'+(x.note?' · '+x.note:''):x.correct+'/'+x.entries.length+' correct')+'</small></div></div>').join(''):empty('Complete a quiz to see your results here.'))+'</div>')};
decorate=function(){oldDecorate5();const root=q('view');if(!root)return;root.querySelectorAll('.v4-feature').forEach(el=>{const b=el.querySelector('.bp-feature-copy b'),p=el.querySelector('.bp-feature-copy p'),btn=el.querySelector('button');if(!b||!p||!btn)return;if(page==='dashboard'||page==='courses'){b.innerHTML=bloomMarkup('Study Library <span class="bp-plus-tag">Plus</span>');p.textContent='Keep files, mind maps, flashcards and quizzes with your course topics.';btn.textContent='Open Study Library';btn.removeAttribute('data-v4-action');btn.dataset.v5Action='library';}else if(page==='assessments')p.textContent='Practice flashcards or quiz questions from the topics mapped to this assessment.';});};
modalHook=function(title){oldHook5(title);const e=q('modal')?.querySelector('.v4-review-entry');if(e){e.querySelector('b').innerHTML=bloomMarkup('Study Library <span class="bp-plus-tag">Plus</span>');e.querySelector('small').textContent='Open materials, maps, flashcards and quizzes before rating your review.';}};
openTool=function(tool,id=''){if(tool==='library'){if(tier==='free'){offer('hub',id);return}libOpen(id);return}oldOpen5(tool,id)};
enter=function(next,tool=''){if(tool==='hub'||tool==='library'){oldEnter5(next);libCourse='all';libTopic8='all';libFilter='all';libSearch='';libOpen()}else oldEnter5(next,tool)};
showStory=function(i){oldShowStory5(i);if(i===0){q('bp-story-output').innerHTML=bloomMarkup('<div class="bp-story"><div><h3>My study materials are everywhere.</h3><p>“Lecture slides, NotebookLM maps and quizzes are in different tabs.”</p><button class="btn primary" data-bp-feature="library">Try Study Library</button></div><div><div class="bp-story-plan"><b>Bloom Free</b><p>Track reviews, assessments and grades with your full study workspace.</p></div><div class="bp-story-plan plus"><b>Bloom Plus</b><p>Save files and links, create editable mind maps, bring flashcards and quizzes, and practise them inside the topic.</p></div></div></div>')}else if(i===1){q('bp-story-output').querySelector('.bp-story-plan.plus p').textContent='Practise flashcards or take an exam quiz assembled from your mapped topic question banks. See mistakes and retry.'}};
window.BloomPlus.decorate=decorate;window.BloomPlus.modalHook=modalHook;window.BloomPlus.libraryPage=libraryPage;
function status5(message){const el=q('v5-status');if(el)el.textContent=bloomT(message);else notify(message)}
const normalize5=s=>String(s).trim().toLowerCase().replace(/\s+/g,' ');
document.addEventListener('click',async ev=>{if(!eligible())return;
 const b=ev.target.closest('[data-v5-action]');if(!b)return;ev.preventDefault();const a=b.dataset.v5Action,id=b.dataset.v5Id;
 if(a==='library'){libOpen(b.dataset.v4Id||'');return}
 if(tier!=='plus'){offer('hub',topicId);return}
 try{
  if(a==='filter'){libFilter=id;libraryPage()}
  else if(a==='add')addMaterial();
  else if(a==='hub')hub();
  else if(a==='notes')materials();
  else if(a==='link-add')addLink5(b.dataset.v8MaterialType||'files');
  else if(a==='link-save'){const label=q('v5-link-name').value.trim(),url=safeLink(q('v5-link-url').value.trim());if(!label||!url)throw Error('Enter a name and a valid web URL.');const category=q('v8-link-category')?.value||'files',existing=topicData().links.find(x=>x.url===url);if(existing){existing.label=label;existing.category=category}else topicData().links.push({id:uid(),label,url,category});libOpen();notify('Resource saved. Link it to more topics from the library.')}
  else if(a==='remove-link'){if(confirm('Remove this saved link?')){topicData().links=topicData().links.filter(x=>x.id!==id);libraryPage()}}
  else if(a==='file-upload')upload5(b.dataset.v8MaterialType||'files');
  else if(a==='file-save'){const s=betaCurrent;await addFiles5(Array.from(q('v5-file-input').files),'Uploaded',q('v8-upload-category')?.value||'files');if(!storageBeta||betaLive(s)){libOpen();notify('Files saved. Link them to more topics from the library.')}}
  else if(a==='file')showFile5(id);
  else if(a==='file-delete'){if(confirm('Remove this file from all linked topics?')){if(storageBeta){const s=betaCurrent;await betaRemove(id);if(!betaLive(s))return}else v5topic().files=v5topic().files.filter(x=>x.id!==id);libOpen()}}
  else if(a==='download'){const f=v5topic().files.find(x=>x.id===id);if(f)saveDownload(storageBeta?await betaBlob(f):f.file,f.name)}
  else if(a==='file-result'){const raw=q('v5-external-score').value,score=Number(raw),note=q('v5-external-note').value.trim();if(!raw||!Number.isFinite(score)||score<0||score>100)throw Error('Enter a score from 0 to 100.');v5store().results.push({external:true,score,note,title:v5topic().files.find(x=>x.id===id).name,entries:[],date:today});notify('Manual quiz result saved.')}
  else if(a==='drive')drive5();
  else if(a==='drive-import'){const i=Number(document.querySelector('input[name="drive-demo"]:checked')?.value||0);const names=['Week 1 lecture notes.txt','Concept review checklist.txt','Practice questions.csv'];const contents=['Study notes\nReview definitions and examples from class.','Quick review\n1. Recall main concepts\n2. Explain connections\n3. Check examples','question,answer\nWhat is 17 mod 5?,2'];addFiles5([new File([contents[i]],names[i],{type:'text/plain'})],'Sample Drive import');libOpen();notify('Sample Drive file imported.')}
  else if(a==='deck')deck();
  else if(a==='practice')startSession('practice');
  else if(a==='practice-or-deck'){if(deckCards(topicId).length)startSession('practice');else deck()}
  else if(a==='activity')activity();
  else if(a==='exams')exams();
  else if(a==='map-new')mapNew();
  else if(a==='map-first'){const m=v5topic().maps[0];if(m){mapRecall=false;mapCollapsed.clear();mapView(m.id)}else mapNew()}
  else if(a==='map'){mapRecall=false;mapCollapsed.clear();mapHidden.clear();mapView(id)}
  else if(a==='map-create'){const title=q('v5-map-title').value.trim();if(!title)throw Error('Enter a central topic.');const m={id:uid(),root:mkNode(title)};v5topic().maps.push(m);mapRecall=false;mapCollapsed.clear();mapView(m.id)}
  else if(a==='map-mode'){mapRecall=id==='recall';mapHidden.clear();mapCollapsed.clear();mapView()}
  else if(a==='map-fold'){mapCollapsed.has(id)?mapCollapsed.delete(id):mapCollapsed.add(id);mapView()}
  else if(a==='map-reveal'){mapHidden.add(id);mapView()}
  else if(a==='map-hide'){mapHidden.clear();mapView()}
  else if(a==='map-add')nodeForm();
  else if(a==='map-node')nodeForm(id);
  else if(a==='map-back')mapView();
  else if(a==='map-node-save'){const title=q('v5-node-title').value.trim();if(!title)throw Error('Enter an idea.');const m=mapCurrent(),list=nodeList(m.root);if(mapEdit){const n=list.find(x=>x.n.id===mapEdit);n.n.title=title}else{if(list.length>=150)throw Error('Maximum 150 nodes.');list.find(x=>x.n.id===q('v5-node-parent').value).n.children.push(mkNode(title))}mapView()}
  else if(a==='map-node-delete'){const n=nodeList(mapCurrent().root).find(x=>x.n.id===mapEdit);if(n?.parent&&confirm('Delete this branch and its children?')){n.parent.children=n.parent.children.filter(x=>x.id!==mapEdit);mapView()}}
  else if(a==='map-delete'){if(confirm('Delete this mind map from all linked topics?')){v5topic().maps=v5topic().maps.filter(x=>x.id!==mapId);libOpen()}}
  else if(a==='map-export'){const walk=n=>({title:n.title,children:n.children.map(walk)});saveDownload(new Blob([JSON.stringify(walk(mapCurrent().root),null,2)],{type:'application/json'}),'bloom-mind-map.json')}
  else if(a==='map-import')mapImport();
  else if(a==='map-sample')q('v5-map-json').value=JSON.stringify(sampleMap,null,2);
  else if(a==='map-import-save'){const root=parseMap(q('v5-map-json').value);const m={id:uid(),root};v5topic().maps.push(m);mapRecall=false;mapCollapsed.clear();mapView(m.id)}
  else if(a==='quiz')quizBank();
  else if(a==='quiz-new')quizForm();
  else if(a==='quiz-edit')quizForm(id);
  else if(a==='quiz-delete'){if(confirm('Delete this question?')){v5topic().questions=v5topic().questions.filter(x=>x.id!==id);quizBank()}}
  else if(a==='quiz-save'){const choices=q('v5-qtype').value==='mcq'?[0,1,2,3].map(i=>q('v5-opt'+i).value.trim()).filter(Boolean):[];if(q('v5-qtype').value==='mcq'&&choices.length<2)throw Error('Enter at least two answer options.');const [x]=validateQs([{question:q('v5-question').value,choices,answer:q('v5-answer').value,explanation:q('v5-explain').value}]);const v=v5topic(),i=v.questions.findIndex(x=>x.id===quizEdit);if(i>=0){x.id=quizEdit;v.questions[i]=x}else{if(v.questions.length>=500)throw Error('Maximum 500 questions per topic.');v.questions.push(x)}quizBank();notify('Question saved.')}
  else if(a==='quiz-import')quizImport();
  else if(a==='quiz-sample')q('v5-quiz-json').value=JSON.stringify(qSample,null,2);
  else if(a==='quiz-preview')quizPreview();
  else if(a==='forms')forms5();
  else if(a==='forms-preview')quizPreview('Sample Google Forms import',qSample);
  else if(a==='quiz-commit'){if(!quizDraft||quizDraft.owner!==state||quizDraft.tid!==topicId||q('v5-quiz-json')&&q('v5-quiz-json').value.trim()!==quizDraft.raw)throw Error('Preview the current questions again.');v5topic().questions.push(...quizDraft.questions);quizBank();notify('Questions imported.')}
  else if(a==='start-quiz')startQuiz();
  else if(a==='start-or-quiz'){if(v5topic().questions.length)startQuiz();else quizBank()}
  else if(a==='exam-quiz')examQuiz5();
  else if(a==='quiz-answer'){const x=attempt.questions[attempt.index];attempt.answer=x.choices[Number(id)];quizStep()}
  else if(a==='quiz-check'){const x=attempt.questions[attempt.index],given=x.choices.length?attempt.answer:q('v5-short-answer').value.trim();if(!given)throw Error('Choose or enter an answer first.');attempt.answer=given;attempt.entries.push({...x,given,correct:normalize5(given)===normalize5(x.answer)});attempt.checked=true;quizStep()}
  else if(a==='quiz-next'){if(!attempt.checked)return;if(attempt.index+1===attempt.questions.length)quizResults();else{attempt.index++;attempt.answer=null;attempt.checked=false;quizStep()}}
  else if(a==='quiz-retry')startQuiz([],attempt.entries.filter(x=>!x.correct),'Retry missed questions');
  else if(a==='quiz-exit'){if(confirm('Exit this unfinished quiz?')){attempt=null;hub()}}
  else if(a==='copy'){const el=q(id);try{await navigator.clipboard.writeText(el.value);notify('Prompt copied.')}catch{el.select();document.execCommand('copy');notify('Prompt selected for copying.')}}
 }catch(e){status5(e.message||'Something went wrong.')}
},true);
document.addEventListener('change',async ev=>{if(!eligible())return;
 const el=ev.target;
 if(el.id==='v5-lib-course'){const t=state.topics.find(x=>x.course===el.value);if(t){topicId=t.id;libFilter='all';libSearch='';libraryPage()}else{notify('Add topics to that course first.');libraryPage()}}
 else if(el.id==='v5-lib-topic'){topicId=el.value;libFilter='all';libSearch='';libraryPage()}
 else if(el.id==='v5-qtype'){q('v5-choice-fields').hidden=el.value==='short'}
 else if(['v5-map-file','v5-quiz-file'].includes(el.id)){const f=el.files?.[0];if(f){if(f.size>2e6){notify('Choose a file smaller than 2 MB.');return}const owner=state,tid=topicId,target=el.id==='v5-map-file'?'v5-map-json':'v5-quiz-json';const val=await f.text();if(state===owner&&topicId===tid&&q(target))q(target).value=val}}
});
document.addEventListener('input',ev=>{if(!eligible())return;if(ev.target.id==='v5-lib-search'){libSearch=ev.target.value;const pos=ev.target.selectionStart;libraryPage();const next=q('v5-lib-search');next.focus();try{next.setSelectionRange(pos,pos)}catch{}}});

// Bloom Plus V7: clearer quiz import routes and reminder delivery previews.
// All new data remains in the local preview. OAuth and delivery are not executed.
const b6=(label,action,cls='',attrs='')=>'<button type="button" class="btn '+cls+'" data-v6-action="'+action+'" '+attrs+'>'+bloomT(label)+'</button>';
const attr6=id=>'data-v6-id="'+h(id)+'"';
const safeTopic6=()=>topic()||null;
const destination6=()=>{const t=safeTopic6();return t?h(course(t.course).code)+' · '+h(t.title):'No topic selected'};
const icon6=(name)=>{
 // Use the same single-stroke icon style as the existing workspace.
 if(name==='bell'||name==='mail'){
  const path=name==='bell'?'<path d="M18 8a6 6 0 0 0-12 0c0 6-3 6-3 8h18c0-2-3-2-3-8M10 20h4"/>':'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>';
  return '<svg class="bloom-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>';
 }
 return uiIcon(name,20);
};
const sourceCard6=(label,description,route,icon,tag='')=>'<button type="button" class="v6-source" data-v6-action="'+route+'"><span class="v6-source-icon">'+icon6(icon)+'</span><span class="v6-source-text"><b>'+label+'</b><small>'+description+'</small>'+(tag?'<small class="v6-source-tag">'+tag+'</small>':'')+'</span><span class="v6-chevron" aria-hidden="true">'+uiIcon('arrow',15)+'</span></button>';
let v6ImportDraft=null, v6FormChoice='mod', v6PreviewChannel='app',v6EmailKind='digest';
function v6State(){const d=data();return d.v6??(d.v6={formsConnected:false})}
function importDestination6(){return '<div class="v6-destination"><span>'+icon6('courses')+bloomMarkup('</span><div><small>Import into</small><b>')+destination6()+'</b></div></div>'}
function v6Error(message,id='v6-status'){const el=q(id);if(el)el.textContent=bloomT(message);else notify(message)}
function routes6(){
 if(tier!=='plus')return offer('hub',topicId);
 if(!safeTopic6())return libOpen();
 active='v6-import';v6ImportDraft=null;
 panel('Add a quiz','Where is your quiz now?',importDestination6()+
 bloomMarkup('<div class="v6-source-list" aria-label="Choose a quiz source">')+
 sourceCard6('Google Forms','Native Bloom quiz: import questions and answer keys from a form you can edit.','forms','assessment','NotebookLM → Google Forms · Connection demo')+
 sourceCard6('HTML quiz','Play an uploaded quiz inside Bloom; record its score manually.','html','code','ChatGPT or another HTML quiz maker · .html')+
 sourceCard6('Question bank (CSV / JSON)','Native Bloom quiz: automatically score and retry mistakes.','data','grades','Spreadsheet, ChatGPT or another export tool · .csv / .json')+
 sourceCard6('Create manually','Write a multiple-choice or short-answer question.','manual','edit')+
 bloomMarkup('</div><details class="v6-help"><summary>Save a quiz link instead</summary><p>Save the link and take the quiz on the original website. A respondent link doesn’t provide Bloom with the answer key.</p>')+b6('Save Google Forms link','form-link')+' '+b5('Save other quiz link','link-add','','data-v8-material-type="quiz"')+'</details><div class="bp-actions">'+b6('Back to topic quiz','bank')+'</div>');
}
function bank6(){
 active='v5-quiz';quizDraft=null;v6ImportDraft=null;const v=v5topic(),t=topic(),last=v5store().results.filter(a=>a.entries.length&&a.entries.every(x=>x.tid===t.id)).at(-1);
 const savedQuiz=forTopic8(t.id,'quiz'),htmlFiles=savedQuiz.filter(r=>r.kind==='file'&&/\.html?$/i.test(r.datum.name)),externalQuiz=savedQuiz.filter(r=>r.kind==='link'||(r.kind==='file'&&!/\.html?$/i.test(r.datum.name)));
 panel('Topic quiz',h(t.title)+' · Practise the questions you’ve collected for this topic.',
 '<div class="bp-metrics"><div><b>'+v.questions.length+bloomMarkup('</b><small>Native questions</small></div><div><b>')+(last?Math.round(last.correct/last.entries.length*100)+'%':'—')+bloomMarkup('</b><small>Latest native quiz</small></div></div>')+
 '<div class="bp-actions">'+(v.questions.length?b5('Start quiz','start-quiz','primary'):'')+b6('+ Add quiz','routes',v.questions.length?'':'primary')+'</div>'+
 bloomMarkup('<p class="bp-note">Bring a quiz from Google Forms, ChatGPT, a CSV / JSON file, or create your own.</p>')+
 '<div class="v4-deck-list">'+(v.questions.map((x,i)=>'<details><summary>'+h((i+1)+'. '+x.question)+' <small>'+(x.choices.length?'Multiple choice':'Short answer')+bloomMarkup('</small></summary><p><b>Answer:</b> ')+h(x.answer)+'</p>'+(x.explanation?'<p>'+h(x.explanation)+'</p>':'')+'<div class="bp-actions">'+b5('Edit','quiz-edit','',attr5(x.id))+b5('Delete','quiz-delete','',attr5(x.id))+'</div></details>').join('')||empty('Add a quiz to start practising this topic.'))+'</div>'+
 (htmlFiles.length?bloomMarkup('<details class="v6-help"><summary>Interactive HTML quizzes (')+htmlFiles.length+bloomMarkup(')</summary><p>These are saved files, separate from your native question bank.</p><div class="bp-list">')+htmlFiles.map(r=>row8(r,true)).join('')+'</div></details>':'')+
 (externalQuiz.length?bloomMarkup('<details class="v6-help"><summary>Saved external quizzes (')+externalQuiz.length+bloomMarkup(')</summary><p>Open the saved file or original website. These are not native scored questions.</p>')+externalQuiz.map(r=>row8(r,true)).join('')+'</details>':'')+
 '<div class="bp-actions">'+back5()+'</div>');
}
quizBank=bank6;quizImport=routes6;
const formCatalog6=[
 {id:'mod',name:'NotebookLM export · Modular arithmetic',description:'Sample quiz · multiple choice and short answer',topic:'Modular arithmetic',items:[
 {question:'What is 29 mod 6?',choices:['1','2','3','5'],answer:'5',explanation:'29 = 4 × 6 + 5.'},
 {question:'What is the gcd of 8 and 12?',choices:[],answer:'4',explanation:'4 divides both numbers.'},
 {question:'Which equality is true?',choices:['23 ≡ 3 (mod 5)','21 ≡ 2 (mod 5)','19 ≡ 1 (mod 5)'],answer:'23 ≡ 3 (mod 5)',explanation:'23 and 3 have the same remainder modulo 5.'}]},
 {id:'oop',name:'Practice quiz · Object-oriented programming',description:'Sample quiz · two graded questions',topic:'Object-oriented programming',items:[
 {question:'What does a constructor do?',choices:['Initializes an object','Deletes a class','Stops a loop'],answer:'Initializes an object',explanation:'A constructor initializes the state of an object.'},
 {question:'A class instance is called an…',choices:[],answer:'object',explanation:'An object is an instance of a class.'}]},
 {id:'mixed',name:'Review quiz · Some questions need attention',description:'Sample quiz · includes unsupported / ungraded questions',topic:'Modular arithmetic',items:[
 {question:'What is 31 mod 7?',choices:['2','3','4','5'],answer:'3',explanation:'31 = 4 × 7 + 3.'},
 {question:'Explain modular arithmetic in your own words.',choices:[],answer:'',reason:'No answer key; add it manually in Bloom.'},
 {question:'Select all prime numbers.',choices:['2','3','4','5'],answer:'2,3,5',reason:'Checkbox / multiple-answer question is not yet supported.'}]}
];
function formsRoute6(){
 if(storageBeta){active='v6-forms';return panel('Google Forms','Save a link or import your own question bank.',bloomMarkup('<p>Direct Google Forms connection is not live yet. Paste the original form link, or import CSV / JSON questions exported or prepared separately.</p><div class="bp-actions">')+b6('Save form link','form-link','primary')+b6('Import CSV / JSON','data')+b6('Back','routes')+'</div>')}
 active='v6-forms';v6ImportDraft=null;const s=v6State();
 panel('Import from Google Forms','Bring supported quiz questions into Bloom’s question bank.',importDestination6()+
 bloomMarkup('<div class="v6-guide"><b>Where to find it</b><p>In NotebookLM, send your quiz to Google Forms if that export is available. Or open any Google Forms quiz you own or have editing access to.</p><p>Bloom can read the question and answer key through the future connection. You don’t need to download JSON.</p></div>')+
 '<div class="v6-connect"><span class="v6-source-icon">'+icon6('assessment')+bloomMarkup('</span><div><b>Google account</b><small>')+(s.formsConnected?'Sample account connected · No real Google access':'Not connected · Demo only')+'</small></div>'+b6(s.formsConnected?'Disconnect':'Connect sample account',s.formsConnected?'forms-disconnect':'forms-connect',s.formsConnected?'':'primary')+'</div>'+
 (s.formsConnected?bloomMarkup('<div class="field"><label for="v6-form-select">Choose a sample quiz</label><select id="v6-form-select">')+formCatalog6.map(f=>'<option value="'+h(f.id)+'" '+(f.id===v6FormChoice?'selected':'')+'>'+h(f.name)+'</option>').join('')+bloomMarkup('</select><small class="v6-field-note">These forms are bundled examples. Review the subject before importing into your selected Bloom topic.</small></div><div class="bp-actions">')+b6('Preview questions','forms-preview','primary')+'</div><div id="v6-import-result" aria-live="polite"></div>':bloomMarkup('<p class="bp-note">Try the sample connection to see the flow. No sign-in, permissions or data will be sent to Google.</p>'))+
 bloomMarkup('<details class="v6-help"><summary>Only have the public / respondent link?</summary><p>A respondent link lets you take the quiz, but does not grant access to the questions and answer key through the importer. Save it as an external resource instead.</p>')+b6('Save a Google Forms link','form-link')+'</details><div class="bp-actions">'+b6('Back to quiz sources','routes')+'</div>');
}
forms5=formsRoute6;
function formLink6(){
 active='v6-form-link';panel('Save a Google Forms quiz link','Open the original form later from your Study Library.',importDestination6()+
 bloomMarkup('<div class="field"><label for="v6-form-name">Quiz name</label><input id="v6-form-name" placeholder="e.g. Chapter 3 quiz" maxlength="160"></div><div class="field"><label for="v6-form-url">Google Forms link</label><input id="v6-form-url" type="url" placeholder="https://forms.gle/…"></div><p class="bp-note">The link will open Google Forms. Bloom does not import questions or grade the original form from this link.</p><p id="v6-status" role="status" class="v5-error"></p><div class="bp-actions">')+b6('Save quiz link','form-link-save','primary')+b6('Back','forms')+'</div>');
}
function saveFormLink6(){
 const name=q('v6-form-name').value.trim(),raw=q('v6-form-url').value.trim();let url;try{url=new URL(raw)}catch{throw Error('Enter a valid Google Forms URL.')}
 if(!name||url.protocol!=='https:'||url.username||url.password||!(url.hostname==='forms.gle'||(url.hostname==='docs.google.com'&&url.pathname.startsWith('/forms/'))))throw Error('Enter a name and a valid forms.gle or docs.google.com/forms link.');
 const existing=topicData().links.find(l=>l.url===url.href);if(existing){existing.label=name;existing.category='quiz'}else topicData().links.push({id:uid(),label:name,url:url.href,category:'quiz'});
 libOpen();notify('Google Forms link saved.');
}
function htmlRoute6(){
 active='v6-html';panel('Upload an interactive HTML quiz','Use a quiz file you already made or downloaded.',importDestination6()+
 bloomMarkup('<div class="v6-guide"><b>From ChatGPT or another quiz maker</b><p>Ask it to create a self-contained HTML quiz, download the .html file, and upload it here. The quiz opens as an interactive resource; it is not converted into native questions.</p></div>')+
 bloomMarkup('<div class="v4-import-drop"><label for="v6-html-input"><b>Choose an HTML quiz</b><small>.html or .htm · Maximum 20 MB per file</small></label><input id="v6-html-input" type="file" accept=".html,.htm,text/html"></div><p class="bp-note">Only open trusted files. Bloom restricts external loads and isolates the quiz. Record the score manually after finishing.</p>')+
 '<p id="v6-status" role="status" class="v5-error"></p><div class="bp-actions">'+b6('Save and open quiz','html-save','primary')+b6('Try sample HTML quiz','html-sample')+'</div><div class="bp-actions">'+b6('Back to quiz sources','routes')+'</div>');
}
async function htmlSample6(){
 const v=v5topic();let f=v.files.find(x=>x.source==='Sample interactive HTML quiz');
 if(!f){const content=`<!doctype html><html><meta charset="utf-8"><style>body{font:16px system-ui;color:#365a43;background:#f7f5eb;padding:20px}button{padding:10px;margin:4px;border:1px solid #aabca4;border-radius:8px;background:#edf1e4;color:#365a43;cursor:pointer}</style><h2>Sample modular arithmetic quiz</h2><p>What is 23 mod 5?</p><button onclick="document.getElementById('r').textContent='Try again.'">2</button><button onclick="document.getElementById('r').textContent='Correct! 23 = 4 × 5 + 3.'">3</button><button onclick="document.getElementById('r').textContent='Try again.'">4</button><p id="r" role="status"></p>`;
 await addFiles5([new File([content],'Sample modular arithmetic quiz.html',{type:'text/html'})],'Sample interactive HTML quiz');f=v.files.at(-1)}
 showFile5(f.id);
}
async function saveHtml6(){
 const f=q('v6-html-input').files?.[0];if(!f)throw Error('Choose an HTML file first.');if(!/\.html?$/i.test(f.name))throw Error('Choose a .html or .htm file.');const s=betaCurrent;await addFiles5([f],'Interactive HTML quiz','quiz');if(!storageBeta||betaLive(s)){showFile5(v5topic().files.at(-1).id);notify('HTML quiz saved in this topic.');}
}
const csvExample6='question,option1,option2,option3,option4,answer,explanation\n"What is 29 mod 6?",1,2,3,5,5,"29 = 4 × 6 + 5."\n"What is the gcd of 8 and 12?",,,,,4,"4 divides both numbers."';
function dataRoute6(){
 active='v6-data';v6ImportDraft=null;
 panel('Import a question bank','Bring CSV or JSON questions into Bloom’s native quiz.',importDestination6()+
 bloomMarkup('<div class="v6-guide"><b>From a spreadsheet or another study tool</b><p>Upload a CSV or JSON question bank. For a spreadsheet, use columns for question, options and the correct answer. A Google Forms responses CSV is not a question bank.</p></div>')+
 bloomMarkup('<div class="v4-import-drop"><label for="v6-data-file"><b>Choose a question bank</b><small>.csv or .json · Up to 2 MB</small></label><input id="v6-data-file" type="file" accept=".csv,.json,text/csv,application/json"></div><p id="v6-file-status" role="status" class="bp-note"></p>')+
 bloomMarkup('<div class="field"><label for="v5-quiz-json">Or paste question bank</label><textarea id="v5-quiz-json" rows="6" placeholder="Paste CSV or JSON here"></textarea></div><div class="bp-actions">')+b6('Try sample CSV','sample-csv')+b6('Try sample JSON','sample-json')+b6('Preview questions','data-preview','primary')+'</div>'+
 bloomMarkup('<details class="v6-help"><summary>Using ChatGPT or another AI tool?</summary><p>Copy this prompt into your own AI tool and provide your study material. Paste the returned JSON here. Bloom does not send anything to AI.</p><textarea id="v5-quiz-prompt" readonly rows="4">')+h(qPrompt)+'</textarea>'+b5('Copy prompt','copy','',attr5('v5-quiz-prompt'))+'</details>'+
 bloomMarkup('<details class="v6-help"><summary>Download a CSV template</summary><p>Open the file in a spreadsheet. Use 2–4 unique choices for multiple choice; leave the options empty for short answer. The answer must match one of the choices if present.</p>')+b6('Download template','template')+'</details>'+
 '<div id="v6-import-result" aria-live="polite"></div><div class="bp-actions">'+b6('Back to quiz sources','routes')+'</div>');
}
function importKey6(x){return JSON.stringify([normalize5(x.question),x.choices.map(normalize5).sort(),normalize5(x.answer)])}
function prepareImport6(items,source,raw=null){
 if(!Array.isArray(items)||!items.length||items.length>200)throw Error('Import 1–200 questions at a time.');
 const seen=new Set(v5topic().questions.map(importKey6)),valid=[],skipped=[];
 for(const [i,item] of items.entries()){
  if(item?.reason){skipped.push({question:item.question||'Question '+(i+1),reason:item.reason});continue}
  try{const [x]=validateQs([item]);const key=importKey6(x);if(seen.has(key)){skipped.push({question:x.question,reason:'Already in this topic or duplicated in the import.'});continue}
   seen.add(key);valid.push(x);
  }catch(e){skipped.push({question:typeof item?.question==='string'?item.question:'Question '+(i+1),reason:e.message})}
 }
 return {owner:state,tid:topicId,source,raw,valid,skipped,selected:new Set(valid.map(x=>x.id))};
}
function previewImport6(){
 const d=v6ImportDraft,el=q('v6-import-result');if(!el||!d)return;
 const max=500-v5topic().questions.length,n=d.selected.size;
 el.innerHTML='<div class="v6-import-summary"><div><b>'+d.valid.length+bloomMarkup('</b><small>Ready to import</small></div><div><b>')+d.skipped.length+bloomMarkup('</b><small>Skipped</small></div><div><b>')+n+bloomMarkup('</b><small>Selected</small></div></div>')+
 '<p class="bp-note">'+h(d.source)+' · Destination: '+destination6()+'. Existing questions are kept.</p>'+
 (d.valid.length?bloomMarkup('<div class="v6-preview-toolbar"><b>Review questions</b>')+b6(n===d.valid.length?'Deselect all':'Select all','select-all')+'</div><div class="v6-question-list">'+d.valid.map(x=>'<article class="v6-question-preview"><label><input type="checkbox" data-v6-pick="'+h(x.id)+'" '+(d.selected.has(x.id)?'checked':'')+'><span><b>'+h(x.question)+'</b><small>'+(x.choices.length?'Multiple choice':'Short answer')+bloomMarkup('</small></span></label><details><summary>Answer')+(x.choices.length?' & options':'')+'</summary>'+(x.choices.length?'<ul>'+x.choices.map(c=>'<li>'+h(c)+(c===x.answer?bloomMarkup(' <strong class="v6-correct">(correct)</strong>'):'')+'</li>').join('')+'</ul>':bloomMarkup('<p><b>Answer:</b> ')+h(x.answer)+'</p>')+(x.explanation?'<p>'+h(x.explanation)+'</p>':'')+'</details></article>').join('')+'</div>':empty('No new supported questions in this source.'))+
 (d.skipped.length?bloomMarkup('<details class="v6-help"><summary>Why ')+d.skipped.length+' question'+(d.skipped.length===1?' was':'s were')+' skipped</summary><div class="bp-list">'+d.skipped.map(x=>'<div class="bp-row"><div><b>'+h(x.question)+'</b><small>'+h(x.reason)+'</small></div></div>').join('')+'</div></details>':'')+
 (d.valid.length?'<p class="v5-error" id="v6-import-limit">'+(n>max?'Select at most '+max+' more questions for this topic.':'')+'</p><div class="bp-actions">'+b6('Add '+n+' question'+(n===1?'':'s'),'commit','primary','id="v6-commit" '+(!n||n>max?'disabled':'') )+'</div>':'');
}
function updatePick6(){const d=v6ImportDraft;if(!d)return;const n=d.selected.size,max=500-v5topic().questions.length;
 const summary=q('v6-import-result')?.querySelector('.v6-import-summary>div:last-child b');if(summary)summary.textContent=String(n);
 const btn=q('v6-commit');if(btn){btn.textContent='Add '+n+' question'+(n===1?'':'s');btn.disabled=!n||n>max}
 const msg=q('v6-import-limit');if(msg)msg.textContent=n>max?'Select at most '+max+' more questions for this topic.':'';
 const selectBtn=q('v6-import-result')?.querySelector('[data-v6-action="select-all"]');if(selectBtn)selectBtn.textContent=n===d.valid.length?'Deselect all':'Select all';
}
function formsPreview6(){
 if(!v6State().formsConnected)throw Error('Connect the sample account first.');
 const f=formCatalog6.find(x=>x.id===q('v6-form-select').value);if(!f)throw Error('Select a sample form.');
 v6FormChoice=f.id;v6ImportDraft=prepareImport6(f.items,'Sample Google Forms · '+f.name);previewImport6();
}
function dataPreview6(){
 const raw=q('v5-quiz-json').value.trim();v6ImportDraft=null;
 try{if(!raw)throw Error('Choose a file, paste a question bank, or try a sample.');if(raw.length>2e6)throw Error('Choose a question bank smaller than 2 MB.');const list=raw.startsWith('[')?JSON.parse(raw):csv5(raw.replace(/^\uFEFF/,''));
 v6ImportDraft=prepareImport6(list,raw.startsWith('[')?'JSON question bank':'CSV question bank',raw);previewImport6()}
 catch(e){q('v6-import-result').innerHTML=empty(e.message)}
}
function commitImport6(){
 const d=v6ImportDraft;
 if(!d||d.owner!==state||d.tid!==topicId)throw Error('Preview the questions again.');
 if(d.raw!==null&&q('v5-quiz-json')?.value.trim()!==d.raw)throw Error('The question bank changed. Preview again before importing.');
 const selected=d.valid.filter(x=>d.selected.has(x.id)),current=new Set(v5topic().questions.map(importKey6));
 const fresh=selected.filter(x=>!current.has(importKey6(x)));
 if(!fresh.length)throw Error('Select at least one new question.');
 if(v5topic().questions.length+fresh.length>500)throw Error('Maximum 500 questions per topic.');
 v5topic().questions.push(...fresh);v6ImportDraft=null;bank6();notify(fresh.length+' question'+(fresh.length===1?'':'s')+' imported into this topic.');
}
// Reminder preferences: preserve existing trigger rules, add independent delivery preferences.
const baseReminderItems6=reminderItems;
function remPrefs6(){const r=data().rem;if(!r.channels)r.channels={app:true,email:false,calendar:false};if(!r.weekday)r.weekday='Sunday';return r}
function normalizedRem6(r,plus=tier==='plus'){return {...r,channels:{app:r.channels?.app!==false,email:plus&&r.channels?.email===true,calendar:plus&&r.channels?.calendar===true},weekday:r.weekday||'Sunday'}}
function reminderContent6(r,plus=tier==='plus'){
 r=normalizedRem6(r,plus);const base=baseReminderItems6(r,plus),out=base.out.map(x=>({...x,kind:x.title==='Today’s study plan'?'daily':x.title==='A review needs attention'?'missed':x.title==='Revisit practice before your exam'?'practice':x.title==='Your weekly study summary'?'weekly':'deadline'}));
 // Add missed quiz reminders only from the latest attempt per topic and before a linked assessment.
 if(plus&&r.practice){
  const attempts=v5store().results.filter(x=>!x.external&&x.entries?.length);
  const seen=new Set(),misses=[];
  for(const a of attempts.slice().reverse())for(const tid of new Set(a.entries.map(x=>x.tid))){
   if(seen.has(tid))continue;seen.add(tid);const t=topic(tid);if(!t)continue;
   const missed=a.entries.filter(x=>x.tid===tid&&!x.correct).length;
   if(missed&&examLinks(t).some(e=>dayDiff(e.date,today)<=r.lead))misses.push({t,missed});
  }
  if(misses.length){const {t,missed}=misses[0];out.push({title:'Revisit quiz mistakes before your exam',detail:course(t.course).code+' · '+t.title+' · '+missed+' missed question'+(missed===1?'':'s')+' in your latest quiz.',kind:'practice',time:base.when.time,action:'topic',id:t.id})}
 }
 if(plus&&r.weekly){const weekly=out.find(x=>x.kind==='weekly');if(weekly){const quizzes=v5store().results.filter(x=>!x.external&&x.date>=addDays(today,-6)&&x.date<=today).length;weekly.detail=weekly.detail.replace('Study Hub','study')+' · '+quizzes+' completed quiz'+(quizzes===1?'':'zes')+'.';}}
 return {...base,out,r};
}
function timeLabel6(time){const [hh,mm]=String(time).split(':').map(Number);return (hh%12||12)+':'+String(mm).padStart(2,'0')+' '+(hh>=12?'PM':'AM')}
function reminderWhen6(r,when){if(!when.deferred)return timeLabel6(when.time);const overnight=timeMinutes(r.quietStart)>timeMinutes(r.quietEnd)&&timeMinutes(r.time)>=timeMinutes(r.quietStart);return timeLabel6(when.time)+(overnight?' next day':'')+' · after quiet hours'}
const channels6=[['app','In-app notifications','View a reminder preview in the Bloom notification center.','bell'],['email','Email','Preview the study digest (no email is sent).','mail'],['calendar','Google Calendar','Preview alerts for your scheduled study blocks and deadlines.','calendar']];
function checkRow6(id,label,description,checked,disabled=false){return '<label class="v6-check-row '+(disabled?'v6-disabled':'')+'"><input type="checkbox" id="'+id+'" '+(checked?'checked ':'')+(disabled?'disabled':'')+'><span><b>'+label+'</b>'+(description?'<small>'+description+'</small>':'')+'</span></label>'}
function reminderForm6(){
 active='reminders';const r=normalizedRem6(remPrefs6()),plus=tier==='plus';v6PreviewChannel=r.channels.app?'app':r.channels.email?'email':r.channels.calendar?'calendar':'app';v6EmailKind='digest';
 const triggers=[['daily','Daily study plan','Your remaining study blocks for today.'],['deadline','Upcoming assessments & deadlines','A reminder before due dates.'],...(plus?[['missed','Missed reviews','Reviews that need your attention.'],['practice','Missed practice before an exam','Flashcards and recent quiz mistakes.'],['weekly','Weekly study summary','A recap of the past seven days.']]:[])];
 panel(plus?'Smart reminders':'Basic reminders','Choose what Bloom should remind you about and where it should appear.',
 bloomMarkup('<section class="v6-rem-section"><h3>Remind me about</h3><div class="v6-check-list">')+triggers.map(([k,t,s])=>checkRow6('v4-rem-'+k,t,s,r[k])).join('')+'</div></section>'+
 bloomMarkup('<section class="v6-rem-section"><h3>Notify me via</h3><div class="v6-check-list">')+channels6.map(([k,t,s,ic])=>'<div class="v6-channel-row"><span class="v6-channel-icon">'+icon6(ic)+'</span>'+checkRow6('v6-rem-'+k,t,s+(!plus&&k!=='app'?' · Bloom Plus':''),r.channels[k],!plus&&k!=='app')+'</div>').join('')+'</div>'+(plus?'<div id="v6-calendar-status" class="v6-calendar-status" '+(r.channels.calendar?'':'hidden')+'>'+calendarStatus6()+'</div>':bloomMarkup('<p class="bp-note">Basic in-app reminders are still available. Plus adds contextual reminders and email / calendar delivery previews.</p>')+button('Try smart reminders','try-plus','','data-v4-tool="reminders"'))+'</section>'+
 bloomMarkup('<section class="v6-rem-section"><h3>Delivery preferences</h3><div class="bp-grid"><div class="field"><label for="v4-rem-time">Preferred email / in-app reminder time</label><input id="v4-rem-time" type="time" value="')+h(r.time)+bloomMarkup('"></div><div class="field"><label for="v4-rem-lead">Days before assessment or deadline</label><select id="v4-rem-lead">')+[1,2,3,7].map(x=>'<option value="'+x+'" '+(r.lead===x?'selected':'')+'>'+x+' day'+(x===1?'':'s')+'</option>').join('')+'</select></div></div>'+
 (plus?'<div class="field" id="v6-weekday-field" '+(r.weekly?'':'hidden')+bloomMarkup('><label for="v6-rem-weekday">Weekly summary day</label><select id="v6-rem-weekday">')+['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].map(d=>'<option value="'+d+'" '+(r.weekday===d?'selected':'')+'>'+d+'</option>').join('')+bloomMarkup('</select></div><details class="v6-help"><summary>Quiet hours</summary><p>For Bloom email and in-app reminders only.</p>')+checkRow6('v4-rem-quiet','Avoid reminders during quiet hours','Defer a reminder to the end of quiet hours.',r.quiet)+bloomMarkup('<div class="bp-grid"><div class="field"><label for="v4-rem-start">Start</label><input id="v4-rem-start" type="time" value="')+h(r.quietStart)+bloomMarkup('"></div><div class="field"><label for="v4-rem-end">End</label><input id="v4-rem-end" type="time" value="')+h(r.quietEnd)+'"></div></div></details>':'')+'</section>'+
 '<p id="v4-rem-status" role="status" class="v5-error"></p><div class="bp-actions">'+button('Preview reminders','rem-preview')+button('Save preferences','rem-save','primary')+bloomMarkup('</div><p class="bp-note">Preview only. Settings stay in this tab; no email, push notification, or real calendar alert is sent.</p><div id="v4-rem-results" aria-live="polite"></div>'));
 renderReminders(r);
}
function calendarStatus6(){return '<div><b>'+ (data().calendar.connected?'Sample calendar connected':'Calendar connection required')+'</b><small>'+(data().calendar.connected?'Alerts below are simulated.':'Connect a sample calendar to try the delivery flow.')+'</small></div>'+b6(data().calendar.connected?'Save & manage connection':'Save & set up calendar','calendar-setup')}
function readReminderForm6(){
 const base=remPrefs6(),plus=tier==='plus',valid=x=>/^([01]\d|2[0-3]):[0-5]\d$/.test(x);
 let r={...base,time:q('v4-rem-time').value,lead:Number(q('v4-rem-lead').value),daily:q('v4-rem-daily').checked,deadline:q('v4-rem-deadline').checked,channels:{...base.channels,app:q('v6-rem-app').checked}};
 if(plus)r={...r,missed:q('v4-rem-missed').checked,practice:q('v4-rem-practice').checked,weekly:q('v4-rem-weekly').checked,weekday:q('v6-rem-weekday').value,quiet:q('v4-rem-quiet').checked,quietStart:q('v4-rem-start').value,quietEnd:q('v4-rem-end').value,channels:{app:r.channels.app,email:q('v6-rem-email').checked,calendar:q('v6-rem-calendar').checked}};
 if(!valid(r.time)||!valid(r.quietStart)||!valid(r.quietEnd)||![1,2,3,7].includes(r.lead)||!['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].includes(r.weekday)){q('v4-rem-status').textContent='Choose valid reminder and quiet-hour times.';return null}
 q('v4-rem-status').textContent='';return r;
}
function action6(x,label='Open'){const attrs='data-v4-rem-action="'+h(x.action)+'" data-v4-id="'+h(x.id||'')+'" data-v4-page="'+h(x.page||'')+'"';return button(label,'rem-action','',attrs)}
function inAppPreview6(content,enabled){
 const {out,r,when}=content;
 return bloomMarkup('<div class="v6-preview-label"><span><b>Bloom notifications</b><small>')+ (enabled?'Selected channel · Example inbox':'Channel off · Example only')+'</small></span><span>'+icon6('bell')+'</span></div>'+
 '<div class="v6-notification-list">'+(out.length?out.map(x=>'<article class="v6-notification"><span class="v6-notification-icon">'+icon6(x.kind==='deadline'?'calendar':x.kind==='weekly'?'grades':x.kind==='practice'?'assessment':'courses')+'</span><div><small>'+h(x.kind==='weekly'?r.weekday+' · '+reminderWhen6(r,when):reminderWhen6(r,when))+'</small><b>'+h(x.title)+'</b><p>'+h(x.detail)+'</p>'+action6(x)+'</div></article>').join(''):empty('No reminders match your current study plan.'))+'</div>';
}
function emailPreview6(content,enabled){
 const {out,when,r}=content,weekly=out.find(x=>x.kind==='weekly'),digest=out.filter(x=>x.kind!=='weekly');if(v6EmailKind==='weekly'&&!weekly)v6EmailKind='digest';
 const isWeekly=v6EmailKind==='weekly';const list=isWeekly?(weekly?[weekly]:[]):digest;
 const events=!isWeekly&&digest.some(x=>x.kind==='daily')?calendarEntries(1,['review','prep','extra']).filter(e=>e.date===today):[];
 const dateLabel=isWeekly?r.weekday+' · '+reminderWhen6(r,when):reminderWhen6(r,when);
 return bloomMarkup('<div class="v6-preview-label"><span><b>Email preview</b><small>')+(enabled?'Selected channel · No email is sent':'Channel off · Example only')+'</small></span>'+icon6('mail')+'</div>'+
 (weekly?bloomMarkup('<div class="field"><label for="v6-email-kind">Email type</label><select id="v6-email-kind"><option value="digest" ')+(!isWeekly?'selected':'')+bloomMarkup('>Daily study digest</option><option value="weekly" ')+(isWeekly?'selected':'')+bloomMarkup('>Weekly summary</option></select></div>'):'')+
 bloomMarkup('<div class="v6-email"><div class="v6-email-meta"><span>From <b>Bloom</b></span><span>To your account email (demo)</span><span>Scheduled: ')+h(dateLabel)+'</span><span class="v6-email-subject">'+(isWeekly?'Your Bloom weekly recap':'Your Bloom study reminders')+'</span></div>'+
 '<div class="v6-email-body"><div class="v6-email-brand"><img src="'+PREVIEW_ASSETS['bloom-icon.png']+bloomMarkup('" alt="" width="36"> bloom.</div><h3>')+ (isWeekly?'Look how far you’ve come.':'A little progress today.')+'</h3><p>'+(isWeekly?'Here are your practice results from the past seven days.':'Here’s what’s waiting in your study space.')+'</p>'+
 (events.length?bloomMarkup('<div class="v6-email-card"><b>Today’s study plan</b>')+events.slice(0,4).map(e=>'<div class="v6-email-task"><span>'+h(e.title)+'</span><small>'+ (e.minutes?h(e.minutes)+' min':'')+'</small></div>').join('')+(events.length>4?'<small>+ '+(events.length-4)+' additional study blocks</small>':'')+'</div>':'')+
 (list.length?list.filter(x=>x.kind!=='daily'||!events.length).map(x=>'<div class="v6-email-card"><b>'+h(x.title)+'</b><p>'+h(x.detail)+'</p></div>').join(''):empty('No reminders match the selected preferences.'))+
 (list.length?action6(isWeekly?weekly:(digest.find(x=>x.kind==='daily')||digest[0]),isWeekly?'View practice history':'Open my study space'):'')+
 bloomMarkup('<small class="v6-email-foot">Your study space · Manage reminder preferences in Bloom.</small></div></div>');
}
function calendarPreview6(content,enabled){
 const {r}=content,c=data().calendar;
 const eventTypes=c.types.filter(t=>(r.daily&&['review','prep','extra','class'].includes(t))||(r.deadline&&['assessment','deadline'].includes(t)));
 const entries=eventTypes.length?calendarEntries(Math.min(c.days,Math.max(7,r.lead+1)),eventTypes).filter(e=>['assessment','deadline'].includes(e.type)?dayDiff(e.date,today)<=r.lead:dayDiff(e.date,today)<7):[];
 return bloomMarkup('<div class="v6-preview-label"><span><b>Google Calendar alerts</b><small>')+(!enabled?'Channel off · Example only':c.connected?'Sample calendar connected · Example only':'Not connected · Example only')+'</small></span>'+icon6('calendar')+'</div>'+
 bloomMarkup('<p class="bp-note">Calendar delivery is for dated events. Weekly summaries and contextual practice reminders use Bloom’s email or in-app channels. Calendar events are all-day; this preview does not set an exact notification hour.</p>')+
 (!c.connected?bloomMarkup('<div class="v6-guide"><b>Connect a calendar first</b><p>Try the sample connection to preview the event sync, or export a real .ics file from Calendar connection.</p>')+b6('Save & open calendar connection','calendar-setup')+'</div>':'')+
 '<div class="v6-notification-list">'+(entries.length?entries.slice(0,6).map(e=>'<article class="v6-notification"><span class="v6-notification-icon">'+icon6('calendar')+'</span><div><small>'+h(fmt(e.date))+' · '+h(types.find(t=>t[0]===e.type)?.[1]||e.type)+'</small><b>'+h(e.title)+'</b><p>'+(['assessment','deadline'].includes(e.type)?(dayDiff(e.date,today)<r.lead?'Event is within your '+r.lead+'-day reminder window.':'Proposed alert: '+r.lead+' day'+(r.lead===1?'':'s')+' before event.'):'Proposed alert: on the event day.')+'</p></div></article>').join('')+(entries.length>6?'<p class="bp-note">+ '+(entries.length-6)+' more matching events.</p>':''):empty('No matching events in the selected calendar sync window.'))+'</div>';
}
function renderReminders6(r){
 const plus=tier==='plus',content=reminderContent6(r,plus),{when}=content;const tabs=plus?channels6:channels6.slice(0,1);if(!tabs.some(x=>x[0]===v6PreviewChannel))v6PreviewChannel='app';
 const chosen=content.r.channels[v6PreviewChannel];
 const body=v6PreviewChannel==='email'?emailPreview6(content,chosen):v6PreviewChannel==='calendar'?calendarPreview6(content,chosen):inAppPreview6(content,chosen);
 q('v4-rem-results').innerHTML=bloomMarkup('<section class="v6-delivery"><h3>Preview delivery</h3><p class="bp-note">See how a reminder would appear in each channel. ')+ (when.deferred?'Email and in-app reminders are deferred to '+h(reminderWhen6(content.r,when))+'.':'')+bloomMarkup('</p><div class="v5-tabs v6-delivery-tabs" role="group" aria-label="Reminder channel">')+tabs.map(([k,t])=>b6(k==='app'?'In-app':k==='email'?'Email':'Calendar','rem-tab',k===v6PreviewChannel?'active':'',attr6(k)+' aria-pressed="'+(k===v6PreviewChannel)+'"')).join('')+'</div><div class="v6-delivery-content">'+body+'</div></section>';
}
reminderForm=reminderForm6;readReminderForm=readReminderForm6;renderReminders=renderReminders6;
function inbox6(){
 active='v6-inbox';const r=normalizedRem6(remPrefs6()),content=reminderContent6(r,tier==='plus');
 panel('Reminders','Your in-app notification center · Preview only.',
 (r.channels.app?inAppPreview6(content,true):empty('In-app reminders are turned off. Enable them in Reminder preferences.'))+
 '<div class="bp-actions">'+b6('Reminder preferences','preferences','primary')+'</div>');
}
function calendarSetup6(){const r=active==='reminders'?readReminderForm6():null;if(active==='reminders'&&!r)return;if(r){data().rem=r;notify('Reminder preferences saved in the preview.')}calendarSync()}
const v5Decorate6=decorate;decorate=function(){v5Decorate6();const toolbar=q('bp-toolbar'),actions=toolbar?.querySelector('.bp-toolbar-actions');if(actions&&!actions.querySelector('[data-v6-action="inbox"]'))actions.insertAdjacentHTML('afterbegin',b6(icon6('bell')+bloomMarkup(' <span>Reminders</span>'),'inbox','v6-inbox-button','aria-label="Open reminders"'))};
window.BloomPlus.decorate=decorate;
document.addEventListener('click',async ev=>{if(!eligible())return;
 const btn=ev.target.closest('[data-v6-action]');if(!btn)return;ev.preventDefault();const a=btn.dataset.v6Action,id=btn.dataset.v6Id;
 if(['routes','forms','forms-connect','forms-disconnect','forms-preview','form-link','form-link-save','html','html-save','html-sample','data','manual','bank','sample-json','sample-csv','template','select-all','data-preview','commit'].includes(a)&&tier!=='plus'){offer('hub',topicId);return}
 try{
 if(a==='routes')routes6();else if(a==='bank')bank6();else if(a==='manual')quizForm();
 else if(a==='forms')formsRoute6();else if(a==='forms-connect'){v6State().formsConnected=true;formsRoute6()}else if(a==='forms-disconnect'){v6State().formsConnected=false;formsRoute6()}
 else if(a==='forms-preview')formsPreview6();else if(a==='form-link')formLink6();else if(a==='form-link-save')saveFormLink6();
 else if(a==='html')htmlRoute6();else if(a==='html-save')await saveHtml6();else if(a==='html-sample')await htmlSample6();
 else if(a==='data')dataRoute6();else if(a==='sample-json'||a==='sample-csv'){q('v5-quiz-json').value=a==='sample-json'?JSON.stringify(qSample,null,2):csvExample6;dataPreview6()}
 else if(a==='template')downloadFile(csvExample6,'text/csv;charset=utf-8','bloom-quiz-template.csv');
 else if(a==='data-preview')dataPreview6();else if(a==='select-all'){const d=v6ImportDraft;if(!d)return;d.selected=d.selected.size===d.valid.length?new Set():new Set(d.valid.map(x=>x.id));previewImport6()}
 else if(a==='commit')commitImport6();
 else if(a==='inbox')inbox6();else if(a==='preferences')reminderForm6();else if(a==='rem-tab'){const r=readReminderForm6();if(r){v6PreviewChannel=id;renderReminders6(r)}}
 else if(a==='calendar-setup'){calendarSetup6()}
 }catch(e){if(active==='v6-data'||active==='v6-forms'){const el=q('v6-import-result');if(el)el.innerHTML=empty(e.message);else v6Error(e.message)}else v6Error(e.message)}
},true);
document.addEventListener('change',ev=>{if(!eligible())return;
 const el=ev.target;if(el.dataset.v6Pick!==undefined&&v6ImportDraft){el.checked?v6ImportDraft.selected.add(el.dataset.v6Pick):v6ImportDraft.selected.delete(el.dataset.v6Pick);updatePick6();return}
 if(el.id==='v6-form-select'){v6FormChoice=el.value;v6ImportDraft=null;const r=q('v6-import-result');if(r)r.innerHTML='';return}
 if(el.id==='v6-data-file'&&active==='v6-data'){
  v6ImportDraft=null;const out=q('v6-import-result');if(out)out.innerHTML='';const text=q('v5-quiz-json'),status=q('v6-file-status'),file=el.files?.[0];if(!file)return;
  text.value='';status.textContent='Reading file…';const owner=state,tid=topicId;
  if(file.size>2e6){status.textContent='Choose a file smaller than 2 MB.';return}
  if(!/\.(csv|json)$/i.test(file.name)){status.textContent='Choose a .csv or .json question bank.';return}
  const isCurrent=()=>state===owner&&topicId===tid&&active==='v6-data'&&q('v6-data-file')===el&&el.files?.[0]===file;
  file.text().then(value=>{if(isCurrent()){text.value=value;status.textContent='Loaded '+file.name+'. Previewing questions…';dataPreview6();status.textContent='Loaded '+file.name+'. Review the import below.'}}).catch(()=>{if(isCurrent())status.textContent='Could not read this file. Paste its contents instead.'});return
 }
 if(active!=='reminders')return;
 if(el.id==='v6-email-kind'){const r=readReminderForm6();if(r){v6EmailKind=el.value;renderReminders6(r)}return}
 if(el.id==='v6-rem-calendar'){const x=q('v6-calendar-status');if(x)x.hidden=!el.checked}
 if(el.id==='v4-rem-weekly'){const x=q('v6-weekday-field');if(x)x.hidden=!el.checked}
 if(el.id.startsWith('v4-rem-')||el.id.startsWith('v6-rem-')){const r=readReminderForm6();if(r)renderReminders6(r)}
});
document.addEventListener('input',ev=>{if(!eligible())return;if(ev.target.id==='v5-quiz-json'&&active==='v6-data'){v6ImportDraft=null;const r=q('v6-import-result');if(r)r.innerHTML='';}});

// V8 — organized material scopes and direct review entry. Local preview only.
const b8=(label,a,cls='',attrs='')=>'<button type="button" class="btn '+cls+'" data-v8-action="'+a+'" '+attrs+'>'+bloomT(label)+'</button>';
const a8=(id)=>'data-v8-id="'+h(id)+'"';
const oldLib8=libraryPage,oldAdd8=addMaterial,oldHook8=modalHook,oldDecorate8=decorate,oldEnter8=enter;
let libTopic8='all',limit8=12,reviewOrigin8=null,scopeDraft8=null,addCourse8='',addTopic8='';
function store8(){const d=data();return d.v8??(d.v8={scopes:{},guideDismissed:false})}
function kind8(f){return /\.html?$/i.test(f.name)?'quiz':(['maps','quiz','cards','files'].includes(f.category)?f.category:'files')}
function linkKind8(l){try{const u=new URL(l.url);if(u.hostname==='forms.gle'||(u.hostname==='docs.google.com'&&u.pathname.startsWith('/forms/')))return 'quiz'}catch{}return ['maps','quiz','cards','files'].includes(l.category)?l.category:'files'}
const kindLabels8={files:'Files & notes',maps:'Mind maps',cards:'Flashcards',quiz:'Quizzes'};
function key8(owner,kind,id=''){return JSON.stringify([owner,kind,id])}
function records8(){
 const rows=[];
 for(const t of state.topics){
  const d=topicData(t.id),v=v5topic(t.id),c=course(t.course);if(!c)continue;
  const put=(kind,id,category,title,description,datum)=>rows.push({key:key8(t.id,kind,id),owner:t.id,course:c.id,kind,id,category,title,description,datum});
  if(d.note.trim())put('note','','files','Study notes','Written notes',d.note);
  v.files.forEach(f=>put('file',f.id,kind8(f),f.name,(kind8(f)==='quiz'?(/\.html?$/i.test(f.name)?'Interactive HTML quiz · manual score':'Saved quiz file · not a native question bank'):kind8(f)==='maps'?'Saved mind map · not editable':kind8(f)==='cards'?'Saved flashcard file · not a native deck':'File · '+f.source)+' · '+size5(f.file.size),f));
  d.links.forEach(l=>put('link',l.id,linkKind8(l),l.label,linkKind8(l)==='quiz'?'External quiz · opens original site':linkKind8(l)==='maps'?'External mind map · opens original site':linkKind8(l)==='cards'?'External flashcards · opens original site':'External link',l));
  v.maps.forEach(m=>put('map',m.id,'maps',m.root.title,'Editable mind map · '+nodeList(m.root).length+' nodes',m));
  if(d.cards.length)put('deck','','cards',t.title+' · Flashcards',d.cards.length+' cards · '+countMissed(t.id)+' to revisit',d.cards);
  if(v.questions.length)put('bank','','quiz',t.title+' · Quiz',v.questions.length+' native questions · automatic scoring',v.questions);
 }
 return rows;
}
function rec8(key){return records8().find(r=>r.key===key)}
function scope8(r){
 const ts=state.topics.filter(t=>t.course===r.course),saved=store8().scopes[r.key];
 if(saved?.mode==='course')return {mode:'course',ids:ts.map(t=>t.id)};
 const selected=new Set(saved?.ids||[]);selected.add(r.owner);
 const ids=ts.filter(t=>selected.has(t.id)).map(t=>t.id);
 return {mode:ids.length>1?'topics':'single',ids};
}
function linked8(r,tids){const s=scope8(r);return s.ids.some(id=>tids.includes(id))}
function forTopic8(id,category='all'){return records8().filter(r=>(category==='all'||r.category===category)&&linked8(r,[id]))}
function scopeText8(r){const s=scope8(r),c=course(r.course),names=s.ids.map(id=>topic(id)?.title).filter(Boolean);return c.code+' · '+(s.mode==='course'?'Entire course':s.ids.length>1?names.slice(0,2).join(' + ')+(names.length>2?' + '+(names.length-2)+' more':''):names[0]||'Topic')}
function scopeLabel8(r){const s=scope8(r);return s.mode==='course'?'Entire course':s.ids.length===1?'1 topic':s.ids.length+' topics'}
function setScope8(key,mode,ids=[]){
 const r=rec8(key);if(!r)throw Error('This material is no longer available.');
 if(!['single','topics','course'].includes(mode))throw Error('Choose a valid topic scope.');
 const available=new Set(state.topics.filter(t=>t.course===r.course).map(t=>t.id));
 const clean=[...new Set([r.owner,...(mode==='topics'?ids:[])])].filter(id=>available.has(id));
 store8().scopes[key]={mode:mode==='course'?'course':clean.length>1?'topics':'single',ids:clean};
 return scope8(r);
}
function scopePanel8(key){
 const r=rec8(key);if(!r)return notify('This material is no longer available.');
 const sc=scope8(r),ts=state.topics.filter(t=>t.course===r.course);
 active='v8-scope';scopeDraft8={state,key};
 panel('Link material to topics',h(r.title)+' · '+h(course(r.course).name),
 bloomMarkup('<div class="v8-scope-tip">Keep one material and find it wherever you study. Editing it updates the same copy.</div><div class="v8-scope-options">')+
 [['single','Original topic','Keep this material with '+topic(r.owner).title+'.'],['topics','Multiple topics','Choose related topics in this course.'],['course','Entire course','Also appears in future topics added to this course.']].map(([mode,label,desc])=>'<label class="v6-check-row"><input type="radio" name="v8-scope-mode" value="'+mode+'" '+(mode===sc.mode?'checked':'')+'><span><b>'+h(label)+'</b><small>'+h(desc)+'</small></span></label>').join('')+
 '</div><div id="v8-scope-topics" class="v8-scope-topics" '+(sc.mode==='topics'?'':'hidden')+bloomMarkup('><b>Choose topics</b>')+ts.map(t=>'<label class="v6-check-row"><input type="checkbox" data-v8-scope-topic="'+h(t.id)+'" '+(sc.ids.includes(t.id)?'checked ':'')+(t.id===r.owner?'disabled checked':'')+'><span>'+h(t.title)+(t.id===r.owner?bloomMarkup(' <small>Original topic</small>'):'')+'</span></label>').join('')+bloomMarkup('</div><p class="bp-note">The original topic stays linked. Removing a material deletes its single copy from every linked topic.')+(r.kind==='bank'||r.kind==='deck'?' This links the whole '+(r.kind==='bank'?'question bank':'flashcard deck')+', not individual questions.':'')+'</p><div class="bp-actions">'+b8('Cancel','library')+b8('Save linked topics','scope-save','primary')+'</div>');
}
function saveScope8(){
 if(!scopeDraft8||scopeDraft8.state!==state)throw Error('Open the material again.');
 const mode=document.querySelector('input[name="v8-scope-mode"]:checked')?.value;
 const ids=Array.from(document.querySelectorAll('[data-v8-scope-topic]:checked')).map(x=>x.dataset.v8ScopeTopic);
 setScope8(scopeDraft8.key,mode,ids);scopeDraft8=null;libOpen();notify('Linked topics updated. No duplicate files created.');
}
function activeScope8(){
 const courses=new Set(state.courses.map(c=>c.id));
 if(libCourse!=='all'&&!courses.has(libCourse))libCourse='all';
 const ts=state.topics.filter(t=>libCourse==='all'||t.course===libCourse);
 if(libTopic8!=='all'&&!ts.some(t=>t.id===libTopic8))libTopic8='all';
 return {ts,ids:libTopic8==='all'?ts.map(t=>t.id):[libTopic8]};
}
function filtered8(){
 const {ids}=activeScope8(),term=libSearch.trim().toLowerCase();
 return records8().filter(r=>linked8(r,ids)&&(libFilter==='all'||r.category===libFilter)&&(!term||[r.title,r.description,scopeText8(r),course(r.course)?.name,...scope8(r).ids.map(id=>topic(id)?.title)].join(' ').toLowerCase().includes(term)));
}
function openRecord8(key,mode='open'){
 const r=rec8(key);if(!r){notify('This material is no longer available.');return}
 topicId=r.owner;
 if(r.kind==='note')materials();
 else if(r.kind==='file')showFile5(r.id);
 else if(r.kind==='map'){mapRecall=false;mapCollapsed.clear();mapHidden.clear();mapView(r.id)}
 else if(r.kind==='deck'){if(mode==='practice')startSession('practice');else deck()}
 else if(r.kind==='bank'){if(mode==='practice')startQuiz();else bank6()}
 else if(r.kind==='link')notify('Use Open to visit the original resource.');
}
function row8(r,compact=false){
 const icon={files:'F',maps:'M',cards:'C',quiz:'Q'}[r.category];
 const link=r.kind==='link'?'<a class="btn" href="'+h(r.datum.url)+'" target="_blank" rel="noopener noreferrer">Open '+uiIcon('arrow',13)+'</a>':b8(r.kind==='deck'||r.kind==='bank'?'Manage':r.kind==='map'?'Open map':'Open','record','',a8(r.key));
 const practice=r.kind==='deck'||r.kind==='bank'?b8(r.kind==='deck'?'Practice':'Start quiz','record-practice','primary',a8(r.key)):'';
 return '<div class="v5-resource v8-resource"><div class="v5-res-icon" aria-hidden="true">'+icon+'</div><div class="v5-resource-copy"><b>'+h(r.title)+'</b><small>'+h(scopeText8(r))+'</small><small>'+h(r.description)+'</small></div><div class="v5-resource-actions">'+(compact?'':b8(scope8(r).mode==='single'?'Link topics':scopeLabel8(r)+' · Edit','scope','v8-topic-button',a8(r.key)+' aria-label="'+h('Edit linked topics for '+r.title)+'" title="Edit linked topics"'))+link+practice+(compact?'':r.kind==='link'?b8('Remove','link-remove','v8-topic-button',a8(r.key)):'')+'</div></div>';
}
function libOpen8(id=''){
 const previous=reviewOrigin8;closeModal();reviewOrigin8=previous;
 if(topic(id)){const t=topic(id);topicId=id;libCourse=t.course;libTopic8=id;libFilter='all';libSearch='';limit8=12}
 else if(!topic())topicId=chosenTopic();
 setPage('library');
}
libOpen=libOpen8;
function guide8(){
 return '<section class="v8-guide"><img src="'+PREVIEW_ASSETS['owl-study.png']+bloomMarkup('" width="56" height="56" alt=""><div><h3>Your materials, ready when you review.</h3><p>Save a material once, link it to course topics, then open it from your scheduled review.</p><div class="v8-guide-steps"><span>1. Add a material</span><span>2. Link topics</span><span>3. Review and reflect</span></div><div class="bp-actions">')+b8('Try a study walkthrough','guide','primary')+b8('Dismiss','guide-dismiss','v8-topic-button')+'</div></div></section>';
}
function libraryPage8(){
 const root=q('view');if(tier!=='plus')return oldLib8();
 if(!state.topics.length){root.innerHTML=bloomMarkup('<div class="heading"><h1>Study Library</h1></div><section class="panel">')+empty('Add a course and topic to start your library.')+button('Open Courses','page','primary','data-v4-page="courses"')+(storageBeta?b8('Manage uploaded files','beta-manage'):'')+'</section>';return}
 const {ts,ids}=activeScope8(),all=records8().filter(r=>linked8(r,ids)),rows=filtered8(),counts=[all.filter(r=>r.category==='files').length,all.filter(r=>r.category==='maps').length,all.filter(r=>r.category==='cards').length,all.filter(r=>r.category==='quiz').length];
 const used=storageBeta?betaCurrent.files.reduce((n,f)=>n+Number(f.size_bytes),0):Object.values(v5store().topics).flatMap(x=>x.files).reduce((n,f)=>n+f.file.size,0);
 const filters=[['all','All materials'],...Object.entries(kindLabels8)];
 root.innerHTML=bloomMarkup('<div class="heading v5-head"><div><h1>Study Library</h1><p>Everything you study, in the right place.</p></div>')+b8('+ Add material','add','primary')+'</div>'+
 (reviewOrigin8?'<div class="v8-return-inline">'+b8('Return to review','return-review','primary')+'</div>':'')+
 (!store8().guideDismissed?guide8():'')+
 bloomMarkup('<section class="panel v5-library"><div class="v5-selects"><div class="field"><label for="v8-lib-course">Course</label><select id="v8-lib-course"><option value="all" ')+(libCourse==='all'?'selected':'')+bloomMarkup('>All courses</option>')+options(state.courses,libCourse,c=>c.code+' · '+c.name)+bloomMarkup('</select></div><div class="field"><label for="v8-lib-topic">Topic</label><select id="v8-lib-topic"><option value="all" ')+(libTopic8==='all'?'selected':'')+bloomMarkup('>All topics</option>')+options(ts,libTopic8,t=>(libCourse==='all'?course(t.course).code+' · ':'')+t.title)+'</select></div></div>'+
 '<div class="v5-summary">'+counts.map((n,i)=>'<div><b>'+n+'</b><small>'+['Files & notes','Mind maps','Flashcard materials','Quizzes'][i]+'</small></div>').join('')+'</div>'+
 bloomMarkup('<div class="v5-filterbar"><div class="v5-tabs" role="group" aria-label="Material types">')+filters.map(([id,label])=>b8(label,'filter',libFilter===id?'active':'',a8(id)+' aria-pressed="'+(libFilter===id)+'"')).join('')+bloomMarkup('</div><input type="search" id="v8-lib-search" placeholder="Search across selected courses" aria-label="Search all materials in selected courses" value="')+h(libSearch)+'"></div>'+
 '<div class="v8-results-label">'+rows.length+' material'+(rows.length===1?'':'s')+' found</div><div id="v5-resources" class="v5-resources">'+(rows.slice(0,limit8).map(r=>row8(r)).join('')||empty(libSearch?'No matching materials. Try another search or clear filters.':'No materials in this selection yet.'))+'</div>'+
 (rows.length>limit8?'<div class="bp-actions">'+b8('Show more materials','more')+'</div>':'')+
 bloomMarkup('</section><section class="panel v5-study-next"><div><h2>Ready to review?</h2><p>Practice at your own pace, then rate your understanding as usual.</p></div><div class="bp-actions">')+(libTopic8!=='all'?b8('Study this topic','study-topic','primary',a8(libTopic8)):b8('Go to today’s reviews','today','primary'))+b8('Practice history','history')+'</div></section>'+
 (storageBeta?bloomMarkup('<details class="v8-storage"><summary>Storage & account information</summary><p>')+size5(used)+' of 60 MB used across semesters · 20 MB per file. Your materials are private to your account. '+(paymentMode?'Manage Calendar &amp; reminders from Calendar or Settings. ':'Calendar and reminders are not connected in storage beta. ')+(paymentMode?'Plus access is verified by the server.':'Payment is not connected in storage beta.')+'</p><div class="v8-storage-actions">'+b8('Manage uploaded files','beta-manage')+b8('Download materials','export')+'</div></details>':bloomMarkup('<details class="v8-storage"><summary>Storage & preview information</summary><p>')+size5(used)+bloomMarkup(' of 60 MB used in this preview · Up to 20 MB per file. Shared materials count only once. Use Download on a saved file to keep a copy.</p><p>Files and linked topics stay in this browser tab and reset on reload. No live account, payment, email delivery or cloud storage is connected.</p><div class="v8-storage-actions">')+b8('Download materials','export')+'</div></details>')+'<div class="v8-storage-actions">'+b8('Plus guide','guide','v8-topic-button')+'</div>';
}
libraryPage=libraryPage8;window.BloomPlus.libraryPage=libraryPage8;
function addDestination8(){
 active='v8-destination';const cs=state.courses.filter(c=>state.topics.some(t=>t.course===c.id));
 if(!cs.length){return panel('Add a material','Add a topic to your Bloom workspace first.',button('Open Courses','page','primary','data-v4-page="courses"'))}
 if(!cs.some(c=>c.id===addCourse8))addCourse8=cs[0].id;
 const ts=state.topics.filter(t=>t.course===addCourse8);if(!ts.some(t=>t.id===addTopic8))addTopic8=ts[0].id;
 panel('Where should this material go?','Choose the original topic. After saving, use its linked-topics button to connect additional topics or the whole course.',
 bloomMarkup('<div class="v5-selects"><div class="field"><label for="v8-add-course">Course</label><select id="v8-add-course">')+options(cs,addCourse8,c=>c.code+' · '+c.name)+bloomMarkup('</select></div><div class="field"><label for="v8-add-topic">Topic</label><select id="v8-add-topic">')+options(ts,addTopic8,t=>t.title)+'</select></div></div><div class="bp-actions">'+b8('Cancel','library')+b8('Choose material type','add-continue','primary')+'</div>');
}
function openAdd8(){
 if(libTopic8!=='all'&&topic(libTopic8)){topicId=libTopic8;libFilter='all';libSearch='';oldAdd8();return}
 addCourse8=libCourse!=='all'?libCourse:topic()?.course||'';addTopic8=topic()?.id||'';addDestination8();
}
function reviewChooser8(id,category,fromReview=true){
 const t=topic(id);if(!t)return;if(fromReview)reviewOrigin8=id;topicId=id;
 const rs=forTopic8(id,category);if(rs.length===1&&rs[0].kind!=='link'){openRecord8(rs[0].key,['deck','bank'].includes(rs[0].kind)?'practice':'open');return}
 active='v8-review-materials';panel(kindLabels8[category]||'Study materials',h(t.title),'<div class="v5-resources">'+(rs.map(r=>row8(r,true)).join('')||empty('No materials linked yet.'))+'</div><div class="bp-actions">'+b8('Open topic library',reviewOrigin8?'review-library':'topic-library','',a8(id))+(reviewOrigin8?b8('Return to review','return-review','primary'):b8('Back to study topic','study-topic','primary',a8(id)))+'</div>');
}

const oldHub8=hub;
hub=function(id=''){
 if(tier!=='plus')return oldHub8(id);
 topicId=chosenTopic(id);const t=topic();if(!t)return oldHub8(id);const c=course(t.course),rs=forTopic8(t.id);active='hub';
 const rows=[['files','Open topic library','Files, notes and saved links',true],['maps','Recall with a mind map',rs.filter(r=>r.category==='maps').length+' saved maps',false],['cards','Practice flashcards',rs.filter(r=>r.kind==='deck').reduce((n,r)=>n+r.datum.length,0)+' native cards · '+rs.filter(r=>r.category==='cards'&&r.kind!=='deck').length+' saved resources',false],['quiz','Take a quiz',rs.filter(r=>r.category==='quiz').length+' saved quiz materials',false],['exams','Assessment practice','Practice across assigned topics',true]];
 const cards=rows.map(([k,label,desc,always])=>{const has=rs.some(r=>r.category===k),act=k==='files'?'topic-library':k==='exams'?'hub-exams':has?'hub-kind':'topic-library',bid=act==='hub-kind'?k:t.id;return '<button type="button" class="v5-add-option" data-v8-action="'+act+'" '+a8(bid)+' data-v8-topic="'+h(t.id)+'"><b>'+label+'</b><small>'+h(desc)+(!always&&!has?' · Add in library':'')+'</small><span>→</span></button>'}).join('');
 panel('Study this topic',h(t.title)+' · Choose how you want to review.',bloomMarkup('<div class="v5-selects"><div class="field"><label for="v4-course">Course</label><select id="v4-course">')+options(state.courses,c.id,x=>x.code+' · '+x.name)+bloomMarkup('</select></div><div class="field"><label for="v4-topic">Topic</label><select id="v4-topic">')+options(state.topics.filter(x=>x.course===c.id),t.id,x=>x.title)+'</select></div></div>'+v5context(t)+'<div class="v5-add-grid v7-study-picker">'+cards+'</div><div class="bp-actions">'+b8('Practice history','history')+(countMissed(t.id)?button('Retry missed cards','retry'):'')+(scheduled(t)===today?button('Return to review','rate-review','primary','data-v4-id="'+h(t.id)+'"'):'')+bloomMarkup('</div><p class="bp-note">Practice complements your original Bloom review. Rate your understanding when you finish.</p>'));
};

function reviewBlock8(t){
 const all=forTopic8(t.id),cats=['files','maps','cards','quiz'];
 const names={files:'Files & notes',maps:'Mind maps',cards:'Flashcards',quiz:'Quizzes'};
 return bloomMarkup('<section class="v8-review-entry"><div class="v8-review-head"><div><b>Study materials</b><p>Recall or practise before rating your review.</p></div><span class="bp-plus-tag">Plus</span></div><div class="v8-review-links">')+cats.filter(c=>all.some(r=>r.category===c)).map(c=>b8('<span>'+h(names[c])+'</span><small>'+all.filter(r=>r.category===c).length+'</small>','review-kind','v8-review-link','data-v8-topic="'+h(t.id)+'" '+a8(c))).join('')+'</div><div class="bp-actions">'+b8(all.length?'Open topic library':'Add study materials','review-library','',a8(t.id))+'</div></section>';
}
modalHook=function(title){
 oldHook8(title);
 const m=q('modal');if(!m||tier!=='plus')return;
 if(title==='Review session'){
  const t=topic(m.querySelector('[data-rate]')?.dataset.tid),old=m.querySelector('.v4-review-entry');if(!t||!old)return;
  const rating=m.querySelector('.rating'),head=old.previousElementSibling?.previousElementSibling;
  if(head?.tagName==='H3'){old.remove();head.insertAdjacentHTML('beforebegin',reviewBlock8(t))}else old.outerHTML=reviewBlock8(t);
 }else{
  const body=m.querySelector('.v4-dialog');if(!body)return;
  let r=null;
  if(active==='v5-file'){const fileId=body.querySelector('[data-v5-action="download"]')?.dataset.v5Id;if(fileId)r=rec8(key8(topicId,'file',fileId))}
  else if(active==='v5-map')r=rec8(key8(topicId,'map',mapId));
  else if(active==='deck')r=rec8(key8(topicId,'deck'));
  else if(active==='v5-quiz')r=rec8(key8(topicId,'bank'));
  else if(active==='materials')r=rec8(key8(topicId,'note'));
  if(r&&!body.querySelector('[data-v8-action="scope"]'))body.insertAdjacentHTML('beforeend','<div class="v8-storage-actions">'+b8('Link topics · '+scopeLabel8(r),'scope','',a8(r.key))+'</div>');
  if(reviewOrigin8&&topic(reviewOrigin8)&&!body.querySelector('[data-v8-action="return-review"]'))body.insertAdjacentHTML('beforeend','<div class="v8-return-inline">'+b8('Return to review','return-review','primary')+'<small>'+h(topic(reviewOrigin8)?.title||'')+' · Rate your understanding when you’re ready.</small></div>');
 }
};
window.BloomPlus.modalHook=modalHook;
window.BloomPlus.onClose=()=>{reviewOrigin8=null;scopeDraft8=null};
function returnReview8(){const id=reviewOrigin8;reviewOrigin8=null;if(topic(id))reviewTopic(id);else notify('Choose a scheduled review from Overview.')}
function walkthrough8(step=0){
 active='v8-guide';const steps=[['Keep resources together','Upload a lecture file, save a link or import a quiz. Choose its original course topic.'],['Connect related topics','Click the topic label beside a material. Link it to several topics or the whole course without uploading it twice.'],['Study from your schedule','Open today’s review. Use the linked materials and then rate Again, Hard, Good or Easy as usual.']];
 const [title,desc]=steps[step];panel('Get started with Bloom Plus',bloomText`One simple workflow · ${step+1} of 3`,
 '<div class="v8-walk-steps">'+steps.map((x,i)=>'<span class="'+(i===step?'active':'')+'"></span>').join('')+'</div><div class="v4-summary"><img src="'+PREVIEW_ASSETS[step===2?'owl-complete.png':'owl-study.png']+bloomMarkup('" width="78" height="78" alt=""><h3>') +h(bloomT(title))+'</h3><p>'+h(bloomT(desc))+'</p></div><div class="bp-actions">'+(step?b8('Back','guide-step','',a8(step-1)):'')+b8(step===2?'Try a review':'Next','guide-step','primary',a8(step+1))+b8('Skip for now','guide-skip')+'</div>');
}
function tryReview8(){
 store8().guideDismissed=true;const t=forDate(today).find(t=>forTopic8(t.id).length)||forDate(today)[0];
 if(t){closeModal();setPage('dashboard');reviewTopic(t.id)}else{closeModal();setPage('dashboard');notify('Open a scheduled review from today’s study plan when one is available.')}
}

// Shared question banks and decks are used once per mapped assessment.
// A bank also linked to other topics remains a full bank; no question-level matching is implied.
function mapped8(e,category){
 const ids=examTopics(e).map(t=>t.id);return records8().filter(r=>r.category===category&&['deck','bank'].includes(r.kind)&&linked8(r,ids));
}
exams=function(){
 active='exams';const es=state.exams.filter(e=>e.date>=today).sort((a,b)=>a.date.localeCompare(b.date));
 if(!es.some(e=>e.id===examId))examId=es[0]?.id||'';const e=es.find(x=>x.id===examId);
 if(!e)return panel('Assessment practice','Practice using materials linked to your mapped assessment topics.',empty('No upcoming assessment. Add one and map its topics first.')+back5());
 const ts=examTopics(e),decks=mapped8(e,'cards'),banks=mapped8(e,'quiz'),nc=decks.reduce((n,r)=>n+r.datum.length,0),nq=banks.reduce((n,r)=>n+r.datum.length,0);
 const extra=[...decks,...banks].some(r=>scope8(r).ids.some(id=>!ts.some(t=>t.id===id)));
 panel('Assessment practice','Practice from the topics mapped to your assessment.',
 bloomMarkup('<div class="field"><label for="v4-exam">Assessment</label><select id="v4-exam">')+options(es,examId,x=>course(x.course).code+' · '+x.name+' · '+fmt(x.date))+'</select></div><div class="bp-metrics"><div><b>'+ts.length+bloomMarkup('</b><small>Mapped topics</small></div><div><b>')+nc+bloomMarkup('</b><small>Available flashcards</small></div><div><b>')+nq+bloomMarkup('</b><small>Native quiz questions</small></div></div><div class="bp-actions">')+(nc?b8('Practice flashcards','exam-cards','primary'):'')+(nq?b8('Start exam quiz','exam-quiz','primary'):'')+'</div>'+
 (extra?bloomMarkup('<p class="bp-note">A shared deck or bank covers multiple topics, including topics outside this assessment. Its full contents are included once; check relevance before practising.</p>'):bloomMarkup('<p class="bp-note">Each linked deck and bank is included once. Practice coverage is not an exam-readiness prediction.</p>'))+
 bloomMarkup('<h3>Mapped topics</h3><div class="bp-list">')+(ts.map(t=>{const rs=forTopic8(t.id);return '<div class="bp-row"><div><b>'+h(t.title)+'</b><small>'+rs.filter(r=>r.kind==='deck').reduce((n,r)=>n+r.datum.length,0)+' cards · '+rs.filter(r=>r.kind==='bank').reduce((n,r)=>n+r.datum.length,0)+' questions</small></div>'+b8('Open topic','topic-library','',a8(t.id))+'</div>'}).join('')||empty('No topics are mapped to this assessment yet.'))+'</div><div class="bp-actions">'+button('Open Assessments','page','','data-v4-page="assessments"')+back5()+'</div>');
};
function examStart8(category){const e=state.exams.find(e=>e.id===examId);if(!e)return;const rs=mapped8(e,category),ids=[...new Set(rs.map(r=>r.owner))];if(!ids.length)return notify('Add practice materials first.');if(category==='cards')startSession('exam',ids);else startQuiz(ids,null,'Exam practice · '+e.name)}
const previousReminder8=reminderContent6;
reminderContent6=function(r,plus=tier==='plus'){
 const result=previousReminder8(r,plus);if(!plus||!r.practice)return result;
 const present=result.out.some(x=>x.kind==='practice');if(present)return result;
 const records=records8().filter(x=>['deck','bank'].includes(x.kind)&&scope8(x).mode!=='single');
 for(const resource of records){
  let missed=0;if(resource.kind==='deck')missed=countMissed(resource.owner);
  else{const attempt=v5store().results.slice().reverse().find(a=>!a.external&&a.entries?.some(e=>e.tid===resource.owner));missed=attempt?.entries.filter(e=>e.tid===resource.owner&&!e.correct).length||0}
  if(!missed)continue;
  const linked=scope8(resource).ids.map(topic).filter(Boolean).find(t=>examLinks(t).some(e=>dayDiff(e.date,today)<=r.lead));
  if(linked){result.out.push({title:'Revisit linked practice before your exam',detail:resource.title+' · '+missed+' to revisit · '+linked.title,kind:'practice',time:result.when.time,action:'topic',id:linked.id});break}
 }
 return result;
};
async function export8(key){const r=rec8(key);if(!r)return;if(r.kind==='file')saveDownload(storageBeta?await betaBlob(r.datum):r.datum.file,r.datum.name);else{let content,ext;if(r.kind==='link'){content=r.datum.url;ext='txt'}else if(r.kind==='note'){content=r.datum;ext='txt'}else if(r.kind==='deck'){const quote=s=>'"'+String(s).replace(/"/g,'""')+'"';content='Question,Answer\n'+r.datum.map(c=>quote(c.front)+','+quote(c.back)).join('\n');ext='csv'}else if(r.kind==='map'){const walk=n=>({title:n.title,children:n.children.map(walk)});content=JSON.stringify(walk(r.datum.root),null,2);ext='json'}else if(r.kind==='bank'){content=JSON.stringify(r.datum.map(({question,choices,answer,explanation})=>({question,choices,answer,explanation})),null,2);ext='json'}if(content!==undefined)saveDownload(new Blob([content],{type:ext==='json'?'application/json':'text/plain'}),r.title.replace(/[^\p{L}\p{N} _-]/gu,'_')+'.'+ext)}}
function libraryExport8(){active='v8-export';const rs=filtered8();panel('Download materials','Download a copy from your current library selection. Files remain in Bloom.', '<div class="bp-list">'+(rs.map(r=>'<div class="bp-row"><div><b>'+h(r.title)+'</b><small>'+h(scopeText8(r))+'</small></div>'+b8('Download','export-record','',a8(r.key))+'</div>').join('')||empty('No materials in this selection.'))+'</div><div class="bp-actions">'+b8('Back to library','library','primary')+'</div>')}
document.addEventListener('click',async ev=>{if(!eligible())return;
 const btn=ev.target.closest('[data-v8-action]');if(!btn)return;ev.preventDefault();const a=btn.dataset.v8Action,id=btn.dataset.v8Id;
 if(tier!=='plus')return offer('hub',topicId);
 try{
 if(a==='add')openAdd8();else if(a==='destination'){addCourse8=topic()?.course||'';addTopic8=topic()?.id||'';addDestination8()}else if(a==='add-continue'){topicId=addTopic8;libCourse=addCourse8;libTopic8=addTopic8;libFilter='all';libSearch='';oldAdd8()}
 else if(a==='filter'){libFilter=id;limit8=12;libraryPage()}else if(a==='more'){limit8+=12;libraryPage()}
 else if(a==='record'||a==='record-practice')openRecord8(id,a==='record-practice'?'practice':'open');
 else if(a==='scope')scopePanel8(id);else if(a==='scope-save')saveScope8();else if(a==='library')libOpen();
 else if(a==='link-remove'){const r=rec8(id);if(r?.kind==='link'&&confirm('Remove this link from all linked topics?')){const d=topicData(r.owner);d.links=d.links.filter(l=>l.id!==r.id);delete store8().scopes[r.key];libraryPage()}}
 else if(a==='review-kind'||a==='hub-kind')reviewChooser8(btn.dataset.v8Topic,id,a==='review-kind');else if(a==='review-library'){reviewOrigin8=id;libOpen(id)}
 else if(a==='return-review')returnReview8();else if(a==='topic-library')libOpen(id);
 else if(a==='study-topic')hub(id);else if(a==='hub-exams')exams();else if(a==='history')activity();else if(a==='today'){closeModal();setPage('dashboard')}
 else if(a==='guide')walkthrough8();else if(a==='guide-step'){if(Number(id)>=3)tryReview8();else walkthrough8(Number(id))}
 else if(a==='guide-dismiss'||a==='guide-skip'){store8().guideDismissed=true;closeModal();if(page==='library')libraryPage()}
 else if(a==='exam-cards')examStart8('cards');else if(a==='exam-quiz')examStart8('quiz');
 else if(a==='beta-manage')betaManage();
 else if(a==='beta-close')closeModal();
 else if(a==='beta-download'){const f=betaCurrent.files.find(f=>f.id===id);if(f)saveDownload(await betaBlob(betaFile(f)),f.name)}
 else if(a==='beta-delete'){if(confirm('Permanently remove this uploaded file?')){const s=betaCurrent;await betaRemove(id);if(betaLive(s))betaManage()}}
 else if(a==='beta-refresh'){const s=betaCurrent;await betaBusy(s,async()=>{const r=await betaRequest(s,encodeURIComponent(s.semester));betaManifest(s,r.files)});if(betaLive(s))betaManage()}
 else if(a==='export')libraryExport8();else if(a==='export-record')await export8(id);
 }catch(err){notify(err.message||'Something went wrong.')}
},true);
document.addEventListener('change',ev=>{if(!eligible())return;
 const el=ev.target;
 if(el.id==='v8-lib-course'){libCourse=el.value;libTopic8='all';limit8=12;libraryPage()}
 else if(el.id==='v8-lib-topic'){libTopic8=el.value;limit8=12;libraryPage()}
 else if(el.id==='v8-add-course'){addCourse8=el.value;addTopic8='';addDestination8()}
 else if(el.id==='v8-add-topic')addTopic8=el.value;
 else if(el.name==='v8-scope-mode'){const list=q('v8-scope-topics');if(list)list.hidden=el.value!=='topics'}
});
document.addEventListener('input',ev=>{if(!eligible())return;if(ev.target.id==='v8-lib-search'){libSearch=ev.target.value;limit8=12;const pos=ev.target.selectionStart;libraryPage();const next=q('v8-lib-search');next?.focus();try{next?.setSelectionRange(pos,pos)}catch{}}});

// R28 live integration: only in the real paid localhost workspace, not sample or R25.
const calRoot='/api/calendar/google',calSessions=new Map();
let calCurrent=null,calReturn=paymentMode?new URLSearchParams(location.search).get('calendar'):null;
if(calReturn){const url=new URL(location.href);url.searchParams.delete('calendar');history.replaceState(null,'',url.pathname+url.search+url.hash)}
const calEligible=()=>paymentMode&&!!betaKey()&&window.BloomCloud?.libraryReady===true;
const calKey=()=>calEligible()?betaKey():'';
const calLive=s=>s&&calCurrent===s&&calKey()===s.key;
const calDefault=()=>({days:30,types:['review','prep','extra','assessment','deadline'],popup:false,email:false,lead:3,time:'19:00',auto:false,zone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'});
const calBtn=(label,action,primary=false,disabled=false)=>'<button type="button" class="btn '+(primary?'primary':'')+'" data-r27-action="'+action+'" '+(disabled?'disabled':'')+'>'+h(bloomT(label))+'</button>';
const calDialogOpen=()=>modalIsOpen()&&!!q('r27-calendar-dialog');
async function calRequest(s,path='',body){
 const r=await fetch(calRoot+path,{method:body===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',headers:{'X-Bloom-Account':s.account,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});
 let x;try{x=await r.json()}catch{throw Error('Calendar API unavailable. Start the updated Express server.')}
 if(!r.ok){const e=Error(x.message||'Calendar operation failed.');e.code=x.code;throw e}return x;
}
async function calLoad(s,force=false){
 if(!calLive(s)||s.loading||s.busy||(!force&&s.status))return;
 s.loading=true;s.error='';
 try{s.status=await calRequest(s,'?semester='+encodeURIComponent(s.semester));s.prefs={...calDefault(),...s.status.prefs};s.paused=false}
 catch(e){s.error=e.message;s.paused=true}
 finally{s.loading=false;if(calLive(s)){calBadge(s);if(calDialogOpen())calPanel(s)}}
}
function calEnsure(){
 const key=calKey();
 if(!key){calCurrent=null;return}
 if(calCurrent?.key===key)return;
 let s=calSessions.get(key);
 if(!s){s={key,account:storageScope,semester:state.semesterId,prefs:calDefault(),status:null,error:'',busy:false,loading:false,paused:false,lastPayload:'',lastPoll:0,changes:[],preserved:0};calSessions.set(key,s)}
 calCurrent=s;void calLoad(s);
 if(calReturn){
  const messages={connected:'Google Calendar connected. Choose what to sync, then select Sync now.',cancelled:'Calendar connection cancelled.',invalid:'Connection expired. Please try again.',account:'Choose the Google account you use to sign in to Bloom.',consent:'Calendar permission was not granted. Try again.',failed:'Calendar connection failed. Check OAuth setup and try again.'};
  const message=messages[calReturn]||'Calendar connection finished. Check its status.';calReturn=null;
  setTimeout(()=>{if(calLive(s)){setPage('calendar');calPanel(s);notify(message)}},100);
 }
}
function calBadge(s=calCurrent){
 const el=q('r27-calendar-status');if(!el||!calLive(s))return;
 el.textContent=s.busy?'Syncing…':s.loading?'Checking connection…':s.error?s.error:s.status?.connected?(s.changes?.length?s.changes.length+' calendar change'+(s.changes.length===1?'':'s')+' to review':s.preserved?'Moved Google events need attention':s.status.lastSync?'Last synced '+new Date(s.status.lastSync).toLocaleString():'Ready to sync'):'Not connected';
}
function calRead(){
 const days=Number(q('r27-days').value),selected=[...q('r27-calendar-dialog').querySelectorAll('[data-r27-type]:checked')].map(e=>e.dataset.r27Type);
 if(!selected.length)throw Error('Choose at least one event type.');
 if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(q('r28-time').value))throw Error('Choose a valid reminder time.');
 return {days,types:selected,popup:q('r27-popup').checked,email:q('r27-email').checked,lead:Number(q('r27-lead').value),auto:q('r27-auto').checked,time:q('r28-time').value,zone:calCurrent?.prefs.zone||Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'};
}
function calEvents(p){
 // Preserve the original scheduler exactly. Resolve rare repeated IDs across
 // dates without modifying the source objects or any planner data.
 const entries=calendarEntries(p.days,p.types),counts=new Map();
 entries.forEach(e=>counts.set(e.id,(counts.get(e.id)||0)+1));
 return entries.map((e,i)=>({id:counts.get(e.id)>1?e.id+':'+e.date+':'+entries.slice(0,i).filter(x=>x.id===e.id&&x.date===e.date).length:e.id,date:e.date,title:String(e.title).slice(0,500),type:e.type,minutes:Number(e.minutes)||0}));
}
function calPayload(s,p){
 return {semester:s.semester,revision:window.BloomCloud?.calendarRevision,from:today,prefs:p,events:calEvents(p)};
}
// A proposal never writes the planner until the user confirms it.
// Assessment date edits may replan flexible work, but may not introduce
// new preparation shortages or displace an explicitly placed review.
function calExamRisks(days){
 const current=plan(),risks=new Map();
 for(const t of current.unplaced)risks.set('review:'+t.id,'A pending review would lose its study slot.');
 for(const [id,info] of Object.entries(current.distribution.byExam))for(const tid of info.missing)risks.set('prep:'+id+':'+tid,'There is not enough time to prepare all mapped exam topics.');
 for(const d of days){
  const p=fixedPrepPlanFor(d);
  for(const g of p.conflicts)for(const item of g.items)risks.set('fixed:'+item.key,'Required exam preparation would exceed the study limit on '+fmt(d)+'.');
  for(const g of p.missed)for(const item of g.items)risks.set('missed:'+item.key,'Required preparation would move into the past.');
  for(const x of p.extraConflicts)risks.set('extra:'+x.id,'An extra study session would no longer fit on '+fmt(d)+'.');
 }
 return risks;
}
function calExamCheck(e,to){
 const prev=e.date,cache=planCache,days=[...new Set([addDays(prev,-2),addDays(prev,-1),addDays(to,-2),addDays(to,-1)])];
 try{
  const before=calExamRisks(days),pinned=state.topics.filter(t=>t.manualDate&&scheduled(t)===t.manualDate);
  e.date=to;planCache=null;
  const after=calExamRisks(days),newRisk=[...after].find(([key])=>!before.has(key));
  if(newRisk)return {ok:false,reason:newRisk[1]+' Edit the assessment in Bloom to resolve this.'};
  if(pinned.some(t=>scheduled(t)!==t.manualDate))return {ok:false,reason:'A manually scheduled review would move. Edit the assessment in Bloom to resolve this.'};
  return {ok:true,reason:'Assessment date can change. Flexible preparation and reviews may be replanned.'};
 }finally{e.date=prev;planCache=cache}
}
function calMoveCheck(c,p,entries=calEvents(p)){
 const current=entries.find(e=>e.id===c.id&&e.type===c.type);
 if(!current||current.date!==c.from)return {ok:false,reason:'Your Bloom plan has changed. Sync again to review the latest dates.'};
 if(!validDate(c.to)||c.to<today)return {ok:false,reason:'This date is in the past. Keep the Bloom date or choose a future date in Google.'};
 if(c.to>=addDays(today,p.days))return {ok:false,reason:'The new date is outside this sync window. Choose a longer sync window and sync again.'};
 if(c.type==='review'){
  const t=state.topics.find(t=>'review-'+t.id===c.id);
  return t?checkCalendarMove(t,c.to):{ok:false,reason:'This review is no longer available.'};
 }
 if(c.type==='extra'){
  const x=state.extraSessions.find(x=>'extra-'+x.id===c.id&&!x.done);
  if(!x)return {ok:false,reason:'This extra study session is no longer available.'};
  const check=checkExtraRoom(c.to,x.minutes,x.id,false);
  return {ok:check.ok,reason:check.ok?'Study capacity is available.':check.text};
 }
 if(c.type==='deadline')return {ok:(state.deadlines||[]).some(x=>'deadline-'+x.id===c.id&&!x.done),reason:'Only the due date changes. Existing deadline time and notes are kept.'};
 if(c.type==='class')return {ok:state.topics.some(t=>'class-'+t.id===c.id),reason:'Only the class date changes. Existing learning history is kept.'};
 if(c.type==='assessment'){const e=state.exams.find(x=>'assessment-'+x.id===c.id);return e?calExamCheck(e,c.to):{ok:false,reason:'This assessment is no longer available.'}}
 return {ok:false,reason:'Required exam preparation is scheduled by Bloom. Change the assessment in Bloom instead.'};
}
function calChanges(s){
 const changes=s.changes||[];
 if(!changes.length&&!s.preserved)return '';
 const entries=changes.length?calEvents(s.prefs):[];
 return '<div class="bp-result"><h3>'+(changes.length?'Review calendar changes ('+changes.length+')':'Calendar changes')+'</h3>'+
 (changes.length?bloomMarkup('<p>Google proposed new dates. Choose which to use; nothing in your study plan changes automatically.</p><div class="bp-list">')+changes.slice(0,12).map(c=>{
  const check=calMoveCheck(c,s.prefs,entries);
  return '<div class="bp-row r28-change"><div><b>'+h(c.title)+bloomMarkup('</b><small>Bloom: ')+h(fmt(c.from))+' → Google: '+h(fmt(c.to))+'</small>'+(c.both?bloomMarkup('<small>Both calendars changed this date.</small>'):'')+
  '<small class="r28-check '+(check.ok?'':'blocked')+'">'+h(check.reason)+'</small></div><div class="bp-actions">'+calBtn('Apply change','apply:'+c.token,true,s.busy||!s.status?.active||!check.ok)+calBtn('Keep Bloom date','keep:'+c.token,false,s.busy||!s.status?.active)+'</div></div>';
 }).join('')+'</div>'+(changes.length>12?bloomMarkup('<p class="bp-note">Showing the first 12 changes. Resolve these to view the rest.</p>'):''):'')+
 (s.preserved?'<p class="bp-note">'+h(s.preserved)+' moved Google event(s) no longer match the selected Bloom plan and were left untouched in Google. Check them there.</p>':'')+'</div>';
}
async function calReview(s,token,apply){
 if(!calLive(s)||s.busy||!s.status?.active)return;
 const proposal=s.changes.find(c=>c.token===token);
 if(!proposal)throw Error('This change is no longer current. Sync again.');
 if(!apply){await calSync(s,s.prefs,true,token);return}
 const payload=calPayload(s,s.prefs);
 if(!payload.revision)throw Error('Wait for Bloom to finish saving, then try again.');
 s.busy=true;calBadge(s);if(calDialogOpen())calPanel(s);let applied=false;
 try{
  // Re-read without modifying Google. A stale decision is never applied.
  const response=await calRequest(s,'/sync',{...payload,check:true});
  if(!calLive(s)||!calDialogOpen())return;
  s.changes=response.changes||[];s.preserved=response.preserved||0;
  const fresh=s.changes.find(c=>c.token===token);
  if(!fresh||window.BloomCloud?.calendarRevision!==payload.revision||JSON.stringify(calPayload(s,s.prefs))!==JSON.stringify(payload))throw Error('The plan changed. Sync again and review the latest dates.');
  const check=calMoveCheck(fresh,s.prefs);
  if(!check.ok)throw Error(check.reason);
  let ok=false;
  if(fresh.type==='review'){
   const t=state.topics.find(t=>'review-'+t.id===fresh.id);
   ok=moveCalendarTopic(t.id,fresh.to);
  }else if(fresh.type==='extra'){
   const x=state.extraSessions.find(x=>'extra-'+x.id===fresh.id);
   ok=saveExtraSession({...x,date:fresh.to,allowReplan:false},x.id);
  }else if(fresh.type==='deadline'){
   const x=state.deadlines.find(x=>'deadline-'+x.id===fresh.id);
   ok=saveDeadline({...x,date:fresh.to},x.id);
  }else if(fresh.type==='assessment'){
   const e=state.exams.find(x=>'assessment-'+x.id===fresh.id);e.date=fresh.to;save();selectedDate=fresh.to;calendarMonth=parse(fresh.to);render();notify('Assessment moved. Study plan recalculated.');ok=true;
  }else if(fresh.type==='class'){
   const t=state.topics.find(x=>'class-'+x.id===fresh.id);
   t.classDate=fresh.to;save();selectedDate=fresh.to;calendarMonth=parse(fresh.to);render();notify('Class date updated.');ok=true;
  }
  if(!ok)throw Error('The date could not be applied. Your Bloom plan was not changed.');
  applied=true;s.changes=s.changes.filter(c=>c.token!==token);s.lastPayload='';s.lastPoll=0;s.error='';s.message='Date applied in Bloom. Once saved, Sync now to finish updating Google Calendar.';
  s.paused=false;
 }finally{s.busy=false;if(calLive(s)){calBadge(s);if(applied||calDialogOpen())calPanel(s)}}
}
function calPanel(s=calCurrent){
 if(!calLive(s))return;
 active='r27-calendar';
 const st=s.status,p=s.prefs,r=st?.result,connected=st?.connected,paid=st?.active,busy=s.loading||s.busy;
 panel('Calendar &amp; reminders','Keep your study dates in sync. Review changes from Google before they update Bloom.',
 '<div id="r27-calendar-dialog"><div class="v4-sync-box"><div class="v4-sync-head"><div class="v4-calendar-icon">'+uiIcon('calendar',23)+bloomMarkup('</div><div style="flex:1"><h3>Google Calendar</h3><small>')+(s.loading?'Checking connection…':connected?'Connected · Bloom Study Space calendar':st?'Not connected':'Connection unavailable')+'</small></div><span class="v4-status-chip '+(connected?'on':'')+'">'+(connected?'Connected':'Local beta')+'</span></div>'+
 bloomMarkup('<p class="bp-note">Only your selected study event names, dates and durations are sent to a separate Bloom calendar. Your personal calendar, grades and materials are not accessed.</p>')+
 (!st?calBtn('Refresh connection','refresh',false,busy):!connected?calBtn('Connect Google Calendar','connect',true,busy||!paid):
 calChanges(s)+'<details '+(s.changes?.length?'':'open')+bloomMarkup('><summary>What to sync</summary><div class="field"><label for="r27-days">Sync window</label><select id="r27-days">')+[7,30,90].map(n=>'<option value="'+n+'" '+(p.days===n?'selected':'')+'>Next '+n+' days</option>').join('')+'</select></div><div class="v4-check-grid">'+types.map(([k,label])=>'<label class="bp-line-check"><input type="checkbox" data-r27-type="'+k+'" '+(p.types.includes(k)?'checked':'')+'> '+h(label)+'</label>').join('')+'</div></details>'+
 bloomMarkup('<details><summary>Reminder preferences</summary><label class="bp-line-check"><input type="checkbox" id="r27-popup" ')+(p.popup?'checked':'')+bloomMarkup('> Google Calendar notification</label><label class="bp-line-check"><input type="checkbox" id="r27-email" ')+(p.email?'checked':'')+bloomMarkup('> Google Calendar email reminder</label><div class="field"><label for="r27-lead">Assessments &amp; deadlines</label><select id="r27-lead">')+[1,2,3,7].map(n=>'<option value="'+n+'" '+(p.lead===n?'selected':'')+'>'+n+' day'+(n===1?'':'s')+' before</option>').join('')+bloomMarkup('</select></div><div class="field"><label for="r28-time">Preferred reminder time</label><input type="time" id="r28-time" value="')+h(p.time)+bloomMarkup('"></div><p class="bp-note">Study events remind you one day before at this time. Assessments and deadlines use the lead you selected. Time zone: ')+h(p.zone)+'. Google controls actual delivery and device settings. Dates stay all-day.</p></details>'+
 '<label class="bp-line-check"><input type="checkbox" id="r27-auto" '+(p.auto?'checked':'')+bloomMarkup('> Keep updated while this Plus workspace is open</label><p class="bp-note">Sync now saves these preferences. Auto-sync runs only when your current semester is open and saved to your account. Google date changes are checked when you sync. Review and approve them before they affect your planner.</p>')+
 '<div class="bp-actions">'+calBtn('Sync now','sync',true,busy||!paid)+calBtn('Disconnect','disconnect',false,busy)+ bloomMarkup('<a class="btn" href="https://calendar.google.com/" target="_blank" rel="noopener noreferrer">Open Google Calendar</a></div>')+
 (r?'<div class="v4-sync-stat"><div><b>'+h(r.added)+bloomMarkup('</b><small>Added</small></div><div><b>')+h(r.updated)+bloomMarkup('</b><small>Updated</small></div><div><b>')+h(r.removed)+bloomMarkup('</b><small>Removed</small></div></div>'):'')+
 (st.lastSync?bloomMarkup('<p class="bp-note">Last successful sync: ')+h(new Date(st.lastSync).toLocaleString())+'</p>':'')+
 (s.paused?'<div class="bp-actions">'+calBtn('Reconnect Google','connect',false,busy||!paid)+'</div>':''))+
 (st&&!paid?bloomMarkup('<p class="bp-note">Your sandbox Plus pass is inactive. Renew in sandbox billing to sync again; you can still disconnect.</p>'):'')+
 '<p id="r27-operation" role="status" class="bp-note">'+h(s.busy?'Working…':s.error||s.message||'')+'</p></div>'+
 bloomMarkup('<div class="bp-result"><h3>Download calendar file</h3><p>One-off .ics download of your upcoming 30-day study plan.</p>')+calBtn('Download .ics','export')+'</div>'+
 bloomMarkup('<details><summary>How the connection works</summary><p>Bloom syncs only its own selected events. Review and extra study moves must fit your existing study limits. Assessment changes are checked for new preparation conflicts. Required exam prep stays managed by Bloom. Google edits to titles, event times and deletions are not imported; synced events are restored as all-day. Personal calendars are not read, so conflict checks use Bloom’s study plan only. Disconnecting stops future syncs and keeps existing calendar events and their alerts; remove the Bloom calendar in Google if you no longer want them.</p><p>Google Testing access may expire after seven days. Reconnect if requested. No background scheduler or automatic email digest is running.</p></details></div>'));
}
async function calSync(s,p,manual,keep=null){
 if(!calLive(s)||s.busy||!s.status?.connected||!s.status.active)return;
 const payload=calPayload(s,p);
 if(!payload.revision){if(manual)throw Error('Wait for your Bloom workspace to finish saving, then try Sync now again.');return}
 if(payload.events.length>240)throw Error('Too many events for one sync. Choose a shorter window (max 240).');
 const fingerprint=JSON.stringify(payload);
 if(!manual&&s.lastPayload===fingerprint&&Date.now()-s.lastPoll<30000)return;
 s.busy=true;s.error='';s.message='';calBadge(s);
 if(manual&&calDialogOpen()){q('r27-operation').textContent='Syncing your events…';q('r27-calendar-dialog').querySelectorAll('button,input,select').forEach(el=>el.disabled=true)}
 try{
  const r=await calRequest(s,'/sync',{...payload,...(keep?{keep}:{})});
  const prefs={...p,...r.prefs};
  s.status={...s.status,prefs,created:true,result:r.result,lastSync:r.lastSync};s.prefs=prefs;s.lastPayload=JSON.stringify({...payload,prefs});s.lastPoll=Date.now();s.paused=false;
  s.changes=r.changes||[];s.preserved=r.preserved||0;s.message=s.changes.length?'Review the proposed dates above.':s.preserved?'Some moved Google events were preserved.':'Your Bloom calendar is up to date.';
 }catch(e){s.error=e.message;s.paused=true;if(e.code==='PLUS_REQUIRED')s.status.active=false}
 finally{
  s.busy=false;if(calLive(s)){calBadge(s);if(calDialogOpen()&&manual)calPanel(s);else if(calDialogOpen()&&q('r27-operation'))q('r27-operation').textContent=s.error||s.message;}
 }
}
function calTick(){
 const s=calCurrent;
 if(!calLive(s)||s.paused||s.busy||s.loading||calDialogOpen()||!s.status?.connected||!s.status.active||!s.prefs.auto||document.hidden)return;
 void calSync(s,s.prefs,false).catch(e=>{s.error=e.message;s.paused=true;calBadge(s)});
}
if(paymentMode){
 setInterval(calTick,12000);
 document.addEventListener('click',async ev=>{
  const b=ev.target.closest('[data-r27-action]');if(!b||!calEligible())return;
  ev.preventDefault();calEnsure();const s=calCurrent;if(!s)return;
  const action=b.dataset.r27Action;
  try{
   if(action==='open'){calPanel(s);if(!s.status&&!s.loading&&!s.busy)void calLoad(s,true);return}
   if(action==='export'){downloadFile(icsText(calendarEntries(30),false),'text/calendar;charset=utf-8','bloom-study-calendar.ics');return}
   if(action==='refresh'){await calLoad(s,true);return}
   if(s.busy||s.loading)return;
   if(action==='sync'){await calSync(s,calRead(),true);return}
   if(action.startsWith('apply:')||action.startsWith('keep:')){await calReview(s,action.split(':')[1],action.startsWith('apply:'));return}
   if(action==='connect'){
    if(!window.BloomPlus.canLeave())throw Error('Save your Study Library changes before connecting.');
    if(!window.BloomCloud?.calendarRevision)throw Error('Wait for your Bloom workspace to finish saving.');
    s.busy=true;calPanel(s);const r=await calRequest(s,'/connect',{});
    const target=new URL(r.url);if(target.origin!=='https://accounts.google.com'||target.pathname!=='/o/oauth2/v2/auth')throw Error('Unexpected Google authorization link.');
    if(calLive(s))location.assign(target.href);return;
   }
   if(action==='disconnect'){
    if(!confirm('Disconnect Google Calendar? Existing events and reminders will stay in Google Calendar until you remove them there.'))return;
    const passActive=s.status?.active===true;s.busy=true;calPanel(s);const r=await calRequest(s,'/disconnect',{});
    // Invalidate cached per-semester connection state for this account.
    for(const other of calSessions.values())if(other.account===s.account){other.status=null;other.paused=true;other.lastPayload='';other.lastPoll=0;other.changes=[];other.preserved=0;other.prefs=calDefault()}
    s.status={connected:false,active:passActive};s.error='';s.message=r.revoked?'Disconnected. Existing events remain in Google Calendar.':'Disconnected from Bloom. Remove its access in your Google Account settings as well.';
   }
  }catch(e){s.error=e.message;s.paused=true}
  finally{s.busy=false;if(calLive(s)&&calDialogOpen()&&action!=='open'&&action!=='export'&&action!=='sync')calPanel(s);else if(calLive(s)&&calDialogOpen()&&s.error&&q('r27-operation'))q('r27-operation').textContent=s.error;calBadge(s)}
 });
}
function calDecorate(view){
 if(!calEligible())return;
 calEnsure();
 if(!['calendar','settings'].includes(page))return;
 const anchor=view.querySelector('.heading')||view.querySelector('.panel');
 anchor?.insertAdjacentHTML('afterend',bloomMarkup('<div class="v4-context"><div><b>Calendar &amp; reminders</b><small id="r27-calendar-status" role="status"></small></div>')+calBtn('Manage connection','open')+'</div>');
 calBadge();
}

// Bridge to the real workspace. Free navigation and styling are untouched outside this local sample.
const plusNav=['library','courses','Study Library'];
let stylesheet=null;
function refreshNav(){
 const i=navs.findIndex(x=>x[0]==='library');
 if(canOpen()&&i<0)navs.splice(3,0,plusNav);
 else if(!canOpen()&&i>=0)navs.splice(i,1);
}
function localDecorate(){
 const view=q('view');
 let bar=q('bp-toolbar');
 if(storageBeta){
  if(q('workspaceApp')?.hidden){bar?.remove();return}
  if(!stylesheet){stylesheet=document.createElement('link');stylesheet.rel='stylesheet';stylesheet.href='/css/bloom-plus.css';document.head.append(stylesheet);}
  if(!bar){bar=document.createElement('div');bar.id='bp-toolbar';view.before(bar)}
  if(betaReady()){
    decorate();
    view.querySelectorAll('.v4-context,.v4-settings').forEach(el=>el.remove());
  }
  bar.hidden=false;bar.innerHTML='<div class="bp-toolbar-title"><b>'+(managedMode?(managedAccess?.sandbox?'Bloom Plus · Test pass':'Bloom Plus'):(paymentMode?'Bloom Plus · Payment sandbox':'Study Library · Storage beta'))+'</b><small id="bp-storage-status" role="status"></small></div><div class="bp-toolbar-actions">'+
   (betaReady()?bloomMarkup('<button class="btn" data-beta-control="save">Save now</button><button class="btn" data-beta-control="backup">Back up metadata</button><button class="btn" data-beta-control="reload">Reload saved</button>'):betaKey()?bloomMarkup('<button class="btn" data-beta-control="retry">Retry</button>'):bloomMarkup('<small>Sign in and wait for your personal workspace to sync.</small>'))+(paymentMode?'<a class="btn" href="/billing">'+(managedMode?'Manage billing':'Sandbox billing')+'</a>':'')+(managedMode?'':bloomMarkup('<a class="btn" href="/app">Exit beta</a>'))+'</div>';
  betaStatus();if(paymentMode)calDecorate(view);
  if(managedMode&&!accessNow()){
    const dirty=[...betaSessions.values()].some(s=>s.account===storageScope&&betaDirty(s));
    bar.innerHTML=bloomMarkup('<div class="bp-toolbar-title"><b>Plus access needs verification</b><small>Free features are still available.</small></div><div class="bp-toolbar-actions">')+(dirty?bloomMarkup('<button class="btn" data-beta-control="backup-expired">Back up unsaved materials</button>'):'')+bloomMarkup('<a class="btn" href="/billing">Manage billing</a></div>');
    bar.hidden=!dirty&&page!=='settings';
  }else if(managedMode&&!['library','settings'].includes(page))bar.hidden=true;
  return;
 }
 if(!eligible()||q('workspaceApp')?.hidden){
  bar?.remove();
  if(stylesheet){stylesheet.remove();stylesheet=null;}
  return;
 }
 if(!stylesheet){stylesheet=document.createElement('link');stylesheet.rel='stylesheet';stylesheet.href='/css/bloom-plus.css';document.head.append(stylesheet);}
 if(!bar){bar=document.createElement('div');bar.id='bp-toolbar';view.before(bar);}
 if(tier==='plus'){decorate();bar.querySelector('.bp-toolbar-title small').textContent='· Local sample · resets on reload';}
 else{
  bar.hidden=false;bar.innerHTML=bloomMarkup('<div class="bp-toolbar-title"><b>Bloom Free preview</b><small>· Local sample</small></div><div class="bp-toolbar-actions">')+button('Pricing','pricing')+button('Try Plus','switch')+'</div>';
  if(page==='calendar'||page==='settings'){
   const anchor=view.querySelector('.heading');
   anchor?.insertAdjacentHTML('afterend',bloomMarkup('<div class="v4-context"><div><b>Calendar &amp; reminders preview</b><small>Download a calendar file or view basic reminder preferences.</small></div>')+button('Calendar export','open','','data-v4-tool="calendar"')+button('Basic reminders','open','','data-v4-tool="reminders"')+'</div>');
  }
 }
 bar.querySelector('.bp-toolbar-actions')?.insertAdjacentHTML('beforeend',bloomMarkup('<a class="btn" href="/app">Exit preview</a>'));
}
const baseRender=render;
let lastSample=null;
render=function(){
 if(storageBeta)betaLoad();
 const current=eligible()?state:null;
 if(current!==lastSample){
  lastSample=current;topicId='';examId='';libCourse='all';libTopic8='all';libFilter='all';libSearch='';limit8=12;
  reviewOrigin8=null;scopeDraft8=null;draftImport=null;v6ImportDraft=null;session=null;attempt=null;active='';
 }
 refreshNav();
 if(page==='library'&&!canOpen())page='dashboard';
 baseRender();
 localDecorate();
};
const baseOpen=openModal;
openModal=function(title,body){
 if(resourceURL&&active!=='v5-file'){URL.revokeObjectURL(resourceURL);resourceURL=null;}
 baseOpen(title,body);
 if(canOpen())modalHook(title);
};
const baseClose=closeModal;
closeModal=function(){
 baseClose();
 if(resourceURL){URL.revokeObjectURL(resourceURL);resourceURL=null;}
 if(eligible())window.BloomPlus.onClose();
};
const baseMore=mobileMore;
mobileMore=function(){
 baseMore();
 if(canOpen())q('modal')?.querySelector('.mobile-more-list')?.insertAdjacentHTML('afterbegin',
  '<button class="mobile-more-row" data-mobile-destination="library"><span class="mobile-more-icon">'+uiIcon('courses',22)+bloomMarkup('</span><span><b>Study Library</b><small>Files, maps, flashcards and quizzes</small></span><span aria-hidden="true">›</span></button>'));
};
// Only an explicit loopback preview URL starts a sample; the personal workspace is retained by reference.
if(!storageBeta&&storageScope==='guest'&&!sampleContext)startWelcomeDemo();
else render();

})();
