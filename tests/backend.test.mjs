import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {spawn,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {once} from 'node:events';
import {PGlite} from '@electric-sql/pglite';
import {createApp} from '../server/app.mjs';
import {repository} from '../server/repository.mjs';
import {decideWorkspace} from '../public/js/sync-policy.js';
import {randomToken,tokenHash,pkceChallenge,googleIdentity,validateWorkspace,readCookie} from '../server/security.mjs';

const workspace = name => ({
  state:{semesterId:'s1',semesterName:name,setupMode:'personal',
    courses:[{id:'math',name:'Mathematics',code:'MATH'}],
    topics:[{id:'topic',course:'math',title:'Matrices',learned:'2027-01-01'}],
    exams:[{id:'exam',course:'math',name:'Midterm'}],history:[],
    gradeItems:[{id:'g1',score:90}],gardenPlants:{math:'lotus'}},
  archive:[{semesterName:'Previous semester',courses:[],topics:[],exams:[],history:[]}]
});
function readConfig(env) {
  const url=new URL('../server/config.mjs',import.meta.url).href;
  return spawnSync(process.execPath,['--input-type=module','-e',
    `import {config} from ${JSON.stringify(url)}; console.log(JSON.stringify(config));`],
    {encoding:'utf8',env:{DOTENV_CONFIG_PATH:fileURLToPath(new URL('./nonexistent-config.env',import.meta.url)),DOTENV_CONFIG_QUIET:'true',...env}});
}
test('local and Render deployments use their own canonical origins and ports',()=>{
  const local=readConfig({});
  assert.equal(local.status,0,local.stderr);
  const localConfig=JSON.parse(local.stdout);
  assert.equal(localConfig.host,'127.0.0.1');
  assert.equal(localConfig.origin,'http://localhost:5173');
  assert.equal(localConfig.secureCookie,false);
  assert.deepEqual(localConfig.allowedGoogleEmails,[]);
  const render=readConfig({NODE_ENV:'production',RENDER:'true',PORT:'10000',
    RENDER_EXTERNAL_URL:'https://example.onrender.com',BLOOM_ALLOWED_GOOGLE_EMAILS:' Alice@example.com, bob@example.com '});
  assert.equal(render.status,0,render.stderr);
  const cfg=JSON.parse(render.stdout);
  assert.equal(cfg.host,'0.0.0.0');
  assert.equal(cfg.port,10000);
  assert.equal(cfg.origin,'https://example.onrender.com');
  assert.equal(cfg.callback,'https://example.onrender.com/api/auth/google/callback');
  assert.equal(cfg.secureCookie,true);
  assert.deepEqual(cfg.allowedGoogleEmails,['alice@example.com','bob@example.com']);
});
test('production rejects a non-HTTPS origin and accepts an explicit HTTPS override',()=>{
  const invalid=readConfig({NODE_ENV:'production',APP_ORIGIN:'http://localhost:5173'});
  assert.notEqual(invalid.status,0);
  const custom=readConfig({NODE_ENV:'production',RENDER:'true',RENDER_EXTERNAL_URL:'https://example.onrender.com',
    APP_ORIGIN:'https://bloom.example.com'});
  assert.equal(custom.status,0,custom.stderr);
  assert.equal(JSON.parse(custom.stdout).callback,'https://bloom.example.com/api/auth/google/callback');
});
test('Vercel uses an HTTPS production alias and keeps nonproduction deploys guest-only',()=>{
  const base={NODE_ENV:'production',VERCEL:'1',
    VERCEL_PROJECT_PRODUCTION_URL:'bloom-example.vercel.app',VERCEL_URL:'bloom-123.vercel.app',
    DATABASE_URL:'postgresql://fake:fake@example.invalid/db',GOOGLE_CLIENT_ID:'fake-id',GOOGLE_CLIENT_SECRET:'fake-secret'};
  const prod=readConfig({...base,VERCEL_ENV:'production',BLOOM_ALLOWED_GOOGLE_EMAILS:'tester@example.com'});
  assert.equal(prod.status,0,prod.stderr);
  const cfg=JSON.parse(prod.stdout);
  assert.equal(cfg.origin,'https://bloom-example.vercel.app');
  assert.equal(cfg.callback,'https://bloom-example.vercel.app/api/auth/google/callback');
  assert.equal(cfg.secureCookie,true);
  assert.equal(cfg.databaseUrl,base.DATABASE_URL);
  assert.equal(cfg.googleClientId,'fake-id');
  assert.deepEqual(cfg.allowedGoogleEmails,['tester@example.com']);
  const preview=readConfig({...base,VERCEL_ENV:'preview',VERCEL_BRANCH_URL:'bloom-branch.vercel.app'});
  assert.equal(preview.status,0,preview.stderr);
  const p=JSON.parse(preview.stdout);
  assert.equal(p.origin,'https://bloom-branch.vercel.app');
  assert.equal(p.databaseUrl,'');
  assert.equal(p.googleClientId,'');
  assert.equal(p.googleClientSecret,'');
  const override=readConfig({...base,VERCEL_ENV:'production',APP_ORIGIN:'https://custom.example.com'});
  assert.equal(override.status,0,override.stderr);
  assert.equal(JSON.parse(override.stdout).origin,'https://custom.example.com');
});
test('Vercel entry exports the same Express app without a listener, serving guest API and static files',()=>{
  const url=new URL('../app.mjs',import.meta.url).href;
  const code=`import assert from 'node:assert/strict';
    import app from ${JSON.stringify(url)};
    const server=app.listen(0,'127.0.0.1');
    await new Promise(r=>server.once('listening',r));
    try {
      const base='http://127.0.0.1:'+server.address().port;
      const health=await fetch(base+'/api/health');
      assert.equal(health.status,200);
      assert.deepEqual(await health.json(),{status:'ok'});
      const config=await fetch(base+'/api/config').then(r=>r.json());
      assert.equal(config.loginUrl,'https://bloom-example.vercel.app/api/auth/google');
      assert.equal(config.configured,false);
      assert.equal((await fetch(base+'/')).status,200);
      assert.equal((await fetch(base+'/.env')).status,404);
      assert.equal((await fetch(base+'/api/workspace')).status,401);
    } finally { await new Promise(r=>server.close(r)); }`;
  const result=spawnSync(process.execPath,['--input-type=module','-e',code],{encoding:'utf8',timeout:10000,
    env:{NODE_ENV:'production',VERCEL:'1',VERCEL_ENV:'production',VERCEL_PROJECT_PRODUCTION_URL:'bloom-example.vercel.app',
      DOTENV_CONFIG_PATH:fileURLToPath(new URL('./nonexistent-config.env',import.meta.url)),DOTENV_CONFIG_QUIET:'true'}});
  assert.equal(result.status,0,result.stderr||String(result.error||''));
});
test('workspace validation, opaque cookie, stable Google sub and nonce',()=>{
  const a=randomToken();assert.equal(a.length,43);assert.equal(tokenHash(a).length,64);
  assert.equal(readCookie({headers:{cookie:'bloom_session='+a}},'bloom_session'),a);
  assert.equal(readCookie({headers:{cookie:'bloom_session=bad'}},'bloom_session'),null);
  assert(validateWorkspace(workspace('Semester 2')));
  assert(!validateWorkspace({state:{entryPending:true},archive:[]}));
  assert(!validateWorkspace({...workspace('A'),archive:[{courses:[]}]}));
  const identity=googleIdentity({nonce:'n',sub:'g-1',email:'test@example.com',email_verified:true,name:'Test'},'n');
  assert.equal(identity.googleSub,'g-1');
  assert.throws(()=>googleIdentity({nonce:'bad',sub:'a',email:'x',email_verified:true},'n'));
  assert.throws(()=>googleIdentity({nonce:'n',sub:'a',email:'x',email_verified:false},'n'));
});
test('sync policy avoids replacing dirty caches with a different remote revision',()=>{
  const r={revision:2,workspace:workspace('Remote')},empty={revision:0,workspace:null},cache=workspace('Local');
  assert.equal(decideWorkspace({cached:null,meta:null,remote:r}),'load-remote');
  assert.equal(decideWorkspace({cached:null,meta:null,remote:empty}),'new-workspace');
  assert.equal(decideWorkspace({cached:cache,meta:{revision:1,dirty:false},remote:r}),'load-remote');
  assert.equal(decideWorkspace({cached:cache,meta:{revision:2,dirty:true},remote:r}),'save-local');
  assert.equal(decideWorkspace({cached:cache,meta:{revision:1,dirty:true},remote:r}),'conflict');
  assert.equal(decideWorkspace({cached:cache,meta:null,remote:r}),'conflict');
  assert.equal(decideWorkspace({cached:cache,meta:{revision:2,dirty:false},remote:empty}),'conflict');
});
test('HTTP and PostgreSQL schema: verified login flow, isolated accounts, atomic revisions, cookie logout',async t=>{
  // Runs real PostgreSQL SQL in PGlite (WebAssembly). Google itself is mocked;
  // a live OAuth sign-in still needs the developer's registered credentials.
  const db=new PGlite();
  await db.exec(await readFile(new URL('../db/schema.sql',import.meta.url),'utf8'));
  const repo=repository(db);
  assert.equal(await repo.ready(),true);
  const config={origin:'http://127.0.0.1',callback:'',secureCookie:false,googleClientId:'demo-id',googleClientSecret:'demo-secret'};
  const attempts=new Map();
  const googleClient={
    async getToken({code,codeVerifier,redirect_uri}){
      const a=attempts.get(code);
      assert(a);assert.equal(pkceChallenge(codeVerifier),a.challenge);assert.equal(redirect_uri,config.callback);
      return {tokens:{id_token:code}};
    },
    async verifyIdToken({idToken,audience}){
      assert.equal(audience,config.googleClientId);
      const a=attempts.get(idToken);
      return {getPayload:()=>({nonce:a.nonce,sub:'google-'+idToken,email:idToken+'@example.com',name:idToken,email_verified:true})};
    }
  };
  const server=createApp({config,repo,googleClient}).listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  config.origin='http://127.0.0.1:'+server.address().port;
  config.callback=config.origin+'/api/auth/google/callback';
  t.after(async()=>{await new Promise(resolve=>server.close(resolve));await db.close();});
  const call=(path,options={})=>fetch(config.origin+path,{redirect:'manual',...options});
  const cookie=(response,name)=>{
    const value=response.headers.get('set-cookie')||'';
    const match=value.match(new RegExp(name+'=([^;,]+)'));
    assert(match,'missing cookie '+name);return name+'='+match[1];
  };
  assert.equal((await (await call('/api/config')).json()).configured,true);
  assert.equal((await call('/api/workspace')).status,401);
  assert.equal((await call('/')).status,200);
  assert.equal((await call('/.env')).status,404);
  const login=async (code,allowed=true)=>{
    const start=await call('/api/auth/google');
    assert.equal(start.status,302);
    const oauth=new URL(start.headers.get('location'));
    assert.equal(oauth.origin,'https://accounts.google.com');
    assert.equal(oauth.searchParams.get('scope'),'openid email profile');
    assert.equal(oauth.searchParams.get('redirect_uri'),config.callback);
    assert.equal(oauth.searchParams.get('code_challenge_method'),'S256');
    attempts.set(code,{nonce:oauth.searchParams.get('nonce'),challenge:oauth.searchParams.get('code_challenge')});
    const state=oauth.searchParams.get('state'),browserCookie=cookie(start,'bloom_oauth');
    const callback='/api/auth/google/callback?'+new URLSearchParams({code,state});
    // No browser cookie, no account/session.
    assert.match((await call(callback)).headers.get('location'),/auth=invalid$/);
    const done=await call(callback,{headers:{cookie:browserCookie}});
    if(!allowed){
      assert.equal(done.status,303);
      assert.match(done.headers.get('location'),/auth=restricted$/);
      assert.doesNotMatch(done.headers.get('set-cookie')||'',/bloom_session=/);
      return;
    }
    assert.equal(done.status,303);assert.match(done.headers.get('location'),/auth=success$/);
    const pairs=done.headers.get('set-cookie');
    assert.match(pairs,/HttpOnly/i);assert.match(pairs,/SameSite=Lax/i);
    const sessionCookie=cookie(done,'bloom_session');
    const replay=await call(callback,{headers:{cookie:browserCookie}});
    assert.match(replay.headers.get('location'),/auth=invalid$/);
    return sessionCookie;
  };
  const a=await login('Jofia'),b=await login('Sarah');
  const meA=await (await call('/api/auth/session',{headers:{cookie:a}})).json();
  const meB=await (await call('/api/auth/session',{headers:{cookie:b}})).json();
  assert.notEqual(meA.user.id,meB.user.id);
  const put=(session,revision,data,origin=config.origin,account=session===a?meA.user.id:meB.user.id)=>call('/api/workspace',{method:'PUT',headers:{cookie:session,origin,'content-type':'application/json',...(account?{'X-Bloom-Account':account}:{})},body:JSON.stringify({revision,workspace:data,userId:meA.user.id})});
  assert.equal((await put(a,0,workspace('A'),'https://unrelated.example')).status,403);
  assert.equal((await put(a,0,{state:{},archive:[]})).status,400);
  let response=await put(a,0,workspace('A'));
  assert.equal(response.status,200);assert.equal((await response.json()).revision,1);
  assert.equal((await put(a,0,workspace('Stale'))).status,409);
  // Even a supplied userId from another account is ignored.
  const bEmpty=await (await call('/api/workspace?userId='+meA.user.id,{headers:{cookie:b}})).json();
  assert.equal(bEmpty.workspace,null);
  response=await put(b,0,workspace('B'));
  assert.equal(response.status,200);
  // Simulate an old A tab whose browser cookie now belongs to B.
  const staleRead=await call('/api/workspace',{headers:{cookie:b,'X-Bloom-Account':meA.user.id}});
  assert.equal(staleRead.status,409);
  assert.equal((await staleRead.json()).code,'ACCOUNT_CHANGED');
  const staleWrite=await put(b,1,workspace('A stale tab'),config.origin,meA.user.id);
  assert.equal(staleWrite.status,409);
  assert.equal((await staleWrite.json()).code,'ACCOUNT_CHANGED');
  const missingAccount=await put(b,1,workspace('No expected account'),config.origin,null);
  assert.equal(missingAccount.status,400);
  assert.equal((await missingAccount.json()).code,'ACCOUNT_REQUIRED');
  const staleLogout=await call('/api/auth/logout',{method:'POST',headers:{cookie:b,origin:config.origin,'X-Bloom-Account':meA.user.id,'content-type':'application/json'},body:'{}'});
  assert.equal(staleLogout.status,409);
  assert.equal((await staleLogout.json()).code,'ACCOUNT_CHANGED');
  assert.equal((await (await call('/api/auth/session',{headers:{cookie:b}})).json()).user.id,meB.user.id);
  const writes=await Promise.all([put(a,1,workspace('A revision 2')),put(a,1,workspace('A concurrent'))]);
  assert.deepEqual(writes.map(x=>x.status).sort(),[200,409]);
  const actualA=await (await call('/api/workspace',{headers:{cookie:a}})).json();
  const actualB=await (await call('/api/workspace',{headers:{cookie:b}})).json();
  assert.equal(actualA.revision,2);
  assert.equal(actualB.revision,1);
  assert.equal(actualB.workspace.state.semesterName,'B');
  assert.equal(actualA.workspace.state.gardenPlants.math,'lotus');
  assert.equal(actualA.workspace.archive[0].semesterName,'Previous semester');
  assert.equal((await call('/api/auth/logout',{method:'POST',headers:{cookie:a,origin:config.origin,'X-Bloom-Account':meA.user.id,'content-type':'application/json'},body:'{}'})).status,200);
  assert.equal((await call('/api/workspace',{headers:{cookie:a}})).status,401);
  const aAgain=await login('Jofia');
  assert.equal((await (await call('/api/auth/session',{headers:{cookie:aAgain}})).json()).user.id,meA.user.id);
  assert.equal((await (await call('/api/workspace',{headers:{cookie:aAgain}})).json()).revision,2);
  config.allowedGoogleEmails=['jofia@example.com'];
  await login('Unapproved',false);
  assert.equal((await db.query("SELECT count(*)::int AS n FROM bloom_users WHERE email=$1",['Unapproved@example.com'])).rows[0].n,0);
  assert.equal((await call('/api/workspace',{headers:{cookie:b}})).status,403);
  assert.equal((await (await call('/api/auth/session',{headers:{cookie:b}})).json()).user,null);
  assert.equal((await call('/api/workspace',{headers:{cookie:aAgain}})).status,200);
});
test('guest build still works without a database or Google credentials',async t=>{
  const config={origin:'http://localhost',secureCookie:false,googleClientId:'',googleClientSecret:''};
  const server=createApp({config,repo:null,googleClient:null}).listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  config.origin='http://127.0.0.1:'+server.address().port;
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const c=await(await fetch(config.origin+'/api/config')).json();assert(!c.configured);
  assert.equal((await fetch(config.origin+'/api/auth/session').then(r=>r.json())).user,null);
  assert.equal((await fetch(config.origin+'/')).status,200);
  const health=await fetch(config.origin+'/api/health');
  assert.equal(health.status,200);
  assert.deepEqual(await health.json(),{status:'ok'});
});


test('standalone guest server reports unavailable cloud features without 404 errors', {timeout:10000}, async t=>{
  const child=spawn(process.execPath,[fileURLToPath(new URL('../scripts/dev-server.mjs',import.meta.url))],
    {env:{...process.env,PORT:'0'},stdio:['ignore','pipe','pipe']});
  t.after(async()=>{
    if(child.exitCode===null&&child.signalCode===null){
      const exited=once(child,'exit');child.kill();await exited;
    }
  });
  const origin=await new Promise((resolve,reject)=>{
    let output='';
    child.stdout.on('data',chunk=>{
      output+=chunk.toString();
      const match=output.match(/http:\/\/localhost:(\d+)/);
      if(match)resolve('http://127.0.0.1:'+match[1]);
    });
    child.once('error',reject);
    child.once('exit',code=>reject(new Error('Guest server exited before ready: '+code)));
  });
  const call=path=>fetch(origin+path);
  assert.equal((await call('/')).status,200);
  const config=await call('/api/config');
  assert.equal(config.status,200);
  assert.deepEqual(await config.json(),{configured:false,databaseReady:false,googleConfigured:false,loginUrl:''});
  const session=await call('/api/auth/session');
  assert.equal(session.status,200);
  assert.deepEqual(await session.json(),{user:null});
  assert.equal((await call('/api/workspace')).status,404);
  assert.equal((await fetch(origin+'/api/workspace',{method:'PUT',body:'{}'})).status,405);
  assert.equal((await call('/.env')).status,404);
});
