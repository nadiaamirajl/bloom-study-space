'use strict';
// Localize presentation copy only; data and scheduler enums remain canonical.
const bloomT=value=>globalThis.BloomI18n?.t(value)??value;
const bloomHTML=(parts,...values)=>globalThis.BloomI18n?.html(parts,...values)??parts.reduce((out,part,i)=>out+part+(i<values.length?String(values[i]):''),'');
const bloomMarkup=value=>globalThis.BloomI18n?.markup(value)??value;
const bloomText=(parts,...values)=>globalThis.BloomI18n?.text(parts,...values)??parts.reduce((out,part,i)=>out+part+(i<values.length?String(values[i]):''),'');

const $=id=>document.getElementById(id),all=s=>[...document.querySelectorAll(s)];
const lessonToday=new Date();
const demoSpecies={tulip:'#cc7297',daisy:'#edc66d',hydrangea:'#9879be',lotus:'#d18bb0'};
const gardenCourseInfo=cid=>({code:cid,color:demoSpecies[cid]||'#cc7297'});
const gardenSpecies=cid=>cid;
function gardenHash(s){let h=2166136261;for(const c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;}
function gardenColor(hex,factor=0){hex=/^#[0-9a-f]{6}$/i.test(hex)?hex:'#9B9185';return '#'+[1,3,5].map(i=>{const v=parseInt(hex.slice(i,i+2),16);return Math.round(factor>=0?v+(255-v)*factor:v*(1+factor)).toString(16).padStart(2,'0');}).join('');}
function gp(ctx,points,color){ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(...points[0]);for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);ctx.closePath();ctx.fill();}
function gr(ctx,x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));}
function gardenPetal(ctx,x,y,pattern,scale,colors){
 for(let j=0;j<pattern.length;j++)for(let i=0;i<pattern[j].length;i++){const k=pattern[j][i];if(k!=='.'&&colors[k])gr(ctx,x+i*scale,y+j*scale,scale,scale,colors[k]);}
}
const GARDEN_PETALS={
 tulip:['.d...d.','dd..ddd','dmd.dmd','dmmmdmd','dmmhmd.','.dmmmd.','..dd...'],
 lotus:['....h....','...hmd...','d..hmd..d','dmmhmhmmd','.dmmhmd.','dmdmmmdmd','.dmmmmmmd','..dddd...'],
 daisy:['...hhh...','..hmmmh..','h..h.h..h','hmhyyyhmh','.hyyyyyh.','hmhyyyhmh','h..h.h..h','..hmmmh..','...hhh...'],
 hydrangea:['..mmm....','.mhmhm...','mmmhmmm..','.mmdmmmmm','..mmmhmmh','mmmdmmmmm','mhmhmdmm.','.mmmddd..','..dd.....'],
 clover:['.mmm.mmm.','mhmmmmhmm','mmhmmhmmm','.mmmmmmm.','..mmmmm..','.mmmdmmm.','mmhmdmhmm','mmmm.mmmm','.mm...mm.'],
 wildflower:['....h....','..hmmmh..','...hmd...','hmdyyy dmh'.replace(' ',''),'..dyyy d..'.replace(' ',''),'..hmmd...','.hmmmdh..','..ddd....']
};
function gardenDrawFlower(ctx,x,y,species,color,bloom=true,scale=1,phase=1){
 const s=scale;const shadow='#536a4355';gp(ctx,[[x-7*s,y],[x,y-3*s],[x+8*s,y],[x+1*s,y+3*s]],shadow);
 const stem='#4d7750',leaf='#80a86a',leafLight='#a9c48b';
 if(species==='lotus'&&bloom){gp(ctx,[[x-8*s,y-3*s],[x-4*s,y-7*s],[x+3*s,y-6*s],[x+8*s,y-2*s],[x+3*s,y+1*s],[x-4*s,y+1*s]],'#6e9a71');gr(ctx,x-4*s,y-2*s,5*s,1*s,'#9db37a');}
 gr(ctx,x-1*s,y-13*s,2*s,13*s,stem);gr(ctx,x,y-12*s,1*s,10*s,leaf);
 gp(ctx,[[x,y-4*s],[x-6*s,y-5*s],[x-8*s,y-9*s],[x-4*s,y-9*s],[x,y-7*s]],leaf);gr(ctx,x-5*s,y-8*s,3*s,1*s,leafLight);
 gp(ctx,[[x,y-7*s],[x+5*s,y-11*s],[x+8*s,y-10*s],[x+6*s,y-6*s],[x,y-5*s]],'#5f905c');gr(ctx,x+3*s,y-9*s,3*s,1*s,'#a9c48b');
 const colors={d:gardenColor(color,-.26),m:gardenColor(color,.15),h:gardenColor(color,.55),y:'#eecb70'};
 if(!bloom||phase<.35){gardenPetal(ctx,x-2*s,y-17*s,['.hh.','hmmd','hmmd','.dd.'],s,colors);return;}
 const pat=GARDEN_PETALS[species]||GARDEN_PETALS.tulip,petalScale=s*(phase<1?.62+.38*phase:1),width=Math.max(...pat.map(r=>r.length))*petalScale;
 gardenPetal(ctx,x-width/2,y-13*s-pat.length*petalScale+2*s,pat,petalScale,colors);
 // A few discrete highlight pixels give the layered bloom a hand-painted feel.
 if(species==='hydrangea'){gr(ctx,x-1*s,y-18*s,1*s,1*s,'#f8e7ef');gr(ctx,x+3*s,y-21*s,1*s,1*s,'#faeacb');}
}
function gardenBush(ctx,p,seed){
 const [x,y]=p;gp(ctx,[[x-10,y],[x,y-5],[x+11,y],[x,y+5]],'#50674366');
 const c=seed%3===0?'#67975e':seed%3===1?'#7fa466':'#58865c';
 gp(ctx,[[x-9,y-3],[x-11,y-9],[x-7,y-16],[x-3,y-18],[x+4,y-18],[x+10,y-12],[x+11,y-5],[x+6,y],[x-5,y]],gardenColor(c,-.15));
 gp(ctx,[[x-8,y-7],[x-8,y-12],[x-4,y-17],[x+3,y-17],[x+8,y-12],[x+6,y-7],[x-2,y-4]],c);
 gr(ctx,x-5,y-13,3,2,gardenColor(c,.3));gr(ctx,x+1,y-15,3,2,gardenColor(c,.2));gr(ctx,x+4,y-7,3,1,gardenColor(c,-.13));
}
function gardenRock(ctx,p,size=1){
 const [x,y]=p;gp(ctx,[[x-6*size,y],[x-4*size,y-4*size],[x+2*size,y-6*size],[x+6*size,y-3*size],[x+4*size,y+1*size]],'#9caa94');gp(ctx,[[x-4*size,y-4*size],[x+2*size,y-6*size],[x+5*size,y-3*size],[x-1*size,y-2*size]],'#d2d4be');
}
function gardenProject(ox,oy,tw,th,u,v){return [ox+(u-v)*tw,oy+(u+v)*th];}
function gardenDrawLandscape(ctx,W,H,plots,opts={}){
 ctx.clearRect(0,0,W,H);ctx.imageSmoothingEnabled=false;
 const mini=!!opts.mini,cols=mini?Math.max(8,Math.min(12,plots.length+5)):16,rows=mini?6:19;
 const tw=mini?Math.min(16,250/(cols+rows)):14,th=mini?tw*.46:7,ox=mini?W/2-(cols-rows)*tw/2:W/2+(rows-cols)*tw/2,oy=mini?20:31;
 const at=(u,v)=>gardenProject(ox,oy,tw,th,u,v);
 const tile=(u,v,c,z=0)=>gp(ctx,[at(u,v),at(u+1,v),at(u+1,v+1),at(u,v+1)].map(([x,y])=>[x,y-z]),c);
 const poly=(pts,c)=>gp(ctx,pts.map(([u,v,z=0])=>{const [x,y]=at(u,v);return[x,y+z];}),c);
 const [lx,ly]=at(0,rows),[fx,fy]=at(cols,rows),[rx,ry]=at(cols,0);
 gp(ctx,[[lx-8,ly+9],[fx,fy+22],[rx+8,ry+9],[fx,fy+5]],'#58715b24');
 // Earthen raised island with shaded soil and grass rim.
 poly([[0,rows],[cols,rows],[cols,rows,11],[0,rows,11]],'#b18a62');
 poly([[cols,0],[cols,rows],[cols,rows,11],[cols,0,11]],'#876949');
 poly([[0,rows,1],[cols,rows,1],[cols,rows,4],[0,rows,4]],'#789960');
 poly([[cols,0,1],[cols,rows,1],[cols,rows,4],[cols,0,4]],'#567a47');
 for(let u=0;u<cols;u++){const [x,y]=at(u+.5,rows);gr(ctx,x-3,y+7,2+(u%3),1,u%2?'#c2a17b':'#8d7151');}
 for(let v=0;v<rows;v++){const [x,y]=at(cols,v+.5);gr(ctx,x+2,y+7,2,1,v%3?'#a4855e':'#6f5a43');}
 const grass=['#a3b97a','#a8be82','#adbf83','#a0b77a','#b1c38a','#a8bd7f'];
 const patches=mini?[]:plots.map((p,i)=>({...p,u:i%2?10:1,v:1+Math.floor(i/2)*6}));
 const patchAt=(u,v)=>patches.find(p=>u>=p.u&&u<p.u+5&&v>=p.v&&v<p.v+4);
 const waterAt=(u,v)=>mini?u>=cols-3&&u<cols-1&&v>=1&&v<3:u>=7&&u<9&&v>=7&&v<12;
 const pathAt=(u,v)=>mini?v===4||u===cols-4:((u===6||u===9)&&v>0&&v<18)||[5,11,17].includes(v)&&u>0&&u<15&&!(waterAt(u,v));
 for(let v=0;v<rows;v++)for(let u=0;u<cols;u++){
  const seed=gardenHash(u+':'+v),p=patchAt(u,v),water=waterAt(u,v),path=pathAt(u,v);
  tile(u,v,water?['#80b6ae','#8ec4b7','#91c8bb','#78b1ac'][seed%4]:p?['#b6aa75','#c1ad78','#c7b785','#bdab78'][seed%4]:path?['#e0d4aa','#e9dbb6','#d9cda1','#e5d7ad'][seed%4]:grass[seed%grass.length]);
  const [x,y]=at(u+.5,v+.5);
  if(water){if(seed%3===0)gr(ctx,x-4,y,8,1,'#d1e3cb');if(seed%3===1)gr(ctx,x+2,y+2,4,1,'#5f9e9e');}
  else if(p){gr(ctx,x-4,y+1,2,1,'#9f945e');gr(ctx,x+3,y-1,2,1,'#d8c58f');}
  else if(path){gr(ctx,x-4,y-1,5,1,'#f3e4b8');gr(ctx,x+3,y+2,3,1,'#bcae7e');}
  else if(seed%3===0){gr(ctx,x-3,y,2,1,'#849f61');gr(ctx,x-1,y-2,1,2,'#789c5d');gr(ctx,x+5,y+2,2,1,'#c3d294');}else if(seed%5===0){gr(ctx,x-5,y,3,1,'#cad79d');gr(ctx,x+3,y-2,1,2,'#8ca669');}
 }
 // Pond rim, lily pads and ripples are permanent landscape, not earned rewards.
 const waterCells=[];for(let v=0;v<rows;v++)for(let u=0;u<cols;u++)if(waterAt(u,v))waterCells.push([u,v]);
 for(const [u,v] of waterCells){
  const [x,y]=at(u+.5,v+.5),seed=gardenHash('pond'+u+':'+v);
  if(seed%2===0){gp(ctx,[[x-6,y],[x-2,y-3],[x+4,y-3],[x+7,y],[x+2,y+3],[x-3,y+2]],'#6e9d75');gr(ctx,x-2,y-2,4,1,'#b1c68d');gr(ctx,x+2,y,2,1,'#578b71');}
  if(!waterAt(u-1,v)){const [a,b]=at(u,v),[c,d]=at(u,v+1);gp(ctx,[[a,b-1],[c,d-1],[c,d+1],[a,b+1]],'#d3d8b1');}
  if(!waterAt(u,v-1)){const [a,b]=at(u,v),[c,d]=at(u+1,v);gp(ctx,[[a,b-1],[c,d-1],[c,d+1],[a,b+1]],'#e2e1bc');}
 }
 // Thin timber bed edging keeps courses legible as connected garden plots.
 for(const p of patches){
  const border=(a,b,c)=>{const [x,y]=at(...a),[u,v]=at(...b);gp(ctx,[[x,y],[u,v],[u,v+2],[x,y+2]],c);};
  border([p.u,p.v+4],[p.u+5,p.v+4],'#9e8f61');border([p.u+5,p.v],[p.u+5,p.v+4],'#887e51');
  border([p.u,p.v],[p.u+5,p.v],'#d1c18a');border([p.u,p.v],[p.u,p.v+4],'#cbb98a');
 }
 if(!mini){
  // A small wood bridge across the middle pond; use alternating stepped planks.
  for(let u=7;u<9;u++)for(let k=0;k<4;k++){
   const a=u+k/4,b=u+(k+1)/4;
   gp(ctx,[at(a,9),at(b,9),at(b,10),at(a,10)].map(([x,y])=>[x,y-2]),k%2?'#be976d':'#d4af82');
   const [x,y]=at(a,9),[X,Y]=at(a,10);gp(ctx,[[x,y-2],[X,Y-2],[X,Y-1],[x,y-1]],'#9c7753');
  }
  for(const v of [9,10]){const [x,y]=at(7,v),[X,Y]=at(9,v);gp(ctx,[[x,y-5],[X,Y-5],[X,Y-3],[x,y-3]],'#947a50');for(const u of [7,9]){const [a,b]=at(u,v);gr(ctx,a-1,b-8,2,7,'#a58a5f');}}
 }
 const objects=[];
 const decor=(u,v,type,seed=0)=>objects.push({u,v,type,seed});
 for(const [u,v] of mini?[[.4,.6],[.5,4.9],[cols-.4,5.5],[cols-.5,.5]]:[[.4,.5],[15.4,.4],[.4,5.7],[15.5,5.5],[.4,11.6],[15.4,11.6],[.4,17.8],[15.35,17.8],[6.9,2.2],[8.9,14.9]])decor(u,v,'bush',gardenHash(u+','+v));
 for(const [u,v] of mini?[[cols-2,3.8],[1.1,5.5]]:[[6.7,6.1],[9.25,12.05],[7.1,16.3],[2.4,18.1],[13.5,18.1],[8.5,1.1]])decor(u,v,'rock');
 const hits=[];
 if(mini){
  const arranged=plots.slice(0,10);
  const n=arranged.length;
  arranged.forEach((e,i)=>{const a=i%5,b=Math.floor(i/5),perRow=Math.min(5,n),spread=Math.min(1.8,(cols-4)/Math.max(1,perRow-1));const u=1.25+a*spread,v=1.8+b*2+(i%2)*.18;objects.push({type:'plant',u,v,e,bloom:e.bloom,phase:opts.newIds?.has(e.id)?opts.phase:1,scale:1.6});});
  // small empty planting row, visible before the first session.
  if(!n)for(let i=0;i<3;i++){const [x,y]=at(1.5+i*1.25,2.8);gp(ctx,[[x-6,y],[x,y-3],[x+6,y],[x,y+3]],'#b59e6e');gr(ctx,x-2,y,4,1,'#927d57');}
 }else{
  patches.forEach(p=>{
   for(let i=0;i<20;i++){
    const u=p.u+.5+i%5,v=p.v+.55+Math.floor(i/5),[x,y]=at(u,v);
    // A light seed divot marks unplanted spots without representing a completed task.
    if(i>=p.entries.length){gr(ctx,x-2,y,4,1,'#a19664');gr(ctx,x-1,y-1,2,1,'#d2bd87');}
    else objects.push({type:'plant',u,v,e:p.entries[i],bloom:true,scale:1.05});
   }
   objects.push({type:'sign',u:p.u+2.5,v:p.v+4.25,p});
  });
 }
 objects.sort((a,b)=>(a.u+a.v)-(b.u+b.v)||a.u-b.u);
 for(const o of objects){const [x,y]=at(o.u,o.v);if(o.type==='bush')gardenBush(ctx,[x,y],o.seed);else if(o.type==='rock')gardenRock(ctx,[x,y],.85);else if(o.type==='plant'){
   const c=gardenCourseInfo(o.e.cid);gardenDrawFlower(ctx,x,y,gardenSpecies(o.e.cid),c.color,o.bloom,o.scale,o.phase??1);if(!mini)hits.push({x:x-11,y:y-28,w:22,h:29,id:o.e.id,title:o.e.title,cid:o.e.cid});
  }else if(o.type==='sign'){const c=gardenCourseInfo(o.p.cid),label=c.code.length>10?c.code.slice(0,9)+'…':c.code,txt=label+(o.p.parts>1?' '+o.p.part:'');ctx.font='bold 9px Arial';const w=Math.min(92,Math.max(30,ctx.measureText(txt).width+12));gr(ctx,x-1,y-8,3,10,'#856b4a');gr(ctx,x-w/2,y-15,w,11,'#585f43');gr(ctx,x-w/2+1,y-14,w-2,8,'#f7edd0');gr(ctx,x-w/2+2,y-14,3,8,c.color);ctx.fillStyle='#485b40';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(txt,Math.round(x+1),Math.round(y-9),w-8);}}
 return hits;
}

const ASSET={idle:'/assets/owl-idle.png',study:'/assets/owl-study.png',garden:'/assets/owl-garden.png',complete:'/assets/owl-complete.png'};
const baseFlowers=()=>[{id:'seed1',cid:'tulip',bloom:true},{id:'seed2',cid:'hydrangea',bloom:true}];
let heroDone=[false,false],heroFlowers=baseFlowers(),heroTimer,petalTimer,gardenVersion=0,currentPose='idle';
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const heroTasks=[{name:'Modular Arithmetic',code:'MD2',time:25,species:'tulip',icon:'∑',tag:'pink'},{name:'System & Information Concepts',code:'PPSI',time:25,species:'daisy',icon:'▤',tag:''}];
function drawHeroGarden(newId){
 const c=$('heroGarden'),ctx=c.getContext('2d'),v=++gardenVersion;if(!ctx)return;
 gardenDrawLandscape(ctx,c.width,c.height,heroFlowers,{mini:true});
 if(newId&&!reduced()){
  let start=null;function frame(ts){if(v!==gardenVersion)return;if(start===null)start=ts;const phase=Math.min(1,(ts-start)/750);gardenDrawLandscape(ctx,c.width,c.height,heroFlowers,{mini:true,newIds:new Set([newId]),phase});if(phase<1)requestAnimationFrame(frame)}requestAnimationFrame(frame)
 }
}
function burst(type='complete'){
 if(reduced())return;
 const holder=$('heroPetals');holder.replaceChildren();const colors=type==='garden'?['#8bb5b9','#d1ebdd','#83ab78']:['#d1769a','#edc16c','#97b686','#ba9ad5'];
 for(let i=0;i<14;i++){const p=document.createElement('i');p.className='hero-petal';p.style.setProperty('--dx',Math.round(Math.cos(i*2.399)*(50+i*8))+'px');p.style.setProperty('--dy',Math.round(-30-Math.abs(Math.sin(i*2.399))*180)+'px');p.style.setProperty('--color',colors[i%colors.length]);p.style.setProperty('--delay',(i%4)*.045+'s');holder.append(p)}
 clearTimeout(petalTimer);petalTimer=setTimeout(()=>holder.replaceChildren(),1500)
}
function poseOwl(pose,message=true){
 currentPose=pose;const b=$('heroOwlTrigger'),owl=$('heroOwl');clearTimeout(heroTimer);b.classList.remove('perform');owl.src=ASSET[pose];void b.offsetWidth;b.classList.add('perform');
 all('[data-owl-pose]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.owlPose===pose)));
 if(pose==='complete'||pose==='garden')burst(pose);
 if(message)$('heroFeedback').textContent=pose==='study'?'Ready to study! One topic at a time.':pose==='garden'?'A little care every day. Finish a study block to grow a flower.':pose==='complete'?'Look how far you have come!':bloomT('Try the check button on a study block.');
 heroTimer=setTimeout(()=>b.classList.remove('perform'),800);
}
function showHero(newId){
 const count=heroDone.filter(Boolean).length;
 $('heroDate').textContent=lessonToday.toLocaleDateString(globalThis.BloomI18n?.locale||'en-US',{weekday:'long',month:'long',day:'numeric'});
 $('heroDone').textContent=count+' / 2';$('heroMinutes').textContent=(2-count)*25+' min';$('heroBar').style.width=count*50+'%';
 $('heroBloomCount').textContent='Your garden · '+heroFlowers.length+' blooms';$('heroGardenMsg').textContent=count===2?'All study blocks completed!':bloomT('Finish a study block to grow a flower.');
 $('heroTasks').innerHTML=heroTasks.map((t,i)=>'<div class="task '+(heroDone[i]?'done':'')+'"><span class="icon tag '+t.tag+'">'+t.icon+'</span><div class="task-content"><strong>'+t.name+'</strong><small>'+t.code+' · Review · '+t.time+' min</small></div><button class="check" data-hero="'+i+'" aria-label="'+(heroDone[i]?'Completed ':'Complete ')+t.name+'" '+(heroDone[i]?'disabled':'')+'>✓</button></div>').join('');
 all('[data-hero]').forEach(btn=>btn.onclick=()=>{const i=+btn.dataset.hero;if(heroDone[i])return;globalThis.window?.BloomAnalytics?.once('demo_started','overview');heroDone[i]=true;const id='hero'+i;heroFlowers.push({id,cid:heroTasks[i].species,bloom:true});showHero(id);const tasks=$('heroTasks');tasks.classList.remove('hero-task-pop');void tasks.offsetWidth;tasks.classList.add('hero-task-pop');poseOwl(heroDone.every(Boolean)?'complete':'garden',false);$('heroFeedback').textContent=heroDone.every(Boolean)?'Nice work! Both demo blocks are complete.':'Study block complete — a new flower has grown.'});
 drawHeroGarden(newId);
}
$('heroReset').onclick=()=>{heroDone=[false,false];heroFlowers=baseFlowers();$('heroPetals').replaceChildren();poseOwl('idle');showHero()};
$('heroOwlTrigger').onclick=()=>{const seq=['idle','study','garden','complete'];poseOwl(seq[(seq.indexOf(currentPose)+1)%seq.length])};
all('[data-owl-pose]').forEach(b=>b.onclick=()=>poseOwl(b.dataset.owlPose));
showHero();

const records=new Map();
async function mount(record){
 const {frame,loading,mode,container}=record;record.ready=false;record.pending=null;record.loaded=true;loading.hidden=false;
 const version=(record.version||0)+1;record.version=version;
 loading.textContent='Opening the interactive preview…';
 try{
  const demoSrc=await getLandingDemo();
  if(record.version!==version)return;
  frame.srcdoc=demoSrc.replace('__BLOOM_DEMO_MODE__',mode);
 }catch(error){
  if(record.version!==version)return;
  record.loaded=false;record.pending=null;
  loading.textContent='Preview could not load. Click Reset to try again.';
  console.warn('Bloom landing preview could not load',error);
  return;
 }
 container.classList.remove('frame-pop');void container.offsetWidth;container.classList.add('frame-pop');
}
function send(record,action){
 if(!record.loaded){mount(record);record.pending=action;return}
 if(record.ready&&record.frame.contentWindow)record.frame.contentWindow.postMessage({type:'bloom-feature-command',action},'*');
 else record.pending=action;
}
all('.live-feature').forEach(container=>{
 const mode=container.dataset.feature,frame=container.querySelector('iframe'),loading=container.querySelector('.feature-loading');
 const record={container,mode,frame,loading,loaded:false,ready:false,pending:null};records.set(mode,record);
 container.querySelector('[data-reset]').onclick=()=>mount(record);
 container.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>{if(b.dataset.action==='try')globalThis.window?.BloomAnalytics?.once('demo_started',mode);send(record,b.dataset.action)});
});
window.addEventListener('message',e=>{
 const data=e.data;if(data?.type!=='bloom-feature-ready'||!records.has(data.mode))return;
 const record=records.get(data.mode);if(e.source!==record.frame.contentWindow)return;
 record.ready=true;record.loading.hidden=true;record.container.classList.remove('frame-pop');void record.container.offsetWidth;record.container.classList.add('frame-pop');
 if(record.pending){const action=record.pending;record.pending=null;send(record,action)}
});
if('IntersectionObserver' in window){
 const loader=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){const record=records.get(entry.target.dataset.feature);if(record&&!record.loaded)mount(record);loader.unobserve(entry.target)}}),{rootMargin:'350px 0px'});
 records.forEach(record=>loader.observe(record.container));
 if(!reduced()){
  document.documentElement.classList.add('motion-enabled');
  const reveal=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('arrived');const frame=entry.target.querySelector('.live-feature');if(frame)frame.classList.add('nudge');reveal.unobserve(entry.target)}}),{threshold:.12});
  all('.feature-block').forEach(el=>reveal.observe(el));
  document.addEventListener('focusin',e=>e.target.closest('.feature-block')?.classList.add('arrived'));
 }
}else records.forEach(mount);
// The real feature frames use their own sandboxes and have independent sample state.

/* Real Bloom calculations, presented as lightweight explanatory feature demos. */
const engine=(()=>{
const localStorage={getItem:()=>null,setItem:()=>{}},window={};
// Bloom | 01-state-scheduler.js

const $=s=>document.querySelector(s), esc=x=>String(x??'').replace(/[&<>"']/g,a=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[a]));
const dateKey=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const parse=d=>new Date(d+'T12:00:00');
const addDays=(s,n)=>{let d=parse(s);d.setDate(d.getDate()+n);return dateKey(d)};
const dayDiff=(a,b)=>Math.round((parse(a)-parse(b))/86400000);
let today=dateKey();
const fmt=(s,opt={day:'numeric',month:'short'})=>parse(s).toLocaleDateString(globalThis.BloomI18n?.locale||'en-US',opt);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const KEYS={again:'Again',hard:'Hard',good:'Good',easy:'Easy'};
const modes={concept:'Concept recall',memory:'Active recall',math:'Problem solving',code:'Coding practice',mixed:'Mixed practice'};
const instructions={concept:'Close the notes. Explain the concept in your own words, then check what you missed and give an example.',memory:'Recall the key facts and definitions without notes. Check your answers, then retry anything you forgot.',math:'Solve 2–4 new problems without seeing the solution. Check your reasoning and write down any mistakes.',code:'Write a small solution from scratch or trace/debug a program. Run tests, then explain what you got wrong.',mixed:'Combine active recall with a short applied exercise. Check both the explanation and the solution.'};
const makeSeed=()=>{
 const cs=[
 {id:'ddp',code:'DDP2',name:'Dasar-Dasar Pemrograman 2',color:'#8B66CA',pale:'#eee7fa',icon:'⌘',method:'code'},
 {id:'md',code:'MD2',name:'Matematika Diskrit 2',color:'#D16A91',pale:'#f8e4ed',icon:'∑',method:'math'},
 {id:'ddak',code:'DDAK',name:'Dasar-Dasar Arsitektur Komputer',color:'#7296C1',pale:'#e6eef9',icon:'▣',method:'mixed'},
 {id:'ppsi',code:'PPSI',name:'Prinsip-Prinsip Sistem Informasi',color:'#5C9C7A',pale:'#e3f2e8',icon:'◫',method:'concept'},
 {id:'alin',code:'ALIN',name:'Aljabar Linear',color:'#C29751',pale:'#f8edd8',icon:'⨉',method:'math'}];
 const list={
 ddp:['Basic OOP','Inheritance','Concurrency','Single & Multi-dimensional Array','Unit Testing','Recursion','Polymorphism','Abstract Class & Interface','I/O & Exception','Generic','Declarative Java'],
 md:['Modular Arithmetic','Integer Representation & Modular Exponentiation','Primes, GCD & LCM','Linear Congruences','Recurrence Relations','Generating Functions','Relations','Graph Theory'],
 ddak:['Computer Systems & Data Representation','Boolean Algebra','Karnaugh Map','Logic Gates & Combinational Circuits','Sequential Circuits','Register & Memory','Computer Architecture & Datapath','AVR','Interrupts'],
 ppsi:['System & Information Concepts','Organization and Management Theory','Information Systems','Information Technology','Data Management & Business Intelligence','Ethics & Information Systems Security','Networks, Cloud Computing & IoT','Business Information Systems','Knowledge Management & AI','System Development & Project Management'],
 alin:['Sistem Persamaan Linear','Aljabar Matriks','Determinan','Vektor','Ruang Vektor Umum','Ruang Hasil Kali Dalam','Nilai dan Vektor Eigen','Transformasi Linear']};
 const topics=[];for(const c of cs)list[c.id].forEach((title,i)=>{
  let learned=i<2?addDays(today,i?0:-4):null;
  let due=i<2?addDays(today,i?1:0):null;
  if(c.id==='ppsi'&&i===0)due=addDays(today,-1);
  if(c.id==='ddak'&&i===0)due=addDays(today,2);
  if(c.id==='alin'&&i===1){due=today;learned=addDays(today,-1)}
  if(i===0)learned=addDays(due,-4);
  topics.push({id:c.id+'-'+i,course:c.id,title,mode:c.method,minutes:c.method==='math'?25:c.method==='code'?30:c.method==='concept'?15:20,learned,due,interval:i?1:3,mastery:learned?(i?0:2):0,reviews:learned&&!i?1:0});
 });
 const exams=[
 {id:'e1',course:'ppsi',name:'Quiz 1',date:addDays(today,10),scope:['ppsi-0','ppsi-1','ppsi-2','ppsi-3','ppsi-4','ppsi-5']},
 {id:'e2',course:'md',name:'Quiz 1',date:addDays(today,7),scope:['md-0','md-1']},
 {id:'e3',course:'ddp',name:'Midterm exam',date:addDays(today,42),scope:topics.filter(t=>t.course==='ddp').slice(0,6).map(t=>t.id)}, {id:'e4',course:'ddp',name:'Quiz 1',date:addDays(today,17),scope:['ddp-0','ddp-1']}, {id:'e5',course:'ddp',name:'Final exam',date:addDays(today,84),scope:topics.filter(t=>t.course==='ddp').slice(6).map(t=>t.id)}];
 const history=topics.filter(t=>t.reviews).map(t=>({topic:t.id,date:addDays(t.due,-3),rating:'good',minutes:t.minutes,dueBefore:addDays(t.due,-3),demo:true}));
 return {courses:cs,topics,exams,history,prepHistory:[],visualStyle:'studio',dayOverrides:{},prepStudyMinutes:45,prepReviewMinutes:30,dailyLimit:90,timeBudgetEnabled:false,dailyTopicLimit:2,setupMode:null,goalPlannerVersion:1};
};
let storageScope = "guest";
// View-only state: never stored with a personal workspace.
let sampleContext=null,welcomeOpen=false;
const scopedKey = base => storageScope === "guest" ? base : "bloom.account."+storageScope+"."+base;
let state;
try{state=JSON.parse(localStorage.getItem(scopedKey('bloom.study.v1')))}catch{}
if(!state){state=makeSeed();state.entryPending=true;}
if(!state.goalPlannerVersion){for(const t of state.topics){if(!t.learned||!t.due)continue;const h=state.history.filter(x=>x.topic===t.id).sort((a,b)=>a.date.localeCompare(b.date)).at(-1);if(h&&t.reviews>0&&t.interval>0)t.due=addDays(h.date,t.interval);else if(!t.reviews)t.due=addDays(t.learned,1)}state.goalPlannerVersion=1}
state.visualStyle=state.visualStyle==='minimal'?'minimal':'studio';state.prepHistory=Array.isArray(state.prepHistory)?state.prepHistory:[];state.dayOverrides=state.dayOverrides||{};state.prepStudyMinutes=Number(state.prepStudyMinutes)||45;state.prepReviewMinutes=Number(state.prepReviewMinutes)||30;
state.dailyTopicLimit=Number.isInteger(state.dailyTopicLimit)&&state.dailyTopicLimit>=1?Math.min(10,state.dailyTopicLimit):2;
let page='dashboard',filter='all',selectedDate=today,calendarMonth=parse(today),planCache=null,journeyId=null;
const course=id=>state.courses.find(c=>c.id===id)||{code:'?',name:'Unknown course',color:'#777',pale:'#eee',method:'mixed',icon:'•'};
const studyStrategies=Object.freeze({
 exam:{label:'Spaced repetition',description:'Review at intervals that adapt to your results. Pause a topic after a midterm or final if no upcoming exam needs it.'},
 longterm:{label:'Long-term learning',description:'Keep reviewing even after exams, for knowledge you want to remember in future courses.'},
 'exam-focused':{label:'Exam-focused',description:'Skip regular reviews. Follow the preparation plan for upcoming exams.'}
});
const normalizeStrategy=value=>Object.prototype.hasOwnProperty.call(studyStrategies,value)?value:'exam';
const studyStrategy=c=>normalizeStrategy(c?.reviewRetention);
const examFocused=t=>studyStrategy(course(t.course))==='exam-focused';
const strategyLabel=c=>studyStrategies[studyStrategy(c)].label;
function setCourseStrategy(c,value){c.reviewRetention=normalizeStrategy(value);planCache=null;}
function strategyField(id,value='exam'){
 const current=normalizeStrategy(value);
 return bloomHTML`<fieldset class="field strategy-field" id="${id}Choices"><legend>Study strategy</legend><div class="strategy-note"><b>Exam preparation is included in every strategy.</b><small>Add an exam date and select its topics. Your choice below controls regular reviews.</small></div><input type="hidden" id="${id}" value="${current}">${Object.entries(studyStrategies).map(([key,option])=>`<label class="strategy-option"><input type="radio" name="${id}Option" value="${key}" ${key===current?'checked':''}><span><b>${option.label}</b><small>${option.description}</small></span></label>`).join('')}<small>You can change this anytime. Your completed study history stays saved.</small></fieldset>`;
}
function bindStrategyField(id,onChange){
 const field=$('#'+id+'Choices'),value=$('#'+id);if(!field||!value)return;
 field.onchange=event=>{if(event.target.name!==id+'Option')return;value.value=normalizeStrategy(event.target.value);onChange?.(value.value);};
}
const save=()=>{
 planCache=null;
 if(sampleContext)return; // Sample edits stay in memory only.
 try{localStorage.setItem(scopedKey('bloom.study.v1'),JSON.stringify(state))}catch{}
 // Only committed state changes reach the optional account gateway.
 window.BloomCloud?.onLocalSave?.();
};
function scopeMode(e){return e.scopeMode==='all'?'all':e.scopeMode==='unknown'?'unknown':(e.scope||[]).length?'custom':'unknown'}
function scopeKnown(e){return scopeMode(e)!=='unknown'}
function examIncludes(e,t){return e.course===t.course&&(scopeMode(e)==='all'||(scopeMode(e)==='custom'&&(e.scope||[]).includes(t.id)))}
function scopeLabel(e){return scopeMode(e)==='all'?'All course topics':scopeKnown(e)?e.scope.length+' topic'+(e.scope.length===1?'':'s')+' selected':'Exam topics not selected'}
function assessmentKind(e){if(['midterm','final','quiz','other'].includes(e.kind))return e.kind;const n=e.name.toLowerCase();return /\b(uts|mid[ -]?term)\b|ujian tengah/.test(n)?'midterm':/\b(uas|final)\b|ujian akhir/.test(n)?'final':/\b(quiz|kuis)\b/.test(n)?'quiz':'other'}
function topicReviewPaused(t,when=today){if(examFocused(t))return true;if(studyStrategy(course(t.course))==='longterm')return false;const es=state.exams.filter(e=>e.course===t.course);return es.some(e=>validDate(e.date)&&e.date<when&&['midterm','final'].includes(assessmentKind(e))&&examIncludes(e,t))&&!es.some(e=>(!validDate(e.date)||e.date>=when)&&(!scopeKnown(e)||examIncludes(e,t)));}
function suggestScope(e,s=state){if(!validDate(e.date))return {ids:[],reason:'Add an assessment date first.'};const kind=assessmentKind(e),prior=s.exams.filter(x=>x.course===e.course&&x.id!==e.id&&validDate(x.date)&&x.date<e.date&&(kind==='final'?assessmentKind(x)==='midterm':kind==='quiz'?['quiz','midterm','final'].includes(assessmentKind(x)):false)).sort((a,b)=>b.date.localeCompare(a.date))[0];const ts=s.topics.filter(t=>t.course===e.course&&validDate(t.classDate)&&t.classDate<e.date&&(!prior||t.classDate>prior.date));const undated=s.topics.filter(t=>t.course===e.course&&!validDate(t.classDate)).length;return {ids:ts.map(t=>t.id),reason:(prior?'Classes after '+prior.name+' before '+e.name:'Classes before '+e.name)+(kind==='final'?' · Check if cumulative.':'. Verify with your syllabus.')+(undated?' '+undated+' undated topics need manual checking.':'')};}
let mappingCourse=null,mappingDraft=[],mappingBase='',mappingRetention='exam';
function mappingSnapshot(){return JSON.stringify([mappingDraft,mappingRetention])}
function mapDirty(){return mappingSnapshot()!==mappingBase}
function openAssessmentMapping(cid){if(!state.courses.length){notify('Add a course first.');return;}if(page==='mapping'&&mapDirty()&&!confirm(bloomT('Discard unsaved exam topic changes?')))return;mappingCourse=state.courses.some(c=>c.id===cid)?cid:(state.exams.find(e=>!scopeKnown(e))?.course||state.courses[0].id);mappingDraft=state.exams.filter(e=>e.course===mappingCourse).map(e=>({...e,scope:[...(e.scope||[])],scopeMode:scopeMode(e)})).sort((a,b)=>a.date.localeCompare(b.date));mappingRetention=studyStrategy(course(mappingCourse));mappingBase=mappingSnapshot();mobileMappingExam=null;closeModal();setPage('mapping');}
function mapChange(id,mode){let e=mappingDraft.find(e=>e.id===id);if(!e)return;if(mode==='suggest'){let x=suggestScope(e);if(!x.ids.length){notify('No dated topics to suggest. Select topics manually.');return;}e.scope=x.ids;e.scopeMode='custom';e.suggested=true;}else{e.scope=[];e.scopeMode=mode;delete e.suggested;}render();}
function saveMapping(){for(const d of mappingDraft){const e=state.exams.find(x=>x.id===d.id);if(e){e.scope=[...d.scope];e.scopeMode=scopeMode(d);delete d.suggested;}}const c=state.courses.find(c=>c.id===mappingCourse);if(c)setCourseStrategy(c,mappingRetention);mappingBase=mappingSnapshot();save();render();notify('Exam topics saved. Your study plan is updated.');}
function mapping(){const c=course(mappingCourse),ts=state.topics.filter(t=>t.course===mappingCourse),es=mappingDraft,unknown=es.filter(e=>!scopeKnown(e)).length;
$('#view').innerHTML=bloomHTML`<div class="heading"><div><button class="text-btn" data-page="assessments">← Assessments</button><h1>Select exam topics</h1><p>Choose a course and select the topics tested in each exam. A topic can belong to several exams.</p></div></div><section class="panel map-panel"><div class="map-toolbar"><div class="field"><label for="mapCourse">Course</label><select id="mapCourse">${courseOptions(mappingCourse)}</select></div>${es.length?bloomHTML`<button class="btn small" id="mapSuggest">Suggest exam topics</button>`:''}</div>${es.length? bloomHTML`<div class="map-hint"><span class="dot" style="background:${c.color}"></span><div><b>${unknown?unknown+' assessment'+(unknown===1?' needs':'s need')+' topic selection':bloomT('All exam topics selected')}</b><p>Suggestions use class dates. Check your syllabus (BRP) before saving.</p></div></div>${mobileMappingHTML(es,ts)}<div class="map-scroll"><table class="map-table"><thead><tr><th>Topic <small>${ts.length} topics</small></th>${es.map(e=>bloomHTML`<th><b>${esc(bloomT(e.name))}</b><small>${validDate(e.date)?fmt(e.date):bloomT('Date missing')}</small><span class="map-status ${scopeKnown(e)?'known':'pending'}">${e.suggested?'Suggested · '+e.scope.length:scopeLabel(e)}</span>${e.suggested?`<small class="map-reason">${esc(suggestScope(e).reason)}</small>`:''}<div class="map-actions"><button class="text-btn" data-map-suggest="${esc(e.id)}" title="${esc(suggestScope(e).reason)}">Suggest</button><button class="text-btn" data-map-all="${esc(e.id)}">All topics</button><button class="text-btn" data-map-clear="${esc(e.id)}">Clear</button></div></th>`).join('')}</tr></thead><tbody>${ts.map(t=>`<tr><th><b>${esc(bloomT(t.title))}</b><small>${t.classDate?fmt(t.classDate):'No class date'}</small></th>${es.map(e=>bloomHTML`<td><input type="checkbox" aria-label="${esc(t.title+' in '+e.name)}" data-map-exam="${esc(e.id)}" data-map-topic="${esc(t.id)}" ${examIncludes(e,t)?'checked':''}></td>`).join('')}</tr>`).join('')||bloomMarkup('<tr><td colspan="99">No topics yet. Add or import topics in Courses.</td></tr>')}</tbody></table></div><div class="map-footer">${strategyField('mapRetention',mappingRetention)}<button class="btn primary" data-map-save>Save exam topics</button></div>`:bloomMarkup('<div class="empty">No assessments for this course yet. Add a quiz or exam in Assessments first.</div>')}</section>`;
$('#mapCourse').onchange=()=>{const old=mappingCourse;openAssessmentMapping($('#mapCourse').value);if(mappingCourse===old)$('#mapCourse').value=old;};
if($('#mobileExamSelect'))$('#mobileExamSelect').onchange=()=>{mobileMappingExam=$('#mobileExamSelect').value;render();};
bindStrategyField('mapRetention',value=>mappingRetention=value);
if($('#mapSuggest'))$('#mapSuggest').onclick=()=>{let n=0;for(const e of es.filter(x=>!scopeKnown(x))){const x=suggestScope(e);if(x.ids.length){e.scope=x.ids;e.scopeMode='custom';e.suggested=true;n++;}}render();notify(n?n+' exams have suggested topics. Check and save.':'No dated topics to suggest. Select them manually.');};
}
function scopeFields(e,topics){return bloomHTML`<div class="field"><label for="scopeChoice">Which topics will be tested?</label><select id="scopeChoice"><option value="unknown" ${scopeMode(e)==='unknown'?'selected':''}>Choose later</option><option value="custom" ${scopeMode(e)==='custom'?'selected':''}>Select specific topics</option><option value="all" ${scopeMode(e)==='all'?'selected':''}>All course topics</option></select><small>Select the topics tested, or choose them later. Practice is planned 2 days before the exam (D−2), final review 1 day before (D−1). Midterms and finals also get earlier topic study.</small></div><div class="field" id="scopeChecks"><div class="checklist" id="scopeList">${topics.map(t=>`<label><input type="checkbox" value="${esc(t.id)}" ${(e.scope||[]).includes(t.id)?'checked':''}>${esc(bloomT(t.title))}</label>`).join('')||bloomMarkup('<p>No topics yet.</p>')}</div></div>`;}
function initScopeChoice(){const update=()=>{$('#scopeChecks').hidden=$('#scopeChoice').value!=='custom';};$('#scopeChoice').onchange=update;update();}
function readScope(){const mode=$('#scopeChoice').value,scope=mode==='custom'?[...$('#scopeList').querySelectorAll('input:checked')].map(x=>x.value):[];if(mode==='custom'&&!scope.length){notify('Select a topic or choose Choose later.');return null;}return {scope,scopeMode:mode};}

const targetsFor=(t,when=today)=>state.exams.filter(e=>validDate(e.date)&&e.date>=when&&examIncludes(e,t)).sort((a,b)=>a.date.localeCompare(b.date));
const nextExam=(t,when=today)=>targetsFor(t,when)[0];
const examTopics=e=>state.topics.filter(t=>examIncludes(e,t));
const lastSession=t=>state.history.filter(h=>h.topic===t.id).sort((a,b)=>a.date.localeCompare(b.date)).at(-1);
const lastRating=t=>lastSession(t)?.rating;
const independent=t=>['good','easy'].includes(lastRating(t));
const assessmentStats=e=>{const ts=examTopics(e);return {total:ts.length,learned:ts.filter(t=>t.learned).length,reviewed:ts.filter(t=>t.learned&&t.reviews>0).length,independent:ts.filter(t=>t.learned&&independent(t)).length}};
const countdown=(d,when=today)=>{const n=dayDiff(d,when);return n===0?'Today':n===1?'Tomorrow':n<0?Math.abs(n)+' days ago':n+' days left'};
const recentIndependent=(t,e)=>{const h=lastSession(t);return !!(h&&['good','easy'].includes(h.rating)&&h.date>=addDays(e.date,-3)&&h.date<e.date)};
function effectiveDue(t){
 if(!t.due||!t.learned)return t.due;const exam=nextExam(t);if(!exam||recentIndependent(t,exam))return t.due;
 const target=addDays(exam.date,-3),first=addDays(t.learned,1),last=lastSession(t),earliest=last&&addDays(last.date,1)>first?addDays(last.date,1):first,adjusted=target<earliest?earliest:target;
 return adjusted<t.due?adjusted:t.due;
}
function targetStatus(t,e=nextExam(t)){if(!e)return 'No exam date linked';const prep=topicPrepGroup(t,e);if(prep)return 'Topic preparation · '+fmt(prep.date);if(examFocused(t))return 'Exam-focused · Final review '+prepStatusLabel(prepStatus(examPrepItems(e)[1])).toLowerCase();if(!t.learned)return 'Learn this topic first';const n=scheduled(t),h1=examPrepItems(e)[1],status=prepStatus(h1);if(recentIndependent(t,e)&&(!n||n>=e.date))return 'Recent Good / Easy review completed';if(n&&n<e.date)return 'Topic review planned before exam';if(status==='Reserved')return 'Final review scheduled';if(status==='Completed')return 'Final review completed';return 'Needs a review slot before exam'}
function targetLine(t){if(topicReviewPaused(t)&&!examFocused(t))return bloomMarkup('<span class="target-line no-target">Exams passed · reviews paused</span>');const e=nextExam(t);return e?`<button class="target-line" data-goal="${esc(e.id)}"><span class="target-symbol">${uiIcon('goal',14)}</span> ${esc(bloomT(e.name))} · ${fmt(e.date)} · ${countdown(e.date)}</button>`:bloomHTML`<button class="target-line no-target" data-open-mapping="${esc(t.course)}">Select exam topics</button>`}
function targetBlock(t){if(topicReviewPaused(t)&&!examFocused(t))return bloomHTML`<div class="target-block no-goal"><div><b>Reviews paused</b><small>Your linked exams have passed. Study history is saved.</small></div><button class="btn small" data-open-mapping="${esc(t.course)}">Select exam topics</button></div>`;const goals=targetsFor(t),e=goals[0];if(!e)return bloomHTML`<div class="target-block no-goal"><div><span class="target-kicker">TARGET ASSESSMENT</span><b>No upcoming exam linked</b><small>${examFocused(t)?bloomT('Regular reviews are off. Select exam topics to see exam preparation.'):bloomT('Select which exam tests this topic.')}</small></div><button class="btn small" data-open-mapping="${esc(t.course)}">Select exam topics</button></div>`;
return bloomHTML`<div class="target-block"><div class="target-date"><b>${parse(e.date).getDate()}</b><span>${fmt(e.date,{month:'short'})}</span></div><div class="target-main"><span class="target-kicker">NEXT TARGET</span><b>${esc(bloomT(e.name))} · ${esc(course(e.course).code)}</b><small>${countdown(e.date)} · ${targetStatus(t,e)}</small><small>${examPrepDates(e)}</small>${goals.length>1?bloomHTML`<small>Also assessed in ${goals.slice(1).map(x=>esc(x.name)+' · '+fmt(x.date)).join(', ')}</small>`:''}</div><button class="text-btn" data-goal="${esc(e.id)}">View goal →</button></div>`}

// Score eligible reviews; do not alter their ideal SRS dates or intervals.
const priority=(t,day)=>{
 const ideal=effectiveDue(t);
 if(!ideal)return 0;
 const exam=nextExam(t,day),until=exam?dayDiff(exam.date,day):999;
 const overdue=Math.max(0,dayDiff(day,ideal))*8;
 const examUrgency=Math.max(0,30-until)+Math.max(0,15-until)*4+(until<=2?100:0);
 const mastery=Number.isFinite(t.mastery)?Math.max(0,Math.min(3,t.mastery)):0;
 return overdue+examUrgency+(4-mastery)*3;
};
const dueSort=(a,b)=>priority(b,today)-priority(a,today)||effectiveDue(a).localeCompare(effectiveDue(b))||a.id.localeCompare(b.id);
const actualDue=()=>state.topics.filter(t=>t.learned&&t.due&&!topicReviewPaused(t)&&effectiveDue(t)<=today).sort(dueSort);
const completed=d=>state.history.filter(h=>h.date===d);
const completedPrep=d=>state.prepHistory.filter(h=>h.date===d);
const extraSessionsFor=d=>(state.extraSessions||[]).filter(x=>x.date===d);
const completedExtra=d=>extraSessionsFor(d).filter(x=>x.done);
const extraCourse=e=>state.courses.find(c=>c.id===e.course)||{code:'General study',color:'#78628f',pale:'#eee7f4'};
// Blocks always constrain the plan. The time budget is an optional second constraint.
const validBudget=n=>Number.isInteger(n)&&n>=10&&n<=600;
function normalizeStudyLimits(s){
 s.dailyTopicLimit=Number.isInteger(s.dailyTopicLimit)&&s.dailyTopicLimit>=1?Math.min(10,s.dailyTopicLimit):2;
 s.dailyLimit=validBudget(s.dailyLimit)?s.dailyLimit:90;
 if(typeof s.timeBudgetEnabled!=='boolean')s.timeBudgetEnabled=true;
 if(!s.dayOverrides||typeof s.dayOverrides!=='object'||Array.isArray(s.dayOverrides))s.dayOverrides={};
 for(const [day,o] of Object.entries(s.dayOverrides)){
  if(!o||typeof o!=='object'||Array.isArray(o)){delete s.dayOverrides[day];continue;}
  if(typeof o.timeBudgetEnabled!=='boolean')o.timeBudgetEnabled=true;
  o.slots=Number.isInteger(o.slots)&&o.slots>=1?Math.min(10,o.slots):s.dailyTopicLimit;
  o.minutes=validBudget(o.minutes)?o.minutes:s.dailyLimit;
 }
 return s;
}
function studyLimits(s,d){
 const o=s.dayOverrides?.[d],enabled=o?.timeBudgetEnabled??(o?true:s.timeBudgetEnabled!==false);
 const storedMinutes=validBudget(o?.minutes)?o.minutes:validBudget(s.dailyLimit)?s.dailyLimit:90;
 return {slots:o?.slots??s.dailyTopicLimit,timeBudgetEnabled:enabled,storedMinutes,minutes:enabled?storedMinutes:Infinity};
}
const dayLimits=d=>studyLimits(state,d);
const capacityText=(slots,minutes)=>Math.max(0,slots)+' free block'+(slots===1?'':'s')+(Number.isFinite(minutes)?' · '+Math.max(0,minutes)+' min available':' · No time limit');
const usedSlots=d=>completed(d).length+completedPrep(d).length+completedExtra(d).length;
const usedMinutes=d=>completed(d).reduce((n,h)=>n+h.minutes,0)+completedPrep(d).reduce((n,h)=>n+h.minutes,0)+completedExtra(d).reduce((n,h)=>n+h.minutes,0);
const prepKey=(e,stage,day)=>e.id+'|'+stage+'|'+day;
const prepDone=k=>state.prepHistory.some(h=>h.keys.includes(k));
function examPrepItems(e){return [{key:prepKey(e,'study',addDays(e.date,-2)),stage:'study',date:addDays(e.date,-2),minutes:state.prepStudyMinutes,exam:e},{key:prepKey(e,'review',addDays(e.date,-1)),stage:'review',date:addDays(e.date,-1),minutes:state.prepReviewMinutes,exam:e}]}
function prepGroups(day){
 const pending=state.exams.filter(e=>validDate(e.date)).flatMap(examPrepItems).filter(x=>x.date===day&&!prepDone(x.key));
 const map=new Map();for(const x of pending){const cid=x.exam.course;if(!map.has(cid))map.set(cid,{course:cid,date:day,items:[],minutes:0});const g=map.get(cid);g.items.push(x);g.minutes+=x.minutes}
 return [...map.values()].sort((a,b)=>Math.min(...a.items.map(x=>dayDiff(x.exam.date,day)))-Math.min(...b.items.map(x=>dayDiff(x.exam.date,day)))||a.course.localeCompare(b.course));
}
function fixedPrepPlanFor(day){
 let {slots,minutes}=dayLimits(day);slots=Math.max(0,slots-usedSlots(day));minutes=Math.max(0,minutes-usedMinutes(day));
 const groups=prepGroups(day),booked=[],conflicts=[],extras=[],extraConflicts=[],pendingExtra=extraSessionsFor(day).filter(x=>!x.done);
 if(day<today)return {booked,conflicts,missed:groups,extras,extraConflicts,extraMissed:pendingExtra,slots:0,minutes:0};
 for(const g of groups){if(slots>=1&&minutes>=g.minutes){booked.push({...g,status:'booked'});slots--;minutes-=g.minutes}else conflicts.push({...g,status:'conflict'})}
 // Do not fill leftover time with ordinary reviews when mandatory sessions do not fit.
 if(conflicts.length){slots=0;minutes=0}
 for(const x of pendingExtra){if(slots>=1&&minutes>=x.minutes){extras.push(x);slots--;minutes-=x.minutes;}else extraConflicts.push(x);}
 return {booked,conflicts,missed:[],extras,extraConflicts,extraMissed:[],slots,minutes};
}
// Major exam topic preparation is a separate layer; D−2/D−1 stay fixed.
const majorExam=e=>['midterm','final'].includes(assessmentKind(e));
const prepDays=e=>Number.isInteger(e.prepDays)&&e.prepDays>=3&&e.prepDays<=60?e.prepDays:14;
const prepTopicsPerBlock=e=>Number.isInteger(e.prepTopicsPerBlock)&&e.prepTopicsPerBlock>=1&&e.prepTopicsPerBlock<=3?e.prepTopicsPerBlock:2;
const prepStart=e=>addDays(e.date,-prepDays(e));
const prepEnd=e=>addDays(e.date,-3);
// Prefer completion by D−7 for the default 14-day preparation period.
// For custom periods, reserve roughly the latter half as a buffer, until D−3.
const prepPreferredEnd=e=>addDays(e.date,-Math.max(3,Math.ceil(prepDays(e)/2)));
const groupId=g=>g.id||g.course;
const groupScope=g=>[...new Map(g.items.flatMap(x=>x.stage==='distributed'?examTopics(x.exam).filter(t=>x.topicIds.includes(t.id)):examTopics(x.exam)).map(t=>[t.id,t])).values()];
// Translate internal scheduling states only at the presentation boundary.
const prepStatusLabel=status=>status==='Reserved'?'Scheduled':status==='Conflict'?'Over study limit':status;
const majorPrepStatusLabel=status=>({
 'Map topics first':'Select exam topics',
 'Insufficient capacity':'Not enough study time',
 'Outside planning window':'Beyond planning window',
 'Preparation window ended':'Preparation period ended'
}[status]||status);
const prepStageLabel=stage=>bloomT(stage==='distributed'?'Topic prep':stage==='study'?'Practice (D−2)':'Final review (D−1)');
const examPrepDates=e=>'Practice: '+fmt(addDays(e.date,-2))+' · Final review: '+fmt(addDays(e.date,-1));
const groupLabel=g=>g.items.map(x=>prepStageLabel(x.stage)+' · '+x.exam.name).join(' / ');
const prepStatus=x=>prepDone(x.key)?'Completed':x.date<today?'Missed':fixedPrepPlanFor(x.date).booked.some(g=>g.items.some(i=>i.key===x.key))?'Reserved':'Conflict';
function coveredExamTopics(e){
 const start=prepStart(e),end=today<e.date?today:e.date,covered=new Set();
 for(const t of examTopics(e)){
  const latest=state.history.filter(h=>h.topic===t.id&&h.date>=start&&h.date<=end).sort((a,b)=>a.date.localeCompare(b.date)).at(-1);
  if(latest&&['good','easy'].includes(latest.rating))covered.add(t.id);
  if(state.prepHistory.some(h=>h.date>=start&&h.date<=end&&h.keys.some(k=>k.split('|')[0]===e.id)&&h.covered.includes(t.id)))covered.add(t.id);
 }
 return covered;
}
function buildDistributedPlan(pending,pins){
 const byDate={},byExam={},capacity=new Map(),horizon=addDays(today,365);
 const room=day=>{
  if(!capacity.has(day)){
   const p=fixedPrepPlanFor(day);
   const r={slots:p.slots,minutes:p.minutes,topics:new Set()};
   // Honor feasible explicit review dates before placing flexible preparation.
   for(const t of pending.filter(t=>pins.get(t.id)===day).sort((a,b)=>priority(b,day)-priority(a,day)||a.id.localeCompare(b.id))){
    if(r.slots&&r.minutes>=t.minutes){r.slots--;r.minutes-=t.minutes;r.topics.add(t.id);}
   }
   capacity.set(day,r);
  }
  return capacity.get(day);
 };
 const exams=state.exams.filter(e=>validDate(e.date)&&majorExam(e)).sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
 for(const e of exams){
  const topics=examTopics(e),covered=coveredExamTopics(e),start=prepStart(e),end=prepEnd(e),first=start>today?start:today;
  // Unintroduced material first, then weaker topics; preserve course order for ties.
  const todo=topics.filter(t=>!covered.has(t.id)).sort((a,b)=>Number(!!a.learned)-Number(!!b.learned)||(a.mastery||0)-(b.mastery||0));
  const max=prepTopicsPerBlock(e),groups=[],missing=[];
  const preferredEnd=prepPreferredEnd(e);
  const info=byExam[e.id]={start,end,preferredEnd,total:topics.length,covered:[...covered],groups,missing,status:'Plan fits'};
  if(e.date<today){info.status='Assessment passed';continue;}
  if(!scopeKnown(e)||!topics.length){info.status='Map topics first';continue;}
  if(!todo.length){info.status='All topics covered';continue;}
  if(first>horizon){info.status='Outside planning window';continue;}
  if(first>end){missing.push(...todo.map(t=>t.id));info.status='Preparation window ended';continue;}
  const last=end<horizon?end:horizon,days=Array.from({length:dayDiff(last,first)+1},(_,i)=>addDays(first,i));
  const earlyDays=days.filter(d=>d<=preferredEnd),bufferDays=days.filter(d=>d>preferredEnd);
  const estimated=Math.ceil(todo.length/max);
  let index=0;
  while(todo.length){
   // Spread the initial batches over the earlier window, not up to D−3.
   const preferred=estimated===1?0:Math.round(Math.min(index,estimated-1)*Math.max(0,earlyDays.length-1)/(estimated-1));
   const alreadyUsed=(a,b)=>Number(groups.some(g=>g.date===a))-Number(groups.some(g=>g.date===b));
   const earlyOrder=[...earlyDays].sort((a,b)=>alreadyUsed(a,b)||Math.abs(dayDiff(a,earlyDays[preferred]))-Math.abs(dayDiff(b,earlyDays[preferred]))||a.localeCompare(b));
   // Only use the buffer if the next topic cannot fit in the early window.
   // Split a batch before spilling over; the earliest available buffer day wins.
   let chosen=null;
   for(const ordered of [earlyOrder,bufferDays]){
    for(let n=Math.min(max,todo.length);n>=1&&!chosen;n--){
     const batch=todo.slice(0,n),minutes=batch.reduce((sum,t)=>sum+t.minutes,0);
     const day=ordered.find(d=>{const r=room(d);return r.slots>0&&r.minutes>=minutes&&batch.every(t=>!r.topics.has(t.id)&&!completed(d).some(h=>h.topic===t.id)&&!completedPrep(d).some(h=>h.covered.includes(t.id)));});
     if(day)chosen={day,batch,minutes};
    }
    if(chosen)break;
   }
   if(!chosen){missing.push(todo.shift().id);continue;}
   const {day,batch,minutes}=chosen,topicIds=batch.map(t=>t.id),r=room(day);
   const key=prepKey(e,'distributed',day)+'|'+topicIds.map(encodeURIComponent).join(',');
   const g={id:key,course:e.course,date:day,status:'booked',minutes,items:[{key,stage:'distributed',date:day,minutes,exam:e,topicIds}]};
   (byDate[day]??=[]).push(g);groups.push(g);
   r.slots--;r.minutes-=minutes;topicIds.forEach(id=>r.topics.add(id));todo.splice(0,batch.length);index++;
  }
  groups.sort((a,b)=>a.date.localeCompare(b.date));
  if(missing.length)info.status='Insufficient capacity';
 }
 return {byDate,byExam};
}
function prepPlanFor(day,distribution=plan().distribution){
 const p=fixedPrepPlanFor(day),groups=distribution.byDate[day]||[];
 return {...p,booked:[...p.booked,...groups],slots:p.slots-groups.length,minutes:p.minutes-groups.reduce((n,g)=>n+g.minutes,0)};
}
const distributedScheduled=(t,day,distribution=plan().distribution)=>(distribution.byDate[day]||[]).some(g=>g.items[0].topicIds.includes(t.id));
const distributedCompleted=(t,day)=>completedPrep(day).some(h=>h.stage==='distributed'&&h.covered.includes(t.id));
const majorPreparation=e=>plan().distribution.byExam[e.id];
const topicPrepGroup=(t,e)=>majorExam(e)?majorPreparation(e)?.groups.find(g=>g.items[0].topicIds.includes(t.id)):null;

// Keep the original due date for spaced repetition; allocate a separate actionable date.
// Recomputed each time the app opens or data changes. Missed reviews cannot stay on a past date.
// Manual scheduling is a preference for the next review, not a change to its SRS due date.
function earliestReview(t){const first=addDays(t.learned,1),last=lastSession(t),after=last?addDays(last.date,1):first;return after>first?after:first;}
function manualDateReason(t,day){
 if(!t||!t.learned||!t.due)return 'Only learned topics with a pending review can be moved.';
 if(examFocused(t))return 'This course uses Exam-focused. Add an extra study session instead.';
 if(topicReviewPaused(t))return 'This topic is paused because its mapped exams have finished.';
 if(!validDate(day))return 'Choose a valid date.';
 if(day<today)return 'Reviews cannot be scheduled in the past.';
 if(day>addDays(today,90))return 'Choose a date within the 90-day planning window.';
 if(day<earliestReview(t))return 'Choose at least one day after learning or your last completed review.';
 if(completed(day).some(h=>h.topic===t.id))return 'This topic was already reviewed on that date.';
 const exam=nextExam(t);if(exam&&day>=exam.date&&!recentIndependent(t,exam))return 'Choose a date before '+exam.name+' ('+fmt(exam.date)+').';
 return '';
}
function validManualDate(t){return t.manualDate&&!manualDateReason(t,t.manualDate)?t.manualDate:null;}
function buildPlan(){
 const pending=state.topics.filter(t=>t.learned&&t.due&&!topicReviewPaused(t)),remaining=new Set(pending.map(t=>t.id)),byDate={},dateById={},unplaced=[];
 const pins=new Map(pending.map(t=>[t.id,validManualDate(t)]));
 const distribution=buildDistributedPlan(pending,pins);
 for(let i=0;i<91&&remaining.size;i++){
  const day=addDays(today,i),prep=prepPlanFor(day,distribution);let capacity=prep.minutes,slots=prep.slots;
  byDate[day]=[];
  const order=(a,b)=>priority(b,day)-priority(a,day)||effectiveDue(a).localeCompare(effectiveDue(b))||a.id.localeCompare(b.id);
  const allocate=t=>{if(slots>0&&t.minutes<=capacity&&!distributedScheduled(t,day,distribution)&&!distributedCompleted(t,day)){capacity-=t.minutes;slots--;remaining.delete(t.id);dateById[t.id]=day;byDate[day].push(t);}};
  // Required D−2/D−1 blocks have already reserved capacity. Respect an exact manual date when it still fits.
  pending.filter(t=>remaining.has(t.id)&&pins.get(t.id)===day).sort(order).forEach(allocate);
  const eligible=pending.filter(t=>remaining.has(t.id)&&(pins.get(t.id)?pins.get(t.id)<=day:effectiveDue(t)<=day&&(!t.notBefore||t.notBefore<=day))&&!completed(day).some(h=>h.topic===t.id)).sort(order);
  eligible.forEach(allocate);
 }
 for(const t of pending)if(remaining.has(t.id)&&(pins.get(t.id)||effectiveDue(t))<=addDays(today,90))unplaced.push(t);
 return {byDate,dateById,unplaced,distribution};
}
const plan=()=>planCache||(planCache=buildPlan());
const scheduled=t=>plan().dateById[t.id]||null;
const forDate=d=>plan().byDate[d]||[];
const events=d=>{let ts=forDate(d).map(t=>({id:t.id,course:t.course,title:t.title,type:'review'}));let es=state.exams.filter(e=>e.date===d).map(e=>({course:e.course,title:e.name,type:'exam'}));let hs=completed(d).map(h=>state.topics.find(t=>t.id===h.topic)).filter(Boolean).map(t=>({course:t.course,title:t.title,type:'done'}));const pp=prepPlanFor(d);let prep=[...pp.booked,...pp.conflicts,...pp.missed].map(g=>({course:g.course,title:groupLabel(g),type:g.status==='conflict'?'conflict':d<today?'missed':'prep'}));let ph=completedPrep(d).map(h=>({course:h.course,title:h.label,type:'done'}));const cls=state.topics.filter(t=>t.classDate===d).map(t=>({course:t.course,title:'Class: '+t.title,type:'class'}));const extra=extraSessionsFor(d).map(x=>({id:x.id,course:x.course,title:x.title,type:x.done?'extra-done':d<today?'extra-missed':pp.extraConflicts.some(z=>z.id===x.id)?'extra-conflict':'extra'}));const dl=deadlinesOn(d).map(x=>({id:x.id,course:x.course,title:x.title,type:"deadline",deadline:x}));return [...es,...dl,...prep,...extra,...ts,...cls,...ph,...hs]};

const validDate=x=>/^\d{4}-\d{2}-\d{2}$/.test(x||'')&&Number.isFinite(parse(x).getTime())&&dateKey(parse(x))===x;
const calendarTopics=[
 ['md','Modular Arithmetic',25,0,2],['ppsi','Information Systems',15,0,1],['ddp','Basic OOP',30,0,1],['ddp','Inheritance',30,1,0],['alin','Aljabar Matriks',25,1,2],['ddak','Boolean Algebra',20,2,1],['md','Graph Theory',25,2,0],['ppsi','Data Management',15,3,1]
];
const courseDefs=makeSeed().courses.map(c=>({...c,reviewRetention:'longterm'}));
function demoState(kind,opts={}){
 const base={courses:courseDefs,topics:[],exams:[],history:[],prepHistory:[],extraSessions:[],deadlines:[],dayOverrides:{},prepStudyMinutes:45,prepReviewMinutes:30,dailyLimit:opts.budget||90,timeBudgetEnabled:!!opts.budget,dailyTopicLimit:opts.slots||2};
 if(kind==='exam'){
  const titles=['Basic OOP','Inheritance','Concurrency','Arrays','Unit testing','Recursion','Polymorphism','Interfaces','Exceptions','Generics'];
  base.topics=titles.map((title,i)=>({id:'t'+i,course:'ddp',title,minutes:20,mode:'code',learned:null,due:null,interval:1,mastery:0,reviews:0}));
  base.exams=[{id:'e',course:'ddp',name:'Midterm exam',kind:'midterm',date:addDays(today,opts.days||14),scopeMode:'custom',scope:opts.scope||base.topics.slice(0,opts.count||6).map(t=>t.id),prepDays:14,prepTopicsPerBlock:2}];
 }else{
  base.topics=calendarTopics.map(([course,title,minutes,offset,mastery],i)=>({id:'t'+i,course,title,minutes,learned:addDays(today,-5),due:addDays(today,offset),interval:3,mastery,reviews:1,manualDate:opts.pins?.['t'+i]||null}));
  base.exams=[{id:'e',course:'md',name:'Quiz 1',kind:'quiz',date:addDays(today,5),scopeMode:'custom',scope:['t0','t6']}];
 }
 return base;
}
function run(kind,opts={}){
 state=demoState(kind,opts);planCache=null;
 const p=buildPlan();
 const days=Array.from({length:kind==='exam'?15:6},(_,i)=>{const day=addDays(today,i),prep=prepPlanFor(day,p.distribution);return {day,tasks:p.byDate[day]||[],prep:prep.booked,conflicts:prep.conflicts,exams:state.exams.filter(e=>e.date===day)};});
 return {today,days,topics:state.topics,exams:state.exams,groups:p.distribution.byExam.e,scheduled:p.dateById,unplaced:p.unplaced};
}
return {run,addDays,fmt,today,studyStrategies};
})();

const gradeMath=(items,target,cap=100)=>{
 const total=items.reduce((a,g)=>a+(Number.isFinite(g.weight)?g.weight:0),0),valid=items.length>0&&Math.abs(total-100)<.005&&items.every(g=>Number.isFinite(g.weight)&&g.weight>=0&&g.weight<=100&&(g.score===null||Number.isFinite(g.score)&&g.score>=0));
 const graded=items.filter(g=>Number.isFinite(g.score)&&g.score>=0),ungraded=items.filter(g=>g.score===null),earned=graded.reduce((a,g)=>a+g.weight*g.score/100,0),judged=graded.reduce((a,g)=>a+g.weight,0),remaining=ungraded.reduce((a,g)=>a+g.weight,0),needed=valid&&remaining>0&&Number.isFinite(target)?(target-earned)*100/remaining:null;
 const scenario=valid?earned+ungraded.reduce((a,g)=>a+(Number.isFinite(g.whatIf)?g.whatIf:0)*g.weight/100,0):null;
 const scenarioComplete=valid&&ungraded.every(g=>Number.isFinite(g.whatIf)||g.weight===0);
 return {total,valid,earned,judged,remaining,average:judged?earned*100/judged:null,needed,scenario,scenarioComplete,possible:valid?earned+remaining*cap/100:null,status:!items.length?'Add grading components':!valid?'Check weights (must total 100%)':!Number.isFinite(target)?'Set a target':remaining===0?(earned>=target?'Target achieved':'Final score below target'):needed<=0?'Target secured':needed>cap?'Not reachable at the max future score':'Target is reachable'};
};

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const dateLabel=d=>engine.fmt(d,{month:'short',day:'numeric'});
const dayName=d=>engine.fmt(d,{weekday:'short'});
const courseCode={md:'MD2',ppsi:'PPSI',ddp:'DDP2',alin:'ALIN',ddak:'DDAK'};
const courseClass={md:'pink-task',ppsi:'green-task',ddp:'purple-task',alin:'gold-task',ddak:'blue-task'};
function pulse(el){if(!el||reduced())return;el.classList.remove('value-pulse');void el.offsetWidth;el.classList.add('value-pulse')}

/* Assessment and exam-preparation planner. All topic assignments come from
   Bloom's preparation engine, not from a hard-coded timeline. */
let examScope=['t0','t1','t2','t3','t4','t5'],examData=null,examSelected=null,examDaysData=[];
function describeExamDay(d){
 const diff=Number(d.offset),date=d.day,prep=d.groups;
 if(diff===0)return {cls:'exam',short:'Exam',title:'Midterm exam',desc:'The target assessment date.',minutes:null};
 if(diff===-2)return {cls:'fixed',short:'Practice',title:'Practice (D−2)',desc:'Solve practice questions, revisit weak topics and simulate exam conditions.',minutes:45};
 if(diff===-1)return {cls:'fixed',short:'Final review',title:'Final review (D−1)',desc:'Revisit key concepts, formulas and mistakes before the assessment.',minutes:30};
 if(prep.length){const n=prep.reduce((sum,g)=>sum+g.items[0].topicIds.length,0);return {cls:'prep',short:n===1?bloomText`${n} topic`:bloomText`${n} topics`,title:'Topic preparation',desc:prep.flatMap(g=>g.items[0].topicIds).map(id=>examData.topics.find(t=>t.id===id)?.title||id).join(' · '),minutes:n*20}}
 if(date<examData.today)return {cls:'past',short:'Past',title:'Past preparation day',desc:'Bloom cannot move preparation into the past.',minutes:null};
 if(diff>=-7)return {cls:'buffer',short:'Buffer',title:'Buffer day',desc:'A free day in the preparation window. Bloom may use it if other preparation blocks do not fit.',minutes:null};
 return {cls:'',short:'Open',title:'Available preparation day',desc:'No topic preparation is scheduled for this day.',minutes:null};
}
function showExamDay(d,animate=true){
 examSelected=d.day;const p=describeExamDay(d);
 $('examDayTitle').textContent=bloomT(p.title)+' · '+dateLabel(d.day);
 $('examDayDetail').textContent=bloomT(p.desc);
 $('examDayTime').textContent=p.minutes==null?(p.cls==='exam'?bloomT('Assessment'):bloomT('No block')):p.minutes+' min';
 $('examDayTime').className='tag '+(p.cls==='fixed'?'gold':p.cls==='exam'?'pink':p.cls==='prep'?'':'muted-tag');
 all('[data-exam-day]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.examDay===examSelected)));
 if(animate)pulse($('examDayCard'));
}
function renderExam(animate=false){
 const days=+$('examDays').value,slots=+$('examSlots').value;
 examData=engine.run('exam',{scope:examScope,days,slots});const g=examData.groups,exam=examData.exams[0],count=examScope.length;
 const placed=g.groups.reduce((n,x)=>n+x.items[0].topicIds.length,0);
 $('examDate').textContent=engine.fmt(exam.date,{day:'numeric'});$('examMonth').textContent=engine.fmt(exam.date,{month:'short'});
 $('examCountdown').textContent=count===1?bloomText`${days} days left · ${count} tested topic`:bloomText`${days} days left · ${count} tested topics`;
 $('examStatus').textContent=g.missing.length?bloomT('Needs more time'):g.status;$('examStatus').className='tag '+(g.missing.length?'gold':'');
 $('examCoverageText').textContent=bloomText`${placed}/${count} topics scheduled`;$('examCoverageBar').style.width=(count?100*placed/count:0)+'%';
 $('examScopeCount').textContent=bloomText`${count} selected`;$('examScopeList').innerHTML=examData.topics.map(t=>'<label class="scope-check"><input type="checkbox" data-scope="'+t.id+'" '+(examScope.includes(t.id)?'checked':'')+'><span>'+esc(bloomT(t.title))+'</span></label>').join('');
 all('[data-scope]').forEach(b=>b.onchange=()=>{const old=examScope.slice();examScope=b.checked?[...examScope,b.dataset.scope]:examScope.filter(id=>id!==b.dataset.scope);if(!examScope.length){examScope=old;b.checked=true;return}$('examTopics').value='custom';examSelected=null;renderExam(true)});
 examDaysData=Array.from({length:15},(_,i)=>{const offset=i-14,day=engine.addDays(exam.date,offset);return {day,offset,groups:g.groups.filter(x=>x.date===day)}});
 $('examTimeline').innerHTML=examDaysData.map(d=>{const p=describeExamDay(d),offset=(globalThis.BloomI18n?.lang==='id'?'H':'D')+(d.offset<0?'−'+Math.abs(d.offset):'');return '<button type="button" class="exam-day '+p.cls+'" data-exam-day="'+d.day+'" title="'+esc(dateLabel(d.day)+' · '+bloomT(p.title))+'" aria-pressed="false"><span>'+offset+'</span><b>'+dateLabel(d.day)+'</b><span>'+esc(bloomT(p.short))+'</span></button>'}).join('');
 all('[data-exam-day]').forEach(b=>b.onclick=()=>showExamDay(examDaysData.find(d=>d.day===b.dataset.examDay)));
 showExamDay(examDaysData.find(d=>d.day===examSelected)||examDaysData.find(d=>d.groups.length)||examDaysData.find(d=>d.offset===-2),false);
 const planned=g.groups.map(group=>{const n=group.items[0].topicIds.length;return '<div class="prep-list-row"><span class="prep-date">'+dateLabel(group.date)+bloomMarkup('</span><div><b>Topic prep · ')+n+' topic'+(n===1?'':'s')+'</b><small>'+group.items[0].topicIds.map(id=>esc(examData.topics.find(t=>t.id===id).title)).join(' + ')+'</small></div><span class="prep-minutes">'+n*20+' min</span></div>'});
 const fixed=[[-2,'Practice (D−2)',45],[-1,'Final review (D−1)',30]].map(([offset,label,min])=>'<div class="prep-list-row required"><span class="prep-date">'+dateLabel(engine.addDays(exam.date,offset))+'</span><div><b>'+bloomT(label)+bloomMarkup('</b><small>Required · fixed before exam</small></div><span class="prep-minutes">')+min+' min</span></div>');
 $('examGroups').innerHTML=[...planned,...fixed].join('');
 $('examSummary').textContent=g.missing.length?(g.missing.length===1?bloomText`${g.missing.length} topic needs more preparation time. Increase the daily limit, narrow the scope or move the exam further away.`:bloomText`${g.missing.length} topics need more preparation time. Increase the daily limit, narrow the scope or move the exam further away.`):(g.groups.length===1?bloomText`${placed} topics fit across ${g.groups.length} preparation block. Required practice and final review stay on D−2 and D−1.`:bloomText`${placed} topics fit across ${g.groups.length} preparation blocks. Required practice and final review stay on D−2 and D−1.`);
 $('examSummary').className='plan-message '+(g.missing.length?'warning':'success');
 if(animate){pulse($('examGoal'));pulse($('examTimeline'))}
}
$('examTopics').onchange=()=>{if($('examTopics').value==='custom'){ $('examScopeDetails').open=true;return }examScope=Array.from({length:+$('examTopics').value},(_,i)=>'t'+i);examSelected=null;renderExam(true)};
$('examDays').onchange=$('examSlots').onchange=()=>{examSelected=null;renderExam(true)};
$('examReset').onclick=()=>{examScope=['t0','t1','t2','t3','t4','t5'];$('examTopics').value='6';$('examDays').value='14';$('examSlots').value='2';$('examScopeDetails').open=false;examSelected=null;renderExam(true)};

/* Calendar demo: original six-day focused view, with R11's course colors and
   capacity checks. Actual sample planner decides where reviews can be placed. */
let pins={},moving=null,calData;
const calOpts=()=>({slots:+$('calSlots').value,budget:+$('calBudget').value,pins});
function renderCalendar(message,animate=false){
 calData=engine.run('calendar',calOpts());
 $('calRange').textContent=dateLabel(calData.today)+' – '+dateLabel(engine.addDays(calData.today,5));
 const placed=calData.days.reduce((n,d)=>n+d.tasks.length,0),conflicts=calData.days.reduce((n,d)=>n+d.conflicts.length,0);
 $('calSummary').textContent=bloomText`${placed} / ${calData.topics.length} reviews planned`;
 $('calMeter').style.width=(placed/calData.topics.length*100)+'%';
 $('calGrid').innerHTML=calData.days.map(d=>{
 const booked=d.tasks.length+d.prep.length,full=booked>=+$('calSlots').value;
 const remaining=d.tasks.reduce((n,t)=>n+t.minutes,0)+d.prep.reduce((n,p)=>n+p.items.reduce((sum,item)=>sum+(item.stage==='study'?45:item.stage==='review'?30:0),0),0);
 const contents=[...d.exams.map(e=>'<div class="cal-task exam-task"><b>⚑ '+esc(bloomT(e.name))+bloomMarkup('</b><small>Assessment</small></div>')),...d.prep.map(p=>'<div class="cal-task fixed"><b>'+ bloomT(p.items[0].stage==='study'?'Practice':'Final review')+'</b><small>'+bloomT(p.items[0].stage==='study'?'D−2 · 45 min':'D−1 · 30 min')+'</small></div>'),...d.conflicts.map(p=>'<div class="cal-task fixed conflict"><b>⚠ '+bloomT(p.items[0].stage==='study'?'Practice':'Final review')+bloomMarkup('</b><small>Over daily limit</small></div>')),...d.tasks.map(t=>'<button class="cal-task '+(courseClass[t.course]||'')+'" data-move="'+t.id+'" title="Move '+esc(bloomT(t.title))+'"><b>'+esc(courseCode[t.course]||'')+' · '+esc(bloomT(t.title))+'</b><small>'+t.minutes+' min · Review</small></button>')].join('');
 return '<div class="cal-cell '+(d.day===calData.today?'cal-today':'')+'"><div class="date"><span>'+dayName(d.day)+' '+engine.fmt(d.day,{day:'numeric'})+'</span><span class="capacity-badge '+(full?'full':'')+'">'+booked+'/'+$('calSlots').value+'</span></div>'+(contents||bloomMarkup('<span class="cal-empty">No blocks planned</span>'))+'<div class="cal-day-minutes">'+bloomText`${remaining} min planned`+'</div></div>'
 }).join('');
 all('[data-move]').forEach(b=>b.onclick=()=>{moving=b.dataset.move;const topic=calData.topics.find(t=>t.id===moving);$('moveTitle').textContent=bloomText`Move ${topic.title}`;$('moveDay').innerHTML=calData.days.map(d=>'<option value="'+d.day+'" '+(d.day===calData.scheduled[moving]?'selected':'')+'>'+dayName(d.day)+' '+dateLabel(d.day)+'</option>').join('');$('calMove').classList.add('open');pulse($('calMove'));$('moveDay').focus()});
 $('calStatus').textContent=message||bloomText`${placed} of ${calData.topics.length} regular reviews fit in these six days.`+' '+(conflicts?bloomText`Required prep exceeds the limit on ${conflicts} day(s).`:bloomT('Click a review to move it.'));
 if(animate)pulse($('calGrid'));
}
function closeMove(){moving=null;$('calMove').classList.remove('open')}
$('moveCancel').onclick=closeMove;
$('moveApply').onclick=()=>{if(!moving)return;const day=$('moveDay').value,trial={...pins,[moving]:day},result=engine.run('calendar',{...calOpts(),pins:trial});if(result.scheduled[moving]!==day){$('calStatus').textContent=bloomT(bloomT('That date does not fit the current plan. Choose another day or increase capacity.'));pulse($('calMove'));return}const topic=calData.topics.find(t=>t.id===moving);pins=trial;closeMove();renderCalendar(bloomText`${topic.title} moved to ${dateLabel(day)}. Its ideal review interval is unchanged.`,true)};
$('calSlots').onchange=$('calBudget').onchange=()=>{closeMove();renderCalendar(null,true)};
$('calReset').onclick=()=>{pins={};$('calSlots').value='2';$('calBudget').value='0';closeMove();renderCalendar(null,true)};

/* Grade calculator: retain the original inputs and what-if controls. */
function updateGrades(animate=false){
 const get=id=>{const x=$(id).value;if(x==='')return null;return Math.max(0,Math.min(100,Number(x)))};
 const target=+$('gradeTarget').value,final=+$('gradeScenario').value;
 const m=gradeMath([{weight:20,score:get('gradeAssignment'),whatIf:null},{weight:20,score:get('gradeQuiz'),whatIf:null},{weight:30,score:get('gradeMidterm'),whatIf:null},{weight:30,score:null,whatIf:final}],target,100);
 $('gradeTargetValue').textContent=target;$('gradeScenarioValue').textContent=final;$('gradeNeeded').textContent=m.needed==null?'—':Math.max(0,m.needed).toFixed(1);$('gradeProjected').textContent=m.scenarioComplete?m.scenario.toFixed(1):'—';$('gradeStatus').textContent=bloomT(m.status);
 $('gradeDetails').textContent=bloomText`${m.judged}% of course graded · ${m.remaining}% still ungraded.`+' '+bloomT(!m.scenarioComplete?'Complete the other missing scores to see a full projection.':'What-if scores are not saved as actual grades.');
 $('gradeCoverage').style.width=m.judged+'%';$('gradeCoverageText').textContent=bloomText`${m.judged}% confirmed`;
 $('gradeProjectionState').textContent=m.scenarioComplete?(m.scenario>=target?bloomT('Meets target in this scenario'):bloomT('Below target in this scenario')):bloomT('Incomplete projection');
 $('gradeProjectionState').className='tag '+(m.scenarioComplete&&m.scenario>=target?'':'gold');
 if(animate){pulse($('gradeNeeded'));pulse($('gradeProjected'))}
}
['gradeAssignment','gradeQuiz','gradeMidterm','gradeTarget','gradeScenario'].forEach(id=>$(id).oninput=()=>updateGrades(true));
['gradeAssignment','gradeQuiz','gradeMidterm'].forEach(id=>$(id).onchange=()=>{if($(id).value!=='')$(id).value=Math.max(0,Math.min(100,Number($(id).value)));updateGrades(true)});
$('gradeReset').onclick=()=>{[['gradeAssignment',90],['gradeQuiz',80],['gradeMidterm',82],['gradeTarget',85],['gradeScenario',90]].forEach(([id,v])=>$(id).value=v);updateGrades(true)};
renderExam();renderCalendar();updateGrades();

// Only show the unobtrusive scroll control after the user leaves the hero.
(function initLandingBackTop(){
 const button=$('landingBackTop');if(!button)return;
 const sync=()=>{button.hidden=(window.scrollY||0)<Math.min(600,Math.max(280,(window.innerHeight||600)*.6));};
 button.onclick=()=>{
  $('top')?.focus({preventScroll:true});
  window.scrollTo({top:0,behavior:reduced()?'instant':'smooth'});
 };
 window.addEventListener('scroll',sync,{passive:true});
 window.addEventListener('resize',sync);
 window.addEventListener('pageshow',sync);
 sync();
})();

// Mark interactive feature previews, not passive scrolling or automatic rendering.
if(typeof document!=='undefined')for(const eventName of ['click','change'])document.addEventListener(eventName,event=>{
 const control=event.target.closest?.(eventName==='click'?'button':'input,select');
 const frame=control?.closest?.('.demo-frame');
 const feature=frame?.closest?.('#assessment,#calendar,#grades')?.id;
 if(feature)window.BloomAnalytics?.once('demo_started',feature);
});
