const loopback = ['localhost','127.0.0.1','[::1]'];
const emails = value => Object.freeze((value || '').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean));
export function releaseSettings(env,originUrl,{onVercel=false,onRender=false,host='127.0.0.1'}={}){
  const mode=env.BLOOM_RELEASE_MODE||'local';
  if(!['local','staging','production'].includes(mode))throw Error('Invalid BLOOM_RELEASE_MODE.');
  const managed=mode!=='local';
  const live=mode==='production';
  const prefix=live?'BLOOM_LIVE_':'BLOOM_STAGE_';
  const value=name=>(env[managed?prefix+name:name]||'').trim();
  const invited=emails(value('EMAILS'));
  const local=loopback.includes(originUrl.hostname)&&loopback.includes(host==='::1'?'[::1]':host)&&!onVercel&&!onRender&&env.NODE_ENV!=='production';
  // Hosted paid features require a separately validated host; existing Free deployments remain unaffected.
  const enabled=managed ? originUrl.protocol==='https:'&&!loopback.includes(originUrl.hostname)&&!onVercel&&!onRender&&
    env[ prefix+'READY']==='true'&&!!value('DATABASE_URL')&&!!value('GOOGLE_CLIENT_ID')&&!!value('GOOGLE_CLIENT_SECRET')&&(live||invited.length>0) : local;
  return Object.freeze({mode,managed,strict:managed||env.BLOOM_R29_STRICT_SANDBOX==='true',live,enabled,local,invited,value,
    purchasesOpen:enabled&&(!managed||env[prefix+'CHECKOUT_OPEN']==='true'),
    maxAccounts:10});
}
export function approvedPaymentAccount(config,email){
  return !!config.paymentBeta?.emails?.includes(String(email).trim().toLowerCase());
}
export function paidModeAllowed(config){
  if(config.release?.managed)return config.release.enabled===true&&new URL(config.origin).protocol==='https:';
  return process.env.NODE_ENV!=='production'&&loopback.includes(new URL(config.origin).hostname);
}
