/* Article page: loads one story, fills SEO tags, shows reactions, comments, related and sidebar lists. */
const RX=[['like','\u{1F44D}','Like'],['love','\u2764\uFE0F','Love'],['wow','\u{1F62E}','Wow'],['sad','\u{1F622}','Sad'],['angry','\u{1F621}','Angry']];
let CUR=null,mine=null,rxCounts={},cmChan=null;

function getKey(){
  const m=location.pathname.match(/^\/article\/([^\/]+)/);
  if(m)return decodeURIComponent(m[1]);
  const P=new URLSearchParams(location.search);
  return P.get('s')||P.get('id')||'';
}
function sampleStory(key){
  const id=String(key).replace(/^sample-/,'');
  const x=[...S,...OP].find(v=>String(v.id)===id);
  if(!x)return null;
  return {...x,id:String(x.id),slug:'',op:!!x.role,ts:Date.now()-Number(x.id)*36e5,updated:Date.now()-Number(x.id)*36e5,tags:[],views:0,status:'published',imgAlt:''};
}
function cardHtml(x){
  return `<a class="card" href="${articleUrl(x)}"><span class="img">${art(x)}</span><span class="tx">${chip(x.s)}<h3>${esc(x.t)}</h3><p>${esc(x.d)}</p><span class="meta">${esc(x.a)} \u00B7 ${esc(x.m)}</span></span></a>`;
}

/* ---------- reactions ---------- */
function renderRx(){
  const el=$('#rx');if(!el)return;
  el.innerHTML=RX.map(([k,e,l])=>`<button type="button" class="rxb${mine===k?' on':''}" data-rx="${k}" aria-pressed="${mine===k}" aria-label="${l}"><span>${e}</span><b>${rxCounts[k]||0}</b></button>`).join('');
}
async function loadReactions(id){
  rxCounts={};mine=null;renderRx();
  if(!LIVE)return;
  const [c,m]=await Promise.all([sb.from('reaction_counts').select('kind,n').eq('story_id',id),USER?sb.from('reactions').select('kind').eq('story_id',id).eq('user_id',USER.id).maybeSingle():Promise.resolve({data:null})]);
  (c.data||[]).forEach(r=>{rxCounts[r.kind]=r.n});mine=m.data?m.data.kind:null;renderRx();
}
async function react(k){
  if(!LIVE){toast('Reactions switch on when the site is connected to its database.');return}
  if(!(await ensureIdentity())){toast('Reactions are not available right now');return}
  const id=CUR.id,prev=mine;
  if(mine===k){rxCounts[k]=Math.max(0,(rxCounts[k]||1)-1);mine=null}
  else{if(mine)rxCounts[mine]=Math.max(0,(rxCounts[mine]||1)-1);rxCounts[k]=(rxCounts[k]||0)+1;mine=k}
  renderRx();
  const r=prev===k?await sb.from('reactions').delete().eq('story_id',id).eq('user_id',USER.id):await sb.from('reactions').upsert({story_id:id,user_id:USER.id,kind:k},{onConflict:'story_id,user_id'});
  if(r.error){toast('Could not save your reaction');loadReactions(id)}
}

/* ---------- comments ---------- */
let NAME='';try{NAME=localStorage.getItem('hd-name')||''}catch(_){}
function cmFormHtml(){
  if(!LIVE)return '<p class="cmn">Comments switch on when the site is connected to its database.</p>';
  const nm=isStaffUser()&&PROFILE?PROFILE.name:NAME;
  return `<form id="cmf" autocomplete="off"><input id="cmn" maxlength="40" placeholder="Your name (optional)" aria-label="Your name" value="${esc(nm)}"${isStaffUser()?' readonly':''}><textarea id="cmt" rows="3" maxlength="1000" required placeholder="Add a comment" aria-label="Comment"></textarea><button type="submit">Post comment</button><div id="cmmsg" role="status"></div></form>`;
}
async function loadComments(id){
  const box=$('#cml');if(!box||!LIVE)return;
  const {data,error}=await sb.from('comments').select('id,user_id,name,body,is_staff,created_at').eq('story_id',id).order('created_at',{ascending:true}).limit(200);
  if(error){box.innerHTML='<p class="cmn">Comments could not be loaded.</p>';return}
  box.innerHTML=data.length?data.map(c=>{
    const own=USER&&USER.id===c.user_id;
    return `<div class="cmi"><b>${esc(c.name||'Reader')}</b>${c.is_staff?' <span class="chip" style="background:#0a6c80">Staff</span>':''} <small>${esc(ago(Date.parse(c.created_at)))}</small><p>${esc(c.body)}</p>${own||isAdmin()?`<button type="button" class="cmd" data-cd="${esc(c.id)}">Delete</button>`:`<button type="button" class="cmd rp" data-cr="${esc(c.id)}">Report</button>`}</div>`}).join(''):'<p class="cmn">No comments yet. Start the conversation.</p>';
}
function watchComments(id){
  if(!LIVE)return;
  try{cmChan=sb.channel('story-'+id).on('postgres_changes',{event:'*',schema:'public',table:'comments',filter:'story_id=eq.'+id},()=>loadComments(id)).subscribe()}catch(_){}
}

/* ---------- sidebar and related ---------- */
async function loadLists(cur){
  let rows=[];
  if(LIVE){
    const {data}=await sb.from('stories').select('id,slug,title,summary,section,author,image_url,image_alt,views,created_at,is_opinion').eq('status','published').order('created_at',{ascending:false}).limit(200);
    rows=(data||[]).map(fromRow).filter(x=>!x.op);
  }else rows=S.map((x,i)=>({...x,id:String(x.id),slug:'',views:100-i*5,ts:Date.now()-i*36e5,status:'published',tags:[]}));
  const others=rows.filter(x=>x.id!==cur.id);
  const tr=others.slice().sort((a,b)=>b.views-a.views||b.ts-a.ts).slice(0,5);
  $('#trl').innerHTML=tr.map((x,i)=>`<a class="rk" href="${articleUrl(x)}"><i>${i+1}</i><span><b>${esc(x.t)}</b><small>${SEC[x.s].n} \u00B7 ${esc(x.m)}</small></span></a>`).join('')||'<p class="hint">Nothing yet.</p>';
  const cc={};rows.forEach(x=>{cc[x.s]=(cc[x.s]||0)+1});
  $('#catl').innerHTML=Object.keys(SEC).map(k=>`<a href="/?sec=${k}"><span>${SEC[k].n}</span><small>${cc[k]||0}</small></a>`).join('');
  let rel=others.filter(x=>x.s===cur.s).slice(0,3);
  if(rel.length<3)rel=[...rel,...others.filter(x=>x.s!==cur.s).slice(0,3-rel.length)];
  if(rel.length){$('#relg').innerHTML=rel.map(cardHtml).join('');$('#relsec').hidden=false}
}

/* ---------- start ---------- */
(async function boot(){
  const pre=document.body.dataset.pre==='1',key=getKey();
  await initSession();
  let s=null;
  if(!LIVE)s=sampleStory(key);
  else if(key){
    const isId=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key);
    const r=await sb.from('stories').select('*').eq(isId?'id':'slug',key).maybeSingle();
    if(r.data)s=fromRow(r.data);
  }
  if(!s){
    document.title='Story not found | Horizon Daily';
    document.head.insertAdjacentHTML('beforeend','<meta name="robots" content="noindex">');
    $('#art').innerHTML='<div class="notfound"><h1>Story not found</h1><p class="lede">This story may have been moved or removed.</p><p><a href="/">Back to the home page</a></p></div>';
    return;
  }
  CUR=s;
  const url=siteUrl()+'/article/'+encodeURIComponent(s.slug||s.id);
  if(!pre){
    $('#art').innerHTML=HD.articleHtml(s,{figHtml:s.img?undefined:(!LIVE?`<figure class="afig">${art(s,'a')}</figure>`:'')});
    document.querySelectorAll('[data-seo]').forEach(n=>n.remove());
    document.head.insertAdjacentHTML('beforeend',HD.seoTags(s,url,siteUrl())+(s.status==='draft'||!LIVE?'<meta name="robots" content="noindex">':''));
    document.title=HD.trim(s.t,70)+' | Horizon Daily';
  }
  initAds($('#art'));
  $('#arttools').hidden=false;
  const share=(LIVE&&!LOCAL)?url:location.href,tt=encodeURIComponent(s.t),u=encodeURIComponent(share);
  $('#sh-wa').href=`https://wa.me/?text=${tt}%20${u}`;
  $('#sh-x').href=`https://twitter.com/intent/tweet?text=${tt}&url=${u}`;
  $('#sh-fb').href=`https://www.facebook.com/sharer/sharer.php?u=${u}`;
  const setBk=()=>{$('#bk').textContent=isSaved(s.id)?'\u2605 Saved':'\u2606 Save'};setBk();
  $('#bk').onclick=()=>{toggleSaved(s);setBk()};
  $('#cp').onclick=()=>{try{navigator.clipboard.writeText(share).then(()=>toast('Link copied'),()=>toast('Could not copy link'))}catch(_){toast('Could not copy link')}};
  const fs=d=>{const b=$('#abody'),cur=parseFloat(b.style.getPropertyValue('--rs'))||19;b.style.setProperty('--rs',Math.max(15,Math.min(27,cur+d))+'px')};
  $('#fsm').onclick=()=>fs(-2);$('#fsp').onclick=()=>fs(2);
  const art_=$('#art'),bar=$('#readbar');
  addEventListener('scroll',()=>{const r=art_.getBoundingClientRect(),h=Math.max(1,r.height-innerHeight*.6);bar.style.width=Math.max(0,Math.min(100,(-r.top/h)*100))+'%'},{passive:true});
  if(LIVE&&s.status==='published'){try{if(!sessionStorage.getItem('hd-v-'+s.id)){sessionStorage.setItem('hd-v-'+s.id,'1');sb.rpc('increment_view',{p_story:s.id}).then(()=>{})}}catch(_){}}
  $('#cmw').innerHTML=cmFormHtml();
  renderRx();
  loadLists(s);
  if(LIVE){loadReactions(s.id);loadComments(s.id);watchComments(s.id)}else $('#cml').innerHTML='';

  document.addEventListener('click',async e=>{
    let b;
    if(b=e.target.closest('[data-rx]')){react(b.dataset.rx);return}
    if(b=e.target.closest('[data-cd]')){const r=await sb.from('comments').delete().eq('id',b.dataset.cd);if(r.error)toast('Could not delete comment');else loadComments(s.id);return}
    if(b=e.target.closest('[data-cr]')){if(!(await ensureIdentity())){toast('Could not send report');return}const r=await sb.from('comment_reports').insert({comment_id:b.dataset.cr});toast(r.error?(r.error.code==='23505'?'You already reported this comment':'Could not send report'):'Thanks, we will review this comment')}
  });
  document.addEventListener('submit',async e=>{
    if(e.target.id!=='cmf')return;
    e.preventDefault();
    const msg=$('#cmmsg'),txt=$('#cmt').value.trim(),nm=$('#cmn').value.trim().slice(0,40);if(!txt)return;
    if(!(await ensureIdentity())){msg.textContent='Comments are not available right now.';return}
    const {error}=await sb.from('comments').insert({story_id:s.id,user_id:USER.id,name:nm||'Reader',body:txt.slice(0,1000)});
    if(error){msg.textContent=/too many|limit/i.test(error.message)?error.message:'Could not post your comment. Please try again.';return}
    if(!isStaffUser()){NAME=nm;try{localStorage.setItem('hd-name',nm)}catch(_){}}
    $('#cmt').value='';msg.textContent='';loadComments(s.id);
  });
})();
