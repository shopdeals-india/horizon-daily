/* Admin panel: password-protected. The real protection is in the database rules (supabase/schema.sql). */
let STORIES=[],VIDS=[],editing=null,coverUrl='',armDel=0,subs=[];
const ytId=u=>{const m=String(u||'').match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/);return m?m[1]:''};
const fmt=ts=>new Date(ts).toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
function show(id){['login','denied','setup','panel'].forEach(x=>$('#'+x).hidden=x!==id)}

/* ---------- sign in ---------- */
async function gate(){
  if(!LIVE){show('setup');return}
  await initSession();
  $('#out').hidden=!isStaffUser();
  if(!isStaffUser()){show('login');return}
  if(!isAdmin()){show('denied');return}
  show('panel');
  fillForm(null);
  await Promise.all([loadStories(),loadVideos()]);
}
$('#lf').addEventListener('submit',async e=>{
  e.preventDefault();
  const st=$('#lst');st.textContent='Please wait\u2026';
  const {error}=await sb.auth.signInWithPassword({email:$('#le').value.trim(),password:$('#lp').value});
  if(error){st.textContent=error.message;return}
  $('#lp').value='';st.textContent='';USER=null;PROFILE=null;gate();
});
$('#lforgot').onclick=async()=>{
  const em=$('#le').value.trim(),st=$('#lst');
  if(!em){st.textContent='Type your email first.';return}
  const {error}=await sb.auth.resetPasswordForEmail(em,{redirectTo:location.origin+'/admin.html'});
  st.textContent=error?error.message:'Check your email for a reset link.';
};
$('#out').onclick=async()=>{await sb.auth.signOut();USER=null;PROFILE=null;gate()};

/* ---------- tabs ---------- */
document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>{
  document.querySelectorAll('.tabs button').forEach(x=>x.setAttribute('aria-selected',x===b));
  ['stories','videos','comments','messages','subs'].forEach(t=>$('#tab-'+t).hidden=t!==b.dataset.tab);
  if(b.dataset.tab==='comments')loadComments();
  if(b.dataset.tab==='messages')loadMessages();
  if(b.dataset.tab==='subs')loadSubs();
});

/* ---------- stories ---------- */
async function loadStories(){
  const {data,error}=await sb.from('stories').select('*').order('created_at',{ascending:false}).limit(500);
  if(error){toast('Could not load stories');return}
  STORIES=data.map(fromRow);renderList();
}
function renderList(){
  $('#adlist').innerHTML=STORIES.length?STORIES.map(p=>`<div class="ar"><span><b>${esc(p.t)}</b><small>${p.op?'Opinion':SEC[p.s].n} \u00B7 ${p.status==='draft'?'Draft':'Published'} \u00B7 ${esc(p.m)} \u00B7 ${p.views} views</small></span><span><button type="button" data-edit="${esc(p.id)}">Edit</button></span></div>`).join(''):'<p class="hint">No stories yet. Write your first one above.</p>';
}
function showCover(){$('#adp').innerHTML=coverUrl?`<img src="${esc(coverUrl)}" alt="Cover preview"><button type="button" id="adrm">Remove photo</button>`:''}
function fillForm(p){
  $('#edh').textContent=p?'Edit story':'New story';
  $('#adt').value=p?p.t:'';$('#adslug').value=p?p.slug:'';$('#add').value=p?p.d:'';$('#adb').value=p?p.b.join('\n\n'):'';
  $('#ads').value=p?p.s:'world';$('#adr').value=p?p.r:'global';$('#ada').value=p?p.a:($('#ada').value||(PROFILE&&PROFILE.name)||'');
  $('#adg').value=p?p.tags.join(', '):'';$('#adalt').value=p?p.imgAlt:'';
  $('#adbrk').checked=!!(p&&p.breaking);$('#adfeat').checked=!!(p&&p.featured);$('#adop').checked=!!(p&&p.op);
  coverUrl=p?p.img:'';$('#adf').value='';showCover();
  editing=p?p.id:null;$('#addel').hidden=!p;$('#adview').hidden=!p;$('#adpub').textContent=p&&p.status!=='draft'?'Update story':'Publish';$('#adstat').textContent='';
}
async function rebuild(){
  if(!CONF.BUILD_HOOK_URL)return;
  try{await fetch(CONF.BUILD_HOOK_URL,{method:'POST',mode:'no-cors'})}catch(_){}
}
async function savePost(status){
  const stat=$('#adstat');
  const t=$('#adt').value.trim(),d=$('#add').value.trim(),a=$('#ada').value.trim(),b=$('#adb').value.trim().split(/\n\s*\n/).map(x=>x.trim()).filter(Boolean);
  if(!t||!d||!a||!b.length){stat.textContent='Add a headline, summary, author and story text first.';return}
  const old=STORIES.find(p=>p.id===editing),feat=$('#adfeat').checked;
  let slug=HD.slugify($('#adslug').value.trim()||t);
  const row={title:t,slug,summary:d,body:b.join('\n\n'),section:$('#ads').value,region:$('#adr').value,author:a,tags:$('#adg').value.split(',').map(x=>x.trim()).filter(Boolean).slice(0,6),image_url:coverUrl||null,image_alt:$('#adalt').value.trim()||null,
    breaking:$('#adbrk').checked,featured:feat,featured_at:feat?(old&&old.featured&&old.fts?new Date(old.fts).toISOString():new Date().toISOString()):null,is_opinion:$('#adop').checked,status,updated_at:new Date().toISOString()};
  stat.textContent='Saving\u2026';
  const run=()=>editing?sb.from('stories').update(row).eq('id',editing).select().single():sb.from('stories').insert(row).select().single();
  let {data,error}=await run();
  if(error&&error.code==='23505'){row.slug=slug+'-'+Math.random().toString(36).slice(2,6);({data,error}=await run());$('#adslug').value=row.slug}
  if(error){stat.textContent='Could not save: '+error.message;return}
  editing=String(data.id);$('#addel').hidden=false;$('#adview').hidden=false;$('#adpub').textContent='Update story';$('#adslug').value=data.slug||'';
  stat.textContent=status==='draft'?'Draft saved.':'Story is live on the site.';toast(status==='draft'?'Draft saved':'Story published');
  await loadStories();rebuild();
}
$('#admf').addEventListener('submit',e=>{e.preventDefault();savePost('published')});
$('#addraft').onclick=()=>savePost('draft');
$('#adnew').onclick=()=>fillForm(null);
$('#adview').onclick=()=>{const p=STORIES.find(x=>x.id===editing);if(p)window.open(articleUrl(p),'_blank','noopener')};
$('#addel').onclick=async()=>{
  if(!editing)return;
  if(Date.now()-armDel>4000){armDel=Date.now();$('#addel').textContent='Click again to delete';setTimeout(()=>{$('#addel').textContent='Delete'},4000);return}
  const {error}=await sb.from('stories').delete().eq('id',editing);
  $('#addel').textContent='Delete';armDel=0;
  if(error){$('#adstat').textContent='Could not delete: '+error.message;return}
  toast('Story deleted');fillForm(null);await loadStories();rebuild();
};
$('#adt').addEventListener('input',()=>{if(!editing&&!$('#adslug').dataset.touched)$('#adslug').value=HD.slugify($('#adt').value)});
$('#adslug').addEventListener('input',e=>{e.target.dataset.touched='1'});
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-edit]');
  if(b){const p=STORIES.find(x=>x.id===b.dataset.edit);if(p){fillForm(p);$('#adslug').dataset.touched='1';$('#admf').scrollIntoView({behavior:'smooth'})}return}
  if(e.target.id==='adrm'){coverUrl='';showCover()}
});
$('#adf').addEventListener('change',async e=>{
  const f=e.target.files[0],stat=$('#adstat');if(!f)return;
  if(!/^image\/(png|jpeg|webp|gif)$/.test(f.type)){stat.textContent='Choose a PNG, JPEG, WebP or GIF image.';return}
  if(f.size>5*1024*1024){stat.textContent='Choose an image under 5 MB.';return}
  stat.textContent='Uploading photo\u2026';
  const ext=f.type.split('/')[1].replace('jpeg','jpg'),path=`${Date.now()}-${Math.random().toString(36).slice(2,8)}.${ext}`;
  const {error}=await sb.storage.from('covers').upload(path,f,{contentType:f.type,cacheControl:'31536000'});
  if(error){stat.textContent='Photo could not be uploaded: '+error.message;return}
  coverUrl=sb.storage.from('covers').getPublicUrl(path).data.publicUrl;showCover();stat.textContent='Photo added.';
});

/* ---------- videos ---------- */
async function loadVideos(){
  const {data}=await sb.from('videos').select('*').order('created_at',{ascending:false}).limit(50);
  VIDS=data||[];
  $('#vdlist').innerHTML=VIDS.map(v=>`<div class="ar"><span><b>${esc(v.title)}</b><small>${esc(v.duration||'')}</small></span><button type="button" data-vdel="${esc(v.id)}">Remove</button></div>`).join('')||'<p class="hint">No videos yet.</p>';
}
$('#vdadd').onclick=async()=>{
  const t=$('#vdt').value.trim(),u=$('#vdu').value.trim(),d=$('#vdd').value.trim(),stat=$('#vdstat');
  if(t.length<3||!ytId(u)){stat.textContent='Add a title and a YouTube link.';return}
  const {error}=await sb.from('videos').insert({title:t,youtube_url:u,duration:d||null});
  if(error){stat.textContent='Could not add: '+error.message;return}
  $('#vdt').value='';$('#vdu').value='';$('#vdd').value='';stat.textContent='Video added.';loadVideos();
};
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-vdel]');if(!b)return;
  const r=await sb.from('videos').delete().eq('id',b.dataset.vdel);if(r.error)toast('Could not remove video');else loadVideos();
});

/* ---------- comments and reports ---------- */
async function loadComments(){
  const [c,r]=await Promise.all([
    sb.from('comments').select('id,name,body,is_staff,created_at,stories(title,slug)').order('created_at',{ascending:false}).limit(100),
    sb.from('comment_reports').select('id,reason,created_at,comment_id,comments(id,name,body)').order('created_at',{ascending:false}).limit(50)]);
  $('#rplist').innerHTML=(r.data||[]).map(x=>`<div class="mrow"><small>Reported ${esc(fmt(x.created_at))}</small>${x.comments?`<b>${esc(x.comments.name)}</b><p>${esc(x.comments.body)}</p><button type="button" data-delc="${esc(x.comments.id)}">Delete comment</button>`:'<p>Comment already removed.</p>'}<button type="button" data-dismiss="${esc(x.id)}">Dismiss report</button></div>`).join('')||'<p class="hint">No reports.</p>';
  $('#cmlist').innerHTML=(c.data||[]).map(x=>`<div class="mrow"><b>${esc(x.name)}</b>${x.is_staff?' (staff)':''} <small>${esc(fmt(x.created_at))}${x.stories?' \u00B7 on '+esc(x.stories.title):''}</small><p>${esc(x.body)}</p><button type="button" data-delc="${esc(x.id)}">Delete</button></div>`).join('')||'<p class="hint">No comments yet.</p>';
}
document.addEventListener('click',async e=>{
  let b;
  if(b=e.target.closest('[data-delc]')){const r=await sb.from('comments').delete().eq('id',b.dataset.delc);if(r.error)toast('Could not delete');else loadComments();return}
  if(b=e.target.closest('[data-dismiss]')){const r=await sb.from('comment_reports').delete().eq('id',b.dataset.dismiss);if(r.error)toast('Could not dismiss');else loadComments()}
});

/* ---------- contact messages ---------- */
async function loadMessages(){
  const {data}=await sb.from('contact_messages').select('*').order('created_at',{ascending:false}).limit(100);
  $('#mglist').innerHTML=(data||[]).map(m=>`<div class="mrow"><b>${esc(m.name)}</b> <small>${esc(m.subject)} \u00B7 ${esc(fmt(m.created_at))}</small><p>${esc(m.message)}</p><a href="mailto:${esc(m.email)}?subject=${encodeURIComponent('Re: '+m.subject)}">Reply to ${esc(m.email)}</a><button type="button" data-delm="${esc(m.id)}">Delete</button></div>`).join('')||'<p class="hint">No messages yet.</p>';
}
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-delm]');if(!b)return;
  const r=await sb.from('contact_messages').delete().eq('id',b.dataset.delm);if(r.error)toast('Could not delete');else loadMessages();
});

/* ---------- subscribers ---------- */
async function loadSubs(){
  const {data}=await sb.from('subscribers').select('id,email,created_at').order('created_at',{ascending:false}).limit(2000);
  subs=data||[];
  $('#subn').textContent=subs.length+' subscriber'+(subs.length===1?'':'s');
  $('#sblist').innerHTML=subs.slice(0,200).map(s=>`<div class="mrow">${esc(s.email)} <small>${esc(fmt(s.created_at))}</small><button type="button" data-dels="${esc(s.id)}">Remove</button></div>`).join('');
}
$('#subcopy').onclick=()=>{try{navigator.clipboard.writeText(subs.map(s=>s.email).join(', ')).then(()=>toast('Emails copied'),()=>toast('Could not copy'))}catch(_){toast('Could not copy')}};
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-dels]');if(!b)return;
  const r=await sb.from('subscribers').delete().eq('id',b.dataset.dels);if(r.error)toast('Could not remove');else loadSubs();
});

gate();
