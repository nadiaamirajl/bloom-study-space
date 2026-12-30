import { createServer } from 'node:http';
import { handleAsNodeRequest } from 'cloudflare:node';
import { env } from 'cloudflare:workers';
import { buildConfig } from './config-core.mjs';
import { createRuntime } from './runtime.mjs';
import { paymentEnabled } from './payment-routes.mjs';
import { servePublic } from './worker-assets.mjs';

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
    if(path==='/api'||path.startsWith('/api/'))return handleAsNodeRequest(3000,request);
    return servePublic(request,bindings.ASSETS,{
      staging:config.release.mode==='staging',
      async billingAvailable(){
        const {pool,paymentRepo,midtrans}=createRuntime(undefined,config,{worker:true});
        try{return paymentEnabled(config,paymentRepo,midtrans)}finally{await pool?.end()}
      }
    });
  }
};
