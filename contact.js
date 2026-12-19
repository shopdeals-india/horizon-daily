/* Contact form: saves the message to Supabase so the admin can read it in admin.html. */
(function(){
  const f=$('#cf');if(!f)return;
  const P=new URLSearchParams(location.search),t=P.get('topic');
  if(t){const sel=$('#ct');[...sel.options].forEach(o=>{if((o.value||o.text).toLowerCase()===t.toLowerCase())sel.value=o.value||o.text})}
  f.addEventListener('submit',async e=>{
    e.preventDefault();
    const s=$('#cfs'),name=$('#cn').value.trim(),email=$('#ce').value.trim(),message=$('#cm').value.trim();
    if($('#chp').value){s.textContent='Thanks, your message was sent.';return}
    if(!name||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)||message.length<5){s.textContent='Please fill in your name, a valid email and a message.';return}
    if(!LIVE){s.textContent='The form switches on when the site is connected to its database. Until then, please email us directly.';return}
    s.textContent='Sending\u2026';
    if(!(await ensureIdentity())){s.textContent='Could not send your message right now. Please email us instead.';return}
    const topic=$('#ct').selectedOptions[0].text;
    const {error}=await sb.from('contact_messages').insert({name:name.slice(0,80),email:email.slice(0,254),subject:topic.slice(0,120),message:message.slice(0,4000)});
    if(error){s.textContent=/too many/i.test(error.message)?error.message:'Could not send your message. Please try again or email us.';return}
    f.reset();s.textContent='Thanks, your message was sent. We will reply by email.';
  });
})();
