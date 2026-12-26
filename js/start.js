/* ---------- старт ---------- */
// Reveal the new palette from the pressed tile. Older WebViews use one temporary layer.
let activeReveal=null;
function themeReveal(fn,pt){
 if(activeReveal){activeReveal.skipTransition();activeReveal=null;}
 document.querySelectorAll('.thx').forEach(e=>e.remove());
 if(RM()||document.hidden){fn();return;}
 const {x,y}=pt||{x:innerWidth/2,y:innerHeight/2};
 const radius=Math.ceil(Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y)))+3;
 if(document.startViewTransition&&!liteOn()){
  const st=document.documentElement.style;
  st.setProperty('--reveal-at',x+'px '+y+'px');
  st.setProperty('--reveal-size',radius+'px');
  const transition=document.startViewTransition(fn);
  activeReveal=transition;
  transition.ready.catch(()=>{});
  transition.finished.finally(()=>{if(activeReveal===transition)activeReveal=null;});
  return;
 }
 if(!document.body.animate){fn();return;}
 const ov=document.createElement('div');
 ov.className='thx'; ov.inert=true; ov.setAttribute('aria-hidden','true');
 for(const [k,v] of Object.entries(THEMES[curTheme]))if(k!=='ru')ov.style.setProperty('--'+k,v);
 const app=document.getElementById('app').cloneNode(true);
 app.style.cssText=`position:absolute;inset:${-scrollY}px 0 auto;max-width:480px;margin:auto`;
 ov.append(app,document.getElementById('tabs').cloneNode(true));
 ov.querySelectorAll('[id]').forEach(e=>{e.dataset.id=e.id;e.removeAttribute('id');});
 document.body.appendChild(ov);
 fn();
 const t0=performance.now(),duration=liteOn()?320:650;
 function frame(now){
  if(!ov.isConnected)return;
  const p=Math.min(1,Math.max(0,(now-t0)/duration)),r=radius*(1-(1-p)**3);
  ov.style.webkitMaskImage=ov.style.maskImage=`radial-gradient(circle at ${x}px ${y}px,transparent ${r}px,#000 ${r+3}px)`;
  if(p<1)requestAnimationFrame(frame);else ov.remove();
 }
 requestAnimationFrame(frame);
}
function changeAppearance(el){
 const r=el.getBoundingClientRect();
 const pt={x:r.left+r.width/2,y:r.top+r.height/2};
 const focused=document.activeElement===el, action=el.dataset.a;
 themeReveal(()=>{
  applyStyle();applyTheme(themeFor());render();
  if(focused)document.querySelector(`[data-a="${action}"]${el.dataset.v?'[data-v="'+el.dataset.v+'"]':''}`)?.focus({preventScroll:true});
 },pt);
}
// Авто: ночью (от Магриба до восхода) — тёмная тема, днём — светлая
function isNightNow(){ const T=today(), t=times(T.y,T.m,T.d); return T.min>=t.maghrib*60||T.min<t.sunrise*60; }
function themeFor(){
 if(S.mode==='manual')return THEMES[S.theme]?S.theme:'desert';
 return isNightNow()?(THEMES[S.nightTheme]?S.nightTheme:'desert'):(THEMES[S.dayTheme]?S.dayTheme:'white');
}
function syncNight(pt,instant){
 const want=themeFor(); if(want===curTheme)return;
 if(instant||!lastVK){applyTheme(want);return;}
 themeReveal(()=>{
  applyTheme(themeFor());
  if(tab==='home'&&!stack.length)paintSky();
  if(stack.at(-1)==='themes'||(tab==='profile'&&!stack.length))render();
 },pt||{x:innerWidth/2,y:0});
}
// отметки, сделанные кнопкой «✅ Совершил» под азаном от бота
let mkPullT=-1e9; function marksPull(idata){ if(!CONFIG.apiUrl)return; const id=idata||(tg&&tg.initData); if(!id||mono()-mkPullT<20e3) return; mkPullT=mono();
  fetch(API()+'/marks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({initData:id})}).then(r=>r.ok?r.json():null).then(d=>{ if(!d||!d.marks) return; const got=[];
    for(const k in d.marks){ if(!/^\d{4}-\d\d-\d\d$/.test(k)) continue; for(const id in d.marks[k]){ if(!PR.some(p=>p.id===id)) continue; const L=S.log[k]=S.log[k]||{}; if(!L[id]){ L[id]=true; got.push(PR.find(p=>p.id===id).ru); } } }
    if(got.length){ save(); softRender(); toast('Из Telegram отмечено: '+got.join(', ')); } }).catch(()=>{}); }
// вернулся в приложение спустя время — сразу показываем актуальный день и намаз
let lastReleaseCheck=0,checkingRelease=false;
async function checkRelease(manual=false){
 if(NATIVE||checkingRelease||(!manual&&Date.now()-lastReleaseCheck<300000))return;
 checkingRelease=true;lastReleaseCheck=Date.now();
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000);
 if(manual)toast('Проверяем обновления…');
 try{
   const res=await fetch('sw.js?check='+lastReleaseCheck,{cache:'no-store',signal:controller.signal});
   const match=res.ok&&(await res.text()).match(/^\/\/ Mihrab (\d+\.\d+\.\d+)\s/);
   if(!match)throw Error('release');
   const parts=APPV.split('.');
   const diff=match[1].split('.').map((v,i)=>Number(v)-Number(parts[i])).find(n=>n!==0);
   if(!diff||diff<0){if(manual)toast('Установлена последняя версия · '+APPV);return;}
   if(document.hidden)return;
   const el=document.getElementById('toast');
   if(!manual&&el.classList.contains('show'))return;
   clearTimeout(el._t);
   el.innerHTML='<span>Доступна Mihrab '+match[1]+'</span><button class="tundo">Обновить</button>';
   el.classList.add('show','act');
   el.querySelector('button').onclick=()=>{
     const url=new URL(location.href);
     url.searchParams.set('mihrab',Date.now());
     location.replace(url.href);
   };
   el._t=setTimeout(()=>el.classList.remove('show','act'),12000);
 }catch(_){if(manual)toast('Не удалось проверить. Попробуйте позже');}
 finally{checkingRelease=false;clearTimeout(timer);}
}
function resumeApp(){
  if(document.hidden) return;
  checkRelease();
  marksPull();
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
function liteOn(){return weakDevice();}
function applyStyle(){
 document.body.classList.toggle('lite',liteOn());
 document.body.classList.toggle('hs-glass',S.ui.style==='glass');
}
// One cached radial light map. Stochastic alpha rounding avoids concentric bands on dark themes.
function prepareSunlight(){
 try{
  const c=document.createElement('canvas'),n=768;
  c.width=c.height=n;
  const ctx=c.getContext('2d'),image=ctx.createImageData(n,n),d=image.data;
  let seed=381;
  for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i+=4){
   const u=(2*x+1)/n-1,v=(2*y+1)/n-1,r2=u*u+v*v;
   if(r2>=1)continue;
   const a=180*(1-r2)**3/(1+51*r2);
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   d[i]=255;d[i+1]=201;d[i+2]=104;
   d[i+3]=Math.floor(a+seed/4294967296);
  }
  ctx.putImageData(image,0,0);
  document.documentElement.style.setProperty('--solar','url('+c.toDataURL()+')');
 }catch(_){ /* CSS fallback for restricted WebViews */ }
}
function init(){ applyStyle();
  (window.requestIdleCallback||requestAnimationFrame)(prepareSunlight);
  applyTheme(themeFor());
  if(tg){ try{ tg.ready(); tg.expand(); if(tgv('6.1')){ applyTgColors(); tg.BackButton.onClick(()=>{ const modal=document.querySelector('dialog[open]'); if(modal){modal.close();return;}  if(document.getElementById('sheet').classList.contains('locked')) return; if(document.getElementById('drawer').classList.contains('open')) closeDrawer(); else if(document.getElementById('sheet').classList.contains('open')) closeSheet(); else pop(); }); }  if(tgv('7.7')) tg.disableVerticalSwipes();  }catch(e){ errLog(e,'tgInit'); } }
  if(S.pro&&S.proUntil&&S.proUntil<Date.now()){ S.pro=false; save(); }
  syncNight(null,true); render(); if(NATIVE) applyTheme(curTheme);
  if(!NATIVE&&'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(()=>{}); setTimeout(checkAch,1500); (window.requestIdleCallback||(f=>setTimeout(f,2500)))(()=>{ try{ const dp=document.querySelector('#drawer .dp'); if(dp&&!document.getElementById('drawer').classList.contains('open')&&!dp._h){ const h=drawerHTML(); dp.innerHTML=h; dp._h=h; } }catch(e){ errLog(e,'drawerWarm'); } },{timeout:4000}); setInterval(tick,15000); setTimeout(()=>syncServer(true),1500); setTimeout(()=>marksPull(),1200); if(NATIVE){ setTimeout(()=>nativeSchedule(true).catch(()=>{}),1200); document.addEventListener('visibilitychange',()=>{ if(!document.hidden) nativeSchedule(true).catch(()=>{}); }); }
  setTimeout(()=>checkRelease(),2500);
  document.addEventListener('visibilitychange',resumeApp);
  try{ const go=new URLSearchParams(location.search).get('go')||(tg&&tg.initDataUnsafe&&tg.initDataUnsafe.start_param)||'';
    if(go==='azkar-morning'||go==='azkar-evening'){ zkTab=go==='azkar-morning'?'morning':'evening'; go_t('azkar'); }  }catch(e){ errLog(e,'startParam'); }
  if(!(S.agreements&&S.agreements.v===CONFIG.docsV)) setTimeout(welcomeSheet,400);
  else if(!S.onboarded){ S.seenV=APPV; setTimeout(()=>madhabSheet(true),400); }
  else if(S.seenV!==APPV) setTimeout(whatsNew,900);
}
init();
initAccounts();
