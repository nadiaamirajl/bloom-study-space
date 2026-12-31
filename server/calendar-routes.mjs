import {randomToken,tokenHash,readCookie,cookieOptions,ATTEMPT_SECONDS} from './security.mjs';
import {CalendarError,validateCalendarInput,semesterOK,syncCalendar} from './google-calendar.mjs';
import {paymentEnabled} from './payment-routes.mjs';
const ROOT='/api/calendar/google',COOKIE='bloom_calendar_oauth';
const err=(res,status,code,message)=>res.status(status).json({code,message});
export function registerCalendarRoutes(app,{config,calendarRepo,calendarProvider,paymentRepo,midtrans,requireUser,sameOrigin}){
 const enabled=Boolean(config.calendarBeta?.enabled&&calendarRepo&&calendarProvider&&paymentEnabled(config,paymentRepo,midtrans));
 const off=res=>err(res,404,'CALENDAR_DISABLED','Google Calendar beta is not configured on this build.');
 const emailOK=req=>config.release?.managed||config.paymentBeta?.emails?.includes(String(req.bloomUser.email).trim().toLowerCase());
 const on=(req,res,next)=>enabled?next():off(res);
 const approved=(req,res,next)=>emailOK(req)?next():off(res);
 async function plus(req,res,next){
  try{if(!(await paymentRepo.entitlement(req.bloomUser.id)).active)return err(res,403,'PLUS_REQUIRED','An active Plus pass is required.');next()}
  catch{return err(res,503,'BILLING_OFFLINE','Unable to verify Plus access. Try again.')}
 }
 const result=(res,code)=>res.redirect(303,config.origin+'/app?plus=payment&calendar='+code);
 const error=(res,e)=>e instanceof CalendarError?err(res,e.status,e.code,e.message):err(res,503,'CALENDAR_OFFLINE','Calendar service is unavailable. Check database initialization and try again.');
 // Google redirects bring the Bloom session cookie, but not the custom account header.
 app.get(ROOT+'/callback',on,requireUser,approved,plus,async(req,res)=>{
  const browser=readCookie(req,COOKIE);res.clearCookie(COOKIE,cookieOptions(config,ROOT));
  const state=req.query.state,user=req.bloomUser.id;
  if(!browser||typeof state!=='string'||!(/^[A-Za-z0-9_-]{43}$/).test(state))return result(res,'invalid');
  try{
   const attempt=await calendarRepo.consume(tokenHash(state),tokenHash(browser),user);
   if(!attempt)return result(res,'invalid');
   if(req.query.error)return result(res,'cancelled');
   if(typeof req.query.code!=='string'||!req.query.code||req.query.code.length>4000)return result(res,'invalid');
   const cipher=await calendarProvider.exchange(user,req.bloomUser.email,req.query.code,attempt);
   await calendarRepo.locked(user,async ops=>ops.connect(cipher));
   return result(res,'connected');
  }catch(e){return result(res,e.code==='CALENDAR_ACCOUNT'?'account':e.code==='CALENDAR_CONSENT'?'consent':'failed')}
 });
 app.use(ROOT,on,requireUser,approved,(req,res,next)=>{
  if(req.get('X-Bloom-Account')!==req.bloomUser.id)return err(res,409,'ACCOUNT_CHANGED','Account changed. Reload Bloom.');
  return req.method==='GET'?next():sameOrigin(req,res,next);
 });
 app.get(ROOT,async(req,res)=>{
  if(!semesterOK(req.query.semester))return err(res,400,'CALENDAR_INPUT','Choose a semester.');
  try{res.json({...await calendarRepo.status(req.bloomUser.id,req.query.semester),active:(await paymentRepo.entitlement(req.bloomUser.id)).active})}catch(e){return error(res,e)}
 });
 app.post(ROOT+'/connect',plus,async(req,res)=>{
  try{
   const state=randomToken(),browser=randomToken(),nonce=randomToken(),verifier=randomToken();
   await calendarRepo.attempt({user:req.bloomUser.id,state:tokenHash(state),browser:tokenHash(browser),nonce,verifier,expires:new Date(Date.now()+ATTEMPT_SECONDS*1000)});
   res.cookie(COOKIE,browser,{...cookieOptions(config,ROOT),maxAge:ATTEMPT_SECONDS*1000});
   res.json({url:calendarProvider.authorize({state,nonce,verifier},req.bloomUser.email)});
  }catch(e){return error(res,e)}
 });
 app.post(ROOT+'/sync',plus,async(req,res)=>{
  try{
   const input=validateCalendarInput(req.body),user=req.bloomUser.id;
   const response=await calendarRepo.locked(user,async ops=>{
    const stored=await ops.readWorkspace();
    if(stored.revision!==input.revision||stored.workspace?.state?.semesterId!==input.semester)return {error:new CalendarError('CALENDAR_STALE','Save your current semester to Bloom first, then retry sync.',409)};
    if(!ops.row?.refresh_cipher)return {error:new CalendarError('CALENDAR_CONNECT','Connect Google Calendar first.',409)};
    try{
     const client=await calendarProvider.client(user,ops.row.refresh_cipher);
     const upgraded=calendarProvider.upgradeCipher?.(user,ops.row.refresh_cipher);
     if(upgraded)await ops.upgradeCipher(upgraded);
     let id=ops.row.calendar_id;
     const info=id?(client.info?await client.info(id):await client.exists(id)?{}:null):null;
     if(!info){
      if(input.check)return {changes:[],preserved:0,prefs:input.prefs};
      if(input.keep)throw new CalendarError('CALENDAR_RETRY','Calendar changed. Sync again before reviewing changes.',409);
      id=await client.createCalendar(input.prefs.zone);await ops.calendar(id);
     }else if(info.timeZone)input.prefs.zone=info.timeZone;
     const synced=await syncCalendar(client,id,user,input);
     if(input.check)return {...synced,prefs:input.prefs};
     await ops.save(input.semester,input.prefs,synced.result);
     return {...synced,prefs:input.prefs,lastSync:new Date().toISOString()};
    }catch(e){
     // Keep the created calendar ID even if an event write fails. Retrying lists
     // the current remote state, not an optimistic local copy.
     return {error:e};
    }
   });
   if(response.error)return error(res,response.error);
   res.json(response);
  }catch(e){return error(res,e)}
 });
 // Disconnect remains available after a pass expires. No Google calendar or
 // event is deleted; the user may remove the dedicated calendar in Google.
 app.post(ROOT+'/disconnect',async(req,res)=>{
  try{
   const result=await calendarRepo.locked(req.bloomUser.id,async ops=>{
    await ops.disconnect();
    let revoked=true;if(ops.row?.refresh_cipher)try{await calendarProvider.revoke(req.bloomUser.id,ops.row.refresh_cipher)}catch{revoked=false}
    return {ok:true,revoked};
   });
   res.json(result);
  }catch(e){return error(res,e)}
 });
}
