import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
const git=(args)=>spawnSync('git',args,{encoding:'utf8',maxBuffer:10*1024*1024});
const tracked=git(['ls-files','-z']);
if(tracked.status!==0){console.error('Run inside the Bloom Git repository.');process.exit(1)}
const paths=tracked.stdout.split('\0').filter(Boolean);
const unsafe=p=>/(^|\/)(?:\.env(?:\.[^/]+)?|\.dev\.vars(?:\.[^/]+)?|\.wrangler|\.vercel|backups|node_modules)(?:\/|$)/.test(p)&&!p.endsWith('/.env.example')&&p!=='.env.example'||/\.(?:pgdump|pgbackup|dump|pem|key)$/i.test(p);
const patterns=[/sb_secret_[A-Za-z0-9_-]{25,}/, /GOCSPX-[\w-]{20,}/, /(?:SB-)?Mid-server-[A-Za-z0-9_-]{15,}/, /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/];
const suspects=new Set(paths.filter(unsafe));
for(const p of paths){
  if(suspects.has(p)||p.startsWith('tests/')||!(/\.(?:mjs|js|jsonc?|html|md|txt|sql|ya?ml|sh)$/i.test(p)||p==='.env.example'))continue;
  try{
    const text=readFileSync(p,'utf8');
    const staged=git(['show',':'+p]);
    if(patterns.some(re=>re.test(text)||(staged.status===0&&re.test(staged.stdout))))suspects.add(p);
  }catch{}
}
if(suspects.size){
  console.error('Review potentially private tracked files (values hidden):');
  for(const p of suspects)console.error(p);
  process.exitCode=1;
}else console.log('No tracked private paths or matching secret patterns found. This is not a full history or credential audit.');
const history=git(['log','--all','--format=%h','--','.env','.env.local','.env.production','.env.development','.dev.vars','.dev.vars.production']);
if(history.status!==0){console.error('Could not check common credential-file history.');process.exitCode=1}
else if(history.stdout.trim()){console.error('A common private credential filename appeared in Git history. Review locally and rotate affected credentials.');process.exitCode=1}
