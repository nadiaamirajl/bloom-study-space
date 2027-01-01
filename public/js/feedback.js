(function(){
  'use strict';
// Localize presentation copy only; data and scheduler enums remain canonical.
const bloomT=value=>globalThis.BloomI18n?.t(value)??value;
const bloomHTML=(parts,...values)=>globalThis.BloomI18n?.html(parts,...values)??parts.reduce((out,part,i)=>out+part+(i<values.length?String(values[i]):''),'');
const bloomMarkup=value=>globalThis.BloomI18n?.markup(value)??value;
const bloomText=(parts,...values)=>globalThis.BloomI18n?.text(parts,...values)??parts.reduce((out,part,i)=>out+part+(i<values.length?String(values[i]):''),'');

  const $=id=>document.getElementById(id);
  const form=$('feedback-form'),message=$('message'),category=$('category'),submit=$('send-feedback'),status=$('feedback-status'),success=$('feedback-success');
  const hints={general:'What worked well? What could be better?',suggestion:'What would you like Bloom to do? How would it help you?',bug:'What were you trying to do? What happened instead?',privacy:'Describe your privacy request. Do not include passwords or login codes.'};
  const selected=new URLSearchParams(location.search).get('category');
  if(Object.hasOwn(hints,selected))category.value=selected;
  function update(){
    message.placeholder=bloomT(hints[category.value]);
    $('message-count').textContent=message.value.length+' / 2000';
  }
  category.addEventListener('change',update);
  message.addEventListener('input',update);
  update();
  function showError(text){status.textContent=text;status.hidden=false;}
  let sending=false;
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(sending)return;
    if(message.value.trim().length<10){showError('Please write at least 10 characters.');message.focus();return;}
    sending=true;submit.disabled=true;submit.textContent='Sending…';status.hidden=true;
    try{
      const fields=new FormData(form);
      const payload={category:fields.get('category'),area:fields.get('area'),message:fields.get('message'),replyEmail:fields.get('replyEmail'),website:fields.get('website')};
      const result=await fetch('/api/feedback',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
      const data=await result.json().catch(()=>null);
      if(result.status!==201||!data?.ok||typeof data.id!=='string'){
        showError(data?.message||'Feedback could not be saved. Please try again later.');
        return;
      }
      $('feedback-reference').textContent=data.id;
      form.reset();update();form.hidden=true;success.hidden=false;success.focus();
    }catch{showError('Could not connect to Bloom. Your message is still here; please try again.');}
    finally{sending=false;submit.disabled=false;submit.textContent=bloomT('Send feedback');}
  });
  $('send-another').addEventListener('click',()=>{
    form.hidden=false;success.hidden=true;status.hidden=true;category.focus();
  });
})();
