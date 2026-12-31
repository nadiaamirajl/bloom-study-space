import {createHash,timingSafeEqual} from 'node:crypto';
const snap='https://app.sandbox.midtrans.com';
const api='https://api.sandbox.midtrans.com';
export const validOrderId=(x,live=false)=>typeof x==='string'&&new RegExp('^bloom-'+(live?'live':'sbx')+'-[a-f0-9-]{36}$').test(x);
export function validCheckoutURL(value,live=false){
  try{const u=new URL(value);return u.origin===(live?'https://app.midtrans.com':snap)&&!u.username&&!u.password&&/^\/snap\/v[0-9]+\/(?:vtweb|redirection)\/[\w-]+$/.test(u.pathname)&&!u.hash}catch{return false}
}
export const validSnapToken=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{1,180}$/.test(value);
// Sandbox merchants can receive Client Keys without the older SB- prefix.
// The release mode, server credentials and fixed provider endpoint select the environment.
export const validSnapClientKey=(value,live=false)=>typeof value==='string'&&
  (live?/^Mid-client-[A-Za-z0-9_-]+$/:/^(?:SB-)?Mid-client-[A-Za-z0-9_-]+$/).test(value);
export function savedSnapToken(order,live=false){
  if(!order||!['creating','pending'].includes(order.state)||!validCheckoutURL(order.checkout_url,live))return null;
  if(validSnapToken(order.snap_token))return order.snap_token;
  const token=new URL(order.checkout_url).pathname.split('/').at(-1);
  return validSnapToken(token)?token:null;
}
export function verifiesNotification(body,secret,live=false){
  if(!secret||!validOrderId(body?.order_id,live)||typeof body.status_code!=='string'||!/^\d{3}$/.test(body.status_code)||typeof body.gross_amount!=='string'||!/^\d+(\.\d{1,2})?$/.test(body.gross_amount)||typeof body.signature_key!=='string'||!/^[0-9a-f]{128}$/i.test(body.signature_key)||body.signature_key.length!==128)return false;
  const expected=createHash('sha512').update(body.order_id+body.status_code+body.gross_amount+secret).digest();
  return timingSafeEqual(expected,Buffer.from(body.signature_key,'hex'));
}
export function verifyStatus(o,p){
  if(!p||p.order_id!==o.order_id||p.currency!=='IDR'||typeof p.transaction_id!=='string'||!p.transaction_id||p.transaction_id.length>150||
    typeof p.gross_amount!=='string'||!/^\d+(\.0{1,2})?$/.test(p.gross_amount)||Number(p.gross_amount)!==o.amount)throw Error('Payment response did not match order');
  let state='review';
  if(['settlement','capture'].includes(p.transaction_status)&&String(p.status_code)==='200'&&(p.fraud_status===undefined||p.fraud_status==='accept'))state='paid';
  else if(p.transaction_status==='pending')state='pending';
  else if(p.transaction_status==='expire')state='expired';
  else if(p.transaction_status==='deny'||p.fraud_status==='deny')state='denied';
  else if(p.transaction_status==='cancel')state='canceled';
  else if(p.transaction_status==='failure')state='failed';
  else if(['refund','partial_refund','chargeback','partial_chargeback'].includes(p.transaction_status))state='refunded';
  return {state,transactionId:p.transaction_id};
}
// Only these controlled messages reach the browser. Never expose a provider response,
// checkout token, credentials, or a raw fetch/database error.
export class MidtransSandboxError extends Error {
  constructor(code,message){super(message);this.code=code;}
}
function providerFailure(status){
  if(status===401||status===403)return new MidtransSandboxError('MIDTRANS_AUTH','Midtrans rejected sandbox credentials (HTTP '+status+'). Check the Sandbox Server Key and its Snap Checkout Write / Core API Read permissions.');
  if(status===400||status===422)return new MidtransSandboxError('MIDTRANS_REQUEST','Midtrans rejected the sandbox request (HTTP '+status+'). Share this message with the developer.');
  if(status===402||status===410)return new MidtransSandboxError('MIDTRANS_ACCOUNT','Midtrans rejected the sandbox account or payment method (HTTP '+status+'). Check the merchant sandbox settings.');
  return new MidtransSandboxError('MIDTRANS_HTTP','Midtrans sandbox request failed (HTTP '+status+'). Try again.');
}
export function midtransSandbox(config,fetcher=fetch){
  if(config.isProduction!==false)throw Error('Sandbox credentials missing');
  return midtransProvider(config,fetcher);
}
export function midtransProvider(config,fetcher=fetch){
  if(!config.serverKey||!config.signatureSecret||typeof config.isProduction!=='boolean')throw Error('Midtrans credentials missing');
  const live=config.isProduction;
  const snap=live?'https://app.midtrans.com':'https://app.sandbox.midtrans.com';
  const api=live?'https://api.midtrans.com':'https://api.sandbox.midtrans.com';
  const failure=status=>live?new MidtransSandboxError('MIDTRANS_HTTP','Payment provider unavailable. Try checking your payment again later.'):providerFailure(status);
  const headers={Authorization:'Basic '+Buffer.from(config.serverKey+':').toString('base64'),Accept:'application/json','Content-Type':'application/json'};
  async function request(url,opts){
    let r;
    try{r=await fetcher(url,{...opts,headers,redirect:'error',signal:AbortSignal.timeout(15000)})}
    catch{throw new MidtransSandboxError('MIDTRANS_NETWORK','Could not reach Midtrans. Check your connection and try again.');}
    // Status requests may legitimately return 404 for an unselected payment method.
    if(!r.ok&&r.status!==404)throw failure(r.status);
    let p;
    try{p=await r.json()}catch{
      if(!r.ok)throw failure(r.status);
      throw new MidtransSandboxError('MIDTRANS_RESPONSE','Midtrans returned an unexpected response. Try again.');
    }
    return {r,p};
  }
  return {
    async create(order,origin){
      if(!validOrderId(order.order_id,live))throw Error('Wrong payment environment');
      const {r,p}=await request(snap+'/snap/v1/transactions',{method:'POST',body:JSON.stringify({
        transaction_details:{order_id:order.order_id,gross_amount:order.amount},
        item_details:[{id:order.plan_id,price:order.amount,quantity:1,name:'Bloom Plus '+(order.months===1?'1 month':'6 months')+(live?'':' (sandbox)')}],
        callbacks:{finish:origin+'/billing'},
        expiry:{unit:'hours',duration:24}
      })});
      if(!r.ok)throw failure(r.status);
      const providerCode=Number(p?.status_code);
      if(Number.isInteger(providerCode)&&providerCode>=400&&providerCode<600)throw failure(providerCode);
      if(!validCheckoutURL(p?.redirect_url,live))throw new MidtransSandboxError('MIDTRANS_REDIRECT','Midtrans did not return a recognized sandbox checkout link. Share this message with the developer.');
      if(!validSnapToken(p.token))throw new MidtransSandboxError('MIDTRANS_TOKEN','Midtrans did not return a valid Snap token. Try again.');
      return {redirectUrl:p.redirect_url,token:p.token};
    },
    async status(order){
      if(!validOrderId(order.order_id,live))throw Error('Wrong payment environment');
      const {r,p}=await request(api+'/v2/'+encodeURIComponent(order.order_id)+'/status',{method:'GET'});
      if(r.status===404||String(p?.status_code)==='404')return null;
      if(!r.ok)throw failure(r.status);
      const providerCode=Number(p?.status_code);
      if(!p?.transaction_status&&Number.isInteger(providerCode)&&providerCode>=400&&providerCode<600)throw failure(providerCode);
      return verifyStatus(order,p);
    },
    validNotification:body=>verifiesNotification(body,config.signatureSecret,live)
  };
}
