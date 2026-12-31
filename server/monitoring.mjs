// Accept only fixed categories, never log paths, query strings, headers or payloads.
export function responseDiagnostic(mode,path,method,status){
  if(!['production','staging'].includes(mode)||!Number.isInteger(status)||status<500||status>599)return null;
  const area=path==='/api'||path.startsWith('/api/')?
    (/^\/api\/auth(?:\/|$)/.test(path)?'auth':
     /^\/api\/workspace(?:\/|$)/.test(path)?'workspace':
     /^\/api\/calendar(?:\/|$)/.test(path)?'calendar':
     /^\/api\/billing(?:\/|$)/.test(path)?'billing':
     /^\/api\/(?:library|paid-library|library-recovery)(?:\/|$)/.test(path)?'library':
     /^\/api\/feedback(?:\/|$)/.test(path)?'feedback':
     /^\/api\/config(?:\/|$)/.test(path)?'config':
     /^\/api\/health(?:\/|$)/.test(path)?'health':'other_api'):'public';
  return {event:'bloom_http_error',release:mode,area,method:['GET','POST','PUT','DELETE','OPTIONS','HEAD','PATCH'].includes(method)?method:'OTHER',status};
}

export function monitorResponse(mode,path,method,response,log=console.warn){
  const diagnostic=responseDiagnostic(mode,path,method,response.status);
  if(diagnostic){try{log(JSON.stringify(diagnostic))}catch{}}
  return response;
}
