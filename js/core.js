/* ---------- расчёт времени намаза (алгоритм PrayTimes) ---------- */
// своё место: пояс берём с телефона каждый раз, а не тот, что был при выборе точки, — иначе после перехода на летнее/зимнее время всё съезжает на час
function loc(){ if(S.city==='geo'&&S.geo) return Object.assign({},S.geo,{tz:devTz()}); return CITIES[S.city]||CITIES.krasnodar; }
function times(y,m,d,Lx){ return calcTimes(y,m,d,Lx||loc(),{method:S.method,madhab:S.madhab,adj:S.adj}); }
const pad=n=>String(n).padStart(2,'0');
const hm=h=>{ let t=Math.round(h*60); t=((t%1440)+1440)%1440; return pad(Math.floor(t/60))+':'+pad(t%60); };
function now(){ return new Date(Date.now()+loc().tz*3600e3); }
const dkey=d=>d.getUTCFullYear()+'-'+pad(d.getUTCMonth()+1)+'-'+pad(d.getUTCDate());
function today(){ const n=now(); return {n,y:n.getUTCFullYear(),m:n.getUTCMonth()+1,d:n.getUTCDate(),key:dkey(n),min:n.getUTCHours()*60+n.getUTCMinutes()+n.getUTCSeconds()/60}; }
function nextPrayer(){
  const T=today(), t=times(T.y,T.m,T.d);
  for(let i=0;i<PR.length;i++){ const m=t[PR[i].id]*60; if(m>T.min) return {i,p:PR[i],at:t[PR[i].id],left:m-T.min}; }
  const tm=new Date(T.n.getTime()+864e5), t2=times(tm.getUTCFullYear(),tm.getUTCMonth()+1,tm.getUTCDate());
  return {i:0,p:PR[0],at:t2.fajr,left:t2.fajr*60+1440-T.min,tomorrow:true};
}
function leftStr(min){ min=Math.max(0,Math.round(min)); const h=Math.floor(min/60), m=min%60; return h===0?'через '+m+' мин':'через '+h+' ч '+m+' мин'; }
const WD=['Воскресенье','Понедельник','Вторник','Среда','Четверг','Пятница','Суббота'];
const MN=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
const hjAdj=d=>new Date((d||now()).getTime()+(S.hijriAdj||0)*864e5);
function hijri(d){ try{ return new Intl.DateTimeFormat('ru-RU-u-ca-islamic-umalqura',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(hjAdj(d)).replace(/[\s ]*г\..*$/,'').replace(' AH',''); }catch(e){ return ''; } }
function hijriParts(d){ try{ const p=new Intl.DateTimeFormat('en-u-ca-islamic-umalqura',{day:'numeric',month:'numeric',year:'numeric',timeZone:'UTC'}).formatToParts(hjAdj(d)); const g=t=>parseInt((p.find(x=>x.type===t)||{}).value||'0',10); return {d:g('day'),m:g('month'),y:g('year')}; }catch(e){ return null; } }
let RAMC=null;
function ramadanInfo(){ const k=today().key+':'+(S.hijriAdj||0); if(RAMC&&RAMC.k===k) return RAMC.v; RAMC={k,v:ramadanInfo0()}; return RAMC.v; }
function ramadanInfo0(){ const n=now(), h=hijriParts(n); if(!h) return {on:false,until:null}; if(h.m===9) return {on:true,day:h.d};
  for(let i=1;i<400;i++){ const x=hijriParts(new Date(n.getTime()+i*864e5)); if(x&&x.m===9&&x.d===1) return {on:false,until:i}; } return {on:false,until:null}; }
const ramOn=()=>ramadanInfo().on||S.ramPreview;

/* ---------- живое небо ---------- */
function sunNow(){ const L=loc(), ms=Date.now(), jd=ms/864e5+2440587.5, sp=sunPos(jd); const utcH=(ms/36e5)%24; const H=15*(utcH+L.lng/15+sp.eqt-12);
  return {alt:das(ds(L.lat)*ds(sp.decl)+dc(L.lat)*dc(sp.decl)*dc(H)), decl:sp.decl, jd}; }
const SKY=[[-90,'#050C16','#0B1C1A'],[-18,'#07111F','#10222A'],[-12,'#0E1A33','#25304B'],[-6,'#1B2B4C','#6A4A60'],[-1,'#2C3F60','#C47C5E'],[3,'#3E6779','#E2A86A'],[10,'#2E7781','#A8CBB4'],[30,'#1F6F86','#8EC6C9'],[90,'#1A6688','#86C2CF']];
function hex2rgb(h){ return [1,3,5].map(i=>parseInt(h.substr(i,2),16)); }
function mix(a,b,t){ const A=hex2rgb(a),B=hex2rgb(b); return 'rgb('+A.map((v,i)=>Math.round(v+(B[i]-v)*t)).join(',')+')'; }
function skyColors(alt){ for(let i=0;i<SKY.length-1;i++){ const [a1,t1,b1]=SKY[i],[a2,t2,b2]=SKY[i+1]; if(alt<=a2){ const t=Math.max(0,Math.min(1,(alt-a1)/(a2-a1))); return [mix(t1,t2,t),mix(b1,b2,t)]; } } return [SKY[8][1],SKY[8][2]]; }
const STARS=(()=>{ let s=7; const r=()=>(s=(s*9301+49297)%233280)/233280; return Array.from({length:34},()=>[r()*100,r()*62,r()*3,r()<.2?3:2]); })();
function moonSvg(){ const ph=fix((Date.now()/864e5+2440587.5-2451550.1)/29.530588853,1); const dx=ph<.5?-32*(ph*2):32*(1-(ph-.5)*2);
  return `<svg width="64" height="64" viewBox="-10 -10 64 64" aria-hidden="true" style="overflow:visible"><defs><radialGradient id="mg"><stop offset="40%" stop-color="#F6EEDC" stop-opacity=".35"/><stop offset="100%" stop-color="#F6EEDC" stop-opacity="0"/></radialGradient><mask id="mm"><rect width="44" height="44" fill="#000"/><circle cx="22" cy="22" r="15" fill="#fff"/><circle cx="${22+dx}" cy="22" r="15" fill="#000"/></mask></defs><circle cx="22" cy="22" r="30" fill="url(#mg)"/><circle cx="22" cy="22" r="15" fill="rgba(246,238,220,.08)"/><circle cx="22" cy="22" r="15" fill="#F6EEDC" mask="url(#mm)"/></svg>`; }
// состояние неба считается один раз и сразу попадает в разметку — иначе новая арка 1,2 с «доезжала» из дневного вида (моргание при отметке)
function skyState(){ const s=sunNow(), [top,bot]=skyColors(s.alt), T=today(), t=times(T.y,T.m,T.d), h=T.min/60, L=loc(), k=S.hero==='window'?.72:1; let sun, left, topP;
  if(s.alt>-4){ const p=Math.max(0,Math.min(1,(h-t.sunrise)/(t.sunset-t.sunrise))), maxA=90-Math.abs(L.lat-s.decl); sun=true; left=(10+80*p); topP=(50-36*Math.max(-.1,s.alt/maxA))*k; }
  else { const nl=24-(t.sunset-t.sunrise); let p=(h>=t.sunset?h-t.sunset:h+24-t.sunset)/nl; p=Math.max(0,Math.min(1,p)); sun=false; left=(12+76*p); topP=(46-30*Math.sin(p*Math.PI))*k; }
  return {cls:s.alt<-6?'isnight':s.alt<2?'isdusk':'', bg:`radial-gradient(120% 90% at 50% 100%, ${bot} 0%, ${top} 70%)`, stars:Math.max(0,Math.min(1,(-s.alt-3)/9)).toFixed(2), sun, left:left.toFixed(2)+'%', top:topP.toFixed(2)+'%'}; }
let SKY0=null;
function paintSky(){
  const bg=document.getElementById('skybg'); if(!bg) return; const st=skyState(), ar=document.getElementById('arch'), orb=document.getElementById('orb');
  bg.style.background=st.bg; if(ar){ ar.classList.toggle('isnight',st.cls==='isnight'); ar.classList.toggle('isdusk',st.cls==='isdusk'); ar.style.setProperty('--sx',st.left); ar.style.setProperty('--sy',st.top); }
  document.getElementById('stars').style.opacity=st.stars;
  const want='orb '+(st.sun?'sun':'moon'); if(orb.className!==want){ orb.className=want; orb.innerHTML=st.sun?'':moonSvg(); }
  orb.style.left=st.left; orb.style.top=st.top;
}

/* ---------- моушн-эффекты ---------- */
const RM=()=>{ try{ return matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(e){ return false; } };
function fxBurst(x,y,n,big){ if(RM()) return; n=n||12; const ring=document.createElement('i'); ring.className='fxring'+(big?' big':''); ring.style.left=x+'px'; ring.style.top=y+'px'; document.body.appendChild(ring); setTimeout(()=>ring.remove(),700);
  for(let i=0;i<n;i++){ const p=document.createElement('i'), a=(i/n)*Math.PI*2+Math.random()*.5, d=(big?80:34)+Math.random()*(big?70:26); p.className='fxp'+(i%3===0?' s':''); p.style.left=x+'px'; p.style.top=y+'px';
    p.style.setProperty('--x',(Math.cos(a)*d).toFixed(1)+'px'); p.style.setProperty('--y',(Math.sin(a)*d).toFixed(1)+'px'); p.style.animationDelay=(Math.random()*.07).toFixed(2)+'s'; document.body.appendChild(p); setTimeout(()=>p.remove(),950); } }
function fxRing(x,y){ if(RM()) return; const o=document.createElement('i'); o.className='fxo'; o.style.left=x+'px'; o.style.top=y+'px'; document.body.appendChild(o); setTimeout(()=>o.remove(),550); }
function fxAt(el,n,big){ if(!el) return; const r=el.getBoundingClientRect(); fxBurst(r.left+r.width/2,r.top+r.height/2,n,big); }
function allDone(){ const st=streak(), w=document.createElement('div'); w.className='alldone';
  w.innerHTML=`<div class="adc"><span class="adi">${ic('crescent',46,1.5)}</span><b>МашаАллах!</b><span>Все 5 намазов сегодня</span>${st>1?`<em>${ic('flame',16,2)}${st} ${plural(st,'день','дня','дней')} подряд</em>`:''}</div>`+Array.from({length:36},()=>`<i style="left:${(Math.random()*100).toFixed(1)}%;--dx:${(Math.random()*90-45).toFixed(0)}px;animation-delay:${(Math.random()*.8).toFixed(2)}s;width:${(4+Math.random()*7).toFixed(0)}px;height:${(4+Math.random()*7).toFixed(0)}px"></i>`).join('');
  w.addEventListener('click',()=>w.remove()); document.body.appendChild(w); snd('all'); hap('ok'); setTimeout(()=>{ const c=w.querySelector('.adi'); if(c) fxAt(c,16,true); },260); setTimeout(()=>w.classList.add('out'),2700); setTimeout(()=>w.remove(),3200); }
function curPrayer(t,T){ let c=null; for(const p of PR){ if(t[p.id]*60<=T.min) c=p; } if(c&&c.id==='fajr'&&t.sunrise*60<=T.min) c=null; return c; }
function shareApp(text){ const url='https://t.me/Namaztreker_bot/app', t=text||'Время намаза, азан, кибла, места для намаза и сборы в Газу — бесплатно и без рекламы'; hap('light');
  const link='https://t.me/share/url?url='+encodeURIComponent(url)+'&text='+encodeURIComponent(t);
  if(tg&&tgv('6.1')){ try{ tg.openTelegramLink(link); return; }catch(e){} }
  if(navigator.share){ navigator.share({text:t,url}).catch(()=>{}); return; } openExt(link); }

/* ---------- исламский календарь ---------- */
const HEVENTS=[[9,1,'Начало Рамадана','Первый день поста. Ночью перед ним — первый таравих'],[9,27,'Ночь Предопределения','Ляйлятуль-Кадр — в одну из последних десяти ночей Рамадана, чаще ждут 27-ю'],[10,1,'Ураза-байрам','Праздник разговения. Закят аль-фитр — до праздничного намаза'],[12,9,'День Арафа','Пост в этот день искупает грехи прошлого и следующего года (Муслим)'],[12,10,'Курбан-байрам','Праздник жертвоприношения, дни ташрика — до 13 Зуль-хиджа'],[1,1,'Исламский Новый год','1 Мухаррама'],[1,10,'Ашура','Желателен пост 9 и 10 или 10 и 11 Мухаррама'],[3,12,'Мавлид','День рождения Пророка ﷺ'],[7,27,'Ночь Мирадж','Ночное путешествие и вознесение Пророка ﷺ'],[8,15,'Ночь Бараат','Середина месяца Шабан']];
let HEV=null;
function hEvents(){ if(HEV&&HEV.k===today().key) return HEV.v; const out=[], n=now(), base=Date.UTC(n.getUTCFullYear(),n.getUTCMonth(),n.getUTCDate()), seen={}; let white=null;
  for(let i=0;i<400;i++){ const d=new Date(base+i*864e5), h=hijriParts(d); if(!h) break;
    if(!white&&h.d>=13&&h.d<=15) white={d,days:i,h};
    for(const e of HEVENTS) if(h.m===e[0]&&h.d===e[1]&&!seen[e[2]]){ seen[e[2]]=1; out.push({d,days:i,h,t:e[2],s:e[3]}); } }
  HEV={k:today().key,v:{list:out,white}}; return HEV.v; }
const HMON=['Мухаррам','Сафар','Раби аль-авваль','Раби ас-сани','Джумада аль-уля','Джумада ас-сания','Раджаб','Шабан','Рамадан','Шавваль','Зуль-ка’да','Зуль-хиджа'];
const daysLeft=n=>n===0?'сегодня':n===1?'завтра':'через '+n+' '+plural(n,'день','дня','дней');
const gDate=d=>d.getUTCDate()+' '+MN[d.getUTCMonth()]+(d.getUTCFullYear()!==now().getUTCFullYear()?' '+d.getUTCFullYear():'');

/* ---------- боковое меню ---------- */
const APPV='2.7-beta';
const LOGO='<svg viewBox="0 0 544 544" width="100%" height="100%" aria-hidden="true"><defs><radialGradient id="lgbg" cx="46%" cy="40%" r="75%"><stop offset="0" stop-color="#2C2724"/><stop offset="1" stop-color="#1A1917"/></radialGradient><mask id="lgcut"><rect width="544" height="544" fill="#fff"/><circle cx="350.3" cy="225" r="153.6" fill="#000"/></mask></defs><rect width="544" height="544" fill="url(#lgbg)"/><circle cx="281.4" cy="268.5" r="182.8" fill="#FFF1E3" mask="url(#lgcut)"/><polygon points="433,202 349.7,282.7 314,393 397.3,312.3" fill="#FF7114"/><polygon points="314,393 397.3,312.3 373.5,297.5" fill="#E35A00"/><circle cx="373.5" cy="297.5" r="13" fill="#FFF1E3"/></svg>';
let dOpen=null;
const DSEC_IC={'Коран':'book','Намаз':'clock','Поклонение':'beads','Рядом и в пути':'compass','Садака':'heart','Приложение':'sliders'};
function drawerAcc(h){ const parts=h.split('<div class="dsec">'); let out=parts[0], tail='', secs=[];
  parts.slice(1).forEach(p=>{ const name=p.slice(0,p.indexOf('</div>')); let body=p.slice(p.indexOf('</div>')+6); const di=body.indexOf('<p class="dver">'); if(di>=0){ tail=body.slice(di); body=body.slice(0,di); } secs.push([name,body]); });
  let open=dOpen; if(open==null){ const ci=secs.findIndex(([n,b])=>b.includes('dli cur')); open=ci>=0?ci:0; }
  secs.forEach(([n,b0],i)=>{ let b=b0; const names=[...b.matchAll(/<span>([^<]+)<\/span>(?:<em>|<\/button>)/g)].map(m=>m[1]); const sub=names.slice(0,3).join(', ')+(names.length>3?'…':'');
    let k=0; b=b.replace(/<button class="dli/g,()=>`<button style="transition-delay:${Math.round(70+k*55*Math.pow(.93,k++))}ms" class="dli`);
    out+=`<div class="dacc ${i===open?'open':''}" data-i="${i}"><button class="dah" data-a="dsec" data-v="${i}" aria-expanded="${i===open}"><span class="ico">${ic(DSEC_IC[n]||'list',18)}</span><span class="col" style="flex:1;min-width:0;gap:1px"><b>${n}</b><small>${esc(sub)}</small></span><span class="dch">${ic('chev',16,2)}</span></button><div class="dgrp"><div>${b}</div></div></div>`; });
  return out+tail; }
function drawerHTML(){ const cur=stack.length?'sub:'+stack[stack.length-1]:'tab:'+tab, it=(i,t,v,badge)=>`<button class="dli ${v===cur?'cur':''}" data-a="dgo" data-v="${v}"><span class="ico">${ic(i,18)}</span><span>${t}</span>${badge?`<em>${badge}</em>`:''}</button>`, np=nextPrayer(), ev=hEvents().list[0];
  return drawerAcc(`<button class="dx" data-a="drawerX" aria-label="Закрыть меню">${ic('plus',22,2)}</button><div class="dh"><span class="dlogo">${LOGO}</span><div class="col" style="gap:3px;min-width:0"><b>Михраб</b><span class="muted" style="font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(placeShort())} · ${esc(hijri())}</span></div></div>
  <button class="dnext" data-a="dgo" data-v="tab:home" style="width:calc(100% - 4px);text-align:left"><span class="muted" style="font-size:12px">Следующий намаз</span><b>${np.p.ru} · ${hm(np.at)}</b><span class="gold" style="font-size:12px;font-weight:800">${leftStr(np.left)}</span></button>
  <div class="dsec">Намаз</div>${it('home','Сегодня','tab:home')}${it('clock','Расписание на месяц','sub:month')}${it('chart','Статистика','sub:stats')}${it('list','Каза-намазы','sub:qada')}${it('bell','Азан и уведомления','sub:adhan')}
  <div class="dsec">Коран</div>${it('book','Коран','sub:quran',S.q&&S.q.last?'продолжить':'')}${it('sparkle','Правила таджвида','sub:tajweed')}${it('bookmark','Хатм','sub:khatm',S.kh&&S.kh.start?Math.round((S.kh.done||0)/604*100)+'%':'')}${it('list','Арабский алфавит','sub:abc')}
  <div class="dsec">Поклонение</div>${it('clock','Окна намаза','sub:timeline')}${it('hand','Как совершать намаз','sub:guide')}${it('book','Азкары','tab:azkar')}${it('beads','Тасбих','tab:tasbih')}${it('sparkle','99 имён Аллаха','sub:names')}${it('star','Исламский календарь','sub:calendar',ev&&ev.days<=14?daysLeft(ev.days):'')}${it('moon','Пост','sub:fast',fastInfo().length?'сегодня':'')}${it('crescent','Рамадан','sub:ramadan',ramadanInfo().on?'идёт':'')}${it('star','Достижения','sub:ach')}${it('sun','Сунна-намазы','sub:sunnah')}
  <div class="dsec">Рядом и в пути</div>${it('card','Закят','sub:zakat')}${it('mosque','Мечети и места для намаза','sub:mosques')}${it('compass','Кибла','sub:qibla')}${it('route','Намаз путника','sub:safar',S.travel?'вкл':'')}
  ${NATIVE?'':`<div class="dsec">Садака</div>${it('heart','Сборы в Газу','tab:gaza')}${it('sparkle','Поддержать создателя','support')}`}
  <div class="dsec">Приложение</div>${CONFIG.beta?it('chat','Сообщить об ошибке','feedback','бета')+it('users','Чат тестеров','testersChat'):''}${it('user','Настройки','tab:profile')}${it('sparkle','Как пользоваться','tourStart')}${it('sound','Звуки','sounds')}${it('share','Поделиться приложением','share')}${it('clock','Отправить время намаза','shareTimes')}${it('sparkle','Карточка дня для сторис','shareDay')}${it('lock','Конфиденциальность','privacy')}
  <p class="dver">«Михраб» ${APPV} · бесплатно и без рекламы<br>Отметки хранятся на телефоне${NATIVE?'':' и в твоём Telegram'}<br><a href="#" data-a="doc" data-v="beta-terms.html" style="color:inherit">Соглашение тестера</a> · <a href="#" data-a="doc" data-v="consent.html" style="color:inherit">Согласие</a></p>`); }
function openDrawer(){ const d=document.getElementById('drawer'), dp=d.querySelector('.dp'); if(d.classList.contains('open')) return; const reopen=mono()-(d._closedAt||-1e9)<450&&dp.children.length;
  if(reopen){ [...dp.children].forEach(e=>{ e.style.transitionDelay='0ms'; }); } else { const h=drawerHTML(); if(dp._h!==h){ dp.innerHTML=h; dp._h=h; } dp.scrollTop=0; /* то же содержимое — не пересобираем список */ [...dp.children].forEach((e,i)=>{ e.style.transitionDelay=Math.round(Math.min(260,50+i*38*Math.pow(.86,i)))+'ms'; }); void dp.offsetWidth; }
  d.classList.add('open'); d.setAttribute('aria-hidden','false'); snd('swipeIn'); hap('light'); try{ if(tgv('6.1')) tg.BackButton.show(); }catch(e){} }
function closeDrawer(){ const d=document.getElementById('drawer'); if(!d.classList.contains('open')) return; d._closedAt=mono(); [...d.querySelector('.dp').children].forEach(e=>{ e.style.transitionDelay='0ms'; }); d.classList.remove('open'); snd('swipeOut'); d.setAttribute('aria-hidden','true'); try{ if(tgv('6.1')&&!stack.length) tg.BackButton.hide(); }catch(e){} }
const menuB=()=>`<button class="menub" data-a="drawer" aria-label="Меню">${ic('menu',22,2)}</button>`;

/* ---------- сбор в Газу: общая статистика (как в Tooba) ---------- */
const mono=()=>(window.performance&&performance.now)?performance.now():Date.now(); /* монотонные часы: перевод времени на телефоне не блокирует нажатия */
let GZ=null, GZT=-1e9;
function gzLoad(force){ if(!CONFIG.apiUrl) return; if(!force&&mono()-GZT<30000) return; GZT=mono();
  fetch(API()+'/gaza').then(r=>r.json()).then(d=>{ if(!d.ok) return; GZ=d; if(tab==='gaza'&&!stack.length){ const l=document.getElementById('gzlive'), f=document.getElementById('gzfeed'); if(l) l.innerHTML=gzLiveHTML(); if(f) f.innerHTML=gzFeedHTML(); } }).catch(()=>{}); }
function gzLiveHTML(){ if(!GZ) return `<div class="gzsum"><b>…</b><span>загружаю сбор</span></div><div class="gzbar"><i style="width:3%"></i></div><div class="gzmeta"><span>&nbsp;</span></div>`;
  if(!GZ.live&&!GZ.total) return `<p class="gzsoon">Помоги за минуту: выбери проверенный фонд и сумму. Каждый перевод — это еда, вода и лекарства для семьи в Газе.</p>`;
  const m=GZ.month, pct=Math.min(100,m.sum/GZ.goal*100);
  return `<div class="gzsum"><b>${fmtNum(m.sum)} ₽</b><span>собрано из ${fmtNum(GZ.goal)} ₽ — цель месяца</span></div><div class="gzbar"><i style="width:${Math.max(2,pct).toFixed(1)}%"></i></div>
  <div class="gzmeta"><span>${ic('users',14)}${m.donors} ${plural(m.donors,'человек помог','человека помогли','человек помогли')}</span><span>всего ${fmtNum(GZ.total)} ₽</span></div>`; }
const ago=ts=>{ const m=Math.round((Date.now()-ts)/6e4); return m<1?'только что':m<60?m+' мин назад':m<1440?Math.round(m/60)+' ч назад':Math.round(m/1440)+' дн назад'; };
const fundShort=id=>{ const f=CONFIG.funds.find(x=>x.id===id); return f?f.short:'фонд'; };
function gzFeedHTML(){ const r=(GZ&&GZ.recent)||[]; if(!r.length&&GZ&&!GZ.live) return `<div class="card hadith"><span class="q">«</span><p>Садака не уменьшает имущество.</p><span class="src">Пророк Мухаммад (мир ему) · Муслим, 2588</span></div>`; if(!r.length) return `<div class="card col" style="align-items:center;text-align:center;gap:6px;padding:20px"><span class="gold">${ic('heart',24)}</span><b>Стань первым в этом месяце</b><span class="muted" style="font-size:13px">После перевода фонду отметь сумму — она появится здесь и в общем сборе.</span></div>`;
  return `<div class="list feed">${r.slice(0,6).map(x=>`<div class="li"><span class="av">${x.name?initials(x.name):ic('heart',15)}</span><div class="col" style="flex:1;gap:2px;min-width:0"><span class="t">${x.name?esc(x.name):'Аноним'}</span><span class="s">${esc(fundShort(x.fund))} · ${ago(x.ts)}</span></div><b class="gold">${fmtNum(x.amount)} ₽</b></div>`).join('')}</div>`; }
let gzSel={fund:null,amount:1000,anon:false};
function gzDonateSheet(fund){ gzSel.fund=fund||gzSel.fund||CONFIG.funds[0].id;
  sheet(`<div class="col" style="align-items:center;text-align:center;gap:4px;margin-bottom:12px"><span class="gold">${ic('heart',32,1.7)}</span><h2 class="h1">Помочь Газе</h2><span class="muted" style="font-size:13px">Выбери фонд и сумму — это займёт минуту</span></div>
  <div class="seg" style="grid-template-columns:repeat(${CONFIG.funds.length},1fr);margin:0 0 6px">${CONFIG.funds.map(f=>`<button class="${gzSel.fund===f.id?'on':''}" data-a="gzFund" data-v="${f.id}">${esc(f.short)}</button>`).join('')}</div>
  <div class="amt">${[300,500,1000,2000,5000,10000].map(n=>`<button class="${gzSel.amount===n?'on':''}" data-a="gzAmt" data-v="${n}">${fmtNum(n)} ₽</button>`).join('')}</div>
  <input id="gzSum" class="inp" type="number" inputmode="numeric" min="10" placeholder="Другая сумма, ₽">
  <button class="li" data-a="gzAnon" style="padding:0 4px;border:0;margin-top:4px"><span class="t" style="font-size:14px">Не показывать моё имя</span><span class="switch ${gzSel.anon?'on':''}" id="gzAnonSw"></span></button>
  <button class="btn gold" data-a="gzGo" style="margin-top:6px">${ic('heart',18,2.2)}Перейти к оплате</button>
  <p class="muted" style="font-size:12px;text-align:center;margin:10px 0 0">Деньги идут напрямую фонду</p>`); }
// Возвращение после оплаты: проверяем статус платежа у ЮKassa. Засчитывается только succeeded.
let gzPoll=null;
function gzResume(){ const p=S.gzPending; if(!p||Date.now()-p.ts<3000) return; if(Date.now()-p.ts>24*3600e3){ S.gzPending=null; save(); return; }
  if(p.pid){ clearTimeout(gzPoll); let n=0; const chk=()=>fetch(API()+'/pay?id='+encodeURIComponent(p.pid)+'&fund='+p.fund).then(r=>r.json()).then(d=>{
      if(!S.gzPending||S.gzPending.pid!==p.pid) return;
      if(d.status==='succeeded'){ S.gzPending=null; gzPersonal(d.amount||p.amount,true); }
      else if(d.status==='canceled'){ S.gzPending=null; save(); toast('Оплата не прошла — деньги не списаны'); hap('warn'); }
      else if(++n<12){ if(n===1) toast('Проверяю оплату…'); gzPoll=setTimeout(chk,3000); } }).catch(()=>{}); chk(); return; }
  if(p.ext&&!document.getElementById('sheet').classList.contains('open')) gzConfirmSheet(); }
function gzConfirmSheet(){ const p=S.gzPending; if(!p) return; const f=CONFIG.funds.find(x=>x.id===p.fund)||{};
  sheet(`<div class="col" style="align-items:center;text-align:center;gap:6px;margin-bottom:12px"><span class="gold">${ic('heart',34,1.6)}</span><h2 class="h1">Получилось помочь?</h2><span class="muted" style="font-size:14px">Отметь сумму — она сохранится в твоём вкладе. Пусть Аллах примет.</span></div>
  <input id="gzSum" class="inp" type="number" inputmode="numeric" min="10" value="${p.amount||''}" placeholder="Сумма, ₽">
  <div class="grid2" style="margin-top:12px"><button class="btn ghost" data-a="gzNo">Не перевёл</button><button class="btn gold" data-a="gzYes">${ic('check',18,2.4)}Перевёл</button></div>`); }
function gzPersonal(amount,confirmed){ S.gz=S.gz||{n:0,sum:0}; S.gz.n++; S.gz.sum+=amount; S.gz.last=Date.now(); S.gzPending=null; save();
  closeSheet(); setTimeout(()=>{ render(); allDoneGaza(amount,confirmed); },250); if(confirmed) gzLoad(true); }
function allDoneGaza(amount,confirmed){ const w=document.createElement('div'); w.className='alldone';
  w.innerHTML=`<div class="adc"><span class="adi">${ic('heart',42,1.8)}</span><b>Джазака Ллаху хайран!</b><span>${fmtNum(amount)} ₽ для семей Газы</span><em>${ic('users',15,2)}Пусть Аллах примет</em></div>`+Array.from({length:36},()=>`<i style="left:${(Math.random()*100).toFixed(1)}%;--dx:${(Math.random()*90-45).toFixed(0)}px;animation-delay:${(Math.random()*.8).toFixed(2)}s;width:${(4+Math.random()*7).toFixed(0)}px;height:${(4+Math.random()*7).toFixed(0)}px"></i>`).join('');
  w.querySelector('b').style.fontSize='30px'; w.addEventListener('click',()=>w.remove()); document.body.appendChild(w); snd('all'); hap('ok'); setTimeout(()=>{ const c=w.querySelector('.adi'); if(c) fxAt(c,16,true); },260); setTimeout(()=>w.classList.add('out'),2900); setTimeout(()=>w.remove(),3400); }

/* ---------- достижения ---------- */
const ACH=[
 ['first','Первый шаг','Отметил первый намаз','check',()=>Object.keys(S.log).some(k=>doneCount(k)>0)],
 ['day5','Полный день','Все 5 намазов за день','sun',()=>Object.keys(S.log).some(k=>doneCount(k)===5)],
 ['week','Неделя','7 дней без пропусков','flame',()=>bestStreak()>=7],
 ['d30','Месяц','30 дней без пропусков','flame',()=>bestStreak()>=30],
 ['d40','Сорок дней','40 дней без пропусков','star',()=>bestStreak()>=40],
 ['azm','Утро с Аллахом','Прочитал все утренние азкары','book',()=>!!(S.flags&&S.flags.azm)],
 ['z1k','Тысяча зикров','1 000 зикров на тасбихе','beads',()=>S.tasbih.total>=1000],
 ['z10k','Десять тысяч','10 000 зикров на тасбихе','beads',()=>S.tasbih.total>=10000],
 ['fast','Постящийся','Отметил первый пост','moon',()=>Object.keys((S.fast||{}).log||{}).length>0],
 ['fast10','Десять постов','10 дней поста','moon',()=>Object.keys((S.fast||{}).log||{}).length>=10],
 ['sadaqa','Садака','Помог Газе','heart',()=>!!(S.gz&&S.gz.n)],
 ['khatm','Хатм','Прочитал весь Коран','crescent',()=>(S.khatm||[]).length===30],
 ['place','Указатель пути','Добавил место для намаза','mosque',()=>!!(S.flags&&S.flags.place)],
 ['share','Зовущий к благу','Поделился приложением','share',()=>!!(S.flags&&S.flags.share)]];
let achBusy=false;
function checkAch(){ if(achBusy) return; achBusy=true; try{ S.ach=S.ach||{}; const fresh=ACH.filter(a=>!S.ach[a[0]]&&a[4]()); if(fresh.length){ fresh.forEach(a=>S.ach[a[0]]=Date.now()); try{ localStorage.setItem(KEY,JSON.stringify(S)); }catch(e){}
    if(S.achInit) setTimeout(()=>achToast(fresh[0]),900); } S.achInit=true; }catch(e){} achBusy=false; }
function achToast(a){ const w=document.createElement('div'); w.className='achT'; w.innerHTML=`<span class="ai">${ic(a[3],22,1.8)}</span><div class="col" style="gap:1px"><span style="font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;opacity:.8">Новое достижение</span><b>${a[1]}</b></div>`;
  w.addEventListener('click',()=>{ w.remove(); push('ach'); }); document.body.appendChild(w); snd('ok'); hap('ok'); setTimeout(()=>fxAt(w.querySelector('.ai'),12),200); setTimeout(()=>w.classList.add('out'),3200); setTimeout(()=>w.remove(),3700); }

/* ---------- пост ---------- */
function fastInfo(){ const T=today(), h=hijriParts(now())||{}, wd=T.n.getUTCDay(), r=[];
  if(h.m===9) r.push('Рамадан — обязательный пост'); if(h.m===12&&h.d===9) r.push('День Арафа'); if(h.m===1&&(h.d===9||h.d===10||h.d===11)) r.push('Ашура'); if(h.d>=13&&h.d<=15) r.push('Белые дни');
  if(wd===1) r.push('Понедельник'); if(wd===4) r.push('Четверг'); return r; }

/* ---------- конец времени текущего намаза ---------- */
function prayerEnd(t,id){ return {fajr:t.sunrise,dhuhr:t.asr,asr:t.maghrib,maghrib:t.isha,isha:24+t.fajr}[id]; }

/* ---------- поделиться расписанием ---------- */
function shareTimes(){ const T=today(), t=times(T.y,T.m,T.d); const lines=[`🕌 Время намаза · ${placeShort()} · ${T.d} ${MN[T.m-1]}`,...PR.map(p=>`${p.ru} — ${hm(t[p.id])}`)];
  lines.splice(2,0,`Восход — ${hm(t.sunrise)}`); shareApp(lines.join('\n')+'\n\nВсё время намаза, азан и кибла — в приложении «Михраб»:'); S.flags=S.flags||{}; S.flags.share=1; save(); }

/* ---------- карточка «Мой день» для сторис (светлая) ---------- */
function dayCard(){ const T=pday(), t=T.t, lg=dayLog(T.key), done=doneCount(T.key), st=streak(), W=1080, H=1920, c=document.createElement('canvas'); c.width=W; c.height=H; const x=c.getContext('2d');
  const g=x.createLinearGradient(0,0,0,H); g.addColorStop(0,'#FBF3E6'); g.addColorStop(.55,'#F6E4CC'); g.addColorStop(1,'#EFC9A0'); x.fillStyle=g; x.fillRect(0,0,W,H);
  const sun=x.createRadialGradient(W*.78,H*.2,10,W*.78,H*.2,420); sun.addColorStop(0,'rgba(255,190,120,.55)'); sun.addColorStop(1,'rgba(255,190,120,0)'); x.fillStyle=sun; x.fillRect(0,0,W,H);
  x.fillStyle='rgba(176,83,42,.10)'; x.beginPath(); x.moveTo(0,H*.82); x.bezierCurveTo(W*.3,H*.74,W*.6,H*.86,W,H*.78); x.lineTo(W,H); x.lineTo(0,H); x.fill();
  x.fillStyle='rgba(176,83,42,.16)'; x.beginPath(); x.moveTo(0,H*.9); x.bezierCurveTo(W*.35,H*.84,W*.7,H*.94,W,H*.88); x.lineTo(W,H); x.lineTo(0,H); x.fill();
  const acc='#B0532A', ink='#2A1C14'; x.textAlign='center';
  x.fillStyle=acc; x.font='800 34px Manrope, system-ui, sans-serif'; x.fillText('МОЙ ДЕНЬ С НАМАЗОМ',W/2,300);
  x.fillStyle=ink; x.font='600 150px Cormorant Garamond, Georgia, serif'; x.fillText(done===5?'5 из 5':done+' из 5',W/2,500);
  x.fillStyle='#6E5A4A'; x.font='500 40px Manrope, system-ui, sans-serif'; x.fillText(`${T.d} ${MN[T.m-1]} · ${hijri()}`,W/2,580);
  PR.forEach((p,i)=>{ const cx=W/2+(i-2)*176, cy=820, ok=!!lg[p.id]; x.beginPath(); x.arc(cx,cy,64,0,Math.PI*2); x.fillStyle=ok?acc:'rgba(255,255,255,.7)'; x.fill(); x.lineWidth=5; x.strokeStyle=ok?acc:'rgba(176,83,42,.35)'; x.stroke();
    if(ok){ x.strokeStyle='#fff'; x.lineWidth=11; x.lineCap='round'; x.lineJoin='round'; x.beginPath(); x.moveTo(cx-24,cy+2); x.lineTo(cx-6,cy+20); x.lineTo(cx+26,cy-16); x.stroke(); }
    x.fillStyle=ink; x.font='700 34px Manrope, system-ui, sans-serif'; x.fillText(p.ru,cx,cy+120); x.fillStyle='#8A7464'; x.font='500 30px Manrope, system-ui, sans-serif'; x.fillText(hm(t[p.id]),cx,cy+164); });
  if(st>0){ x.fillStyle='rgba(176,83,42,.12)'; const bw=560; x.beginPath(); x.roundRect?x.roundRect(W/2-bw/2,1100,bw,110,55):x.rect(W/2-bw/2,1100,bw,110); x.fill(); x.fillStyle=acc; x.font='800 46px Manrope, system-ui, sans-serif'; x.fillText(`🔥 ${st} ${plural(st,'день','дня','дней')} подряд`,W/2,1172); }
  x.fillStyle=ink; x.font='600 64px Cormorant Garamond, Georgia, serif'; x.fillText(done===5?'МашаАллах!':'Ещё не поздно успеть',W/2,1370);
  x.fillStyle='#6E5A4A'; x.font='500 38px Manrope, system-ui, sans-serif'; x.fillText('Время намаза, азан и кибла',W/2,1440); x.fillText('в Telegram: @Namaztreker_bot',W/2,1494);
  return c.toDataURL('image/png'); }
async function shareDay(){ toast('Готовлю карточку…'); await (document.fonts&&document.fonts.ready); const url=dayCard(); S.flags=S.flags||{}; S.flags.share=1; save();
  if(tg&&tg.initData&&tgv('7.8')&&tg.shareToStory){ try{ const r=await fetch(API()+'/card',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({initData:tg.initData,img:url})}); const d=await r.json();
      if(d.ok){ tg.shareToStory(d.url,{text:'Держу намаз вместе с «Михраб» 🤍',widget_link:{url:'https://t.me/Namaztreker_bot/app',name:'Открыть «Михраб»'}}); return; } }catch(e){} }
  try{ const blob=await (await fetch(url)).blob(), file=new File([blob],'namaz-day.png',{type:'image/png'}); if(navigator.canShare&&navigator.canShare({files:[file]})){ await navigator.share({files:[file],text:'Мой день с намазом'}); return; } }catch(e){}
  sheet(`<h2 class="h1" style="margin-bottom:10px">Карточка дня</h2><img src="${url}" alt="Карточка дня" style="width:100%;border-radius:18px;display:block"><p class="muted" style="font-size:13px;text-align:center;margin:10px 0 0">Нажми и удерживай картинку, чтобы сохранить</p>`); }

/* ---------- тасбих на весь экран ---------- */
function tbFull(){ if(tab!=='tasbih') go('tasbih'); const w=document.createElement('div'); w.id='tbfs'; const ph=tbPhrase();
  const C=2*Math.PI*46;
  w.innerHTML=`<button class="x" aria-label="Закрыть">${ic('plus',26,2)}</button><span class="ar" id="fsAr">${ph[0]}</span><span class="ru" id="fsRu">${esc(ph[1])}</span><div class="ring" id="fsRing"><svg viewBox="0 0 100 100"><circle class="bg" cx="50" cy="50" r="46"/><circle class="fg" id="fsArc" cx="50" cy="50" r="46" stroke-dasharray="${C}" stroke-dashoffset="${C*(1-Math.min(1,S.tasbih.n/S.tasbih.target))}"/></svg><b id="fsN">${S.tasbih.n}</b></div><span class="of" id="fsOf">из ${S.tasbih.target}</span><span class="hint">Касайся в любом месте экрана</span>`;
  w.addEventListener('pointerdown',e=>{ if(e.target.closest('.x')){ w.remove(); render(); return; } e.preventDefault(); tbTick(); const n=document.getElementById('fsN'), rg=document.getElementById('fsRing'), arc=document.getElementById('fsArc'), tb=S.tasbih;
    if(n){ n.classList.remove('tick'); void n.offsetWidth; n.classList.add('tick'); }
    const full=tb.n===0&&tb.total>0; if(arc){ arc.style.strokeDashoffset=full?0:C*(1-Math.min(1,tb.n/tb.target)); }
    if(rg){ rg.classList.remove('pulse'); void rg.offsetWidth; rg.classList.add('pulse'); rg.classList.toggle('full',full); if(full){ clearTimeout(rg._t); rg._t=setTimeout(()=>{ rg.classList.remove('full'); if(arc&&S.tasbih.n===0) arc.style.strokeDashoffset=C; },420); } }
    if(!RM()){ const wv=document.createElement('i'); wv.className='wave'; wv.style.left=e.clientX+'px'; wv.style.top=e.clientY+'px'; w.appendChild(wv); setTimeout(()=>wv.remove(),720); } });
  document.body.appendChild(w); hap('medium'); }

/* ---------- трекер ---------- */
function dayTitle(k){ const d=new Date(k+'T00:00:00Z'), P=pday(), rel=k===P.key?'сегодня':k===keyAdd(P.key,-1)?'вчера':''; return `${d.getUTCDate()} ${MN[d.getUTCMonth()]}, ${WD[d.getUTCDay()].toLowerCase()}${rel?' · '+rel:''}`; }
function daySheetHTML(k){ const P=pday(), isT=k===P.key, lg=dayLog(k), [y,m,d]=k.split('-').map(Number), t=times(y,m,d), ex=exDay(k), miss=PR.filter(p=>!lg[p.id]&&(!isT||t[p.id]*60<=P.min));
  return `<h2 class="h1" style="margin-bottom:2px">${dayTitle(k)}</h2><p class="muted" style="font-size:13px;margin:0 0 14px">${ex?'Освобождение от намаза':doneCount(k)+' из 5 отмечено'}</p>
  <div class="tr dtr ${ex?'off':''}">${PR.map(p=>{ const on=!!lg[p.id], fut=isT&&t[p.id]*60>P.min; return `<button data-a="dayTog" data-v="${k}|${p.id}" aria-pressed="${on}" ${fut||ex?'disabled':''}><span class="dot ${on?'done':''} ${fut&&!on?'future':''}">${on?ic('check',22,2.4):''}</span><span class="nm">${p.ru}</span><span class="tm">${hm(t[p.id])}</span></button>`; }).join('')}</div>
  <button class="li" data-a="dayEx" data-v="${k}" style="margin-top:16px;padding:12px 2px;border:0;width:100%"><span class="ico">${ic('moon',18)}</span><div class="col" style="flex:1;text-align:left"><span class="t">Освобождение от намаза</span><span class="s" style="white-space:normal">${isT?'Для сестёр в дни хайда и нифаса. Пока включено, дни не ломают серию.':'В этот день намаз не был обязателен.'}</span></div><span class="switch ${ex?'on':''}"></span></button>
  ${!ex&&!isT&&miss.length&&!lg.qd?`<button class="btn ghost" data-a="dayQada" data-v="${k}" style="margin-top:12px;height:46px">${ic('plus',17,2)}Пропущенные в каза: +${miss.length}</button>`:''}
  ${lg.qd?`<p class="muted" style="font-size:12px;margin:12px 2px 0">Пропущенные этого дня уже добавлены в каза.</p>`:''}`; }
function daySheet(k){ sheet(daySheetHTML(k)); }
function dayRefresh(k){ const sb=document.querySelector('#sheet.open .sb'); if(sb){ const y=sb.scrollTop; sb.innerHTML='<div class="grab"></div>'+daySheetHTML(k); sb.scrollTop=y; } wDirty=true; }
// карточка «Вчера не отмечены»: отметить задним числом или сразу отправить в каза
function yCard(P){ const k=keyAdd(P.key,-1), lg=S.log[k]||{}; if(lg.rv||lg.qd||exDay(k)) return ''; const used=Object.keys(S.log).filter(x=>doneCount(x)>0).sort(); if(!used.length||used[0]>k) return ''; const miss=PR.filter(p=>!lg[p.id]); if(!miss.length) return '';
  return `<div class="card ycard"><div class="between" style="gap:10px;align-items:flex-start"><b style="font-size:14px;line-height:1.35">Вчера не отмечены: ${miss.map(p=>p.ru).join(', ')}</b><button class="ycx" data-a="yDismiss" data-v="${k}" aria-label="Скрыть">${ic('x',16,2)}</button></div><p class="muted" style="font-size:12px;margin:4px 0 12px;line-height:1.45">Совершил — отметь. Пропустил — добавь в каза, чтобы не забыть восполнить.</p><div class="grid2"><button class="btn ghost" data-a="dayOpen" data-v="${k}" style="height:42px">${ic('check',16,2.2)}Отметить</button><button class="btn ghost" data-a="dayQada" data-v="${k}" style="height:42px">${ic('plus',16,2)}В каза +${miss.length}</button></div></div>`; }
/* день намаза длится от Фаджра до следующего Фаджра: после полуночи Иша ещё не закончилась */
function pday(){ const T=today(), t0=times(T.y,T.m,T.d);
  if(T.min<t0.fajr*60){ const n=new Date(T.n.getTime()-864e5), y=n.getUTCFullYear(), m=n.getUTCMonth()+1, d=n.getUTCDate(); return {T,n,y,m,d,key:dkey(n),t:times(y,m,d),min:T.min+1440,shifted:true}; }
  return {T,n:T.n,y:T.y,m:T.m,d:T.d,key:T.key,t:t0,min:T.min,shifted:false}; }
const keyAdd=(k,dd)=>dkey(new Date(Date.parse(k+'T00:00:00Z')+dd*864e5));
function exDay(k){ return !!((S.log[k]||{}).ex)||(!!S.exOn&&!!S.exFrom&&k>=S.exFrom&&k<=pday().key); }
function exOff(){ if(!S.exOn) return; const end=pday().key; for(let k=S.exFrom,i=0;k&&k<end&&i<120;k=keyAdd(k,1),i++){ const d=S.log[k]=S.log[k]||{}; d.ex=1; } S.exOn=false; S.exFrom=null; }
// что предложить отметить: текущий намаз, а между намазами (после восхода) — последний неотмеченный
function markTarget(P,lg){ const cp=curPrayer(P.t,P); if(cp) return lg[cp.id]?null:cp; const past=PR.filter(p=>P.t[p.id]*60<=P.min&&!lg[p.id]); return past.length?past[past.length-1]:null; }
const dayLog=k=>S.log[k]||{};
const doneCount=k=>PR.filter(p=>dayLog(k)[p.id]).length;
function streak(){ const P=pday(); let n=(doneCount(P.key)===5&&!exDay(P.key))?1:0, k=keyAdd(P.key,-1); for(let i=0;i<3650;i++,k=keyAdd(k,-1)){ if(exDay(k)) continue; if(doneCount(k)===5) n++; else break; } return n; }
function bestStreak(){ const ks=Object.keys(S.log).filter(k=>/^\d{4}-\d\d-\d\d$/.test(k)).sort(); if(!ks.length) return 0; let best=0,cur=0; const end=pday().key; for(let k=ks[0],i=0;k<=end&&i<4000;k=keyAdd(k,1),i++){ if(exDay(k)) continue; if(doneCount(k)===5){ cur++; best=Math.max(best,cur); } else if(k!==end) cur=0; } return best; }

/* ---------- иконки ---------- */
const IC={
clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>', menu:'<path d="M4 7h16M4 12h11M4 17h16"/>', chat:'<path d="M4 5h16v11H9l-5 4z"/>',
play:'<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>', pause:'<rect x="6.5" y="5" width="3.6" height="14" rx="1.2" fill="currentColor" stroke="none"/><rect x="13.9" y="5" width="3.6" height="14" rx="1.2" fill="currentColor" stroke="none"/>', x:'<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>', bookmark:'<path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1z"/>', quran:'<path d="M12 6.5v13"/><path d="M12 6.5C10.4 5.2 8.2 4.5 5.5 4.5H3.5v13h2c2.7 0 4.9.7 6.5 2 1.6-1.3 3.8-2 6.5-2h2v-13h-2c-2.7 0-4.9.7-6.5 2z"/>', stop:'<rect x="7" y="7" width="10" height="10" rx="1.6" fill="currentColor"/>', mosque:'<path d="M3.5 20.5h17M5.5 20.5v-6.5h13v6.5M7.5 14a4.5 4.5 0 0 1 9 0M12 6v3.5M10.5 20.5v-3a1.5 1.5 0 0 1 3 0v3M20 20.5V10l-.75-1.5L18.5 10"/>',
home:'<path d="M4 10.5L12 4l8 6.5V20h-5v-6h-6v6H4z"/>', book:'<path d="M5 4.5h9a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h9"/>',
beads:'<circle cx="12" cy="5" r="2"/><circle cx="17.5" cy="9" r="2"/><circle cx="17.5" cy="15" r="2"/><circle cx="12" cy="19" r="2"/><circle cx="6.5" cy="15" r="2"/><circle cx="6.5" cy="9" r="2"/>',
heart:'<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>', user:'<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>',
users:'<circle cx="9" cy="8" r="3.2"/><path d="M3 20a6 6 0 0 1 12 0"/><path d="M16 4.5a3.2 3.2 0 0 1 0 6.3M18 14a6 6 0 0 1 3 6"/>',
check:'<path d="M5 12.5l4.2 4.2L19 7"/>', moon:'<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2.5 12h2M19.5 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
route:'<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h6a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h6"/>',
flame:'<path d="M12 21a6 6 0 0 0 6-6c0-4-3-6-4-10-2 2-3 4-3 6-1-1-2-2-2-3-2 2-3 4-3 7a6 6 0 0 0 6 6z"/>',
lock:'<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', compass:'<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
chart:'<path d="M5 20V11M12 20V5M19 20v-6M3 20h18"/>', list:'<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
bell:'<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>', chev:'<path d="M9 5l7 7-7 7"/>',
star:'<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>', key:'<circle cx="8" cy="15" r="4"/><path d="M11 12l8-8M16 7l3 3"/>',
pin:'<path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/>', plus:'<path d="M12 5v14M5 12h14"/>', minus:'<path d="M5 12h14"/>',
reset:'<path d="M4 12a8 8 0 1 0 2.3-5.6L4 8.7"/><path d="M4 4v4.7h4.7"/>', card:'<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18"/>',
receipt:'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>', sliders:'<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
sparkle:'<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>', map:'<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
search:'<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>', locate:'<circle cx="12" cy="12" r="3.5"/><circle cx="12" cy="12" r="8"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3"/>',
sound:'<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>', vibro:'<rect x="8" y="3.5" width="8" height="17" rx="2"/><path d="M4 8v8M20 8v8"/>',
share:'<path d="M12 15V4M8 8l4-4 4 4"/><path d="M5 13v6h14v-6"/>', crescent:'<path d="M15 3.5A8.5 8.5 0 1 0 20.5 15 7 7 0 0 1 15 3.5z"/><path d="M18.5 4.5l.6 1.5 1.5.6-1.5.6-.6 1.5-.6-1.5-1.5-.6 1.5-.6z"/>',
hand:'<path d="M8 13V6.5a1.5 1.5 0 0 1 3 0V12M11 11V5a1.5 1.5 0 0 1 3 0v6M14 11V6.5a1.5 1.5 0 0 1 3 0V14a6 6 0 0 1-6 6h-.5A5.5 5.5 0 0 1 5 16.5V12a1.5 1.5 0 0 1 3 0"/>'
};
const ic=(n,s=20,w=1.7)=>`<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${IC[n]}</svg>`;
const proBadge=()=>'';
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function plural(n,a,b,c){ const m10=n%10,m100=n%100; if(m10===1&&m100!==11) return a; if(m10>=2&&m10<=4&&(m100<10||m100>=20)) return b; return c; }
const fmtNum=n=>Math.round(n).toLocaleString('ru-RU');

/* ---------- азкары (сверить с имамом перед релизом) ---------- */
const AYATUL_KURSI={t:'Аятуль-Курси',ar:'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَّهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۗ مَن ذَا الَّذِي يَشْفَعُ عِندَهُ إِلَّا بِإِذْنِهِ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَيْءٍ مِّنْ عِلْمِهِ إِلَّا بِمَا شَاءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ ۖ وَلَا يَئُودُهُ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيمُ',
 tl:'Аллаху ля иляха илля хуаль-Хаййуль-Каййум. Ля та’хузуху синатун ва ля наум. Ляху ма фис-самавати ва ма филь-ард. Ман заллязи йашфа’у ’индаху илля би-изних. Йа’ляму ма байна айдихим ва ма хальфахум, ва ля йухитуна би-шай’ин мин ’ильмихи илля би-ма ша’. Васи’а курсиййухус-самавати валь-ард, ва ля йа’удуху хифзухума, ва хуаль-’Алиййуль-’Азым.',
 ru:'Аллах — нет божества, кроме Него, Живого, Вседержителя. Его не одолевают ни дремота, ни сон. Ему принадлежит всё на небесах и на земле. Кто заступится перед Ним без Его позволения? Он знает, что было до людей и что будет после, а они постигают из Его знания лишь то, что Он пожелает. Его Курси объемлет небеса и землю, и не тяготит Его их охрана. Он — Возвышенный, Великий.',n:1,src:'Сура аль-Бакара, 255 · ан-Насаи'};
const QULS={t:'Суры аль-Ихлас, аль-Фаляк и ан-Нас',parts:[
 {h:'Сура аль-Ихлас',ar:'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ۝ قُلْ هُوَ اللَّهُ أَحَدٌ ۝ اللَّهُ الصَّمَدُ ۝ لَمْ يَلِدْ وَلَمْ يُولَدْ ۝ وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ',
  tl:'Бисми-Лляхи-р-Рахмани-р-Рахим. Куль хуа-Ллаху ахад. Аллахус-самад. Лям йалид ва лям йуляд. Ва лям йакул-ляху куфуван ахад.',
  ru:'Во имя Аллаха, Милостивого, Милосердного. Скажи: «Он — Аллах Единый, Аллах Самодостаточный. Он не родил и не был рождён, и нет никого, равного Ему».'},
 {h:'Сура аль-Фаляк',ar:'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ۝ قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ ۝ مِن شَرِّ مَا خَلَقَ ۝ وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ ۝ وَمِن شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ ۝ وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ',
  tl:'Бисми-Лляхи-р-Рахмани-р-Рахим. Куль а’узу би-Раббиль-фаляк. Мин шарри ма халяк. Ва мин шарри гасикын иза вакаб. Ва мин шарри-н-наффасати филь-’укад. Ва мин шарри хасидин иза хасад.',
  ru:'Во имя Аллаха, Милостивого, Милосердного. Скажи: «Прибегаю к защите Господа рассвета от зла того, что Он сотворил, от зла мрака, когда он наступает, от зла колдуний, дующих на узлы, и от зла завистника, когда он завидует».'},
 {h:'Сура ан-Нас',ar:'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ۝ قُلْ أَعُوذُ بِرَبِّ النَّاسِ ۝ مَلِكِ النَّاسِ ۝ إِلَٰهِ النَّاسِ ۝ مِن شَرِّ الْوَسْوَاسِ الْخَنَّاسِ ۝ الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ ۝ مِنَ الْجِنَّةِ وَالنَّاسِ',
  tl:'Бисми-Лляхи-р-Рахмани-р-Рахим. Куль а’узу би-Раббин-нас. Маликин-нас. Иляхин-нас. Мин шарриль-васвасиль-ханнас. Аллязи йувасвису фи судурин-нас. Миналь-джиннати ван-нас.',
  ru:'Во имя Аллаха, Милостивого, Милосердного. Скажи: «Прибегаю к защите Господа людей, Царя людей, Бога людей, от зла искусителя, отступающего при поминании Аллаха, который наущает сердца людей, — от джиннов и людей».'}]};
const AZKAR={ after:[
  {t:'Прощение',ar:'أَسْتَغْفِرُ اللَّهَ',tl:'Астагфиру-Ллах',ru:'Прошу прощения у Аллаха.',n:3,src:'Муслим, 591'},
  {t:'Ты — Мир',ar:'اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ',tl:'Аллахумма Антас-Салям ва минкас-салям, табаракта йа заль-джаляли валь-икрам',ru:'О Аллах, Ты — Мир, и от Тебя мир. Благословен Ты, Обладатель величия и щедрости.',n:1,src:'Муслим, 591'},
  {t:'Единобожие',ar:'لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ، اللَّهُمَّ لَا مَانِعَ لِمَا أَعْطَيْتَ، وَلَا مُعْطِيَ لِمَا مَنَعْتَ، وَلَا يَنْفَعُ ذَا الْجَدِّ مِنْكَ الْجَدُّ',tl:'Ля иляха илля-Ллаху вахдаху ля шарика лях, ляхуль-мульку ва ляхуль-хамду ва хуа ’аля кулли шай’ин кадир. Аллахумма ля мани’а лима а’тайта, ва ля му’тыйа лима мана’та, ва ля йанфа’у заль-джадди минкаль-джадд',ru:'Нет божества, кроме одного Аллаха, у Него нет сотоварищей. Ему — власть и хвала, Он всё может. О Аллах, никто не удержит то, что Ты дал, и никто не даст то, что Ты удержал, и богатство богатого не поможет ему перед Тобой.',n:1,src:'аль-Бухари, 844 · Муслим, 593'},
  {t:'СубханаЛлах',ar:'سُبْحَانَ اللَّهِ',tl:'СубханаЛлах',ru:'Пречист Аллах.',n:33,src:'Муслим, 597'},
  {t:'Альхамдулиллях',ar:'الْحَمْدُ لِلَّهِ',tl:'Альхамду лиЛлях',ru:'Хвала Аллаху.',n:33,src:'Муслим, 597'},
  {t:'Аллаху акбар',ar:'اللَّهُ أَكْبَرُ',tl:'Аллаху акбар',ru:'Аллах велик.',n:33,src:'Муслим, 597'},
  {t:'Сотый зикр',ar:'لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ',tl:'Ля иляха илля-Ллаху вахдаху ля шарика лях, ляхуль-мульку ва ляхуль-хамду ва хуа ’аля кулли шай’ин кадир',ru:'Нет божества, кроме одного Аллаха, у Него нет сотоварищей. Ему — власть и хвала, Он всё может.',n:1,src:'Муслим, 597'},
  Object.assign({},AYATUL_KURSI), Object.assign({},QULS,{n:1,src:'Абу Дауд, 1523 · после Фаджра и Магриба — по 3 раза'})
 ], morning:[
  Object.assign({},AYATUL_KURSI,{src:'аль-Хаким · ан-Насаи'}), Object.assign({},QULS,{n:3,src:'Абу Дауд, 5082 · ат-Тирмизи, 3575'}),
  {t:'Защита именем Аллаха',ar:'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ',tl:'Бисми-Ллахи-ллязи ля йадурру ма’а-смихи шай’ун филь-арди ва ля фис-сама’, ва хуас-Сами’уль-’Алим',ru:'С именем Аллаха, с именем Которого ничто не причинит вреда ни на земле, ни на небе. Он — Слышащий, Знающий.',n:3,src:'Абу Дауд, 5088 · ат-Тирмизи, 3388'},
  {t:'Довольство',ar:'رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ ﷺ نَبِيًّا',tl:'Радыту би-Ллахи Раббан, ва биль-Ислами динан, ва би-Мухаммадин ﷺ набиййа',ru:'Я доволен Аллахом как Господом, исламом как религией и Мухаммадом ﷺ как пророком.',n:3,src:'Абу Дауд, 5072'},
  {t:'Господин просьб о прощении',ar:'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَٰهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَىٰ عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي، فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ',tl:'Аллахумма Анта Рабби, ля иляха илля Ант, халяктани ва ана ’абдук, ва ана ’аля ’ахдика ва ва’дика мастата’т, а’узу бика мин шарри ма сана’т, абу’у ляка би-ни’матика ’аляййа, ва абу’у би-занби, фагфир ли, фа-иннаху ля йагфируз-зунуба илля Ант',ru:'О Аллах, Ты — мой Господь, нет божества, кроме Тебя. Ты сотворил меня, и я — Твой раб. Я держусь завета с Тобой, насколько могу. Прибегаю к Тебе от зла того, что я сделал. Признаю Твою милость ко мне и признаю свой грех — прости меня, ведь никто не прощает грехи, кроме Тебя.',n:1,src:'аль-Бухари, 6306'},
  {t:'Хвала Аллаху',ar:'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',tl:'СубханаЛлахи ва би-хамдих',ru:'Пречист Аллах, и хвала Ему.',n:100,src:'Муслим, 2692'}
 ], evening:[] };
AZKAR.evening=[...AZKAR.morning.slice(0,5),{t:'Совершенные слова',ar:'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ',tl:'А’узу би-калимати-Ллахит-таммати мин шарри ма халяк',ru:'Прибегаю к совершенным словам Аллаха от зла того, что Он сотворил.',n:3,src:'Муслим, 2709'},AZKAR.morning[5]];
const IFTAR_DUA={t:'Дуа при разговении',ar:'ذَهَبَ الظَّمَأُ وَابْتَلَّتِ الْعُرُوقُ وَثَبَتَ الْأَجْرُ إِنْ شَاءَ اللَّهُ',tl:'Захабаз-зама’у, вабталлатиль-’урук, ва сабаталь-аджру ин ша’а-Ллах',ru:'Ушла жажда, увлажнились жилы, и награда утвердилась, если пожелает Аллах.',n:1,src:'Абу Дауд, 2357'};
const MADH={hanafi:{ru:'Ханафитский',g:'ханафитскому',a:'ханафитский'},shafii:{ru:'Шафиитский',g:'шафиитскому',a:'шафиитский'},maliki:{ru:'Маликитский',g:'маликитскому',a:'маликитский'},hanbali:{ru:'Ханбалитский',g:'ханбалитскому',a:'ханбалитский'}};
const mdh=()=>MADH[S.madhab]?S.madhab:'hanafi';
const SAFAR={
 hanafi:{dist:'около 90 км (три дня пути по классике; точную цифру уточни у имама)',qasr:'Сокращение обязательно (ваджиб): Зухр, Аср и Иша — по 2 ракаата. Молиться 4 вместо 2 намеренно нельзя.',jam:'Объединять два намаза в одно время нельзя (кроме Арафата и Муздалифы в хадж). Можно совершить Зухр в конце его времени, а Аср — в начале своего.',stay:'Ты путник, пока не решил остаться в одном месте на 15 дней и больше.',sunna:'Сунны можно оставлять в дороге, но сунну Фаджра и витр (у ханафитов он ваджиб) — не оставляй.'},
 shafii:{dist:'около 81–89 км (два перехода, «мархала»; уточни у имама)',qasr:'Сокращение разрешено (рухса): Зухр, Аср и Иша — по 2 ракаата. Можно молиться и полностью.',jam:'Разрешено объединять Зухр с Асром и Магриб с Иша — во время первого (джам’ ат-такдим) или второго (джам’ ат-та’хир) намаза.',stay:'Статус путника заканчивается, если решил остаться на 4 дня и больше (не считая дней приезда и отъезда).',sunna:'Сунны в дороге желательны, но их можно оставить.'},
 maliki:{dist:'около 80–89 км (48 миль, «четыре бариды»; точную цифру уточни у имама)',qasr:'Сокращение — подтверждённая сунна (сунна муаккада): Зухр, Аср и Иша — по 2 ракаата.',jam:'В пути разрешено объединять Зухр с Асром и Магриб с Иша. Условия у маликитов свои — уточни у имама.',stay:'Статус путника заканчивается, если решил остаться на 4 полных дня (20 обязательных намазов) и больше.',sunna:'Сунну Фаджра (рагиба) и витр в дороге не оставляй, остальные дополнительные — по возможности.'},
 hanbali:{dist:'около 80–89 км (16 фарсахов; точную цифру уточни у имама)',qasr:'Сокращение лучше (сунна): Зухр, Аср и Иша — по 2 ракаата. Полный намаз тоже действителен.',jam:'Разрешено объединять Зухр с Асром и Магриб с Иша — во время первого или второго намаза.',stay:'Если решил остаться больше чем на 4 дня (больше 20 обязательных намазов), сокращать уже нельзя.',sunna:'Регулярные сунны в дороге можно оставить, кроме сунны Фаджра и витра.'}
};

