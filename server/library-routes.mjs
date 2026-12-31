import express from 'express';
import {randomUUID} from 'node:crypto';
import {paidModeAllowed} from './release.mjs';
import {FILE_LIMIT} from './library-repository.mjs';
const validId=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(x)&&!['__proto__','constructor','prototype'].includes(x);
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const plain=x=>x&&typeof x==='object'&&!Array.isArray(x);
const categories=['files','maps','cards','quiz'];
const typeByExt={pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',txt:'text/plain',md:'text/plain',csv:'text/csv',tsv:'text/tab-separated-values',json:'application/json',html:'text/html',htm:'text/html',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'};
function validContent(ext,b){
  const start=(s)=>b.subarray(0,s.length).equals(Buffer.from(s));
  if(ext==='pdf')return start('%PDF-');
  if(ext==='png')return b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  if(ext==='jpg'||ext==='jpeg')return b[0]===255&&b[1]===216&&b[2]===255;
  if(ext==='gif')return start('GIF87a')||start('GIF89a');
  if(ext==='webp')return start('RIFF')&&b.subarray(8,12).toString()==='WEBP';
  if(['docx','pptx','xlsx'].includes(ext))return start('PK\x03\x04');
  try{return !new TextDecoder('utf-8',{fatal:true}).decode(b).includes('\0')}catch{return false}
}
// A small bounded JSON document; binaries and account identity never come from this payload.
export function validDocument(doc){
  if(!plain(doc)||!plain(doc.topics)||!plain(doc.library)||!plain(doc.library.topics)||!Array.isArray(doc.library.results)||!Array.isArray(doc.sessions)||!plain(doc.v8)||!plain(doc.v8.scopes))return false;
  let count=0;
  function walk(x,depth){
    if(++count>80000||depth>24)return false;
    if(x===null||typeof x==='boolean'||typeof x==='number')return true;
    if(typeof x==='string')return x.length<=200000;
    if(Array.isArray(x))return x.every(y=>walk(y,depth+1));
    return plain(x)&&Object.entries(x).every(([k,v])=>!['__proto__','constructor','prototype'].includes(k)&&walk(v,depth+1));
  }
  return walk(doc,0)&&Object.entries(doc.topics).every(([k,v])=>validId(k)&&plain(v)&&typeof v.note==='string'&&Array.isArray(v.links)&&v.links.every(l=>plain(l)&&typeof l.label==='string'&&/^https?:\/\//i.test(l.url))&&Array.isArray(v.cards)&&plain(v.outcomes))&&Object.entries(doc.library.topics).every(([k,v])=>validId(k)&&plain(v)&&Array.isArray(v.maps)&&Array.isArray(v.questions)&&Array.isArray(v.files)&&v.files.length===0);
}
export function registerLibraryRoutes(app,{config,libraryRepo,storage,requireUser,sameOrigin,prefix='/api/library',paidGate=(_req,_res,next)=>next(),recovery=false}){
  const err=(res,status,code,message)=>res.status(status).json({code,message});
  const off=res=>err(res,404,'STORAGE_DISABLED','Local storage beta is not enabled.');
  const unavailable=res=>err(res,503,'STORAGE_OFFLINE','Study Library service is unavailable. Try again.');
  const enabled=Boolean(config.storageBeta?.enabled&&libraryRepo&&storage&&paidModeAllowed(config)&&(prefix!='/api/library'||config.storageBeta.developerBypass!==false&&!config.release?.managed));
  app.use(prefix,(req,res,next)=>enabled?next():off(res),requireUser,(req,res,next)=>{
    if(!config.release?.managed&&!config.storageBeta.emails.includes(String(req.bloomUser.email).toLowerCase()))return off(res);
    if(req.get('X-Bloom-Account')!==req.bloomUser.id)return err(res,409,'ACCOUNT_CHANGED','Account changed. Reload Bloom.');
    if(req.method!=='GET')return sameOrigin(req,res,next);
    if(req.get('origin')&&req.get('origin')!==config.origin)return err(res,403,'ORIGIN_MISMATCH','Open Bloom on its configured URL.');
    next();
  },paidGate);
  if(recovery){
    app.get(prefix,async(req,res)=>{
      try{res.json(await libraryRepo.recovery(req.bloomUser.id))}catch{return unavailable(res)}
    });
    app.use(prefix,(req,res,next)=>req.method==='GET'||req.method==='DELETE'?next():err(res,403,'RECOVERY_ONLY','Recovery permits downloads and file removal only.'));
  }
  app.get(prefix+'/:semester',async(req,res)=>{
    if(!validId(req.params.semester))return err(res,400,'INVALID_SEMESTER','Invalid semester.');
    try{res.json(await libraryRepo.read(req.bloomUser.id,req.params.semester))}catch{return unavailable(res)}
  });
  app.put(prefix+'/:semester',async(req,res)=>{
    const {revision,document}=req.body||{};
    if(!validId(req.params.semester)||!Number.isInteger(revision)||revision<0||revision>=2147483647||!validDocument(document))return err(res,400,'INVALID_LIBRARY','Invalid or oversized library document.');
    try{const result=await libraryRepo.write(req.bloomUser.id,req.params.semester,revision,document);if(!result)return err(res,409,'REVISION_CONFLICT','A newer library was saved. Download your unsaved backup before reloading.');res.json(result)}catch{return unavailable(res)}
  });
  app.post(prefix+'/:semester/files',express.raw({type:'application/octet-stream',limit:FILE_LIMIT}),async(req,res)=>{
    const user=req.bloomUser.id,semester=req.params.semester,topic=req.get('X-Bloom-Topic'),category=req.get('X-Bloom-Category');
    let name;try{name=decodeURIComponent(req.get('X-Bloom-Filename')||'')}catch{}
    const ext=name?.split('.').at(-1).toLowerCase(),mime=Object.hasOwn(typeByExt,ext)?typeByExt[ext]:null,bytes=req.body;
    if(!validId(semester)||!validId(topic)||!categories.includes(category)||!name||name.length>180||/[\x00-\x1f\x7f/\\]/.test(name)||!mime||!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>FILE_LIMIT||!validContent(ext,bytes))return err(res,400,'INVALID_FILE','Choose a supported, non-empty file up to 20 MB (PDF, Office, image, text, CSV, JSON or HTML).');
    const id=randomUUID();let reserved=false;
    try{
      reserved=await libraryRepo.reserve({id,user,semester,topic,category,name,mime,size:bytes.length});
      if(!reserved)return err(res,409,'STORAGE_LIMIT','Storage limit reached. Remove files before uploading again.');
      await storage.upload(user,id,bytes);
      await libraryRepo.ready(user,id);
      res.status(201).json({id,semester_id:semester,topic_id:topic,name,mime,category,size_bytes:bytes.length,status:'ready'});
    }catch{
      if(reserved){try{await storage.remove(user,id);await libraryRepo.remove(user,id)}catch{await libraryRepo.failed(user,id).catch(()=>{})}}
      return unavailable(res);
    }
  });
  app.get(prefix+'/files/:id',async(req,res)=>{
    if(!uuid(req.params.id))return err(res,404,'NOT_FOUND','File not found.');
    try{
      const f=await libraryRepo.get(req.bloomUser.id,req.params.id);
      if(!f)return err(res,404,'NOT_FOUND','File not found.');
      const bytes=await storage.download(req.bloomUser.id,f.id);
      if(bytes.length!==Number(f.size_bytes))return unavailable(res);
      res.set({'Content-Type':'application/octet-stream','Content-Disposition':'attachment','Content-Security-Policy':"default-src 'none'; sandbox"}).send(bytes);
    }catch{return unavailable(res)}
  });
  app.delete(prefix+'/files/:id',async(req,res)=>{
    const user=req.bloomUser.id,id=req.params.id;
    if(!uuid(id))return err(res,404,'NOT_FOUND','File not found.');
    try{
      const f=await libraryRepo.claimDelete(user,id);
      if(!f)return err(res,404,'NOT_FOUND','File not found or currently uploading. Try again later.');
      try{await storage.remove(user,id);await libraryRepo.remove(user,id)}catch{await libraryRepo.failed(user,id).catch(()=>{});return unavailable(res)}
      res.json({ok:true});
    }catch{return unavailable(res)}
  });
}
