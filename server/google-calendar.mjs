import {createHash,createCipheriv,createDecipheriv,randomBytes,hkdfSync} from 'node:crypto';
import {OAuth2Client} from 'google-auth-library';
import {pkceChallenge,googleIdentity} from './security.mjs';
export const CALENDAR_SCOPE='https://www.googleapis.com/auth/calendar.app.created';
export const EVENT_TYPES=['review','prep','extra','assessment','deadline','class'];
export const MAX_EVENTS=240;
const hash=x=>createHash('sha256').update(x).digest('hex');
export class CalendarError extends Error{
 constructor(code,message,status=503){super(message);this.code=code;this.status=status}
}
const fail=(code,message,status)=>new CalendarError(code,message,status);
const connectError=()=>fail('CALENDAR_RECONNECT','Google Calendar permission expired or was revoked. Reconnect your calendar.',409);
export function tokenVault(secret){
 const key=Buffer.from(hkdfSync('sha256',secret,'bloom-calendar-r27','refresh-token',32));
 return {
  seal(user,token){
   const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key,iv);c.setAAD(Buffer.from(user));
   return [iv,c.update(token,'utf8'),c.final(),c.getAuthTag()].map(b=>b.toString('base64url')).join('.');
  },
  open(user,value){
   try{const [iv,data,end,tag]=value.split('.').map(x=>Buffer.from(x,'base64url'));const d=createDecipheriv('aes-256-gcm',key,iv);d.setAAD(Buffer.from(user));d.setAuthTag(tag);return Buffer.concat([d.update(data),d.update(end),d.final()]).toString('utf8')}catch{throw connectError()}
  }
 };
}
export function calendarTokenVault(clientSecret,tokenKey){
  const legacy=tokenVault(clientSecret);
  if(!tokenKey)return {...legacy,upgrade:()=>null};
  if(!/^[0-9a-f]{64}$/i.test(tokenKey))throw Error('Invalid Calendar token key.');
  const current=tokenVault(Buffer.from(tokenKey,'hex'));
  const open=(user,value)=>value?.startsWith('v2.')?current.open(user,value.slice(3)):legacy.open(user,value);
  const seal=(user,token)=>'v2.'+current.seal(user,token);
  return {seal,open,upgrade:(user,value)=>value?.startsWith('v2.')?null:seal(user,open(user,value))};
}
export function authorizationURL(config,a,email){
 const url=new URL('https://accounts.google.com/o/oauth2/v2/auth');
 url.search=new URLSearchParams({client_id:config.clientId,redirect_uri:config.redirectUri,response_type:'code',
  scope:'openid email '+CALENDAR_SCOPE,state:a.state,nonce:a.nonce,code_challenge:pkceChallenge(a.verifier),code_challenge_method:'S256',
  access_type:'offline',prompt:'consent select_account',login_hint:email});
 return url.toString();
}
export function googleCalendar(config,fetcher=fetch,verify){
 const vault=calendarTokenVault(config.clientSecret,config.tokenKey);
 const oauth=new OAuth2Client(config.clientId,config.clientSecret,config.redirectUri);
 async function request(url,options,allowed=[]){
  let r;
  try{r=await fetcher(url,{...options,redirect:'error',signal:AbortSignal.timeout(12000)})}catch{throw fail('CALENDAR_NETWORK','Google Calendar could not be reached. Try again.')}
  if(allowed.includes(r.status))return {status:r.status};
  if(!r.ok){
   if(r.status===401)throw connectError();
   if(r.status===429)throw fail('CALENDAR_LIMIT','Google Calendar is busy. Try again in a minute.',429);
   if(r.status===403)throw fail('CALENDAR_PERMISSION','Google Calendar rejected access. Check the Calendar API and reconnect.');
   throw fail('CALENDAR_PROVIDER','Google Calendar could not complete the request. Retry without changing your Bloom plan.');
  }
  if(r.status===204||url==='https://oauth2.googleapis.com/revoke')return {};
  try{return await r.json()}catch{throw fail('CALENDAR_PROVIDER','Unexpected response from Google Calendar.')}
 }
 const tokenRequest=(fields,allowed=[])=>request('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:config.clientId,client_secret:config.clientSecret,...fields})},allowed);
 async function access(user,cipher){
  const t=await tokenRequest({grant_type:'refresh_token',refresh_token:vault.open(user,cipher)},[400]);
  if(t.status===400||!t.access_token)throw connectError();
  return t.access_token;
 }
 return {
  authorize:(a,email)=>authorizationURL(config,a,email),
  upgradeCipher:(user,cipher)=>vault.upgrade(user,cipher),
  async exchange(user,email,code,a){
   const t=await tokenRequest({grant_type:'authorization_code',code,code_verifier:a.verifier,redirect_uri:config.redirectUri});
   if(!t.refresh_token||!t.id_token||!String(t.scope||'').split(' ').includes(CALENDAR_SCOPE))throw fail('CALENDAR_CONSENT','Grant Calendar access and try again.',403);
   const payload=verify?await verify(t.id_token): (await oauth.verifyIdToken({idToken:t.id_token,audience:config.clientId})).getPayload();
   if(googleIdentity(payload,a.nonce).email.toLowerCase()!==email.toLowerCase())throw fail('CALENDAR_ACCOUNT','Choose the same Google account you use to sign in to Bloom.',403);
   return vault.seal(user,t.refresh_token);
  },
  async revoke(user,cipher){
   await request('https://oauth2.googleapis.com/revoke',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({token:vault.open(user,cipher)})},[400]);
  },
  async client(user,cipher){
   const token=await access(user,cipher);
   const api=(path,method='GET',body,allowed=[],etag)=>request('https://www.googleapis.com/calendar/v3/'+path,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json',...(etag?{'If-Match':etag}:{})},...(body?{body:JSON.stringify(body)}:{})},allowed);
   const path=id=>'calendars/'+encodeURIComponent(id);
   const ep=(id,event)=>path(id)+'/events'+(event?'/'+encodeURIComponent(event):'');
   return {
    async createCalendar(zone){const c=await api('calendars','POST',{summary:'Bloom Study Space',description:'Study dates synced from Bloom. Manage your plan in Bloom.',timeZone:zone});if(!c.id)throw fail('CALENDAR_PROVIDER','Google did not return a calendar.');return c.id},
    async exists(id){const r=await api(path(id),'GET',null,[404,410]);return !r.status},
    async info(id){const r=await api(path(id),'GET',null,[404,410]);return r.status?null:r},
    async list(id,scope){
     let next='',items=[];
     do{const p=new URLSearchParams({privateExtendedProperty:'bloomScope='+scope,maxResults:'250',showDeleted:'false'});if(next)p.set('pageToken',next);const r=await api(ep(id)+'?'+p);items.push(...(r.items||[]));next=r.nextPageToken||'';if(items.length>2000)throw fail('CALENDAR_LIMIT','Too many existing Bloom events. Reduce the sync window.')}while(next);
     return items;
    },
    async insert(id,event){return api(ep(id),'POST',event,[409])},
    async get(id,event){return api(ep(id,event),'GET',null,[404,410])},
    async update(id,event,body,etag){return api(ep(id,event),'PATCH',body,[404,410,412],etag)},
    async remove(id,event,etag){return api(ep(id,event),'DELETE',null,[404,410,412],etag)}
   };
  }
 };
}
const dateOK=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&!Number.isNaN(Date.parse(d))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const dayAdd=(d,n)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10);
export const semesterOK=s=>typeof s==='string'&&s.length>0&&s.length<=200&&!/[\x00-\x1f]/.test(s);
export function validateCalendarInput(body,now=new Date()){
 const p=body?.prefs,from=body?.from,events=body?.events;
 if(!semesterOK(body?.semester)||!Number.isSafeInteger(body.revision)||body.revision<1||!dateOK(from)||Math.abs(Date.parse(from)-Date.parse(now.toISOString().slice(0,10)))>86400000||
  !p||(p.time!==undefined&&(typeof p.time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(p.time)))||![7,30,90].includes(p.days)||!Array.isArray(p.types)||!p.types.length||p.types.length>6||new Set(p.types).size!==p.types.length||p.types.some(t=>!EVENT_TYPES.includes(t))||
  ![1,2,3,7].includes(p.lead)||['popup','email','auto'].some(k=>typeof p[k]!=='boolean')||typeof p.zone!=='string'||p.zone.length>80||
  !Array.isArray(events)||events.length>MAX_EVENTS)throw fail('CALENDAR_INPUT','Choose valid preferences and a smaller sync window (up to '+MAX_EVENTS+' events).',400);
 try{new Intl.DateTimeFormat('en',{timeZone:p.zone})}catch{throw fail('CALENDAR_INPUT','Invalid calendar time zone.',400)}
 if((body.check!==undefined&&typeof body.check!=='boolean')||(body.keep!==undefined&&(typeof body.keep!=='string'||!/^[a-f0-9]{64}$/.test(body.keep)))||(body.check&&body.keep))throw fail('CALENDAR_INPUT','Invalid review request.',400);
 const seen=new Set(),clean=[];
 for(const e of events){
  if(!e||typeof e.id!=='string'||!e.id||e.id.length>3000||seen.has(e.id)||!dateOK(e.date)||e.date<from||e.date>=dayAdd(from,p.days)||!p.types.includes(e.type)||
    typeof e.title!=='string'||!e.title.trim()||e.title.length>500||!Number.isFinite(e.minutes)||e.minutes<0||e.minutes>1440)throw fail('CALENDAR_INPUT','A calendar event is invalid. Reload your workspace and try again.',400);
  seen.add(e.id);clean.push({id:e.id,date:e.date,title:e.title.trim(),type:e.type,minutes:Math.round(e.minutes)});
 }
 return {semester:body.semester,revision:body.revision,from,prefs:{days:p.days,types:p.types,lead:p.lead,popup:p.popup,email:p.email,auto:p.auto,zone:p.zone,time:p.time??'19:00'},events:clean,check:body.check===true,keep:body.keep||null};
}
const scopeFor=(user,semester)=>hash(JSON.stringify([user,semester]));
// All-day dates remain the source of truth. Compute the reminder relative to
// midnight in the dedicated calendar's timezone, including DST offsets.
function wallParts(ms,zone){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(ms);
 return Object.fromEntries(parts.map(p=>[p.type,p.value]));
}
function wallMs(date,time,zone){
 const target=Date.parse(date+'T'+time+':00Z');let guess=target;
 for(let i=0;i<5;i++){
  const p=wallParts(guess,zone),actual=Date.parse(p.year+'-'+p.month+'-'+p.day+'T'+p.hour+':'+p.minute+':'+p.second+'Z');
  if(actual===target)return guess;
  guess+=target-actual;
 }
 // A skipped wall-clock time (DST) cannot be exact. Choose the later of
 // the two adjacent interpretations, never send an invalid offset.
 const p=wallParts(guess,zone),actual=Date.parse(p.year+'-'+p.month+'-'+p.day+'T'+p.hour+':'+p.minute+':'+p.second+'Z');
 return Math.max(guess,guess+target-actual);
}
export function reminderMinutes(e,p){
 const lead=['assessment','deadline'].includes(e.type)?p.lead:1;
 return Math.max(0,Math.min(40320,Math.round((wallMs(e.date,'00:00',p.zone)-wallMs(dayAdd(e.date,-lead),p.time??'19:00',p.zone))/60000)));
}
function remoteDate(event,zone){
 if(dateOK(event.start?.date))return event.start.date;
 if(!event.start?.dateTime)return null;
 const value=event.start.dateTime;
 // RFC3339 normally includes an offset; Google also allows an explicit zone.
 let ms=Date.parse(value);
 if(!/(Z|[+-]\d{2}:\d{2})$/i.test(value)){
  const d=value.slice(0,10),t=value.slice(11,16);
  if(!dateOK(d)||!/^\d{2}:\d{2}$/.test(t)||!event.start.timeZone)return null;
  try{ms=wallMs(d,t,event.start.timeZone)}catch{return null}
 }
 if(!Number.isFinite(ms))return null;
 const p=wallParts(ms,zone);return p.year+'-'+p.month+'-'+p.day;
}
function eventBody(e,p,scope){
 const minutes=p.popup||p.email?reminderMinutes(e,p):0;
 const reminders={useDefault:false,overrides:[...(p.popup?[{method:'popup',minutes}]:[]),...(p.email?[{method:'email',minutes}]:[])]};
 const key=hash(e.id),body={summary:e.title,description:e.minutes?'Bloom study block · '+e.minutes+' min':'Bloom study calendar',start:{date:e.date},end:{date:dayAdd(e.date,1)},reminders,
 extendedProperties:{private:{bloomScope:scope,bloomKey:key,bloomDate:e.date}}};
 return {...body,id:'b'+hash(scope+key)};
}
const same=(a,b)=>a.summary===b.summary&&a.description===b.description&&a.start?.date===b.start.date&&a.end?.date===b.end.date&&a.extendedProperties?.private?.bloomDate===b.start.date&&a.reminders?.useDefault===false&&
 JSON.stringify((a.reminders.overrides||[]).map(x=>x.method+':'+x.minutes).sort())===JSON.stringify(b.reminders.overrides.map(x=>x.method+':'+x.minutes).sort());
function proposalFor(e,old,input){
 if(!old)return null;
 const date=remoteDate(old,input.prefs.zone),base=old.extendedProperties.private.bloomDate;
 // Legacy R27 events do not carry a date baseline. On the first R28
 // sync, unequal dates are reviewed rather than guessing which side moved.
 if(!date||date===e.date||(dateOK(base)&&date===base))return null;
 return {id:e.id,title:e.title,type:e.type,from:e.date,to:date,both:dateOK(base)&&e.date!==base,
  token:hash(JSON.stringify([e.id,e.date,e.type,old.id,old.etag||'',date,base||'',old.start,old.end]))};
}
// PATCH merges nested Google objects; explicitly remove a previous timed
// event's dateTime and zone before restoring Bloom's all-day representation.
function patchFields(old,fields){
 const out={...fields};
 for(const key of ['start','end'])if(old[key]?.dateTime||old[key]?.timeZone)out[key]={...fields[key],...(old[key].dateTime?{dateTime:null}:{}),...(old[key].timeZone?{timeZone:null}:{})};
 return out;
}
const retry=()=>fail('CALENDAR_RETRY','Google Calendar changed during sync. Check again before applying a change.',409);
export async function syncCalendar(client,calendar,user,input){
 const scope=scopeFor(user,input.semester),existing=await client.list(calendar,scope);
 const owned=existing.filter(e=>e.extendedProperties?.private?.bloomScope===scope&&e.extendedProperties.private.bloomKey&&e.id);
 const byKey=new Map();for(const e of owned){const k=e.extendedProperties.private.bloomKey;if(!byKey.has(k))byKey.set(k,e)}
 const keep=new Set(),result={added:0,updated:0,removed:0,unchanged:0},changes=[];
 const proposals=new Map();
 for(const e of input.events){
  const old=byKey.get(hash(e.id)),proposal=proposalFor(e,old,input);
  if(proposal)proposals.set(e.id,proposal);
 }
 if(input.keep&&![...proposals.values()].some(c=>c.token===input.keep))throw retry();
 // Protect externally moved entries that no longer match a selected future
 // Bloom entry. E.g. completed review, shorter window or disabled event type.
 let preserved=0;
 const selectedKeys=new Set(input.events.map(e=>hash(e.id)));
 for(const old of owned){
  const props=old.extendedProperties.private,actual=remoteDate(old,input.prefs.zone);
  if(!selectedKeys.has(props.bloomKey)&&actual&&((dateOK(props.bloomDate)&&actual!==props.bloomDate)||(!dateOK(props.bloomDate)&&old.start?.dateTime))){keep.add(old.id);preserved++}
 }
 if(input.check)return {result,changes:[...proposals.values()],preserved};
 for(const e of input.events){
  const body=eventBody(e,input.prefs,scope),key=body.extendedProperties.private.bloomKey,old=byKey.get(key),proposal=proposals.get(e.id);
  if(proposal&&proposal.token!==input.keep){changes.push(proposal);keep.add(old.id);continue}
  let remoteId=old?.id;
  const {id,...fields}=body;
  if(old&&same(old,body))result.unchanged++;
  else if(old){
   const r=await client.update(calendar,old.id,patchFields(old,fields),old.etag);
   if(r.status===412)throw retry();
   if(r.status===404||r.status===410)remoteId=null;else result.updated++;
  }
  if(!remoteId){
   let r=await client.insert(calendar,body);
   if(r.status===409){
    const found=await client.get(calendar,id);
    if(found.extendedProperties?.private?.bloomScope===scope&&found.extendedProperties.private.bloomKey===key&&found.status!=='cancelled'){
     const pending=proposalFor(e,found,input);
     if(pending&&pending.token!==input.keep){changes.push(pending);keep.add(found.id);continue}
     const updated=await client.update(calendar,id,patchFields(found,fields),found.etag);
     if(updated.status===412)throw retry();
     if(updated.status!==404&&updated.status!==410){remoteId=id;result.updated++}
    }
    if(!remoteId){const retryId=id+randomBytes(8).toString('hex');r=await client.insert(calendar,{...body,id:retryId});if(r.status===409)throw retry();remoteId=retryId;result.added++}
   }else{remoteId=id;result.added++}
  }
  keep.add(remoteId);
 }
 // Never remove past, unrelated, or externally moved entries while pending.
 for(const e of owned)if(!keep.has(e.id)&&e.start?.date>=input.from){
  const r=await client.remove(calendar,e.id,e.etag);if(r.status===412)throw retry();result.removed++;
 }
 return {result,changes,preserved};
}
