const pages=new Map([
  ['/','/landing.html'],['/app','/index.html'],['/pricing','/pricing.html'],
  ['/privacy','/privacy.html'],['/privacy-request','/privacy-request.html'],['/terms','/terms.html'],['/refunds','/refunds.html'],
  ['/feedback','/feedback.html'],['/gpa-calculator','/gpa-calculator.html'],
  ['/exam-study-planner','/exam-study-planner.html']
]);
import {securityHeaders,isBillingPath} from './http-protection.mjs';
function decodePath(path){try{return decodeURIComponent(path)}catch{return path}}
export async function servePublic(request,assets,{staging,billingAvailable,canonicalOrigin}){
  const url=new URL(request.url);
  const headerValues=securityHeaders({https:url.protocol==='https:',billing:isBillingPath(decodePath(url.pathname))});
  if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405,headers:{Allow:'GET, HEAD',...headerValues}});
  const nonCanonical=staging||!!canonicalOrigin&&url.origin!==canonicalOrigin;
  if(nonCanonical&&url.pathname==='/robots.txt')return new Response(request.method==='HEAD'?null:'User-agent: *\nAllow: /\nDisallow: /api/\n',{headers:{...headerValues,'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'}});
  if(nonCanonical&&url.pathname==='/sitemap.xml')return new Response(null,{status:404,headers:{...headerValues,'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'}});
  let path;
  try{path=decodeURIComponent(url.pathname)}catch{return new Response('Not found',{status:404})}
  const billing=['/billing','/billing/','/billing.html'].includes(path);
  if(billing&&!await billingAvailable())return new Response('Not found',{status:404,headers:{'Cache-Control':'no-store',...headerValues}});
  if(!billing&&path!=='/'&&path.endsWith('/')&&pages.has(path.slice(0,-1))){
    url.pathname=path.slice(0,-1);
    return new Response(null,{status:308,headers:{Location:url.toString(),...headerValues}});
  }
  url.pathname=billing?'/billing.html':pages.get(path)||url.pathname;
  const upstream=await assets.fetch(new Request(url,request));
  const response=new Response(upstream.body,upstream);
  for(const [key,value] of Object.entries(headerValues))response.headers.set(key,value);
  if(nonCanonical)response.headers.set('X-Robots-Tag','noindex, nofollow');
  if(billing||url.pathname.endsWith('.html'))response.headers.set('Cache-Control','no-store');
  return response;
}
