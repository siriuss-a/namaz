/* ---------- шторки ---------- */
let shT=null;
function sheet(html){ clearTimeout(shT); const s=document.getElementById('sheet'), sb=s.querySelector('.sb'); s.classList.remove('closing'); sb.style.transform=''; sb.style.transition=''; s.querySelector('.sc').style.opacity='';
  sb.innerHTML='<div class="grab"></div>'+html; sb.scrollTop=0; const was=s.classList.contains('open'); s.classList.add('open'); if(!was) snd('pop'); }
function closeSheet(force){ const sh=document.getElementById('sheet'); if(!sh.classList.contains('open')) return; if(sh.classList.contains('locked')&&force!==true) return; if(wDirty){ wDirty=false; setTimeout(render,240); } setTimeout(maybeTour,700); sh.classList.remove('locked'); sh.classList.add('closing'); clearTimeout(shT);
  shT=setTimeout(()=>{ sh.classList.remove('open','closing'); const sb=sh.querySelector('.sb'); sb.style.transform=''; sb.style.transition=''; sh.querySelector('.sc').style.opacity=''; },230); if(AddMap){ try{AddMap.remove()}catch(e){} AddMap=null; } if(LMap){ try{LMap.remove()}catch(e){} LMap=null; mMe=null; mLine=null; } }
const feat=(i,t,s)=>`<div class="feat"><span class="ico">${ic(i,18)}</span><div class="col" style="text-align:left"><b style="font-size:14px">${t}</b><span class="muted" style="font-size:12px">${s}</span></div></div>`;
function paywall(){ supportSheet(); }
function keySheet(){
  sheet(`<h2 class="h1" style="margin-bottom:6px">Активировать ключ</h2><p class="muted" style="font-size:14px;margin:0 0 14px">Ключ приходит в боте после оплаты по СБП.</p>
  <form data-f="key"><label for="kin" class="sr">Ключ</label><input id="kin" class="inp key" placeholder="NAMAZ-XXXX-XXXX" autocomplete="off" spellcheck="false" maxlength="15"><div class="err" id="kerr"></div><button class="btn gold" type="submit" style="margin-top:6px">Активировать</button></form>`);
  setTimeout(()=>{ const i=document.getElementById('kin'); if(i) i.focus(); },250);
}
function celebrate(){ const w=document.createElement('div'); w.className='celebrate'; let h='<b>Спасибо!</b>'; for(let i=0;i<40;i++){ h+=`<i style="left:${Math.random()*100}%;--dx:${(Math.random()*80-40).toFixed(0)}px;animation-delay:${(Math.random()*.6).toFixed(2)}s;width:${(4+Math.random()*6).toFixed(0)}px;height:${(4+Math.random()*6).toFixed(0)}px;opacity:${(.5+Math.random()*.5).toFixed(2)}"></i>`; } w.innerHTML=h; document.body.appendChild(w); snd('ok'); hap('ok'); setTimeout(()=>w.remove(),3000); }
function grantPro(days){ S.pro=true; const base=S.proUntil&&S.proUntil>Date.now()?S.proUntil:Date.now(); S.proUntil=base+days*864e5; S.celebrate=true; save(); closeSheet(); go('gaza'); toast('PRO открыт · спасибо за помощь'); }
function cityList(q){ q=(q||'').trim().toLowerCase(); return Object.entries(CITIES).filter(([k,c])=>!q||c.ru.toLowerCase().includes(q)).map(([k,c])=>`<button class="li" data-a="setCity" data-v="${k}"><span class="t">${c.ru}</span><span class="s">UTC+${c.tz}</span>${S.city===k?`<span class="gold">${ic('check',18,2.2)}</span>`:''}</button>`).join('')||`<div class="li"><span class="muted" style="font-size:14px">Нет в списке — найди адрес на карте</span></div>`; }
function citySheet(){
  sheet(`<h2 class="h1" style="margin-bottom:14px">Город</h2>
  <div class="grid2" style="margin-bottom:12px"><button class="btn ghost" data-a="geo" style="font-size:13px">${ic('locate',18)}По GPS</button><button class="btn ghost" data-a="qMapCity" style="font-size:13px">${ic('map',18)}Любой адрес</button></div>
  <input id="cityq" class="inp" placeholder="Найти город" autocomplete="off" style="margin-bottom:10px">
  <div class="list" id="cityres">${cityList('')}</div>
  <p class="muted" style="font-size:12px;margin:12px 4px 0">${Object.keys(CITIES).length} городов России и СНГ. Любой другой — через «Любой адрес» или GPS.</p>`);
}
function madhabSheet(first){
  sheet(`<h2 class="h1" style="margin-bottom:6px">${first?'Ас-саляму алейкум':'Мазхаб'}</h2><p class="muted" style="font-size:14px;margin:0 0 14px">${first?'Выбери мазхаб — от него зависят время Асра, сунна-намазы и правила намаза путника.':'Влияет на время Асра, сунна-намазы и правила намаза путника.'}</p>
  <div class="stack">${Object.entries(MADH).map(([k,m])=>`<button class="btn ${mdh()===k?'gold':'ghost'}" data-a="setMadhab" data-v="${k}" data-f="${first?1:0}">${m.ru}</button>`).join('')}</div>
  <p class="muted" style="font-size:12px;margin:14px 0 0;text-align:center">Аср позже только у ханафитов. У шафиитов, маликитов и ханбалитов время Асра одинаковое.</p>`);
}
function methodSheet(){ sheet(`<h2 class="h1" style="margin-bottom:14px">Метод расчёта</h2><div class="list">${Object.entries(METHODS).map(([k,m])=>`<button class="li" data-a="setMethod" data-v="${k}"><span class="t" style="font-size:14px">${m.ru}</span>${S.method===k?`<span class="gold">${ic('check',18,2.2)}</span>`:''}</button>`).join('')}</div>`); }
function prayerPreview(adj=S.adj,madhab=S.madhab){
  const {y,m,d}=today();
  return calcTimes(y,m,d,loc(),{method:S.method,madhab,adj});
}
function applyOffset(id,minutes){
  const adj={...S.adj,[id]:minutes}, t=prayerPreview(adj);
  const order=['fajr','sunrise','dhuhr','asr','maghrib','isha'].map(k=>Math.round(t[k]*60));
  if(!Number.isInteger(minutes)||order.some((v,i)=>!Number.isFinite(v)||(i&&v<=order[i-1]))){
    toast('Проверь время и порядок намазов'); return;
  }
  S.adj=adj; save(); adjustSheet(); render(); hap('light');
}
function offsetSheet(id){
  const p=PR.find(x=>x.id===id); if(!p) return;
  const base=prayerPreview({})[id], current=prayerPreview()[id];
  sheet(`<h2 class="h1">${p.ru}</h2><p>По расчёту сегодня в ${hm(base)}</p>
    <form data-f="offset" id="offsetForm" data-id="${id}">
    <label for="localTime">Время по расписанию мечети сегодня</label>
    <input class="inp" id="localTime" type="time" required value="${hm(current)}">
    <p class="muted">Разница в минутах будет применяться каждый день, в том числе при смене города.</p>
    <button class="btn gold" type="submit">Применить поправку</button></form>
    <button class="btn ghost" style="margin-top:10px" data-a="resetOffset" data-v="${id}">Вернуть расчёт · ${hm(base)}</button>
    <button class="btn ghost" style="margin-top:10px" data-a="adjust">Назад</button>`);
}
function adjustSheet(){
  const t=prayerPreview(), early=prayerPreview({},'shafii'), late=prayerPreview({},'hanafi');
  sheet(`<h2 class="h1" style="margin-bottom:6px">Поправки</h2>
  <p class="muted" style="font-size:14px;margin:0 0 14px">Нажми на время и введи расписание мечети на сегодня. Кнопки меняют поправку на минуту.</p>
  <div class="list offsets">${PR.map(p=>`<div class="li">
    <button class="offsetTime" data-a="editOffset" data-v="${p.id}">${p.ru}<b>${hm(t[p.id])}</b></button>
    <div class="qc"><button data-a="adj" data-v="${p.id}" data-d="-1" aria-label="${p.ru}, минус минута">${ic('minus',18,2)}</button><span>${(S.adj[p.id]>0?'+':'')+(S.adj[p.id]||0)}</span><button data-a="adj" data-v="${p.id}" data-d="1" aria-label="${p.ru}, плюс минута">${ic('plus',18,2)}</button></div></div>`).join('')}</div>
  <div class="asrInfo"><b>Аср без поправки</b>
    <div class="between"><span>Ханафитский мазхаб</span><b>${hm(late.asr)}</b></div>
    <div class="between"><span>Другие три мазхаба</span><b>${hm(early.asr)}</b></div>
    <button data-a="madhab">Мазхаб · ${MADH[mdh()].ru} ${ic('chev',14)}</button>
  </div>
  ${tg&&tg.initData&&CONFIG.apiUrl?`<button class="btn ghost" data-a="adjSend" style="margin-top:14px">${ic('chat',18)}Помочь сделать время точнее</button><p class="muted" style="font-size:12px;margin:8px 4px 0">Отправим разработчику твой город и эти поправки — это поможет проверить расписание.</p>`:''}`); }
function customSheet(){ sheet(`<h2 class="h1" style="margin-bottom:14px">Свой зикр</h2><form data-f="custom"><label for="cz" class="sr">Название зикра</label><input id="cz" class="inp" placeholder="Например: Салават" maxlength="40"><div class="err" id="czerr"></div><button class="btn gold" type="submit" style="margin-top:6px">Добавить</button></form>`); setTimeout(()=>{ const i=document.getElementById('cz'); if(i) i.focus(); },250); }

/* ---------- действия ---------- */
let applyTimes=true;
const A={
 tab:v=>go(v), back:()=>pop(), push:v=>push(v), closeSheet,
 sunTog:v=>{ const k=pday().key; S.sun=S.sun||{}; const d=S.sun[k]=S.sun[k]||{}; if(d[v]) delete d[v]; else d[v]=1; save(); softRender(); if(d[v]){ const st=sunStat(); if(st.md===st.m){ snd('done'); hap('ok'); fxBurst(innerWidth/2,innerHeight/3,14,true); } else { snd('mark2'); hap('light'); } } else snd('toggleOff'); },
 wSheet:()=>wSheet(),
 wTog:v=>{ const w=S.ui.w, i=w.indexOf(v); if(i>=0) w.splice(i,1); else w.push(v); save(); const n=document.querySelector(`#wlist [data-v="${v}"] .switch`); if(n) n.classList.toggle('on',w.includes(v)); snd(w.includes(v)?'toggle':'toggleOff'); hap('select'); wDirty=true; },
 tourStart:()=>tourStart(),
 adjSend:()=>{ if(!tg||!tg.initData) return; const L=loc(); const t=`Поправки времени: ${placeShort()} (${L.lat.toFixed(3)}, ${L.lng.toFixed(3)}), метод ${METHODS[curMethodKey()].short}, мазхаб ${MADH[mdh()].a}. `+PR.map(p=>p.ru+' '+((S.adj[p.id]||0)>0?'+':'')+(S.adj[p.id]||0)).join(', ');
   fetch(API()+'/feedback',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({initData:tg.initData,text:t,kind:'adj',meta:{v:APPV,lat:L.lat,lng:L.lng,adj:S.adj,method:curMethodKey(),madhab:S.madhab}})}).then(r=>r.json()).then(d=>{ if(d&&d.ok===false) throw 0; toast('Спасибо! Поправки отправлены'); snd('ok'); hap('ok'); }).catch(()=>toast('Не отправилось — попробуй позже')); },
 drawer:()=>openDrawer(), drawerX:()=>closeDrawer(),
 dsec:v=>{ const i=+v; dOpen=(dOpen===i||(dOpen==null&&document.querySelector('#drawer .dacc.open')?.dataset.i==v))?-1:i; document.querySelectorAll('#drawer .dacc').forEach(d=>{ const on=+d.dataset.i===dOpen; d.classList.toggle('open',on); d.querySelector('.dah').setAttribute('aria-expanded',on); }); hap('select'); snd('tap'); },
 dgo:v=>{ closeDrawer(); setTimeout(()=>{ const [k,x]=String(v).split(':');
   if(k==='tab') go(x); else if(k==='sub'){ tab='home'; stack=[]; push(x); } else if(v==='support') supportSheet(); else if(v==='sounds') soundSheet(); else if(v==='share') A.share(); else if(v==='shareTimes') shareTimes(); else if(v==='shareDay') shareDay(); else if(v==='privacy') openExt('https://namaz-treker.netlify.app/privacy.html'); else if(v==='feedback') feedbackSheet(); else if(v==='testersChat') A.testersChat(); },120); },
 share:v=>{ S.flags=S.flags||{}; S.flags.share=1; save(); shareApp(v==='gaza'?'Я помогаю Газе через проверенные фонды — присоединяйся. А ещё тут время намаза, азан и кибла, бесплатно:':null); },
 gzLog:()=>{ sheet(`<div class="col" style="align-items:center;text-align:center;gap:6px;margin-bottom:12px"><span class="gold">${ic('heart',34,1.6)}</span><h2 class="h1">Ты помог Газе</h2><span class="muted" style="font-size:14px">Запиши сумму, если хочешь видеть свой вклад. Это видишь только ты.</span></div>
   <input id="gzSum" class="inp" type="number" inputmode="numeric" min="0" placeholder="Сумма, ₽ (можно пропустить)"><div class="chips" style="margin:10px 0 4px">${[300,500,1000,3000].map(n=>`<button class="chip" data-a="gzPick" data-v="${n}">${fmtNum(n)} ₽</button>`).join('')}</div>
   <button class="btn gold" data-a="gzSave" style="margin-top:10px">${ic('check',18,2.2)}Записать</button>`); },
 gzPick:v=>{ const i=document.getElementById('gzSum'); if(i) i.value=v; hap('select'); },
 gzSave:()=>{ const v=Math.max(0,Math.min(1e7,+(document.getElementById('gzSum').value||0)||0)); S.gz=S.gz||{n:0,sum:0}; S.gz.n++; S.gz.sum+=Math.round(v); S.gz.last=Date.now(); save(); closeSheet(); render(); setTimeout(celebrate,200); },
 sounds:()=>soundSheet(),
 sndTry:()=>{ if(!S.sound){ toast('Сначала включи звуки'); return; } unlockAudio(); ['tap','toggle','mark2','done'].forEach((k,i)=>setTimeout(()=>snd(k),150+i*420)); },
 testersChat:()=>{ if(tg&&tgv('6.1')){ try{ tg.openTelegramLink(CONFIG.testersChat); return; }catch(e){} } openExt(CONFIG.testersChat); },
 notifHide:()=>{ S.notifHide=1; save(); render(); },
 betaChk:(v,el)=>{ betaChecked=!betaChecked; const c=document.getElementById('betaChk'), b=document.getElementById('betaGo'); if(c) c.classList.toggle('on',betaChecked); if(b) b.disabled=!betaChecked; hap('select'); snd(betaChecked?'toggle':'toggleOff'); },
 betaAccept:()=>{ if(!betaChecked) return; S.betaOK={v:CONFIG.docsV,ts:Date.now()}; S.seenV=APPV; save();
   if(tg&&tg.initData&&CONFIG.apiUrl) fetch(API()+'/consent',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({initData:tg.initData,docs:CONFIG.docsV,adult:true})}).catch(()=>{});
   closeSheet(true); snd('done'); hap('ok'); setTimeout(()=>{ fxBurst(innerWidth/2,innerHeight/2,16,true); if(!S.onboarded) setTimeout(()=>madhabSheet(true),500); },260); },
 doc:v=>openExt(DOCS(v)),
 feedback:v=>feedbackSheet(v),
 fbKind:v=>{ fbKind=v; document.querySelectorAll('[data-a="fbKind"]').forEach(b=>b.classList.toggle('on',b.dataset.v===v)); hap('select'); snd('select'); },
 fbSend:()=>{ const t=(document.getElementById('fbText').value||'').trim(), err=document.getElementById('fbErr'); if(t.length<3){ err.textContent='Напиши хотя бы пару слов'; hap('warn'); return; }
   if(!tg||!tg.initData){ if(NATIVE){ openExt('https://t.me/Namaztreker_bot?text='+encodeURIComponent('['+(fbKind||'отзыв')+' · Android '+APPV+'] '+t+(fbKind==='bug'&&errBrief(2,400)?'\n\nОшибки:\n'+errBrief(2,400):''))); closeSheet(); return; } err.textContent='Отправить можно из Telegram-версии'; return; } err.textContent='Отправляю…';
   const meta={v:APPV,screen:stack.length?stack[stack.length-1]:tab,dev:(navigator.userAgent.match(/iPhone|iPad|Android|Mac|Windows/)||['?'])[0]+(tg.platform?' · '+tg.platform:''),theme:curTheme,city:placeShort()}; const er=errBrief(5); if(er) meta.errors=er;
   fetch(API()+'/feedback',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({initData:tg.initData,text:t,kind:fbKind,meta})}).then(r=>r.json()).then(d=>{
     if(!d.ok){ err.textContent=d.error==='limit'?'Сегодня уже много сообщений — продолжи завтра':'Не получилось отправить, попробуй ещё раз'; return; }
     closeSheet(); snd('ok'); hap('ok'); toast('Спасибо! Сообщение получено'); }).catch(()=>{ err.textContent='Нет связи. Попробуй ещё раз'; }); },
 tbFull:()=>tbFull(), shareDay:()=>shareDay(), shareTimes:()=>shareTimes(),
 fastToday:(v,el)=>{ const k=today().key; S.fast.log=S.fast.log||{}; if(S.fast.log[k]) delete S.fast.log[k]; else S.fast.log[k]=1; save(); render(); if(S.fast.log[k]){ snd('mark2'); hap('medium'); const sw=document.querySelector('[data-a="fastToday"] .switch'); if(sw) fxAt(sw,10); } else { snd('toggleOff'); hap('light'); } },
 fastQada:(v,el)=>{ S.fast.qada=Math.max(0,(S.fast.qada||0)+(+el.dataset.d)); save(); render(); hap('light'); snd(+el.dataset.d<0?'mark2':'tap'); },
 gzDonate:v=>gzDonateSheet(v),
 gzFund:v=>{ gzSel.fund=v; document.querySelectorAll('[data-a="gzFund"]').forEach(b=>b.classList.toggle('on',b.dataset.v===v)); hap('select'); snd('select'); },
 gzAmt:v=>{ gzSel.amount=+v; const i=document.getElementById('gzSum'); if(i) i.value=''; document.querySelectorAll('[data-a="gzAmt"]').forEach(b=>b.classList.toggle('on',b.dataset.v===v)); hap('select'); snd('select'); },
 gzAnon:()=>{ gzSel.anon=!gzSel.anon; const sw=document.getElementById('gzAnonSw'); if(sw) sw.classList.toggle('on',gzSel.anon); hap('light'); snd('toggle'); },
 gzGo:async()=>{ if(CONFIG.beta){ closeSheet(); setTimeout(betaPaySheet,260); return; } const i=document.getElementById('gzSum'), own=Math.round(+(i&&i.value)||0), amount=own>=10?own:gzSel.amount, f=CONFIG.funds.find(x=>x.id===gzSel.fund)||CONFIG.funds[0];
   const btn=document.querySelector('[data-a="gzGo"]'); if(btn){ btn.disabled=true; btn.innerHTML='Открываю оплату…'; }
   try{ const r=await fetch(API()+'/pay',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({fund:f.id,amount,anon:gzSel.anon,initData:tg&&tg.initData||''})}); const d=await r.json();
     if(d.ok&&d.url){ S.gzPending={fund:f.id,amount,ts:Date.now(),pid:d.id}; save(); closeSheet(); hap('medium'); openExt(d.url); return; } }catch(e){}
   S.gzPending={fund:f.id,amount,ts:Date.now(),ext:true}; save(); closeSheet(); hap('medium'); openExt(f.url); },
 gzYes:()=>{ const v=Math.round(+(document.getElementById('gzSum').value||0)); if(!(v>=10)){ toast('Укажи сумму — от 10 ₽'); hap('warn'); return; } gzPersonal(Math.min(v,1000000)); },
 gzNo:()=>{ S.gzPending=null; save(); closeSheet(); },
 homeScreen:()=>{ try{ tg.addToHomeScreen(); }catch(e){ toast('Не получилось — обнови Telegram'); } },
 pro:v=>push(v), paywall:()=>supportSheet(), support:()=>{ if(NATIVE) return; supportSheet(); hap('select'); },
 openFund:v=>{ const f=CONFIG.funds[+v]; if(!f) return; hap('medium'); openExt(f.url); },
 donateLink:()=>{ if(CONFIG.beta){ betaPaySheet(); return; } openExt(CONFIG.donateUrl); },
 donateStars:v=>{ if(CONFIG.beta){ betaPaySheet(); return; } const n=+v; if(!tg||!tgv('6.1')){ openExt('https://t.me/Namaztreker_bot?start=donate_'+n); return; } toast('Открываю оплату…');
   fetch(CONFIG.apiUrl+'/invoice',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({initData:tg.initData,stars:n})}).then(r=>r.json()).then(d=>{ if(!d.link) throw 0;
     tg.openInvoice(d.link,st=>{ if(st==='paid'){ closeSheet(); celebrate(); toast('Джазакаллаху хайран! Спасибо за поддержку'); hap('ok'); } }); }).catch(()=>toast('Не получилось открыть оплату, попробуй позже')); },
 adhanPlay:v=>{ if(ADH.id===v){ adhanStop(); render(); } else adhanPlay(v); hap('light'); },
 adhanStop:()=>{ adhanStop(); render(); },
 adhanVoice:v=>{ S.adhan.voice=v; save(); render(); hap('select'); snd('toggle'); },
 fajrAfasy:()=>{ S.adhan.fajr=S.adhan.fajr===false; save(); render(); hap('light'); snd('toggle'); },
 adhanApp:()=>{ S.adhan.app=!S.adhan.app; save(); render(); hap('light'); snd('toggle'); },
 notify:()=>{ const on=!S.notify; const done=()=>{ S.notify=on; save(); syncServer(true); render(); toast(on?'Бот будет присылать азан':'Уведомления от бота выключены'); hap('ok'); };
   if(on&&tg&&tgv('6.9')){ tg.requestWriteAccess(ok=>{ if(ok) done(); else toast('Разреши боту писать тебе, чтобы получать азан'); }); } else if(on&&!tg){ toast('Уведомления работают внутри Telegram'); } else done(); },
 natExact:()=>{ const LN=NP('LocalNotifications'); if(!LN||!LN.changeExactNotificationSetting) return; LN.changeExactNotificationSetting().then(r=>{ S.exactOK=r&&r.exact_alarm==='granted'; save(); nativeSchedule(true).catch(()=>{}); render(); }).catch(()=>{}); },
 natNotif:()=>{ S.nativeNotif=S.nativeNotif===false; save(); nativeSchedule(true).catch(()=>{}); render(); hap('light'); snd('toggle'); toast(S.nativeNotif!==false?'Азан будет приходить уведомлением':'Уведомления выключены'); },
 setHero:v=>{ S.hero=v; save(); render(); hap('select'); snd('toggle'); },
 nameOpen:v=>{ nameSheet(+v); hap('select'); },
 mqGeo:()=>{ toast('Определяю местоположение…'); getLocation((lat,lng)=>{ MQ.at={lat,lng}; MQ.label='Рядом со мной'; MQ.data=null; MQ.key=''; mqLoad(); render(); hap('ok'); },e=>toast(e||'Не удалось определить место')); },
 mqHere:()=>{ if(!MQMap) return; const c=MQMap.getCenter(); MQ.at={lat:c.lat,lng:c.lng}; MQ.label='Точка на карте'; MQ.data=null; MQ.key=''; mqLoad(); render(); hap('select'); },
 mqF:v=>{ MQ.f=v; mqPaint(); hap('select'); snd('tap'); },
 mqOpen:v=>mqSheet(v),
 mqRadius:()=>{ MQ.r=MQ.r>=25?2:MQ.r===2?5:MQ.r===5?10:25; MQ.key=''; mqLoad(true); const c=document.querySelector('[data-a="mqRadius"]'); if(c) c.innerHTML=ic('map',15)+MQ.r+' км'; hap('select'); snd('select'); },
 mqRetry:()=>{ MQ.key=''; MQ.data=null; mqLoad(); render(); },
 mqRoute:(v,el)=>{ const m=mqView()[+v]; if(!m) return; const k=el.dataset.m; hap('medium'); openExt(k==='g'?`https://www.google.com/maps/dir/?api=1&destination=${m.lat},${m.lng}&travelmode=walking`:k==='d'?`https://2gis.ru/routeSearch/rsType/pedestrian/to/${m.lng},${m.lat}`:`https://yandex.ru/maps/?rtext=~${m.lat},${m.lng}&rtt=pd`); },
 mqAdd:()=>mqAddSheet(),
 addKind:(v,el)=>{ addKind=v; document.querySelectorAll('#addKinds .chip').forEach(x=>x.classList.toggle('on',x===el)); hap('select'); },
 addLocate:()=>getLocation((lat,lng)=>{ if(AddMap) AddMap.setView([lat,lng],18); hap('ok'); },e=>toast(e)),
 addSave:()=>{ const n=(document.getElementById('addName').value||'').trim(), note=(document.getElementById('addNote').value||'').trim(), err=document.getElementById('addErr');
   if(n.length<3){ err.textContent='Напиши название — хотя бы 3 буквы'; hap('warn'); return; } if(!AddMap) return; const c=AddMap.getCenter(); err.textContent='Сохраняю…';
   fetch(API()+'/places',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'add',initData:tg.initData,lat:c.lat,lng:c.lng,name:n,note,kind:addKind})}).then(r=>r.json()).then(d=>{
     if(!d.ok){ err.textContent={limit:'Сегодня ты уже добавил 5 мест — спасибо! Продолжи завтра.',dup:'Это место уже есть на карте.',auth:'Открой приложение заново из бота и попробуй ещё раз.'}[d.error]||'Не получилось сохранить. Попробуй ещё раз.'; hap('warn'); return; }
     delete MQD.user[Math.floor(c.lat)+'_'+Math.floor(c.lng)]; S.flags=S.flags||{}; S.flags.place=1; save(); closeSheet(); snd('drop'); hap('ok'); fxBurst(window.innerWidth/2,window.innerHeight/2,18); toast('Место добавлено — джазакаЛлаху хайран!'); MQ.key=''; mqLoad(true); }).catch(()=>{ err.textContent='Нет связи с сервером. Попробуй ещё раз.'; }); },
 mqYes:v=>mqVote(v,'yes'), mqFlag:v=>mqVote(v,'flag'),
 city:citySheet, madhab:()=>madhabSheet(false), method:methodSheet, adjust:adjustSheet,
 azkarAfter:()=>{ zkTab='after'; go('azkar'); },
 mark:v=>{ const P=pday(), T={key:P.key}; if(P.t[v]*60>P.min&&!(S.log[P.key]||{})[v]){ toast('Время этого намаза ещё не наступило'); hap('warn'); return; }
   const d=S.log[P.key]=S.log[P.key]||{}; d[v]=!d[v]; if(!d[v]) delete d[v]; save(); if(!d[v]) toastUndo('Отметка снята',()=>{ (S.log[P.key]=S.log[P.key]||{})[v]=true; save(); softRender(); });
   if(d[v]){ snd('mark2'); hap('medium'); } else { snd('tap'); hap('light'); }
   softRender(); const el=document.getElementById('dot-'+v); if(el&&d[v]){ el.classList.add('pop'); fxAt(el,12); }
   if(doneCount(T.key)===5&&d[v]) setTimeout(allDone,420); },
 zkTab:v=>{ zkTab=v; render(); hap('select'); snd('tap'); },
 zk:v=>{ const i=+v, z=AZKAR[zkTab][i], n=z.n||1, k=zkKey(), store=zkTab==='after'?zkCount:S.zk; const o=store[k]=store[k]||{}; o[i]=(o[i]||0)+1; if(o[i]>n) o[i]=0;
   if(zkTab!=='after'){ for(const kk in S.zk) if(kk.split(':')[1]!==pday().key) delete S.zk[kk]; save(); }
   if(zkTab==='morning'&&AZKAR.morning.every((z,j)=>((store[k]||{})[j]||0)>=(z.n||1))){ S.flags=S.flags||{}; if(!S.flags.azm){ S.flags.azm=1; save(); } }
   if(o[i]===n){ snd('done'); hap('ok'); } else { snd('bead'); hap('light'); } softRender(); if(o[i]===n){ const b=document.querySelector(`[data-a="zk"][data-v="${i}"]`); if(b){ b.classList.add('pop'); fxAt(b,10); } } },
 target:v=>{ if(S.tasbih.target===+v) return; S.tasbih.target=+v; S.tasbih.phase=0; S.tasbih.n=0; save(); render(); snd('tap'); hap('select'); },
 tbReset:()=>{ S.tasbih.n=0; S.tasbih.phase=0; save(); render(); hap('medium'); },
 countBead:tbTick,
 askDeleteZikr:v=>{
   const c=S.tasbih.custom[+v]; if(!c) return;
   sheet(`<h2 class="h1">Удалить зикр?</h2><p dir="auto" style="overflow-wrap:anywhere">${esc(c.ru)}</p>
     <p class="muted">Счёт этого зикра будет удалён. Общее число повторений сохранится.</p>
     <div class="grid2"><button class="btn ghost" data-a="closeSheet">Отмена</button>
     <button class="btn gold" data-a="deleteZikr" data-v="${+v}">Удалить</button></div>`);
 },
 deleteZikr:(v,el)=>{
   const tb=S.tasbih, i=+v;
   if(!tb.custom[i]||el.disabled) return;
   el.disabled=true;
   tb.custom.splice(i,1);
   if(tb.customSel===i){ tb.customSel=null; tb.n=0; tb.phase=0; tb.target=33; }
   else if(tb.customSel!=null&&tb.customSel>i) tb.customSel--;
   save(); closeSheet(); render(); toast('Зикр удалён');
 },
 addCustom:customSheet,
 useCustom:v=>{ if(S.tasbih.customSel===+v) return; S.tasbih.customSel=+v; S.tasbih.n=0; save(); render(); window.scrollTo({top:0,behavior:'smooth'}); },
 useStd:()=>{ S.tasbih.customSel=null; S.tasbih.target=33; S.tasbih.n=0; S.tasbih.phase=0; save(); render(); window.scrollTo({top:0,behavior:'smooth'}); },
 travel:()=>{ S.travel=!S.travel; save(); render(); hap('medium'); snd('tap'); },
 dayOpen:v=>daySheet(v||pday().key),
 dayTog:v=>{ const [k,id]=v.split('|'), d=S.log[k]=S.log[k]||{}; if(d[id]) delete d[id]; else d[id]=true; save(); if(d[id]){ snd('mark2'); hap('medium'); } else { snd('tap'); hap('light'); } dayRefresh(k); if(k===pday().key&&doneCount(k)===5&&d[id]) setTimeout(allDone,420); },
 dayEx:v=>{ const k=v, P=pday(); if(k===P.key){ if(S.exOn) exOff(); else { S.exOn=true; S.exFrom=k; } } else { const d=S.log[k]=S.log[k]||{}; if(d.ex) delete d.ex; else d.ex=1; } save(); hap('select'); snd('toggle'); dayRefresh(k); },
 exOff:()=>{ exOff(); save(); render(); hap('ok'); toast('Режим освобождения выключен'); },
 dayQada:v=>{ const k=v, lg=S.log[k]=S.log[k]||{}, miss=PR.filter(p=>!lg[p.id]); if(!miss.length) return; miss.forEach(p=>{ S.qada[p.id]=(S.qada[p.id]||0)+1; }); lg.qd=1; lg.rv=1; save(); hap('ok'); snd('done'); toast('В каза добавлено: '+miss.length); if(document.querySelector('#sheet.open')) dayRefresh(k); else render(); },
 yDismiss:v=>{ const d=S.log[v]=S.log[v]||{}; d.rv=1; save(); softRender(); hap('light'); },
 khStart:v=>{ const k=khS(); k.days=+v; k.start=pday().key; k.done=0; save(); render(); snd('done'); hap('ok'); },
 khRead:()=>{ const I=khInfo(); qPages().then(p=>{ const [n,a]=p.p[I.from-1]; A.qOpen(n+':'+a); }).catch(()=>toast('Не удалось загрузить. Проверь интернет.')); },
 khJuz:v=>{ qPages().then(p=>{ const [n,a]=p.j[v-1]; A.qOpen(n+':'+a); }).catch(()=>{}); },
 khDone:()=>{ const k=khS(), I=khInfo(); k.done=I.to; if(k.done>=604){ k.count=(k.count||0)+1; k.start=null; k.done=0; save(); render(); setTimeout(()=>{ fxBurst(innerWidth/2,innerHeight/3,26,true); snd('done'); hap('ok'); toast('Хатм завершён! МашаАллах'); },200); return; } save(); softRender(); snd('mark2'); hap('medium'); toast('Засчитано: до стр. '+k.done); },
 khReset:()=>{ const k=khS(); k.start=null; k.done=0; save(); render(); hap('light'); },
 gTab:(v,el)=>{ if(gTab===v) return; gTab=v; const sg=el.closest('.mseg'); if(sg){ sg.dataset.i=['salah','wudu','rak'].indexOf(v); sg.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.v===v)); } hap('select'); setTimeout(render,180); },
 zNis:(v,el)=>{ S.zk2=S.zk2||{}; S.zk2.nis=v; save(); const sg=el.closest('.mseg'); if(sg){ sg.dataset.i=v==='silver'?1:0; sg.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.v===v)); } const r=document.getElementById('zRes'); if(r) r.innerHTML=zakatRes(); hap('select'); },
 qRepSet:()=>{ const q=qS(), z=[1,3,5,10]; q.rep=z[(z.indexOf(q.rep||1)+1)%z.length]; save(); const e=document.getElementById('qRepB'); if(e) e.textContent=q.rep>1?'повтор ×'+q.rep:'без повтора'; QP.rep=q.rep; hap('select'); toast(q.rep>1?'Каждый аят прозвучит '+q.rep+' '+plural(q.rep,'раз','раза','раз')+' — для заучивания':'Повтор выключен'); },
 setHij:(v,el)=>{ S.hijriAdj=+v; save(); RAMC=null; HEV=null; const sg=el.closest('.mseg'); if(sg){ sg.dataset.i=(+v)+1; sg.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.v===v)); } hap('select'); setTimeout(softRender,220); },
 qOpen:v=>{ const [n,a]=String(v).split(':').map(Number); if(!n) return; const same=stack[stack.length-1]==='sura'; qN=n; qJump=a||0; qS().last={n,a:a||1}; save(); closeSheet(); if(same){ render(); if(!qJump) window.scrollTo(0,0); } else push('sura'); },
 qRetry:()=>render(),
 qMoreUp:()=>{ qMoreUp(); hap('light'); },
 qMode:(v,el)=>{ const q=qS(); if(q.mode===v) return; const k=qTopAyah(); q.mode=v; save(); const sg=el.closest('.mseg'); if(sg){ sg.dataset.i=v==='mushaf'?1:0; sg.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.v===v)); } hap('select'); setTimeout(()=>{ qJump=k; render(); },200); },
 qTj:()=>{ const q=qS(), k=qTopAyah(); q.tj=!q.tj; save(); qJump=k; render(); hap('select'); },
 qTr:()=>{ const q=qS(), k=qTopAyah(); q.tr=!q.tr; save(); qJump=k; render(); hap('select'); },
 qFs:()=>{ const q=qS(), z=[24,28,32,36,40]; q.fs=z[(z.indexOf(q.fs)+1)%z.length]||28; toast('Размер текста: '+(z.indexOf(q.fs)+1)+' из '+z.length); save(); document.querySelectorAll('#view .qay .qar,#view .qmus').forEach(e=>e.style.setProperty('--qfs',q.fs+'px')); hap('light'); },
 qPlay:(v,el)=>{ const i=+v; if(QP.on&&QP.n===qN&&QP.i===i&&QP.a&&!QP.a.paused&&!(el&&el.dataset.c)){ QP.a.pause(); return; } closeSheet(); qpPlay(qN,i,true); qS().last={n:qN,a:i}; save(); },
 qTafsir:v=>qTafsir(qN,+v),
 qMark:(v,el)=>{ const k=qN+':'+v, b=S.qBm=S.qBm||[], j=b.indexOf(k); if(j>=0) b.splice(j,1); else b.push(k); save(); if(el) el.classList.toggle('on',j<0); hap(j<0?'ok':'light'); toast(j<0?'Закладка добавлена':'Закладка убрана'); },
 qRule:v=>{ const r=TJR[v], e=QEX&&QEX[v]; if(!r) return; sheet(`<div class="row" style="gap:10px;align-items:center;margin-bottom:8px"><i class="qdot qc-${r[2]}"></i><div class="col"><h2 class="h1" style="margin:0;font-size:22px">${r[0]}</h2>${r[1]?`<span class="muted" style="font-size:12px">${r[1]}</span>`:''}</div></div><p style="font-size:15px;line-height:1.55;margin:0 0 12px">${r[3]}</p>${e?`<div class="qex"><span class="qar qtj" dir="rtl">${e[0]}</span><span class="muted" style="font-size:12px">${e[1].replace(':',', аят ')}</span></div>`:''}<button class="btn ghost" data-a="push" data-v="tajweed" style="margin-top:14px;height:44px">Все правила</button>`); },
 qRec:()=>{ const q=qS(); sheet(`<h2 class="h1" style="margin-bottom:12px">Чтец</h2><div class="list">${QREC.map(([k,l])=>`<button class="li" data-a="qRecSet" data-v="${k}"><span class="t">${l}</span>${q.rec===k?`<span class="gold">${ic('check',18,2.2)}</span>`:''}</button>`).join('')}</div><p class="muted" style="font-size:12px;margin:12px 4px 0">Аудио — everyayah.com. Обучающее чтение аль-Хусари медленнее, его удобно повторять.</p>`); },
 qRecSet:v=>{ qS().rec=v; save(); closeSheet(); if(QP.on&&QP.a){ qpPlay(QP.n,QP.i,QP.cont); } else render(); hap('select'); },
 qAyah:v=>{ qS().last={n:qN,a:+v}; save(); qAyahSheet(qN,+v); },
 qpToggle:()=>{ if(!QP.a) return; if(QP.a.paused) QP.a.play().catch(()=>{}); else QP.a.pause(); hap('light'); },
 qpStop:()=>{ if(QP.a){ QP.a.pause(); } QP.on=false; qpMark(); qpBar(); hap('light'); },
 abcOpen:v=>abcSheet(+v),
 abcPlay:v=>abcPlay(+v),
 qada:(v,el)=>{ if(qRep.used){ qRep.used=false; return; } qadaStep(v,+el.dataset.d); save(); },
 qadaEdit:v=>{ const ru=(qadaRows().find(r=>r[0]===v)||[,''])[1]; sheet(`<h2 class="h1" style="margin-bottom:4px">${ru}</h2><p class="muted" style="font-size:14px;margin:0 0 14px">Сколько пропущено</p>
   <input class="qin" id="qIn" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="6" value="${S.qada[v]||''}" placeholder="0" autocomplete="off">
   <div class="chips" style="margin:12px 0 16px;justify-content:center">${[10,50,100,365].map(n=>`<button class="chip" data-a="qadaPlus" data-v="${n}">+${n}</button>`).join('')}</div>
   <button class="btn gold" data-a="qadaSave" data-v="${v}">Сохранить</button>`); setTimeout(()=>{ const i=document.getElementById('qIn'); if(i){ i.focus(); i.select(); i.addEventListener('input',()=>{ i.value=i.value.replace(/\D/g,'').slice(0,6); }); i.addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); A.qadaSave(v); } }); } },320); },
 qadaPlus:v=>{ const i=document.getElementById('qIn'); if(!i) return; i.value=String(Math.min(999999,(parseInt(i.value,10)||0)+(+v))); hap('light'); },
 qadaSave:v=>{ const i=document.getElementById('qIn'); if(!i) return; const n=Math.max(0,Math.min(999999,parseInt(i.value,10)||0)); S.qada[v]=n; save(); try{ document.activeElement.blur(); }catch(e){} closeSheet(); render(); snd('done'); hap('ok'); },
 qadaCalc:()=>{ sheet(`<h2 class="h1" style="margin-bottom:4px">Посчитать по годам</h2><p class="muted" style="font-size:14px;margin:0 0 14px;line-height:1.45">Сколько времени намазы не совершались. Каждый день — это по одному пропущенному каждого намаза${mdh()==='hanafi'?' и витра':''}.</p>
   <div class="grid2" style="margin-bottom:6px"><label class="qlab">Лет<input class="qin" id="qY" type="text" inputmode="numeric" maxlength="2" placeholder="0" autocomplete="off"></label><label class="qlab">Месяцев<input class="qin" id="qM" type="text" inputmode="numeric" maxlength="2" placeholder="0" autocomplete="off"></label></div>
   <p class="muted" id="qCalcR" style="font-size:13px;text-align:center;margin:10px 0 16px;min-height:18px"></p>
   <button class="btn gold" data-a="qadaCalcOk">Добавить к счёту</button>
   <p class="muted" style="font-size:12px;margin:12px 0 0;text-align:center;line-height:1.45">Не знаешь точно — возьми с запасом. Начало отсчёта — совершеннолетие по шариату. Спорные случаи уточни у имама.</p>`);
   setTimeout(()=>{ const f=()=>{ const d=qCalcDays(), r=document.getElementById('qCalcR'); if(r) r.textContent=d?`${d} ${plural(d,'день','дня','дней')} → по ${d} каждого намаза`:''; }; ['qY','qM'].forEach(id=>{ const i=document.getElementById(id); if(i) i.addEventListener('input',()=>{ i.value=i.value.replace(/\D/g,'').slice(0,2); f(); }); }); const y=document.getElementById('qY'); if(y) y.focus(); },320); },
 qadaCalcOk:()=>{ const d=qCalcDays(); if(!d){ hap('warn'); return; } qadaRows().forEach(([k])=>{ S.qada[k]=Math.min(999999,(S.qada[k]||0)+d); }); save(); try{ document.activeElement.blur(); }catch(e){} closeSheet(); render(); snd('done'); hap('ok'); toast(`Добавлено по ${d} каждого намаза`); },
 qadaDay:()=>{ let any=false; qadaRows().forEach(([k])=>{ if(S.qada[k]>0){ S.qada[k]--; any=true; } }); if(!any) return; save(); render(); snd('done'); hap('ok'); },
 remToggle:v=>{ S.remind.on[v]=!S.remind.on[v]; save(); render(); hap('light'); },
 remBefore:v=>{ S.remind.before=+v; save(); render(); hap('select'); },
 juz:v=>{ const n=+v, i=S.khatm.indexOf(n); if(i>=0) S.khatm.splice(i,1); else S.khatm.push(n); save(); render(); if(S.khatm.length===30){ snd('ok'); hap('ok'); toast('Хатм завершён — МашаАллах'); } else { snd('mark2'); hap('light'); } },
 compass:()=>startCompass(),
 qGeo:()=>{ toast('Определяю местоположение…'); getLocation((lat,lng)=>{ setPrecise(lat,lng,'Моё место','geo',true); render(); toast('Готово — Кибла по твоей точке'); hap('ok'); },m=>toast(m)); },
 qMap:()=>mapSheet(false), qAddr:()=>mapSheet(true), qMapCity:()=>mapSheet(false),
 toggleApply:()=>{ applyTimes=!applyTimes; const s=document.getElementById('applySw'); if(s) s.classList.toggle('on',applyTimes); },
 pickAddr:v=>{ const box=document.getElementById('addrRes'), x=box._d[+v], [lng,lat]=x.geometry.coordinates, t=fmtPlace(x); placePt(lat,lng); mPt.src='addr'; setPtLabel(t.main+(t.sub?', '+t.sub:'')); if(LMap) LMap.setView([lat,lng],17); box.style.display='none'; const i=document.getElementById('addr'); if(i) i.blur(); hap('light'); },
 mapLocate:()=>{ toast('Определяю местоположение…'); getLocation((lat,lng)=>{ placePt(lat,lng); mPt.src='geo'; if(LMap) LMap.setView([lat,lng],17); setPtLabel('Моё место'); reverseGeo(lat,lng); hap('ok'); },m=>toast(m)); },
 saveMapPt:()=>{ setPrecise(mPt.lat,mPt.lng,mPt.label||'Точка на карте',mPt.src||'map',applyTimes); closeSheet(); render(); toast('Точка сохранена'); hap('ok'); snd('ok'); },
 setCity:v=>{ S.city=v; S.qloc=null; save(); closeSheet(); render(); },
 geo:()=>{ toast('Определяю местоположение…'); getLocation((lat,lng)=>{ setPrecise(lat,lng,'Моё место','geo',true); closeSheet(); render(); toast('Город определён'); hap('ok'); },m=>toast(m)); },
 setMadhab:(v,el)=>{ S.madhab=v; if(el.dataset.f==='1'){ S.onboarded=true; save(); citySheet(); return; } save(); closeSheet(); render(); },
 setMethod:v=>{ S.method=v; save(); closeSheet(); render(); },
 editOffset:offsetSheet,
 resetOffset:v=>applyOffset(v,0),
 adj:(v,el)=>applyOffset(v,(S.adj[v]||0)+Number(el.dataset.d)),
 setMode:(v,el)=>{ if((S.mode||'auto')===v) return; S.mode=v; save(); const sg=el.closest('.mseg'); if(sg){ sg.querySelectorAll('button').forEach(b=>{ const on=b.dataset.v===v; b.classList.toggle('on',on); b.setAttribute('aria-checked',on); }); sg.dataset.i=['auto','day','night'].indexOf(v); }
   const want=themeFor(); snd('toggle'); hap('select'); if(want!==curTheme){ const r=el.getBoundingClientRect(); setTimeout(()=>themeReveal(()=>{ applyTheme(want); try{applyTgColors()}catch(e){} },{x:r.left+r.width/2,y:r.top+r.height/2},()=>render()),180); } else setTimeout(render,260); },
 setTheme:v=>{ if(isPro()){ const lt=isLightT(v); if(lt) S.dayTheme=v; else S.nightTheme=v; S.theme=v; if((S.mode||'auto')!=='auto') S.mode=lt?'day':'night'; save(); const want=themeFor();
     document.querySelectorAll('[data-a="setTheme"]').forEach(b=>{ if(isLightT(b.dataset.v)!==lt) return; const on=b.dataset.v===v; b.setAttribute('aria-pressed',on); b.style.borderColor=on?'var(--gold)':''; b.style.boxShadow=on?'0 0 0 1px var(--gold)':''; });
     if(want!==curTheme) themeReveal(()=>{ applyTheme(want); try{applyTgColors()}catch(e){} },null,()=>render());
     else { render(); if(want!==v) toast(lt?'Включится днём · сейчас ночная тема':'Включится после Магриба · сейчас дневная тема'); }
     snd('toggle'); hap('select'); return; }
   applyTheme(v); render(); toast('Предпросмотр · темы доступны в PRO'); clearTimeout(previewT); previewT=setTimeout(()=>{ applyTheme(themeFor()); render(); },5000); },
 uiToggle:v=>{ S.ui[v]=!S.ui[v]; save(); render(); snd('toggle'); hap('light'); },
 setLite:(v,el)=>{ S.ui.lite=v; save(); const sg=el.closest('.mseg'); if(sg){ sg.dataset.i=['auto','on','off'].indexOf(v); sg.querySelectorAll('button').forEach(b=>{ const on=b.dataset.v===v; b.classList.toggle('on',on); b.setAttribute('aria-checked',on); }); } hap('select'); snd('toggle'); setTimeout(()=>{ applyStyle(); softRender(); },220); },
 uiStyle:()=>{ S.ui.style=(S.ui.style||'glass')==='glass'?'classic':'glass'; save(); themeReveal(()=>{ applyStyle(); },null,()=>render()); snd('toggle'); hap('light'); },
 beadSheet:()=>sheet(`<h2 class="h1" style="margin-bottom:6px">Звук чёток</h2><p class="muted" style="font-size:14px;margin:0 0 14px">Нажми, чтобы послушать</p><div class="list">${Object.entries(BEAD_SOUNDS).map(([k,l])=>`<button class="li" data-a="setBead" data-v="${k}"><span class="t">${l}</span>${S.beadSnd===k?`<span class="gold">${ic('check',18,2.2)}</span>`:''}</button>`).join('')}</div>`),
 setBead:v=>{ S.beadSnd=v; save(); A.beadSheet(); snd('bead'); hap('light'); render(); },
 testSound:()=>{ unlockAudio(); const was=S.sound; S.sound=true; setTimeout(()=>{ snd('bead'); setTimeout(()=>snd('bead'),220); setTimeout(()=>snd('done'),480); S.sound=was;
   const st=AC?AC.state:'нет Web Audio', n=Object.values(BUF).filter(Boolean).length;
   toast(st==='running'&&n?'Звук работает. Не слышно — проверь беззвучный режим и громкость':'Звук запускается через запасной режим ('+st+', '+n+'/'+Object.keys(SOUNDS).length+')'); },120); hap('light'); },
 toggle:v=>{ S[v]=!S[v]; save(); document.querySelectorAll(`#sheet [data-a="toggle"][data-v="${v}"] .switch`).forEach(x=>x.classList.toggle('on',!!S[v])); if(v==='autoNight'){ const want=nightTheme(); if(want!==curTheme){ const sw=document.querySelector('[data-a="toggle"][data-v="autoNight"] .switch'); if(sw) sw.classList.toggle('on',S.autoNight); themeReveal(()=>{ applyTheme(want); try{applyTgColors()}catch(e){} },null,()=>render()); snd('toggle'); hap('light'); return; } } render(); if(v==='soundSilent'){ setSession(); } if(v==='sound'&&S.sound) snd('bead'); else snd('toggle'); if(v==='vibro'&&S.vibro) hap('medium'); if(v==='demo'){ applyTheme(themeFor()); render(); toast(S.demo?'Демо PRO включено':'Демо PRO выключено'); } },
 nudge:v=>{ const f=friends()[+v]; hap('medium'); snd('tap'); if(!CONFIG.apiUrl){ toast('Демо: '+f.name+' получил бы мягкое напоминание'); return; } fetch(CONFIG.apiUrl.replace(/\/$/,'')+'/nudge',{method:'POST',headers:{'Content-Type':'application/json','X-Init-Data':tg?tg.initData:''},body:JSON.stringify({to:f.id})}).then(()=>toast('Напоминание отправлено')).catch(()=>toast('Не получилось отправить')); },
 invite:()=>{ const uid=tg&&tg.initDataUnsafe&&tg.initDataUnsafe.user?tg.initDataUnsafe.user.id:'';
   const link=CONFIG.botAppUrl?CONFIG.botAppUrl+(uid?'?startapp=ref_'+uid:''):location.href.split('#')[0];
   const text='Ас-саляму алейкум! Давай держать намаз вместе — приложение «'+CONFIG.appName+'». '+CONFIG.fundShare+'% дохода идёт на помощь Газе.';
   const share='https://t.me/share/url?url='+encodeURIComponent(link)+'&text='+encodeURIComponent(text);
   if(tgv('6.1')) tg.openTelegramLink(share); else if(navigator.share) navigator.share({title:CONFIG.appName,text,url:link}).catch(()=>{}); else window.open(share,'_blank'); hap('medium'); },
 payStars:()=>{ if(tgv('6.1')&&CONFIG.invoiceUrl){ tg.openInvoice(CONFIG.invoiceUrl,st=>{ if(st==='paid') grantPro(30); else if(st==='failed') toast('Оплата не прошла'); }); return; } toast('Демо: оплата звёздами прошла'); setTimeout(()=>grantPro(30),600); },
 paySbp:()=>{ if(CONFIG.sbpBotUrl){ if(tgv('6.1')&&CONFIG.sbpBotUrl.startsWith('https://t.me/')) tg.openTelegramLink(CONFIG.sbpBotUrl); else if(tg) tg.openLink(CONFIG.sbpBotUrl); else window.open(CONFIG.sbpBotUrl,'_blank'); } else { toast('Демо: бот выдал бы ключ после оплаты'); setTimeout(keySheet,700); } }
};
const FORMS={
 offset:()=>{
   const id=document.getElementById('offsetForm').dataset.id;
   const [h,m]=document.getElementById('localTime').value.split(':').map(Number);
   const base=Math.round(prayerPreview({})[id]*60);
   const minutes=((60*h+m-base+2160)%1440)-720;
   if(Math.abs(minutes)>180){ toast('Разница больше 3 часов. Проверь город и время'); return; }
   applyOffset(id,minutes);
 },
 key:()=>{ const i=document.getElementById('kin'), e=document.getElementById('kerr'), v=(i.value||'').trim().toUpperCase();
   if(!v){ e.textContent='Введи ключ'; hap('warn'); return; } if(!/^NAMAZ-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(v)){ e.textContent='Формат ключа: NAMAZ-XXXX-XXXX'; hap('warn'); return; }
   // В рабочей версии ключ проверяет сервер бота (CONFIG.apiUrl). Сейчас демо: принимается любой ключ верного формата.
   grantPro(30); },
 custom:()=>{ const v=(document.getElementById('cz').value||'').trim(); if(!v){ document.getElementById('czerr').textContent='Введи название зикра'; hap('warn'); return; }
   S.tasbih.custom.push({ru:v,n:0}); S.tasbih.customSel=S.tasbih.custom.length-1; S.tasbih.n=0; save(); closeSheet(); render(); },
 addr:()=>addrSearch(false)
};
const FX_TOGGLE=new Set(['toggle','uiToggle','remToggle','notify','natNotif','natExact','adhanApp','fajrAfasy','travel','toggleApply']);
const FX_PICK=new Set(['fastQada','setCity','setMadhab','setMethod','setTheme','setHero','setBead','adhanVoice','target','useCustom','useStd','setSpack','addKind','gzPick','gzAmt','gzFund','mqF','zkTab','zk','tbReset']);
function afterFx(a,v,r,d){ const x=r.left+r.width/2, y=r.top+r.height/2;
  if(FX_TOGGLE.has(a)){ const n=document.querySelector(`[data-a="${a}"]${v!=null?`[data-v="${v}"]`:''} .switch`); if(n&&n.classList.contains('on')) fxBurst(x,y,8); else fxRing(x,y); }
  else if(FX_PICK.has(a)) fxRing(x,y);
  else if(a==='qada'&&+d<0) fxBurst(x,y,10);
  else if(a==='juz'&&S.khatm.includes(+v)) fxBurst(x,y,10,S.khatm.length===30);
  else if(a==='saveMapPt'||a==='key'||a==='custom') fxBurst(x,y,12); }
const TB={drag:false,id:null,x0:0,t:null,hov:-1};
(()=>{ const tb=document.getElementById('tabs'), inn=()=>tb.querySelector('.in');
  const idxAt=x=>{ const bs=[...inn().querySelectorAll('button[data-a="tab"]')]; let best=0,bd=1e9; bs.forEach((b,i)=>{ const r=b.getBoundingClientRect(), d=Math.abs(r.left+r.width/2-x); if(d<bd){ bd=d; best=i; } }); return best; };
  const hover=i=>{ if(TB.hov===i) return; TB.hov=i; inn().querySelectorAll('button[data-a="tab"]').forEach((b,k)=>b.classList.toggle('hov',k===i)); const f=inn().querySelector('.tfab'); if(f) fabIcon(f,TABS[i][1]); if(TB.drag) hap('select'); };
  const follow=x=>{ const n=inn(), f=n.querySelector('.tfab'), r=n.getBoundingClientRect(), lo=tabX(n,0), hi=tabX(n,TABS.length-1); const cx=Math.max(lo-6,Math.min(hi+6,x-r.left)); f.style.transform=`translate3d(${cx}px,0,0)`; hover(idxAt(x)); };
  const startDrag=x=>{ if(TB.drag) return; TB.drag=true; tb.classList.add('scrub'); hap('light'); follow(x); };
  const end=(e,cancel)=>{ if(TB.id==null||(e&&e.pointerId!==TB.id)) return; clearTimeout(TB.t); const wasDrag=TB.drag, i=TB.hov; TB.id=null; TB.drag=false; tb.classList.remove('scrub'); inn().querySelectorAll('.hov').forEach(b=>b.classList.remove('hov')); TB.hov=-1;
    const cur=TABS.findIndex(t=>t[0]===tab);
    if(cancel||i<0){ fabTo(inn(),cur); return; }
    if(TABS[i][0]===tab){ fabTo(inn(),cur); if(!wasDrag) go(tab); return; }
    closeDrawer(); go(TABS[i][0]); };
  tb.addEventListener('pointerdown',e=>{ const b=e.target.closest('button[data-a="tab"]'); if(!b||(e.pointerType==='mouse'&&e.button!==0)||TB.id!=null) return; e.preventDefault();
    TB.id=e.pointerId; TB.x0=e.clientX; TB.drag=false; TB.hov=-1; try{ tb.setPointerCapture(e.pointerId); }catch(_){}
    const i=idxAt(e.clientX); hover(i); const f=inn().querySelector('.tfab'); if(f&&TABS[i][0]!==tab){ f.style.transform=`translate3d(${tabX(inn(),i)}px,0,0)`; }
    TB.t=setTimeout(()=>startDrag(TB.x0),260); });
  tb.addEventListener('pointermove',e=>{ if(TB.id!==e.pointerId) return; if(!TB.drag&&Math.abs(e.clientX-TB.x0)>8){ clearTimeout(TB.t); startDrag(e.clientX); } if(TB.drag) follow(e.clientX); });
  tb.addEventListener('pointerup',e=>end(e,false));
  tb.addEventListener('pointercancel',e=>end(e,true));
  tb.addEventListener('lostpointercapture',e=>{ if(TB.id===e.pointerId) end(e,false); });
})();
document.addEventListener('click',e=>{ if(e.target.closest('#tabs button[data-a="tab"]')){ e.preventDefault(); return; } const el=e.target.closest('[data-a]'); if(!el) return; const f=A[el.dataset.a]; if(f){ e.preventDefault(); const a=el.dataset.a, v=el.dataset.v, d=el.dataset.d, sw=el.querySelector('.switch'), r=(sw||el).getBoundingClientRect(); const swOld=sw?sw.className:''; f(v,el); try{ afterFx(a,v,r,d); }catch(_){ errLog(_,'afterFx:'+a); } if(sw) swKeep(a,v,sw,swOld); } });
function swKeep(a,v,old,oldCls){ const kept=old.isConnected; let n=kept?old:document.querySelector(`[data-a="${a}"]${v!=null?`[data-v="${CSS.escape(v)}"]`:''} .switch`); if(!n) return;
  if(!kept){ const target=n.className.replace(/\b(anim|fresh)\b/g,'').trim(); old.className=oldCls.replace(/\b(anim|fresh)\b/g,'').trim(); n.replaceWith(old); void getComputedStyle(old).backgroundColor; void getComputedStyle(old,'::after').transform; void getComputedStyle(old,'::before').transform; old.className=target; }
  if(old.classList.contains('im')){ old.classList.remove('anim'); void old.offsetWidth; old.classList.add('anim'); clearTimeout(old._at); old._at=setTimeout(()=>old.classList.remove('anim'),420); } }
function swAnim(a,v,old){ const kept=old.isConnected; let n=kept?old:document.querySelector(`[data-a="${a}"]${v!=null?`[data-v="${CSS.escape(v)}"]`:''} .switch`); if(!n) return; n.classList.toggle('fresh',!kept); n.classList.remove('anim'); void n.offsetWidth; n.classList.add('anim'); clearTimeout(n._at); n._at=setTimeout(()=>n.classList.remove('anim','fresh'),520); }
document.addEventListener('submit',e=>{ const f=FORMS[e.target.dataset.f]; if(f){ e.preventDefault(); f(); } });
document.addEventListener('input',e=>{ if(e.target.id==='addr') addrInput(); if(e.target.id==='cityq'){ const r=document.getElementById('cityres'); if(r) r.innerHTML=cityList(e.target.value); } const m={kin:'kerr',cz:'czerr',addr:'addrErr'}[e.target.id]; if(m){ const el=document.getElementById(m); if(el) el.textContent=''; } });
document.addEventListener('keydown',e=>{ if(e.key==='Escape') closeSheet(); });


/* ---------- жесты: шторка тянется вниз, меню — влево; рябь на кнопках ---------- */
// После закрытия по фону глотаем «хвост» касания, чтобы он не нажал кнопку под меню
let swallowUntil=0; const swallow=()=>{ swallowUntil=mono()+550; };
['click','pointerup','mouseup','touchend'].forEach(ev=>document.addEventListener(ev,e=>{ if(mono()<swallowUntil&&!(e.target.closest&&e.target.closest('.menub,#tabs'))){ e.stopPropagation(); if(e.cancelable) e.preventDefault(); } },true));
(function(){ const sh=document.getElementById('sheet'), sb=sh.querySelector('.sb'), sc=sh.querySelector('.sc'); let y0=null,dy=0,t0=0,drag=false,fromGrab=false;
  sc.addEventListener('pointerdown',e=>{ e.preventDefault(); e.stopPropagation(); if(sh.classList.contains('locked')){ hap('warn'); return; } swallow(); closeSheet(); snd('close'); hap('light'); });
  sb.addEventListener('touchstart',e=>{ if(sh.classList.contains('locked')||e.target.closest('.leaflet-container,input,textarea,select')) { y0=null; return; } fromGrab=!!e.target.closest('.grab'); if(sb.scrollTop>2&&!fromGrab){ y0=null; return; } y0=e.touches[0].clientY; dy=0; t0=mono(); drag=false; },{passive:true});
  sb.addEventListener('touchmove',e=>{ if(y0==null) return; dy=e.touches[0].clientY-y0;
    if(!drag&&dy<-4){ y0=null; return; }
    if(dy>6){ drag=true; sb.style.transition='none'; sb.style.transform=`translateY(${Math.max(0,dy)}px)`; sc.style.opacity=String(Math.max(.15,1-dy/420)); if(e.cancelable) e.preventDefault(); } },{passive:false});
  const end=()=>{ if(y0==null) return; const v=dy/Math.max(1,mono()-t0); y0=null; if(!drag) return; drag=false; sb.style.transition='';
    if(dy>100||v>.55){ swallow(); closeSheet(); snd('close'); hap('light'); } else { sb.style.transform=''; sc.style.opacity=''; } };
  sb.addEventListener('touchend',end); sb.addEventListener('touchcancel',end);
  // боковое меню
  const dr=document.getElementById('drawer'), dp=dr.querySelector('.dp'); let x0=null,dx=0;
  dr.querySelector('.dc').addEventListener('pointerdown',e=>{ e.preventDefault(); e.stopPropagation(); swallow(); closeDrawer(); hap('light'); });
  // рябь от пальца
  document.addEventListener('pointerdown',e=>{ const b=e.target.closest('.btn,.chip,.mseg button,.li,.tap,.seg button,.cnt,.dli,.amt button,.spk,.menub,.heromark'); if(!b||RM()) return;
    const r=b.getBoundingClientRect(), d=Math.max(r.width,r.height)*1.25, p=document.createElement('span'); b.classList.add('rpx'); p.className='rp';
    p.style.width=p.style.height=d+'px'; p.style.left=(e.clientX-r.left-d/2)+'px'; p.style.top=(e.clientY-r.top-d/2)+'px'; b.appendChild(p); setTimeout(()=>p.remove(),650); },{passive:true});
})();

