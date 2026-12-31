import 'dotenv/config';
import pg from 'pg';
import {createHash,createCipheriv,createDecipheriv,randomBytes,scryptSync} from 'node:crypto';
import {createReadStream,createWriteStream} from 'node:fs';
import {mkdir,mkdtemp,readFile,writeFile,rm,stat,open,rename} from 'node:fs/promises';
import {pipeline} from 'node:stream/promises';
import {Writable} from 'node:stream';
import {spawnSync} from 'node:child_process';
import {homedir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {supabaseStorage} from '../server/storage.mjs';

const excluded=['bloom_sessions','bloom_oauth_attempts','bloom_calendar_attempts','bloom_security_quota','bloom_feedback_quota'];
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(x);
const digest=x=>createHash('sha256').update(x).digest('hex');
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const root=()=>join(homedir(),'.bloom-backups');
const privateWrite=(file,bytes)=>writeFile(file,bytes,{mode:0o600,flag:'wx'});
const makeKey=(password,salt)=>{
  if(typeof password!=='string'||password.length<16)throw Error('Set a private backup password of at least 16 characters.');
  return scryptSync(password,Buffer.from(salt,'hex'),32,{N:32768,r:8,p:1,maxmem:64*1024*1024});
};
function crypt(key,name,iv){
  const c=createCipheriv('aes-256-gcm',key,iv);c.setAAD(Buffer.from(name));return c;
}
export function seal(bytes,key,name){
  const iv=randomBytes(12),c=crypt(key,name,iv);
  return Buffer.concat([iv,c.update(bytes),c.final(),c.getAuthTag()]);
}
export function unseal(bytes,key,name){
  if(bytes.length<28)throw Error('Truncated backup file.');
  const d=createDecipheriv('aes-256-gcm',key,bytes.subarray(0,12));
  d.setAAD(Buffer.from(name));d.setAuthTag(bytes.subarray(-16));
  return Buffer.concat([d.update(bytes.subarray(12,-16)),d.final()]);
}
export function backupConnection(url,{local=false}={}){
  const u=new URL(url);
  if(!['postgres:','postgresql:'].includes(u.protocol)||!u.username||!u.pathname.slice(1)||u.hash||u.hostname.includes('-pooler.'))throw Error('Use a direct PostgreSQL connection URL.');
  if(local&&(!['localhost','127.0.0.1','[::1]'].includes(u.hostname)||!/^\/bloom_restore_[a-z0-9_]+$/.test(u.pathname)))throw Error('Restore drills require a new local database named bloom_restore_*.');
  if(!local&&['localhost','127.0.0.1','[::1]'].includes(u.hostname))throw Error('Choose the hosted release database.');
  if(!local&&!['require','verify-ca','verify-full'].includes(u.searchParams.get('sslmode')))throw Error('Hosted backup URL must require SSL.');
  return {PGHOST:u.hostname.replace(/^\[|\]$/g,''),PGPORT:u.port||'5432',PGUSER:decodeURIComponent(u.username),PGPASSWORD:decodeURIComponent(u.password),PGDATABASE:decodeURIComponent(u.pathname.slice(1)),PGSSLMODE:u.searchParams.get('sslmode')||(local?'prefer':'require'),...(u.searchParams.has('channel_binding')?{PGCHANNELBINDING:u.searchParams.get('channel_binding')}:{})};
}
function tool(name,args,conn={}){
  // Do not pass credentials in argv, print provider output, or inherit unrelated PG variables.
  const env=Object.fromEntries(['PATH','HOME','TMPDIR','LANG','LC_ALL','SystemRoot'].filter(k=>process.env[k]).map(k=>[k,process.env[k]]));
  const r=spawnSync(name,args,{env:{...env,...conn},stdio:'ignore',timeout:15*60*1000});
  if(r.error||r.status!==0)throw Error(name+' failed. Check the installed PostgreSQL version, connection and available disk space.');
}
async function hashFile(file){
  const h=createHash('sha256');
  for await(const chunk of createReadStream(file))h.update(chunk);
  return h.digest('hex');
}
export async function encryptDump(input,output,key){
  const iv=randomBytes(12),c=crypt(key,'database.enc',iv);
  await privateWrite(output,iv);
  await pipeline(createReadStream(input),c,createWriteStream(output,{flags:'a',mode:0o600}));
  const handle=await open(output,'a');
  try{await handle.write(c.getAuthTag())}finally{await handle.close()}
}
export async function decryptDump(input,output,key){
  const h=await open(input,'r');let length,iv=Buffer.alloc(12),tag=Buffer.alloc(16);
  try{length=(await h.stat()).size;if(length<28)throw Error('Truncated database backup.');await h.read(iv,0,12,0);await h.read(tag,0,16,length-16)}finally{await h.close()}
  const d=createDecipheriv('aes-256-gcm',key,iv);d.setAAD(Buffer.from('database.enc'));d.setAuthTag(tag);
  const hash=createHash('sha256');
  const sink=output?createWriteStream(output,{flags:'wx',mode:0o600}):new Writable({write(chunk,_,cb){cb()}});
  d.on('data',chunk=>hash.update(chunk));
  await pipeline(createReadStream(input,{start:12,end:length-17}),d,sink);
  return hash.digest('hex');
}
function sameTarget(a,b){
  const dest=x=>{const u=new URL(x);return u.hostname.replace(/-pooler(?=\.)/,'')+':'+(u.port||5432)+decodeURIComponent(u.pathname)};
  return dest(a)===dest(b);
}
async function createBackup(mode){
  if(!['staging','production'].includes(mode))throw Error('Choose staging or production explicitly.');
  const prefix=mode==='staging'?'BLOOM_STAGE_':'BLOOM_LIVE_',value=k=>process.env[prefix+k]?.trim();
  const url=value('BACKUP_DATABASE_URL')||value('DATABASE_URL');
  if(!url||!value('DATABASE_URL')||!sameTarget(url,value('DATABASE_URL')))throw Error('Backup URL must match the configured release database host and name.');
  const conn=backupConnection(url);
  const salt=randomBytes(16).toString('hex'),key=makeKey(process.env.BLOOM_BACKUP_PASSWORD,salt);
  const storage=supabaseStorage({url:value('SUPABASE_URL'),key:value('SUPABASE_SECRET_KEY'),bucket:mode==='staging'?'study-materials-staging':'study-materials-live'});
  await mkdir(root(),{recursive:true,mode:0o700});
  const directory=await mkdtemp(join(root(),'.incomplete-'));
  const dump=join(directory,'database.tmp');
  const client=new pg.Client({connectionString:url,connectionTimeoutMillis:5000});
  try{
    await client.connect();await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const {rows:[marker]}=await client.query('SELECT mode FROM bloom_release_environment WHERE id=1');
    if(marker?.mode!==mode)throw Error('Release marker mismatch.');
    const {rows:[snapshot]}=await client.query('SELECT pg_export_snapshot() AS id');
    const {rows:files}=await client.query('SELECT id,user_id,size_bytes,status FROM bloom_library_files ORDER BY id');
    if(files.some(f=>f.status!=='ready'||!uuid(f.id)||!uuid(f.user_id)))throw Error('Resolve incomplete uploads or deletions before backup.');
    const {rows:[counts]}=await client.query('SELECT (SELECT count(*)::int FROM bloom_users) AS users,(SELECT count(*)::int FROM bloom_workspaces) AS workspaces,(SELECT count(*)::int FROM bloom_payment_orders) AS orders,(SELECT count(*)::int FROM bloom_library_documents) AS library_documents');
    tool('pg_dump',['-Fc','--no-owner','--no-acl','--snapshot='+snapshot.id,...excluded.map(t=>'--exclude-table-data=public.'+t),'-f',dump],conn);
    tool('pg_restore',['--list',dump]);
    await client.query('COMMIT');
    const databaseHash=await hashFile(dump);
    await encryptDump(dump,join(directory,'database.enc'),key);
    await rm(dump);
    const records=[];
    for(const f of files){
      const bytes=await storage.download(f.user_id,f.id);
      if(bytes.length!==Number(f.size_bytes))throw Error('A stored file changed or is incomplete. Retry during a quiet period.');
      const name=f.id+'.enc';await privateWrite(join(directory,name),seal(bytes,key,name));
      records.push({id:f.id,user:f.user_id,size:bytes.length,sha256:digest(bytes)});
    }
    const manifest={version:1,mode,createdAt:new Date().toISOString(),databaseHash,counts,files:records};
    await privateWrite(join(directory,'manifest.enc'),seal(Buffer.from(JSON.stringify(manifest)),key,'manifest.enc'));
    await privateWrite(join(directory,'header.json'),JSON.stringify({version:1,salt}));
    await verify(directory);
    const final=join(root(),'bloom-'+mode+'-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'+randomBytes(3).toString('hex'));
    await rename(directory,final);
    console.log('Verified encrypted backup:',final,'('+records.length+' files)');
  }catch(e){await client.query('ROLLBACK').catch(()=>{});await rm(directory,{recursive:true,force:true});throw e}
  finally{await client.end().catch(()=>{})}
}
async function inspect(directory,output){
  const header=JSON.parse(await readFile(join(directory,'header.json'),'utf8'));
  if(header.version!==1||!/^[a-f0-9]{32}$/.test(header.salt))throw Error('Unknown backup format.');
  const key=makeKey(process.env.BLOOM_BACKUP_PASSWORD,header.salt);
  const m=JSON.parse(unseal(await readFile(join(directory,'manifest.enc')),key,'manifest.enc'));
  if(m.version!==1||!['staging','production'].includes(m.mode)||!hex(m.databaseHash)||!Array.isArray(m.files)||new Set(m.files.map(f=>f.id)).size!==m.files.length)throw Error('Invalid manifest.');
  if(await decryptDump(join(directory,'database.enc'),output,key)!==m.databaseHash)throw Error('Database backup checksum mismatch.');
  for(const f of m.files){
    if(!uuid(f.id)||!uuid(f.user)||!Number.isSafeInteger(f.size)||f.size<1||f.size>20971520||!hex(f.sha256))throw Error('Invalid file manifest.');
    const name=f.id+'.enc',file=join(directory,name);
    if((await stat(file)).size!==f.size+28)throw Error('File size mismatch.');
    const bytes=unseal(await readFile(file),key,name);
    if(bytes.length!==f.size||digest(bytes)!==f.sha256)throw Error('File checksum mismatch.');
  }
  return m;
}
async function verify(directory){return inspect(directory)}
async function drill(directory){
  const url=process.env.BLOOM_RESTORE_DATABASE_URL;
  const conn=backupConnection(url,{local:true});
  const client=new pg.Client({connectionString:url,connectionTimeoutMillis:5000});
  await mkdir(root(),{recursive:true,mode:0o700});
  const temp=await mkdtemp(join(root(),'.drill-'));
  try{
    await client.connect();
    const {rows:[r]}=await client.query("SELECT count(*)::int AS n FROM pg_tables WHERE schemaname='public'");
    if(r.n)throw Error('Restore drill database must be empty.');
    const dump=join(temp,'database.tmp'),m=await inspect(directory,dump);
    tool('pg_restore',['--single-transaction','--exit-on-error','--no-owner','--no-acl','--dbname',conn.PGDATABASE,dump],conn);
    const {rows:[marker]}=await client.query('SELECT mode FROM bloom_release_environment WHERE id=1');
    const {rows:[counts]}=await client.query('SELECT (SELECT count(*)::int FROM bloom_users) AS users,(SELECT count(*)::int FROM bloom_workspaces) AS workspaces,(SELECT count(*)::int FROM bloom_payment_orders) AS orders,(SELECT count(*)::int FROM bloom_library_documents) AS library_documents');
    const {rows:files}=await client.query('SELECT id,user_id,size_bytes FROM bloom_library_files ORDER BY id');
    if(marker?.mode!==m.mode||Object.keys(counts).some(k=>counts[k]!==m.counts[k])||files.length!==m.files.length||files.some((f,i)=>f.id!==m.files[i].id||f.user_id!==m.files[i].user||Number(f.size_bytes)!==m.files[i].size))throw Error('Restored data does not match manifest.');
    console.log('Local restore drill passed. Do not connect Bloom or Google Calendar to this drill database; remove it when finished.');
  }finally{await client.end().catch(()=>{});await rm(temp,{recursive:true,force:true})}
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1])){
  const [action,arg]=process.argv.slice(2);
  try{
    if(action==='create')await createBackup(arg);
    else if(action==='verify'&&arg){const m=await verify(resolve(arg));console.log('Encrypted backup verified:',m.mode,'('+m.files.length+' files)')}
    else if(action==='drill'&&arg)await drill(resolve(arg));
    else throw Error('Usage: security-backup.mjs create staging|production | verify backup-folder | drill backup-folder');
  }catch(e){
    // Provider errors can contain URLs or private filenames; only controlled diagnostics are printed.
    console.error('Backup operation failed. No production restore was attempted. Check password, database mode, PostgreSQL tools, storage readiness and disk space.');
    process.exitCode=1;
  }
}
