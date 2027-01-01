(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  const lang=$('privacy-language'),type=$('request-type'),form=$('privacy-request-form'),submit=$('send-request'),status=$('request-status');
  const en={language:'Language',back:'Back to Bloom',heading:'Privacy & data requests',intro:'Request a copy of your data, make a correction, or ask us to delete your Bloom account.',formTitle:'Submit a request',notice:'We verify account ownership before disclosing or changing data. Submitting a request does not immediately delete your account. You can export your workspace before requesting deletion.',type:'Request type',access:'Access / copy my data',correct:'Correct my data',restrict:'Restrict processing',withdraw:'Withdraw consent',delete:'Delete my Bloom account',other:'Other privacy request',deleteNotice:'Account deletion removes access to your Bloom account and saved cloud workspace after verification and review. Some payment records may need to be retained; browser copies and previously synced Google Calendar events require separate removal. Do not submit this request just to sign out.',email:'Account or contact email',emailHint:'Use the email associated with your Bloom account, or a reachable email if you use Guest Mode.',details:'Additional details (optional)',detailsHint:'Do not send passwords, OTPs, ID documents or private study files.',processing:'Your request and email are stored privately for review and follow-up. We will contact you to verify your identity and explain any remaining steps.',policy:'Privacy policy',submit:'Submit privacy request',submitDelete:'Request account deletion',sending:'Sending…',failure:'Your request could not be saved. Please try again or contact Bloom by email.',offline:'Requests cannot be sent from this preview. Use the live Bloom site or email the maintainer.',success:'Request received',successHint:'Your request was saved, not executed. Keep this reference for follow-up with Bloom.',contact:'Need another way to contact us?'};
  const id={language:'Bahasa',back:'Kembali ke Bloom',heading:'Permintaan privasi dan data',intro:'Minta salinan data, koreksi data, atau penghapusan akun Bloom.',formTitle:'Ajukan permintaan',notice:'Kami memverifikasi kepemilikan akun sebelum memberikan atau mengubah data. Pengajuan ini tidak langsung menghapus akun. Kamu dapat mengekspor ruang belajar sebelum meminta penghapusan.',type:'Jenis permintaan',access:'Akses / salinan data saya',correct:'Koreksi data saya',restrict:'Pembatasan pemrosesan',withdraw:'Penarikan persetujuan',delete:'Hapus akun Bloom saya',other:'Permintaan privasi lainnya',deleteNotice:'Penghapusan akun akan mengakhiri akses ke akun Bloom dan ruang belajar yang tersimpan di cloud setelah verifikasi dan peninjauan. Sebagian catatan pembayaran mungkin perlu dipertahankan. Salinan browser dan acara Google Calendar yang sudah disinkronkan perlu dihapus secara terpisah. Jangan ajukan permintaan ini hanya untuk keluar dari akun.',email:'Email akun atau kontak',emailHint:'Gunakan email akun Bloom, atau email yang dapat dihubungi jika kamu memakai mode tamu.',details:'Keterangan tambahan (opsional)',detailsHint:'Jangan kirim kata sandi, OTP, dokumen identitas, atau berkas belajar pribadi.',processing:'Permintaan dan email disimpan secara privat untuk peninjauan dan tindak lanjut. Kami akan menghubungimu untuk verifikasi identitas dan menjelaskan langkah berikutnya.',policy:'Kebijakan privasi',submit:'Ajukan permintaan privasi',submitDelete:'Ajukan penghapusan akun',sending:'Mengirim…',failure:'Permintaan belum tersimpan. Coba lagi atau hubungi Bloom melalui email.',offline:'Permintaan tidak dapat dikirim dari pratinjau ini. Gunakan situs Bloom yang aktif atau hubungi pengelola melalui email.',success:'Permintaan diterima',successHint:'Permintaan kamu sudah tersimpan, belum dilaksanakan. Simpan nomor referensi ini untuk tindak lanjut dengan Bloom.',contact:'Butuh cara lain untuk menghubungi kami?'};
  const copies={en,id},params=new URLSearchParams(location.search);
  if(['access','correct','restrict','withdraw','delete','other'].includes(params.get('type')))type.value=params.get('type');
  let savedLang;try{savedLang=localStorage.getItem('bloom.ui.language.v1')||localStorage.getItem('bloom-privacy-language');}catch{}
  lang.value=params.get('lang')==='id'||params.get('lang')==='en'?params.get('lang'):savedLang==='id'?'id':'en';
  let sending=false,errorKey='';
  function update(){
    const c=copies[lang.value]||en;
    document.documentElement.lang=lang.value==='id'?'id':'en';
    document.title=c.heading+' | Bloom Study Space';
    for(const node of document.querySelectorAll('[data-copy]'))node.textContent=c[node.dataset.copy];
    $('request-email').placeholder=lang.value==='id'?'kamu@contoh.com':'you@example.com';
    $('deletion-note').hidden=type.value!=='delete';
    submit.textContent=sending?c.sending:type.value==='delete'?c.submitDelete:c.submit;
    if(errorKey)status.textContent=c[errorKey];
  }
  lang.addEventListener('change',()=>{try{localStorage.setItem('bloom-privacy-language',lang.value);localStorage.setItem('bloom.ui.language.v1',lang.value);}catch{}update();});
  type.addEventListener('change',update);
  update();submit.disabled=false;
  function fail(key){errorKey=key;status.hidden=false;update();}
  form.addEventListener('submit',async event=>{
    event.preventDefault();if(sending||!form.reportValidity())return;
    const email=$('request-email').value.trim(),details=$('request-details').value.trim();
    if(!email||!['access','correct','restrict','withdraw','delete','other'].includes(type.value))return;
    const message='Privacy request: '+en[type.value]+'\n'+(details||'No additional details provided.');
    sending=true;submit.disabled=true;errorKey='';status.hidden=true;update();
    try{
      const result=await fetch('/api/feedback',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},body:JSON.stringify({category:'privacy',area:'account',message,replyEmail:email,website:$('website').value})});
      const data=await result.json().catch(()=>null);
      if(result.status!==201||!data?.ok||typeof data.id!=='string'){fail(data?.code==='FEEDBACK_OFFLINE'?'offline':'failure');return;}
      $('request-reference').textContent=data.id;
      form.reset();form.hidden=true;$('request-success').hidden=false;$('request-success').focus();
    }catch{fail('failure');}
    finally{sending=false;submit.disabled=false;update();}
  });
})();
