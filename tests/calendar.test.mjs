import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {createApp} from '../server/app.mjs';
import {repository} from '../server/repository.mjs';
import {calendarRepository} from '../server/calendar-repository.mjs';
import {CalendarError,CALENDAR_SCOPE,authorizationURL,tokenVault,googleCalendar,validateCalendarInput,syncCalendar,reminderMinutes} from '../server/google-calendar.mjs';
import {randomToken,tokenHash,SESSION_COOKIE} from '../server/security.mjs';
const date=new Date().toISOString().slice(0,10);
const add=n=>new Date(Date.parse(date)+n*86400000).toISOString().slice(0,10);
const input=(changes={})=>({semester:'s1',revision:1,from:date,prefs:{days:30,types:['review','deadline'],popup:true,email:true,lead:3,auto:false,zone:'Asia/Jakarta'},events:[{id:'d1',date:add(5),title:'Deadline · Assignment',type:'deadline',minutes:0}],...changes});
function fakeCalendar(){
 const calendars=new Map();let created=0,fail=false;
 const events=id=>calendars.get(id);
 return {calendars,get created(){return created},fail(){fail=true},
  async createCalendar(){const id='cal-'+ ++created;calendars.set(id,new Map());return id},
  async exists(id){return calendars.has(id)},
  async list(id,scope){return [...events(id).values()].filter(e=>e.extendedProperties?.private?.bloomScope===scope)},
  async insert(id,e){if(fail){fail=false;throw new CalendarError('CALENDAR_NETWORK','Retry.')}if(events(id).has(e.id))return {status:409};events(id).set(e.id,structuredClone(e));return {...e,status:'confirmed'}},
  async get(id,e){return events(id).get(e)||{status:404}},
  async update(id,e,b){if(!events(id).has(e))return {status:404};events(id).set(e,{...b,id:e});return {...b,status:'confirmed'}},
  async remove(id,e){events(id).delete(e);return {}}
 };
}
test('OAuth state, PKCE, narrow scope, server token encryption and account binding',async()=>{
 const config={clientId:'fake-id',clientSecret:'fake-secret',redirectUri:'http://localhost:5173/api/calendar/google/callback'};
 const u=new URL(authorizationURL(config,{state:'state',verifier:'verifier',nonce:'nonce'},'a@example.test'));
 assert.equal(u.origin,'https://accounts.google.com');assert.equal(u.searchParams.get('access_type'),'offline');assert.equal(u.searchParams.get('code_challenge_method'),'S256');
 assert.equal(u.searchParams.get('scope'),'openid email '+CALENDAR_SCOPE);
 assert.equal(u.searchParams.get('redirect_uri'),config.redirectUri);
 const v=tokenVault(config.clientSecret),sealed=v.seal('a','refresh-secret');
 assert.ok(!sealed.includes('refresh-secret'));assert.equal(v.open('a',sealed),'refresh-secret');assert.throws(()=>v.open('b',sealed));
 const calls=[];
 const gc=googleCalendar(config,async(url,o)=>{
  calls.push([url,o]);return Response.json({refresh_token:'refresh-secret',id_token:'id-token',scope:CALENDAR_SCOPE,access_token:'access-secret'});
 },async()=>({nonce:'nonce',sub:'s',email:'a@example.test',email_verified:true}));
 const cipher=await gc.exchange('a','a@example.test','code',{verifier:'verifier',nonce:'nonce'});assert.equal(v.open('a',cipher),'refresh-secret');
 await assert.rejects(()=>gc.exchange('b','b@example.test','code',{verifier:'verifier',nonce:'nonce'}),e=>e.code==='CALENDAR_ACCOUNT');
 assert.equal(calls[0][0],'https://oauth2.googleapis.com/token');assert.equal(calls[0][1].body.get('code_verifier'),'verifier');
});
test('reject invalid dates, window, duplicate IDs, excessive events and preferences',()=>{
 assert.equal(validateCalendarInput(input()).prefs.zone,'Asia/Jakarta');
 for(const x of [
  input({events:[{...input().events[0],date:'2026-02-31'}]}),
  input({events:[{...input().events[0],date:add(30)}]}),
  input({events:[input().events[0],input().events[0]]}),
  input({events:Array.from({length:241},(_,i)=>({...input().events[0],id:String(i)}))}),
  input({prefs:{...input().prefs,lead:99}}),
  input({prefs:{...input().prefs,time:'24:00'}}),
  input({keep:'invalid'}),
  input({prefs:{...input().prefs,zone:'invalid'}}),
  input({prefs:{...input().prefs,types:['unknown']}})
 ])assert.throws(()=>validateCalendarInput(x),e=>e.code==='CALENDAR_INPUT');
});
test('sync idempotent, changes, removal, preservation, and reminder payload',async()=>{
 const client=fakeCalendar(),id=await client.createCalendar();
 const original=validateCalendarInput(input());
 assert.deepEqual((await syncCalendar(client,id,'a',original)).result,{added:1,updated:0,removed:0,unchanged:0});
 const map=client.calendars.get(id),first=[...map.values()][0];
 assert.match(first.id,/^[a-v0-9]+$/);
 assert.deepEqual(first.reminders,{useDefault:false,overrides:[{method:'popup',minutes:3180},{method:'email',minutes:3180}]});
 assert.equal(first.end.date,add(6));
 assert.deepEqual((await syncCalendar(client,id,'a',original)).result,{added:0,updated:0,removed:0,unchanged:1});
 const moved=validateCalendarInput(input({events:[{...original.events[0],date:add(8)}]}));
 assert.equal((await syncCalendar(client,id,'a',moved)).result.updated,1);assert.equal(map.get(first.id).start.date,add(8));assert.equal(map.size,1);
 await syncCalendar(client,id,'a',validateCalendarInput(input({semester:'s2'})));
 map.set('private',{id:'private',summary:'Personal event',start:{date:add(2)}});
 map.set('past',{...first,id:'past',start:{date:add(-1)},extendedProperties:{private:{...first.extendedProperties.private,bloomKey:'old',bloomDate:add(-1)}}});
 assert.equal((await syncCalendar(client,id,'a',validateCalendarInput(input({events:[]})))).result.removed,1);
 assert.equal(map.size,3);assert.ok(map.has('private')&&map.has('past'));
});
test('R28 date proposals survive sync, require exact approval and reconcile after Bloom saves',async()=>{
 const client=fakeCalendar(),id=await client.createCalendar(),original=validateCalendarInput(input({events:[{id:'review-t1',date:add(5),title:'Review · Topic',type:'review',minutes:25}]}));
 await syncCalendar(client,id,'a',original);
 const map=client.calendars.get(id),event=[...map.values()][0];
 // Google timed event is on a different date in the dedicated timezone.
 event.start={dateTime:add(4)+'T18:30:00-07:00'};event.end={dateTime:add(4)+'T19:00:00-07:00'};
 assert.equal((await syncCalendar(client,id,'a',original)).changes.length,0); // Jakarta is already the next day
 const synced=map.get(event.id);
 synced.start={dateTime:add(4)+'T23:55:00+07:00'};synced.end={dateTime:add(5)+'T00:20:00+07:00'};
 const pending=await syncCalendar(client,id,'a',original);
 assert.equal(pending.result.updated,0);assert.equal(pending.changes.length,1);assert.equal(pending.changes[0].to,add(4));assert.equal(pending.changes[0].from,add(5));
 assert.equal(map.get(event.id).start.dateTime,synced.start.dateTime);
 const token=pending.changes[0].token;
 assert.equal((await syncCalendar(client,id,'a',{...original,check:true})).changes[0].token,token);
 synced.start={date:add(3)};synced.end={date:add(4)};
 await assert.rejects(()=>syncCalendar(client,id,'a',{...original,keep:token}),e=>e.code==='CALENDAR_RETRY');
 assert.equal(map.get(event.id).start.date,add(3));
 const both=await syncCalendar(client,id,'a',{...original,events:[{...original.events[0],date:add(6)}]});
 assert.equal(both.changes[0].both,true);
 const kept=await syncCalendar(client,id,'a',{...original,keep:(await syncCalendar(client,id,'a',original)).changes[0].token});
 assert.equal(kept.changes.length,0);assert.equal(map.get(event.id).start.date,add(5));
 // Approval in Bloom: the planner date now equals Google's proposed date.
 map.get(event.id).start={date:add(7)};map.get(event.id).end={date:add(8)};
 const applied=await syncCalendar(client,id,'a',{...original,events:[{...original.events[0],date:add(7)}]});
 assert.equal(applied.changes.length,0);assert.equal(map.get(event.id).extendedProperties.private.bloomDate,add(7));
 assert.equal(map.size,1);
});
test('R28 migration, unmatched external moves and conditional writes',async()=>{
 const client=fakeCalendar(),id=await client.createCalendar(),original=validateCalendarInput(input());
 await syncCalendar(client,id,'a',original);
 const map=client.calendars.get(id),event=[...map.values()][0];
 delete event.extendedProperties.private.bloomDate;event.start={date:add(4)};event.end={date:add(5)};
 const legacy=await syncCalendar(client,id,'a',original);
 assert.equal(legacy.changes.length,1);
 await syncCalendar(client,id,'a',{...original,keep:legacy.changes[0].token});
 const moved=map.get(event.id);moved.start={date:add(7)};moved.end={date:add(8)};
 const omitted=await syncCalendar(client,id,'a',{...original,events:[]});
 assert.equal(omitted.preserved,1);assert.equal(map.size,1);
 client.update=async()=>({status:412});
 const change=await syncCalendar(client,id,'a',original);
 await assert.rejects(()=>syncCalendar(client,id,'a',{...original,keep:change.changes[0].token}),e=>e.code==='CALENDAR_RETRY');
});
test('R28 reminder clock uses selected lead and actual calendar timezone',()=>{
 const p={...input().prefs,time:'19:00'};
 assert.equal(reminderMinutes({date:'2027-01-02',type:'review'},p),300);
 assert.equal(reminderMinutes({date:'2027-01-02',type:'deadline'},p),3180);
 assert.equal(reminderMinutes({date:'2027-01-02',type:'review'},{...p,time:'07:30'}),990);
 // Spring DST transition in New York: midnight Monday is 23 hours after midnight Sunday.
 assert.equal(reminderMinutes({date:'2027-03-15',type:'review'},{...p,time:'00:00',zone:'America/New_York'}),1380);
});
test('R27 additive SQL and HTTP: gated connection, callback, conflict, sync retry, disconnect',async t=>{
 const db=new PGlite();
 for(const f of ['schema.sql','calendar.sql','calendar.sql'])await db.exec(await readFile(new URL('../db/'+f,import.meta.url),'utf8'));
 // Model the Worker's request-scoped max:1 PostgreSQL pool. A nested pool.query
 // while the transaction owns its only client would time out on Cloudflare.
 let checkedOut=false;
 const pool={async query(...args){assert.equal(checkedOut,false,'single-client pool exhausted');return db.query(...args)},
  async connect(){assert.equal(checkedOut,false);checkedOut=true;return {query:db.query.bind(db),release(){assert.equal(checkedOut,true);checkedOut=false}}}};
 const repo=repository(pool),calendarRepo=calendarRepository(pool);
 const a=await repo.upsertUser({googleSub:'a',email:'a@example.test',displayName:'A'}),b=await repo.upsertUser({googleSub:'b',email:'b@example.test',displayName:'B'});
 const cookie={};for(const user of [a,b]){const token=randomToken();await repo.createSession(tokenHash(token),user.id,new Date(Date.now()+600000));cookie[user.id]=SESSION_COOKIE+'='+token}
 await repo.writeWorkspace(a.id,0,{state:{semesterId:'s1'}});
 const paid=new Set(),paymentRepo={entitlement:async u=>({active:paid.has(u)})};
 const client=fakeCalendar(),provider={authorize:(a)=>'https://accounts.google.com/o/oauth2/v2/auth?state='+a.state,exchange:async(u)=>'cipher-'+u,client:async()=>client,revoke:async()=>{}};
 const cfg={origin:'http://127.0.0.1',calendarBeta:{enabled:true},paymentBeta:{enabled:true,emails:[a.email,b.email]},secureCookie:false};
 const server=createApp({config:cfg,repo,calendarRepo,calendarProvider:provider,paymentRepo,midtrans:{}}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));cfg.origin+=':'+server.address().port;
 t.after(async()=>{await new Promise(r=>server.close(r));await db.close()});
 const root=cfg.origin+'/api/calendar/google';
 const call=(u,path='',body,extra={})=>fetch(root+path,{method:body===undefined?'GET':'POST',headers:{Cookie:cookie[u.id],Origin:cfg.origin,'X-Bloom-Account':u.id,'Content-Type':'application/json',...extra},body:body===undefined?undefined:JSON.stringify(body),redirect:'manual'});
 assert.equal((await fetch(root+'?semester=s1')).status,401);
 assert.equal((await call(a,'/connect',{})).status,403);
 paid.add(a.id);paid.add(b.id);
 assert.equal((await call(a,'/connect',{},{Origin:'http://evil.test'})).status,403);
 assert.equal((await call(a,'/connect',{}, {'X-Bloom-Account':b.id})).status,409);
 const start=await call(a,'/connect',{});assert.equal(start.status,200);
 const state=new URL((await start.json()).url).searchParams.get('state'),attemptCookie=start.headers.get('set-cookie').split(';')[0];
 const cb=(u)=>call(u,'/callback?state='+state+'&code=demo',undefined,{Cookie:cookie[u.id]+'; '+attemptCookie});
 assert.match((await cb(b)).headers.get('location'),/calendar=invalid/);
 assert.match((await cb(a)).headers.get('location'),/calendar=connected/);
 assert.match((await cb(a)).headers.get('location'),/calendar=invalid/);
 let status=await (await call(a,'?semester=s1')).json();
 assert.equal(status.connected,true);assert.ok(!JSON.stringify(status).includes('cipher'));
 assert.equal((await (await call(b,'?semester=s1')).json()).connected,false);
 assert.equal((await call(a,'/sync',input({revision:2}))).status,409);
 assert.equal((await call(a,'/sync',input({semester:'s2'}))).status,409);
 client.fail();assert.equal((await call(a,'/sync',input())).status,503);
 assert.equal(client.created,1);
 const synced=await call(a,'/sync',input());assert.equal(synced.status,200);assert.equal((await synced.json()).result.added,1);assert.equal(client.created,1);
 const twice=await (await call(a,'/sync',input())).json();assert.equal(twice.result.unchanged,1);
 status=await (await call(a,'?semester=s1')).json();assert.ok(status.lastSync);assert.equal(status.prefs.email,true);
 const event=[...client.calendars.get('cal-1').values()][0];event.start={date:add(4)};event.end={date:add(5)};
 const proposed=await (await call(a,'/sync',input())).json();
 assert.equal(proposed.changes.length,1);assert.equal(proposed.changes[0].to,add(4));
 const checked=await (await call(a,'/sync',input({check:true}))).json();
 assert.equal(checked.changes[0].token,proposed.changes[0].token);
 assert.equal(event.start.date,add(4));
 const kept=await (await call(a,'/sync',input({keep:proposed.changes[0].token,prefs:{...input().prefs,time:'08:30'}}))).json();
 assert.equal(kept.changes.length,0);assert.equal(kept.prefs.time,'08:30');
 assert.equal(client.calendars.get('cal-1').get(event.id).start.date,add(5));
 assert.equal((await (await call(a,'?semester=s1')).json()).prefs.time,'08:30');

 paid.delete(a.id);assert.equal((await call(a,'/sync',input())).status,403);
 assert.equal((await call(a,'/disconnect',{})).status,200);
 assert.equal((await (await call(a,'?semester=s1')).json()).connected,false);
 assert.equal(client.calendars.get('cal-1').size,1);
});
test('Calendar beta routes disabled without explicit flag',async t=>{
 const server=createApp({config:{origin:'http://localhost:5173',calendarBeta:{enabled:false}},repo:{},calendarRepo:{},calendarProvider:{},paymentRepo:{},midtrans:{}}).listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
 t.after(()=>new Promise(r=>server.close(r)));
 assert.equal((await fetch('http://127.0.0.1:'+server.address().port+'/api/calendar/google?semester=s1')).status,404);
});
