(function(){
  'use strict';
  const key='bloom.ui.language.v1';
  const read=()=>{try{return localStorage.getItem(key)||localStorage.getItem('bloom-privacy-language');}catch{return null;}};
  const choose=value=>value==='id'?'id':'en';
  const lang=choose(globalThis.__bloomPreviewLanguage||read());
  const dictionary=globalThis.BloomIndonesian||Object.create(null);
  const own=(obj,k)=>Object.prototype.hasOwnProperty.call(obj,k);
  const slot=/\uE000(\d+)\uE001/g;
  const tag=/<(?:!--[\s\S]*?--|\/?[a-zA-Z][\w:-]*(?:[^"'<>]|"[^"]*"|'[^']*')*)>/g;
  const attrs=/\b(title|placeholder|aria-label|alt)(\s*=\s*)(?:"([^"]*)"|'([^']*)')/g;
  const normalize=s=>s.replace(/\s+/g,' ').trim();
  const decode=s=>s.replace(/&(?:amp|quot|apos|#39|nbsp);/g,x=>({'&amp;':'&','&quot;':'"','&apos;':"'",'&#39;':"'",'&nbsp;':' '})[x]);
  const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  function translate(value){
    if(lang!=='id'||typeof value!=='string')return value;
    const normalized=normalize(value);
    return own(dictionary,normalized)?dictionary[normalized]:own(dictionary,decode(normalized))?dictionary[decode(normalized)]:value;
  }
  function fragment(value){
    if(!value.trim())return value;
    const slots=[];
    const trimmed=normalize(value).replace(slot,(_m,index)=>'{'+(slots.push(index)-1)+'}');
    const found=own(dictionary,trimmed)?dictionary[trimmed]:own(dictionary,decode(trimmed))?dictionary[decode(trimmed)]:null;
    if(found===null)return value;
    // Reinsert only placeholders from the original source; user values never enter the dictionary.
    const refs=[...found.matchAll(/\{(\d+)\}/g)].map(m=>Number(m[1]));
    if(refs.length!==slots.length||new Set(refs).size!==slots.length||refs.some(i=>i>=slots.length))return value;
    const translated=escape(found).replace(/\{(\d+)\}/g,(_m,i)=>'\uE000'+slots[Number(i)]+'\uE001');
    return (value.match(/^\s*/)?.[0]||'')+translated+(value.match(/\s*$/)?.[0]||'');
  }
  function markup(source){
    if(lang!=='id'||typeof source!=='string')return source;
    let out='',at=0;
    for(const match of source.matchAll(tag)){
      out+=fragment(source.slice(at,match.index));
      out+=match[0].replace(attrs,(_m,name,eq,dq,sq)=>name+eq+(dq!==undefined?'"'+fragment(dq)+'"':"'"+fragment(sq)+"'"));
      at=match.index+match[0].length;
    }
    return out+fragment(source.slice(at));
  }
  function html(parts,...values){
    if(lang!=='id')return parts.reduce((out,part,i)=>out+part+(i<values.length?String(values[i]):''),'');
    const source=parts.reduce((out,part,i)=>out+part+(i<values.length?'\uE000'+i+'\uE001':''),'');
    return markup(source).replace(slot,(_m,i)=>String(values[Number(i)]));
  }
  function textTemplate(parts,...values){
    if(lang!=='id')return parts.reduce((out,part,i)=>out+part+(i<values.length?String(values[i]):''),'');
    const source=parts.reduce((out,part,i)=>out+part+(i<values.length?'{'+i+'}':''),'');
    const found=translate(source);
    if(found===source)return parts.reduce((out,part,i)=>out+part+(i<values.length?String(values[i]):''),'');
    const refs=[...found.matchAll(/\{(\d+)\}/g)].map(m=>Number(m[1]));
    if(refs.length!==values.length||new Set(refs).size!==values.length||refs.some(i=>i>=values.length))return parts.reduce((out,part,i)=>out+part+(i<values.length?String(values[i]):''),'');
    return found.replace(/\{(\d+)\}/g,(_m,i)=>String(values[Number(i)]));
  }
  function store(value){try{localStorage.setItem(key,choose(value));return true;}catch{return false;}}
  function select(value){
    if(choose(value)===lang)return;
    if(!store(value)){alert(lang==='id'?'Preferensi bahasa tidak dapat disimpan.':'Your language preference could not be saved.');return;}
    location.reload();
  }
  globalThis.BloomI18n=Object.freeze({lang,locale:lang==='id'?'id-ID':'en-US',t:translate,html,markup,text:textTemplate,store,select});
  if(typeof document==='undefined'||!document.documentElement||typeof document.createTreeWalker!=='function')return;
  document.documentElement.lang=lang;
  // Static copy is translated before the application paints any user workspace.
  const ignored='script,style,svg,textarea,code,pre,[data-copy],[data-no-localize],[lang="id"]:not(html)';
  if(lang==='id'){
    const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
    for(let n=walker.nextNode();n;n=walker.nextNode()){
      if(!n.parentElement||n.parentElement.closest(ignored)||!n.nodeValue.trim())continue;
      const value=n.nodeValue,translation=translate(value);
      if(translation!==value&&n.parentElement.tagName==='OPTION'&&!n.parentElement.hasAttribute('value'))n.parentElement.value=n.parentElement.textContent;
      if(translation!==value)n.nodeValue=(value.match(/^\s*/)?.[0]||'')+translation+(value.match(/\s*$/)?.[0]||'');
    }
    for(const el of document.querySelectorAll('[title],[aria-label],[placeholder],[alt]')){
      if(el.closest(ignored))continue;
      for(const name of ['title','aria-label','placeholder','alt'])if(el.hasAttribute(name))el.setAttribute(name,translate(el.getAttribute(name)));
    }
    document.title=translate(document.title);
  }
  if(globalThis.__bloomLandingDemo){for(const el of document.querySelectorAll('.bloom-language-control'))el.hidden=true;return;}
  // Keep the historical summary as a no-JavaScript fallback only.
  const legal=document.querySelector('section[id$="-id"][lang="id"]');
  if(legal){
    legal.hidden=true;
    for(const a of document.querySelectorAll('a[href="#'+legal.id+'"]')){
      if(lang==='id')a.closest('p')?.setAttribute('hidden','');
      else a.addEventListener('click',event=>{event.preventDefault();select('id');});
    }
  }
  const bind=()=>{for(const select of document.querySelectorAll('[data-bloom-language]'))select.value=lang;};
  bind();
  document.addEventListener('change',event=>{
    const target=event.target;
    if(!target?.matches?.('[data-bloom-language]'))return;
    if(target.value===lang)return;
    if(!confirm(lang==='id'?'Ganti bahasa? Halaman akan dimuat ulang. Simpan perubahan yang belum disimpan terlebih dahulu.':'Change language? This page will reload. Save any unfinished changes first.')){target.value=lang;return;}
    select(target.value);
  });
})();
