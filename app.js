/* Home page: latest stories, trending, categories, video, opinion, search and filters. */
const TAGS={1:['Climate','Shipping'],2:['Economy','Interest rates'],3:['AI','Chips'],4:['Oceans','Discovery'],5:['Health','Fitness'],6:['Football'],7:['Film','Awards'],8:['Weather','Climate'],9:['Rail','Travel'],10:['AI','Open source'],11:['Cricket'],12:['Space','Moon'],13:['AI','Hospitals'],14:['Museums','Art'],15:['Climate','Cities'],16:['Payments','Fintech'],101:['Media'],102:['Economy'],103:['Privacy'],104:['Climate','Cities']};
const WXC={'London':[51.51,-0.13],'New York':[40.71,-74.01],'Mumbai':[19.08,72.88],'Tokyo':[35.68,139.69],'Sydney':[-33.87,151.21],'Nairobi':[-1.29,36.82]};
const WCODE={0:'Clear',1:'Mostly clear',2:'Partly cloudy',3:'Overcast',45:'Fog',48:'Fog',51:'Light drizzle',53:'Drizzle',55:'Heavy drizzle',61:'Light rain',63:'Rain',65:'Heavy rain',71:'Light snow',73:'Snow',75:'Heavy snow',80:'Showers',81:'Showers',82:'Heavy showers',95:'Thunderstorm',96:'Thunderstorm',99:'Thunderstorm'};
const LIVEBLOG=[{t:'14:32',x:'Delegates return to the main hall for the final plenary vote.'},{t:'14:05',x:'Draft text circulated: phased targets, review clause after three years.'},{t:'13:40',x:'Industry groups ask for clearer fuel-supply commitments.'},{t:'12:58',x:'Talks resume after a short recess.'}];

let ALL=[],VIDS=[],unit='C',city='London',wx=null;
const st={sec:'top',term:'',ed:'global',tag:'',shown:9};

/* ---------- data ---------- */
function loadSample(){
  const base=Date.now();
  ALL=[...S.map((x,i)=>({...x,id:String(x.id),op:false,views:100-i*5,ts:base-i*36e5,tags:TAGS[x.id]||[],status:'published',fts:0,slug:''})),
       ...OP.map((x,i)=>({...x,id:String(x.id),op:true,views:0,ts:base-(i+20)*36e5,tags:TAGS[x.id]||[],status:'published',fts:0,slug:''}))];
  VIDS=VID.map(v=>({sample:true,id:'s'+v.x,title:v.t,duration:v.d,s:v.s,x:v.x}));
}
async function loadStories(){
  const {data,error}=await sb.from('stories').select('*').eq('status','published').order('created_at',{ascending:false}).limit(300);
  if(error){toast('Could not load stories');return}
  ALL=data.map(fromRow);render();
}
const ytId=u=>{const m=String(u||'').match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/);return m?m[1]:''};
async function loadVideos(){
  const {data}=await sb.from('videos').select('*').order('created_at',{ascending:false}).limit(20);
  VIDS=(data||[]).map(v=>({id:String(v.id),title:String(v.title||''),duration:String(v.duration||''),yt:ytId(v.youtube_url)})).filter(v=>v.yt);
  renderVideos();
}
function stories(){
  const pub=ALL.filter(x=>!x.op&&x.status!=='draft');
  const f=pub.filter(p=>p.featured).sort((a,b)=>b.fts-a.fts)[0];
  return f?[f,...pub.filter(p=>p!==f)]:pub;
}
const opinions=()=>ALL.filter(x=>x.op&&x.status!=='draft');
function pool(){
  const q=st.term.toLowerCase();
  return stories().filter(x=>(st.ed==='global'||x.r==='global'||x.r===st.ed)&&(st.sec==='top'||x.s===st.sec)&&(!st.tag||(x.tags||[]).includes(st.tag))&&(!q||(x.t+' '+x.d+' '+(x.tags||[]).join(' ')).toLowerCase().includes(q)));
}

/* ---------- drawing ---------- */
function spark(sd,up){const R=rnd(sd);let p='',y=12;for(let i=0;i<14;i++){y=Math.max(3,Math.min(21,y+(R()-(up?.42:.58))*7));p+=(i?'L':'M')+(i*5.2).toFixed(1)+' '+y.toFixed(1)}return `<svg viewBox="0 0 70 24" aria-hidden="true"><path d="${p}" fill="none" stroke="${up?'#12945f':'#e03131'}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`}
function tick(){
  const all=stories(),br=all.filter(x=>x.breaking).map(x=>x.t),base=all.slice(0,8).map(x=>x.t).filter(t=>!br.includes(t));
  $('#tkx').textContent=[...br,...base].slice(0,10).join('   \u2022   ')||'Welcome to Horizon Daily';
  $('#tklabel').textContent=br.length?'BREAKING':'LATEST';
}
function syncNav(){
  document.querySelectorAll('.links a[data-k]').forEach(a=>{if(a.dataset.k===st.sec&&!st.term&&!st.tag)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
}
function render(){
  const list=pool(),top=st.sec==='top'&&!st.term&&!st.tag;
  const cnt={};stories().forEach(x=>(x.tags||[]).forEach(t=>cnt[t]=(cnt[t]||0)+1));
  const tg=Object.entries(cnt).sort((a,b)=>b[1]-a[1]).slice(0,9).map(e=>e[0]);
  $('#topics').innerHTML=tg.length?'<span class="tl">Trending</span>'+tg.map(t=>`<button type="button" data-tag="${esc(t)}" aria-pressed="${st.tag===t}">#${esc(t)}</button>`).join(''):'';
  const lead=$('#lead');
  if(top&&list.length){
    const h=list[0],r=list.slice(1).sort((a,b)=>b.views-a.views||b.ts-a.ts).slice(0,5);
    lead.style.display='';
    lead.innerHTML=`<a class="hero" href="${articleUrl(h)}"><span class="img">${art(h,'h')}</span><span class="tx">${chip(h.s)}${h.breaking?' <span class="chip brk">Breaking</span>':''}<h2>${esc(h.t)}</h2><p>${esc(h.d)}</p><span class="meta">${esc(h.a)} \u00B7 ${esc(h.m)} \u00B7 ${h.n} min read</span></span></a>
    <aside class="rail"><h3>Most read</h3>${r.map((x,i)=>`<a class="rk" href="${articleUrl(x)}"><i>${i+1}</i><span><b>${esc(x.t)}</b><small>${SEC[x.s].n} \u00B7 ${esc(x.m)}</small></span></a>`).join('')}</aside>`;
  }else lead.style.display='none';
  const g=top?list.slice(1):list,vis=g.slice(0,st.shown);
  $('#gt').textContent=st.term?`Results for "${st.term}"`:(st.tag?'#'+st.tag:(st.sec==='top'?'Latest':SEC[st.sec].n));
  $('#cnt').textContent=g.length+(g.length===1?' story':' stories');
  const card=x=>`<a class="card" href="${articleUrl(x)}"><span class="img">${art(x)}</span><span class="tx">${chip(x.s)}<h3>${esc(x.t)}</h3><p>${esc(x.d)}</p><span class="meta">${esc(x.a)} \u00B7 ${esc(x.m)}${isSaved(x.id)?' \u00B7 \u2605 Saved':''}</span></span></a>`;
  const empty=LIVE&&!ALL.length?'No stories have been published yet.':'No stories match. Try another word or section.';
  $('#grid').innerHTML=vis.length?vis.map((x,i)=>card(x)+(i===5&&vis.length>6?'<div class="ad-slot adc" data-slot="inarticle" role="complementary" aria-label="Advertisement"><!-- AD SLOT: In-feed ad inside the story grid --><small>Advertisement</small></div>':'')).join(''):`<div class="none">${empty}</div>`;
  const left=g.length-vis.length;
  $('#more').style.display=left>0?'':'none';
  $('#more').textContent=`Load more stories (${left} left)`;
  const tr=stories().slice().sort((a,b)=>b.views-a.views||b.ts-a.ts).slice(0,5);
  $('#trl').innerHTML=tr.map((x,i)=>`<a class="rk" href="${articleUrl(x)}"><i>${i+1}</i><span><b>${esc(x.t)}</b><small>${SEC[x.s].n} \u00B7 ${esc(x.m)}</small></span></a>`).join('')||'<p class="hint">Nothing yet.</p>';
  const cc={};stories().forEach(x=>{cc[x.s]=(cc[x.s]||0)+1});
  $('#catl').innerHTML=Object.keys(SEC).map(k=>`<a href="/?sec=${k}" data-k="${k}"><span>${SEC[k].n}</span><small>${cc[k]||0}</small></a>`).join('');
  tick();renderOpinion();syncNav();
  if(typeof initAds==='function')initAds();
}
function renderOpinion(){
  const cols=['#1f6feb','#0e8a5f','#7a3fd1','#c2255c'],o=opinions();
  $('#opinion').style.display=o.length?'':'none';
  $('#og').innerHTML=o.map((x,i)=>`<a class="op" href="${articleUrl(x)}"><div class="au"><span class="av" style="background:${cols[i%4]}">${esc(String(x.a).split(' ').map(w=>w[0]).slice(0,2).join(''))}</span><span><b>${esc(x.a)}</b><small>${esc(x.role||'Opinion')}</small></span></div><h3>${esc(x.t)}</h3><span class="meta">${x.n} min read</span></a>`).join('');
}
function renderVideos(){
  $('#video').style.display=VIDS.length?'':'none';
  $('#vs').innerHTML=VIDS.map(v=>{
    if(v.sample){const o={id:200+v.x,s:v.s,t:v.title};return `<button class="v" data-v="1" type="button"><span class="img">${art(o)}<span class="play"><b>&#9654;</b></span><span class="dur">${esc(v.duration)}</span></span><h3>${esc(v.title)}</h3></button>`}
    return `<a class="v" target="_blank" rel="noopener" href="https://www.youtube.com/watch?v=${v.yt}"><span class="img"><img src="https://i.ytimg.com/vi/${v.yt}/hqdefault.jpg" alt="${esc(v.title)}" loading="lazy"><span class="play"><b>&#9654;</b></span>${v.duration?`<span class="dur">${esc(v.duration)}</span>`:''}</span><h3>${esc(v.title)}</h3></a>`}).join('');
}
function renderStatic(){
  $('#scores').innerHTML=SCORES.map(x=>`<div class="sc"><span>${x.a}</span><b>${x.sa}</b><span>${x.b}</span><b>${x.sb}</b><small>${x.l} \u00B7 ${x.live?'<span class="live">LIVE</span> ':''}${x.st}</small></div>`).join('');
  $('#mkts').innerHTML=MK.map(x=>`<div class="mr"><span>${x.n}</span>${spark(x.sd,x.c>0)}<span class="${x.c>0?'up':'dn'}">${x.v} ${x.c>0?'\u25B2':'\u25BC'}${Math.abs(x.c).toFixed(2)}%</span></div>`).join('');
  $('#livel').innerHTML=LIVEBLOG.map(l=>`<div class="lv"><b>${l.t}</b><span>${l.x}</span></div>`).join('');
  $('#wxc').innerHTML=Object.keys(WXC).map(c=>`<option>${c}</option>`).join('');
}
async function loadWx(){
  const [la,lo]=WXC[city];$('#wxb').innerHTML='<small>Loading\u2026</small>';
  try{const r=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${la}&longitude=${lo}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code`);const j=await r.json();wx=j.current;renderWx()}
  catch(_){wx=null;$('#wxb').innerHTML='<small>Weather is unavailable right now.</small>'}
}
function renderWx(){
  if(!wx)return;
  const t=unit==='C'?Math.round(wx.temperature_2m):Math.round(wx.temperature_2m*9/5+32);
  $('#wxb').innerHTML=`<div class="wxm"><b>${t}\u00B0${unit}</b><span>${esc(WCODE[wx.weather_code]||'')}</span></div><small>Humidity ${Math.round(wx.relative_humidity_2m)}% \u00B7 Wind ${Math.round(wx.wind_speed_10m)} km/h</small>`;
}
function filtersChanged(){st.shown=9;render()}
function setSec(k){
  st.sec=k;st.tag='';st.term='';$('#q').value='';
  try{history.replaceState(null,'',k==='top'?'/':'/?sec='+k)}catch(_){}
  filtersChanged();
}

/* ---------- events ---------- */
document.addEventListener('click',e=>{
  let b;
  if(b=e.target.closest('a[data-k]')){e.preventDefault();setSec(b.dataset.k);if(!e.target.closest('.links'))scrollTo({top:0,behavior:'smooth'});return}
  if(b=e.target.closest('[data-tag]')){
    const v=b.dataset.tag;st.tag=st.tag===v?'':v;st.sec='top';st.term='';$('#q').value='';
    try{history.replaceState(null,'',st.tag?'/?tag='+encodeURIComponent(st.tag):'/')}catch(_){}
    filtersChanged();return;
  }
  if(e.target.closest('[data-v]')){toast('Demo video: playback is not included in this sample.')}
});
$('#q').addEventListener('input',e=>{st.term=e.target.value.trim();filtersChanged()});
$('#q').form.addEventListener('submit',e=>e.preventDefault());
$('#ed').addEventListener('change',e=>{st.ed=e.target.value;$('#edlabel').textContent=e.target.selectedOptions[0].text+' edition \u00B7 Independent reporting from every corner';filtersChanged()});
$('#more').onclick=()=>{st.shown+=9;render()};
$('#vp').onclick=()=>$('#vs').scrollBy({left:-320,behavior:'smooth'});
$('#vn').onclick=()=>$('#vs').scrollBy({left:320,behavior:'smooth'});
$('#wxc').addEventListener('change',e=>{city=e.target.value;loadWx()});
$('#wxu').onclick=()=>{unit=unit==='C'?'F':'C';renderWx()};

/* ---------- start ---------- */
(async function boot(){
  const P=new URLSearchParams(location.search);
  st.sec=SEC[P.get('sec')]?P.get('sec'):'top';st.term=(P.get('q')||'').trim();st.tag=(P.get('tag')||'').trim();
  $('#q').value=st.term;
  renderStatic();loadWx();
  if(!LIVE){loadSample();render();renderVideos();return}
  render();renderVideos();
  await Promise.all([loadStories(),loadVideos()]);
})();
