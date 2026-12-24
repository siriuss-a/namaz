/* ---------- старт ---------- */
let lastPt={x:innerWidth-40,y:80}; document.addEventListener('pointerdown',e=>{ lastPt={x:e.clientX,y:e.clientY}; },true);
// смена темы: новая тема применяется сразу к живому интерфейсу (всё нажимается), а сверху на 350 мс
// лежит снимок старого вида, в котором от точки касания растёт круглое «окно» — как в референсе, но без блокировки
function themeReveal(fn,pt,after){ pt=pt||lastPt; const old=curTheme;
  if(RM()||liteOn()||!document.body.animate){ fn(); if(after) after(); return; }
  document.querySelectorAll('.thx').forEach(e=>e.remove());
  const ov=document.createElement('div'); ov.className='thx'+(document.body.classList.contains('hs-glass')?' hs-glass':'');
  const T=THEMES[old]||{}; for(const k in T){ if(k!=='ru') ov.style.setProperty('--'+k,T[k]); }
  const glow=document.createElement('div'); glow.className='thxg'; ov.appendChild(glow);
  const sy=window.scrollY, root=document.getElementById('app'), sources=root.querySelectorAll('#view>*'), app=root.cloneNode(true); app.querySelectorAll('#view>*').forEach((e,i)=>{ const src=sources[i]; if(src){ const r=src.getBoundingClientRect(); if(r.bottom<-50||r.top>innerHeight+50) e.style.visibility='hidden'; } }); app.style.cssText=`position:absolute;left:0;right:0;top:${-sy}px`; ov.appendChild(app);
  const tb=document.getElementById('tabs').cloneNode(true); ov.appendChild(tb);
  ov.querySelectorAll('[id]').forEach(e=>e.setAttribute('data-id',e.id)); ['app','tabs'].forEach(i=>{});
  document.body.appendChild(ov);
  fn(); if(after) after();
  const R=Math.hypot(Math.max(pt.x,innerWidth-pt.x),Math.max(pt.y,innerHeight-pt.y))+4, t0=performance.now(), D=350;
  const ease=t=>1-Math.pow(1-t,3.4);
  (function step(now){ const p=Math.min(1,(now-t0)/D), r=R*ease(p);
    const m=`radial-gradient(circle at ${pt.x}px ${pt.y}px, transparent ${r}px, #000 ${r+1.5}px)`; ov.style.webkitMaskImage=m; ov.style.maskImage=m;
    if(p<1) requestAnimationFrame(step); else ov.remove(); })(t0); }
// Авто: ночью (от Магриба до восхода) — тёмная тема, днём — светлая
function isNightNow(){ const T=today(), t=times(T.y,T.m,T.d); return T.min>=t.maghrib*60||T.min<t.sunrise*60; }
function themeFor(){ const m=S.mode||'auto', d=THEMES[S.dayTheme]?S.dayTheme:'white', n=THEMES[S.nightTheme]?S.nightTheme:'desert'; return m==='day'?d:m==='night'?n:(isNightNow()?n:d); }
const nightTheme=themeFor;
function syncNight(pt,instant){ const want=nightTheme(); if(want!==curTheme){ if(instant||!lastVK){ applyTheme(want); try{ applyTgColors(); }catch(e){} return; } themeReveal(()=>{ applyTheme(want); try{ applyTgColors(); }catch(e){} },pt||{x:innerWidth/2,y:0},()=>{ if(tab==='home'&&!stack.length) paintSky(); }); } }
// отметки, сделанные кнопкой «✅ Совершил» под азаном от бота
let mkPullT=-1e9; function marksPull(idata){ const id=idata||(tg&&tg.initData); if(!id||mono()-mkPullT<20e3) return; mkPullT=mono();
  fetch(API()+'/marks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({initData:id})}).then(r=>r.ok?r.json():null).then(d=>{ if(!d||!d.marks) return; const got=[];
    for(const k in d.marks){ if(!/^\d{4}-\d\d-\d\d$/.test(k)) continue; for(const id in d.marks[k]){ if(!PR.some(p=>p.id===id)) continue; const L=S.log[k]=S.log[k]||{}; if(!L[id]){ L[id]=true; got.push(PR.find(p=>p.id===id).ru); } } }
    if(got.length){ save(); softRender(); toast('Из Telegram отмечено: '+got.join(', ')); } }).catch(()=>{}); }
// вернулся в приложение спустя время — сразу показываем актуальный день и намаз
function resumeApp(){
  if(document.hidden) return;
  marksPull();
  if(S.gzPending) setTimeout(gzResume,500);
  try{ syncNight(null,true); render(); }catch(e){ errLog(e,'resume'); }
}
function tick(){ try{ adhanCheck(); if(!document.hidden) syncNight(); }catch(e){ errLog(e,'tick'); } if(document.hidden||tab!=='home'||stack.length) return; const np=nextPrayer(), n=document.getElementById('np-name'); if(!n) return;
  if(n.textContent!==np.p.ru){ render(); return; }
  const time=document.getElementById('np-time'), left=document.getElementById('np-left');
  const at=hm(np.at), remaining=leftStr(np.left);
  if(time.textContent!==at) time.textContent=at;
  if(left.textContent!==remaining){
    left.textContent=remaining;
    if(!RM()&&left.animate&&!liteOn()) left.animate([{opacity:.65},{opacity:1}],{duration:160});
  }
  paintSky();
}
// облегчённый режим: на слабых Android стекло (размытие) и мерцание звёзд дают рывки при прокрутке
function weakDevice(){ try{ const m=navigator.deviceMemory, c=navigator.hardwareConcurrency, a=/Android/i.test(navigator.userAgent); return !!((m&&m<=3)||(a&&c&&c<=4)); }catch(e){ return false; } }
function liteOn(){ const v=S.ui.lite||'auto'; return v==='on'||(v==='auto'&&weakDevice()); }
function applyStyle(){ document.body.classList.toggle('lite',liteOn()); const g=(S.ui.style||'glass')==='glass'; document.body.classList.toggle('hs-glass',g); document.body.classList.toggle('hs-arT',g); }
function init(){ applyStyle();
  applyTheme(themeFor()); setSession();
  if(tg){ try{ tg.ready(); tg.expand(); if(tgv('6.1')){ applyTgColors(); tg.BackButton.onClick(()=>{ if(document.getElementById('sheet').classList.contains('locked')) return; if(document.getElementById('drawer').classList.contains('open')) closeDrawer(); else if(document.getElementById('sheet').classList.contains('open')) closeSheet(); else pop(); }); }  if(tgv('7.7')) tg.disableVerticalSwipes(); if(tgv('8.0')) tg.onEvent('activated',()=>setTimeout(gzResume,400)); }catch(e){ errLog(e,'tgInit'); } cloudPull(); }
  if(S.pro&&S.proUntil&&S.proUntil<Date.now()){ S.pro=false; save(); }
  syncNight(null,true); render(); if(NATIVE) applyTheme(curTheme);
  if(!NATIVE&&'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{}); setTimeout(checkAch,1500); (window.requestIdleCallback||(f=>setTimeout(f,2500)))(()=>{ try{ const dp=document.querySelector('#drawer .dp'); if(dp&&!document.getElementById('drawer').classList.contains('open')&&!dp._h){ const h=drawerHTML(); dp.innerHTML=h; dp._h=h; } }catch(e){ errLog(e,'drawerWarm'); } },{timeout:4000}); setInterval(tick,15000); setTimeout(()=>syncServer(true),1500); setTimeout(()=>marksPull(),1200); if(NATIVE){ setTimeout(()=>nativeSchedule(true).catch(()=>{}),1200); document.addEventListener('visibilitychange',()=>{ if(!document.hidden) nativeSchedule(true).catch(()=>{}); }); }
  document.addEventListener('visibilitychange',resumeApp);
  try{ const go=new URLSearchParams(location.search).get('go')||(tg&&tg.initDataUnsafe&&tg.initDataUnsafe.start_param)||'';
    if(go==='azkar-morning'||go==='azkar-evening'){ zkTab=go==='azkar-morning'?'morning':'evening'; go_t('azkar'); } else if(go==='gaza') go_t('gaza'); }catch(e){ errLog(e,'startParam'); }
  if(CONFIG.beta&&!(S.betaOK&&S.betaOK.v===CONFIG.docsV)) setTimeout(betaSheet,400);
  else if(!S.onboarded){ S.seenV=APPV; setTimeout(()=>madhabSheet(true),400); }
  else if(S.seenV!==APPV) setTimeout(whatsNew,900);
}
init();
