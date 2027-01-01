import { createServer } from 'node:http';
import { handleAsNodeRequest } from 'cloudflare:node';
import { env } from 'cloudflare:workers';
import { buildConfig } from './config-core.mjs';
import { createRuntime } from './runtime.mjs';
import { paymentEnabled } from './payment-routes.mjs';
import { servePublic } from './worker-assets.mjs';
import {publicBurstAllowed,securityHeaders} from './http-protection.mjs';
import {monitorResponse} from './monitoring.mjs';

const config=buildConfig(env);
const server=createServer((req,res)=>{
  const {app,pool}=createRuntime(undefined,config,{worker:true});
  // Workers cannot reuse a database socket across requests.
  let closed=false;
  const close=()=>{if(!closed){closed=true;pool?.end().catch(()=>{});}};
  res.once('finish',close);
  res.once('close',close);
  app(req,res);
});
server.listen(3000);

export default {
  async fetch(request,bindings){
    const path=new URL(request.url).pathname;
    try{
      if(path==='/api'||path.startsWith('/api/')){
        if(!publicBurstAllowed(path,request.headers.get('CF-Connecting-IP'),request.method)){
          return Response.json({code:'RATE_LIMIT',message:'Too many requests. Try again shortly.'},{status:429,headers:{...securityHeaders({https:true}),'Cache-Control':'no-store','Retry-After':'60'}});
        }
        return monitorResponse(config.release.mode,path,request.method,await handleAsNodeRequest(3000,request));
      }
      return monitorResponse(config.release.mode,path,request.method,await servePublic(request,bindings.ASSETS,{
        staging:config.release.mode==='staging',
        canonicalOrigin:config.origin,
        async billingAvailable(){
          const {pool,paymentRepo,midtrans}=createRuntime(undefined,config,{worker:true});
          try{return paymentEnabled(config,paymentRepo,midtrans)}finally{await pool?.end()}
        }
      }));
    }catch{
      const headers={...securityHeaders({https:true}),'Cache-Control':'no-store'};
      const response=path==='/api'||path.startsWith('/api/')?Response.json({code:'SERVICE_UNAVAILABLE',message:'Bloom is temporarily unavailable. Try again.'},{status:503,headers}):new Response('Bloom is temporarily unavailable. Try again.',{status:503,headers});
      return monitorResponse(config.release.mode,path,request.method,response);
    }
  }
};
