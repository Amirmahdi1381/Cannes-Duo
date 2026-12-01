'use strict';
/* Cannes Duo: a fully client-side PWA; cloud pairing is optional and powered by Supabase RLS. */
const $ = id => document.getElementById(id);
const MOVIES = window.CANNES_MOVIES || [];
const APP_KEY = 'cannes-duo-';
const read = (k,fallback) => { try { const s=localStorage.getItem(APP_KEY+k); return s===null?fallback:JSON.parse(s) } catch { return fallback } };
const store = (k,value) => localStorage.setItem(APP_KEY+k,JSON.stringify(value));
const state = {
  metadata: read('metadata',{}), localWatched: new Set(read('localWatched',[])),
  key: read('omdbKey',''), year: read('year',1990), kind:'all',
  search:'', sort:'old', strict:read('strict',true), unwatched:false,
  memberName:read('memberName',''), fetching:false, recommendation:null,
  friendSnapshot:read('friendSnapshot',null), lastWatched:read('lastWatched',null), watchedSearch:''
};
const fmt = n => n==null?'—':new Intl.NumberFormat('fa-IR').format(n);
const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s => String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const meta = movie => state.metadata[movie.id] || {};
const metricsReady = movie => Number.isFinite(meta(movie).metascore)&&Number.isFinite(meta(movie).votes);
const passesThreshold = movie => movie.journeySelected===true || movie.palme || movie.awardException===true || movie.curatedException===true || (metricsReady(movie)&&meta(movie).metascore>=70&&meta(movie).votes>=50000);
const localSeen = id => state.localWatched.has(id);
function watching(movie) {
  if (!account.owner) return {me:localSeen(movie.id), friend:!!state.friendSnapshot?.seen?.includes(movie.id)};
  const doc = account.doc;
  const partner = doc?.snapshot?.partner;
  return {me:!!doc && DuoSync.seen(doc, movie.id),
    friend:!!partner && doc.snapshot.watches.some(row => row.user_id === partner.user_id && row.film_id === movie.id && row.watched)};
}
function toast(message){const t=$('toast');t.textContent=message;t.classList.add('visible');clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.remove('visible'),3200)}
function eligibleMovies(){
  let movies=MOVIES.filter(m=>m.year>=state.year);
  if(state.kind==='palme')movies=movies.filter(m=>m.palme);
  if(state.kind==='awards')movies=movies.filter(m=>!m.palme&&m.prize!=='In Competition');
  if(state.kind==='competition')movies=movies.filter(m=>m.prize==='In Competition');
  if(state.strict)movies=movies.filter(passesThreshold);
  if(state.unwatched)movies=movies.filter(m=>{const s=watching(m);return !s.me&&!s.friend});
  if(state.search){const q=norm(state.search);movies=movies.filter(m=>norm(m.title+' '+m.director+' '+m.prize+' '+m.year).includes(q))}
  const score = m => {const k=meta(m);return (m.palme?1000:0)+(k.metascore||0)*1.8+Math.min((k.votes||0)/20000,35)+(m.year-1990)*.04};
  movies.sort((a,b)=>{
    switch(state.sort){case 'new':return b.year-a.year||a.title.localeCompare(b.title);case 'old':return a.year-b.year||a.title.localeCompare(b.title);case 'meta':return (meta(b).metascore||-1)-(meta(a).metascore||-1);case 'votes':return (meta(b).votes||-1)-(meta(a).votes||-1);default:return score(b)-score(a)}
  });
  return movies;
}
function selectionRationale(m, withLink=true){
 if(!m.journeySelected)return '';
 const festival=esc(m.festivalFact||m.selectionReason||'حضور در جشنواره کن');
 const editorial=esc(m.selectionWhy||'گزیدهٔ مسیر سینمایی کن');
 const source=(typeof m.festivalSource==='string' && /^https:\/\/www\.festival-cannes\.com\//.test(m.festivalSource))
  ?m.festivalSource:`https://www.festival-cannes.com/en/retrospective/${encodeURIComponent(m.year)}/`;
 const k=meta(m);
 let rating;
 if(Number.isFinite(k.metascore)&&Number.isFinite(k.votes)){
  const passes=k.metascore>=70&&k.votes>=50000;
  rating=passes?`معیار عددی تو را هم دارد: متاکریتیک ${esc(k.metascore)} و ${fmt(k.votes)} رأی IMDb.`:
  `از استثناهای آگاهانهٔ فهرست است؛ متاکریتیک ${esc(k.metascore)} و ${fmt(k.votes)} رأی IMDb، ولی اهمیت جشنواره‌ای یا هنری‌اش دلیل حفظ آن است.`;
 } else rating='امتیاز متاکریتیک یا تعداد رأی IMDb هنوز کامل دریافت نشده؛ عددی حدس زده نمی‌شود.';
 return `<div class="rationale-content"><div class="rationale-label">جایزه یا حضور در کن <span>· اطلاعات جشنواره</span></div><p>${festival}</p><div class="rationale-label">چرا ارزش تماشا دارد؟ <span>· انتخاب سینمایی ما</span></div><p>${editorial}</p><div class="rationale-label">سنجش با معیارهای تو <span>· داده‌های OMDb</span></div><p>${rating}</p>${withLink?`<a href="${esc(source)}" rel="noopener noreferrer" target="_blank">بررسی در آرشیو رسمی جشنواره ↗</a>`:''}</div>`;
}
function printMovie(m,index){
  const k=meta(m), s=watching(m);
  const palme=m.palme;
  const palettes=[['#635044','#1a2833'],['#425c5b','#152632'],['#5f485f','#1c2434'],['#6b534e','#2e2d35'],['#3c5968','#192935']];
  const colors=palettes[(m.year+index)%palettes.length];
  const image=typeof k.poster==='string'&&/^https:\/\//.test(k.poster)?`<img loading="lazy" src="${esc(k.poster)}" alt="پوستر ${esc(m.title)}" onerror="this.remove()">`:'';
  const code=k.imdbID?`https://www.imdb.com/title/${encodeURIComponent(k.imdbID)}/`:`https://www.imdb.com/find/?q=${encodeURIComponent(m.title+' '+m.year)}`;
  const badge=palme?'نخل طلا':m.prize==='In Competition'?'بخش مسابقه':m.prize;
  const partner=partnerInfo();
  const stat=s.me&&s.friend?'<span class="partner-seen both">✓ هر دو دیدیم</span>':s.friend?`<span class="partner-seen">✓ ${esc(partner?.display_name||'دوستت')} دیده</span>`:(partner?`<span class="partner-seen unmarked">○ ${esc(partner.display_name)} تیک نزده</span>`:'');
  return `<article class="movie-card" data-film="${esc(m.id)}"><div class="poster" style="--c1:${colors[0]};--c2:${colors[1]}"><span class="laurel"></span><span class="poster-symbol">${palme?'✳':'✦'}</span><small>${m.year}</small>${image}</div><div class="movie-body"><div class="movie-top"><span class="prize-badge ${palme?'':'other'}" title="${esc(badge)}">${esc(badge)}</span><span class="year">${m.year}</span></div><h3>${esc(m.title)}</h3><p class="director">${esc(m.director)}</p>${m.journeySelected?`<details class="movie-rationale"><summary>✦ چرا این فیلم انتخاب شده؟</summary>${selectionRationale(m)}</details>`:""}<div class="metrics"><span class="metric ${k.metascore==null?'meta-unknown':''}" title="Metacritic"><strong>${k.metascore==null?'—':k.metascore}</strong> META</span><span class="metric" title="آرای ثبت‌شده در IMDb"><strong>${k.votes==null?'—':k.votes>=1000?(k.votes/1000).toFixed(k.votes>=100000?0:1)+'K':k.votes}</strong> VOTES</span></div><div class="movie-actions"><button type="button" data-toggle="${esc(m.id)}" aria-pressed="${s.me}" class="watched-btn ${s.me?'done':''}" ${account.owner && !account.doc?'disabled':''}>${s.me?'↶ برداشتن تیک':'○ دیدم'}</button>${stat}<a target="_blank" rel="noopener" class="details-link" href="${esc(code)}" aria-label="مشاهده IMDb ${esc(m.title)}">IMDb ↗</a></div></div></article>`;
}
function showQualityNotice(){
 const unverified= MOVIES.filter(m=>!m.journeySelected&&!m.palme&&!m.awardException&&!m.curatedException&&!metricsReady(m)).length;
 const n=$('qualityNotice');
 if(state.strict && unverified){
  n.hidden=false;n.innerHTML=`از ${fmt(unverified)} فیلمِ آرشیوی خارج از مسیر، هنوز نمره یا تعداد رأی معتبر دریافت نشده. فیلم‌های گزیدهٔ مسیر حتی بدون عدد متاکریتیک از فهرست حذف نمی‌شن. <button type="button" id="openScoreSettings">دریافت امتیازها</button>`;
  $('openScoreSettings').addEventListener('click',()=>openSettings('omdb'));
 }else{n.hidden=true;n.textContent=''}
}
function render(){
 showQualityNotice();
 const movies=eligibleMovies();
 $('movieGrid').innerHTML=movies.map(printMovie).join('');
 $('resultsCount').textContent=`${fmt(movies.length)} فیلم`;
 $('emptyState').hidden=movies.length>0;
 $('movieGrid').querySelectorAll('[data-toggle]').forEach(b=>b.addEventListener('click',()=>toggleWatched(b.dataset.toggle)));
 if(state.recommendation)renderRecommendation(); updateFriendQuick();
}
function toggleWatched(id){
 if (account.owner) return editAccount(doc => DuoSync.toggle(doc, id));
 const previous = localSeen(id);
 if (previous) state.localWatched.delete(id); else state.localWatched.add(id);
 if (!previous) state.lastWatched = id; else if (state.lastWatched === id) state.lastWatched = null;
 store('lastWatched',state.lastWatched); store('localWatched',[...state.localWatched]); render();
}
function chooseFilm(){
 const list=eligibleMovies();const unseen=list.filter(m=>{const s=watching(m);return !s.me&&!s.friend});
 const pool=unseen.length?unseen:list.filter(m=>!watching(m).me);
 if(!pool.length){toast('توی این فیلترها فیلم ندیده‌ای باقی نمونده');return}
 let selected=pool[Math.floor(Math.random()*pool.length)];
 if(pool.length>1&&state.recommendation?.id===selected.id)selected=pool[(pool.indexOf(selected)+1)%pool.length];
 state.recommendation=selected;renderRecommendation();
 $('recommendation').scrollIntoView({behavior:'smooth',block:'center'});
}
function renderRecommendation(){
 const m=state.recommendation;if(!m)return;
 const k=meta(m);
 const detail=`${m.prize==='Palme d’Or'?'برنده نخل طلا':m.prize} • جشنواره ${m.year} • ${m.director}`;
 $('recommendation').hidden=false;
 $('recommendation').innerHTML=`<button class="close-rec" id="closeRec" aria-label="بستن پیشنهاد">×</button><span class="overline">TONIGHT'S PICK · انتخاب امشب</span><h2>${esc(m.title)}</h2><p>${esc(detail)}</p><p>${Number.isFinite(k.metascore)?`<strong>Metacritic ${k.metascore}</strong> · `:''}${Number.isFinite(k.votes)?`${fmt(k.votes)} رأی IMDb`:''}</p><div class="recommendation-actions"><button class="primary" id="rerollBtn" type="button">✦ یه پیشنهاد دیگه</button><button class="secondary" id="shareRecBtn" type="button">↗ فرستادن به دوستم</button></div>`;
 $('closeRec').onclick=()=>{state.recommendation=null;$('recommendation').hidden=true};
 $('rerollBtn').onclick=chooseFilm;
 $('shareRecBtn').onclick=()=>shareSuggestion(m);
}
async function shareSuggestion(m){
 const text=`🎬 پیشنهاد امشب ما: ${m.title} (${m.year}) — ${m.prize} در کن.\nhttps://www.imdb.com/find/?q=${encodeURIComponent(m.title)}`;
 try{if(navigator.share)await navigator.share({title:m.title,text});else {await navigator.clipboard.writeText(text);toast('پیشنهاد فیلم کپی شد')}}catch(e){if(e.name!=='AbortError')toast('امکان اشتراک‌گذاری نیست')}
}
function openSettings(focus){
 $('quickNameInput').value=state.memberName;$('omdbInput').value=state.key;updateFriendStatusSettings();
 accountView();$('settingsDialog').showModal();
 if(focus==='omdb')$('omdbInput').focus();
 if(focus==='account')$('cloudSection').scrollIntoView();
}
async function fetchAllMetadata(){
 if(state.fetching){state.fetching=false;toast('دریافت پس از درخواست‌های در حال اجرا متوقف می‌شه');return}
 const key=$('omdbInput').value.trim()||state.key;
 if(!key){toast('اول کلید رایگان OMDb رو وارد کن');return}
 state.key=key;store('omdbKey',key);state.fetching=true;
 $('syncOmdbBtn').textContent='توقف دریافت';
 const now=Date.now(), list=MOVIES.filter(m=>!state.metadata[m.id]?.updatedAt||(now-state.metadata[m.id].updatedAt)>1000*60*60*24*30);
 let good=0,failed=0,idx=0;
 const token=async()=>{
  while(state.fetching&&idx<list.length){
   const m=list[idx++];
   $('omdbMessage').textContent=`در حال دریافت: ${fmt(idx)} از ${fmt(list.length)} — ${fmt(good)} موفق`;
   try{
    let data=await getOmdb(key,m.lookup,m.year);
    if(data.Response==='False')data=await getOmdb(key,m.lookup,null);
    if(data.Response==='False')throw new Error(data.Error||'not found');
    if(data.Type&&data.Type!=='movie')throw new Error('wrong type');
    const titleMatch=norm(data.Title)===norm(m.lookup)||norm(data.Title)===norm(m.title);
    // Avoid accidentally associating similarly named unrelated movies.
    if(!titleMatch){throw new Error('title mismatch')}
    if(data.Year&&/^\d{4}/.test(data.Year)&&Math.abs(Number(data.Year.slice(0,4))-m.year)>2)throw new Error('year mismatch');
    const score=/^\d+$/.test(data.Metascore||'')?Number(data.Metascore):null;
    const votes=/^[\d,]+$/.test(data.imdbVotes||'')?Number(data.imdbVotes.replaceAll(',','')):null;
    state.metadata[m.id]={metascore:score,votes,imdbID:data.imdbID||null,poster:/^https:\/\//.test(data.Poster||'')?data.Poster:null,updatedAt:Date.now()};
    good++;
   }catch(e){failed++;if(/Invalid API key|Request limit|limit reached/i.test(e.message)){state.fetching=false;toast(e.message)}}
   if(idx%5===0){store('metadata',state.metadata);render()}
  }
 };
 try{await Promise.all(Array.from({length:3},()=>token()))}
 finally{
  state.fetching=false;store('metadata',state.metadata);render();$('syncOmdbBtn').textContent='دریافت امتیازها';
  $('omdbMessage').textContent=`پایان دریافت: ${fmt(good)} موفق · ${fmt(failed)} ناموجود/نامنطبق · ${fmt(list.length)} بررسی‌شده`;
 }
}
async function getOmdb(key,title,year){
 const q=new URLSearchParams({apikey:key,t:title,type:'movie',plot:'short'});
 if(year)q.set('y',String(year));
 const c=new AbortController();const timer=setTimeout(()=>c.abort(),11000);
 try{
  const r=await fetch(`https://www.omdbapi.com/?${q}`,{signal:c.signal});
  if(!r.ok)throw new Error('OMDb error '+r.status);
  const o=await r.json();if(o.Response==='False'&&/Invalid API key|Request limit|limit reached/i.test(o.Error||''))throw new Error(o.Error);
  return o;
 }finally{clearTimeout(timer)}
}

// === Offline friend snapshot exchange, no server or account ===
// Each code contains a version, a catalog fingerprint, a timestamp, a display name,
// and a bitset of watched films. No secrets, network calls or authentication.
function friendFingerprint(){
 let x=2166136261>>>0;
 for(const ch of MOVIES.map(m=>m.id).join('|')) x=Math.imul(x^ch.charCodeAt(0),16777619)>>>0;
 return x>>>0;
}
function encodeFriendStatus(name){
 const encoder=new TextEncoder();let nick=(name||'من').trim().slice(0,20);
 const nickBytes=encoder.encode(nick);
 const bits=Math.ceil(MOVIES.length/8);
 const out=new Uint8Array(10+nickBytes.length+bits);
 const v=new DataView(out.buffer);
 out[0]=3;v.setUint32(1,friendFingerprint(),false);v.setUint32(5,Math.floor(Date.now()/1000),false);
 out[9]=nickBytes.length;out.set(nickBytes,10);
 MOVIES.forEach((m,i)=>{if(watching(m).me)out[10+nickBytes.length+Math.floor(i/8)]|=1<<(i%8)});
 return 'CD3-'+btoa(String.fromCharCode(...out)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function decodeFriendStatus(input){
 const s=String(input||'').trim();
 const m=s.match(/CD3-([A-Za-z0-9_-]+)/);if(!m)throw Error('کد معتبر نیست؛ باید با CD3- شروع بشه');
 const b64=m[1].replace(/-/g,'+').replace(/_/g,'/');
 let raw;try{raw=atob(b64.padEnd(Math.ceil(b64.length/4)*4,'='))}catch{throw Error('کد ناقصه')}
 const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
 if(bytes.length<10||bytes[0]!==3)throw Error('نسخهٔ کد قابل شناسایی نیست');
 const d=new DataView(bytes.buffer),fp=d.getUint32(1,false);
 if(fp!==friendFingerprint())throw Error('فهرست فیلم‌های دو گوشی یکسان نیست؛ هر دو باید اپ رو به‌روز کنین');
 const nameBytes=bytes[9],bits=Math.ceil(MOVIES.length/8);
 if(nameBytes>80||bytes.length!==10+nameBytes+bits)throw Error('کد کامل نیست');
 const name=new TextDecoder('utf-8',{fatal:true}).decode(bytes.slice(10,10+nameBytes)).trim()||'دوستم';
 const seen=MOVIES.filter((m,i)=>Boolean(bytes[10+nameBytes+Math.floor(i/8)]&(1<<(i%8)))).map(m=>m.id);
 const time=d.getUint32(5,false)*1000;
 if(time>Date.now()+600000)throw Error('ساعت گوشی فرستنده درست تنظیم نشده');
 return {name,seen,updatedAt:time};
}
async function copyStatusCode(){
 const name=account.doc?.snapshot?.profile.display_name||$('quickNameInput').value.trim()||state.memberName||'من';
 if(!account.owner){state.memberName=name;store('memberName',name)}
 const code=encodeFriendStatus(name);
 $('myStatusCode').value=code;
 let copied=false;
 try{
  if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(code);copied=true}
 }catch{}
 if(!copied){
  try{const area=$('myStatusCode');area.focus();area.select();copied=!!document.execCommand('copy')}catch{}
 }
 toast(copied?'کد کپی شد؛ در تلگرام برای دوستت بفرست':'کد آماده‌ست؛ متنش رو انتخاب و کپی کن');
}
function importFriendCode(){
 try{
  const snapshot=decodeFriendStatus($('friendCodeInput').value);
  if(state.friendSnapshot?.name===snapshot.name && state.friendSnapshot.updatedAt>snapshot.updatedAt)
    throw Error('این کد قدیمیه؛ کد جدیدتر رو از دوستت بگیر');
  state.friendSnapshot=snapshot;store('friendSnapshot',snapshot);
  render();updateFriendStatusSettings();toast('وضعیت '+snapshot.name+' ذخیره شد');
 }catch(e){$('friendStatusNote').textContent=e.message||'کد واردشده معتبر نیست';toast('کد وضعیت درست وارد نشده')}
}
function clearFriendStatus(){
 if(!confirm('وضعیت دریافت‌شده از دوستت پاک بشه؟ تیک‌های خودت حفظ می‌شن.'))return;
 state.friendSnapshot=null;store('friendSnapshot',null);updateFriendStatusSettings();render();toast('وضعیت دوستت پاک شد');
}
function updateFriendStatusSettings(){
 if(!$('friendStatusNote'))return;
 const f=state.friendSnapshot;
 $('friendStatusNote').textContent=f?`آخرین وضعیت ${f.name}: ${fmt(f.seen.length)} فیلم دیده · دریافت از کد ${new Date(f.updatedAt).toLocaleString('fa-IR')} — برای به‌روزرسانی باید کد تازه بگیری.`:'هنوز وضعیت دوستت رو وارد نکردی. بدون حساب فقط با کد قابل انتقاله و زنده نیست.';
}
function updateFriendQuick(){
 const f=state.friendSnapshot,el=$('friendQuickInfo');if(!el)return;
 if(account.owner){
  const partner=partnerInfo();
  el.textContent=partner ? 'وضعیت تماشای '+partner.display_name+' کنار فیلم‌های آرشیو نمایش داده می‌شه.' : 'برای دیدن تیک‌های دوستت، باشگاه بساز یا کد دعوتش رو وارد کن.';
  return;
 }
 if(!f){el.textContent='هنوز وضعیت دوستت رو وارد نکردی. کد تیک‌های دیده‌شده رو با تلگرام ردوبدل کنین؛ به ثبت‌نام نیاز نیست.';return}
 const total=MOVIES.filter(m=>f.seen.includes(m.id)).length;
 const shared=MOVIES.filter(m=>f.seen.includes(m.id)&&state.localWatched.has(m.id)).length;
 el.textContent=`${f.name} تا آخرین کدی که فرستاده ${fmt(total)} فیلم دیده؛ ${fmt(shared)} فیلم رو هر دوتون دیدین. برای تازه شدن وضعیتش باید کد جدید رو وارد کنی.`;
}


function restoreLocalMarks(ids) {
 if (account.owner) return toast('برای بازیابی روی گوشی، اول از حساب خارج شو.');
 for (const id of ids) state.localWatched.add(id);
 store('localWatched', [...state.localWatched]); render(); accountView();
 toast('تیک‌ها به فهرست شخصی این گوشی اضافه شدن.');
}
function restorePersonalCode() {
 try {
  const snapshot = decodeFriendStatus($('restoreCode').value);
  if (confirm('تیک‌های «'+snapshot.name+'» ('+fmt(snapshot.seen.length)+' فیلم) به فهرست شخصی این گوشی اضافه بشن؟'))
    restoreLocalMarks(snapshot.seen);
 } catch { toast('کد وضعیت معتبر نیست.'); }
}
function setupLegacyRecovery() {
 const members=read('membersCache',[]), rows=read('watchedCache',[]);
 if (!Array.isArray(members) || !Array.isArray(rows)) return;
 for (const member of members) {
  const ids=MOVIES.filter(m => rows.some(r => r.user_id===member.user_id && r.room_id===member.room_id && r.film_id===m.id)).map(m=>m.id);
  if (!ids.length) continue;
  const button=document.createElement('button');
  button.type='button'; button.className='secondary';
  button.textContent=member.display_name+' · '+fmt(ids.length)+' فیلم';
  button.onclick=()=>{if(confirm('این فهرست متعلق به خودته؟ تیک‌های '+member.display_name+' به فهرست شخصی گوشی کپی بشن؟'))restoreLocalMarks(ids)};
  $('legacyMembers').append(button); $('legacyRecovery').hidden=false;
 }
}
function init(){
 if(!MOVIES.length){$('movieGrid').textContent='داده‌های فیلم بارگذاری نشدن';return}
 $('yearFilter').value=String(state.year);$('strictFilter').checked=state.strict;
 $('searchInput').addEventListener('input',e=>{state.search=e.target.value;render()});
 $('yearFilter').addEventListener('change',e=>{state.year=Number(e.target.value);store('year',state.year);render()});
 $('sortFilter').addEventListener('change',e=>{state.sort=e.target.value;render()});
 $('strictFilter').addEventListener('change',e=>{state.strict=e.target.checked;store('strict',state.strict);render()});
 $('unwatchedFilter').addEventListener('change',e=>{state.unwatched=e.target.checked;render()});
 $('categoryFilters').addEventListener('click',e=>{const b=e.target.closest('[data-kind]');if(!b)return;state.kind=b.dataset.kind;$('categoryFilters').querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));render()});
 $('recommendBtn').onclick=chooseFilm;
 $('pairBtn').onclick=()=>openSettings();$('settingsButton').onclick=()=>openSettings();
 $('quickSendStatus').onclick=()=>{openSettings();$('quickNameInput').focus()};
 $('quickImportStatus').onclick=()=>{openSettings();$('friendCodeInput').focus()};
 $('exportStatusBtn').onclick=copyStatusCode;
 $('importStatusBtn').onclick=importFriendCode;
 $('clearFriendBtn').onclick=clearFriendStatus;
 $('watchedSearch').addEventListener('input',e=>{state.watchedSearch=e.target.value;if(typeof JrenderWatched==='function')JrenderWatched()});
 $('quickAccount').onclick=()=>openSettings('account');
 $('restoreCodeBtn').onclick=restorePersonalCode;
 setupLegacyRecovery();
 $('saveOmdbBtn').onclick=()=>{state.key=$('omdbInput').value.trim();store('omdbKey',state.key);toast('کلید روی این گوشی ذخیره شد')};
 $('syncOmdbBtn').onclick=fetchAllMetadata;
 $('settingsDialog').addEventListener('click',e=>{if(e.target===$('settingsDialog'))$('settingsDialog').close()});
 render();initCloud();
 if('serviceWorker'in navigator&&window.isSecureContext && /^https?:$/.test(location.protocol))navigator.serviceWorker.register('./sw.js').catch(()=>{});
}
init();
