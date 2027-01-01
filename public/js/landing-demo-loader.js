/* Assemble the embedded sample from the installed workspace, never from the
   visitor's real workspace. The landing page and full app share assets/code. */
'use strict';
let landingDemoPromise;
function getLandingDemo(){
 if(!landingDemoPromise){
  landingDemoPromise=buildLandingDemo().catch(error=>{landingDemoPromise=null;throw error;});
 }
 return landingDemoPromise;
}
async function buildLandingDemo(){
 const scripts=['bloom-copy-id.js','bloom-i18n.js','01-state-scheduler.js','02-workspace-ui.js','03-garden.js','04-calendar-filters.js','04-dashboard-calendar.js','05-study-actions.js','06-grades-import.js','07-bootstrap.js','landing-demo-bridge.js'];
 const names=['bloom-icon.png','google-g.svg','lotus-atlas.png','owl-complete.png','owl-garden.png','owl-idle.png','owl-study.png','pond.png'];
 async function resource(path){
  const response=await fetch(path,{credentials:'omit'});
  if(!response.ok)throw new Error('Could not load '+path);
  return response;
 }
 const read=async path=>(await resource(path)).text();
 const imageData=async name=>{
  const blob=await (await resource('/assets/'+name)).blob();
  return new Promise((resolve,reject)=>{
   const reader=new FileReader();
   reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob);
  });
 };
 // Use the installed workspace's local CSS in its declared cascade order.
 // Some versions combine the theme into bloom.css instead of a separate file.
 const html=await read('/index.html');
 const stylesheetPath=tag=>{
  const attr=name=>tag.match(new RegExp('\\s'+name+'\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s>]+))','i'))?.slice(1).find(value=>value!==undefined);
  if(!attr('rel')?.toLowerCase().split(/\s+/).includes('stylesheet'))return null;
  const match=attr('href')?.match(/^(?:\.\/|\/)?(css\/[a-z0-9_.-]+\.css)(?:\?[^#]*)?$/i);
  return match?'/'+match[1]:null;
 };
 const styles=[...(html.match(/<link\b[^>]*>/gi)||[]).map(stylesheetPath).filter(path=>path&&path!=='/css/study-upgrades.css'),'/css/landing-preview.css'];
 if(styles.length===1)throw new Error('Workspace stylesheet links not found');
 const [css,js,images]=await Promise.all([
  Promise.all(styles.map(read)),
  Promise.all(scripts.map(name=>read('/js/'+name))),
  Promise.all(names.map(imageData))
 ]);
 const assets=Object.fromEntries(names.map((name,i)=>[name,images[i]]));
 const embedAssets=value=>names.reduce((s,name)=>s.replaceAll('../assets/'+name,assets[name]).replaceAll('assets/'+name,assets[name]),value);
 const policy="default-src 'none'; script-src 'unsafe-inline' blob:; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com data:; img-src data: blob:; connect-src 'none'; worker-src blob:; form-action 'none'; base-uri 'none'";
 const assetJSON=JSON.stringify(assets).replaceAll('<','\\u003c');
 const prelude="window.__bloomLandingDemo=true;window.__bloomPreviewLanguage="+JSON.stringify(globalThis.BloomI18n?.lang||'en')+";\nconst previewStorage=(()=>{const v=new Map();return {getItem:k=>v.get(k)??null,setItem:(k,x)=>v.set(k,String(x)),removeItem:k=>v.delete(k)}})();\nconst DEMO_ASSETS="+assetJSON+";\n";
 const code=prelude+js.map(source=>embedAssets(source.replaceAll('localStorage','previewStorage').replaceAll('assets/owl-${safePose}.png',"${DEMO_ASSETS['owl-'+safePose+'.png']}"))).join('\n');
 // No cloud.js, no network calls, no access to the parent's origin or storage.
 return embedAssets(html
  .replace(/<link\b[^>]*>/gi,tag=>stylesheetPath(tag)?'':tag)
  .replace(/<script[^>]*src="\/?js\/[^"]+"[^>]*><\/script>/g,'')
  .replace('</head>',()=>'<meta http-equiv="Content-Security-Policy" content="'+policy+'"><style>'+embedAssets(css.join('\n'))+'</style></head>')
  .replace('</body>',()=>'<script>'+code.replace(/<\/script/gi,'<\\/script')+'</script></body>'));
}
