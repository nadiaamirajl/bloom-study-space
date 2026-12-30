import {PLANS,TERMS_VERSION} from './payment-repository.mjs';
import {validOrderId,validCheckoutURL,validSnapToken,validSnapClientKey,savedSnapToken,MidtransSandboxError} from './midtrans.mjs';
import {approvedPaymentAccount,paidModeAllowed} from './release.mjs';
export function paymentEnabled(config,paymentRepo,midtrans){
  return Boolean(config.paymentBeta?.enabled&&(config.release?.managed||config.paymentBeta.emails?.length)&&paymentRepo&&midtrans&&
    paidModeAllowed(config));
}
export function registerPaymentRoutes(app,{config,paymentRepo,midtrans,requireUser,sameOrigin,libraryRepo,calendarAvailable=false,servicesReady=true}){
  const enabled=paymentEnabled(config,paymentRepo,midtrans);
  const live=config.release?.live===true, managed=config.release?.strict===true||config.release?.managed===true;
  const clientKey=config.paymentBeta?.clientKey;
  const snapReady=validSnapClientKey(clientKey,live);
  const canSell=()=>snapReady&&(!config.release?.managed||config.release.purchasesOpen===true&&servicesReady);
  const err=(res,status,code,message)=>res.status(status).json({code,message});
  const unavailable=res=>err(res,503,'BILLING_OFFLINE','Unable to verify billing. No new access was granted. Try again.');
  const providerError=(res,e)=>e instanceof MidtransSandboxError?err(res,503,e.code,e.message):unavailable(res);
  const off=res=>err(res,404,'PAYMENT_DISABLED','Billing is unavailable on this build.');
  // Optional webhook for later sandbox deployment tests. Never trust callback body for access.
  app.post('/api/billing/notification',async(req,res)=>{
    if(!enabled)return off(res);
    if(!midtrans.validNotification(req.body))return err(res,403,'INVALID_SIGNATURE','Invalid notification.');
    try{
      const o=await paymentRepo.findForWebhook(req.body.order_id);
      if(o)await paymentRepo.reconcile(o.user_id,o.order_id,await midtrans.status(o));
      res.json({ok:true});
    }catch{return unavailable(res)}
  });
  app.use('/api/billing',(req,res,next)=>enabled?next():off(res),requireUser,(req,res,next)=>{
    if(!managed&&!approvedPaymentAccount(config,req.bloomUser.email))return off(res);
    if(req.get('X-Bloom-Account')!==req.bloomUser.id)return err(res,409,'ACCOUNT_CHANGED','Account changed. Reload Bloom.');
    return req.method==='GET'?next():sameOrigin(req,res,next);
  });
  app.get('/api/billing',async(req,res)=>{
    try{res.json({sandbox:!live,managed,checkoutOpen:canSell()&&approvedPaymentAccount(config,req.bloomUser.email),snapClientKey:snapReady&&approvedPaymentAccount(config,req.bloomUser.email)?clientKey:null,recovery:await paymentRepo.hasHistory?.(req.bloomUser.id)||await libraryRepo?.hasSavedMaterials?.(req.bloomUser.id)||false,calendarAvailable,storage:await libraryRepo?.usage?.(req.bloomUser.id)||null,termsVersion:TERMS_VERSION,capacity:await paymentRepo.capacity?.(req.bloomUser.id)||{limited:false},plans:Object.values(PLANS),...await paymentRepo.summary(req.bloomUser.id)})}catch{return unavailable(res)}
  });
  app.post('/api/billing/checkout',async(req,res)=>{
    if(!canSell()||!approvedPaymentAccount(config,req.bloomUser.email))return err(res,409,'SALES_PAUSED','New purchases are paused. Existing passes remain available.');
    const plan=Object.hasOwn(PLANS,req.body?.planId)?PLANS[req.body.planId]:null;
    if(!plan||Object.keys(req.body).length!==(managed?2:1)||managed&&req.body.termsVersion!==TERMS_VERSION)return err(res,400,'INVALID_PLAN','Select a valid Bloom Plus pass.');
    let order,stage='reserve';
    try{
      const reserved=await paymentRepo.reserve(req.bloomUser.id,plan,req.body.termsVersion);
      if(reserved.soldOut)return err(res,409,'CAPACITY_FULL','Founding member slots are full. No payment was created.');
      if(reserved.pendingOther)return err(res,409,'CHECKOUT_PENDING','Check your existing order in payment history before starting another.');
      if(reserved.limited)return err(res,429,'CHECKOUT_LIMIT','Too many recent checkout attempts. Try later.');
      order=reserved.order;
      if(reserved.reused){
        if(!savedSnapToken(order,live))return err(res,409,'CHECKOUT_PENDING','Checkout is being created. Reload in a moment.');
        return res.json(paymentRepo.publicOrder(order));
      }
      stage='midtrans';
      const checkout=await midtrans.create(order,config.origin);
      if(!validCheckoutURL(checkout?.redirectUrl,live)||!validSnapToken(checkout?.token))throw new MidtransSandboxError('MIDTRANS_TOKEN','Midtrans did not return a recognized checkout.');
      stage='save';
      return res.status(201).json(await paymentRepo.checkoutReady(order.user_id,order.order_id,checkout.redirectUrl,checkout.token));
    }catch(e){
      // No URL was delivered when creation failed; never grant based on checkout creation.
      if(order)await paymentRepo.checkoutFailed(order.user_id,order.order_id).catch(()=>{});
      if(e instanceof MidtransSandboxError)return providerError(res,e);
      if(stage==='reserve'||stage==='save')return err(res,503,'BILLING_DATABASE','Bloom could not save the order. Check the database connection and initialization.');
      return unavailable(res);
    }
  });
  app.post('/api/billing/orders/:id/check',async(req,res)=>{
    if(!validOrderId(req.params.id,live))return err(res,404,'NOT_FOUND','Order not found.');
    try{
      const user=req.bloomUser.id,o=await paymentRepo.find(user,req.params.id);
      if(!o)return err(res,404,'NOT_FOUND','Order not found.');
      const order=await paymentRepo.reconcile(user,o.order_id,await midtrans.status(o));
      res.json({order,entitlement:await paymentRepo.entitlement(user)});
    }catch(e){return providerError(res,e)}
  });
}
