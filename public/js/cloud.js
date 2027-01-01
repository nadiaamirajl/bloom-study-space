/**
 * Express + PostgreSQL account gateway.
 * The server keeps the session in an HttpOnly cookie; browser storage holds
 * only planner data and sync metadata, not Google credentials or tokens.
 */
import {decideWorkspace} from './sync-policy.js';
// Localize presentation copy only; data and scheduler enums remain canonical.
const bloomT=value=>globalThis.BloomI18n?.t(value)??value;
const bloomHTML=(parts,...values)=>globalThis.BloomI18n?.html(parts,...values)??parts.reduce((out,part,i)=>out+part+(i<values.length?String(values[i]):''),'');
const bloomMarkup=value=>globalThis.BloomI18n?.markup(value)??value;
const bloomText=(parts,...values)=>globalThis.BloomI18n?.text(parts,...values)??parts.reduce((out,part,i)=>out+part+(i<values.length?String(values[i]):''),'');

let config={configured:false,databaseReady:false,googleConfigured:false,loginUrl:''};
let user=null, revision=null, dirty=false, ready=false, conflict=false;
let busy=false, hydrating=false, initialCheck=true, lastSeen='', status='Checking account availability…';
let timer=null, inFlight=null;
const app=()=>window.BloomApp;
const esc=value=>app().esc(value);
const metaKey=id=>'bloom.pg.sync.'+id;
const snapshot=()=>app().snapshot();
const serialize=()=>JSON.stringify(snapshot());
function readMeta(id){
  try {const m=JSON.parse(localStorage.getItem(metaKey(id)));return m&&typeof m.dirty==='boolean'?m:null;}
  catch{return null;}
}
function persistMeta(){
  if(!user)return;
  try{localStorage.setItem(metaKey(user.id),JSON.stringify({revision,dirty}));}
  catch{update('Could not persist sync status. Export a backup.');}
}
function lastLocal(){lastSeen=serialize();}
function update(message){
  status=message;
  const el=document.querySelector('.cloud-status');
  if(el)el.textContent=bloomT(message);
  app()?.renderAccount();
  window.BloomPlus?.refreshStorage?.();
}
function clearTimer(){if(timer!==null)clearTimeout(timer);timer=null;}
function scheduleSync(){
  clearTimer();
  if(!user||!ready||conflict||!dirty)return;
  timer=setTimeout(()=>{timer=null;void syncNow();},850);
}
async function request(path,{method='GET',body,accountId}={}){
  // Cookies are shared between tabs; bind requests to the account this tab displays.
  const headers={};
  if(body!==undefined)headers['Content-Type']='application/json';
  if(accountId)headers['X-Bloom-Account']=accountId;
  const response=await fetch(path,{
    method,credentials:'same-origin',cache:'no-store',headers,
    ...(body!==undefined?{body:JSON.stringify(body)}:{})
  });
  let data;
  try{data=await response.json();}catch{throw Error('Bloom API is unavailable. Start the Express server using npm start.');}
  if(!response.ok){
    const error=Error(data.message||'The request could not be completed.');
    error.code=data.code;error.status=response.status;throw error;
  }
  return data;
}
function validateRemote(data){
  if(!data||!Number.isInteger(data.revision)||data.revision<0||
    (data.revision===0?data.workspace!==null:!app().valid(data.workspace)))throw Error('Unsupported workspace data.');
  return data;
}
const cloudWorkspace=async()=>validateRemote(await request('/api/workspace',{accountId:user.id}));

function onLocalSave(){
  if(!user||hydrating||app().currentScope()!==user.id)return;
  const current=serialize();
  if(current===lastSeen)return;
  lastSeen=current;dirty=true;persistMeta();
  if(conflict){update('Newer cloud data exists. Local edits are kept; resolve in Account.');return;}
  if(ready){update('Changes saved on this device. Syncing…');scheduleSync();}
  else update('Changes saved on this device. Cloud connection needed.');
}

async function reconcile(remote,cached,meta){
  const decision=decideWorkspace({cached,meta,remote});
  ready=false;conflict=false;hydrating=true;
  try{
    if(decision==='load-remote'){
      app().switchWorkspace(user.id,remote.workspace);revision=remote.revision;dirty=false;
    }else if(decision==='new-workspace'){
      // A new account starts with its own blank workspace, not the guest's sample.
      revision=0;dirty=true;
    }else if(decision==='save-local'){
      revision=remote.revision;dirty=true;
    }else{
      revision=meta?.revision??null;dirty=true;conflict=true;
    }
    lastLocal();persistMeta();
  }finally{hydrating=false;}
  ready=!conflict;
  if(conflict)update('A different cloud version exists. Your local edits are safe. Export a backup, then choose Load saved progress.');
  else if(dirty){update('Workspace ready. Saving progress…');scheduleSync();}
  else update('Progress loaded from your account.');
}
async function connectWorkspace(next){
  clearTimer();
  user=next;ready=false;conflict=false;revision=null;dirty=false;
  let cached=app().cache(next.id),meta=readMeta(next.id);
  hydrating=true;
  try{
    app().switchWorkspace(next.id,cached);
    revision=meta?.revision??null;dirty=meta?.dirty===true;
    lastLocal();
  }finally{hydrating=false;}
  const baseline=lastSeen;
  try{
    const remote=await cloudWorkspace();
    // Account changes made while the request was in flight count as local work.
    if(serialize()!==baseline){cached=snapshot();meta={revision,dirty:true};}
    await reconcile(remote,cached,meta);
  }catch(error){
    update('Cannot load saved progress. Changes stay on this device. '+error.message);
  }
}
async function reconnect(){
  if(!user)return false;
  try{
    const remote=await cloudWorkspace();
    await reconcile(remote,snapshot(),{revision,dirty});
    return ready;
  }catch(error){update(error.message);return false;}
}

async function syncNow(){
  if(inFlight)return inFlight;
  clearTimer();
  if(!user||!ready||conflict||!dirty||revision===null)return false;
  const account=user.id, expected=revision, data=snapshot(), sent=JSON.stringify(data);
  update('Saving to PostgreSQL…');
  const pending=(async()=>{
    try{
      const result=await request('/api/workspace',{method:'PUT',accountId:account,body:{revision:expected,workspace:data}});
      if(user?.id!==account)return false;
      if(result.revision!==expected+1)throw Error('Unexpected server revision.');
      revision=result.revision;
      const current=serialize();
      lastSeen=current;dirty=current!==sent;persistMeta();
      update(dirty?'More changes to save…':'All changes saved · '+new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}));
      if(dirty)scheduleSync();
      return true;
    }catch(error){
      if(user?.id!==account)return false;
      dirty=true;persistMeta();
      if(error.code==='ACCOUNT_CHANGED'){ready=false;update(error.message);}
      else if(error.status===409){conflict=true;ready=false;update('Newer progress exists on another device. Local edits are kept; resolve in Account.');}
      else if(error.status===401){ready=false;update('Session ended. Your progress is saved locally. Sign out and sign in again to sync.');}
      else update('Cloud save failed. Progress is saved locally. Use Sync now to retry.');
      return false;
    }
  })();
  inFlight=pending;
  try{return await pending;}finally{if(inFlight===pending)inFlight=null;}
}

const button=(action,label,style='btn',disabled=false)=>`<button type="button" class="${style}" data-cloud-action="${action}" ${busy||disabled?'disabled':''}>${bloomT(label)}</button>`;
function open(){
  if(!app())return;
  let content;
  if(user){
    const guest=app().cache(null),canImport=guest?.state?.setupMode==='personal'&&!guest.state.entryPending;
    content=bloomHTML`<div class="field"><label>Google account</label><b>${esc(user.email||user.displayName)}</b></div>
      <p class="helper">Bloom syncs changes to your account when connected. Your local copy stays on this browser even after signing out. On a shared device, use a private browser window.</p>
      <div class="cloud-actions">${button('push','Sync now','btn primary',conflict)}${button('pull','Load saved progress')}${canImport?button('guest','Import guest workspace','btn',conflict):''}${button('logout','Sign out')}</div>
      ${conflict?bloomMarkup('<p class="risk-note">There is a newer cloud version. Export your local backup before loading it. Bloom does not automatically merge conflicting edits.</p>'):''}`;
  }else if(initialCheck){
    content=bloomMarkup('<p class="helper">Checking Google login availability. You can still continue as a guest.</p>');
  }else if(config.configured){
    content=bloomHTML`<p class="helper">Sign in to save progress to your own account and access it on another device. Your guest workspace stays separate.</p><div class="cloud-actions">${button('login',bloomMarkup('<img src="assets/google-g.svg" width="18" height="18" alt="">Continue with Google'),'btn google-button')}</div>`;
  }else{
    content=bloomMarkup('<p class="helper">Google sign-in is unavailable right now. You can keep studying as a guest and export your progress to keep a backup.</p><div class="cloud-actions"><button class="btn primary" type="button" data-close>Continue without an account</button></div>');
  }
  app().openModal('Account &amp; cloud sync',content+bloomHTML`<div class="cloud-actions">${button('backup','Export workspace backup')}<button type="button" class="btn" data-back-welcome>Back to welcome</button></div><div class="cloud-status" role="status">${esc(bloomT(status))}</div><div class="bloom-support-links cloud-privacy-links"><a href="/privacy" target="_blank" rel="noopener">Privacy policy</a><a href="/terms" target="_blank" rel="noopener">Terms of use</a><a href="/privacy-request" target="_blank" rel="noopener">Request my data</a><a class="cloud-delete-link" href="/privacy-request?type=delete" target="_blank" rel="noopener">Request account deletion</a></div>`);
}
function refreshIfOpen(){if(document.querySelector('#modalWrap.open .cloud-status'))open();}
function exportBackup(){
  const blob=new Blob([JSON.stringify(snapshot(),null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='bloom-workspace-'+new Date().toISOString().slice(0,10)+'.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function login(){
  if(!config.configured){open();return;}
  // The backend starts the Google OAuth redirect flow; no Google secret is in frontend code.
  window.location.assign(config.loginUrl);
}
async function pull(){
  if(!confirm('Load saved progress? This replaces the local account workspace. Export a backup first if you have unsynced changes.'))return;
  clearTimer();if(inFlight)await inFlight;
  const before=serialize(),remote=await cloudWorkspace();
  if(!remote.workspace){update('No saved account workspace exists yet. Your local data is unchanged.');return;}
  if(serialize()!==before){update('Local changes were made while loading. Try again to avoid overwriting them.');return;}
  hydrating=true;ready=false;
  try{
    app().switchWorkspace(user.id,remote.workspace);
    revision=remote.revision;dirty=false;conflict=false;lastLocal();persistMeta();
  }finally{hydrating=false;}
  ready=true;update('Saved progress loaded.');open();
}
async function importGuest(){
  const guest=app().cache(null);
  if(!guest||guest.state.setupMode!=='personal'||guest.state.entryPending)throw Error('Create a personal guest semester first.');
  if(conflict||!ready)throw Error('Resolve cloud connection or version conflicts before importing.');
  if(!confirm('Copy your guest workspace into this account? This replaces the account workspace but keeps the guest copy. Export a backup before proceeding.'))return;
  clearTimer();if(inFlight)await inFlight;
  if(conflict||!ready)throw Error('Cloud data changed. Your guest copy is unchanged.');
  hydrating=true;
  try{app().switchWorkspace(user.id,guest);lastLocal();dirty=true;persistMeta();}
  finally{hydrating=false;}
  update('Guest progress copied. Saving it to your account…');scheduleSync();open();
}
async function logout(){
  if(window.BloomPlus?.canLeave&&!window.BloomPlus.canLeave()){update('Study Library has unsaved changes or an upload in progress. Save or back up the library before signing out.');return;}
  clearTimer();if(inFlight)await inFlight;
  if(ready&&dirty)await syncNow();
  if(dirty&&!confirm('Some changes are only on this browser. Sign out anyway? The local account copy will be kept.'))return;
  await request('/api/auth/logout',{method:'POST',accountId:user.id,body:{}});
  clearTimer();user=null;ready=false;conflict=false;revision=null;dirty=false;
  app().switchWorkspace(null);
  update('Signed out. Guest data stays on this browser.');
}
async function action(name){
  if(busy)return;
  if(name==='login'){login();return;}
  busy=true;refreshIfOpen();
  try{
    switch(name){
      case 'backup':exportBackup();break;
      case 'push':
        if(!user)break;
        if(conflict)throw Error('Resolve conflicting cloud progress first.');
        if(!ready)await reconnect();
        if(ready&&!dirty)update('All changes are up to date.');
        else if(ready)await syncNow();
        break;
      case 'pull':if(user)await pull();break;
      case 'guest':if(user)await importGuest();break;
      case 'logout':if(user)await logout();break;
    }
  }catch(error){update(error.message||'Account action could not be completed.');}
  finally{busy=false;refreshIfOpen();}
}
function accountInfo(){
  if(!user)return {name:'Guest workspace',status:initialCheck?'Checking account…':config.configured?'Sign in to Google':'Account & cloud sync'};
  return {name:user.displayName||user.email,status:conflict?'Sync conflict':dirty?'Local edits · sync pending':ready?'Saved progress · Account':'Account · offline'};
}
function connect(){if(user||initialCheck||!config.configured)open();else login();}
async function initialize(){
  try{
    config=await request('/api/config');
    const session=await request('/api/auth/session');
    initialCheck=false;
    if(session.user){
      const before=app().cache(session.user.id);
      await connectWorkspace(session.user);
      const fromLogin=new URLSearchParams(location.search).get('auth')==='success';
      if(fromLogin){
        app().notify('Signed in. Your study space is ready.');
        const guest=app().cache(null);
        if(!before&&guest?.state?.setupMode==='personal')open();
      }
    }else update(config.configured?'Guest mode. Sign in whenever you are ready.':bloomT('Guest mode. Google login is not configured yet.'));
  }catch(error){initialCheck=false;update('Account service unavailable. Guest mode still works.');}
  const url=new URL(location.href),result=url.searchParams.get('auth');
  if(result){
    url.searchParams.delete('auth');history.replaceState(null,'',url.pathname+url.search+url.hash);
    if(result!=='success'){
      const messages={cancelled:'Google login cancelled.',unavailable:'Google login is not configured or the database is offline.',invalid:'Login expired or could not be verified. Try signing in again.',failed:'Google login failed. Check the OAuth settings and try again.',restricted:'This Google account is not approved for the hosted preview. Use an approved account or continue in guest mode.'};
      update(messages[result]||'Google login could not complete.');open();
    }
  }
  app().renderAccount();refreshIfOpen();
  if(config.billingAvailable){window.dispatchEvent(new Event("bloom:billing-ready"));}
}
function start(){
  window.BloomCloud={open,connect,accountInfo,onLocalSave,get configured(){return config.configured;},get billingAvailable(){return config.billingAvailable===true;},get managedPlus(){return config.managedPlus===true;},get billingAccount(){return user?.id||null;},get paymentSandbox(){return config.paymentSandbox!==false;},get checking(){return initialCheck;},get libraryReady(){return Boolean(user&&ready&&!conflict&&!hydrating);},get calendarRevision(){return user&&ready&&!conflict&&!hydrating&&!dirty&&!inFlight&&revision>0?revision:null;}};
  app()?.renderAccount();
  document.addEventListener('click',e=>{const b=e.target.closest('[data-cloud-action]');if(b)void action(b.dataset.cloudAction);});
  window.addEventListener('online',()=>{if(user&&dirty&&!conflict){if(ready)scheduleSync();else void reconnect();}});
  void initialize();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});
else start();
