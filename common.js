/* Shared behaviour for every page: config, Supabase, header, footer, ads, saved stories. */
const $=s=>document.querySelector(s);
const SEC=HD.SEC,esc=HD.esc;
const CONF=window.HD_CONFIG||{};
const LIVE=!!(window.supabase&&CONF.SUPABASE_URL&&CONF.SUPABASE_ANON_KEY&&!/^YOUR-/.test(CONF.SUPABASE_URL)&&!/^YOUR-/.test(CONF.SUPABASE_ANON_KEY));
const sb=LIVE?window.supabase.createClient(CONF.SUPABASE_URL,CONF.SUPABASE_ANON_KEY):null;
const LOCAL=!location.hostname||/^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(location.hostname);
const CLEAN=CONF.CLEAN_URLS!==false&&!LOCAL;
const siteUrl=()=>((CONF.SITE_URL&&!/yourdomain\.com/.test(CONF.SITE_URL))?CONF.SITE_URL:location.origin).replace(/\/$/,'');
function articleUrl(s){
  if(!LIVE)return '/article.html?id='+encodeURIComponent(s.id);
  const k=s.slug||s.id;
  return CLEAN?'/article/'+encodeURIComponent(k):'/article.html?s='+encodeURIComponent(k);
}
function rnd(seed){let x=seed*9301+49297;return()=>{x=(x*9301+49297)%233280;return x/233280}}
const seedOf=id=>{let h=0;for(const c of String(id))h=(h*31+c.charCodeAt(0))%100000;return h};
const ago=ts=>{const m=Math.round((Date.now()-ts)/60000);if(m<1)return 'Just now';if(m<60)return m+' min ago';const h=Math.round(m/60);if(h<24)return h+' hr ago';const d=Math.round(h/24);return d+(d===1?' day ago':' days ago')};
const chip=s=>`<span class="chip" style="background:${(SEC[s]||SEC.world).c}">${(SEC[s]||SEC.world).n}</span>`;
function toast(t){const e=$('#toast');if(!e)return;e.textContent=t;e.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>e.classList.remove('on'),2800)}

/* Generated artwork used when a story has no cover photo. */
function art(o,h){
  if(o.img)return `<img src="${esc(o.img)}" alt="${esc(o.imgAlt||o.t||'')}" loading="lazy" decoding="async">`;
  const c=(SEC[o.s]||SEC.world).c,R=rnd(seedOf(o.id)+3),id='g'+seedOf(o.id)+(h||''),sx=30+R()*100,sy=18+R()*14;
  const w=(y,a,op)=>`<path d="M0 ${y}C40 ${y-a},80 ${y+a},120 ${y}S160 ${y-a},160 ${y}V80H0Z" fill="#fff" opacity="${op}"/>`;
  return `<svg viewBox="0 0 160 80" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(o.t||'')}"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="#0b1424"/></linearGradient></defs><rect width="160" height="80" fill="url(#${id})"/><circle cx="${sx}" cy="${sy+14}" r="${9+R()*6}" fill="#ffb27a" opacity=".92"/>${w(46+R()*6,5+R()*5,.14)}${w(56+R()*5,4+R()*5,.2)}${w(66+R()*4,3+R()*4,.3)}</svg>`;
}

/* A database row becomes the story object the pages use. */
function fromRow(r){
  const b=String(r.body||'').split(/\n\s*\n/).map(s=>s.trim()).filter(Boolean);
  const ts=Date.parse(r.created_at)||Date.now();
  const img=typeof r.image_url==='string'&&r.image_url.startsWith(CONF.SUPABASE_URL+'/storage/')?r.image_url:'';
  return {id:String(r.id),slug:r.slug||'',s:SEC[r.section]?r.section:'world',r:['global','americas','europe','asia'].includes(r.region)?r.region:'global',t:String(r.title||''),d:String(r.summary||''),a:String(r.author||'Staff'),b,
    tags:Array.isArray(r.tags)?r.tags.map(String).slice(0,6):[],breaking:!!r.breaking,featured:!!r.featured,fts:r.featured_at?Date.parse(r.featured_at):0,status:r.status,img,imgAlt:r.image_alt||'',ts,updated:Date.parse(r.updated_at)||ts,views:r.views||0,op:!!r.is_opinion,
    n:HD.readMins(b),m:ago(ts)};
}

/* ---------- identity: visitors are anonymous, staff sign in on admin.html ---------- */
let USER=null,PROFILE=null;
const isStaffUser=()=>!!(USER&&!USER.is_anonymous);
const isAdmin=()=>!!(PROFILE&&PROFILE.is_admin);
async function ensureIdentity(){
  if(USER)return true;
  if(!LIVE)return false;
  try{const {data,error}=await sb.auth.signInAnonymously();if(error||!data.session)return false;USER=data.session.user;return true}catch(_){return false}
}
async function initSession(){
  if(!LIVE)return;
  try{
    const {data}=await sb.auth.getSession();USER=data.session?data.session.user:null;
    if(isStaffUser()){const r=await sb.from('profiles').select('name,is_admin').eq('id',USER.id).maybeSingle();PROFILE=r.data}
  }catch(_){}
}

/* ---------- saved stories (kept in this browser only) ---------- */
let SAVED=[];try{SAVED=JSON.parse(localStorage.getItem('hd-saved2')||'[]')}catch(_){}
const persistSaved=()=>{try{localStorage.setItem('hd-saved2',JSON.stringify(SAVED))}catch(_){}const n=$('#savedn');if(n)n.textContent=SAVED.length};
const isSaved=id=>SAVED.some(x=>x.id===String(id));
function toggleSaved(s){SAVED=isSaved(s.id)?SAVED.filter(x=>x.id!==String(s.id)):[...SAVED,{id:String(s.id),slug:s.slug||'',t:s.t,s:s.s}];persistSaved();return isSaved(s.id)}
function showSaved(){
  $('#infb').innerHTML=`<h2>Saved stories</h2>${SAVED.length?SAVED.map(x=>`<a class="rk" href="${articleUrl(x)}"><span><b>${esc(x.t)}</b><small>${(SEC[x.s]||SEC.world).n}</small></span></a>`).join(''):'<p>No saved stories yet. Open a story and press Save.</p>'}`;
  $('#info').showModal();
}

/* ---------- advertising ---------- */
function initAds(root){
  const A=CONF.ADSENSE||{};
  if(!A.client)return;
  if(!document.getElementById('adsjs')){const s=document.createElement('script');s.id='adsjs';s.async=true;s.crossOrigin='anonymous';s.src='https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client='+encodeURIComponent(A.client);document.head.appendChild(s)}
  (root||document).querySelectorAll('.ad-slot[data-slot]:not([data-filled])').forEach(el=>{
    const slot=(A.slots||{})[el.dataset.slot];if(!slot)return;
    el.dataset.filled='1';el.innerHTML='';
    const ins=document.createElement('ins');ins.className='adsbygoogle';ins.style.display='block';
    ins.dataset.adClient=A.client;ins.dataset.adSlot=slot;ins.dataset.adFormat='auto';ins.dataset.fullWidthResponsive='true';
    el.appendChild(ins);
    try{(window.adsbygoogle=window.adsbygoogle||[]).push({})}catch(_){}
  });
}

/* ---------- newsletter box (home and article pages) ---------- */
function bindNewsletter(){
  const f=$('#nlf');if(!f)return;
  f.addEventListener('submit',async e=>{
    e.preventDefault();
    const em=$('#em').value.trim(),ok=$('#nlok');
    if(!LIVE){ok.textContent='Newsletter sign-up switches on when the site is connected to its database.';return}
    const {error}=await sb.from('subscribers').insert({email:em});
    if(error&&error.code==='23505'){ok.textContent='You are already subscribed.';return}
    ok.textContent=error?'Could not subscribe. Please check the address and try again.':'Thanks, you are subscribed.';
    if(!error)$('#em').value='';
  });
}

/* ---------- page chrome ---------- */
(function chrome(){
  try{const t=localStorage.getItem('hd-theme');if(t)document.documentElement.dataset.theme=t}catch(_){}
  const d=$('#today');if(d)d.textContent=new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  const y=$('#yr');if(y)y.textContent=new Date().getFullYear();
  const th=$('#theme');
  if(th)th.onclick=()=>{const r=document.documentElement,dark=r.dataset.theme==='dark'||(!r.dataset.theme&&matchMedia('(prefers-color-scheme:dark)').matches);r.dataset.theme=dark?'light':'dark';try{localStorage.setItem('hd-theme',r.dataset.theme)}catch(_){}};
  const nav=$('.nav'),bg=$('#burger');
  if(nav&&bg){
    const set=o=>{nav.classList.toggle('open',o);bg.setAttribute('aria-expanded',o)};
    bg.onclick=()=>set(!nav.classList.contains('open'));
    nav.addEventListener('click',e=>{if(e.target.closest('.links a'))set(false)});
    addEventListener('keydown',e=>{if(e.key==='Escape')set(false)});
  }
  const sticky=$('#adsticky');
  if(sticky){
    let closed=false;try{closed=sessionStorage.getItem('hd-sticky-x')==='1'}catch(_){}
    if(closed)sticky.hidden=true;else document.body.classList.add('has-sticky');
    const x=$('#adx');if(x)x.onclick=()=>{sticky.hidden=true;document.body.classList.remove('has-sticky');try{sessionStorage.setItem('hd-sticky-x','1')}catch(_){}};
  }
  const sv=$('#savedbtn');if(sv)sv.onclick=showSaved;
  const ix=$('#infx');if(ix)ix.onclick=()=>$('#info').close();
  const inf=$('#info');if(inf)inf.addEventListener('click',e=>{if(e.target===inf)inf.close()});
  persistSaved();
  const tp=$('#top');
  if(tp){tp.onclick=()=>scrollTo({top:0,behavior:'smooth'});addEventListener('scroll',()=>{tp.style.display=scrollY>700?'block':'none'},{passive:true})}
  try{if(localStorage.getItem('hd-consent')){const c=$('#consent');if(c)c.hidden=true}}catch(_){}
  const ck=$('#cok');if(ck)ck.onclick=()=>{$('#consent').hidden=true;try{localStorage.setItem('hd-consent','1')}catch(_){}};
  if(CONF.CONTACT_EMAIL&&!/yourdomain\.com/.test(CONF.CONTACT_EMAIL))document.querySelectorAll('.js-email').forEach(a=>{a.textContent=CONF.CONTACT_EMAIL;if(a.tagName==='A')a.href='mailto:'+CONF.CONTACT_EMAIL});
  bindNewsletter();
  initAds();
})();

/* preview-mode notice when no database is connected */
if(!LIVE){
  const b=document.getElementById('badge');if(b)b.hidden=false;
  const l=document.getElementById('legal');if(l)l.insertAdjacentHTML('beforeend',' <span>Preview mode: the site is not connected to its database yet.</span>');
}

/* installable app (PWA): offline fallback only; the service worker never touches ads or the database */
if('serviceWorker' in navigator&&location.protocol==='https:'&&!/^\/admin\.html/.test(location.pathname)){
  addEventListener('load',()=>{navigator.serviceWorker.register('/sw.js').catch(()=>{})});
}
let _ip=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();_ip=e;const b=document.getElementById('installbtn');if(b)b.hidden=false});
addEventListener('appinstalled',()=>{_ip=null;const b=document.getElementById('installbtn');if(b)b.hidden=true});
document.addEventListener('click',async e=>{
  if(!e.target.closest('#installbtn')||!_ip)return;
  _ip.prompt();try{await _ip.userChoice}catch(_){}_ip=null;e.target.closest('#installbtn').hidden=true;
});
