/* ---------- навигация ---------- */
let lastVK='', tab='home', stack=[], zkTab='after', zkCount={};
const TABS=[['home','home','Сегодня'],['azkar','book','Азкары'],['tasbih','beads','Тасбих'],['gaza','heart','Сборы'],['profile','user','Профиль']];
function go_t(t){ tab=t; stack=[]; render(); }
let pendingTab=0, viewMotion;
function go(t){
  if(NATIVE&&t==='gaza') t='quran';
  const changed=tab!==t;
  tab=t; stack=[];
  if(!changed){ render(); window.scrollTo(0,0); return; }
  hap('select');
  renderTabs();
  cancelAnimationFrame(pendingTab);
  pendingTab=requestAnimationFrame(()=>{ render(); window.scrollTo(0,0); });
}
function push(s){ stack.push(s); window.scrollTo(0,0); render(); snd('tap'); hap('select'); }
function pop(){ stack.pop(); render(); window.scrollTo(0,0); }
function toast(t){ const el=document.getElementById('toast'); el.classList.remove('act'); el.textContent=t; el.classList.add('show'); clearTimeout(el._t); el._t=setTimeout(()=>el.classList.remove('show'),2300); }
// тост с кнопкой «Вернуть» — на случай случайного нажатия
function toastUndo(t,fn){ const el=document.getElementById('toast'); el.innerHTML=`<span>${esc(t)}</span><button class="tundo">Вернуть</button>`; el.classList.add('show','act'); clearTimeout(el._t); el.querySelector('.tundo').onclick=e=>{ e.stopPropagation(); fn(); el.classList.remove('show','act'); hap('light'); }; el._t=setTimeout(()=>el.classList.remove('show','act'),4000); }

addEventListener('resize',()=>{ const i=document.querySelector('#tabs .in'); if(i){ i._idx=null; renderTabs(); } });
// «жидкая выпуклость»: при переходе капля растекается низким широким бугром от старой вкладки к новой, собирается и поднимается
let bulgeX=null;
function bulgeTo(x,instant){ const els=[...document.querySelectorAll('#tabs .tbg,#tabs .tbl')]; if(!els.length) return;
  const P=(px,py)=>`0 25px, ${px}px ${py}px`, Z=(w,h)=>`100% calc(100% - 25px), ${w}px ${h}px`;
  const fin={maskPosition:P(x,0),webkitMaskPosition:P(x,0),maskSize:Z(90,26),webkitMaskSize:Z(90,26)};
  if(!instant&&x===bulgeX) return;
  if(instant||bulgeX==null||RM()){ els.forEach(e=>{ e.getAnimations().forEach(a=>a.cancel()); Object.assign(e.style,fin); }); bulgeX=x; return; }
  if(x===bulgeX) return;
  // текущее (возможно, на полпути) — чтобы новое нажатие продолжало с места
  const cs=getComputedStyle(els[0]); const curPos=cs.maskPosition||cs.webkitMaskPosition, curSize=cs.maskSize||cs.webkitMaskSize;
  const m=/,\s*(-?[\d.]+)px\s+(-?[\d.]+)px/.exec(curPos||''), n=/,\s*([\d.]+)px\s+([\d.]+)px/.exec(curSize||'');
  const x0=m?+m[1]:bulgeX, y0=m?+m[2]:0, w0=n?+n[1]:90, h0=n?+n[2]:26;
  const L=Math.min(x0,x), W=Math.abs(x-x0)+Math.max(90,w0*.6), H=12;
  const kf=[{maskPosition:P(x0,y0),webkitMaskPosition:P(x0,y0),maskSize:Z(w0,h0),webkitMaskSize:Z(w0,h0),easing:'cubic-bezier(.33,0,.2,1)'},
            {offset:.42,maskPosition:P(L,26-H),webkitMaskPosition:P(L,26-H),maskSize:Z(W,H),webkitMaskSize:Z(W,H),easing:'cubic-bezier(.2,.9,.25,1)'},
            {maskPosition:P(x,0),webkitMaskPosition:P(x,0),maskSize:Z(90,26),webkitMaskSize:Z(90,26)}];
  els.forEach(e=>{ e.getAnimations().forEach(a=>a.cancel()); Object.assign(e.style,fin); try{ e.animate(kf,{duration:520}); }catch(_){} });
  bulgeX=x; }
function tabX(inn,i){ const b=inn.querySelectorAll('button[data-a="tab"]')[i]; return b?Math.round(b.offsetLeft+b.offsetWidth/2):0; }
// плавающая кнопка: круг над активной вкладкой, иконка внутри; едет transform-ом (только композитор), перенацеливается на ходу
function fabTo(inn,i,instant){ const f=inn.querySelector('.tfab'); if(!f) return; const x=tabX(inn,i);
  if(instant||RM()){ f.style.transition='none'; f.style.transform=`translate3d(${x}px,0,0)`; void f.offsetWidth; f.style.transition=''; }
  else f.style.transform=`translate3d(${x}px,0,0)`;
  fabIcon(f,TABS[i][1]); }
function fabIcon(f,name){ if(f._ic===name) return; f._ic=name; const w=f.querySelector('.fw'); if(!w) return; [...w.children].forEach(o=>{ o.classList.add('out'); setTimeout(()=>o.remove(),260); });
  const n=document.createElement('span'); n.className='fi in'; n.innerHTML=ic(name,22,1.9); w.appendChild(n); requestAnimationFrame(()=>requestAnimationFrame(()=>n.classList.remove('in'))); }
function renderTabs(){ const inn=document.querySelector('#tabs .in'), sig=(S.ui.labels?1:0)+':'+curTheme; let btns=inn.querySelectorAll('button');
  if(inn._sig!==sig||btns.length!==TABS.length){ inn.innerHTML='<i class="tpill" aria-hidden="true"></i><i class="tfab" aria-hidden="true"><span class="fw"></span></i>'+TABS.map(([id,i,l])=>`<button data-a="tab" data-v="${id}" aria-label="${l}"><span class="ti">${ic(i,S.ui.labels?19:20)}</span>${S.ui.labels?`<span class="tl">${l}</span>`:''}</button>`).join(''); inn._sig=sig; inn._idx=null; inn.classList.toggle('lb',!!S.ui.labels); btns=inn.querySelectorAll('button'); }
  const idx=TABS.findIndex(t=>t[0]===tab); btns.forEach((b,i)=>{ b.classList.toggle('on',i===idx); b.setAttribute('aria-current',i===idx?'page':'false'); });
  const p=inn.querySelector('.tpill'); if(inn._idx!==idx){ p.style.transform=`translateX(${idx*100}%)`; if(!TB.drag) fabTo(inn,idx,inn._idx==null); inn._idx=idx; } }
// точечная перерисовка того же экрана: меняем только блоки, которые изменились (отметка намаза не перерисовывает всю главную)
function softRender(){ const v=document.getElementById('view'), sub=stack[stack.length-1], fn=sub?SUB[sub]:VIEWS[tab];
  if((sub||tab)!==lastVK||!fn){ render(); return; }
  const tpl=document.createElement('template'); tpl.innerHTML=fn(); const nw=[...tpl.content.children], old=[...v.children];
  if(nw.length!==old.length){ render(); return; }
  nw.forEach((n,i)=>{ const o=old[i];
    if(o.id==='arch'&&n.id==='arch'){ const oc=o.querySelector('.archc'), nc=n.querySelector('.archc'); if(oc&&nc&&oc.innerHTML!==nc.innerHTML) oc.replaceWith(nc); return; }
    if(o.outerHTML===n.outerHTML) return;
    n.querySelectorAll('[data-keep]').forEach(k=>{ const ok=k.id&&o.querySelector('#'+k.id); if(ok) k.replaceWith(ok); });
    if(o.matches('[data-keep]')&&o.id===n.id) return;
    o.replaceWith(n); });
  if(!sub&&tab==='home'){ paintSky(SKY0); ayahDayFill(); }
  try{ qAfterRender(); }catch(e){ errLog(e,'qAfterRender'); } }
function render(){
  cancelAnimationFrame(pendingTab); pendingTab=0;
  const v=document.getElementById('view'), sub=stack[stack.length-1];
  if(sub!=='qibla'){ stopCompass(); if(QMap){ try{QMap.remove()}catch(e){} QMap=null; } }
  v.innerHTML=sub?SUB[sub]():VIEWS[tab]();
  const vk=sub||tab, changed=vk!==lastVK;
  if(changed){
    lastVK=vk;
    if(viewMotion) viewMotion.cancel();
    // Одно движение на весь экран без принудительного пересчёта разметки.
    if(!RM()&&v.animate&&!liteOn()) viewMotion=v.animate([
      {opacity:.35,transform:'translateY(7px)'},{opacity:1,transform:'none'}
    ],{duration:200,easing:'cubic-bezier(.2,.8,.25,1)'});
  }
  renderTabs();
  if(changed&&!sub){ const b=document.querySelector('#tabs button.on'); if(b) b.classList.add('bump'); }
  if(tgv('6.1')){ try{ sub?tg.BackButton.show():tg.BackButton.hide(); }catch(e){} }
  v.classList.toggle('vhome',!sub&&tab==='home');
  if(!sub&&tab==='home'){ mqNearCard(); ayahDayFill(); setTimeout(maybeTour,900); }
  try{ qAfterRender(); }catch(e){ errLog(e,'qAfterRender'); }
  if(!sub&&tab==='tasbih') bindBeads();
  if(sub==='qibla') afterQibla();
  if(sub==='mosques'){ mqLoad(); setTimeout(mqMapDraw,30); } else if(MQMap){ try{MQMap.remove()}catch(e){} MQMap=null; }
  if(!sub&&tab==='gaza'){ gzLoad(); if(S.gzPending) setTimeout(gzResume,500); }
  if(!sub&&tab==='gaza'&&S.celebrate){ S.celebrate=false; save(); setTimeout(celebrate,250); }
}
const topBar=(title,sub)=>`<div class="top"><button class="back" data-a="back" aria-label="Назад">${ic('chev',20,2)}</button><div class="col"><h1 class="h1" style="font-size:26px">${title}</h1>${sub?`<span class="muted" style="font-size:13px">${sub}</span>`:''}</div></div>`;
const step=(n,t,s)=>`<div class="step"><b>${n}</b><div class="col"><span style="font-weight:700">${t}</span><span class="muted" style="font-size:13px">${s}</span></div></div>`;
const sCard=(i,t,s)=>`<div class="card row" style="align-items:flex-start;gap:12px"><span class="gold" style="display:flex;margin-top:2px">${ic(i,20)}</span><div class="col"><b style="font-size:14px">${t}</b><span class="muted" style="font-size:13px">${s}</span></div></div>`;
const toolLi=(i,t,s,sub,free)=>`<button class="li" data-a="${free?'push':'pro'}" data-v="${sub}"><span class="ico">${ic(i,18)}</span><div class="col" style="flex:1"><span class="t">${t}</span><span class="s">${s}</span></div>${free||isPro()?`<span class="chev">${ic('chev',16)}</span>`:proBadge()}</button>`;
const locLabel=()=>S.city==='geo'?(S.geo&&S.geo.ru||'Моё место'):loc().ru;
// Короткое название места для шапки: город вместо длинного адреса
function shortPlace(label){ if(!label) return 'Моё место'; const parts=String(label).split(',').map(x=>x.trim()).filter(Boolean).filter(x=>!/(край|област|республик|округ|район|Россия)/i.test(x)&&!/^\d/.test(x));
  const city=parts.length>1?parts[parts.length-1]:parts[0]; return city&&city.length<=22?city:(city||'').slice(0,20)+'…'; }
const placeShort=()=>S.city==='geo'?shortPlace(S.geo&&S.geo.ru):loc().ru;

/* ---------- данные джамаата ---------- */
const DEMO_FRIENDS=[{name:'Брат',streak:12,today:4},{name:'Амир',streak:5,today:5},{name:'Ислам',streak:0,today:2},{name:'Муса',streak:31,today:5}];
let FRIENDS=null;
function friends(){ if(FRIENDS) return FRIENDS; if(!CONFIG.jamaat) return [];
  FRIENDS=[]; fetch(CONFIG.apiUrl.replace(/\/$/,'')+'/friends',{headers:{'X-Init-Data':tg?tg.initData:''}}).then(r=>r.json()).then(d=>{ FRIENDS=d.friends||[]; render(); }).catch(()=>{}); return FRIENDS; }
const initials=n=>esc(String(n).trim().slice(0,1).toUpperCase());

/* ---------- экраны ---------- */
const VIEWS={
home(){
  const T=today(), P=pday(), t=P.t, np=nextPrayer(), lg=dayLog(P.key), done=doneCount(P.key), st=streak(), ram=ramOn(), fr=friends(), cp=curPrayer(t,P), mt=markTarget(P,lg), ex=exDay(P.key), fri=T.n.getUTCDay()===5, pfri=new Date(P.key+'T00:00:00Z').getUTCDay()===5;
  return `
  <div class="between" style="align-items:flex-end;margin-bottom:14px">
    <div class="row" style="gap:12px;align-items:center;min-width:0">${menuB()}<button class="col tap" data-a="city" style="text-align:left;gap:2px;min-width:0">
      <span class="muted" style="font-size:13px">Ас-саляму алейкум</span>
      <span class="row serif" style="font-size:26px;font-weight:600;gap:6px;max-width:44vw"><span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(placeShort())}</span><span class="gold" style="display:flex;flex-shrink:0">${ic('pin',16)}</span></span>
    </button></div>
    <div class="col" style="align-items:flex-end;gap:2px;text-align:right">
      <span class="gold" style="font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase">${WD[T.n.getUTCDay()]}</span>
      <span class="muted" style="font-size:13px">${T.d} ${MN[T.m-1]}</span>
      <span class="muted" style="font-size:12px">${esc(hijri())}</span>
    </div>
  </div>
  ${tg&&tg.initData&&!S.notify&&!S.notifHide?`<div class="banner notifb"><span class="gold">${ic('bell',22)}</span><div class="col" style="flex:1"><b style="font-size:14px">Включи азан от бота</b><span class="muted" style="font-size:12px">Придёт в Telegram в начале каждого намаза, даже если приложение закрыто</span></div><button class="btn gold" data-a="notify" style="height:38px;width:auto;padding:0 14px;font-size:13px">Включить</button><button class="nb-x" data-a="notifHide" aria-label="Скрыть">${ic('plus',16,2)}</button></div>`:''}
  ${fri?`<button class="banner tap" ${NATIVE?'data-a="qOpen" data-v="18:1"':'data-a="tab" data-v="gaza"'}><span class="gold">${ic('crescent',22)}</span><div class="col" style="flex:1"><b style="font-size:14px">Джума мубарак</b><span class="muted" style="font-size:12px">Сура аль-Кахф, салават и садака — сегодня особенно ценны</span></div><span class="chev">${ic('chev',16)}</span></button>`:''}
  ${S.travel?`<button class="banner tap" data-a="push" data-v="safar"><span class="gold">${ic('route',22)}</span><div class="col" style="flex:1"><b style="font-size:14px">Режим путника включён</b><span class="muted" style="font-size:12px">Зухр, Аср и Иша — по 2 ракаата</span></div><span class="chev">${ic('chev',16)}</span></button>`:''}
  ${(SKY0=skyState(),'')}<div class="arch h-${S.hero||'sky'} ${SKY0.cls}" id="arch" style="--sx:${SKY0.left};--sy:${SKY0.top}">
    <div class="skybg" id="skybg" style="background:${SKY0.bg}"></div>
    <div class="stars" id="stars" style="opacity:${SKY0.stars}">${STARS.map(([x,y,d,s])=>`<i style="left:${x}%;top:${y}%;width:${s}px;height:${s}px;animation-delay:${d.toFixed(2)}s"></i>`).join('')}</div>
    <div class="orb ${SKY0.sun?'sun':'moon'}" id="orb" style="left:${SKY0.left};top:${SKY0.top}">${SKY0.sun?'':moonSvg()}</div>
    <div class="shade"></div>
    <div class="archc">
      <span class="mini-ic">${ic(np.p.id==='fajr'||np.p.id==='isha'?'moon':'sun',30,1.6)}</span>
      <span class="lbl">${np.tomorrow?'Завтра':'Следующий намаз'}</span>
      <span class="name" id="np-name">${np.p.ru}</span>
      <span class="time" id="np-time">${hm(np.at)}</span>
      <span class="pill" id="np-left" style="margin-top:8px">${leftStr(np.left)}</span>
      <span class="prog"><i style="width:${Math.max(4,Math.min(100,100-np.left/(6*60)*100)).toFixed(0)}%"></i></span>
      ${mt&&!ex?`<button class="heromark" data-a="mark" data-v="${mt.id}">${ic('check',16,2.8)}Отметить ${mt.ru}</button>`:''}
    </div>
  </div>
  ${(()=>{ if(!cp||lg[cp.id]||ex) return ''; const left=Math.round(prayerEnd(t,cp.id)*60-P.min); return left>0&&left<=40?`<button class="banner tap warnb" data-a="mark" data-v="${cp.id}"><span>${ic('clock',22)}</span><div class="col" style="flex:1"><b style="font-size:14px">До конца времени ${({fajr:'Фаджра',dhuhr:'Зухра',asr:'Асра',maghrib:'Магриба',isha:'Иши'})[cp.id]} ${left} мин</b><span style="font-size:12px;opacity:.85">Успей совершить — нажми, когда помолишься</span></div><span>${ic('check',20,2.4)}</span><i class="wl" style="width:${Math.round(left/40*100)}%"></i></button>`:''; })()}
  ${ram?ramadanCard(t,T):''}
  ${yCard(P)}
  <div class="card" style="margin-top:14px">
    <div class="between" style="margin-bottom:10px"><button class="tap daytl" data-a="dayOpen" aria-label="Отметки за день"><b>Сегодня</b><span style="display:flex;opacity:.5">${ic('chev',13,2)}</span></button><button class="muted tap" data-a="shareDay" aria-label="Карточка дня для сторис" style="display:flex;margin-left:auto;margin-right:12px">${ic('share',17)}</button><button class="muted tap" data-a="push" data-v="month" style="font-size:13px;display:flex;align-items:center;gap:4px">${done===5?'Все 5 — МашаАллах':done+' из 5'} · месяц<span style="display:flex">${ic('chev',13,2)}</span></button></div>
    <div class="todaybar"><i style="width:${done*20}%"></i></div>
    ${P.shifted?`<p class="muted" style="font-size:12px;margin:-4px 0 10px">День намаза длится до Фаджра — Ишу ещё можно отметить.</p>`:''}
    ${ex?`<div class="exb"><span class="ico">${ic('moon',20)}</span><div class="col" style="flex:1;gap:2px"><b style="font-size:14px">Освобождение от намаза</b><span class="muted" style="font-size:12px">Эти дни не ломают серию</span></div><button class="chip" data-a="exOff">Закончилось</button></div>`:`<div class="tr">${PR.map((p,i)=>{ const isDone=!!lg[p.id], started=t[p.id]*60<=P.min, isNext=!P.shifted&&!np.tomorrow&&np.i===i;
      return `<button data-a="mark" data-v="${p.id}" aria-pressed="${isDone}" aria-label="${p.ru}, ${hm(t[p.id])}${isDone?', выполнен':''}">
        <span class="dot ${isDone?'done':''} ${isNext&&!isDone?'next':''} ${!started&&!isDone?'future':''}" id="dot-${p.id}">${isDone?ic('check',22,2.4):''}</span>
        <span class="nm" ${isNext?'style="color:var(--gold)"':''}>${p.ru}</span><span class="tm">${hm(t[p.id])}</span>${S.travel&&p.rk===4?`<span class="rk">2 рак.</span>`:pfri&&p.id==='dhuhr'?`<span class="rk">джума</span>`:''}</button>`;}).join('')}</div>`}
    <div class="between" style="margin-top:12px;padding-top:12px;border-top:1px solid var(--line2);font-size:13px"><span class="muted">Восход</span><span>${hm(t.sunrise)}</span></div>
  </div>
  ${(()=>{ const fi=fastInfo(); if(!fi.length) return ''; const on=!!(S.fast.log||{})[T.key]; return `<button class="card row tap" data-a="fastToday" style="width:100%;margin-top:12px;gap:12px;text-align:left;align-items:center"><span class="ico" style="width:44px;height:44px;border-radius:14px">${ic('moon',20)}</span><div class="col" style="flex:1;gap:2px"><span class="muted" style="font-size:12px">${esc(fi.join(' · '))} — желательный пост</span><b style="font-size:15px">${on?'Ты постишься сегодня — МашаАллах':'Я пощусь сегодня'}</b></div><span class="switch ${on?'on':''}"></span></button>`; })()}
  <div class="grid2" style="margin-top:12px">
    <div class="card col tap" data-a="push" data-v="ach" style="gap:6px"><span class="gold">${ic('flame',22)}</span><span class="serif" style="font-size:30px;font-weight:600;line-height:1">${st} ${plural(st,'день','дня','дней')}</span><span class="muted" style="font-size:12px">без пропусков</span></div>
    ${NATIVE?`<button class="col tap" data-a="tab" data-v="quran" data-v2="q" style="background:var(--gold);color:var(--onacc);border-radius:22px;padding:16px;gap:6px;text-align:left">
      <span>${ic('quran',22,1.9)}</span>
      <b style="font-size:15px;line-height:1.2">Коран</b>
      <span style="font-size:12px;font-weight:700;color:var(--onacc);opacity:.85;white-space:nowrap">${S.q&&S.q.last?'Продолжить ›':'Читать ›'}</span>
    </button>`:`<button class="col tap" data-a="tab" data-v="gaza" style="background:var(--gold);color:var(--onacc);border-radius:22px;padding:16px;gap:6px;text-align:left">
      <span>${ic('heart',22,1.9)}</span>
      <b style="font-size:15px;line-height:1.2">Сборы в Газу</b>
      <span style="font-size:12px;font-weight:700;color:var(--onacc);opacity:.85;white-space:nowrap">Через фонды ›</span>
    </button>`}
  </div>
  ${S.ui.quick?`<div class="grid2" style="margin-top:12px">
    <button class="btn ghost tap" data-a="azkarAfter" style="font-size:13px">${ic('book',18)}После намаза</button>
    <button class="btn ghost tap" data-a="push" data-v="qibla" style="font-size:13px">${ic('compass',18)}Кибла</button>
  </div>`:''}
  <button class="card nearmq tap" id="nearMq" data-keep="1" data-a="push" data-v="mosques"><span class="ico">${ic('mosque',20)}</span><div class="col" style="flex:1;gap:2px"><span class="muted" style="font-size:12px">Мечети и места для намаза</span><b style="font-size:15px">Ищу рядом…</b></div></button>
  ${S.ui.jamaat&&CONFIG.jamaat?`<button class="card between tap" data-a="push" data-v="jamaat" style="width:100%;margin-top:12px;text-align:left">
    <div class="col" style="gap:2px"><b>Джамаат</b><span class="muted" style="font-size:12px">${fr.length?fr.filter(f=>f.today===5).length+' из '+fr.length+' сегодня без пропусков':'Пригласи брата и друзей'}</span></div>
    <div class="avs">${fr.slice(0,4).map(f=>`<span class="av">${initials(f.name)}</span>`).join('')}<span class="av" style="background:var(--gold);color:var(--onacc)">${ic('plus',16,2.4)}</span></div>
  </button>`:''}
  ${widgetsHTML()}`;
},
azkar(){
  const list=AZKAR[zkTab], timed=zkTab!=='after', total=list.length, doneN=list.filter((z,i)=>cnt(i)>=(z.n||1)).length;
  return `<div class="hrow">${menuB()}<h1 class="h1">Азкары</h1></div>
  <div class="seg" role="tablist">${[['after','После намаза'],['morning','Утро'],['evening','Вечер']].map(([k,l])=>`<button role="tab" aria-selected="${zkTab===k}" class="${zkTab===k?'on':''}" data-a="zkTab" data-v="${k}">${l}</button>`).join('')}</div>
  ${timed?`<div class="card" style="margin-bottom:12px"><div class="between" style="margin-bottom:10px"><b>${zkTab==='morning'?'Утренние азкары':'Вечерние азкары'}</b><span class="muted" style="font-size:13px">${isPro()?doneN+' из '+total:'прогресс — PRO'}</span></div><div class="bar"><i style="width:${isPro()?Math.round(doneN/total*100):0}%"></i></div><p class="muted" style="font-size:12px;margin:10px 0 0">${zkTab==='morning'?'Время: после Фаджра и в первой половине дня.':'Время: после Асра и вечером.'}</p></div>`:''}
  <div class="stack">${list.map((z,i)=>zkCard(z,i,timed)).join('')}</div>`;
},
tasbih(){
  const tb=S.tasbih, ph=tbPhrase(), {n,goal,series}=tbProgress(), pct=n/goal;
  return `<div class="hrow">${menuB()}<h1 class="h1">Тасбих</h1></div>
  <div class="tbhead">
    <span style="font-family:var(--ar);font-size:32px;direction:rtl;line-height:1.5" id="tb-ar">${ph[0]}</span>
    <span class="gold" style="font-weight:800" id="tb-ru">${esc(ph[1])}</span>
    ${series?`<div class="tbph" aria-hidden="true">${STD.map((x,i)=>`<i class="${i<tb.phase%3||n===goal?'done':i===tb.phase%3?'on':''}"></i>`).join('')}</div>`:''}
  </div>
  <div class="tbstage">
    <button class="tbring" data-a="countBead" aria-label="Добавить одно повторение"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="bg" cx="50" cy="50" r="45"/><circle class="fg" id="tb-arc" cx="50" cy="50" r="45" stroke-dasharray="${(2*Math.PI*45).toFixed(2)}" stroke-dashoffset="${(2*Math.PI*45*(1-pct)).toFixed(2)}"/></svg><span class="tb-n" id="tb-n">${n}</span><span class="tbof">из ${goal}</span></button>
    <div class="beads" id="beads" role="button" tabindex="0" aria-label="Перебрать бусину. Счёт ${n} из ${goal}">
      <div class="string"></div><div class="glow"></div><div class="focus" id="tb-focus"></div><div class="strip" id="strip">${beadsHTML()}</div>
    </div>
  </div>
  <p class="tbhint">${series?'3 зикра по 33 · Нажимай на число или чётки':'Нажимай на число или чётки'}</p>
  <button class="btn ghost" data-a="tbFull" style="margin:12px auto 0;max-width:260px;height:44px;font-size:13px">${ic('beads',18)}Тасбих на весь экран</button>
  <div class="chips" style="margin-top:14px">${[33,99,100].map(n=>`<button class="chip ${tb.target===n?'on':''}" data-a="target" data-v="${n}">${n===33&&tb.customSel==null?'33 × 3':n}</button>`).join('')}<button class="chip" data-a="tbReset" aria-label="Сбросить счёт">${ic('reset',16)}</button></div>
  <div class="h2">Мои зикры ${proBadge()}</div>
  ${isPro()?`<div class="list">${tb.custom.map((c,i)=>`<div class="zikrow"><button class="li" data-a="useCustom" data-v="${i}"><span class="ico">${ic('sparkle',18)}</span><span class="t">${esc(c.ru)}</span><span class="s">${fmtNum(c.n||0)}</span>${tb.customSel===i?`<span class="gold">${ic('check',18,2.2)}</span>`:''}</button><button class="zikdel" data-a="askDeleteZikr" data-v="${i}" aria-label="Удалить зикр «${esc(c.ru)}»"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M9 6V3h6v3M6 6l1 14h10l1-14M10 10v6m4-6v6"/></svg></button></div>`).join('')}${tb.customSel!=null?`<button class="li" data-a="useStd"><span class="ico">${ic('beads',18)}</span><span class="t">Тасбих после намаза (33×3)</span></button>`:''}<button class="li" data-a="addCustom"><span class="ico">${ic('plus',18)}</span><span class="t">Добавить свой зикр</span></button></div>
  <div class="card between" style="margin-top:12px"><span class="muted">Всего зикров за всё время</span><b class="gold" id="tb-total">${fmtNum(tb.total)}</b></div>`
  :`<button class="list tap" data-a="paywall" style="width:100%;text-align:left"><div class="li"><span class="ico">${ic('sparkle',18)}</span><div class="col" style="flex:1"><span class="t">Свои зикры и цели</span><span class="s">Салават, истигфар, свои счётчики и история</span></div>${proBadge()}</div></button>`}`;
},
gaza(){
  const g=S.gz||{n:0,sum:0}, MNOM=['январь','февраль','март','апрель','май','июнь','июль','август','сентябрь','октябрь','ноябрь','декабрь'];
  return `<div class="hrow">${menuB()}<h1 class="h1">Сборы в Газу</h1></div>
  ${CONFIG.beta?`<div class="banner" style="margin-top:12px"><span class="gold">${ic('lock',22)}</span><div class="col" style="flex:1"><b style="font-size:14px">Тестовый режим</b><span class="muted" style="font-size:12px">Оплата отключена до запуска — ничего переводить не нужно</span></div></div>`:''}
  <div class="gzhero"><span class="k">Сбор для Газы · ${MNOM[today().m-1]}</span><h3>Еда, вода и лекарства для семей Газы</h3>
    <div id="gzlive">${gzLiveHTML()}</div>
    <button class="btn w big" data-a="gzDonate">${ic('heart',20,2.2)}Помочь сейчас</button></div>
  <div class="grid2">
    <div class="card col" style="gap:4px"><span class="muted" style="font-size:12px">Твой вклад</span><b class="serif" style="font-size:26px;line-height:1.1">${g.sum?fmtNum(g.sum)+' ₽':'—'}</b><span class="muted" style="font-size:12px">${g.n||0} ${plural(g.n||0,'перевод','перевода','переводов')}</span></div>
    <button class="card col tap" data-a="share" data-v="gaza" style="gap:4px;text-align:left"><span class="gold">${ic('share',20)}</span><b style="font-size:15px">Позвать друзей</b><span class="muted" style="font-size:12px">Отправь ссылку — пусть помогут и они</span></button>
  </div>
  <div class="h2">${GZ&&GZ.recent&&GZ.recent.length?'Помогли недавно':'Помни'}</div>
  <div id="gzfeed">${gzFeedHTML()}</div>
  <div class="h2">Проверенные фонды</div>
  <div class="stack">${CONFIG.funds.map((f,i)=>`<div class="card fundc">
    <div class="between" style="align-items:flex-start;gap:10px;margin-bottom:8px"><div class="col" style="gap:2px"><b style="font-size:17px">${esc(f.name)}</b><span class="muted" style="font-size:12px">${esc(f.place)}</span></div><span class="pill" style="font-size:11px;white-space:nowrap">${esc(f.tag)}</span></div>
    ${GZ&&GZ.funds&&GZ.funds[f.id]?`<div class="fs"><span>Собрано у нас: <b>${fmtNum(GZ.funds[f.id])} ₽</b></span></div>`:''}
    <p class="muted" style="font-size:13px;line-height:1.45;margin:0 0 14px">${esc(f.about)}</p>
    <button class="btn gold" data-a="gzDonate" data-v="${f.id}">${ic('heart',18,2)}Пожертвовать</button></div>`).join('')}</div>
  <div class="h2">Как не попасть на мошенников</div>
  <div class="card stack">
    ${step(1,'Только официальные каналы','Переводи через сайт, приложение или реквизиты фонда — не на личные карты незнакомцев.')}
    ${step(2,'Смотри отчёты','Честный фонд показывает, что и кому доставлено.')}
    ${step(3,'Проверь юрлицо','У фонда есть ИНН и регистрация — их легко найти.')}
  </div>
  <p class="muted" style="font-size:12px;margin:14px 4px 0;line-height:1.45">Деньги идут напрямую фонду — мы не берём ни рубля.</p>
  <button class="card between tap" data-a="support" style="width:100%;margin-top:14px;text-align:left"><div class="col" style="gap:2px"><b>Поддержать создателя</b><span class="muted" style="font-size:12px">Приложение бесплатное и без рекламы</span></div><span class="gold">${ic('sparkle',20)}</span></button>`;
},
profile(){
  return `<div class="hrow">${menuB()}<h1 class="h1">Профиль</h1></div>
  <button class="card between tap" data-a="support" style="width:100%;margin-top:16px;text-align:left">
    <div class="col" style="gap:2px"><span class="muted" style="font-size:12px;letter-spacing:.1em;text-transform:uppercase">Бесплатно, без рекламы</span><span class="serif" style="font-size:24px;font-weight:600">Поддержать создателя</span><span class="muted" style="font-size:12px">Звёздами Telegram — по желанию</span></div>
    <span class="gold">${ic('sparkle',26)}</span></button>
  <div class="h2">Намаз</div>
  <div class="list">
    <button class="li" data-a="city"><span class="ico">${ic('pin',18)}</span><span class="t">Город</span><span class="s" style="max-width:50%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(placeShort())}</span><span class="chev">${ic('chev',16)}</span></button>
    <button class="li" data-a="madhab"><span class="ico">${ic('book',18)}</span><span class="t">Мазхаб</span><span class="s">${MADH[mdh()].ru}</span><span class="chev">${ic('chev',16)}</span></button>
    <button class="li" data-a="method"><span class="ico">${ic('sun',18)}</span><span class="t">Метод расчёта</span><span class="s">${S.method==='auto'?'Авто · '+METHODS[autoMethod(loc())].short:(METHODS[S.method]||{}).short||S.method}</span><span class="chev">${ic('chev',16)}</span></button>
    <button class="li" data-a="adjust"><span class="ico">${ic('sliders',18)}</span><span class="t">Поправки по мечети</span><span class="chev">${ic('chev',16)}</span></button>
    <div class="li modeli"><span class="ico">${ic('crescent',18)}</span><div class="col" style="flex:1;min-width:0"><span class="t">Хиджра</span><span class="s">${esc(hijri())}</span></div><span class="mseg" data-i="${(S.hijriAdj||0)+1}" role="radiogroup" aria-label="Поправка даты хиджры" style="width:120px">${[['-1','−1'],['0','0'],['1','+1']].map(([k,l])=>`<button data-a="setHij" data-v="${k}" role="radio" aria-checked="${String(S.hijriAdj||0)===k}" class="${String(S.hijriAdj||0)===k?'on':''}">${l}</button>`).join('')}<i></i></span></div>
  </div>
  <div class="h2">Оформление</div>
  <div class="list">
    <div class="li modeli"><span class="ico">${ic((S.mode||'auto')==='day'?'sun':'moon',18)}</span><div class="col" style="flex:1;min-width:0"><span class="t">Тема</span><span class="s">${({auto:'Днём светлая, после Магриба тёмная',day:'Всегда светлая',night:'Всегда тёмная'})[S.mode||'auto']}</span></div><span class="mseg" role="radiogroup" aria-label="Режим темы" data-i="${['auto','day','night'].indexOf(S.mode||'auto')}">${[['auto','Авто'],['day','День'],['night','Ночь']].map(([k,l])=>`<button data-a="setMode" data-v="${k}" role="radio" aria-checked="${(S.mode||'auto')===k}" class="${(S.mode||'auto')===k?'on':''}">${l}</button>`).join('')}<i></i></span></div>
    <button class="li" data-a="push" data-v="themes"><span class="ico">${ic('sparkle',18)}</span><div class="col" style="flex:1"><span class="t">Темы и главный экран</span><span class="s">${esc(THEMES[S.dayTheme||'white'].ru)} · ${esc(THEMES[S.nightTheme||'desert'].ru)}</span></div>${isPro()?`<span class="chev">${ic('chev',16)}</span>`:proBadge()}</button>
  </div>
  <div class="h2">Ощущения</div>
  <div class="list">
    <button class="li" data-a="sounds"><span class="ico">${ic('sound',18)}</span><div class="col" style="flex:1"><span class="t">Звуки</span><span class="s">${S.sound?'Включены':'Выключены'}</span></div><span class="chev">${ic('chev',16)}</span></button>
    <button class="li" data-a="beadSheet"><span class="ico">${ic('beads',18)}</span><div class="col" style="flex:1"><span class="t">Звук чёток</span><span class="s">${BEAD_SOUNDS[S.beadSnd]||'Дерево'}</span></div><span class="chev">${ic('chev',16)}</span></button>
    <button class="li" data-a="toggle" data-v="sound"><span class="ico">${ic('sound',18)}</span><div class="col" style="flex:1"><span class="t">Звуки</span><span class="s">Мягкий отклик на касания</span></div><span class="switch ${S.sound?'on':''}"></span></button>
    <button class="li" data-a="toggle" data-v="soundSilent"><span class="ico">${ic('bell',18)}</span><div class="col" style="flex:1"><span class="t">Звук в беззвучном режиме</span><span class="s">Иначе iPhone глушит щелчки, когда выключен звонок</span></div><span class="switch ${S.soundSilent?'on':''}"></span></button>
    <button class="li" data-a="testSound"><span class="ico">${ic('sound',18)}</span><span class="t">Проверить звук</span><span class="chev">${ic('chev',16)}</span></button>
    <button class="li" data-a="toggle" data-v="vibro"><span class="ico">${ic('vibro',18)}</span><span class="t">Вибрация</span><span class="switch ${S.vibro?'on':''}"></span></button>
  </div>
  <div class="h2">Азан</div>
  <div class="list">
    <button class="li" data-a="push" data-v="adhan"><span class="ico">${ic('bell',18)}</span><div class="col" style="flex:1"><span class="t">Азан и уведомления</span><span class="s">${esc(adhanName())}${S.notify?' · бот присылает':''}</span></div><span class="chev">${ic('chev',16)}</span></button>
  </div>
  <div class="h2">Ещё</div>
  <div class="list">
    ${CONFIG.beta?`<button class="li" data-a="feedback"><span class="ico">${ic('chat',18)}</span><div class="col" style="flex:1"><span class="t">Сообщить об ошибке</span><span class="s">Идея, баг, неточное время — всё сюда</span></div><span class="chev">${ic('chev',16)}</span></button>`:''}
    <button class="li" data-a="share"><span class="ico">${ic('share',18)}</span><div class="col" style="flex:1"><span class="t">Поделиться приложением</span><span class="s">Садака джария — польза, которая продолжается</span></div><span class="chev">${ic('chev',16)}</span></button>
    ${tg&&tgv('8.0')?`<button class="li" data-a="homeScreen"><span class="ico">${ic('plus',18)}</span><div class="col" style="flex:1"><span class="t">Иконка на главный экран</span><span class="s">Открывать как обычное приложение</span></div><span class="chev">${ic('chev',16)}</span></button>`:''}
    <button class="li" data-a="toggle" data-v="ramPreview"><span class="ico">${ic('crescent',18)}</span><div class="col" style="flex:1"><span class="t">Показать режим Рамадана</span><span class="s">Как главная выглядит в Рамадан</span></div><span class="switch ${S.ramPreview?'on':''}"></span></button>
  </div>
  <p class="muted" style="font-size:12px;margin:18px 4px 0">Время по методу «${esc(METHODS[curMethodKey()].ru)}» для твоих координат. Если в твоей мечети расписание отличается на пару минут — поставь поправки.</p>`;
}
};
function ramadanCard(t,T){ const toIftar=t.maghrib*60-T.min, toSuhur=t.fajr*60-T.min; const iftarNext=toIftar>0&&toSuhur<=0;
  return `<button class="card tap" data-a="push" data-v="ramadan" style="width:100%;margin-top:14px;text-align:left;border-color:var(--line)">
   <div class="between" style="margin-bottom:10px"><b class="row" style="gap:8px"><span class="gold" style="display:flex">${ic('crescent',18)}</span>Рамадан${ramadanInfo().on?' · день '+ramadanInfo().day:''}</b><span class="chev">${ic('chev',16)}</span></div>
   <div class="grid2"><div class="col"><span class="muted" style="font-size:12px">Сухур до</span><span class="serif" style="font-size:28px;font-weight:600">${hm(t.fajr)}</span>${toSuhur>0?`<span class="gold" style="font-size:12px;font-weight:700">${leftStr(toSuhur)}</span>`:''}</div>
   <div class="col"><span class="muted" style="font-size:12px">Ифтар в</span><span class="serif" style="font-size:28px;font-weight:600">${hm(t.maghrib)}</span>${iftarNext?`<span class="gold" style="font-size:12px;font-weight:700">${leftStr(toIftar)}</span>`:''}</div></div></button>`; }
function zkKey(){ return zkTab+':'+(zkTab==='after'?'':pday().key); }
function cnt(i){ return ((zkTab==='after'?zkCount:S.zk)[zkKey()]||{})[i]||0; }
function zkCard(z,i,timed){ const n=z.n||1, c=cnt(i), can=!timed||isPro();
  return `<article class="zk"><div class="between"><b style="font-size:14px">${esc(z.t)}</b><span class="muted" style="font-size:12px">${n>1?'×'+n:''}</span></div>
    ${z.parts?z.parts.map(p=>`<div class="sura">${esc(p.h)}</div><div class="ar">${p.ar}</div><div class="tl">${esc(p.tl)}</div><div class="ru">${esc(p.ru)}</div>`).join(''):`<div class="ar">${z.ar}</div><div class="tl">${esc(z.tl)}</div><div class="ru">${esc(z.ru)}</div>`}
    <div class="ft"><span class="src">${esc(z.src||'')}</span>${can?`<button class="cnt ${c>=n?'full':''}" data-a="zk" data-v="${i}" aria-label="Счётчик ${c} из ${n}">${c>=n?ic('check',16,2.6):''}${c} / ${n}</button>`:`<button class="cnt" data-a="paywall" style="font-size:12px">${ic('lock',13,2)} Счётчик</button>`}</div></article>`; }

/* ---------- тасбих: бусины ---------- */
const STD=[['سُبْحَانَ اللَّهِ','СубханаЛлах'],['الْحَمْدُ لِلَّهِ','Альхамдулиллях'],['اللَّهُ أَكْبَرُ','Аллаху акбар']];
function tbPhrase(){ const tb=S.tasbih, c=tb.customSel!=null&&tb.custom[tb.customSel]; return c?['',c.ru]:STD[tb.phase%3]; }
const SP=56, CY=165;
function beadsHTML(){ const {n}=tbProgress(); let h=''; for(let i=-4;i<=4;i++){ const k=n-i; const mark=k>0&&k%33===0; h+=`<span class="bead ${mark?'mark':''}" style="top:${CY+i*SP}px"></span>`; } return h; }
let bAnim=null;
function bindBeads(){ const b=document.getElementById('beads'); if(!b) return;
  b.addEventListener('pointerdown',e=>{ e.preventDefault(); tbTick(); });
  b.addEventListener('keydown',e=>{ if(e.key===' '||e.key==='Enter'){ e.preventDefault(); tbTick(); } }); }
// Храним номер этапа и локальный счёт, как в предыдущих версиях.
function tbProgress(){
  const tb=S.tasbih, series=tb.customSel==null&&tb.target===33;
  return {series, n:series?33*tb.phase+tb.n:tb.n, goal:series?99:tb.target};
}
function tbTick(){
  const tb=S.tasbih, strip=document.getElementById('strip'); if(!strip) return;
  if(bAnim){ clearTimeout(bAnim); bAnim=null; strip.classList.remove('anim'); strip.style.transform=''; strip.innerHTML=beadsHTML(); void strip.offsetWidth; }
  const {series}=tbProgress();
  if(tb.n>=tb.target){ tb.n=0; if(series) tb.phase=0; }
  tb.n++; tb.total++;
  const custom=tb.customSel!=null&&tb.custom[tb.customSel];
  if(custom) custom.n=(custom.n||0)+1;
  const complete=tb.n===tb.target;
  const advance=complete&&series&&tb.phase<2;
  if(advance){ tb.phase++; tb.n=0; }
  if(complete){ snd('done'); hap('ok'); setTimeout(()=>fxAt(document.getElementById('tb-n'),16,true),30); } else if(tb.n%33===0){ snd('mark'); hap('medium'); setTimeout(()=>fxAt(document.getElementById('tb-n'),10),30); } else { snd('bead'); hap('light'); }
  strip.classList.add('anim'); strip.style.transform=`translateY(${SP}px)`;
  bAnim=setTimeout(()=>{
    bAnim=null; strip.classList.remove('anim'); strip.style.transform='';
    strip.innerHTML=beadsHTML(); save();
  },170);
  updTb();
  if(advance) toast('Следующий зикр: '+tbPhrase()[1]);
  else if(complete) toast(series?'Завершено 99 из 99':'Круг завершён');
}
function updTb(){
  const {n,goal}=tbProgress(), ph=tbPhrase(), phase=S.tasbih.phase;
  const byId=id=>document.getElementById(id);
  document.querySelectorAll('.tbph i').forEach((el,i)=>{
    el.classList.toggle('done',i<phase||n===goal);
    el.classList.toggle('on',i===phase&&n<goal);
  });
  for(const [id,value] of [['tb-n',n],['fsN',n],['tb-ar',ph[0]],['fsAr',ph[0]],['tb-ru',ph[1]],['fsRu',ph[1]],['tb-total',fmtNum(S.tasbih.total)]]){
    const el=byId(id);
    if(el&&el.textContent!==String(value)) el.textContent=value;
  }
  byId('beads').setAttribute('aria-label',`Перебрать бусину. Счёт ${n} из ${goal}`);
  byId('tb-arc').style.strokeDashoffset=(2*Math.PI*45*(1-n/goal)).toFixed(2);
  const fc=byId('tb-focus');
  if(fc&&!RM()){ fc.classList.remove('hit'); void fc.offsetWidth; fc.classList.add('hit'); }
}

/* ---------- кибла ---------- */
/* Магнитное склонение: модель WMM2025 (пакет magvar, MIT, © 2025 Darren Yeates) */
var MagVar=(()=>{var P=(t,a)=>()=>{try{return a||t((a={exports:{}}).exports,a),a.exports}catch(o){throw a=0,o}};var Z=P((q0,Y)=>{var m0=[[0,0,0,0,0,0,0,0,0,0,0,0,0],[-29351.8,-1410.8,0,0,0,0,0,0,0,0,0,0,0],[-2556.6,2951.1,1649.3,0,0,0,0,0,0,0,0,0,0],[1361,-2404.1,1243.8,453.6,0,0,0,0,0,0,0,0,0],[895,799.5,55.7,-281.1,12.1,0,0,0,0,0,0,0,0],[-233.2,368.9,187.2,-138.7,-142,20.9,0,0,0,0,0,0,0],[64.4,63.8,76.9,-115.7,-40.9,14.9,-60.7,0,0,0,0,0,0],[79.5,-77,-8.8,59.3,15.8,2.5,-11.1,14.2,0,0,0,0,0],[23.2,10.8,-17.5,2,-21.7,16.9,15,-16.8,.9,0,0,0,0],[4.6,7.8,3,-.2,-2.5,-13.1,2.4,8.6,-8.7,-12.9,0,0,0],[-1.3,-6.4,.2,2,-1,-.6,-.9,1.5,.9,-2.7,-3.9,0,0],[2.9,-1.5,-2.5,2.4,-.6,-.1,-.6,-.1,1.1,-1,-.2,2.6,0],[-2,-.2,.3,1.2,-1.3,.6,.6,.5,-.1,-.4,-.2,-1.3,-.7]],u0=[[0,0,0,0,0,0,0,0,0,0,0,0,0],[0,4545.4,0,0,0,0,0,0,0,0,0,0,0],[0,-3133.6,-815.1,0,0,0,0,0,0,0,0,0,0],[0,-56.6,237.5,-549.5,0,0,0,0,0,0,0,0,0],[0,278.6,-133.9,212,-375.6,0,0,0,0,0,0,0,0],[0,45.4,220.2,-122.9,43,106.1,0,0,0,0,0,0,0],[0,-18.4,16.8,48.8,-59.8,10.9,72.7,0,0,0,0,0,0],[0,-48.9,-14.4,-1,23.4,-7.4,-25.1,-2.3,0,0,0,0,0],[0,7.1,-12.6,11.4,-9.7,12.7,.7,-5.2,3.9,0,0,0,0],[0,-24.8,12.2,8.3,-3.3,-5.2,7.2,-.6,.8,10,0,0,0],[0,3.3,0,2.4,5.3,-9.1,.4,-4.2,-3.8,.9,-9.1,0,0],[0,0,2.9,-.6,.2,.5,-.3,-1.2,-1.7,-2.9,-1.8,-2.3,0],[0,-1.3,.7,1,-1.4,0,.6,-.1,.8,.1,-1,.1,.2]],M0=[[0,0,0,0,0,0,0,0,0,0,0,0,0],[12,9.7,0,0,0,0,0,0,0,0,0,0,0],[-11.6,-5.2,-8,0,0,0,0,0,0,0,0,0,0],[-1.3,-4.2,.4,-15.6,0,0,0,0,0,0,0,0,0],[-1.6,-2.4,-6,5.6,-7,0,0,0,0,0,0,0,0],[.6,1.4,0,.6,2.2,.9,0,0,0,0,0,0,0],[-.2,-.4,.9,1.2,-.9,.3,.9,0,0,0,0,0,0],[-0,-.1,-.1,.5,-.1,-.8,-.8,.8,0,0,0,0,0],[-.1,.2,0,.5,-.1,.3,.2,-0,.2,0,0,0,0],[-0,-.1,.1,.3,-.3,0,.3,-.1,.1,-.1,0,0,0],[.1,0,.1,.1,-0,-.3,0,-.1,-.1,-0,-0,0,0],[0,-0,0,0,0,-.1,0,-0,-.1,-.1,-.1,-.1,0],[0,0,-0,-0,-0,-0,.1,-0,0,0,-.1,-0,-.1]],h0=[[0,0,0,0,0,0,0,0,0,0,0,0,0],[0,-21.5,0,0,0,0,0,0,0,0,0,0,0],[0,-27.7,-12.1,0,0,0,0,0,0,0,0,0,0],[0,4,-.3,-4.1,0,0,0,0,0,0,0,0,0],[0,-1.1,4.1,1.6,-4.4,0,0,0,0,0,0,0,0],[0,-.5,2.2,.4,1.7,1.9,0,0,0,0,0,0,0],[0,.3,-1.6,-.4,.9,.7,.9,0,0,0,0,0,0],[0,.6,.5,-.8,0,-1,.6,-.2,0,0,0,0,0],[0,-.2,.5,-.4,.4,-.5,-.6,.3,.2,0,0,0,0],[0,-.3,.3,-.3,.3,.2,-.1,-.2,.4,.1,0,0,0],[0,0,-0,-.2,.1,-.1,.1,0,-.1,.2,-0,0,0],[0,-0,.1,-0,.1,-0,-0,.1,-0,0,0,0,0],[0,-0,0,-.1,.1,-0,-0,-0,0,-0,-0,0,-.1]],f0=2460677;Y.exports={gnmWmm:m0,hnmWmm:u0,gtnmWmm:M0,htnmWmm:h0,julianDaysCOF:f0,MODEL_EPOCH:2025,MODEL_VALID_UNTIL:2030}});var K=P((I0,k)=>{var D0=.017453292519943295,g0=57.29577951308232,y0=(t,a)=>{let o=10**a;return Math.round(t*o)/o},d0=(t,a,o)=>Date.UTC(t,a,o)/864e5+24405875e-1,W=(t=new Date)=>{let a=t.getUTCFullYear(),o=Date.UTC(a,0,1),e=Date.UTC(a+1,0,1),M=Date.UTC(a,t.getUTCMonth(),t.getUTCDate(),t.getUTCHours(),t.getUTCMinutes(),t.getUTCSeconds(),t.getUTCMilliseconds());return a+(M-o)/(e-o)},T0=t=>{if(t==null)return W(new Date);if(t instanceof Date)return W(t);if(typeof t=="number"&&Number.isFinite(t))return t;throw new TypeError("when must be a decimal year number or Date")},C0=(t,a)=>Array.from({length:t},()=>Array(a).fill(0));k.exports={deg2rad:t=>t*D0,rad2deg:t=>t*g0,roundToDecimalPlace:y0,gregorianToJulian:d0,dateToDecimalYear:W,resolveDecimalYear:T0,zeroArray2D:C0}});var x0=P((N0,e0)=>{var{gnmWmm:p0,gtnmWmm:U0,hnmWmm:b0,htnmWmm:A0,julianDaysCOF:O0,MODEL_EPOCH:y,MODEL_VALID_UNTIL:q}=Z(),{deg2rad:Q,rad2deg:t0,zeroArray2D:d,roundToDecimalPlace:f,resolveDecimalYear:a0}=K(),m=12,c=m+1,i={a:6378.137,b:6356.7523142,r0:6371.2},l=d(c,c),u=d(c,c),I=d(c,c),N=d(c,c),x=new Array(c).fill(0),F=new Array(c).fill(0),V=new Array(c).fill(0),D=d(c,c).map(t=>t.map(()=>[0,0]));for(let t=2;t<=m;t++)V[t]=Math.sqrt((2*t-1)/(2*t));for(let t=0;t<=m;t++){let a=t*t;for(let o=Math.max(t+1,2);o<=m;o++)D[t][o][0]=Math.sqrt((o-1)*(o-1)-a),D[t][o][1]=1/Math.sqrt(o*o-a)}var n0=Number.NaN,o0=!1,_0=t=>{!o0&&(t<y||t>=q)&&(o0=!0,console.warn(`magvar: decimal year ${t} is outside the WMM ${y}-${q} validity period; results may be inaccurate.`))},E0=t=>{if(t===n0)return;n0=t;let a=t-y;for(let o=1;o<=m;o++)for(let e=0;e<=o;e++)I[o][e]=p0[o][e]+a*U0[o][e],N[o][e]=b0[o][e]+a*A0[o][e]},v=(t,a,o,e=0)=>{_0(t),E0(t);let M=Q(a),R=Q(o),T=Math.sin(M),z=Math.cos(M),O=Math.sqrt(i.a**2*z**2+i.b**2*T**2),_=Math.atan2(z*(e*O+i.a**2),T*(e*O+i.b**2)),s0=Math.sqrt(e**2+2*e*O+(i.a**4-(i.a**4-i.b**4)*T**2)/(i.a**2-(i.a**2-i.b**2)*T**2)),g=Math.cos(_),h=Math.sin(_),r0=1/(h+(h===0?1e-8:0));l[0][0]=1,l[1][1]=h,u[0][0]=0,u[1][1]=g,l[1][0]=g,u[1][0]=-h;for(let n=2;n<=m;n++)l[n][n]=l[n-1][n-1]*h*V[n],u[n][n]=(u[n-1][n-1]*h+l[n-1][n-1]*g)*V[n];for(let n=0;n<=m;n++)for(let s=Math.max(n+1,2);s<=m;s++)l[s][n]=(l[s-1][n]*g*(2*s-1)-l[s-2][n]*D[n][s][0])*D[n][s][1],u[s][n]=((u[s-1][n]*g-l[s-1][n]*h)*(2*s-1)-u[s-2][n]*D[n][s][0])*D[n][s][1];for(let n=0;n<=m;n++)x[n]=Math.sin(n*R),F[n]=Math.cos(n*R);let E=0,L=0,S=0,B=i.r0/s0,C=B**2;for(let n=1;n<=m;n++){let s=0,G=0,J=0;for(let r=0;r<=n;r++){let X=I[n][r]*F[r]+N[n][r]*x[r];s+=X*l[n][r],G+=X*u[n][r],J+=r*(I[n][r]*x[r]-N[n][r]*F[r])*l[n][r]}C*=B,E+=(n+1)*s*C,L-=G*C,S+=J*C*r0}let H=_-(Math.PI/2-M),$=Math.sin(H),j=Math.cos(H),p=-L*j-E*$,U=S,b=L*$-E*j,A=Math.hypot(p,U),c0=Math.hypot(A,b),l0=p!==0||U!==0?t0(Math.atan2(U,p)):0,i0=A!==0||b!==0?t0(Math.atan2(b,A)):0;return{declination:f(l0,2),inclination:f(i0,2),x:f(p,1),y:f(U,1),z:f(b,1),h:f(A,1),f:f(c0,1),decimalYear:t}},w=(t,a,o,e=0)=>v(t,a,o,e).declination,L0=(t,a,o,e=0)=>{let M=y+(t-O0)/365.25;return w(M,a,o,e)},P0=(t,a,o=0,e)=>w(a0(e),t,a,o),W0=(t,a,o=0,e)=>v(a0(e),t,a,o);e0.exports={magvar:P0,magneticField:W0,calculateMagVar:L0,calculateMagVarForDecimalYear:w,calculateMagneticField:v,MODEL_EPOCH:y,MODEL_VALID_UNTIL:q}});return x0();})();
function qiblaFrom(){ if(S.qloc) return S.qloc; const L=loc(); return {lat:L.lat,lng:L.lng,label:locLabel(),src:'city'}; }
function bearing(lat,lng){ const p1=lat*R,p2=KAABA.lat*R,dl=(KAABA.lng-lng)*R; return fix(Math.atan2(Math.sin(dl),Math.cos(p1)*Math.tan(p2)-Math.sin(p1)*Math.cos(dl))/R,360); }
function distKm(lat,lng){ const p1=lat*R,p2=KAABA.lat*R,dp=p2-p1,dl=(KAABA.lng-lng)*R; const a=Math.sin(dp/2)**2+Math.cos(p1)*Math.cos(p2)*Math.sin(dl/2)**2; return 6371*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a)); }
function declination(lat,lng){ try{ const v=MagVar.magvar(lat,lng); return isFinite(v)?v:0; }catch(e){ return 0; } }
// Компас: один источник данных, магнитный → истинный север, сглаживание вектором, плавная отрисовка без скачков через 0°/360°
let cmp={on:false,src:null,x:null,y:null,disp:null,raf:0,aligned:false,last:0,acc:null,tilt:0,tgOn:false,decl:0};
const angDiff=(a,b)=>((a-b+540)%360)-180;
function feed(src,magHeading,acc,tilt){
  if(magHeading==null||isNaN(magHeading)) return;
  if(!cmp.src) cmp.src=src; if(cmp.src!==src) return;
  cmp.last=Date.now(); cmp.acc=acc; cmp.tilt=tilt||0;
  const h=fix(magHeading+cmp.decl,360), k=.12;
  const hx=Math.cos(h*R), hy=Math.sin(h*R);
  if(cmp.x==null){ cmp.x=hx; cmp.y=hy; } else { cmp.x+=(hx-cmp.x)*k; cmp.y+=(hy-cmp.y)*k; }
}
function onOrientIOS(e){ if(e.webkitCompassHeading==null) return; feed('ios',e.webkitCompassHeading,e.webkitCompassAccuracy,Math.abs(e.beta||0)); }
function onOrientAbs(e){ if(e.alpha==null) return; if(!(e.absolute||e.type==='deviceorientationabsolute')) return; feed('abs',360-e.alpha,null,Math.abs(e.beta||0)); }
function onTgOrient(){ try{ const D=tg.DeviceOrientation; if(D.alpha==null) return; if(!D.absolute){ cmp.notAbs=true; return; } feed('tg',360-D.alpha*180/Math.PI,null,Math.abs((D.beta||0)*180/Math.PI)); }catch(e){} }
function frame(){
  if(!cmp.on) return; cmp.raf=requestAnimationFrame(frame);
  if(cmp.x==null) return;
  const target=fix(Math.atan2(cmp.y,cmp.x)/R,360);
  if(cmp.disp==null) cmp.disp=target;
  const d=angDiff(target,fix(cmp.disp,360)); if(Math.abs(d)>.15) cmp.disp+=d*.2;
  const dial=document.getElementById('dial'); if(!dial) return;
  dial.style.transform=`rotate(${(-cmp.disp).toFixed(2)}deg)`;
  const qh=document.getElementById('qhead'); if(qh){ qh.style.opacity=1; qh.style.transform=`rotate(${fix(cmp.disp,360).toFixed(1)}deg)`; }
  const q=qiblaFrom(), b=bearing(q.lat,q.lng), off=angDiff(b,target);
  if(!cmp.aligned&&Math.abs(off)<3){ cmp.aligned=true; hap('ok'); } else if(cmp.aligned&&Math.abs(off)>6){ cmp.aligned=false; }
  document.getElementById('cmp').classList.toggle('aligned',cmp.aligned);
  const hint=document.getElementById('qhint'); if(!hint) return;
  let txt=cmp.aligned?'<b class="gold">Ты смотришь на Киблу</b>':`Повернись ${off>0?'вправо':'влево'} на <b class="gold">${Math.round(Math.abs(off))}°</b>`;
  if(cmp.acc!=null&&(cmp.acc<0||cmp.acc>25)) txt+='<br><span style="font-size:12px">Низкая точность — сделай телефоном «восьмёрку»</span>';
  else if(cmp.tilt>40) txt+='<br><span style="font-size:12px">Держи телефон ровно, экраном вверх</span>';
  if(hint._t!==txt){ hint.innerHTML=txt; hint._t=txt; }
}
async function startCompass(){
  if(cmp.on) return; const q=qiblaFrom();
  cmp=Object.assign(cmp,{on:true,src:null,x:null,y:null,disp:null,aligned:false,last:0,acc:null,notAbs:false,decl:declination(q.lat,q.lng)});
  try{ if(typeof DeviceOrientationEvent!=='undefined'&&typeof DeviceOrientationEvent.requestPermission==='function'){ await DeviceOrientationEvent.requestPermission().catch(()=>'denied'); } }catch(e){}
  window.addEventListener('deviceorientation',onOrientIOS,true);
  window.addEventListener('deviceorientationabsolute',onOrientAbs,true);
  window.addEventListener('deviceorientation',onOrientAbs,true);
  // Если браузер молчит — берём компас из Telegram
  setTimeout(()=>{ if(cmp.on&&!cmp.src&&tgv('8.0')&&tg.DeviceOrientation){ try{ tg.onEvent('deviceOrientationChanged',onTgOrient); tg.DeviceOrientation.start({refresh_rate:60,need_absolute:true}); cmp.tgOn=true; }catch(e){} } },900);
  const btn=document.getElementById('cmpbtn'); if(btn) btn.style.display='none';
  cmp.raf=requestAnimationFrame(frame); hap('light');
  setTimeout(()=>{ if(cmp.on&&!cmp.src){ const h=document.getElementById('qhint'); if(h) h.innerHTML=(cmp.notAbs?'Компас этого телефона не знает, где север.':'Компас не отвечает.')+' Повернись лицом на <b class="gold">'+Math.round(bearing(q.lat,q.lng))+'°</b> от севера по обычному компасу'; } },3000);
}
function stopCompass(){ if(!cmp.on) return; cmp.on=false; cancelAnimationFrame(cmp.raf);
  window.removeEventListener('deviceorientation',onOrientIOS,true); window.removeEventListener('deviceorientationabsolute',onOrientAbs,true); window.removeEventListener('deviceorientation',onOrientAbs,true);
  if(cmp.tgOn){ try{ tg.offEvent('deviceOrientationChanged',onTgOrient); tg.DeviceOrientation.stop(); }catch(e){} cmp.tgOn=false; } }
function afterQibla(){ cmp.on=false; cmp.aligned=false; qmapDraw(); }
let QMap=null;
function qmapDraw(){ const box=document.getElementById('qmap'); if(!box) return; const q=qiblaFrom();
  loadLeaflet().then(()=>{ if(!document.getElementById('qmap')) return; if(QMap){ try{QMap.remove()}catch(e){} }
    QMap=L.map(box,{zoomControl:false,attributionControl:false,dragging:true}).setView([q.lat,q.lng],15);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19}).addTo(QMap);
    L.polyline(gcPoints({lat:q.lat,lng:q.lng},KAABA,64),{color:cssv('--gold'),weight:4,opacity:.95}).addTo(QMap);
    L.marker([q.lat,q.lng],{icon:L.divIcon({className:'',html:`<div class="qhead" id="qhead" style="opacity:${cmp.on?1:0}"><i></i></div><div class="mk-me"></div>`,iconSize:[22,22]})}).addTo(QMap);
    setTimeout(()=>QMap&&QMap.invalidateSize(),80); }).catch(()=>{}); }

/* ---------- геопозиция ---------- */
// GPS: берём лучшую точку за ~6 секунд (или сразу, если точность лучше 30 м), а не первую грубую
function browserGeo(ok,fail){ if(!navigator.geolocation){ fail('Геопозиция недоступна'); return; }
  let best=null, done=false, id=null; const fin=()=>{ if(done) return; done=true; try{ navigator.geolocation.clearWatch(id); }catch(e){} clearTimeout(to);
    if(best){ S.lastAcc=Math.round(best.accuracy); ok(best.latitude,best.longitude,best.accuracy); } else fail('Не удалось получить геопозицию. Включи GPS и разреши доступ'); };
  const to=setTimeout(fin,6500);
  try{ id=navigator.geolocation.watchPosition(p=>{ const c=p.coords; if(!best||c.accuracy<best.accuracy) best={latitude:c.latitude,longitude:c.longitude,accuracy:c.accuracy}; if(c.accuracy<=30) fin(); },
    e=>{ if(e.code===1){ done=true; clearTimeout(to); fail('Разреши доступ к геопозиции'); } else if(!best){ /* ждём таймаут */ } },{enableHighAccuracy:true,maximumAge:15000,timeout:15000}); }catch(e){ fin(); } }
function getLocation(ok,fail){
  if(NATIVE&&NP('Geolocation')){ const G=NP('Geolocation'); /* только приблизительная геопозиция: для времени намаза и киблы хватает точности города */ G.getCurrentPosition({enableHighAccuracy:false,timeout:20000,maximumAge:600000}).then(p=>ok(p.coords.latitude,p.coords.longitude)).catch(()=>fail('Разреши доступ к геопозиции в настройках')); return; }
  if(tgv('8.0')&&tg.LocationManager){ const LM=tg.LocationManager; const run=()=>{ if(!LM.isLocationAvailable){ browserGeo(ok,fail); return; } LM.getLocation(d=>{ if(d&&d.latitude!=null) ok(d.latitude,d.longitude); else { fail('Разреши доступ к геопозиции в настройках Telegram'); try{ if(LM.isAccessRequested&&!LM.isAccessGranted) LM.openSettings(); }catch(e){} } }); };
    try{ LM.isInited?run():LM.init(run); }catch(e){ browserGeo(ok,fail); } return; }
  browserGeo(ok,fail);
}
const devTz=()=>-new Date().getTimezoneOffset()/60;
function setPrecise(lat,lng,label,src,applyTimes){ S.qloc={lat,lng,label,src}; if(applyTimes){ S.geo={ru:label,lat,lng,tz:devTz()}; S.city='geo'; } save(); }

/* ---------- карта (Leaflet + OpenStreetMap) ---------- */
let LMap=null, mMe=null, mLine=null, mPt=null;
let LLP=null;
function loadLeaflet(){ if(window.L) return Promise.resolve(); if(LLP) return LLP; return LLP=new Promise((res,rej)=>{ const c=document.createElement('link'); c.rel='stylesheet'; c.href='https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css'; document.head.appendChild(c);
  const s=document.createElement('script'); s.src='https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js'; s.onload=()=>res(); s.onerror=()=>{ LLP=null; rej(); }; document.head.appendChild(s); }); }
function gcPoints(a,b,n){ const toV=(la,lo)=>[Math.cos(la*R)*Math.cos(lo*R),Math.cos(la*R)*Math.sin(lo*R),Math.sin(la*R)]; const A=toV(a.lat,a.lng),B=toV(b.lat,b.lng); const w=Math.acos(Math.max(-1,Math.min(1,A[0]*B[0]+A[1]*B[1]+A[2]*B[2]))); const out=[];
  for(let i=0;i<=n;i++){ const f=i/n, s1=Math.sin((1-f)*w)/Math.sin(w), s2=Math.sin(f*w)/Math.sin(w); const v=A.map((x,j)=>s1*x+s2*B[j]); out.push([Math.atan2(v[2],Math.hypot(v[0],v[1]))/R,Math.atan2(v[1],v[0])/R]); } return out; }
function mapSheet(focusSearch){
  const q=qiblaFrom();
  sheet(`<h2 class="h1" style="margin-bottom:10px">Где ты?</h2>
  <form class="row" style="gap:8px" data-f="addr"><label for="addr" class="sr">Адрес</label><input id="addr" class="inp" placeholder="Город, улица, дом" autocomplete="off" enterkeyhint="search"><button class="btn gold" type="submit" style="width:56px;flex-shrink:0" aria-label="Найти">${ic('search',20,2)}</button></form>
  <div class="err" id="addrErr"></div><div class="list" id="addrRes" style="display:none;margin-bottom:8px"></div>
  <div style="position:relative"><div id="map" role="application" aria-label="Карта. Нажми, чтобы поставить точку"></div>
    <button class="back" data-a="mapLocate" aria-label="Моё местоположение" style="position:absolute;right:10px;bottom:10px;z-index:500;background:var(--bg2)">${ic('locate',20)}</button></div>
  <div class="row" style="margin:10px 2px 0;gap:8px;align-items:flex-start"><span class="gold" style="display:flex;margin-top:2px">${ic('pin',16)}</span><span id="ptLabel" style="font-size:14px;font-weight:600">${esc(q.label)}</span></div>
  <p class="muted" style="font-size:12px;margin:6px 2px 0">Нажми на карту или найди адрес. Золотая линия — путь до Каабы.</p>
  <button class="li" data-a="toggleApply" style="padding:0 2px;border:0"><span class="t" style="font-size:14px">Считать по этой точке и время намаза</span><span class="switch ${applyTimes?'on':''}" id="applySw"></span></button>
  <button class="btn gold" data-a="saveMapPt" style="margin-top:6px">Сохранить точку</button>`);
  mPt={lat:q.lat,lng:q.lng,label:q.label,src:q.src==='city'?'map':q.src};
  loadLeaflet().then(()=>{ const el=document.getElementById('map'); if(!el) return;
    if(LMap){ try{LMap.remove()}catch(e){} } mMe=null; mLine=null;
    LMap=L.map(el,{zoomControl:true,attributionControl:true}).setView([q.lat,q.lng],q.src==='city'?11:16);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(LMap);
    L.marker([KAABA.lat,KAABA.lng],{icon:L.divIcon({className:'',html:'<div class="mk-k"></div>',iconSize:[22,22]})}).addTo(LMap);
    placePt(q.lat,q.lng);
    LMap.on('click',e=>{ placePt(e.latlng.lat,e.latlng.lng); mPt.src='map'; setPtLabel('Определяю адрес…'); reverseGeo(e.latlng.lat,e.latlng.lng); hap('light'); });
    setTimeout(()=>LMap.invalidateSize(),320);
  }).catch(()=>{ const el=document.getElementById('map'); if(el) el.innerHTML='<p class="muted" style="padding:16px">Карта не загрузилась. Найди адрес через поиск.</p>'; });
  if(focusSearch) setTimeout(()=>{ const i=document.getElementById('addr'); if(i) i.focus(); },300);
}
function setPtLabel(t){ mPt.label=t; const el=document.getElementById('ptLabel'); if(el) el.textContent=t; }
function placePt(lat,lng){ mPt.lat=lat; mPt.lng=lng; if(!LMap) return;
  if(mMe) mMe.setLatLng([lat,lng]); else mMe=L.marker([lat,lng],{icon:L.divIcon({className:'',html:'<div class="mk-me"></div>',iconSize:[22,22]})}).addTo(LMap);
  if(mLine) LMap.removeLayer(mLine); mLine=L.polyline(gcPoints({lat,lng},KAABA,64),{color:cssv('--gold'),weight:3,opacity:.9,dashArray:'6 8'}).addTo(LMap); }
// Поиск адресов: Photon (OpenStreetMap) — подсказки во время ввода, с приоритетом рядом с тобой
function fmtPlace(p){ const pr=p.properties||{}; const street=pr.street?(pr.street+(pr.housenumber?', '+pr.housenumber:'')):''; const main=pr.name&&pr.name!==pr.street?pr.name:(street||pr.city||pr.state||''); const sub=[main===street?'':street,pr.city||pr.town||pr.village,pr.state].filter(x=>x&&x!==main).filter((x,i,a)=>a.indexOf(x)===i).slice(0,2).join(', '); return {main:main||'Без названия',sub}; }
let srchT=null, srchN=0;
function addrInput(){ clearTimeout(srchT); const v=(document.getElementById('addr').value||'').trim(); const box=document.getElementById('addrRes');
  if(v.length<3){ box.style.display='none'; return; } srchT=setTimeout(()=>addrSearch(true),350); }
async function photonSearch(v,c){ const r=await fetch('https://photon.komoot.io/api/?limit=8&lang=default&zoom=12&q='+encodeURIComponent(v)+'&lat='+c.lat.toFixed(1)+'&lon='+c.lng.toFixed(1)); const d=await r.json(); return d.features||[]; } /* для подсказки хватает района ~10 км — точные координаты не отправляем */
async function nominatimSearch(v,c){ const vb=[c.lng-.6,c.lat+.45,c.lng+.6,c.lat-.45].map(x=>x.toFixed(3)).join(',');
  const r=await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=7&accept-language=ru&viewbox='+vb+'&q='+encodeURIComponent(v)); const d=await r.json();
  return d.map(x=>{ const a=x.address||{}; return {geometry:{coordinates:[+x.lon,+x.lat]},properties:{name:x.name&&x.name!==a.road?x.name:'',street:a.road||a.pedestrian||'',housenumber:a.house_number||'',city:a.city||a.town||a.village||a.municipality||'',state:a.state||''}}; }); }
async function addrSearch(live){ const i=document.getElementById('addr'), err=document.getElementById('addrErr'), box=document.getElementById('addrRes'); if(!i) return; const v=(i.value||'').trim();
  if(!v){ err.textContent='Введи адрес или город'; return; } if(!live) err.textContent='Ищу…';
  const n=++srchN, c=mPt||qiblaFrom(); let f=[];
  try{ f=live?await photonSearch(v,c):await nominatimSearch(v,c); }catch(e){}
  if(!f.length&&!live){ try{ f=await photonSearch(v,c); }catch(e){} }
  if(n!==srchN) return;
  const seen=new Set(); f=f.filter(x=>{ const t=fmtPlace(x), k=t.main+'|'+t.sub; if(seen.has(k)) return false; seen.add(k); return true; }).slice(0,6);
  if(!f.length){ err.textContent=live?'':'Ничего не нашлось. Попробуй: «Краснодар, Красная 1»'; box.style.display='none'; return; } err.textContent='';
  box._d=f; box.style.display='block';
  box.innerHTML=f.map((x,k)=>{ const t=fmtPlace(x); return `<button class="li" data-a="pickAddr" data-v="${k}" style="min-height:54px;padding-top:6px;padding-bottom:6px"><span class="ico" style="width:30px;height:30px">${ic('pin',16)}</span><div class="col" style="flex:1;min-width:0"><span class="t" style="font-size:14px">${esc(t.main)}</span>${t.sub?`<span class="s">${esc(t.sub)}</span>`:''}</div></button>`; }).join(''); }
async function reverseGeo(lat,lng){ try{ const r=await fetch('https://photon.komoot.io/reverse?lang=default&lat='+(+lat).toFixed(3)+'&lon='+(+lng).toFixed(3)); const d=await r.json(); const f=(d.features||[])[0]; if(Math.abs(mPt.lat-lat)>1e-9) return; if(f){ const t=fmtPlace(f); setPtLabel(t.main+(t.sub?', '+t.sub:'')); } else setPtLabel('Точка на карте'); }catch(e){ setPtLabel('Точка на карте'); } }

