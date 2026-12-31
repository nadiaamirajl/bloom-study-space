import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {randomUUID} from 'node:crypto';
import {createApp} from '../server/app.mjs';
import {repository} from '../server/repository.mjs';
import {libraryRepository,ACCOUNT_LIMIT} from '../server/library-repository.mjs';
import {supabaseStorage} from '../server/storage.mjs';
import {randomToken,tokenHash,SESSION_COOKIE} from '../server/security.mjs';
const blank=()=>({topics:{},sessions:[],library:{topics:{},results:[]},v8:{scopes:{},guideDismissed:false}});

test('private storage beta: actual SQL + HTTP, revision isolation, file ownership, quota and cleanup',async t=>{
  const db=new PGlite();
  for(const file of ['schema.sql','study-library.sql','study-library.sql'])await db.exec(await readFile(new URL('../db/'+file,import.meta.url),'utf8'));
  const repo=repository(db),lib=libraryRepository({query:db.query.bind(db),connect:async()=>({query:db.query.bind(db),release(){}})});
  const a=await repo.upsertUser({googleSub:'a',email:'a@example.test',displayName:'A'});
  const b=await repo.upsertUser({googleSub:'b',email:'b@example.test',displayName:'B'});
  const c=await repo.upsertUser({googleSub:'c',email:'c@example.test',displayName:'C'});
  const cookies={};
  for(const u of [a,b,c]){const token=randomToken();await repo.createSession(tokenHash(token),u.id,new Date(Date.now()+600000));cookies[u.id]=SESSION_COOKIE+'='+token;}
  const objects=new Map();let fail=false,failDelete=false;
  const storage={async upload(u,id,bytes){objects.set(u+'/'+id,bytes);if(fail)throw Error('timeout')},async download(u,id){return objects.get(u+'/'+id)},async remove(u,id){if(failDelete)throw Error('offline');objects.delete(u+'/'+id)}};
  const config={origin:'http://127.0.0.1',storageBeta:{enabled:true,emails:[a.email,b.email]}};
  const server=createApp({config,repo,libraryRepo:lib,storage}).listen(0,'127.0.0.1');
  await new Promise(r=>server.once('listening',r));config.origin='http://127.0.0.1:'+server.address().port;
  t.after(async()=>{await new Promise(r=>server.close(r));await db.close()});
  const call=(u,path,opts={})=>fetch(config.origin+'/api/library/'+path,{...opts,headers:{Cookie:cookies[u.id],Origin:config.origin,'X-Bloom-Account':u.id,...opts.headers}});
  assert.equal((await fetch(config.origin+'/api/library/sem1')).status,401);
  assert.equal((await call(c,'sem1')).status,404);
  assert.equal((await call(a,'sem1',{headers:{'X-Bloom-Account':b.id}})).status,409);
  const doc=blank();doc.topics.topic={note:'private note',links:[],cards:[{id:'card',front:'Q',back:'A'}],outcomes:{}};
  doc.library.topics.topic={files:[],maps:[{id:'map',root:{id:'n',title:'Root',children:[]}}],questions:[{id:'q',question:'Q',choices:['A','B'],answer:'A'}]};
  const put=(u,revision,document,headers={})=>call(u,'sem1',{method:'PUT',body:JSON.stringify({revision,document}),headers:{'Content-Type':'application/json',...headers}});
  assert.equal((await put(a,0,doc,{'Origin':'https://bad.example'})).status,403);
  assert.equal((await put(a,0,doc)).status,200);
  assert.equal((await put(a,0,doc)).status,409);
  assert.deepEqual((await (await call(a,'sem1')).json()).document,doc);
  assert.equal((await (await call(a,'sem2')).json()).document,null);
  assert.equal((await (await call(b,'sem1')).json()).document,null);
  const upload=(u,body,name='notes.txt')=>call(u,'sem1/files',{method:'POST',headers:{'Content-Type':'application/octet-stream','X-Bloom-Topic':'topic','X-Bloom-Category':'files','X-Bloom-Filename':encodeURIComponent(name)},body});
  assert.equal((await upload(a,'<html>','virus.exe')).status,400);
  assert.equal((await upload(a,'not PDF','fake.pdf')).status,400);
  assert.equal((await upload(a,'text','../test.txt')).status,400);
  let r=await upload(a,'hello');assert.equal(r.status,201);const file=await r.json();
  assert.equal((await (await call(a,'sem2')).json()).used,5);
  assert.equal((await (await call(b,'sem1')).json()).files.length,0);
  assert.equal((await call(b,'files/'+file.id)).status,404);
  assert.equal((await call(b,'files/'+file.id,{method:'DELETE'})).status,404);
  r=await call(a,'files/'+file.id);assert.equal(r.status,200);assert.equal(await r.text(),'hello');assert.equal(r.headers.get('content-type'),'application/octet-stream');assert.equal(r.headers.get('content-disposition'),'attachment');
  // Upload failure is cleaned up. If cleanup fails the reserved quota remains visible.
  fail=true;assert.equal((await upload(a,'failed')).status,503);
  assert.equal((await (await call(a,'sem1')).json()).files.length,1);
  failDelete=true;assert.equal((await upload(a,'failed')).status,503);
  const failed=(await (await call(a,'sem1')).json()).files.find(x=>x.status==='failed');assert.ok(failed);
  fail=false;failDelete=false;assert.equal((await call(a,'files/'+failed.id,{method:'DELETE'})).status,200);
  // Direct quota reservations, including pending objects, cannot exceed the account limit.
  const reservations=[];for(let i=0;i<2;i++){const id=randomUUID();reservations.push(id);assert.equal(await lib.reserve({id,user:a.id,semester:'sem2',topic:'t',category:'files',name:'file.pdf',mime:'application/pdf',size:20*1024*1024}),true)}
  assert.equal(await lib.reserve({id:randomUUID(),user:a.id,semester:'sem2',topic:'t',category:'files',name:'file.pdf',mime:'application/pdf',size:20*1024*1024}),false);
  assert.equal((await (await call(a,'sem1')).json()).limit,ACCOUNT_LIMIT);
  assert.equal((await call(a,'files/'+file.id,{method:'DELETE'})).status,200);
  assert.equal((await call(a,'files/'+file.id)).status,404);
  assert.equal(objects.size,0);
});
test('storage adapter uses only private project URLs, secret header and generated object keys',async()=>{
 const calls=[];const fake=async(url,opts)=>{calls.push({url,opts});return new Response('test')};
 const options={url:'https://example.supabase.co',key:'sb_secret_fake',bucket:'study-materials'};
 const s=supabaseStorage(options,fake);
 await s.upload('user','id',Buffer.from('test'));
 assert.equal((await s.download('user','id')).toString(),'test');
 await s.remove('user','id');
 assert.deepEqual(calls.map(x=>x.url),['https://example.supabase.co/storage/v1/object/study-materials/user/id','https://example.supabase.co/storage/v1/object/authenticated/study-materials/user/id','https://example.supabase.co/storage/v1/object/study-materials']);
 assert.ok(calls.every(x=>x.opts.headers.apikey==='sb_secret_fake'&&x.opts.redirect==='error'));
 assert.deepEqual(JSON.parse(calls[2].opts.body),{prefixes:['user/id']});
 assert.throws(()=>supabaseStorage({...options,url:'https://example.supabase.co.evil.test'},fake));
 assert.throws(()=>supabaseStorage({...options,key:'sb_publishable_notsecret'},fake));
});
test('library endpoints remain disabled on hosted deployments',async t=>{
 const app=createApp({config:{origin:'https://example.vercel.app',storageBeta:{enabled:true,emails:['test@example.com']}},repo:{},libraryRepo:{},storage:{}});
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));t.after(()=>new Promise(r=>server.close(r)));
 assert.equal((await fetch('http://127.0.0.1:'+server.address().port+'/api/library/semester')).status,404);
});
