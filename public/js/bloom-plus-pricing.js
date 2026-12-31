(() => {
'use strict';
const q=id=>document.getElementById(id);
let period='semester',billingAvailable=false;
const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
function setPeriod(p){
 period=p;document.querySelectorAll('[data-bp-billing]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.bpBilling===p)));
 q('bp-price-number').innerHTML=p==='monthly'?'Rp12.900 <small>/ month</small>':'Rp49.000 <small>/ 6 months</small>';
 q('bp-price-terms').textContent=p==='monthly'?'One payment · No automatic renewal':'About Rp8.167/month · Six months paid once';
 q('bp-billing-save').textContent=p==='monthly'?'Save 37% with a semester pass':'Save Rp28.400 versus six monthly passes';
}
function showStory(i){
 const stories=[['I already use NotebookLM.','“My flashcards are scattered across another app.”','Track topic reviews, deadlines and learning goals in Bloom.','Import your own flashcards into the right topic. Practice them when your Bloom review is due, then record understanding.','hub','Try Study Hub'],['I want to practice before a quiz.','“I don’t know which decks belong to this exam.”','Select exactly which topics an assessment covers, and follow its preparation schedule.','Practice imported cards from the mapped exam topics in one session. Revisit missed cards and see coverage.','exams','Try assessment practice'],['I keep forgetting to open my planner.','“I live in Google Calendar.”','See the complete study calendar and download a calendar file.','Preview a connected calendar, see date changes, and set contextual smart reminders.','calendar','Try calendar connection']];
 const s=stories[i];if(!s)return;document.querySelectorAll('[data-bp-story]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.bpStory)===i)));
 q('bp-story-output').innerHTML=`<div class="bp-story"><div><h3>${s[0]}</h3><p>${s[1]}</p><button class="btn primary" data-bp-feature="${s[4]}">${s[5]}</button></div><div><div class="bp-story-plan"><b>Bloom Free</b><p>${s[2]}</p></div><div class="bp-story-plan plus"><b>Bloom Plus</b><p>${s[3]}</p></div></div></div>`;
}
const oldShowStory5=showStory;
showStory=function(i){oldShowStory5(i);if(i===0){q('bp-story-output').innerHTML='<div class="bp-story"><div><h3>My study materials are everywhere.</h3><p>“Lecture slides, NotebookLM maps and quizzes are in different tabs.”</p><button class="btn primary" data-bp-feature="library">Try Study Library</button></div><div><div class="bp-story-plan"><b>Bloom Free</b><p>Track reviews, assessments and grades with your full study workspace.</p></div><div class="bp-story-plan plus"><b>Bloom Plus</b><p>Save files and links, create editable mind maps, bring flashcards and quizzes, and practise them inside the topic.</p></div></div></div>'}else if(i===1){q('bp-story-output').querySelector('.bp-story-plan.plus p').textContent='Practise flashcards or take an exam quiz assembled from your mapped topic question banks. See mistakes and retry.'}};
const compare=[['Your existing study space',[['Unlimited courses, topics and assessments',true],['Adaptive reviews and exam preparation',true],['Calendar filters, daily limits and automatic rescheduling',true],['Weighted scores, GPA, cumulative GPA and targets',true],['Botanical garden and learning history',true]]],['Integrated study',[['Search across courses; link materials to multiple topics',false],['Topic-linked files, notes and resource links',false],['Editable mind maps and active recall',false],['Manual flashcards and CSV import',false],['Native quizzes, JSON/CSV import and missed-question practice',false],['Assessment-linked flashcard and quiz practice',false],['Save Google Drive and Forms links; import supported files',false]]],['Calendar & reminders',[['One-off .ics calendar export (preview addition)',true],['Basic reminder preferences (preview addition)',true],['Connected Google Calendar with reviewed date changes',false],['Preferred reminder time; Google email and calendar alerts',false]]]];
q('bp-compare-content').innerHTML=compare.map(([title,items],i)=>`<details class="bp-compare-details" ${i===0?'open':''}><summary>${title}</summary><table class="bp-compare-table"><thead><tr><th>Feature</th><th>Free</th><th>Plus</th></tr></thead><tbody>${items.map(([label,free])=>`<tr><td>${label}</td><td>${free?'<span class="bp-check">✓</span>':'<span class="bp-no">–</span>'}</td><td><span class="bp-check">✓</span></td></tr>`).join('')}</tbody></table></details>`).join('');

function updateStory(){
 const button=q('bp-story-output').querySelector('[data-bp-feature]');
 if(billingAvailable&&button){button.disabled=false;button.textContent='View Plus billing';}else if(!local&&button){button.disabled=true;button.textContent='Plus — coming soon';}
}
if(local){
 const b=document.querySelector('[data-bp-guide-start]');b.disabled=false;b.textContent='Try Plus with the sample semester';
 document.querySelector('.bp-preview-note').textContent='Local interactive preview · Proposed prices · No payment required';
}
document.addEventListener('click',ev=>{
 const b=ev.target.closest('button');if(!b)return;
 const d=b.dataset;
 if(d.bpBilling)setPeriod(d.bpBilling);
 else if(d.bpStory!==undefined){showStory(Number(d.bpStory));updateStory();}
 else if(d.bpEnter==='free'){window.BloomAnalytics?.once('open_workspace_clicked');location.assign('/app');}
 else if(billingAvailable&&('bpGuideStart' in d||d.bpFeature)){window.BloomAnalytics?.once('billing_open_clicked');location.assign('/billing');}
 else if(local&&('bpGuideStart' in d||d.bpFeature))location.assign('/app?plus=preview');
});
const requestedFeature=new URLSearchParams(location.search).get('feature');
const startStory=requestedFeature==='practice'?1:requestedFeature==='calendar'?2:0;
setPeriod('semester');showStory(startStory);updateStory();
if(typeof fetch==='function')fetch('/api/config',{credentials:'same-origin'}).then(r=>r.json()).then(c=>{
 if(!c.billingAvailable)return;billingAvailable=true;
 const b=document.querySelector('[data-bp-guide-start]');b.disabled=false;b.textContent=c.paymentSandbox?'Open test billing':'View Plus billing';
 document.querySelector('.bp-preview-note').textContent=c.paymentSandbox?'Test payments only · No real money':'One-time passes · Availability confirmed in billing';
 updateStory();
}).catch(()=>{});
})();
