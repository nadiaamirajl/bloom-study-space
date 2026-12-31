import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {securityHeaders,createBurstLimiter,accountQuota,rateLimitRepository} from '../server/http-protection.mjs';
import {validateWorkspace} from '../server/security.mjs';
import {calendarTokenVault,tokenVault} from '../server/google-calendar.mjs';
import {seal,unseal,backupConnection,encryptDump,decryptDump} from '../scripts/security-backup.mjs';
import {reviewAccount} from '../scripts/privacy-review.mjs';
import {buildConfig} from '../server/config-core.mjs';
import {servePublic} from '../server/worker-assets.mjs';

test('managed security headers deny framing and plugins while permitting established font and checkout sources',async()=>{
  const h=securityHeaders({https:true});
  assert.equal(h['Strict-Transport-Security'],'max-age=86400');
  assert.match(h['Content-Security-Policy'],/frame-ancestors 'none'/);
  assert.match(h['Content-Security-Policy'],/object-src 'none'/);
  assert.ok(!h['Content-Security-Policy'].includes('midtrans.com'));
  const b=securityHeaders({billing:true});
  assert.match(b['Content-Security-Policy'],/https:\/\/app\.sandbox\.midtrans\.com/);
  assert.equal(b['Strict-Transport-Security'],undefined);
  const asset={fetch:async()=>new Response('test')};
  const res=await servePublic(new Request('https://test.example/billing'),asset,{staging:true,billingAvailable:async()=>true});
  assert.match(res.headers.get('content-security-policy'),/app\.midtrans\.com/);
  assert.equal(res.headers.get('x-robots-tag'),'noindex, nofollow');
});
test('bounded isolate limiter resets, rejects excess, and scopes independently',()=>{
  let time=0;const allow=createBurstLimiter({now:()=>time,maxKeys:2});
  assert(allow('a',2));assert(allow('a',2));assert(!allow('a',2));assert(allow('b',1));assert(!allow('c',1));
  time=60000;assert(allow('a',2));assert(allow('c',1));
  assert.equal(accountQuota('/api/calendar/google/sync/','POST').scope,'calendar-sync');
  assert.equal(accountQuota('/api/billing/orders/abc/check','POST').scope,'payment-check');
  assert.equal(accountQuota('/api/paid-library/sem/files','POST').scope,'file-upload');
  assert.equal(accountQuota('/api/library-recovery/files/abc','GET').scope,'file-download');
  assert.equal(accountQuota('/api/billing/notification','POST'),null);
});
test('persistent quota is atomic, independent between accounts and scopes, and resets',async()=>{
  const db=new PGlite();try{
    await db.exec(await readFile(new URL('../db/schema.sql',import.meta.url),'utf8'));
    await db.exec(await readFile(new URL('../db/security.sql',import.meta.url),'utf8'));
    const a=randomUUID(),b=randomUUID();
    for(const id of [a,b])await db.query("INSERT INTO bloom_users(id,google_sub,email,display_name) VALUES($1,$2,'test@example.invalid','Test')",[id,id]);
    const allow=rateLimitRepository(db),q={scope:'sync',limit:3,seconds:60};
    assert.equal((await Promise.all(Array.from({length:8},()=>allow(a,q)))).filter(Boolean).length,3);
    assert(await allow(b,q));assert(await allow(a,{...q,scope:'upload'}));
    await db.query("UPDATE bloom_security_quota SET window_start=now()-interval '61 seconds' WHERE user_id=$1",[a]);
    assert(await allow(a,q));
    await db.query('DELETE FROM bloom_users WHERE id=$1',[a]);
    assert.equal((await db.query('SELECT count(*)::int AS n FROM bloom_security_quota WHERE user_id=$1',[a])).rows[0].n,0);
  }finally{await db.close()}
});
test('workspace rejects injected colors, IDs, prototype keys and excessive nesting',()=>{
  const w={state:{courses:[{id:'c_1',name:'Math',color:'#7296C1'}],topics:[],exams:[],history:[]},archive:[]};
  assert(validateWorkspace(w));
  assert(!validateWorkspace({...w,state:{...w.state,courses:[{id:'c',name:'Math',color:'"; onclick="alert(1)'}]}}));
  assert(!validateWorkspace({...w,state:{...w.state,courses:[{id:'__proto__',name:'Math'}]}}));
  assert(!validateWorkspace({...w,state:{...w.state,extra:JSON.parse('{"__proto__":{}}')}}));
  let deep='value';for(let i=0;i<50;i++)deep={deep};assert(!validateWorkspace({...w,state:{...w.state,deep}}));
});
test('new Calendar vault reads legacy ciphertext and upgrades independently of OAuth secret',()=>{
  const old=tokenVault('legacy-secret').seal('a','test-token'),key=randomBytes(32).toString('hex');
  const vault=calendarTokenVault('legacy-secret',key);
  assert.equal(vault.open('a',old),'test-token');
  const migrated=vault.upgrade('a',old);
  assert.match(migrated,/^v2\./);assert.equal(vault.upgrade('a',migrated),null);
  assert.equal(calendarTokenVault('rotated-oauth-secret',key).open('a',migrated),'test-token');
  assert.throws(()=>vault.open('b',migrated));assert.throws(()=>calendarTokenVault('secret','bad'));
});
test('backup encryption authenticates contents and filename and restore connection rejects hosted or non-drill targets',()=>{
  const key=randomBytes(32),bytes=Buffer.from('synthetic material');
  const encrypted=seal(bytes,key,'example.enc');
  assert.deepEqual(unseal(encrypted,key,'example.enc'),bytes);
  assert.throws(()=>unseal(encrypted,key,'another.enc'));
  encrypted[15]^=1;assert.throws(()=>unseal(encrypted,key,'example.enc'));
  assert.throws(()=>backupConnection('postgresql://u:p@remote.example/bloom_restore_test',{local:true}));
  assert.throws(()=>backupConnection('postgresql://u:p@localhost/bloom',{local:true}));
  assert.equal(backupConnection('postgresql://u:p@localhost/bloom_restore_test',{local:true}).PGDATABASE,'bloom_restore_test');
  assert.throws(()=>backupConnection('postgresql://u:p@ep-test-pooler.neon.tech/bloom?sslmode=require'));
});
test('managed config rejects same PostgreSQL database even when user and pooling differ',()=>{
  const values={APP_ORIGIN:'https://stage.example.com',BLOOM_RELEASE_MODE:'staging',BLOOM_STAGE_DATABASE_URL:'postgresql://x:fake@demo-pooler.neon.tech/db',BLOOM_LIVE_DATABASE_URL:'postgresql://y:fake@demo.neon.tech/db'};
  assert.throws(()=>buildConfig(values),/separate database/);
  assert.doesNotThrow(()=>buildConfig({...values,BLOOM_LIVE_DATABASE_URL:'postgresql://y:fake@demo.neon.tech/live'}));
});
test('privacy inventory is read-only and identifies payment and Calendar dependencies',async()=>{
  const db=new PGlite();try{
    for(const name of ['schema','study-library','payments','commercial','calendar'])await db.exec(await readFile(new URL('../db/'+name+'.sql',import.meta.url),'utf8'));
    const id=randomUUID();await db.query("INSERT INTO bloom_users(id,google_sub,email,display_name) VALUES($1,'example','test@example.invalid','Test')",[id]);
    await db.query("INSERT INTO bloom_calendar_connections(user_id,refresh_cipher) VALUES($1,'fake')",[id]);
    const r=await reviewAccount(db,id);assert.equal(r.exists,true);assert.equal(r.calendar_connected,true);assert.equal(r.payment_orders,0);
    assert.equal((await reviewAccount(db,id)).exists,true);
  }finally{await db.close()}
});

test('streamed encrypted database backup round-trips and detects tampering',async()=>{
  const directory=await mkdtemp(join(tmpdir(),'bloom-backup-test-'));
  try{
    const bytes=randomBytes(200000),key=randomBytes(32),input=join(directory,'input'),encrypted=join(directory,'enc'),output=join(directory,'out');
    await writeFile(input,bytes);await encryptDump(input,encrypted,key);
    assert.equal(await decryptDump(encrypted,output,key),createHash('sha256').update(bytes).digest('hex'));
    assert.deepEqual(await readFile(output),bytes);
    const damaged=await readFile(encrypted);damaged[100]^=1;await writeFile(encrypted,damaged);
    await assert.rejects(decryptDump(encrypted,null,key));
  }finally{await rm(directory,{recursive:true,force:true})}
});
