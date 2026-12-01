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
  memberName:read('memberName',''), room:read('room',null), members:read('membersCache',[]), watched:read('watchedCache',[]),
  cloud:null, client:null, userId:null, pending: new Set(), fetching:false,
  recommendation:null, poll:null, channel:null, lastInvite:null, friendSnapshot:read('friendSnapshot',null), lastWatched:read('lastWatched',null), watchedSearch:''
};
const fmt = n => n==null?'—':new Intl.NumberFormat('fa-IR').format(n);
const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s => String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const meta = movie => state.metadata[movie.id] || {};
const metricsReady = movie => Number.isFinite(meta(movie).metascore)&&Number.isFinite(meta(movie).votes);
const passesThreshold = movie => movie.journeySelected===true || movie.palme || movie.awardException===true || movie.curatedException===true || (metricsReady(movie)&&meta(movie).metascore>=70&&meta(movie).votes>=50000);
const localSeen = id => state.localWatched.has(id);
function watching(movie) {
  if(!state.room || !state.userId) return {me:localSeen(movie.id),friend:!!state.friendSnapshot?.seen?.includes(movie.id)};
  const other=state.members.find(m=>m.user_id!==state.userId);
  return {me:state.watched.some(x=>x.user_id===state.userId&&x.film_id===movie.id),friend:!!other&&state.watched.some(x=>x.user_id===other.user_id&&x.film_id===movie.id)};
}
function toast(message){const t=$('toast');t.textContent=message;t.classList.add('visible');clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.remove('visible'),3200)}
function updateStat(){
  $('statTotal').textContent=fmt(MOVIES.length);
  $('statMine').textContent=fmt(MOVIES.filter(m=>watching(m).me).length);
  const friend=state.room&&state.members.length>1;
  const other=state.members.find(m=>m.user_id!==state.userId);
  $('statFriend').textContent=friend?fmt(MOVIES.filter(m=>watching(m).friend).length):'—';
  if(friend&&other) $('statFriend').parentElement.querySelector('.stat-label').textContent=other.display_name+' دیده';
  $('statBoth').textContent=friend?fmt(MOVIES.filter(m=>{const v=watching(m);return v.me&&v.friend}).length):'—';
  $('connectionBadge').classList.toggle('connected',Boolean(state.room&&state.userId));
  $('connectionBadge').lastChild.textContent=state.room&&state.userId?(state.members.length>1?' باشگاه دو نفره':' منتظر دوستت'):' حالت شخصی';
  $('pairBtn').textContent=state.room?'✓ باشگاه ما':'↗ وصل شدن دو نفره';
}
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
  const partner=state.members.find(x=>x.user_id!==state.userId)||(!state.room&&state.friendSnapshot?{display_name:state.friendSnapshot.name}:null);
  const stat=s.me&&s.friend?'<span class="partner-seen both">✓ هر دو دیدیم</span>':s.friend?`<span class="partner-seen">✓ ${esc(partner?.display_name||'دوستت')} دیده</span>`:(partner?`<span class="partner-seen unmarked">○ ${esc(partner.display_name)} تیک نزده</span>`:'');
  return `<article class="movie-card" data-film="${esc(m.id)}"><div class="poster" style="--c1:${colors[0]};--c2:${colors[1]}"><span class="laurel"></span><span class="poster-symbol">${palme?'✳':'✦'}</span><small>${m.year}</small>${image}</div><div class="movie-body"><div class="movie-top"><span class="prize-badge ${palme?'':'other'}" title="${esc(badge)}">${esc(badge)}</span><span class="year">${m.year}</span></div><h3>${esc(m.title)}</h3><p class="director">${esc(m.director)}</p>${m.journeySelected?`<details class="movie-rationale"><summary>✦ چرا این فیلم انتخاب شده؟</summary>${selectionRationale(m)}</details>`:""}<div class="metrics"><span class="metric ${k.metascore==null?'meta-unknown':''}" title="Metacritic"><strong>${k.metascore==null?'—':k.metascore}</strong> META</span><span class="metric" title="آرای ثبت‌شده در IMDb"><strong>${k.votes==null?'—':k.votes>=1000?(k.votes/1000).toFixed(k.votes>=100000?0:1)+'K':k.votes}</strong> VOTES</span></div><div class="movie-actions"><button type="button" data-toggle="${esc(m.id)}" aria-pressed="${s.me}" class="watched-btn ${s.me?'done':''}" ${state.pending.has(m.id)?'disabled':''}>${s.me?'↶ برداشتن تیک':'○ دیدم'}</button>${stat}<a target="_blank" rel="noopener" class="details-link" href="${esc(code)}" aria-label="مشاهده IMDb ${esc(m.title)}">IMDb ↗</a></div></div></article>`;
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
 updateStat();showQualityNotice();
 const movies=eligibleMovies();
 $('movieGrid').innerHTML=movies.map(printMovie).join('');
 $('resultsCount').textContent=`${fmt(movies.length)} فیلم`;
 $('emptyState').hidden=movies.length>0;
 $('movieGrid').querySelectorAll('[data-toggle]').forEach(b=>b.addEventListener('click',()=>toggleWatched(b.dataset.toggle)));
 if(state.recommendation)renderRecommendation(); updateFriendQuick();
}
async function toggleWatched(id){
 if(state.pending.has(id))return;
 const previous=localSeen(id);
 if(!state.room||!state.client){
  if(previous)state.localWatched.delete(id);else state.localWatched.add(id);
  if(previous){if(state.lastWatched===id)state.lastWatched=null;}else state.lastWatched=id;
  store('lastWatched',state.lastWatched);store('localWatched',[...state.localWatched]);render();return;
 }
 const wasSeen=state.watched.some(x=>x.user_id===state.userId&&x.film_id===id);
 state.pending.add(id);
 if(wasSeen)state.watched=state.watched.filter(x=>!(x.user_id===state.userId&&x.film_id===id));
 else state.watched.push({room_id:state.room.room_id,user_id:state.userId,film_id:id});
 render();
 let err;
 try{
  if(wasSeen)({error:err}=await state.client.from('watched').delete().eq('room_id',state.room.room_id).eq('user_id',state.userId).eq('film_id',id));
  else ({error:err}=await state.client.from('watched').insert({room_id:state.room.room_id,user_id:state.userId,film_id:id}));
  if(err)throw err;
  if(wasSeen){if(state.lastWatched===id)state.lastWatched=null;}else state.lastWatched=id;
  store('lastWatched',state.lastWatched);
 }catch(e){toast('ثبت نشد؛ اینترنت یا دسترسی باشگاه رو بررسی کن');
  if(wasSeen)state.watched.push({room_id:state.room.room_id,user_id:state.userId,film_id:id});
  else state.watched=state.watched.filter(x=>!(x.user_id===state.userId&&x.film_id===id));
 }finally{state.pending.delete(id);render()}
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
 $('nameInput').value=state.memberName;$('quickNameInput').value=state.memberName;$('omdbInput').value=state.key;updateFriendStatusSettings();
 updateCloudSettings();$('settingsDialog').showModal();
 if(focus==='omdb')$('omdbInput').focus();
}
function updateCloudSettings(){
 const configured=!!((window.CANNES_CONFIG||{}).supabaseUrl&&(window.CANNES_CONFIG||{}).supabaseAnonKey);
 const hint=$('cloudSetupHint');hint.classList.toggle('success',configured);
 hint.innerHTML=configured?'✓ سرور Supabase در فایل config.js تنظیم شده. می‌تونی باشگاه رو بسازی یا با کد وارد بشی.':'برای فعال شدن بخش دونفره، مقادیر <b>supabaseUrl</b> و <b>supabaseAnonKey</b> رو در فایل <b>config.js</b> وارد کن و اپ رو روی یک آدرس HTTPS منتشر کن. راهنمای گام‌به‌گام در فایل README_FA.md هست.';
 $('createRoomBtn').disabled=!configured||!state.client||!!state.room;
 $('joinRoomBtn').disabled=!configured||!state.client||!!state.room;
 $('roomPanel').hidden=!state.room;
 if(state.room)$('roomCode').textContent=state.room.invite_token;
}
function setCloudMessage(s){$('cloudMessage').textContent=s}
function inviteURL(){const url=new URL(location.href);url.searchParams.set('join',state.room.invite_token);return url.toString()}
async function initCloud(){
 const config=window.CANNES_CONFIG||{};
 if(!config.supabaseUrl||!config.supabaseAnonKey){updateCloudSettings();return}
 try{
  const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
  state.client=createClient(config.supabaseUrl,config.supabaseAnonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
  let {data:{session},error}=await state.client.auth.getSession();
  if(error)throw error;
  if(!session){const res=await state.client.auth.signInAnonymously();if(res.error)throw res.error;session=res.data.session}
  state.userId=session?.user?.id;
  if(!state.userId)throw new Error('احراز هویت ناشناس فعال نیست');
  updateCloudSettings();
  if(state.room)await loadRoom();
  const code=new URL(location.href).searchParams.get('join');
  if(code&&!state.room){openSettings();$('joinPanel').hidden=false;$('joinCode').value=code;setCloudMessage('کد دعوت در فرم قرار گرفت. اسم خودت رو وارد کن و به باشگاه بپیوند.');}
 }catch(e){setCloudMessage('اتصال ابری برقرار نشد: '+(e.message||e));toast('خطا در اتصال ابری؛ حالت شخصی فعاله')}
}
async function createRoom(){
 const name=$('nameInput').value.trim();if(!name){toast('اول اسم خودت رو وارد کن');return}
 if(!state.client)return toast('تنظیمات سرور کامل نیست');
 $('createRoomBtn').disabled=true;setCloudMessage('در حال ایجاد باشگاه…');
 try{
  const {data,error}=await state.client.rpc('create_cannes_room',{p_name:name});if(error)throw error;
  state.memberName=name;store('memberName',name);
  state.room=typeof data==='string'?JSON.parse(data):data;store('room',state.room);
  await loadRoom();setCloudMessage('باشگاه ساخته شد؛ لینک دعوت رو برای دوستت بفرست.');
  await migrateLocal();
 }catch(e){setCloudMessage('خطا: '+e.message)}finally{updateCloudSettings()}
}
async function joinRoom(){
 const name=$('nameInput').value.trim(),code=$('joinCode').value.trim().toLowerCase();
 if(!name||!code){toast('اسم و کد دعوت هر دو لازمن');return}
 $('joinConfirmBtn').disabled=true;setCloudMessage('در حال پیوستن…');
 try{
  const {data,error}=await state.client.rpc('join_cannes_room',{p_invite:code,p_name:name});if(error)throw error;
  state.memberName=name;store('memberName',name);
  state.room=typeof data==='string'?JSON.parse(data):data;store('room',state.room);
  await loadRoom();await migrateLocal();$('joinPanel').hidden=true;setCloudMessage('به باشگاه مشترک وصل شدی!');
  const u=new URL(location.href);u.searchParams.delete('join');history.replaceState(null,'',u);
 }catch(e){setCloudMessage('پیوستن موفق نبود: '+e.message)}finally{$('joinConfirmBtn').disabled=false;updateCloudSettings()}
}
async function migrateLocal(){
 if(!state.client||!state.room||state.localWatched.size===0)return;
 const entries=[...state.localWatched].map(id=>({room_id:state.room.room_id,user_id:state.userId,film_id:id}));
 const {error}=await state.client.from('watched').upsert(entries,{onConflict:'room_id,user_id,film_id'});
 if(!error){state.localWatched.clear();store('localWatched',[]);await loadRoomData()}
}
async function loadRoom(){
 if(!state.room||!state.client)return;
 try{
  await loadRoomData(true);
  if(state.channel){await state.client.removeChannel(state.channel);state.channel=null}
  const id=state.room.room_id;
  state.channel=state.client.channel('cannes-'+id)
    .on('postgres_changes',{event:'*',schema:'public',table:'watched',filter:`room_id=eq.${id}`},()=>loadRoomData())
    .on('postgres_changes',{event:'*',schema:'public',table:'room_members',filter:`room_id=eq.${id}`},()=>loadRoomData())
    .on('postgres_changes',{event:'*',schema:'public',table:'movie_metadata',filter:`room_id=eq.${id}`},()=>loadRoomData())
    .subscribe();
  if(state.poll)clearInterval(state.poll);
  state.poll=setInterval(()=>{if(!document.hidden)loadRoomData()},12000);
  updateCloudSettings();render();
 }catch(e){setCloudMessage('فعلاً نتونستم وضعیت باشگاه رو بگیرم: '+e.message+' — عضویت ذخیره شده و با اتصال مجدد برمی‌گرده.');render()}
}
let loadingRoom=false;
async function loadRoomData(verify=false){
 if(!state.room||!state.client||loadingRoom)return;
 loadingRoom=true;
 try{
  const id=state.room.room_id;
  const [members,watched,scores]=await Promise.all([
   state.client.from('room_members').select('room_id,user_id,display_name').eq('room_id',id),
   state.client.from('watched').select('room_id,user_id,film_id').eq('room_id',id),
   state.client.from('movie_metadata').select('film_id,metascore,votes,imdb_id,poster,updated_at').eq('room_id',id)
  ]);
  if(members.error)throw members.error;if(watched.error)throw watched.error;if(scores.error)throw scores.error;
  if(verify&&!members.data.some(m=>m.user_id===state.userId))throw new Error('این گوشی عضو باشگاه نیست');
  state.members=members.data||[];state.watched=watched.data||[];
  store('membersCache',state.members);store('watchedCache',state.watched);
  let changed=false;
  for(const item of scores.data||[]){
    const time=Date.parse(item.updated_at)||0;
    if(time>(state.metadata[item.film_id]?.updatedAt||0)){
      state.metadata[item.film_id]={metascore:item.metascore,votes:item.votes,imdbID:item.imdb_id,poster:item.poster,updatedAt:time};changed=true;
    }
  }
  if(changed)store('metadata',state.metadata);render();
 }finally{loadingRoom=false}
}
function leaveRoom(){
 if(!confirm('از نمای باشگاه مشترک در این گوشی خارج بشی؟ داده‌های دوستت و باشگاه پاک نمی‌شن.'))return;
 if(state.channel&&state.client)state.client.removeChannel(state.channel);
 if(state.poll)clearInterval(state.poll);
 state.channel=null;state.poll=null;state.room=null;state.members=[];state.watched=[];
 store('room',null);updateCloudSettings();render();toast('به حالت شخصی برگشتی');
}
async function copyInvite(){
 try{await navigator.clipboard.writeText(inviteURL());toast('لینک دعوت کپی شد')}catch{toast('امکان کپی خودکار نبود؛ کد رو دستی بفرست')}
}
async function fetchAllMetadata(){
 if(state.fetching){state.fetching=false;toast('دریافت پس از درخواست‌های در حال اجرا متوقف می‌شه');return}
 const key=$('omdbInput').value.trim()||state.key;
 if(!key){toast('اول کلید رایگان OMDb رو وارد کن');return}
 state.key=key;store('omdbKey',key);state.fetching=true;
 $('syncOmdbBtn').textContent='توقف دریافت';
 const now=Date.now(), list=MOVIES.filter(m=>!state.metadata[m.id]?.updatedAt||(now-state.metadata[m.id].updatedAt)>1000*60*60*24*30);
 let good=0,failed=0,idx=0;const updated=[];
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
    updated.push(m.id);good++;
   }catch(e){failed++;if(/Invalid API key|Request limit|limit reached/i.test(e.message)){state.fetching=false;toast(e.message)}}
   if(idx%5===0){store('metadata',state.metadata);render()}
  }
 };
 try{await Promise.all(Array.from({length:3},()=>token()))}
 finally{
  state.fetching=false;store('metadata',state.metadata);render();$('syncOmdbBtn').textContent='دریافت امتیازها';
  if(state.room&&state.client&&updated.length){
    $('omdbMessage').textContent='در حال اشتراک امتیازها با دوستت…';
    try{
      for(let i=0;i<updated.length;i+=50){
        const rows=updated.slice(i,i+50).map(id=>({room_id:state.room.room_id,film_id:id,metascore:state.metadata[id].metascore,votes:state.metadata[id].votes,imdb_id:state.metadata[id].imdbID,poster:state.metadata[id].poster,updated_at:new Date(state.metadata[id].updatedAt).toISOString()}));
        const {error}=await state.client.from('movie_metadata').upsert(rows,{onConflict:'room_id,film_id'});if(error)throw error;
      }
    }catch(e){toast('امتیازها محلی ذخیره شدن، اما انتقال به باشگاه ناموفق بود')}
  }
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
 const name=$('quickNameInput').value.trim()||state.memberName||'من';
 state.memberName=name;store('memberName',name);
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
 if(state.room&&state.client){el.textContent='حالت همگام‌سازی ابری فعال است؛ وضعیت تیک‌ها از سرور خوانده می‌شه.';return}
 if(!f){el.textContent='هنوز وضعیت دوستت رو وارد نکردی. کد تیک‌های دیده‌شده رو با تلگرام ردوبدل کنین؛ به ثبت‌نام نیاز نیست.';return}
 const total=MOVIES.filter(m=>f.seen.includes(m.id)).length;
 const shared=MOVIES.filter(m=>f.seen.includes(m.id)&&state.localWatched.has(m.id)).length;
 el.textContent=`${f.name} تا آخرین کدی که فرستاده ${fmt(total)} فیلم دیده؛ ${fmt(shared)} فیلم رو هر دوتون دیدین. برای تازه شدن وضعیتش باید کد جدید رو وارد کنی.`;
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
 $('createRoomBtn').onclick=createRoom;
 $('joinRoomBtn').onclick=()=>{$('joinPanel').hidden=!$('joinPanel').hidden};
 $('joinConfirmBtn').onclick=joinRoom;
 $('copyInviteBtn').onclick=copyInvite;
 $('leaveRoomBtn').onclick=leaveRoom;
 $('saveOmdbBtn').onclick=()=>{state.key=$('omdbInput').value.trim();store('omdbKey',state.key);toast('کلید روی این گوشی ذخیره شد')};
 $('syncOmdbBtn').onclick=fetchAllMetadata;
 $('settingsDialog').addEventListener('click',e=>{if(e.target===$('settingsDialog'))$('settingsDialog').close()});
 render();initCloud();
 if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
}
init();
