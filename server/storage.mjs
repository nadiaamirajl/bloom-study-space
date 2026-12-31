// Secret keys are server-only; never expose file URLs or keys to the browser.
export function supabaseStorage({url,key,bucket},fetcher=fetch){
  const u=new URL(url);
  if(u.protocol!=='https:'||!/^([a-z0-9]+)\.supabase\.co$/.test(u.hostname)||u.port||u.username||u.password||u.pathname!=='/'||u.query||u.search||u.hash||!['study-materials','study-materials-staging','study-materials-live'].includes(bucket)||!/^sb_secret_/.test(key))throw Error('Invalid Supabase storage configuration.');
  const base=u.origin+'/storage/v1/object';
  const path=(uid,id)=>encodeURIComponent(uid)+'/'+encodeURIComponent(id);
  const call=async(endpoint,opts={})=>{
    const res=await fetcher(base+endpoint,{...opts,headers:{apikey:key,...opts.headers},redirect:'error',signal:AbortSignal.timeout(45000)});
    if(!res.ok)throw Error('Storage request failed.');
    return res;
  };
  return {
    async upload(uid,id,bytes){await call('/'+bucket+'/'+path(uid,id),{method:'POST',headers:{'Content-Type':'application/octet-stream','x-upsert':'false'},body:bytes})},
    async download(uid,id){return Buffer.from(await (await call('/authenticated/'+bucket+'/'+path(uid,id))).arrayBuffer())},
    async remove(uid,id){await call('/'+bucket,{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({prefixes:[path(uid,id)]})})}
  }
}
