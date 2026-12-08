/* ---------- PRO-экраны и подэкраны ---------- */
const SUB={
safar(){ const m=SAFAR[mdh()];
  return topBar('Режим путника','по '+MADH[mdh()].g+' мазхабу')+`
  <button class="card between tap" data-a="travel" style="width:100%;text-align:left;margin-bottom:12px"><div class="col"><b>Я в пути</b><span class="muted" style="font-size:12px">Трекер покажет сокращённые ракааты</span></div><span class="switch ${S.travel?'on':''}"></span></button>
  <div class="card" style="margin-bottom:12px"><div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;text-align:center">${PR.map(p=>`<div class="col" style="gap:4px"><span class="muted" style="font-size:11px">${p.ru}</span><span class="serif" style="font-size:30px;font-weight:600;line-height:1;${p.rk===4?'color:var(--gold)':''}">${p.rk===4?2:p.rk}</span><span class="muted" style="font-size:10px">${p.rk===4?'было 4':'без изм.'}</span></div>`).join('')}</div></div>
  <div class="stack">${sCard('route','Когда ты путник',`Когда выезжаешь за пределы своего населённого пункта с намерением проехать ${m.dist}.`)}${sCard('book','Сокращение (каср)',m.qasr)}${sCard('sun','Объединение (джам’)',m.jam)}${sCard('pin','Когда статус заканчивается',m.stay)}${sCard('sparkle','Сунны в дороге',m.sunna)}${sCard('user','За имамом-местным','Если молишься за имамом, который не путник, совершаешь намаз полностью, как он — 4 ракаата.')}</div>
  <div class="h2">Как совершить 2 ракаата Зухра</div>
  <div class="card stack">${step(1,'Намерение','В сердце: совершить 2 ракаата фарда Зухра в сокращённом виде.')}${step(2,'Первый ракаат','Такбир, «аль-Фатиха», сура, поясной поклон, два земных.')}${step(3,'Второй ракаат','«аль-Фатиха», сура, поклоны, затем сидение с ташаххудом.')}${step(4,'Завершение','Салават, дуа и салям направо и налево.')}</div>
  <p class="muted" style="font-size:12px;margin:14px 4px 0">Это краткий гайд. В спорных случаях спроси имама своей мечети.</p>`; },
qibla(){ const q=qiblaFrom(), b=bearing(q.lat,q.lng), km=distKm(q.lat,q.lng);
  const ticks=Array.from({length:72},(_,i)=>`<i class="tk ${i%9===0?'b':''}" style="transform:rotate(${i*5}deg)"></i>`).join('');
  const cds=[['С',0],['В',90],['Ю',180],['З',270]].map(([s,a])=>`<span class="cd" style="transform:rotate(${a}deg);${s==='С'?'color:var(--gold)':''}">${s}</span>`).join('');
  const srcTxt={city:'по центру города',geo:'точная геопозиция',map:'точка на карте',addr:'по адресу'}[q.src]||'';
  return topBar('Кибла',esc(q.label)+(srcTxt?' · '+srcTxt:''))+`
  <div class="card" style="padding:24px 12px 18px">
    <div class="cmp" id="cmp"><span class="ptr" aria-hidden="true"></span>
      <div class="dial" id="dial">${ticks}${cds}<div class="needle" style="transform:rotate(${b+180}deg)"></div>
        <div class="kaaba" style="transform:rotate(${b}deg) translateY(-112px) rotate(${-b}deg)"><i></i></div></div>
      <span class="hub"></span></div>
    <div class="col" style="align-items:center;gap:4px;margin-top:16px;text-align:center">
      <span class="serif" style="font-size:42px;font-weight:600;line-height:1">${Math.round(b)}°</span>
      <span class="muted" style="font-size:13px;min-height:38px" id="qhint">от истинного севера по часовой стрелке</span>
      <span class="muted" style="font-size:12px">До Каабы ${fmtNum(km)} км</span>
    </div>
    <button class="btn gold" id="cmpbtn" data-a="compass" style="margin-top:14px">${ic('compass',18)}Включить компас</button>
  </div>
  <div style="position:relative;margin-top:12px"><div class="mapbox" id="qmap" style="height:210px"></div><span class="qlegend"><i class="l"></i>Кибла<i class="a"></i>Куда смотрит телефон</span></div>
  <p class="muted" style="font-size:12px;margin:8px 4px 0">Карта всегда смотрит на север. Включи компас и поворачивайся, пока стрелка не ляжет на золотую линию.</p>
  <div class="h2">Точнее определить место</div>
  <div class="list">
    <button class="li" data-a="qGeo"><span class="ico">${ic('locate',18)}</span><div class="col" style="flex:1"><span class="t">Моё местоположение</span><span class="s">По GPS телефона</span></div><span class="chev">${ic('chev',16)}</span></button>
    <button class="li" data-a="qMap"><span class="ico">${ic('map',18)}</span><div class="col" style="flex:1"><span class="t">Точка на карте</span><span class="s">Поставь точку сам</span></div><span class="chev">${ic('chev',16)}</span></button>
    <button class="li" data-a="qAddr"><span class="ico">${ic('search',18)}</span><div class="col" style="flex:1"><span class="t">Найти по адресу</span><span class="s">Город, улица, дом</span></div><span class="chev">${ic('chev',16)}</span></button>
  </div>
  <p class="muted" style="font-size:12px;margin:14px 4px 0">Держи телефон горизонтально, подальше от металла и магнитов. Если стрелка скачет — сделай телефоном «восьмёрку» в воздухе для калибровки.</p>`; },
ramadan(){ const ri=ramadanInfo(), T=today(), t=times(T.y,T.m,T.d), done=S.khatm.length;
  const sub=ri.on?'день '+ri.day+' из 30':(ri.until?'начнётся примерно через '+ri.until+' '+plural(ri.until,'день','дня','дней'):'');
  return topBar('Рамадан',sub)+`
  <div class="arch archs"><div class="skybg" style="background:radial-gradient(120% 90% at 50% 100%,#25304B 0,#07111F 70%)"></div>
   <div class="stars" style="opacity:1">${STARS.slice(0,22).map(([x,y,d,s])=>`<i style="left:${x}%;top:${y}%;width:${s}px;height:${s}px;animation-delay:${d.toFixed(2)}s"></i>`).join('')}</div>
   <div class="orb moon" style="left:50%;top:30%">${moonSvg()}</div><div class="shade"></div>
   <div class="archc" style="justify-content:flex-end"><div class="grid2" style="width:100%;max-width:300px"><div class="col"><span class="lbl">Сухур до</span><span class="name" style="font-size:44px">${hm(t.fajr)}</span></div><div class="col"><span class="lbl">Ифтар</span><span class="name" style="font-size:44px">${hm(t.maghrib)}</span></div></div></div></div>
  <div class="h2">Дуа</div>${zkStatic(IFTAR_DUA)}
  <div class="h2">Хатм за месяц ${proBadge()}</div>
  ${isPro()?`<div class="card"><div class="between" style="margin-bottom:12px"><b>${done} из 30 джузов</b><span class="muted" style="font-size:12px">по джузу в день</span></div><div class="bar" style="margin-bottom:14px"><i style="width:${Math.round(done/30*100)}%"></i></div>
   <div class="juz">${Array.from({length:30},(_,i)=>`<button class="${S.khatm.includes(i+1)?'on':''}" data-a="juz" data-v="${i+1}" aria-pressed="${S.khatm.includes(i+1)}" aria-label="Джуз ${i+1}">${i+1}</button>`).join('')}</div></div>`
   :`<button class="list tap" data-a="paywall" style="width:100%;text-align:left"><div class="li"><span class="ico">${ic('book',18)}</span><div class="col" style="flex:1"><span class="t">План хатма</span><span class="s">30 джузов за месяц с отметками</span></div>${proBadge()}</div></button>`}`; },
jamaat(){ const fr=friends(), demo=!CONFIG.apiUrl;
  return topBar('Джамаат','держим намаз вместе')+`
  ${demo?`<div class="banner"><span class="gold">${ic('sparkle',20)}</span><span class="muted" style="font-size:12px">Пример. Настоящие друзья появятся, когда подключим бота.</span></div>`:''}
  <div class="list">${fr.map((f,i)=>`<div class="li" style="min-height:64px"><span class="av" style="margin:0">${initials(f.name)}</span><div class="col" style="flex:1"><span class="t">${esc(f.name)}</span><span class="s">${f.streak>0?f.streak+' '+plural(f.streak,'день','дня','дней')+' без пропусков':'серия прервалась'}</span></div>
    <div class="col" style="align-items:flex-end;gap:4px"><span style="font-size:12px;font-weight:800;color:${f.today===5?'var(--gold)':'var(--muted)'}">${f.today}/5</span>${f.today<5?`<button class="chip" style="height:30px;padding:0 10px;font-size:12px" data-a="nudge" data-v="${i}">${ic('hand',14)}Напомнить</button>`:''}</div></div>`).join('')||`<div class="li"><span class="muted">Пока никого нет</span></div>`}</div>
  <button class="btn gold" data-a="invite" style="margin-top:14px">${ic('share',18,2)}Пригласить в Telegram</button>
  <p class="muted" style="font-size:12px;margin:14px 4px 0">Друзья видят только серию и сколько намазов отмечено сегодня — без подробностей.</p>`; },
stats(){ const P=pday(), cells=[], first=Object.keys(S.log).filter(k=>doneCount(k)>0||exDay(k)).sort()[0]||P.key; let sum=0, full=0, act=0;
  // дни до начала пользования приложением не считаем пропусками
  for(let i=27;i>=0;i--){ const k=keyAdd(P.key,-i), c=doneCount(k), e=exDay(k)||k<first; if(!e){ sum+=c; act++; if(c===5) full++; } cells.push([k,c,e,k<first]); }
  const w7=cells.slice(-7), week=w7.filter(x=>!x[2]).reduce((a,x)=>a+x[1],0), wDen=w7.filter(x=>!x[2]).length*5;
  return topBar('Статистика','последние 4 недели')+`
  <div class="grid2">
    <div class="card"><span class="muted" style="font-size:12px">За 7 дней</span><div class="serif" style="font-size:34px;font-weight:600">${week}<span class="muted" style="font-size:16px"> / ${wDen}</span></div></div>
    <div class="card"><span class="muted" style="font-size:12px">За 28 дней</span><div class="serif" style="font-size:34px;font-weight:600">${act?Math.round(sum/(act*5)*100):0}%</div></div>
    <div class="card"><span class="muted" style="font-size:12px">Полных дней</span><div class="serif" style="font-size:34px;font-weight:600">${full}</div></div>
    <div class="card"><span class="muted" style="font-size:12px">Рекорд серии</span><div class="serif" style="font-size:34px;font-weight:600">${Math.max(bestStreak(),streak())}</div></div>
  </div>
  <div class="card" style="margin-top:12px"><div class="between" style="margin-bottom:12px"><b>Карта намазов</b><span class="muted" style="font-size:12px">нажми на день</span></div>
  <div class="heat hcal">${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(x=>`<b>${x}</b>`).join('')}${'<span></span>'.repeat((new Date(cells[0][0]+'T00:00:00Z').getUTCDay()+6)%7)}${cells.map(([k,c,e,pre])=>`<button data-a="dayOpen" data-v="${k}" class="${k===P.key?'td':''} ${pre?'pre':e?'ex':''}" style="--a:${c===0?.08:.18+c*.16}" aria-label="${dayTitle(k)}: ${e?'освобождение':c+' из 5'}">${+k.slice(8)}</button>`).join('')}</div>
  <p class="muted" style="font-size:11px;margin:10px 0 0">Ярче — больше намазов. Пунктир — освобождение. Забыл отметить — нажми на день и поправь.</p></div>
  <div class="card" style="margin-top:12px"><b>По намазам</b><div class="stack" style="margin-top:12px">${PR.map(p=>{ let n=0; cells.forEach(([k,,e])=>{ if(!e&&dayLog(k)[p.id]) n++; }); return `<div><div class="between" style="font-size:13px;margin-bottom:6px"><span>${p.ru}</span><span class="muted">${n} / ${act}</span></div><div class="bar"><i style="width:${act?Math.round(n/act*100):0}%"></i></div></div>`; }).join('')}</div></div>`; },
qada(){ const rows=qadaRows(), total=rows.reduce((a,[k])=>a+(S.qada[k]||0),0);
  return topBar('Каза-намазы','учёт пропущенных')+`
  <div class="card col" style="align-items:center;margin-bottom:12px;padding:22px"><span class="muted" style="font-size:12px;letter-spacing:.12em;text-transform:uppercase">Осталось восполнить</span><span class="serif" id="qTot" style="font-size:60px;font-weight:600;line-height:1.1;font-variant-numeric:tabular-nums">${total}</span><span class="muted" id="qTotW" style="font-size:13px">${plural(total,'намаз','намаза','намазов')}</span></div>
  <div class="grid2" style="margin-bottom:12px"><button class="btn ghost" data-a="qadaCalc" style="height:46px">${ic("chart",17)}По годам</button><button class="btn ghost" data-a="qadaDay" style="height:46px" ${total?'':'disabled'}>${ic('check',17,2.2)}Восполнил день</button></div>
  <div class="list">${rows.map(([k,ru])=>`<div class="li"><span class="t">${ru}</span><div class="qc"><button data-a="qada" data-v="${k}" data-d="-1" aria-label="Восполнил ${ru}">${ic('minus',18,2)}</button><button class="qn" data-a="qadaEdit" data-v="${k}" aria-label="Ввести число: ${ru}" id="qn-${k}">${S.qada[k]||0}</button><button data-a="qada" data-v="${k}" data-d="1" aria-label="Добавить пропущенный ${ru}">${ic('plus',18,2)}</button></div></div>`).join('')}</div>
  <p class="muted" style="font-size:12px;margin:14px 4px 0;line-height:1.5">Нажми на число, чтобы вписать его сразу. Удерживай плюс или минус — счёт пойдёт быстрее.${mdh()!=='hanafi'?' Витр восполняют только ханафиты (у них он ваджиб), поэтому его здесь нет.':''}</p>`; },
themes(){
  const heroSw=k=>k==='sky'?`<span style="display:block;width:100%;height:64px;border-radius:30px 30px 10px 10px;background:linear-gradient(#0E1A33,#6A4A60);position:relative"><span style="position:absolute;left:50%;bottom:12px;transform:translateX(-50%);width:30px;height:6px;border-radius:3px;background:#fff"></span></span>`:k==='window'?`<span style="display:block;width:100%;height:64px;border-radius:30px 30px 10px 10px;background:var(--card);border:1px solid var(--line);overflow:hidden;position:relative"><span style="position:absolute;left:0;right:0;top:0;height:30px;background:linear-gradient(#0E1A33,#25304B)"></span><span style="position:absolute;left:50%;bottom:12px;transform:translateX(-50%);width:30px;height:6px;border-radius:3px;background:var(--text)"></span></span>`:`<span style="display:block;width:100%;height:64px;border-radius:14px;background:linear-gradient(160deg,var(--card),rgb(var(--accc) / .14));border:1px solid var(--line);position:relative"><span style="position:absolute;left:50%;top:18px;transform:translateX(-50%);width:30px;height:6px;border-radius:3px;background:var(--text)"></span><span style="position:absolute;left:22%;right:22%;bottom:14px;height:4px;border-radius:2px;background:var(--gold)"></span></span>`;
  const sw=(t)=>`<span style="display:flex;width:100%;height:84px;border-radius:14px;overflow:hidden;background:${t.bg};border:1px solid rgb(${t.accc} / .3);position:relative">
     <span style="position:absolute;left:12%;right:12%;top:12px;bottom:0;border-radius:60px 60px 0 0;background:${t.card};border:1px solid rgb(${t.accc} / .35);border-bottom:0"></span>
     <span style="position:absolute;left:50%;top:34px;transform:translateX(-50%);width:26px;height:6px;border-radius:3px;background:${t.text};opacity:.85"></span>
     <span style="position:absolute;left:50%;top:46px;transform:translateX(-50%);width:16px;height:5px;border-radius:3px;background:${t.gold}"></span>
     <span style="position:absolute;right:8px;bottom:8px;width:14px;height:14px;border-radius:50%;background:${t.gold}"></span></span>`;
  return topBar('Оформление','темы и главный экран')+`
  ${[['day','Днём',k=>isLightT(k),S.dayTheme],['night','Ночью',k=>!isLightT(k),S.nightTheme]].map(([slot,ttl,f,cur])=>`<div class="h2" style="margin-top:${slot==='day'?4:18}px">${ttl}${(S.mode||'auto')!=='auto'&&S.mode!==slot?'<span class="muted" style="font-weight:600;text-transform:none;letter-spacing:0"> · сейчас выключено</span>':''}</div>
  <div class="grid2">${Object.entries(THEMES).filter(([k])=>f(k)).map(([k,t])=>`<button class="card tap col thc" data-a="setTheme" data-v="${k}" aria-pressed="${cur===k}" style="padding:10px;gap:8px;text-align:left;${cur===k?'border-color:var(--gold);box-shadow:0 0 0 1px var(--gold)':''}">${sw(t)}<span class="between" style="width:100%"><b style="font-size:14px">${t.ru}</b>${cur===k?`<span class="gold">${ic('check',18,2.4)}</span>`:''}</span></button>`).join('')}</div>`).join('')}
  <div class="h2">Карточка намаза</div>
  <div class="grid3" style="margin-bottom:4px">${[['sky','Небо'],['window','Окно'],['minimal','Минимал']].map(([k,l])=>`<button class="card tap col" data-a="setHero" data-v="${k}" style="padding:8px;gap:6px;align-items:center;${(S.hero||'sky')===k?'border-color:var(--gold);box-shadow:0 0 0 1px var(--gold)':''}">${heroSw(k)}<b style="font-size:13px">${l}</b></button>`).join('')}</div>
  <div class="h2">Главный экран</div>
  <div class="list">
    <div class="li modeli"><span class="ico">${ic('flame',18)}</span><div class="col" style="flex:1;min-width:0"><span class="t">Лёгкий режим</span><span class="s">${liteOn()?'Без размытия, быстрее':'Полное стекло'}</span></div><span class="mseg" data-i="${['auto','on','off'].indexOf(S.ui.lite||'auto')}" role="radiogroup" aria-label="Лёгкий режим" style="width:120px">${[['auto','Авто'],['on','Вкл'],['off','Выкл']].map(([k,l])=>`<button data-a="setLite" data-v="${k}" role="radio" aria-checked="${(S.ui.lite||'auto')===k}" class="${(S.ui.lite||'auto')===k?'on':''}">${l}</button>`).join('')}<i></i></span></div>
    <button class="li" data-a="uiStyle"><span class="ico">${ic('sparkle',18)}</span><div class="col" style="flex:1"><span class="t" style="font-size:14px">Стиль «Стекло»</span><span class="s">Матовые карточки и арка в цвет темы</span></div><span class="switch ${(S.ui.style||'glass')==='glass'?'on':''}"></span></button>
    <button class="li" data-a="wSheet"><span class="ico">${ic('plus',18)}</span><div class="col" style="flex:1"><span class="t" style="font-size:14px">Виджеты на главной</span><span class="s">${S.ui.w.length?S.ui.w.length+' добавлено':'ничего не добавлено'}</span></div><span class="chev">${ic('chev',16)}</span></button>
    ${[['quick','Кнопки «После намаза» и «Кибла»'],['jamaat','Блок «Джамаат»'],['labels','Подписи в нижнем меню']].map(([k,l])=>`<button class="li" data-a="uiToggle" data-v="${k}"><span class="t" style="font-size:14px">${l}</span><span class="switch ${S.ui[k]?'on':''}"></span></button>`).join('')}
  </div>`; },
remind(){ return SUB.adhan(); },
adhan(){ const playing=ADH.id;
  return topBar('Азан и уведомления',NATIVE?'голос и уведомления':'голос, напоминания, бот')+`
  <div class="h2" style="margin-top:6px">Голос азана</div>
  <div class="list">${ADHANS.map(a=>`<div class="li" style="gap:10px">
    <button class="playb ${playing===a.id?'on':''}" data-a="adhanPlay" data-v="${a.id}" aria-label="${playing===a.id?'Остановить':'Послушать'} ${esc(a.ru)}">${ic(playing===a.id?'stop':'play',16,2.2)}</button>
    <button class="col tap" data-a="adhanVoice" data-v="${a.id}" style="flex:1;text-align:left;gap:1px"><span class="t">${esc(a.ru)}</span><span class="s">${esc(a.sub)}</span></button>
    ${adhanCur().id===a.id?`<span class="gold">${ic('check',18,2.2)}</span>`:''}</div>`).join('')}</div>
  <div class="list" style="margin-top:12px">
    <button class="li" data-a="fajrAfasy"><span class="ico">${ic('moon',18)}</span><div class="col" style="flex:1"><span class="t">Особый азан на Фаджр</span><span class="s">Мишари аль-Афаси, со словами «молитва лучше сна»</span></div><span class="switch ${S.adhan.fajr!==false?'on':''}"></span></button>
    <button class="li" data-a="adhanApp"><span class="ico">${ic('sound',18)}</span><div class="col" style="flex:1"><span class="t">Азан в приложении</span><span class="s">Звучит, когда приложение открыто</span></div><span class="switch ${S.adhan.app?'on':''}"></span></button>
    ${NATIVE?`<button class="li" data-a="natNotif"><span class="ico">${ic('bell',18)}</span><div class="col" style="flex:1"><span class="t">Азан в уведомлениях</span><span class="s">Звучит, даже когда приложение закрыто</span></div><span class="switch ${S.nativeNotif!==false?'on':''}"></span></button>
    <button class="li" data-a="natExact"><span class="ico">${ic('clock',18)}</span><div class="col" style="flex:1"><span class="t">Точное время</span><span class="s">Разреши «Будильники», чтобы азан не опаздывал</span></div><span class="chev">${ic('chev',16)}</span></button>`
    :`<button class="li" data-a="notify"><span class="ico">${ic('bell',18)}</span><div class="col" style="flex:1"><span class="t">Азан от бота в Telegram</span><span class="s">Сообщение с азаном в начале намаза</span></div><span class="switch ${S.notify?'on':''}"></span></button>`}
  </div>
  ${tg&&tg.initData?`<div class="h2">Напоминания от бота</div><div class="list">
    <button class="li" data-a="toggle" data-v="az"><span class="ico">${ic('book',18)}</span><div class="col" style="flex:1"><span class="t">Утренние и вечерние азкары</span><span class="s">После восхода и после Асра</span></div><span class="switch ${S.az?'on':''}"></span></button>
    <button class="li" data-a="toggle" data-v="fri"><span class="ico">${ic('crescent',18)}</span><div class="col" style="flex:1"><span class="t">Джума</span><span class="s">Сура аль-Кахф, салават и садака — в пятницу утром</span></div><span class="switch ${S.fri?'on':''}"></span></button></div>`:''}
  <div class="h2">Для каких намазов</div>
  <div class="list">${PR.map(p=>`<button class="li" data-a="remToggle" data-v="${p.id}"><span class="t">${p.ru}</span><span class="s">${hm(times(today().y,today().m,today().d)[p.id])}</span><span class="switch im ${S.remind.on[p.id]?'on':''}"></span></button>`).join('')}</div>
  <div class="h2">Напомнить заранее</div>
  <div class="chips" style="justify-content:flex-start">${[0,5,10,15,30].map(n=>`<button class="chip ${S.remind.before===n?'on':''}" data-a="remBefore" data-v="${n}">${n===0?'Только азан':'за '+n+' мин'}</button>`).join('')}</div>
  <p class="muted" style="font-size:12px;margin:16px 4px 0;line-height:1.45">${NATIVE?'Азан приходит уведомлением с выбранным голосом на 7 дней вперёд и обновляется, когда открываешь приложение. Громкость — как у уведомлений телефона.':'Telegram не даёт мини-приложениям звучать в фоне, поэтому, когда оно закрыто, азан приходит сообщением от бота: уведомление со звуком Telegram, азан — по нажатию.'}</p>
  <p class="muted" style="font-size:11px;margin:10px 4px 0;line-height:1.45">Записи: Internet Archive, отмечены как общественное достояние.</p>`; },
names(){
  return topBar('99 имён Аллаха','Аль-Асма уль-Хусна')+`
  <p class="muted" style="font-size:13px;margin:4px 2px 14px;line-height:1.45">«У Аллаха девяносто девять имён… кто запомнит их, войдёт в Рай» (аль-Бухари, Муслим).</p>
  <div class="names">${ASMA.map((n,i)=>`<button class="nmc tap" data-a="nameOpen" data-v="${i}"><span class="no">${i+1}</span><span class="ar">${n[0]}</span><b>${esc(n[1])}</b><span class="m">${esc(n[2])}</span></button>`).join('')}</div>`; },
ach(){ S.ach=S.ach||{}; const got=ACH.filter(a=>S.ach[a[0]]).length;
  return topBar('Достижения',got+' из '+ACH.length+' открыто')+`<div class="achg">${ACH.map(a=>{ const on=!!S.ach[a[0]]; return `<div class="achc ${on?'on':''}"><span class="ai">${ic(on?a[3]:'lock',24,1.8)}</span><b>${a[1]}</b><span>${a[2]}</span></div>`; }).join('')}</div>
  <p class="muted" style="font-size:12px;margin:14px 4px 0;text-align:center">Достижения — для мотивации. Награду даёт только Аллах.</p>`; },
fast(){ const T=today(), lg=S.fast.log||{}, keys=Object.keys(lg), mon=keys.filter(k=>k.startsWith(T.key.slice(0,7))).length, fi=fastInfo(), on=!!lg[T.key], ev=hEvents();
  return topBar('Пост','Сунна-посты и каза')+`
  <button class="card row tap" data-a="fastToday" style="width:100%;gap:12px;text-align:left;align-items:center;margin-bottom:12px"><span class="ico" style="width:44px;height:44px;border-radius:14px">${ic('moon',20)}</span><div class="col" style="flex:1;gap:2px"><b>Я пощусь сегодня</b><span class="muted" style="font-size:12px">${fi.length?esc(fi.join(' · '))+' — желательный пост':'Добровольный пост'}</span></div><span class="switch ${on?'on':''}"></span></button>
  <div class="grid2"><div class="card col" style="gap:2px"><span class="muted" style="font-size:12px">В этом месяце</span><b class="serif" style="font-size:30px">${mon}</b></div><div class="card col" style="gap:2px"><span class="muted" style="font-size:12px">Всего постов</span><b class="serif" style="font-size:30px">${keys.length}</b></div></div>
  <div class="h2">Каза постов Рамадана</div>
  <div class="card between"><div class="col" style="gap:2px"><b>Осталось восполнить</b><span class="muted" style="font-size:12px">Отмечай, когда восполнил день</span></div><div class="row" style="gap:10px;align-items:center"><button class="chip" data-a="fastQada" data-d="-1" aria-label="Восполнил">${ic('minus',16,2.4)}</button><b style="font-size:22px;min-width:28px;text-align:center">${S.fast.qada||0}</b><button class="chip" data-a="fastQada" data-d="1" aria-label="Добавить">${ic('plus',16,2.4)}</button></div></div>
  <div class="h2">Желательные дни</div>
  <div class="card stack">${step('Пн','Понедельник и четверг','Пророк (мир ему) постился в эти дни (ат-Тирмизи)')}${step('13','Белые дни — 13, 14, 15','Ближайшие: '+(ev.white?daysLeft(ev.white.days):'—'))}${step('9','Арафа и Ашура','Смотри даты в исламском календаре')}</div>`; },
calendar(){ const h=hijriParts(now())||{d:0,m:1,y:0}, ev=hEvents(), T=today(), wd=T.n.getUTCDay(), fastDay=wd===1||wd===4?'сегодня':wd===0||wd===3?'завтра':'';
  return topBar('Исламский календарь',esc(hijri()))+`
  <div class="card col" style="align-items:center;text-align:center;gap:4px;padding:22px 16px;margin-bottom:12px"><span class="muted" style="font-size:12px;letter-spacing:.12em;text-transform:uppercase">Сегодня</span>
    <span class="serif gold" style="font-size:54px;font-weight:600;line-height:1">${h.d}</span><b style="font-size:18px">${HMON[h.m-1]||''} ${h.y}</b><span class="muted" style="font-size:13px">${WD[T.n.getUTCDay()]}, ${T.d} ${MN[T.m-1]}</span></div>
  <div class="grid2" style="margin-bottom:4px">
    <div class="card col" style="gap:4px"><span class="gold">${ic('moon',20)}</span><b style="font-size:14px">Белые дни</b><span class="muted" style="font-size:12px">Пост 13, 14, 15 числа</span><span class="gold" style="font-size:13px;font-weight:800">${ev.white?daysLeft(ev.white.days):'—'}</span></div>
    <div class="card col" style="gap:4px"><span class="gold">${ic('sun',20)}</span><b style="font-size:14px">Пн и Чт</b><span class="muted" style="font-size:12px">Желательный пост</span><span class="gold" style="font-size:13px;font-weight:800">${fastDay||(wd===2?'в четверг':'в понедельник')}</span></div>
  </div>
  <div class="h2">Ближайшие даты</div>
  <div class="stack">${ev.list.map(e=>`<div class="card row" style="gap:14px;align-items:center">
    <div class="calday"><b>${e.d.getUTCDate()}</b><span>${MN[e.d.getUTCMonth()].slice(0,3)}</span></div>
    <div class="col" style="flex:1;gap:2px;min-width:0"><b style="font-size:15px">${e.t}</b><span class="muted" style="font-size:12px;line-height:1.4">${e.s}</span><span class="gold" style="font-size:12px;font-weight:800;margin-top:2px">${daysLeft(e.days)} · ${e.h.d} ${HMON[e.h.m-1]}</span></div></div>`).join('')}</div>
  <p class="muted" style="font-size:11px;margin:14px 4px 0;line-height:1.45">Даты по календарю Умм аль-Кура. Начало месяцев в твоём регионе может сдвинуться на день — по наблюдению луны; уточняй у муфтията.</p>`; },
month(){ const T=today(), days=new Date(Date.UTC(T.y,T.m,0)).getUTCDate(), rows=[];
  for(let d=1;d<=days;d++){ const t=times(T.y,T.m,d), wd=new Date(Date.UTC(T.y,T.m-1,d)).getUTCDay(); rows.push(`<tr class="${d===T.d?'on':''} ${wd===5?'fri':''}"><td><b>${d}</b><span>${['Вс','Пн','Вт','Ср','Чт','Пт','Сб'][wd]}</span></td>${['fajr','sunrise','dhuhr','asr','maghrib','isha'].map(k=>`<td>${hm(t[k])}</td>`).join('')}</tr>`); }
  return topBar('Расписание на месяц',['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'][T.m-1]+' · '+esc(placeShort()))+`
  <button class="btn ghost" data-a="shareTimes" style="margin-bottom:12px;height:44px;font-size:13px">${ic('share',18)}Отправить время на сегодня</button>
  <div class="card" style="padding:6px 4px"><table class="mtab"><thead><tr><th></th><th>Фаджр</th><th>Восход</th><th>Зухр</th><th>Аср</th><th>Магриб</th><th>Иша</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>
  <p class="muted" style="font-size:11px;margin:12px 4px 0">Метод «${esc(METHODS[curMethodKey()].ru)}», ${S.madhab==='hanafi'?'ханафитский':'стандартный (шафииты, маликиты, ханбалиты)'} Аср${Object.values(S.adj||{}).some(x=>x)?', с твоими поправками':''}.</p>`; },
mosques(){
  return topBar('Места для намаза',esc(MQ.label||placeShort()))+`
  <div style="position:relative"><div class="mapbox" id="mqmap" style="height:250px"></div>
    <button class="mqhere" id="mqhere" data-a="mqHere">${ic('search',16,2)}Искать здесь</button>
    <button class="back" data-a="mqGeo" aria-label="Где я сейчас" style="position:absolute;right:10px;bottom:10px;z-index:500;background:var(--bg2)">${ic('locate',20)}</button></div>
  <div class="between" style="margin:12px 2px 10px"><span class="muted" style="font-size:13px" id="mqhead">${mqHead()}</span><button class="chip" data-a="mqRadius" style="height:32px">${ic('map',15)}${MQ.r} км</button></div>
  <div id="mqlist">${mqListHTML()}</div>
  ${NATIVE?'':`<p class="muted" style="font-size:11px;margin:14px 4px 0;line-height:1.45">Знаешь место для намаза, которого нет на карте? Добавь его — и оно появится у всех братьев и сестёр рядом.</p>`}`; }
};
function zkStatic(z){ return `<article class="zk"><b style="font-size:14px">${esc(z.t)}</b><div class="ar">${z.ar}</div><div class="tl">${esc(z.tl)}</div><div class="ru">${esc(z.ru)}</div><div class="ft"><span class="src">${esc(z.src)}</span></div></article>`; }



/* ---------- Android-версия (Capacitor): нативный азан, GPS ---------- */
const NATIVE=!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform());
const NP=n=>NATIVE&&window.Capacitor.Plugins?window.Capacitor.Plugins[n]:null;
// В магазинах приложений сборы и донаты не показываем: Google Play разрешает пожертвования только подтверждённым фондам
if(NATIVE){ TABS[3]=['quran','quran','Коран']; document.documentElement.classList.add('native');
  try{ const AP=NP('App'); if(AP) AP.addListener('backButton',()=>{ if(document.querySelector('#sheet.open')) closeSheet(); else if(document.getElementById('drawer')&&document.getElementById('drawer').classList.contains('open')) closeDrawer(); else if(stack.length) pop(); else if(tab!=='home') go('home'); else AP.exitApp(); }); }catch(e){ errLog(e,'nativeInit'); } }
VIEWS.quran=()=>SUB.quran().replace('<button class="back" data-a="back" aria-label="Назад">','<button class="back" style="visibility:hidden" tabindex="-1" aria-hidden="true">');
function openExt(u){ if(tg&&tgv('6.1')) tg.openLink(u); else if(NATIVE&&NP('Browser')) NP('Browser').open({url:u}); else window.open(u,'_blank','noopener'); }
let natSig='', natT=null;
const ADH_SND={makkah:'makkah',aqsa:'aqsa',qatami:'qatami',hamathani:'hamathani',imadi:'imadi',slimane:'slimane',afasy_fajr:'afasy_fajr'};
async function natChannels(LN){ const ch=[...Object.keys(ADH_SND).map(k=>({id:'adhan_'+k,name:'Азан · '+(k==='afasy_fajr'?ADHAN_FAJR.ru:(ADHANS.find(a=>a.id===k)||{}).ru||k),description:'Азан в начале намаза',importance:5,visibility:1,sound:ADH_SND[k]+'.mp3',vibration:true,lights:true,lightColor:'#FF7014'})),
  {id:'remind',name:'Напоминания до намаза',description:'За несколько минут до намаза',importance:4,visibility:1,vibration:true}];
  for(const c of ch){ try{ await LN.createChannel(c); }catch(e){} } }
async function nativeSchedule(force){ const LN=NP('LocalNotifications'); if(!LN) return;
  const sig=JSON.stringify([S.nativeNotif!==false,S.remind,adhanCur().id,S.adhan.fajr,loc().lat,loc().lng,loc().tz,S.method,S.madhab,S.adj,today().key]); if(sig===natSig&&!force) return; natSig=sig;
  try{ const pend=await LN.getPending(); if(pend.notifications.length) await LN.cancel({notifications:pend.notifications.map(n=>({id:n.id}))}); }catch(e){ errLog(e,'nativeCancel'); }
  if(S.nativeNotif===false) return;
  let perm=await LN.checkPermissions(); if(perm.display!=='granted') perm=await LN.requestPermissions(); if(perm.display!=='granted') return;
  try{ if(LN.checkExactNotificationSetting){ const ex=await LN.checkExactNotificationSetting(); const ok=ex&&ex.exact_alarm==='granted'; if(S.exactOK!==ok){ S.exactOK=ok; try{ localStorage.setItem(KEY,JSON.stringify(S)); }catch(e){} } } }catch(e){}
  await natChannels(LN);
  const list=[], now=Date.now(), L=loc(); let id=1000;
  for(let k=0;k<7;k++){ const d=new Date(now+k*864e5+ (L.tz-devTz())*36e5); const y=d.getFullYear(), m=d.getMonth()+1, dd=d.getDate(); const t=times(y,m,dd);
    for(const p of PR){ if(!S.remind.on[p.id]) continue; const at=Date.UTC(y,m-1,dd)-L.tz*36e5+Math.round(t[p.id]*60)*6e4;
      const v=p.id==='fajr'&&S.adhan.fajr!==false?'afasy_fajr':adhanCur().id;
      if(at>now+5e3) list.push({id:id++,title:`${p.ru} · ${hm(t[p.id])}`,body:'Время намаза. Пусть Аллах примет.',channelId:'adhan_'+v,schedule:{at:new Date(at),allowWhileIdle:true},smallIcon:'ic_stat_namaz',iconColor:'#FF7014',extra:{p:p.id}});
      const pre=at-S.remind.before*6e4; if(S.remind.before>0&&pre>now+5e3) list.push({id:id++,title:`Через ${S.remind.before} мин ${p.ru}`,body:hm(t[p.id])+' · '+placeShort(),channelId:'remind',schedule:{at:new Date(pre),allowWhileIdle:true},smallIcon:'ic_stat_namaz',iconColor:'#FF7014'}); } }
  try{ await LN.schedule({notifications:list}); }catch(e){ console.error(e); } }
function natSync(){ if(!NATIVE) return; clearTimeout(natT); natT=setTimeout(()=>nativeSchedule().catch(()=>{}),800); }
async function natExactCheck(){ const LN=NP('LocalNotifications'); if(!LN||!LN.checkExactNotificationSetting) return true; try{ const r=await LN.checkExactNotificationSetting(); return r.exact_alarm==='granted'; }catch(e){ return true; } }

/* ---------- азан ---------- */
const ADH={el:null,id:null};
function adhanCur(){ return ADHANS.find(a=>a.id===S.adhan.voice)||ADHANS[0]; }
const adhanName=()=>adhanCur().ru;
function adhanStop(){ try{ if(ADH.el){ ADH.el.pause(); ADH.el.currentTime=0; } }catch(e){} ADH.id=null; const o=document.getElementById('adhanNow'); if(o) o.remove(); }
function adhanPlay(id,auto){ unlockAudio(); adhanStop(); const a=id==='afasy_fajr'?ADHAN_FAJR:(ADHANS.find(x=>x.id===id)||adhanCur());
  if(!ADH.el){ ADH.el=new Audio(); ADH.el.preload='auto'; ADH.el.addEventListener('ended',()=>{ ADH.id=null; const o=document.getElementById('adhanNow'); if(o) o.remove(); if(stack[stack.length-1]==='adhan') render(); }); }
  ADH.el.src=a.file; ADH.id=a.id; const pr=ADH.el.play(); if(pr&&pr.catch) pr.catch(()=>{ ADH.id=null; if(!auto) toast('Нажми ещё раз, чтобы включить звук'); render(); });
  if(stack[stack.length-1]==='adhan') render(); }
function adhanBanner(p,at){ const o=document.createElement('div'); o.id='adhanNow'; o.className='adhanNow';
  o.innerHTML=`<span class="gold">${ic('mosque',26)}</span><div class="col" style="flex:1"><b>${p.ru} · ${hm(at)}</b><span class="muted" style="font-size:12px">Время намаза</span></div><button class="btn ghost" data-a="adhanStop" style="height:40px;padding:0 16px;font-size:13px">Тише</button>`;
  document.body.appendChild(o); }
let adhanDone={};
function adhanCheck(){ if(!S.adhan.app) return; if(NATIVE&&S.nativeNotif!==false) return; /* в Android азан звучит уведомлением */ const T=today(), t=times(T.y,T.m,T.d);
  for(const p of PR){ if(!S.remind.on[p.id]) continue; const m=Math.round(t[p.id]*60), k=T.key+p.id;
    if(T.min>=m&&T.min<m+1.5&&!adhanDone[k]){ adhanDone[k]=1; adhanPlay(p.id==='fajr'&&S.adhan.fajr!==false?'afasy_fajr':adhanCur().id,true); adhanBanner(p,t[p.id]); hap('ok'); } } }

/* ---------- мечети и места для намаза: готовая база по тайлам + места от людей ---------- */
// База мечетей и молельных комнат (OpenStreetMap) заранее собрана и лежит на сайте маленькими файлами 1°×1° (/mq/45_38.json).
// Приложение скачивает только свой тайл (несколько КБ), кэширует его на 2 недели — поиск мгновенный, без ожидания Overpass.
const MQ={r:5,data:null,loading:false,err:'',at:null,label:'',key:'',f:'all',wide:false,live:false};
const MQD={idx:null,tiles:{},user:{}};
const SITE=()=>NATIVE?'https://namaz-treker.netlify.app/':'';
const API=()=>CONFIG.apiUrl.replace(/\/$/,'');
function mqCenter(){ const q=S.qloc; if(q) return {lat:q.lat,lng:q.lng}; const L=loc(); return {lat:L.lat,lng:L.lng}; }
const kmTo=(a,b)=>{ const p1=a.lat*R,p2=b.lat*R,dp=p2-p1,dl=(b.lng-a.lng)*R; const h=Math.sin(dp/2)**2+Math.cos(p1)*Math.cos(p2)*Math.sin(dl/2)**2; return 12742*Math.asin(Math.sqrt(h)); };
const fmtKm=k=>k<1?Math.max(10,Math.round(k*1000/10)*10)+' м':(k<10?k.toFixed(1).replace('.',','):Math.round(k))+' км';
const walkMin=k=>{ const m=Math.round(k*1.25/4.8*60); return m<60?m+' мин пешком':(k<30?Math.round(k*1.3/40*60)+' мин на машине':''); };
function lsGet(k,ttl){ try{ const c=JSON.parse(localStorage.getItem(k)||'null'); if(c&&Date.now()-c.at<ttl&&Date.now()>=c.at) return c.d; }catch(e){} return null; }
function lsSet(k,d){ try{ localStorage.setItem(k,JSON.stringify({at:Date.now(),d})); }catch(e){ try{ Object.keys(localStorage).filter(x=>x.startsWith('mqt_')).forEach(x=>localStorage.removeItem(x)); }catch(_){} } }
function mqIndex(){ if(MQD.idx) return Promise.resolve(MQD.idx); const c=lsGet('mq_idx',3*864e5); if(c){ MQD.idx=c; return Promise.resolve(c); }
  return fetch(SITE()+'mq/index.json').then(r=>r.json()).then(d=>{ MQD.idx=d; lsSet('mq_idx',d); return d; }).catch(()=>({tiles:{}})); }
function mqTile(t){ if(MQD.tiles[t]) return Promise.resolve(MQD.tiles[t]); const c=lsGet('mqt_'+t,14*864e5); if(c){ MQD.tiles[t]=c; return Promise.resolve(c); }
  return fetch(SITE()+'mq/'+t+'.json').then(r=>r.ok?r.json():[]).then(rows=>{ const [ty,tx]=t.split('_').map(Number);
    const d=rows.map(r=>({lat:ty+r[0]/1e5,lng:tx+r[1]/1e5,name:r[2]||'',kind:r[3]==='r'?'room':'mosque',addr:r[4]||'',src:'osm'})); MQD.tiles[t]=d; lsSet('mqt_'+t,d); return d; }).catch(()=>[]); }
// В Android места от людей не показываем: пожаловаться на них можно только через Telegram, а Google Play требует жалобы прямо в приложении
function mqUser(t,fresh){ if(NATIVE) return Promise.resolve([]); if(MQD.user[t]&&!fresh) return Promise.resolve(MQD.user[t]); if(!CONFIG.apiUrl) return Promise.resolve([]);
  return fetch(API()+'/places?t='+t).then(r=>r.json()).then(d=>{ const a=(d.places||[]).map(p=>Object.assign(p,{src:'user',t})); MQD.user[t]=a; return a; }).catch(()=>MQD.user[t]||[]); }
function tilesAround(c,km){ const dLa=km/111, dLo=km/(111*Math.max(.2,Math.cos(c.lat*R))); const out=[];
  for(let y=Math.floor(c.lat-dLa);y<=Math.floor(c.lat+dLa);y++) for(let x=Math.floor(c.lng-dLo);x<=Math.floor(c.lng+dLo);x++) out.push(y+'_'+x); return out; }
// Все места в радиусе km вокруг точки c: готовая база + добавленные людьми
async function mqFind(c,km){ const idx=await mqIndex(); const ts=tilesAround(c,km);
  const have=ts.filter(t=>idx.tiles&&idx.tiles[t]);
  const covered=Object.keys(idx.tiles||{}).some(t=>{ const [y,x]=t.split('_').map(Number); return Math.abs(y-c.lat)<4&&Math.abs(x-c.lng)<5; });
  const [osm,usr]=await Promise.all([Promise.all(have.map(mqTile)),Promise.all(ts.slice(0,9).map(t=>mqUser(t)))]);
  let all=[...usr.flat(),...osm.flat()].map(m=>Object.assign({},m,{km:kmTo(c,m)})).filter(m=>m.km<=km);
  all.sort((a,b)=>a.km-b.km); return {all,covered}; }
function mqLoad(force){ const c=MQ.at||mqCenter(), key=c.lat.toFixed(3)+','+c.lng.toFixed(3)+','+MQ.r; if(!force&&MQ.key===key&&(MQ.data||MQ.loading)) return; MQ.key=key; MQ.loading=true; MQ.err=''; MQ.wide=false; MQ.live=false;
  if(!MQ.data) mqPaint();
  mqFind(c,MQ.r).then(async ({all,covered})=>{ if(MQ.key!==key) return;
    if(all.length<3&&MQ.r<50){ const w=await mqFind(c,50); if(w.all.length>all.length){ all=w.all; MQ.wide=true; } }
    if(!covered&&!all.length){ mqLive(c,key); return; }
    MQ.loading=false; MQ.data=all; mqPaint(); })
  .catch(()=>{ if(MQ.key===key) mqLive(c,key); }); }
// Запасной путь для стран, которых нет в готовой базе: живой запрос к OpenStreetMap
function mqLive(c,key){ MQ.live=true; const q=`[out:json][timeout:20];(nwr["amenity"="place_of_worship"]["religion"="muslim"](around:${Math.min(MQ.r,25)*1000},${c.lat.toFixed(2)},${c.lng.toFixed(2)}););out center tags 80;`;
  const eps=['https://maps.mail.ru/osm/tools/overpass/api/interpreter','https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter'];
  const tryEp=i=>{ if(MQ.key!==key) return; if(i>=eps.length){ MQ.loading=false; MQ.err='Не удалось загрузить карту мечетей. Проверь интернет и попробуй ещё раз.'; mqPaint(); return; }
    const ac=new AbortController(); const to=setTimeout(()=>ac.abort(),9000);
    fetch(eps[i],{method:'POST',body:'data='+encodeURIComponent(q),headers:{'Content-Type':'application/x-www-form-urlencoded'},signal:ac.signal}).then(r=>{ clearTimeout(to); if(!r.ok) throw 0; return r.json(); }).then(d=>{ if(MQ.key!==key) return;
      MQ.loading=false; MQ.data=(d.elements||[]).map(e=>{ const la=e.lat||(e.center&&e.center.lat), lo=e.lon||(e.center&&e.center.lon), tg=e.tags||{}, nm=tg['name:ru']||tg.name||'';
        return {name:nm,lat:la,lng:lo,addr:[tg['addr:street'],tg['addr:housenumber']].filter(Boolean).join(', '),kind:!tg.building&&e.type==='node'&&!/мечет|mosque|masjid|джами/i.test(nm)?'room':'mosque',src:'osm',km:kmTo(c,{lat:la,lng:lo})}; }).filter(x=>x.lat).sort((a,b)=>a.km-b.km);
      mqPaint(); }).catch(()=>tryEp(i+1)); };
  tryEp(0); }
const KIND={mosque:['Мечеть','mosque'],room:['Место для намаза','pin'],outdoor:['На улице','sun'],cafe:['В кафе / ТЦ','pin']};
const mqName=m=>m.name||(m.kind==='mosque'?'Мечеть':'Место для намаза');
const mqKindLbl=m=>m.src==='user'?(KIND[m.kind]||KIND.room)[0]:(m.kind==='mosque'?'Мечеть':'Место для намаза');
const mqSub=m=>[mqName(m)!==mqKindLbl(m)?mqKindLbl(m):'',m.src==='user'?'от людей':'',m.addr].filter(Boolean).join(' · ')||'Название не указано';
function mqView(){ const d=MQ.data||[]; return MQ.f==='all'?d:d.filter(m=>MQ.f==='mosque'?m.kind==='mosque':m.kind!=='mosque'); }
function mqListHTML(){
  if(MQ.loading&&!MQ.data) return `<div class="card col" style="align-items:center;gap:8px;padding:26px"><span class="gold spin">${ic('mosque',26)}</span><span class="muted" style="font-size:13px">Ищу места рядом…</span></div>`;
  if(MQ.err) return `<div class="card"><p class="muted" style="font-size:13px;margin:0 0 12px">${esc(MQ.err)}</p><button class="btn ghost" data-a="mqRetry">Ещё раз</button></div>`;
  const all=MQ.data||[], v=mqView(), nM=all.filter(m=>m.kind==='mosque').length;
  const seg=`<div class="seg" role="tablist" style="margin:0 0 12px">${[['all','Все',all.length],['mosque','Мечети',nM],['room','Для намаза',all.length-nM]].map(([k,l,n])=>`<button role="tab" aria-selected="${MQ.f===k}" class="${MQ.f===k?'on':''}" data-a="mqF" data-v="${k}">${l}${n?` <span style="opacity:.6">${n}</span>`:''}</button>`).join('')}</div>`;
  const add=NATIVE?'':`<button class="btn ghost" data-a="mqAdd" style="margin-top:12px">${ic('plus',18,2.2)}Добавить место для намаза</button>`;
  if(!v.length) return seg+`<div class="card col" style="align-items:center;text-align:center;gap:6px;padding:22px"><span class="gold">${ic('pin',26)}</span><b>Рядом ничего не нашлось</b><p class="muted" style="font-size:13px;margin:0">${MQ.r<50?'Увеличь радиус или ':''}отметь место сам — молельную комнату, тихий угол в ТЦ или кафе. Его увидят все.</p></div>${MQ.r<50?`<button class="btn ghost" data-a="mqRadius" style="margin-top:12px">Искать шире</button>`:''}`+add;
  const first=v[0], rest=v.slice(1,40);
  return seg+(MQ.wide?`<p class="muted" style="font-size:12px;margin:-4px 4px 10px">Рядом мало мест — показываю ближайшие в радиусе 50 км.</p>`:'')+
  `<div class="card mqtop" data-a="mqOpen" data-v="0">
    <div class="between" style="align-items:flex-start;gap:10px"><div class="col" style="gap:3px;min-width:0"><span class="gold" style="font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase">Ближайшее</span><b style="font-size:18px;line-height:1.25">${esc(mqName(first))}</b><span class="muted" style="font-size:13px">${esc(mqSub(first))}</span></div><span class="mqbadge">${ic(first.kind==='mosque'?'mosque':'pin',22)}</span></div>
    <div class="row" style="gap:14px;margin:12px 0 14px"><span class="mqbig">${fmtKm(first.km)}</span><span class="muted" style="font-size:13px">${walkMin(first.km)}</span></div>
    ${first.src==='user'?`<p class="muted" style="font-size:12px;margin:-6px 0 12px">${first.note?esc(first.note)+' · ':''}добавил ${esc(first.by||'пользователь')}${first.yes?' · ✓ '+first.yes:''}</p>`:''}
    <div class="grid3">${['y','d','g'].map(m=>`<button class="btn ${m==='y'?'gold':'ghost'}" data-a="mqRoute" data-v="0" data-m="${m}" style="height:44px;font-size:13px">${m==='y'?'Яндекс':m==='d'?'2ГИС':'Google'}</button>`).join('')}</div></div>
  ${rest.length?`<div class="list" style="margin-top:12px">${rest.map((m,j)=>{ const i=j+1; return `<button class="li" data-a="mqOpen" data-v="${i}" style="align-items:center;gap:12px;padding-top:10px;padding-bottom:10px">
    <span class="ico ${m.src==='user'?'u':''}">${ic(m.kind==='mosque'?'mosque':'pin',18)}</span>
    <div class="col" style="flex:1;gap:2px;min-width:0"><span class="t" style="white-space:normal">${esc(mqName(m))}</span><span class="s">${esc(mqSub(m))}</span></div>
    <span class="col" style="align-items:flex-end;gap:2px"><b style="font-size:14px">${fmtKm(m.km)}</b><span class="chev">${ic('chev',14)}</span></span></button>`; }).join('')}</div>`:''}`+add; }
let MQMap=null, MQMarks=[];
function mqPaint(){ const l=document.getElementById('mqlist'); if(l) l.innerHTML=mqListHTML(); const h=document.getElementById('mqhead'); if(h) h.textContent=mqHead(); mqMapDraw(); }
function mqHead(){ const d=MQ.data; if(!d) return 'Ищу…'; return d.length?d.length+' '+plural(d.length,'место','места','мест')+' в радиусе '+(MQ.wide?50:MQ.r)+' км':'Ничего рядом'; }
function mqPinHTML(m,i){ return `<span class="${m.src==='user'?'u':m.kind==='mosque'?'m':'r'}">${i<9?i+1:''}</span>`; }
function mqMapDraw(){ const box=document.getElementById('mqmap'); if(!box) return; loadLeaflet().then(()=>{ if(!document.getElementById('mqmap')) return; const c=MQ.at||mqCenter();
  if(MQMap&&MQMap._container!==box){ try{MQMap.remove()}catch(e){} MQMap=null; }
  if(!MQMap){ MQMap=L.map(box,{zoomControl:false,attributionControl:false}).setView([c.lat,c.lng],13); L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19}).addTo(MQMap);
    MQMap.on('dragend',()=>{ const b=document.getElementById('mqhere'); if(b) b.classList.add('show'); }); }
  MQMarks.forEach(x=>MQMap.removeLayer(x)); MQMarks=[];
  MQMarks.push(L.marker([c.lat,c.lng],{icon:L.divIcon({className:'',html:'<div class="mk-me"></div>',iconSize:[22,22]})}).addTo(MQMap));
  const v=mqView(), pts=[[c.lat,c.lng]];
  v.slice(0,60).forEach((m,i)=>{ const mk=L.marker([m.lat,m.lng],{icon:L.divIcon({className:'mqpin',html:mqPinHTML(m,i),iconSize:[28,28],iconAnchor:[14,28]})}).addTo(MQMap); mk.on('click',()=>mqSheet(i)); MQMarks.push(mk); if(i<6) pts.push([m.lat,m.lng]); });
  const rk=(MQ.wide?50:MQ.r)*1000, circ=L.circle([c.lat,c.lng],{radius:rk,color:cssv('--gold'),weight:1.5,opacity:.7,fillColor:cssv('--gold'),fillOpacity:.06,interactive:false}).addTo(MQMap); MQMarks.push(circ);
  MQMap.invalidateSize(); const dLa=rk/111320, dLo=dLa/Math.max(.2,Math.cos(c.lat*R)); try{ MQMap.fitBounds([[c.lat-dLa,c.lng-dLo],[c.lat+dLa,c.lng+dLo]],{padding:[10,10],animate:true}); }catch(e){} }).catch(()=>{}); }
function mqSheet(i){ const m=mqView()[+i]; if(!m) return; hap('light');
  sheet(`<div class="col" style="gap:4px;margin-bottom:12px"><span class="gold" style="font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase">${esc(mqKindLbl(m))}${m.src==='user'?' · добавили люди':''}</span>
    <h2 class="h1" style="font-size:24px">${esc(mqName(m))}</h2><span class="muted" style="font-size:14px">${fmtKm(m.km)} · ${walkMin(m.km)}${m.addr?' · '+esc(m.addr):''}</span>
    ${m.note?`<p style="font-size:14px;line-height:1.45;margin:8px 0 0">${esc(m.note)}</p>`:''}</div>
  <div class="grid3" style="margin-bottom:10px">${['y','d','g'].map(k=>`<button class="btn ${k==='y'?'gold':'ghost'}" data-a="mqRoute" data-v="${i}" data-m="${k}" style="height:48px;font-size:13px">${k==='y'?'Яндекс':k==='d'?'2ГИС':'Google'}</button>`).join('')}</div>
  ${m.src==='user'?`<div class="grid2"><button class="btn ghost" data-a="mqYes" data-v="${i}" style="font-size:13px">${ic('check',18,2.2)}Я тут молился${m.yes?' · '+m.yes:''}</button><button class="btn ghost" data-a="mqFlag" data-v="${i}" style="font-size:13px;color:var(--muted)">Места нет</button></div>`
   :`<p class="muted" style="font-size:12px;margin:8px 2px 0">Время джума-намаза уточняй у имама мечети. Карта © OpenStreetMap</p>`}`); }
// Добавить место: точка по центру карты + название
let AddMap=null, addKind='room';
function mqAddSheet(){ if(!tg||!tg.initData){ toast('Добавлять места можно в Telegram-версии — @Namaztreker_bot'); hap('warn'); return; }
  const c=MQ.at||mqCenter(); addKind='room';
  sheet(`<h2 class="h1" style="margin-bottom:4px">Новое место для намаза</h2><p class="muted" style="font-size:13px;margin:0 0 12px">Передвинь карту так, чтобы точка стояла на месте. Его увидят все, кто ищет рядом.</p>
  <div style="position:relative"><div id="addmap" class="mapbox" style="height:210px"></div><div class="crosshair"><span></span></div>
    <button class="back" data-a="addLocate" aria-label="Где я" style="position:absolute;right:10px;bottom:10px;z-index:500;background:var(--bg2)">${ic('locate',20)}</button></div>
  <div class="chips" style="justify-content:flex-start;margin:12px 0 10px" id="addKinds">${Object.entries(KIND).map(([k,[l]])=>`<button class="chip ${k==='room'?'on':''}" data-a="addKind" data-v="${k}">${l}</button>`).join('')}</div>
  <input id="addName" class="inp" maxlength="60" placeholder="Название: «Намазхана в ТЦ Галерея»" autocomplete="off">
  <input id="addNote" class="inp" maxlength="160" placeholder="Как найти: этаж, вход, часы работы" autocomplete="off" style="margin-top:8px">
  <div class="err" id="addErr"></div>
  <button class="btn gold" data-a="addSave" style="margin-top:6px">${ic('check',18,2.2)}Добавить</button>`);
  loadLeaflet().then(()=>{ const el=document.getElementById('addmap'); if(!el) return; if(AddMap){ try{AddMap.remove()}catch(e){} }
    AddMap=L.map(el,{zoomControl:false,attributionControl:false}).setView([c.lat,c.lng],17); L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19}).addTo(AddMap); setTimeout(()=>AddMap&&AddMap.invalidateSize(),320); }); }
// Ближайшее место — карточка на главной (берётся из кэша тайла, мгновенно)
function mqVote(i,action){ const m=mqView()[+i]; if(!m||m.src!=='user') return; if(!tg||!tg.initData){ toast('Доступно в Telegram-версии'); return; }
  fetch(API()+'/places',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,initData:tg.initData,id:m.id,t:m.t})}).then(r=>r.json()).then(d=>{ if(d.ok){ delete MQD.user[m.t]; closeSheet(); toast(action==='yes'?'Спасибо — отметили ✓':'Спасибо, учтём'); hap('ok'); MQ.key=''; mqLoad(true); } }).catch(()=>toast('Нет связи с сервером')); }
function mqNearCard(){ const el=document.getElementById('nearMq'); if(!el) return; const c=mqCenter();
  mqFind(c,50).then(({all})=>{ const e=document.getElementById('nearMq'); if(!e) return; const m=all[0];
    e.innerHTML=m?`<span class="ico">${ic(m.kind==='mosque'?'mosque':'pin',20)}</span><div class="col" style="flex:1;min-width:0;gap:2px"><span class="muted" style="font-size:12px">${m.kind==='mosque'?'Ближайшая мечеть':'Ближайшее место для намаза'}</span><b style="font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(mqName(m))}</b></div><span class="col" style="align-items:flex-end"><b class="gold" style="font-size:16px">${fmtKm(m.km)}</b><span class="muted" style="font-size:11px">${all.length} рядом</span></span>`
      :`<span class="ico">${ic('pin',20)}</span><div class="col" style="flex:1;gap:2px"><b style="font-size:15px">Места для намаза</b><span class="muted" style="font-size:12px">Рядом пока пусто${NATIVE?"":" — отметь своё"}</span></div><span class="chev">${ic('chev',16)}</span>`; e.classList.add('ready'); }).catch(()=>{}); }

/* ---------- поддержка создателя ---------- */
const DOCS=u=>(NATIVE?'https://namaz-treker.netlify.app/':'')+u;
function betaSheet(){ const li=(i,t)=>`<li><span>${ic(i,18)}</span><div>${t}</div></li>`;
  sheet(`<div class="col" style="align-items:center;text-align:center;gap:6px;margin-bottom:14px"><span class="dlogo" style="width:64px;height:64px;border-radius:20px">${LOGO}</span>
    <span class="betap">бета-тест</span><h2 class="h1" style="margin-top:2px">Добро пожаловать в тест!</h2><span class="muted" style="font-size:14px">Ты среди первых, кто видит приложение. Пара важных моментов:</span></div>
  <ul class="newv" style="list-style:none;padding:0;margin:0 0 10px">
   ${li('sparkle','<b>Это тестовая версия.</b> Возможны ошибки, а функции ещё будут меняться.')}
   ${li('lock','<b>Оплата отключена.</b> Ничего оплачивать не нужно — ни сборы, ни поддержку.')}
   ${li('clock','<b>Время намаза</b> пока сверяй с расписанием своей мечети. Видишь разницу — напиши.')}
   ${li('chat','<b>Нашёл ошибку или есть идея?</b> Пиши в чат тестеров или через меню → «Сообщить об ошибке». Читаю каждое сообщение.')}
   ${li('list','<b>Данные теста</b> (отметки, серии) могут обнулиться перед запуском.')}
   ${li('share','<b>Пока не делись ссылкой</b> широко — до официального запуска.')}
  </ul>
  <button class="li agree" data-a="betaChk" style="border:0;padding:12px 4px;align-items:flex-start;gap:12px"><span class="chk" id="betaChk"></span><span style="font-size:14px;line-height:1.45;text-align:left">Мне есть 18 лет. Я принимаю <a href="#" data-a="doc" data-v="beta-terms.html">Соглашение тестера</a> и даю <a href="#" data-a="doc" data-v="consent.html">Согласие на обработку данных</a></span></button>
  <button class="btn gold" id="betaGo" data-a="betaAccept" disabled style="margin-top:8px">Начать тест</button>
  <p class="muted" style="font-size:12px;text-align:center;margin:10px 0 0"><a href="#" data-a="doc" data-v="privacy.html">Политика конфиденциальности</a></p>`);
  document.getElementById('sheet').classList.add('locked'); }
let betaChecked=false;
function betaPaySheet(){ sheet(`<div class="col" style="align-items:center;text-align:center;gap:8px;padding:8px 0 4px"><span class="gold">${ic('lock',34,1.6)}</span><h2 class="h1">Оплата появится после запуска</h2><span class="muted" style="font-size:14px;line-height:1.5">Сейчас идёт бета-тест, поэтому оплата отключена. Проверь, как выглядит раздел, и напиши, что улучшить.</span></div><button class="btn gold" data-a="feedback" data-v="idea" style="margin-top:14px">${ic('chat',18)}Предложить идею</button><button class="btn ghost" data-a="closeSheet" style="margin-top:8px">Понятно</button>`); }
function feedbackSheet(kind){ kind=kind||'bug';
  sheet(`<h2 class="h1" style="margin-bottom:4px">Сообщить об ошибке</h2><p class="muted" style="font-size:13px;margin:0 0 12px">Что случилось или что улучшить? Чем подробнее, тем быстрее исправлю.</p>
  <div class="seg" style="margin:0 0 10px">${[['bug','Ошибка'],['idea','Идея'],['other','Другое']].map(([k,l])=>`<button class="${kind===k?'on':''}" data-a="fbKind" data-v="${k}">${l}</button>`).join('')}</div>
  <textarea id="fbText" class="inp" rows="5" maxlength="2000" placeholder="Например: «Азан пришёл на 3 минуты позже, Казань»" style="height:auto;min-height:130px;padding:14px;resize:none;line-height:1.45;font:inherit;font-size:15px"></textarea>
  ${errRecent(30).length?`<p class="muted" style="font-size:12px;margin:8px 2px 0">К сообщению приложу технический журнал ошибок приложения (${errRecent(30).length}) — без личных данных.</p>`:''}
  <div class="err" id="fbErr"></div>
  <button class="btn gold" data-a="fbSend" style="margin-top:6px">${ic('check',18,2.2)}Отправить</button>
  <button class="btn ghost" data-a="testersChat" style="margin-top:8px">${ic('users',18)}Обсудить в чате тестеров</button>`); fbKind=kind; }
let fbKind='bug';
function whatsNew(){ S.seenV=APPV; save(); const li=(i,t)=>`<li><span>${ic(i,18)}</span><div>${t}</div></li>`;
  sheet(`<div class="col" style="align-items:center;text-align:center;gap:6px;margin-bottom:16px"><span class="dlogo" style="width:64px;height:64px;border-radius:20px">${LOGO}</span><h2 class="h1" style="margin-top:6px">Что нового в ${APPV}</h2></div>
  <ul class="newv" style="list-style:none;padding:0;margin:0 0 6px">
   ${li('clock','<b>Окна намаза</b> — шкала дня: когда время какого намаза, когда молиться нежелательно, духа и последняя треть ночи.')}
   ${li('sun','<b>Кибла по солнцу</b> — во сколько сегодня солнце или тень укажут на Каабу, без компаса.')}
   ${li('bookmark','<b>Хатм</b> — план на 7–90 дней: каждый день своя порция страниц. В плеере Корана — повтор аята для заучивания.')}
   ${li('book','<b>Аят дня</b> на главной.')}
   ${li('hand','<b>Как совершать намаз</b> — шаги с арабским, транскрипцией и особенностями твоего мазхаба. Омовение и ракааты.')}
   ${li('card','<b>Закят</b> — калькулятор по золоту или серебру.')}
   ${li('crescent','<b>Дата по хиджре ±1 день</b> — если твоя мечеть начинает месяц по-другому.')}
   ${li('flame','<b>Быстрее на слабых телефонах:</b> отметка без перерисовки, Коран открывается в 10 раз быстрее, лёгкий режим.')}
  </ul><button class="btn gold" data-a="closeSheet">Бисмиллях</button>`); }
function soundSheet(){ regPack(S.spack); sheet(`<h2 class="h1" style="margin-bottom:4px">Звуки</h2><p class="muted" style="font-size:13px;margin:0 0 14px">Нажми на набор — сразу услышишь, как он звучит. Чётки звучат отдельно — их звук в настройках тасбиха.</p>
  ${Object.entries(SPACKS).map(([k,p])=>`<button class="spk ${S.spack===k?'on':''}" data-a="setSpack" data-v="${k}"><span class="rad"></span><div class="col" style="flex:1;gap:2px"><b style="font-size:15px">${p.ru}</b><span class="muted" style="font-size:12px">${p.d}</span></div>${ic('sound',18)}</button>`).join('')}
  <button class="li" data-a="toggle" data-v="sound" style="padding:0 4px;border:0;margin-top:4px"><span class="t">Звуки включены</span><span class="switch ${S.sound?'on':''}"></span></button>`); }
function supportSheet(){
  sheet(`<div class="col" style="align-items:center;text-align:center;gap:6px;margin-bottom:12px"><span class="gold">${ic('sparkle',34,1.4)}</span><h2 class="h1">Поддержать создателя</h2><span class="muted" style="font-size:14px;line-height:1.45">«${CONFIG.appName}» бесплатный и без рекламы — для всех. Если приложение помогает тебе держать намаз, можешь поддержать разработку. Это по желанию.</span></div>
  <div class="grid3" style="margin-bottom:10px">${CONFIG.stars.map(n=>`<button class="btn ghost" data-a="donateStars" data-v="${n}" style="flex-direction:column;height:auto;padding:14px 6px;gap:4px"><span class="gold">${ic('star',20,2)}</span><b style="font-size:18px">${n}</b><span class="muted" style="font-size:11px">звёзд</span></button>`).join('')}</div>
  ${CONFIG.donateUrl?`<button class="btn gold" data-a="donateLink">${ic('card',18)}Картой или по СБП</button>`:''}
  <p class="muted" style="font-size:12px;text-align:center;margin:12px 0 0">Сборы для Газы — отдельно, напрямую в фонды, во вкладке «Сборы».</p>`); }
function nameSheet(i){ const n=ASMA[i]; sheet(`<div class="col" style="align-items:center;text-align:center;gap:8px;padding:8px 0 4px">
  <span class="muted" style="font-size:12px;letter-spacing:.12em">${i+1} ИЗ 99</span><span style="font-family:var(--ar);font-size:52px;line-height:1.5;direction:rtl">${n[0]}</span>
  <span class="serif gold" style="font-size:30px;font-weight:600">${esc(n[1])}</span><span style="font-size:16px;line-height:1.45">${esc(n[2])}</span></div>
  <div class="grid2" style="margin-top:16px"><button class="btn ghost" data-a="nameOpen" data-v="${(i+98)%99}"><span style="display:flex;transform:rotate(180deg)">${ic('chev',16)}</span>Назад</button><button class="btn gold" data-a="nameOpen" data-v="${(i+1)%99}">Дальше</button></div>`); }

/* ---------- сервер бота: синхронизация настроек азана ---------- */
let syncSig='', syncT=null;
function syncServer(force){ if(!tg||!tg.initData||!CONFIG.apiUrl) return; const L=loc();
  const Mo=METHODS[curMethodKey()]||{}; let sMethod=S.method, sAdj=S.adj; if(Mo.off){ sMethod=Mo.base||'RU'; sAdj={}; PR.forEach(p=>{ sAdj[p.id]=(S.adj[p.id]||0)+(Mo.off[p.id]||0); }); }
  const cfg={lat:+L.lat.toFixed(4),lng:+L.lng.toFixed(4),tz:L.tz,m:null,method:sMethod,madhab:S.madhab==='hanafi'?'hanafi':'shafii',adj:sAdj,on:S.remind.on,before:S.remind.before,notify:!!S.notify,voice:adhanCur().id,fajr:S.adhan.fajr!==false,place:placeShort(),az:!!S.az,fri:!!S.fri};
  const sig=JSON.stringify(cfg); if(sig===syncSig&&!force) return; syncSig=sig; clearTimeout(syncT);
  syncT=setTimeout(()=>{ fetch(CONFIG.apiUrl+'/sub',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({initData:tg.initData,cfg})}).catch(()=>{ syncSig=''; }); },1200); }

