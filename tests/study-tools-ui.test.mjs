import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
class Elem{
 constructor(tag='div'){this.tagName=tag;this.children=[];this.attrs={};this.value='';this.checked=false;this.style={};this.hidden=false;this.className='';this.textContent='';this.dataset={};this.listeners={};this.tabIndex=0;this.classList={toggle:(n,v)=>{let s=new Set(this.className.split(' '));v?s.add(n):s.delete(n);this.className=[...s].join(' ')}};}
 append(...items){this.children.push(...items);}
 replaceChildren(...items){this.children=[...items];}
 setAttribute(k,v){this.attrs[k]=v;}
 addEventListener(e,f){(this.listeners[e]||=[]).push(f);}
 dispatch(name){if(this['on'+name])this['on'+name]({});for(const f of this.listeners[name]||[])f({});}
 get lastElementChild(){return this.children.at(-1)}
 querySelectorAll(s){let out=[];for(const c of this.children){if(typeof c==='string')continue;if(s==='input'&&c.tagName==='input'||s==='input:checked'&&c.tagName==='input'&&c.checked)out.push(c);out.push(...c.querySelectorAll(s));}return out;}
 querySelector(s){return this.querySelectorAll(s)[0]}
 focus(){}
 scrollIntoView(){}
}

function boot(slug){
 const html=fs.readFileSync(new URL('../public/'+slug+'.html',import.meta.url),'utf8'),ids=Object.fromEntries([...html.matchAll(/<([a-z]+)[^>]*\bid="([^"]+)"[^>]*>/g)].map(m=>{const el=new Elem(m[1]);const val=m[0].match(/\bvalue="([^"]+)"/);if(val)el.value=val[1];return [m[2],el];}));
 if(ids['st-available-days'])for(let i=0;i<7;i++){const item=new Elem('input');item.value=String(i);item.checked=true;ids['st-available-days'].append(item);}
 const tabs=ids['st-tab-course']?['course','semester','cumulative'].map(n=>{ids['st-tab-'+n].dataset.stTab=n;return ids['st-tab-'+n];}):[];
 const document={body:new Elem('body'),getElementById:id=>ids[id]||null,createElement:tag=>new Elem(tag),querySelectorAll:s=>s==='[data-st-tab]'?tabs:[]};
 const context=vm.createContext({document,Date,Intl,Math,Number,Set,Map,console,setTimeout});
 vm.runInContext(fs.readFileSync(new URL('../public/js/study-tools.js',import.meta.url),'utf8'),context);
 return ids;
}
let ids=boot('gpa-calculator');
assert.equal(ids['st-current-grade'].textContent,'84.0');assert.equal(ids['st-needed-grade'].textContent,'86.0');assert.equal(ids['st-projected-grade'].textContent,'82.0');
ids['st-target-range'].value='90';ids['st-target-range'].dispatch('input');assert.equal(ids['st-needed-grade'].textContent,'96.0');
ids['st-add-to-gpa'].dispatch('click');assert.equal(ids['st-semester-panel'].hidden,false);
ids['st-use-in-cumulative'].dispatch('click');assert.equal(ids['st-cumulative-panel'].hidden,false);
ids=boot('exam-study-planner');
assert.equal(ids['st-plan-topics'].textContent,'3/3');assert.equal(ids['st-plan-fit'].textContent,'Plan fits');
ids['st-exam-blocks'].value='1';ids['st-exam-blocks'].dispatch('input');assert.equal(ids['st-plan-stale'].hidden,false);ids['st-generate-plan'].dispatch('click');assert.equal(ids['st-plan-stale'].hidden,true);
console.log('PASS: both public routes independently initialize and support interactive controls.');
