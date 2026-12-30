(() => {
 if(window.top!==window.self||window.__bloomLandingDemo)return;
 const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
 const requested=new URLSearchParams(location.search).get('plus');
 let added=false;
 function load(){
  if(added)return;added=true;
  const script=document.createElement('script');script.src='/js/bloom-plus.js';document.head.append(script);
 }
 if(local&&['preview','storage','payment'].includes(requested)){load();return}
 // The normal workspace loads paid tools only after a server-verified pass.
 async function check(){
  const cloud=window.BloomCloud,id=cloud?.billingAccount;
  if(added||!cloud?.managedPlus||!id)return;
  try{
   const r=await fetch('/api/billing',{credentials:'same-origin',headers:{'X-Bloom-Account':id}}),data=await r.json();
   if(r.ok&&data.entitlement?.active&&window.BloomCloud?.billingAccount===id){
    window.__bloomPaidMode={account:id,sandbox:data.sandbox,expiresAt:data.entitlement.expiresAt};load();
   }
  }catch{}
 }
 window.addEventListener('bloom:billing-ready',check);
 if(window.BloomCloud?.managedPlus)void check();
})();
