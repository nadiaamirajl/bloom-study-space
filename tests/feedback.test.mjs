import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {once} from 'node:events';
import {PGlite} from '@electric-sql/pglite';
import {createApp} from '../server/app.mjs';
import {repository} from '../server/repository.mjs';

const file=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
test('feedback is private, validated, saved without login, and bounded by a shared database quota',async t=>{
  const db=new PGlite();
  await db.exec(await file('db/schema.sql'));
  await db.exec(await file('db/feedback.sql'));
  await db.exec(await file('db/feedback.sql')); // migration is safe to rerun
  const repo=repository(db);
  const config={origin:'https://bloom.example.test'};
  const server=createApp({config,repo,googleClient:null}).listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(async()=>{server.closeAllConnections?.();await new Promise(r=>server.close(r));await db.close();});
  const root='http://127.0.0.1:'+server.address().port;
  const payload={category:'suggestion',area:'calendar',message:'  Please add an example for a busy week.  ',replyEmail:'',website:''};
  const send=(body,origin=config.origin)=>fetch(root+'/api/feedback',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify(body)});
  assert.equal((await send(payload,'https://other.example')).status,403);
  for(const invalid of [{message:'short'},{category:'unknown'},{area:'unknown'},{replyEmail:'not-email'},{website:'bot'},{accountId:'secret'},{message:'a'.repeat(2001)},{message:'bad\u0000message'},{replyEmail:123}]){
    assert.equal((await send({...payload,...invalid})).status,400);
  }
  assert.equal((await send({...payload,message:'x'.repeat(16000)})).status,413);
  const saved=await send(payload);assert.equal(saved.status,201);
  const {id,ok}=await saved.json();assert.equal(ok,true);assert.match(id,/^[a-f0-9-]{36}$/);
  const row=(await db.query('SELECT * FROM bloom_feedback WHERE id=$1',[id])).rows[0];
  assert.equal(row.message,'Please add an example for a busy week.');
  assert.equal(row.reply_email,null);assert.equal(row.category,'suggestion');
  assert.equal(Object.hasOwn(row,'user_id'),false);
  assert.equal(Object.hasOwn(row,'ip_address'),false);
  assert.equal((await send({...payload,category:'privacy',replyEmail:'reply@example.test'})).status,201);
  assert.equal((await db.query('SELECT reply_email FROM bloom_feedback WHERE category=$1',['privacy'])).rows[0].reply_email,'reply@example.test');
  assert.equal((await fetch(root+'/api/feedback')).status,404);
  await db.query('UPDATE bloom_feedback_quota SET submissions=60');
  assert.equal((await send(payload)).status,429);
  assert.equal((await db.query('SELECT count(*)::int AS n FROM bloom_feedback')).rows[0].n,2);
  for(const slug of ['privacy','feedback','privacy-request']){
    const response=await fetch(root+'/'+slug);assert.equal(response.status,200);assert.match(await response.text(),/class="support-page"/);
  }
});
test('support pages contain no analytics scripts and are linked from existing surfaces',async()=>{
  for(const slug of ['privacy','feedback','privacy-request']){
    const html=await file('public/'+slug+'.html');
    assert.doesNotMatch(html,/bloom-analytics\.js|posthog\.com\/i\/|_vercel\/insights/);
  }
  for(const slug of ['landing','index','gpa-calculator','exam-study-planner']){
    const html=await file('public/'+slug+'.html');
    assert.match(html,/href="\/privacy"/);assert.match(html,/href="\/feedback"/);
  }
  assert.match(await file('public/privacy.html'),/href="\/privacy-request"/);
  assert.match(await file('public/js/cloud.js'),/privacy-request\?type=delete/);
  const routes=JSON.parse(await file('vercel.json')).rewrites;
  for(const slug of ['privacy','feedback','privacy-request'])assert.ok(routes.some(r=>r.source==='/'+slug&&r.destination==='/'+slug+'.html'));
});
test('feedback gracefully reports unavailable storage; it never fakes a successful submission',async t=>{
  const config={origin:'https://bloom.example.test'};
  const server=createApp({config,repo:null,googleClient:null}).listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>{server.closeAllConnections?.();return new Promise(r=>server.close(r));});
  const res=await fetch('http://127.0.0.1:'+server.address().port+'/api/feedback',{method:'POST',headers:{'Content-Type':'application/json',Origin:config.origin},body:JSON.stringify({category:'general',area:'general',message:'Feedback test while offline.'})});
  assert.equal(res.status,503);assert.equal((await res.json()).code,'FEEDBACK_OFFLINE');
});

test('feedback form keeps the draft on failed requests and confirms only saved references',async()=>{
  const {runInNewContext}=await import('node:vm');
  const elements=new Map();
  function el(id){
    if(!elements.has(id))elements.set(id,{value:'',hidden:false,disabled:false,textContent:'',listeners:{},addEventListener(name,fn){this.listeners[name]=fn;},focus(){this.focused=true;},reset(){for(const key of ['message','replyEmail','website'])el(key).value='';}});
    return elements.get(id);
  }
  for(const [id,value] of Object.entries({area:'calendar',category:'general',message:'Please improve the calendar filters.',replyEmail:'',website:''}))el(id).value=value;
  let response={status:503,json:async()=>({message:'Feedback is unavailable.'})};
  let request;
  runInNewContext(await file('public/js/feedback.js'),{
    document:{getElementById:el},location:{search:'?category=privacy'},URLSearchParams,
    FormData:class{get(id){return el(id).value;}},
    fetch:async(url,options)=>{request={url,options};return response;}
  });
  assert.equal(el('category').value,'privacy');
  await el('feedback-form').listeners.submit({preventDefault(){}});
  assert.equal(el('feedback-status').textContent,'Feedback is unavailable.');
  assert.equal(el('message').value,'Please improve the calendar filters.');
  assert.equal(el('send-feedback').disabled,false);
  response={status:201,json:async()=>({ok:true,id:'12345678-1234-1234-1234-123456789000'})};
  await el('feedback-form').listeners.submit({preventDefault(){}});
  assert.equal(request.url,'/api/feedback');assert.equal(request.options.credentials,'omit');
  assert.equal(el('feedback-form').hidden,true);
  assert.equal(el('feedback-success').hidden,false);
  assert.equal(el('feedback-reference').textContent,'12345678-1234-1234-1234-123456789000');
  assert.equal(el('message').value,'');
  el('send-another').listeners.click({});
  assert.equal(el('feedback-form').hidden,false);
});

test('dedicated privacy requests preselect deletion, switch EN/ID, and confirm receipt only',async()=>{
  const {runInNewContext}=await import('node:vm');
  const elements=new Map();
  function el(id){
    if(!elements.has(id))elements.set(id,{value:'',textContent:'',hidden:false,disabled:false,listeners:{},addEventListener(name,fn){this.listeners[name]=fn;},focus(){this.focused=true;},reportValidity(){return !!el('request-email').value;},reset(){el('request-email').value='';el('request-details').value='';}});
    return elements.get(id);
  }
  const document={getElementById:el,documentElement:{},querySelectorAll:()=>[{dataset:{copy:'heading'},set textContent(value){el('heading').textContent=value;}}]};
  let request,response={status:503,json:async()=>({code:'FEEDBACK_OFFLINE'})};
  runInNewContext(await file('public/js/privacy-request.js'),{
    document,location:{search:'?type=delete&lang=id'},URLSearchParams,
    localStorage:{getItem:()=>null,setItem(){}},fetch:async(url,options)=>{request={url,options};return response;}
  });
  assert.equal(el('request-type').value,'delete');
  assert.equal(el('deletion-note').hidden,false);
  assert.equal(document.documentElement.lang,'id');
  assert.equal(el('send-request').textContent,'Ajukan penghapusan akun');
  el('privacy-language').value='en';el('privacy-language').listeners.change();
  assert.equal(document.documentElement.lang,'en');
  assert.equal(el('send-request').textContent,'Request account deletion');
  await el('privacy-request-form').listeners.submit({preventDefault(){}});
  assert.equal(request,undefined); // contact required
  el('request-email').value='synthetic@example.test';el('request-details').value='Synthetic request';
  await el('privacy-request-form').listeners.submit({preventDefault(){}});
  assert.match(el('request-status').textContent,/preview/);
  assert.equal(el('request-details').value,'Synthetic request');
  response={status:201,json:async()=>({ok:true,id:'test-reference'})};
  await el('privacy-request-form').listeners.submit({preventDefault(){}});
  assert.equal(request.url,'/api/feedback');
  assert.equal(request.options.credentials,'omit');
  const payload=JSON.parse(request.options.body);
  assert.equal(payload.category,'privacy');assert.equal(payload.area,'account');
  assert.equal(payload.replyEmail,'synthetic@example.test');assert.match(payload.message,/Privacy request: Delete my Bloom account/);
  assert.equal(el('privacy-request-form').hidden,true);assert.equal(el('request-success').hidden,false);
  assert.equal(el('request-reference').textContent,'test-reference');
});
