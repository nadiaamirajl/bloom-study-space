(() => {
'use strict';
// Localize presentation copy only; data and scheduler enums remain canonical.
const bloomT=value=>globalThis.BloomI18n?.t(value)??value;
const bloomHTML=(parts,...values)=>globalThis.BloomI18n?.html(parts,...values)??parts.reduce((out,part,i)=>out+part+(i<values.length?String(values[i]):''),'');
const bloomMarkup=value=>globalThis.BloomI18n?.markup(value)??value;
const bloomText=(parts,...values)=>globalThis.BloomI18n?.text(parts,...values)??parts.reduce((out,part,i)=>out+part+(i<values.length?String(values[i]):''),'');

if(window.top!==window.self)return;
const q=id=>document.getElementById(id);
const money=n=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(n);
const date=x=>new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'}).format(new Date(x));
const mib=n=>(Number(n)/1048576).toFixed(1);
let user=null,data=null,busy=false,materials=null;
let snapScript=null;
const el=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e};
function msg(s){q('billing-message').textContent=bloomT(s)}
async function request(path,body,{method,binary=false}={}){
 const opts={credentials:'same-origin',headers:{Accept:'application/json','X-Bloom-Account':user?.id||''}};
 if(body!==undefined){opts.method='POST';opts.headers['Content-Type']='application/json';opts.body=JSON.stringify(body);}
 if(method)opts.method=method;
 const r=await fetch(path,opts);
 if(binary&&r.ok)return r.blob();
 const p=await r.json();
 if(!r.ok)throw Error(p.message||'Billing unavailable. Try again.');
 return p;
}
function validSnapToken(value){return typeof value==='string'&&/^[A-Za-z0-9_-]{1,180}$/.test(value)}
function loadSnap(){
 const key=data?.snapClientKey,sandbox=data?.sandbox===true;
 if(typeof key!=='string'||!(sandbox?/^(?:SB-)?Mid-client-[A-Za-z0-9_-]+$/:/^Mid-client-[A-Za-z0-9_-]+$/).test(key))throw Error('Checkout is not configured. Contact Bloom support.');
 if(snapScript)return snapScript;
 snapScript=new Promise((resolve,reject)=>{
  const script=el('script');
  script.src=(sandbox?'https://app.sandbox.midtrans.com':'https://app.midtrans.com')+'/snap/snap.js';
  script.setAttribute('data-client-key',key);script.async=true;
  const failed=()=>{clearTimeout(timer);script.remove();snapScript=null;reject(Error('Could not load secure checkout. Try again. No new payment was started.'))};
  const timer=setTimeout(failed,15000);
  script.onload=()=>{clearTimeout(timer);if(typeof window.snap?.pay!=='function')return failed();resolve(window.snap)};
  script.onerror=failed;
  document.head.append(script);
 });
 return snapScript;
}
async function openCheckout(order,snap){
 if(!validSnapToken(order.snapToken))throw Error('Checkout is not ready. Check your existing order in payment history.');
 await new Promise((resolve,reject)=>{
  try{
   snap.pay(order.snapToken,{onSuccess:resolve,onPending:resolve,onError:resolve,onClose:resolve});
   if(data?.sandbox===false)window.BloomAnalytics?.once('checkout_started');
  }
  catch{reject(Error('Could not open checkout. Resume the existing order from payment history.'))}
 });
 const result=await request('/api/billing/orders/'+encodeURIComponent(order.id)+'/check',{});
 if(data?.sandbox===false&&result.order?.id===order.id&&result.order.state==='paid')window.BloomAnalytics?.once('checkout_paid_observed');
 await refresh();
 return result.order?.state==='paid'?'Payment verified. Your Plus pass is active.':result.order?.state==='pending'?'Payment is not verified yet. Check payment in your history before paying again.':'Payment status updated. See your payment history.';
}
function button(label,fn,cls='btn'){const b=el('button',bloomT(label),cls);b.type='button';b.disabled=busy;b.addEventListener('click',fn);return b}
function saveFile(blob,name){const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function setAccess(ent){
 const label=data.sandbox?'Sandbox Plus':'Bloom Plus';
 q('billing-mode').textContent=data.sandbox?'Payment sandbox · Test purchases only. No real money or automatic renewals.':'One payment. No automatic renewals.';
 q('billing-access').textContent=ent.active?label+' active until '+date(ent.expiresAt)+'.':'No active '+label+' pass. Bloom Free remains available.';
 q('billing-open').hidden=!ent.active;
}
function renderMaterials(){
 const list=q('billing-materials');list.replaceChildren();
 if(!materials)return;
 if(!materials.files.length&&!materials.semesters.length)list.append(el('p','No saved materials.'));
 for(const semester of materials.semesters){
  const row=el('div',undefined,'bp-row');row.append(el('b','Semester metadata · '+semester),button('Download JSON',()=>run(async()=>{
   const d=await request('/api/library-recovery/'+encodeURIComponent(semester));
   if(!d.document)throw Error('Metadata unavailable.');
   saveFile(new Blob([JSON.stringify({semester,document:d.document},null,2)],{type:'application/json'}),'bloom-library-'+semester+'.json');
  })));list.append(row);
 }
 for(const f of materials.files){
  const row=el('div',undefined,'bp-row'),info=el('div');info.append(el('b',f.name),el('small',mib(f.size_bytes)+' MiB · '+f.status));row.append(info);
  if(f.status==='ready')row.append(button('Download',()=>run(async()=>saveFile(await request('/api/library-recovery/files/'+encodeURIComponent(f.id),undefined,{binary:true}),f.name))));
  row.append(button('Remove',()=>{if(confirm('Permanently remove this uploaded file from all linked topics?'))run(async()=>{
   await request('/api/library-recovery/files/'+encodeURIComponent(f.id),undefined,{method:'DELETE'});await loadMaterials();await refresh();
  })}));list.append(row);
 }
}
async function loadMaterials(){materials=await request('/api/library-recovery');renderMaterials()}
function render(){
 if(!data)return;
 setAccess(data.entitlement);
 const plans=q('billing-plans');plans.replaceChildren();
 const available=data.checkoutOpen!==false&&!data.capacity?.limited;
 q('billing-consent').hidden=!available||!data.managed;
 q('billing-storage').hidden=!data.storage;
 if(data.storage){
   q('billing-usage').textContent=mib(data.storage.used)+' of '+mib(data.storage.limit)+' MiB used across semesters';
   q('billing-progress').max=data.storage.limit;q('billing-progress').value=data.storage.used;
 }
 q('billing-recovery').hidden=!data.recovery;
 q('billing-disconnect').hidden=!data.recovery||!data.calendarAvailable;
 q('billing-load-materials').disabled=busy;q('billing-disconnect').disabled=busy;
 if(!available)plans.append(el('p',data.capacity?.limited?'Founding member places are full. No payment can be started.':'New purchases are not available for this account. Existing passes remain accessible.','bp-note'));
 else for(const p of data.plans){
  const card=el('article',undefined,'bp-price-card'+(p.id==='semester'?' plus':''));
  const buy=button(data.entitlement.active?(data.sandbox?'Extend test access':'Extend Plus'):(data.sandbox?'Start test checkout':'Purchase pass'),()=>run(async()=>{
    if(data.managed&&!q('billing-terms').checked)throw Error('Please read and accept the terms first.');
    const snap=await loadSnap();
    const order=await request('/api/billing/checkout',{planId:p.id,...(data.managed?{termsVersion:data.termsVersion}:{})});
    return openCheckout(order,snap);
   }),'btn primary');
  card.append(el('h2',p.label),el('div',money(p.amount),'bp-price-number'),el('p',p.months+' '+(p.months===1?'month':'months')+' · one payment · no auto-renewal','bp-price-terms'),buy);
  plans.append(card);
 }
 const orders=q('billing-orders');orders.replaceChildren();
 if(!data.orders.length)orders.append(el('p',data.sandbox?'No test orders yet.':'No orders yet.'));
 for(const o of data.orders){
  const row=el('div',undefined,'bp-row'),info=el('div');info.append(el('b',money(o.amount)+' · '+o.state),el('small',date(o.createdAt)+' · '+o.plan+' pass'),el('small',o.id));
  if(o.accessUntil&&o.state==='paid')info.append(el('small','Access granted until '+date(o.accessUntil)));
  row.append(info);
  if(available&&validSnapToken(o.snapToken))row.append(button('Resume checkout',()=>run(async()=>openCheckout(o,await loadSnap()))));
  row.append(button('Check payment',()=>check(o.id)));
  orders.append(row);
 }
 renderMaterials();
}
function clearAccount(){
 data=null;materials=null;q('billing-terms').checked=false;
 for(const id of ['billing-plans','billing-orders','billing-materials'])q(id).replaceChildren();
 for(const id of ['billing-open','billing-storage','billing-consent'])q(id).hidden=true;
 q('billing-access').textContent='';
}
async function refresh(){
 const session=await request('/api/auth/session');
 if(session.user?.id!==user?.id)clearAccount();
 user=session.user;
 q('billing-account').textContent=user?user.email:'Sign in with your Bloom account.';
 q('billing-login').hidden=!!user;
 if(!user){clearAccount();q('billing-mode').textContent='Sign in to view your plan.';return}
 data=await request('/api/billing');render();
}
async function run(fn){
 if(busy)return;busy=true;msg('Working…');render();
 try{const message=await fn();msg(typeof message==='string'?message:'')}catch(e){if(data){try{await refresh()}catch{clearAccount()}}msg(e.message)}finally{busy=false;render()}
}
function check(id){
 return run(async()=>{await request('/api/billing/orders/'+encodeURIComponent(id)+'/check',{});await refresh()});
}
q('billing-refresh').addEventListener('click',()=>run(refresh));
q('billing-load-materials').addEventListener('click',()=>run(loadMaterials));
q('billing-disconnect').addEventListener('click',()=>{if(confirm('Disconnect Google Calendar? Existing events stay in Google Calendar.'))run(async()=>{
 const r=await request('/api/calendar/google/disconnect',{});
 alert(r.revoked?'Google Calendar disconnected. Existing events remain.':'Disconnected from Bloom. Also remove access in your Google Account settings.');
})});
(async()=>{
 await run(refresh);
 const id=new URLSearchParams(location.search).get('order_id');
 if(id&&data?.orders.some(o=>o.id===id)){history.replaceState(null,'','/billing');await check(id);}
})();
})();
