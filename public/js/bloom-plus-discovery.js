/* R24: unobtrusive Plus discovery. This module does not grant access or bill. */
(() => {
 'use strict';
// Localize presentation copy only; data and scheduler enums remain canonical.
const bloomT=value=>globalThis.BloomI18n?.t(value)??value;
const bloomHTML=(parts,...values)=>globalThis.BloomI18n?.html(parts,...values)??parts.reduce((out,part,i)=>out+part+(i<values.length?String(values[i]):''),'');
const bloomMarkup=value=>globalThis.BloomI18n?.markup(value)??value;
const bloomText=(parts,...values)=>globalThis.BloomI18n?.text(parts,...values)??parts.reduce((out,part,i)=>out+part+(i<values.length?String(values[i]):''),'');

 if(window.__bloomLandingDemo || window.top!==window.self)return;
 const q=id=>document.getElementById(id);
 const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
 // The V8 preview already has its own Plus UI and billing controls.
 const previewActive=()=>Boolean(window.BloomPlus&&(sampleContext||window.BloomPlus.canOpen()));
 const enabled=()=>!previewActive();
 const mark='<span class="bloom-plus-mark" aria-hidden="true">+</span>';
 const pill=bloomMarkup('<span class="bloom-plus-pill">Plus</span>');
 const pricingLink=(feature)=>feature?'/pricing?feature='+feature+'#bp-experience':'/pricing';
 const context={
  courses:{label:'Study Library',detail:'Keep materials and practice together.',feature:'library'},
  assessments:{label:'Assessment practice',detail:'Practise from your mapped exam topics.',feature:'practice'},
  calendar:{label:'Calendar connection & reminders',detail:'Connect your study schedule.',feature:'calendar'}
 };
 function contextualLink(info){
  return '<div class="bloom-context-plus"><a href="'+pricingLink(info.feature)+'" target="_blank" rel="noopener">'+mark+'<span class="bloom-context-label">'+esc(info.label)+'</span>'+pill+'<span class="bloom-plus-arrow" aria-hidden="true">›</span></a><small>'+esc(info.detail)+'</small></div>';
 }
 function updateDiscovery(){
  const sidebar=q('bloomSidebarPlus');
  const active=enabled()&&!q('workspaceApp')?.hidden;
  if(sidebar)sidebar.hidden=!active;
  if(!active)return;
  const view=q('view');
  if(context[page] && !view?.querySelector('.bloom-context-plus')){
   view?.querySelector('.heading')?.insertAdjacentHTML('afterend',contextualLink(context[page]));
  }
 }
 const baseSettings=settingsAccountHTML;
 settingsAccountHTML=function(){
  const html=baseSettings();
  if(window.BloomCloud?.billingAvailable)return html+bloomMarkup('<hr><div class="settings-account"><h2>Your plan</h2><div class="settings-action-group settings-action-list" role="group" aria-label="Bloom plan">')+settingsActionRow('bloom-plus-plan','settings','Manage subscription','View your pass, storage and payments')+'</div></div>';
  if(!enabled())return html;
  return html+bloomMarkup('<hr><div class="settings-account"><h2>Your plan</h2><div class="settings-action-group settings-action-list" role="group" aria-label="Bloom plan">')+settingsActionRow('bloom-plus-plan','settings','Manage subscription','Bloom Free · Plus coming soon')+'</div></div>';
 };
 const baseRender=render;
 render=function(){baseRender();updateDiscovery();};
 const baseMobileMore=mobileMore;
 mobileMore=function(){
  baseMobileMore();
  if(enabled())q('modal')?.querySelector('.mobile-more-list')?.insertAdjacentHTML('beforeend',bloomMarkup('<a class="mobile-more-row bloom-plus-more" href="/pricing" target="_blank" rel="noopener"><span class="mobile-more-icon" aria-hidden="true">+</span><span><b>Explore Bloom Plus</b><small>View plans · Coming soon</small></span><span aria-hidden="true">›</span></a>'));
 };
 const baseModal=openModal;
 openModal=function(title,body){
  baseModal(title,body);
  // Add a single optional link in the timeline, never in review rating or learning forms.
  if(enabled()&&title==='Review timeline')q('modal')?.querySelector('.modal-actions')?.insertAdjacentHTML('beforebegin',contextualLink({label:'Study materials',detail:'Revisit files and practise in the library.',feature:'library'}));
 };
 function openPlan(){
  if(window.BloomCloud?.billingAvailable){
   openModal('Your plan',bloomMarkup('<p class="helper" role="status" id="r29-plan-status">Checking your plan…</p><div class="modal-actions"><button class="btn" data-close>Close</button><a class="btn primary" href="/billing">Manage billing</a></div>'));
   const account=window.BloomCloud.billingAccount;
   if(!account){q('r29-plan-status').textContent='Sign in to view your pass.';return}
   fetch('/api/billing',{credentials:'same-origin',headers:{'X-Bloom-Account':account}}).then(async response=>{
    const d=await response.json();const label=q('r29-plan-status');
    if(!label||window.BloomCloud.billingAccount!==account)return;
    if(!response.ok){label.textContent=d.message||'Billing is unavailable.';return}
    const name=d.sandbox?'Bloom Plus test pass':'Bloom Plus';
    label.textContent=d.entitlement.active?name+' · Active until '+new Date(d.entitlement.expiresAt).toLocaleDateString():'Bloom Free · No active Plus pass.';
    if(d.storage)label.insertAdjacentHTML('afterend',bloomMarkup('<p class="helper">Study Library storage: ')+(d.storage.used/1048576).toFixed(1)+' / '+(d.storage.limit/1048576).toFixed(0)+' MiB</p>');
   }).catch(()=>{const label=q('r29-plan-status');if(label)label.textContent='Unable to check your pass. Open billing to retry.'});
   return;
  }
  if(!enabled())return;
  openModal('Manage subscription',bloomMarkup('<div class="bloom-plus-plan-modal"><div class="bloom-plan-current"><b>Bloom Free · Your current plan</b><p>No active paid subscription. All existing study features remain available.</p></div><p>Bloom Plus is coming soon. Purchases and subscription management are not available yet.</p><div class="modal-actions"><button class="btn" data-close>Close</button><a class="btn primary" href="/pricing" target="_blank" rel="noopener">Compare plans</a>')+ (local?bloomMarkup('<a class="btn" href="/app?plus=preview" target="_blank" rel="noopener">Try local Plus sample</a>'):'') +'</div></div>');
 }
 document.addEventListener('click',ev=>{
  const button=ev.target.closest?.('[data-bloom-plus-plan]');
  if(button){ev.preventDefault();openPlan();}
 });
 // Bootstrap renders before this deferred module; refresh only the optional surfaces.
 window.addEventListener('bloom:billing-ready',()=>{if(page==='settings'&&!q('workspaceApp')?.hidden)render();});
 if(page==='settings'&&!q('workspaceApp')?.hidden)render();
 else updateDiscovery();
})();
