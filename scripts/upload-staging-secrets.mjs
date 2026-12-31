import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import dotenv from 'dotenv';
import {validSnapClientKey} from '../server/midtrans.mjs';

const names = [
  'DATABASE_URL',
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
  'SUPABASE_URL',
  'SUPABASE_SECRET_KEY',
  'MIDTRANS_CLIENT_KEY',
  'MIDTRANS_SERVER_KEY',
  'MIDTRANS_SIGNATURE_SECRET_KEY',
  'GOOGLE_CALENDAR_CLIENT_ID',
  'GOOGLE_CALENDAR_CLIENT_SECRET'
].map(name => 'BLOOM_STAGE_'+name);

export function stagingSecrets(env) {
  const missing=names.filter(name=>!env[name]?.trim());
  if(missing.length)throw Error('Missing staging variables: '+missing.join(', '));
  const values=Object.fromEntries(names.map(name=>[name,env[name].trim()]));
  let db;
  try{db=new URL(values.BLOOM_STAGE_DATABASE_URL)}catch{throw Error('Invalid staging database URL.');}
  if(!['postgres:','postgresql:'].includes(db.protocol)||db.pathname!=='/bloom_staging')
    throw Error('Choose the empty bloom_staging database, not the existing database.');
  const destination=u=>u.hostname.replace(/-pooler(?=\.)/,'')+u.pathname;
  for(const key of ['DATABASE_URL','BLOOM_LIVE_DATABASE_URL']){
    if(!env[key]?.trim())continue;
    let existing;
    try{existing=new URL(env[key].trim())}catch{throw Error('Invalid existing database URL: '+key);}
    if(destination(existing)===destination(db))throw Error('Staging must not share the existing or live database.');
  }
  if(!validSnapClientKey(values.BLOOM_STAGE_MIDTRANS_CLIENT_KEY,false))
    throw Error('Use the Client Key from the Midtrans Sandbox dashboard. Do not modify its prefix.');
  if(!/^sb_secret_/.test(values.BLOOM_STAGE_SUPABASE_SECRET_KEY))
    throw Error('Use the Supabase server-side secret key.');
  return values;
}

function main(){
  try{
    const config=JSON.parse(readFileSync(new URL('../wrangler.jsonc',import.meta.url),'utf8'));
    if(config.name!=='bloom-staging'||config.vars?.BLOOM_RELEASE_MODE!=='staging')
      throw Error('This command is only for the bloom-staging Worker.');
    const values=stagingSecrets(dotenv.parse(readFileSync(new URL('../.env',import.meta.url))));
    if(process.argv.includes('--check')){
      console.log('All 10 staging credentials are present; no values displayed or uploaded.');
      return;
    }
    console.log('Uploading only 10 staging credentials to bloom-staging.');
    const wrangler=fileURLToPath(new URL('../node_modules/wrangler/bin/wrangler.js',import.meta.url));
    const result=spawnSync(process.execPath,[wrangler,'secret','bulk','--name','bloom-staging'],{
      input:JSON.stringify(values),stdio:['pipe','inherit','inherit']
    });
    if(result.error||result.status!==0)throw Error('Wrangler upload failed. Review its message above.');
  }catch(e){console.error(e.code==='ENOENT'?'Missing .env or project file; run from the Bloom project.':e.message);process.exitCode=1;}
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1])main();
