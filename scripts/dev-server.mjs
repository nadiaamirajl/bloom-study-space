import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';

const root=fileURLToPath(new URL('../public/',import.meta.url));
const port=process.env.PORT===undefined ? 5173 : Number(process.env.PORT);
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.png':'image/png','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8','.xml':'application/xml; charset=utf-8'};
const server=http.createServer(async(req,res)=>{
  if(req.method==='POST' && new URL(req.url,'http://localhost').pathname==='/api/feedback'){
    req.resume();
    res.writeHead(503,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
    res.end(JSON.stringify({code:'FEEDBACK_OFFLINE',message:'The local guest preview cannot send feedback. Open the live Bloom website.'}));return;
  }
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return;}
  try {
    const pathname=new URL(req.url,'http://localhost').pathname;
    // The standalone guest build has no backend, but the UI still checks account status.
    // Return the same JSON shape as an unconfigured Express instance.
    const guestStatus=pathname==='/api/config'
      ? {configured:false,databaseReady:false,googleConfigured:false,loginUrl:''}
      : pathname==='/api/auth/session' ? {user:null} : null;
    if(guestStatus){
      res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
      res.end(req.method==='HEAD'?undefined:JSON.stringify(guestStatus));
      return;
    }
    const publicRoutes={'/':'landing.html','/app':'index.html','/gpa-calculator':'gpa-calculator.html','/exam-study-planner':'exam-study-planner.html','/privacy':'privacy.html','/privacy-request':'privacy-request.html','/feedback':'feedback.html','/pricing':'pricing.html','/terms':'terms.html','/refunds':'refunds.html'};
    if(pathname !== '/' && pathname.endsWith('/') && Object.hasOwn(publicRoutes,pathname.slice(0,-1))){
      res.writeHead(308,{Location:pathname.slice(0,-1)+new URL(req.url,'http://localhost').search});res.end();return;
    }
    const rel=Object.hasOwn(publicRoutes,pathname)?publicRoutes[pathname]:decodeURIComponent(pathname).replace(/^\/+/, '');
    const file=path.resolve(root,rel);
    if(!file.startsWith(path.resolve(root)+path.sep)){res.writeHead(403);res.end('Forbidden');return;}
    const info=await stat(file);
    if(!info.isFile())throw Error('Not a file');
    res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Content-Length':info.size,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
    if(req.method==='HEAD')res.end();else createReadStream(file).pipe(res);
  } catch {res.writeHead(404,{'Content-Type':'text/plain'});res.end('Not found');}
});
server.listen(port,'127.0.0.1',()=>console.log('Bloom is running at http://localhost:'+server.address().port));
