import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const root=new URL('../public/',import.meta.url);
function runtime(lang){
 const values=new Map(lang?[['bloom.ui.language.v1',lang]]:[]);
 const ctx=vm.createContext({localStorage:{getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)}});
 for(const f of ['js/bloom-copy-id.js','js/bloom-i18n.js'])vm.runInContext(readFileSync(new URL(f,root),'utf8'),ctx);
 return {i:ctx.BloomI18n,values,ctx};
}
test('default English is unchanged; Indonesian UI labels and static placeholders translate',()=>{
 const en=runtime().i,id=runtime('id').i;
 assert.equal(en.lang,'en');
 assert.equal(en.html`<h1>Settings</h1><button>Save course</button>`,'<h1>Settings</h1><button>Save course</button>');
 assert.equal(id.html`<h1>Settings</h1><button>Save course</button>`,'<h1>Pengaturan</h1><button>Simpan mata kuliah</button>');
 assert.equal(id.html`<span>${2} of ${5} topics learned</span>`,'<span>2 dari 5 materi dipelajari</span>');
});
test('interpolated data, attribute IDs, URLs, numeric values and escaped markup are unchanged',()=>{
 const {i}=runtime('id');
 assert.equal(i.html`<input value="${'Calendar'}" placeholder="Course name"><span>${'Settings'}</span><a href="/privacy-request?type=delete">Request account deletion</a>`,'<input value="Calendar" placeholder="Nama mata kuliah"><span>Settings</span><a href="/privacy-request?type=delete">Minta penghapusan akun</a>');
 assert.equal(i.html`<span>${'&lt;script&gt;'}</span>`,'<span>&lt;script&gt;</span>');
 assert.equal(i.html`<option value="review">Review</option>`,'<option value="review">Review</option>');
});
test('language persists separately from workspace storage',()=>{
 const {i,values}=runtime('id');values.set('workspace','original');
 assert.equal(i.store('en'),true);
 assert.equal(values.get('bloom.ui.language.v1'),'en');
 assert.equal(values.get('workspace'),'original');
});
test('public pages load the shared language runtime; privacy inputs use dedicated form',()=>{
 for(const page of ['index','landing','pricing','billing','gpa-calculator','exam-study-planner','feedback','privacy-request','terms','privacy','refunds']){
  const html=readFileSync(new URL(page+'.html',root),'utf8');
  assert.match(html,/src="\/js\/bloom-copy-id.js"/);
  assert.match(html,/src="\/js\/bloom-i18n.js"/);
  if(page!=='privacy-request')assert.match(html,/data-bloom-language/);
 }
 const cloud=readFileSync(new URL('js/cloud.js',root),'utf8');
 assert.match(cloud,/href="\/privacy-request\?type=delete"/);
 assert.match(cloud,/href="\/privacy-request"/);
});

test('Indonesian covers full public-page and legal prose, not just headings or a summary',()=>{
 const {i}=runtime('id'),missing={};
 // Text-node segments are the actual units translated by the public-page runtime.
 for(const page of ['landing','privacy','terms','refunds','pricing','gpa-calculator','exam-study-planner','feedback','billing','index']){
  const source=readFileSync(new URL(page+'.html',root),'utf8')
    .replace(/<section\b[^>]*lang="id"[^>]*>[\s\S]*?<\/section>/g,'')
    .replace(/<(script|style|svg|textarea|pre|code)\b[^>]*>[\s\S]*?<\/\1>/gi,'')
    .replace(/<!--[\s\S]*?-->/g,'');
  const permitted=new Set(['bloom','bloom.','English','Indonesia','Bloom','Bloom Plus','Review','Assessment','Garden','Spaced Repetition','Again','Hard','Good','Easy','Study Library','Dashboard','Deadline','Studio','Minimal','Free','Plus','DDP2','PPSI','ALIN','DDAK','Bloom Free','Semester','Google:','Google Calendar:','Study Library:','GitHub','Cloudflare','Google','Supabase','Midtrans','PostHog','hellobloomlrn@gmail.com']);
  const decode=s=>s.replace(/&(?:amp|apos|#39|quot|nbsp);/g,x=>({'&amp;':'&','&apos;':"'",'&#39;':"'",'&quot;':'"','&nbsp;':' '})[x]);
  const untranslated=[];
  for(const chunk of source.split(/<[^>]*>/g)){
   const phrase=decode(chunk).replace(/\s+/g,' ').trim();
   if(!/[a-zA-Z]{3}/.test(phrase)||permitted.has(phrase)||phrase==='Baca dalam Bahasa Indonesia')continue;
   if(/^[\w .-]+$/.test(phrase)&&phrase.length<5)continue;
   if(i.t(phrase)===phrase)untranslated.push(phrase);
  }
  if(untranslated.length)missing[page]=untranslated;
 }
 assert.deepEqual(missing,{});
});
test('published legal content remains at the top, with the old summary only a no-JS fallback',()=>{
 const source=readFileSync(new URL('js/bloom-i18n.js',root),'utf8');
 assert.match(source,/legal\.hidden=true/);
 assert.doesNotMatch(source,/legal\.scrollIntoView/);
 assert.match(source,/select\('id'\)/);
});
test('long guide text and dynamic messages use natural Indonesian while preserving interpolated values',()=>{
 const {i}=runtime('id');
 assert.equal(i.t('Add just one course and topic to begin. You can import a syllabus or add topics as you go.'),'Mulai dengan satu mata kuliah dan satu materi. Kamu bisa mengimpor silabus atau menambahkan materi secara bertahap.');
 assert.match(i.t('From your first lecture to your final exam, here\'s how Bloom helps. Try each feature in its own interactive sample.'),/Bloom/);
 assert.equal(i.text`Practice: ${'10 Jan'} · Final review: ${'11 Jan'}`,'Latihan: 10 Jan · Review akhir: 11 Jan');
 assert.match(i.text`The recommended date moved earlier from ${'10 Jan'} because ${'My Exam'} is approaching.`,/My Exam/);
 assert.equal(i.text`${3} due reviews moved to later days`,'3 Review dipindahkan ke hari berikutnya');
});

test('the dedicated privacy request form localizes all copy keys without changing request values',()=>{
 const source=readFileSync(new URL('js/privacy-request.js',root),'utf8');
 const form=readFileSync(new URL('privacy-request.html',root),'utf8');
 const values=vm.runInNewContext(source.slice(source.indexOf('  const en='),source.indexOf('  const copies='))+';({en,id})');
 for(const [,key] of form.matchAll(/data-copy="([^"]+)"/g)){assert.ok(values.en[key],key);assert.ok(values.id[key],key);assert.notEqual(values.en[key],values.id[key],key);}
});

test('pricing renders each interactive story in both languages and retains its preview destination',async()=>{
 const script=readFileSync(new URL('js/bloom-plus-pricing.js',root),'utf8');
 for(const lang of ['en','id']){
  const {ctx,i}=runtime(lang),nodes=new Map(),listeners={},destinations=[];
  const button={disabled:false,textContent:''};
  const node=id=>{if(!nodes.has(id))nodes.set(id,{innerHTML:'',textContent:'',querySelector:()=>button});return nodes.get(id);};
  Object.assign(ctx,{
   location:{hostname:'localhost',search:'?feature=practice',assign:path=>destinations.push(path)},
   URLSearchParams,window:{},
   document:{getElementById:node,querySelector:node,querySelectorAll:()=>[],addEventListener:(event,fn)=>listeners[event]=fn}
  });
  vm.runInContext(script,ctx);
  const story=()=>node('bp-story-output').innerHTML;
  const click=dataset=>listeners.click({target:{closest:()=>({dataset})}});
  const cases=[
   ['library','My study materials are everywhere.','Materi belajarku tersebar di mana-mana.','Try Study Library','Coba Study Library'],
   ['exams','I want to practice before a quiz.','Aku ingin latihan sebelum kuis.','Try assessment practice','Coba latihan ujian'],
   ['calendar','I keep forgetting to open my planner.','Aku sering lupa mengecek jadwal belajarku.','Try calendar connection','Coba hubungkan kalender']
  ];
  assert.ok(story().includes(lang==='id'?cases[1][2]:cases[1][1]));
  for(let index=0;index<cases.length;index++){
   const [feature,enTitle,idTitle,enButton,idButton]=cases[index];
   click({bpStory:String(index)});
   assert.ok(story().includes('data-bp-feature="'+feature+'"'));
   assert.ok(story().includes(lang==='id'?idTitle:enTitle));
   assert.ok(story().includes(lang==='id'?idButton:enButton));
   const paragraphs=[...story().matchAll(/<p>(.*?)<\/p>/g)].map(m=>m[1]);
   assert.equal(paragraphs.length,3);
   if(lang==='id'){
    for(const phrase of ['“My flashcards are scattered across another app.”','I don’t know which decks belong to this exam.','I live in Google Calendar.','Select exactly which topics an assessment covers','Practise flashcards or take an exam quiz','See the complete study calendar','Preview a connected calendar','Track reviews, assessments and grades','Save files and links']) assert.ok(!story().includes(phrase),phrase);
    assert.ok(paragraphs.every(p=>!p.startsWith('“Lecture slides')));
   }
   click({bpFeature:feature});assert.equal(destinations.at(-1),'/app?plus=preview');
  }
  click({bpBilling:'monthly'});assert.ok(node('bp-price-number').innerHTML.includes(lang==='id'?'/ bulan':'/ month'));
  click({bpBilling:'semester'});assert.ok(node('bp-price-number').innerHTML.includes(lang==='id'?'/ 6 bulan':'/ 6 months'));
  assert.ok(node('bp-compare-content').innerHTML.includes(i.t('Adaptive reviews and exam preparation')));
 }
});

test('pricing billing messages localize without enabling checkout independently of config',async()=>{
 const script=readFileSync(new URL('js/bloom-plus-pricing.js',root),'utf8');
 for(const paymentSandbox of [true,false]){
  const {ctx}=runtime('id'),nodes=new Map();
  const node=id=>{if(!nodes.has(id))nodes.set(id,{innerHTML:'',textContent:'',querySelector:()=>null});return nodes.get(id);};
  Object.assign(ctx,{location:{hostname:'bloom.example',search:''},URLSearchParams,window:{},document:{getElementById:node,querySelector:node,querySelectorAll:()=>[],addEventListener(){}},fetch:async()=>({json:async()=>({billingAvailable:true,paymentSandbox})})});
  vm.runInContext(script,ctx);
  await new Promise(setImmediate);
  assert.equal(node('[data-bp-guide-start]').textContent,paymentSandbox?'Buka pembayaran uji coba':'Lihat pembayaran Plus');
  assert.equal(node('.bp-preview-note').textContent,paymentSandbox?'Pembayaran uji coba · Tanpa uang sungguhan':'Paket sekali bayar · Ketersediaan dapat dicek di halaman pembayaran');
 }
});

test('exam day labels are D in English and H in Indonesian; public landing does not link the repository',()=>{
 const {i:en}=runtime('en'),{i:id}=runtime('id');
 for(const [source,localized] of [['Practice (D−2)','Latihan (H−2)'],['Final review (D−1)','Review akhir (H−1)'],['D−2','H−2'],['D−1','H−1'],['D−2 · 45 min','H−2 · 45 menit']]){
  assert.equal(en.t(source),source);assert.equal(id.t(source),localized);
 }
 const landing=readFileSync(new URL('landing.html',root),'utf8');
 assert.doesNotMatch(landing,/github\.com\/nadiaamirajl\/bloom-study-space/i);
 assert.match(landing,/>D−2<\/span>/);
 assert.match(id.markup(landing),/>H−2<\/span>/);
 assert.match(id.markup(landing),/>H−1<\/span>/);
});
