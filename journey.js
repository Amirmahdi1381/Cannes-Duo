'use strict';
/* Cannes Duo - deterministic festival-year journey with offline-first watch calendar.
   No account, sync, API key, or network is required for the core journey. */
const JKEY = 'journeyV2';
const Jtoday = () => Jiso(new Date());
const Jyear = n => new Intl.NumberFormat('fa-IR',{useGrouping:false}).format(n);
function Jiso(d) { return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-'); }
function Jdate(s) { const [y,m,d] = s.split('-').map(Number); return new Date(y,m-1,d,12); }
function Jplus(s,n) { const d=Jdate(s);d.setDate(d.getDate()+n);return Jiso(d); }
function Jpretty(s) {return new Intl.DateTimeFormat('fa-IR-u-ca-gregory',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(Jdate(s));}
const jdefaults = {start:Jtoday(),interval:3,overrides:{},month:Jtoday().slice(0,7)+'-01',picked:Jtoday()};
const journey = Object.assign({},jdefaults,read(JKEY,{}));
if (!/^\d{4}-\d{2}-\d{2}$/.test(journey.start)) journey.start=Jtoday();
if (![3,4,7].includes(+journey.interval)) journey.interval=3;
if (!journey.overrides || typeof journey.overrides!=='object')journey.overrides={};
if (!/^\d{4}-\d{2}-01$/.test(journey.month))journey.month=jdefaults.month;
function Jsave(){store(JKEY,journey)}

/* Only verifiable offline score data is pre-filled. Values can be updated via OMDb.
   The 1990 Best Actor Cannes winner is a clearly labelled exception to the vote threshold. */
const VERIFIED={
 'cyrano-de-bergerac-1990':{metascore:79,votes:27888,imdbID:'tt0099334'},
 'the-double-life-of-v-ronique-1991':{metascore:86,votes:58000,imdbID:'tt0101765'},
 'the-player-1992':{metascore:86,votes:73282,imdbID:'tt0105151'},
 'naked-1993':{metascore:85,votes:49566,imdbID:'tt0107653'}
};
for(const [id,item] of Object.entries(VERIFIED)){
 if(!state.metadata[id] || (state.metadata[id].metascore==null&&state.metadata[id].votes==null))
  state.metadata[id]={...item,updatedAt:0};
}
store('metadata',state.metadata);

/* Stable, researched selection. OMDb only adds scores/posters, never changes the itinerary. */
function Jeligible(m){return m.journeySelected===true && m.year>=1990 && m.year<=2026}
function Jqueue(){return MOVIES.filter(Jeligible).sort((a,b)=>a.year-b.year || a.journeyOrder-b.journeyOrder)}
function Jseen(m){return watching(m).me;}
function Jcurrent(queue){return queue.findIndex(m=>!Jseen(m));}
function Jdue(m,index){return journey.overrides[m.id]||Jplus(journey.start, (index+1)*journey.interval-1)}
function JdayDiff(a,b){return Math.round((Jdate(a)-Jdate(b))/86400000)}
const JoriginalRender=render;
render=function(){JoriginalRender();Jrender()};
function Jrender(){
 const queue=Jqueue(), ix=Jcurrent(queue), current=ix>=0?queue[ix]:null;
 const completed=queue.filter(Jseen).length;
 JrenderWatched();
 const countYear=current?queue.filter(m=>m.year===current.year):[];
 const remains=current?countYear.filter(m=>!Jseen(m)).length:0;
 $('statTotal').textContent=fmt(queue.length);
 $('statMine').textContent=fmt(completed);
 $('statFriend').textContent=current?Jyear(current.year):'۲۰۲۷';
 $('statBoth').textContent=fmt(remains);
 const overall=Math.round(100*completed/Math.max(1,queue.length));
 const y=current?.year ?? 2026;
 const yfilms=queue.filter(m=>m.year===y), ydone=yfilms.filter(Jseen).length;
 const ypct=Math.round(100*ydone/Math.max(1,yfilms.length));
 $('journeyPercentAll').textContent=fmt(overall)+'٪';
 $('journeyBarAll').style.width=overall+'%';
 $('journeyProgressAllTrack').setAttribute('aria-valuenow',String(overall));
 $('journeyCountAll').textContent=`${fmt(completed)} از ${fmt(queue.length)} فیلم دیده شده`;
 $('journeyRemainingAll').textContent=`${fmt(queue.length-completed)} فیلم باقی مانده`;
 $('journeyYearProgressLabel').textContent='سال '+Jyear(y);
 $('journeyPercentYear').textContent=fmt(ypct)+'٪';
 $('journeyBarYear').style.width=ypct+'%';
 $('journeyProgressYearTrack').setAttribute('aria-valuenow',String(ypct));
 $('journeyCountYear').textContent=`${fmt(ydone)} از ${fmt(yfilms.length)} فیلم سال ${Jyear(y)}`;
 $('journeyNextFilm').textContent=current?current.title:'مسیر فعلی کامل شد!';
 $('journeyNextDate').textContent=current?('موعد تماشا: '+Jpretty(Jdue(current,ix))):'به‌روزرسانی فهرست پس از برگزاری جشنواره ۲۰۲۷';
 const years=[...new Set(queue.map(m=>m.year))];
 $('yearRoadmapHint').textContent=`${fmt(years.length)} دورهٔ دارای فیلم`;
 $('yearRoadmap').innerHTML=years.map(year=>{
   const films=queue.filter(m=>m.year===year),seen=films.filter(Jseen).length;
   const mode=seen===films.length?'done':current?.year===year?'current':'future';
   return `<div class="roadmap-year ${mode}" title="${fmt(seen)} از ${fmt(films.length)} فیلم"><b>${Jyear(year)}</b><span>${mode==='done'?'✓ تکمیل':mode==='current'?'● در حال تماشا':fmt(films.length)+' فیلم'}</span></div>`;
 }).join('');
 const partner=partnerInfo();
 $('partnerProgress').hidden=!partner;
 if(partner){
  const theirs=queue.filter(m=>watching(m).friend).length;
  const together=queue.filter(m=>Jseen(m)&&watching(m).friend).length;
  $('partnerProgress').textContent=partner.display_name+' · '+fmt(theirs)+' از '+fmt(queue.length)+' فیلم | هر دو دیدیم · '+fmt(together)+' از '+fmt(queue.length)+' فیلم';
 }
 $('connectionBadge').textContent=account.doc?.snapshot?.pair?'● باشگاه مشترک':'● مسیر سال‌به‌سال';
 $('pairBtn').textContent='▦ تقویم تماشا';
 const watchedOrdered=queue.filter(Jseen);
 const last=account.owner?account.doc?.lastWatched:state.lastWatched;
 let undoMovie=last?MOVIES.find(m=>m.id===last&&Jseen(m)):null;
 if(!undoMovie)undoMovie=watchedOrdered[watchedOrdered.length-1]||MOVIES.filter(Jseen).at(-1)||null;
 $('journeyUndoBox').hidden=!undoMovie;
 $('journeyUndo').disabled=!undoMovie;
 if(undoMovie){$('lastWatchedTitle').textContent=undoMovie.title; $('journeyUndo').dataset.undo=undoMovie.id}
 else delete $('journeyUndo').dataset.undo;
 const head=$('journey');
 if(!current){
  $('journeyYear').textContent='۲۰۲۷';$('journeyTitle').textContent='تمام فیلم‌های فعلی رو دیدین! 🎉';
  $('journeyDetail').textContent='وقتی برندگان و منتخب‌های جشنواره‌ی ۲۰۲۷ اعلام شدن، نسخه‌ی تازه‌ی فهرست رو اضافه می‌کنیم.';
  $('journeyWhy').innerHTML='';
  $('journeyProgress').textContent=fmt(completed)+' فیلم تکمیل شد';
  $('journeyDue').textContent='سال ۲۰۲۰ نخل طلا نداشت و عمداً در مسیر حذف شده.';
  $('journeyWatched').disabled=true;$('journeyUpNext').textContent='';
  $('customFilmDate').disabled=true;$('saveFilmDate').disabled=true;$('resetFilmDate').disabled=true;
 } else {
  $('journeyYear').textContent=Jyear(current.year);
  $('journeyTitle').textContent=current.title;
  const k=meta(current);
  const type=current.selectionReason||(current.palme?'برنده نخل طلا':'منتخب جشنواره');
  $('journeyDetail').textContent=`${current.director} · جشنواره ${current.year}`;
  $('journeyWhy').innerHTML=selectionRationale(current);
  $('journeyProgress').textContent=`فیلم ${fmt(ix+1)} از ${fmt(queue.length)} · ${fmt(remains)} فیلم تا پایان ${Jyear(current.year)}`;
  const date=Jdue(current,ix), days=JdayDiff(date,Jtoday());
  let dueLabel=days<0?`${fmt(-days)} روز از موعد گذشته`:days===0?'موعد تماشای امروز':`${fmt(days)} روز تا موعد تماشا`;
  $('journeyDue').innerHTML=`<span class="due-dot"></span> ${esc(dueLabel)} <strong>${esc(Jpretty(date))}</strong>${journey.overrides[current.id]?' <small>· تاریخ انتخابی شما</small>':' <small>· زمان‌بندی خودکار</small>'}`;
  $('journeyWatched').disabled=false;$('journeyWatched').textContent='✓ من این فیلم رو دیدم';
  $('customFilmDate').disabled=false;$('saveFilmDate').disabled=false;$('resetFilmDate').disabled=false;
  $('customFilmDate').value=date;
  const inYear=queue.filter(m=>m.year===current.year);
  const html=inYear.map(m=>{const n=queue.indexOf(m);return `<div class="journey-small ${m.id===current.id?'selected':''} ${Jseen(m)?'seen':''}"><span>${Jseen(m)?'✓':m.id===current.id?'◉':'○'}</span><span>${esc(m.title)}</span><small>${esc(m.selectionReason||m.prize)}</small><span>${esc(Jpretty(Jdue(m,n)).split('،')[0])}</span><details class="mini-rationale"><summary>دلیل انتخاب</summary>${selectionRationale(m)}</details></div>`}).join('');
  const nextYear=queue.find(m=>m.year>current.year&&!Jseen(m));
  $('journeyUpNext').innerHTML=`<div class="journey-up-head">مسیر گزیدهٔ ${Jyear(current.year)} · ابتدا نخل طلا</div><p class="friend-next">${partner?(watching(current).friend?'✓ '+esc(partner.display_name)+' این فیلم رو دیده':'○ '+esc(partner.display_name)+' هنوز این فیلم رو تیک نزده'):'برای دیدن وضعیت دوستت، کدش رو از بخش «وضعیت دوست» وارد کن'}</p>${html}<p>${nextYear?'بعد از این سال: '+Jyear(nextYear.year)+' · '+esc(nextYear.title):'در انتهای مسیر فعلی، برندگان ۲۰۲۷ بعداً اضافه می‌شن.'}</p>`;
 }
 $('scheduleStart').value=journey.start;
 $('scheduleInterval').value=String(journey.interval);
 Jcalendar(queue);
}
function Jcalendar(queue){
 const monthStart=Jdate(journey.month),year=monthStart.getFullYear(),month=monthStart.getMonth();
 $('monthLabel').textContent=new Intl.DateTimeFormat('fa-IR-u-ca-gregory',{year:'numeric',month:'long'}).format(monthStart);
 const offset=(monthStart.getDay()+1)%7;
 const end=new Date(year,month+1,0).getDate();
 const numCells=Math.ceil((offset+end)/7)*7;
 const byDate=new Map();
 queue.forEach((m,i)=>{const day=Jdue(m,i);if(!byDate.has(day))byDate.set(day,[]);byDate.get(day).push(m)});
 let grid='';
 for(let i=0;i<numCells;i++){
  const day=i-offset+1;
  if(day<1||day>end){grid+='<span class="calendar-blank"></span>';continue}
  const dt=Jiso(new Date(year,month,day,12)), films=byDate.get(dt)||[];
  const classes=['day-button'];if(dt===Jtoday())classes.push('today');if(dt===journey.picked)classes.push('picked');if(films.length)classes.push('has-film');
  grid+=`<button class="${classes.join(' ')}" type="button" data-day="${dt}" aria-label="${esc(Jpretty(dt))}"><b>${fmt(day)}</b>${films.slice(0,2).map(m=>`<span class="day-film ${Jseen(m)?'completed':''}">${Jseen(m)?'✓ ':''}${esc(m.title)}</span>`).join('')}${films.length>2?`<small>+${fmt(films.length-2)}</small>`:''}</button>`;
 }
 $('calendarGrid').innerHTML=grid;
 const selected=byDate.get(journey.picked)||[];
 $('calendarDayDetail').innerHTML=`<strong>${esc(Jpretty(journey.picked))}</strong> · ${selected.length?selected.map(m=>`<span>${Jseen(m)?'✓ ':''}${esc(m.title)}</span>`).join(' · '):'فیلمی برای این روز ثبت نشده. برای تعیین تاریخ فیلم فعلی، «ثبت تاریخ» رو بزن.'}`;
 $('calendarGrid').querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>{
  journey.picked=b.dataset.day;$('customFilmDate').value=journey.picked;Jsave();Jcalendar(queue);
 });
}
function JrenderWatched(){
 const all=MOVIES.filter(m=>watching(m).me);
 const q=norm(state.watchedSearch);
 const list=all.filter(m=>!q||norm(m.title+' '+m.director+' '+m.year).includes(q)).sort((a,b)=>a.year-b.year||a.journeyOrder-b.journeyOrder||a.title.localeCompare(b.title));
 $('watchedCounter').textContent=`${fmt(all.length)} فیلم دیده‌شده`;
 $('watchedSummary').textContent=fmt(all.length);
 $('watchedTabCount').textContent=fmt(all.length);
 $('watchedEmpty').hidden=all.length>0;
 if(all.length===0)$('watchedEmpty').querySelector('p').textContent='به «مسیر سینمایی ما» برو و اولین فیلم رو تماشا کن؛ بعد اینجا نمایش داده می‌شه.';
 else if(!list.length){$('watchedEmpty').hidden=false;$('watchedEmpty').querySelector('p').textContent='نتیجه‌ای برای جست‌وجوی تو نیست.';}
 $('watchedGrid').innerHTML=list.map((m,i)=>printMovie(m,i)).join('');
 $('watchedGrid').querySelectorAll('[data-toggle]').forEach(b=>b.addEventListener('click',()=>toggleWatched(b.dataset.toggle)));
}
const VIEWS=['journey','calendar','library','watched','friend'];
function navigateTo(view){
 if(!VIEWS.includes(view)) view='journey';
 for(const v of VIEWS){
   $('view'+v[0].toUpperCase()+v.slice(1)).hidden=v!==view;
   const tab=$('tab'+v[0].toUpperCase()+v.slice(1));
   tab.classList.toggle('active',v===view);
   if(v===view) tab.setAttribute('aria-current','page');
   else tab.removeAttribute('aria-current');
 }
 store('activeView',view);
 if(document.scrollingElement) document.scrollingElement.scrollTop=0;
}
for(const v of VIEWS){$('tab'+v[0].toUpperCase()+v.slice(1)).onclick=()=>navigateTo(v)}
function JgotoCalendar(){navigateTo('calendar')}
$('recommendBtn').onclick=()=>{navigateTo('journey');$('journey').scrollIntoView({behavior:'smooth',block:'start'})};
$('pairBtn').onclick=JgotoCalendar;
$('journeyCalendarBtn').onclick=JgotoCalendar;
$('journeyToCalendar').onclick=JgotoCalendar;
$('journeyWatched').onclick=()=>{const q=Jqueue(),i=Jcurrent(q);if(i>=0)toggleWatched(q[i].id)};
$('journeyUndo').onclick=()=>{const id=$('journeyUndo').dataset.undo;if(id&&watching(MOVIES.find(m=>m.id===id)).me)toggleWatched(id)};
$('scheduleStart').addEventListener('change',e=>{if(!e.target.value)return;journey.start=e.target.value;journey.month=journey.start.slice(0,7)+'-01';journey.picked=journey.start;Jsave();Jrender();toast('تاریخ شروع برنامه تغییر کرد')});
$('scheduleInterval').addEventListener('change',e=>{journey.interval=Number(e.target.value);Jsave();Jrender();toast('مهلت تماشای هر فیلم ذخیره شد')});
$('saveFilmDate').onclick=()=>{
 const q=Jqueue(),i=Jcurrent(q);if(i<0)return;
 const value=$('customFilmDate').value;if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return toast('اول یک تاریخ انتخاب کن');
 journey.overrides[q[i].id]=value;journey.picked=value;journey.month=value.slice(0,7)+'-01';Jsave();Jrender();toast('تاریخ دلخواه فیلم ثبت شد');
};
$('resetFilmDate').onclick=()=>{const q=Jqueue(),i=Jcurrent(q);if(i<0)return;delete journey.overrides[q[i].id];Jsave();Jrender();toast('به تاریخ برنامه‌ی خودکار برگشت')};
function JchangeMonth(delta){const d=Jdate(journey.month);d.setMonth(d.getMonth()+delta);journey.month=Jiso(new Date(d.getFullYear(),d.getMonth(),1,12));Jsave();Jcalendar(Jqueue())}
$('monthPrev').onclick=()=>JchangeMonth(-1);$('monthNext').onclick=()=>JchangeMonth(1);
$('goToday').onclick=()=>{journey.month=Jtoday().slice(0,7)+'-01';journey.picked=Jtoday();Jsave();Jcalendar(Jqueue())};
Jrender();
navigateTo(read('activeView','journey'));
