/* ===================== v2.7: окна намаза, кибла по солнцу, хатм, аят дня, руководство, закят ===================== */
const hmx=h=>hm(((h%24)+24)%24);
// окна дня намаза (часы от полуночи дня намаза; ночь может уходить за 24)
function dayWindows(P){ P=P||pday(); const t=P.t, nd=new Date(Date.UTC(P.y,P.m-1,P.d+1)), t2=times(nd.getUTCFullYear(),nd.getUTCMonth()+1,nd.getUTCDate()), nf=24+t2.fajr, night=nf-t.maghrib;
  return {t,nf,start:t.fajr,end:nf,ishraq:t.sunrise+.25,zawal:t.dhuhr-1/6,yellow:t.maghrib-1/3,mid:t.maghrib+night/2,third:t.maghrib+night*2/3,now:P.min/60}; }
function timelineBar(P,big){ const w=dayWindows(P), t=w.t, span=w.end-w.start, x=h=>Math.max(0,Math.min(100,(h-w.start)/span*100));
  const seg=(a,b,c)=>`<i class="${c}" style="left:${x(a).toFixed(2)}%;width:${Math.max(0,x(b)-x(a)).toFixed(2)}%"></i>`;
  const lbl=[['Ф',t.fajr],['З',t.dhuhr],['А',t.asr],['М',t.maghrib],['И',t.isha]];
  return `<div class="tlb ${big?'big':''}" aria-hidden="true"><div class="tlt">${seg(t.fajr,t.sunrise,'p1')}${seg(t.sunrise,w.ishraq,'mk')}${seg(w.ishraq,w.zawal,'dh')}${seg(w.zawal,t.dhuhr,'mk')}${seg(t.dhuhr,t.asr,'p2')}${seg(t.asr,w.yellow,'p3')}${seg(w.yellow,t.maghrib,'mk')}${seg(t.maghrib,t.isha,'p4')}${seg(t.isha,w.third,'p5')}${seg(w.third,w.end,'th')}<b class="now" style="left:${x(w.now).toFixed(2)}%"></b></div>
  <div class="tll">${lbl.map(([l,h])=>`<span style="left:${x(h).toFixed(2)}%">${l}</span>`).join('')}</div></div>`; }
function nowWindow(P){ P=P||pday(); const w=dayWindows(P), t=w.t, h=w.now; const L=[[t.fajr,t.sunrise,'Время Фаджра'],[t.sunrise,w.ishraq,'Восход — намаз нежелателен'],[w.ishraq,w.zawal,'Время духа'],[w.zawal,t.dhuhr,'Зенит — намаз нежелателен'],[t.dhuhr,t.asr,'Время Зухра'],[t.asr,w.yellow,'Время Асра'],[w.yellow,t.maghrib,'Закат близко — не откладывай Аср'],[t.maghrib,t.isha,'Время Магриба'],[t.isha,w.third,'Время Иши'],[w.third,w.end,'Последняя треть ночи']];
  for(const [a,b,n] of L) if(h>=a&&h<b) return {n,left:Math.round((b-h)*60)}; return {n:'',left:0}; }
// азимут и высота солнца
function sunAzAlt(ms,L){ const jd=ms/864e5+2440587.5, sp=sunPos(jd), utcH=((ms/36e5)%24+24)%24, H=15*(utcH+L.lng/15+sp.eqt-12); const alt=das(ds(L.lat)*ds(sp.decl)+dc(L.lat)*dc(sp.decl)*dc(H)); const az=(dat2(ds(H),dc(H)*ds(L.lat)-Math.tan(sp.decl*R)*dc(L.lat))+180+360)%360; return {alt,az}; }
// когда сегодня солнце (или тень) укажет на киблу
function sunQibla(){ const L=loc(), q=qiblaFrom(), b=bearing(q.lat,q.lng), T=today(), t=times(T.y,T.m,T.d), base=Date.UTC(T.y,T.m-1,T.d)-L.tz*3600e3, out={face:null,shadow:null,b};
  const find=target=>{ let prev=null; for(let m=Math.round(t.sunrise*60)+10;m<=Math.round(t.maghrib*60)-10;m+=2){ const s=sunAzAlt(base+m*60e3,L); if(s.alt<4){ prev=null; continue; } const d=((s.az-target+540)%360)-180; if(prev!==null&&Math.sign(d)!==Math.sign(prev)&&Math.abs(d-prev)<20) return m/60; prev=d; } return null; };
  out.face=find(b); out.shadow=find((b+180)%360); return out; }
// аят дня — короткий список известных аятов, по дате
const AYAT_DAY=['2:152','2:153','2:186','2:255','2:286','3:139','3:173','3:200','7:56','9:40','13:28','14:7','16:97','18:10','20:114','21:87','25:74','29:69','33:41','39:53','40:60','49:13','50:16','51:56','55:13','57:4','64:11','65:2','65:3','93:5','94:5','94:6','103:3','2:201','7:23','2:45','3:8','8:46','17:24','28:24','31:17','2:156','12:87','20:46','6:162','2:197','3:159','4:28','11:115','16:128','42:30','47:7','2:216','3:92','39:10'];
function ayahDayKey(){ const T=today(); return AYAT_DAY[(T.y*372+T.m*31+T.d*7)%AYAT_DAY.length]; }
function ayahDayFill(){ const el=document.getElementById('ayDay'); if(!el||el.dataset.done) return; const [n,a]=ayahDayKey().split(':').map(Number);
  Promise.all([qIndex(),qSura(n)]).then(()=>{ const e=document.getElementById('ayDay'); if(!e) return; const x=QC[n].a[a-1]; e.dataset.done=1; e.innerHTML=`<span class="ayt">${esc(x[2].length>150?x[2].slice(0,147).replace(/\s+\S*$/,'')+'…':x[2])}</span><span class="muted" style="font-size:11px">${esc(QI[n-1][0])}, ${a}</span>`; }).catch(()=>{}); }
// хатм по страницам: план на N дней
let QPG=null; function qPages(){ return QPG?Promise.resolve(QPG):qGet('pages.json').then(d=>(QPG=d)); }
function khS(){ S.kh=fillDef(S.kh||{},{days:30,start:null,done:0,count:0}); return S.kh; }
function khInfo(){ const k=khS(), por=Math.ceil(604/k.days), el=k.start?Math.max(0,Math.round((Date.parse(pday().key)-Date.parse(k.start))/864e5)):0, plan=Math.min(604,(el+1)*por);
  return {por,el,plan,from:Math.min(604,k.done+1),to:Math.min(604,k.done+por),diff:k.done-plan+por,left:604-k.done,finish:k.start?keyAdd(k.start,k.days-1):null}; }
SUB.khatm=function(){ const k=khS(), I=khInfo(), pct=Math.round(k.done/604*100);
  if(!k.start) return topBar('Хатм','прочитать Коран полностью')+`
  <div class="card" style="text-align:center;padding:22px 18px"><span class="gold">${ic('book',34,1.6)}</span><h2 class="h1" style="margin:10px 0 6px">За сколько дней?</h2><p class="muted" style="font-size:14px;margin:0 0 16px;line-height:1.45">604 страницы мусхафа. Каждый день приложение покажет твою порцию и откроет нужную страницу.</p>
   <div class="khd">${[[7,'неделя'],[15,'полмесяца'],[30,'месяц'],[60,'2 месяца'],[90,'3 месяца']].map(([d,l])=>`<button class="khb" data-a="khStart" data-v="${d}"><b>${d}</b><span>${l}</span><small>${Math.ceil(604/d)} стр./день</small></button>`).join('')}</div></div>
  ${k.count?`<p class="muted" style="text-align:center;font-size:13px;margin-top:12px">Завершено хатмов: ${k.count}. МашаАллах!</p>`:''}`;
  const st=I.diff>=I.por?'':I.diff>=0?'':`Отстаёшь на ${-I.diff} стр.`;
  return topBar('Хатм',`план на ${k.days} ${plural(k.days,'день','дня','дней')}`)+`
  <div class="card khc"><div class="khr" style="--p:${pct}"><b>${pct}%</b><span>${k.done} из 604</span></div>
   <div class="col" style="flex:1;gap:4px;min-width:0"><span class="muted" style="font-size:12px">Сегодня</span><b style="font-size:20px">стр. ${I.from}–${I.to}</b><span class="muted" style="font-size:12px">${st||(I.diff>I.por?'Опережаешь план':'Идёшь по плану')}${I.finish?' · до '+dayTitle(I.finish).split(',')[0]:''}</span></div></div>
  <div class="grid2" style="margin:12px 0"><button class="btn gold" data-a="khRead" style="height:48px">${ic('book',17)}Читать</button><button class="btn ghost" data-a="khDone" style="height:48px">${ic('check',17,2.2)}Прочитал</button></div>
  <div class="card"><div class="between" style="margin-bottom:10px"><b>Джузы</b><span class="muted" style="font-size:12px">${Math.floor(k.done/20.13)} из 30</span></div><div class="juz">${Array.from({length:30},(_,i)=>`<button class="${k.done>=Math.round((i+1)*604/30)?'on':''}" data-a="khJuz" data-v="${i+1}" aria-label="Джуз ${i+1}">${i+1}</button>`).join('')}</div>
  <p class="muted" style="font-size:11px;margin:10px 0 0">Нажми на джуз, чтобы открыть его начало. «Прочитал» засчитывает сегодняшнюю порцию.</p></div>
  <button class="btn ghost" data-a="khReset" style="margin-top:12px;height:44px;font-size:13px">Начать новый план</button>`; };
// руководство: омовение и намаз
const G_WUDU=[['Намерение','Про себя: совершаю омовение ради Аллаха.'],['«Бисмиллях»','Начни с имени Аллаха.'],['Кисти рук','Вымой до запястий 3 раза, между пальцами тоже.'],['Рот','Прополощи 3 раза.'],['Нос','Втяни воду и высморкай 3 раза.'],['Лицо','Вымой 3 раза: от линии волос до подбородка, от уха до уха.'],['Руки до локтей','Правую, затем левую, 3 раза, вместе с локтями.'],['Голова','Протри влажными руками голову один раз.'],['Уши','Протри уши: указательными изнутри, большими снаружи.'],['Ноги','Вымой правую, затем левую, 3 раза, вместе со щиколотками и между пальцами.']];
const G_WUDU_FARD={hanafi:'Обязательно: вымыть лицо, руки до локтей и ноги со щиколотками, протереть четверть головы.',shafii:'Обязательно: намерение, лицо, руки до локтей, протереть часть головы, ноги со щиколотками — именно в этом порядке.',maliki:'Обязательно: намерение, лицо, руки до локтей, протереть всю голову, ноги со щиколотками, тереть руками части тела и не делать перерывов.',hanbali:'Обязательно: лицо вместе с полосканием рта и носа, руки до локтей, протереть всю голову с ушами, ноги со щиколотками — по порядку и без перерывов.'};
const G_SALAH=[['Намерение','Про себя: совершаю два ракаата фарда утреннего намаза ради Аллаха.',''],['Начальный такбир','Подними руки до уровня ушей и скажи:','اللَّهُ أَكْبَرُ','Аллаху акбар'],['Стояние','Сложи руки и прочитай вступительное дуа (у ханафитов — «Сана»):','سُبْحَانَكَ اللَّهُمَّ وَبِحَمْدِكَ وَتَبَارَكَ اسْمُكَ وَتَعَالَى جَدُّكَ وَلَا إِلَهَ غَيْرُكَ','Субханака Ллахумма ва бихамдика, ва табарака-смука, ва та‘аля джаддука, ва ля иляха гайрук'],['Фатиха и сура','«А‘узу би-Лляхи мина-ш-шайтани-р-раджим, Бисмилляхи-р-Рахмани-р-Рахим», затем сура аль-Фатиха и любая короткая сура, например аль-Ихлас.',''],['Поясной поклон','Со словами «Аллаху акбар» наклонись, ладони на колени, спина ровная. Три раза:','سُبْحَانَ رَبِّيَ الْعَظِيمِ','Субхана Раббияль-‘Азым'],['Выпрямление','Выпрямись со словами:','سَمِعَ اللَّهُ لِمَنْ حَمِدَهُ · رَبَّنَا لَكَ الْحَمْدُ','Сами‘а Ллаху лиман хамидах. Раббана ляка-ль-хамд'],['Земной поклон','С «Аллаху акбар» опустись: колени, руки, лоб и нос на земле. Три раза:','سُبْحَانَ رَبِّيَ الْأَعْلَى','Субхана Раббияль-А‘ля'],['Сидение и второй поклон','Сядь с «Аллаху акбар», затем снова земной поклон так же. Это один ракаат.',''],['Второй ракаат','Встань, прочитай Фатиху и суру, сделай поклоны так же. После второго земного поклона сядь.',''],['Ташаххуд','Сидя прочитай:','التَّحِيَّاتُ لِلَّهِ وَالصَّلَوَاتُ وَالطَّيِّبَاتُ، السَّلَامُ عَلَيْكَ أَيُّهَا النَّبِيُّ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ، السَّلَامُ عَلَيْنَا وَعَلَى عِبَادِ اللَّهِ الصَّالِحِينَ، أَشْهَدُ أَنْ لَا إِلَهَ إِلَّا اللَّهُ وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ','Ат-тахийяту ли-Лляхи ва-с-саляваату ва-т-таййибату. Ас-саляму ‘аляйка аййуха-н-набийю ва рахмату-Ллахи ва баракятух. Ас-саляму ‘аляйна ва ‘аля ‘ибади-Лляхи-с-салихин. Ашхаду ал-ля иляха илля-Ллах, ва ашхаду анна Мухаммадан ‘абдуху ва расулюх'],['Салават','Затем благословение Пророку ﷺ:','اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ كَمَا صَلَّيْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ إِنَّكَ حَمِيدٌ مَجِيدٌ، اللَّهُمَّ بَارِكْ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ كَمَا بَارَكْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ إِنَّكَ حَمِيدٌ مَجِيدٌ','Аллахумма салли ‘аля Мухаммадин ва ‘аля али Мухаммад, кама салляйта ‘аля Ибрахима ва ‘аля али Ибрахим, иннака Хамидун Маджид. Аллахумма барик ‘аля Мухаммадин ва ‘аля али Мухаммад, кама баракта ‘аля Ибрахима ва ‘аля али Ибрахим, иннака Хамидун Маджид'],['Салям','Поверни голову направо, затем налево, каждый раз говоря:','السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ','Ас-саляму ‘алейкум ва рахмату-Ллах']];
const G_DIFF={hanafi:['Руки во время стояния: у мужчин под пупком, у женщин на груди.','Руки поднимают только при начальном такбире.','В Фаджре нет кунута; кунут читают в витре.'],shafii:['Вместо «Сана» читают дуа «Ваджжахту».','Руки складывают ниже груди, выше пупка.','Руки поднимают также перед поясным поклоном и после него.','В Фаджре после поклона второго ракаата читают кунут.'],maliki:['Руки чаще опускают вдоль тела.','Вступительное дуа в фарде обычно не читают.','В Фаджре читают кунут перед поясным поклоном второго ракаата.'],hanbali:['Руки складывают на груди или под пупком.','Руки поднимают перед поясным поклоном и после него.','Кунут в Фаджре постоянно не читают, читают в витре.']};
let gTab='salah';
SUB.guide=function(){ qFont(); const m=mdh(), set=sunSet(), FR={fajr:2,dhuhr:4,asr:4,maghrib:3,isha:4};
  const step=(x,i)=>`<div class="gst"><span class="gsn">${i+1}</span><div class="col" style="flex:1;min-width:0;gap:4px"><b>${x[0]}</b><span class="gsd">${x[1]}</span>${x[2]?`<span class="qar gar" dir="rtl">${x[2]}</span>`:''}${x[3]?`<span class="gtl">${x[3]}</span>`:''}</div></div>`;
  let body='';
  if(gTab==='wudu') body=`<div class="card">${G_WUDU.map(step).join('')}</div><div class="card gnote"><b>${MADH[m].a} мазхаб</b><p>${G_WUDU_FARD[m]}</p><p class="muted">Омовение нарушают: естественные выделения, сон лёжа, потеря сознания.${m==='hanafi'?' У ханафитов — ещё вытекшая кровь.':m==='shafii'?' У шафиитов — ещё касание кожи постороннего человека противоположного пола.':''}</p></div>`;
  else if(gTab==='salah') body=`<p class="muted" style="font-size:13px;margin:0 0 10px;line-height:1.45">На примере двух ракаатов утреннего намаза. В намазах из 3–4 ракаатов после второго ракаата читают только ташаххуд и встают, а в последних ракаатах фарда — только Фатиху.</p><div class="card">${G_SALAH.map(step).join('')}</div><div class="card gnote"><b>Особенности: ${MADH[m].a} мазхаб</b><ul>${G_DIFF[m].map(x=>`<li>${x}</li>`).join('')}</ul></div>`;
  else body=`<div class="list">${PR.map(p=>{ const a=set[p.id]||[], bef=a.filter(x=>x[1]==='до'), aft=a.filter(x=>x[1]==='после'); const f=x=>x.map(y=>`<span class="grk ${y[2]?'':'opt'}">${y[0]}</span>`).join(''); return `<div class="li" style="gap:8px"><span class="t" style="flex:1">${p.ru}</span><div class="grow3"><span class="gb">${f(bef)}</span><span class="grk fard">${FR[p.id]}</span><span class="ga">${f(aft)}</span></div></div>`; }).join('')}</div><p class="muted" style="font-size:12px;margin:10px 4px 0;line-height:1.5">В центре — фард, по краям — сунна до и после. Пунктир — желательная. Витр: ${m==='hanafi'?'3 ракаата, ваджиб':'от 1 до 11 ракаатов, подтверждённая сунна'}.</p>`;
  return topBar('Как совершать намаз','по '+MADH[m].g+' мазхабу')+`<span class="mseg gseg" data-i="${['salah','wudu','rak'].indexOf(gTab)}" style="width:100%;margin-bottom:12px">${[['salah','Намаз'],['wudu','Омовение'],['rak','Ракааты']].map(([k,l])=>`<button data-a="gTab" data-v="${k}" class="${gTab===k?'on':''}">${l}</button>`).join('')}<i></i></span>${body}
  <p class="muted" style="font-size:11px;margin:14px 4px 0;line-height:1.5">Краткая памятка для начинающих. Намаз лучше всего учить у имама своей мечети.</p>`; };
// закят
SUB.zakat=function(){ const z=S.zk2=fillDef(S.zk2||{},{cash:'',gold:'',silver:'',goods:'',owed:'',debt:'',gp:'',sp:'',nis:'gold'});
  const f=(k,l,u)=>`<label class="zf"><span>${l}</span><span class="zi"><input inputmode="decimal" data-zk="${k}" value="${esc(z[k])}" placeholder="0" autocomplete="off"><em>${u}</em></span></label>`;
  return topBar('Закят','калькулятор')+`
  <div class="card zres" id="zRes">${zakatRes()}</div>
  <div class="h2">Цены за грамм сегодня</div><div class="card">${f('gp','Золото, цена 1 г','₽')}${f('sp','Серебро, цена 1 г','₽')}
   <div class="between" style="margin-top:8px;gap:10px"><span class="muted" style="font-size:13px">Нисаб считать по</span><span class="mseg zns" data-i="${z.nis==='silver'?1:0}" style="width:170px">${[['gold','золоту'],['silver','серебру']].map(([k,l])=>`<button data-a="zNis" data-v="${k}" class="${z.nis===k?'on':''}">${l}</button>`).join('')}<i></i></span></div></div>
  <div class="h2">Имущество</div><div class="card">${f('cash','Деньги: наличные, карты, вклады','₽')}${f('gold','Золото','г')}${f('silver','Серебро','г')}${f('goods','Товары для продажи','₽')}${f('owed','Тебе должны (вернут)','₽')}${f('debt','Твои долги к оплате','₽')}</div>
  <p class="muted" style="font-size:12px;margin:12px 4px 0;line-height:1.5">Нисаб — 85 г золота или 595 г серебра. Закят — 2,5% от имущества, которое пролежало у тебя лунный год. Цены за грамм смотри на сайте ЦБ или в банке. По серебру нисаб ниже, это выгоднее бедным. Сложные случаи уточни у имама.</p>`; };
function zakatRes(){ const z=S.zk2||{}, n=k=>Math.max(0,parseFloat(String(z[k]||'').replace(',','.').replace(/\s/g,''))||0);
  const total=n('cash')+n('gold')*n('gp')+n('silver')*n('sp')+n('goods')+n('owed')-n('debt'), nisab=z.nis==='silver'?595*n('sp'):85*n('gp');
  if(!nisab) return `<span class="muted" style="font-size:13px">Укажи цену грамма ${z.nis==='silver'?'серебра':'золота'}, чтобы посчитать нисаб</span><b class="zsum">—</b>`;
  const due=total>=nisab, f=x=>Math.round(x).toLocaleString('ru-RU')+' ₽';
  return `<span class="muted" style="font-size:13px">${due?'Закят к выплате':'Закят не обязателен: меньше нисаба'}</span><b class="zsum">${due?f(total*.025):'0 ₽'}</b><span class="muted" style="font-size:12px">Имущество ${f(Math.max(0,total))} · нисаб ${f(nisab)}</span>`; }
document.addEventListener('input',e=>{ const k=e.target&&e.target.dataset&&e.target.dataset.zk; if(!k) return; S.zk2=S.zk2||{}; S.zk2[k]=e.target.value.replace(/[^\d.,\s]/g,'').slice(0,14); save(); const r=document.getElementById('zRes'); if(r) r.innerHTML=zakatRes(); });
// окна намаза — экран
SUB.timeline=function(){ const P=pday(), w=dayWindows(P), t=w.t, nw=nowWindow(P), sq=sunQibla();
  const row=(n,a,b,s,c)=>`<div class="li tlr ${c||''}"><i class="tld ${c||''}"></i><div class="col" style="flex:1;min-width:0"><span class="t">${n}</span>${s?`<span class="s" style="white-space:normal">${s}</span>`:''}</div><span class="tlh">${hmx(a)}${b!=null?'–'+hmx(b):''}</span></div>`;
  return topBar('Окна намаза','когда можно и когда нежелательно')+`
  <div class="card"><div class="between" style="margin-bottom:12px"><b>${nw.n||'Сейчас'}</b><span class="muted" style="font-size:12px">${nw.left?'ещё '+leftStr(nw.left).replace('через ',''):''}</span></div>${timelineBar(P,true)}</div>
  <div class="list" style="margin-top:12px">
   ${row('Фаджр',t.fajr,t.sunrise,'до восхода солнца','p1')}
   ${row('Восход',t.sunrise,w.ishraq,'намаз нежелателен, пока солнце не поднимется','mk')}
   ${row('Духа (ишрак)',w.ishraq,w.zawal,'желательный намаз от 2 до 8 ракаатов','dh')}
   ${row('Зенит',w.zawal,t.dhuhr,'намаз нежелателен','mk')}
   ${row('Зухр',t.dhuhr,t.asr,'','p2')}
   ${row('Аср',t.asr,t.maghrib,'с '+hmx(w.yellow)+' солнце желтеет — не откладывай','p3')}
   ${row('Магриб',t.maghrib,t.isha,'','p4')}
   ${row('Иша',t.isha,w.end,'лучше совершить до середины ночи — '+hmx(w.mid),'p5')}
   ${row('Последняя треть ночи',w.third,w.end,'время тахаджуда и витра, дуа принимаются','th')}
  </div>
  <div class="h2">Кибла по солнцу</div>
  <div class="card sunq"><span class="gold">${ic('sun',26)}</span><div class="col" style="flex:1;gap:6px;min-width:0">${sq.face!=null?`<span><b>${hmx(sq.face)}</b> — солнце точно в стороне киблы. Встань лицом к солнцу.</span>`:''}${sq.shadow!=null?`<span><b>${hmx(sq.shadow)}</b> — тень от вертикального предмета показывает на киблу.</span>`:''}${sq.face==null&&sq.shadow==null?'<span>Сегодня солнце не проходит через направление киблы. Пользуйся компасом.</span>':''}<span class="muted" style="font-size:12px">Кибла ${Math.round(sq.b)}°. Без компаса и интернета, только по солнцу.</span></div></div>
  <p class="muted" style="font-size:12px;margin:10px 4px 0;line-height:1.5">28 мая около ${hmx(9.3+loc().tz)} и 16 июля около ${hmx(9.45+loc().tz)} солнце стоит прямо над Каабой: в этот момент тени везде указывают от киблы. Время нежелательных периодов — примерное (15–20 минут), так считают большинство учёных.</p>`; };

/* ---------- виджеты на главной ---------- */
const WIDGETS={
 timeline:{i:'clock',t:'Окна намаза',sub:'timeline',v:()=>{ const nw=nowWindow(); return `<span class="wv">${nw.n}${nw.left?' · ещё '+leftStr(nw.left).replace('через ',''):''}</span>${timelineBar(pday())}`; }},
 ayah:{i:'book',t:'Аят дня',sub:'quran',v:()=>`<span class="wv ayd" id="ayDay" data-keep="1"><span class="muted">Загружаю…</span></span>`},
 khatm:{i:'book',t:'Хатм',sub:'khatm',v:()=>{ const k=khS(); if(!k.start) return '<span class="wv">План чтения Корана целиком</span>'; const I=khInfo(); return `<span class="wv">Сегодня стр. ${I.from}–${I.to} · ${Math.round(k.done/604*100)}%</span>`; }},
 quran:{i:'book',t:'Коран',sub:'quran',v:()=>{ const L=S.q&&S.q.last; return `<span class="wv">${L?'Продолжить: '+(QI?esc(QI[L.n-1][0]):'сура '+L.n)+', аят '+L.a:'Чтение, таджвид, перевод и чтецы'}</span>`; }},
 sunnah:{i:'sun',t:'Сунна-намазы',sub:'sunnah',v:()=>{ const st=sunStat(), set=sunSet(), d=sunToday(); return `<span class="wv">${st.md} из ${st.m} главных сегодня</span><div class="wsun">${PR.map(p=>{ const arr=set[p.id]||[]; const all=arr.length&&arr.every((x,j)=>!x[2]||d[sunKey(p.id,j)]); return arr.some(x=>x[2])?`<i class="${all?'on':''}">${p.ru}</i>`:''; }).join('')}</div>`; }},
 calendar:{i:'star',t:'Исламский календарь',sub:'calendar',v:()=>{ const e=hEvents().list[0]; return `<span class="wv">${e?esc(e.t)+' — '+daysLeft(e.days):'Праздники и дни поста'}</span>`; }},
 month:{i:'clock',t:'Завтра',sub:'month',v:()=>{ const T=today(), n=new Date(Date.UTC(T.y,T.m-1,T.d+1)), t=times(n.getUTCFullYear(),n.getUTCMonth()+1,n.getUTCDate()); return `<span class="wv">Фаджр ${hm(t.fajr)} · Магриб ${hm(t.maghrib)}</span>`; }},
 names:{i:'sparkle',t:'Имя Аллаха на сегодня',sub:'names',v:()=>{ const T=today(), n=ASMA[(T.y*372+T.m*31+T.d)%ASMA.length]; return `<span class="wv">${esc(n[1])}</span>`; }},
 fast:{i:'moon',t:'Пост',sub:'fast',v:()=>{ const fi=fastInfo(); return `<span class="wv">${fi.length?esc(fi.join(' · '))+' — сегодня':'Понедельник, четверг и белые дни'}</span>`; }},
 ramadan:{i:'crescent',t:'Рамадан',sub:'ramadan',v:()=>`<span class="wv">${ramadanInfo().on?'Идёт Рамадан':'Сухур, ифтар, хатм'}</span>`},
 stats:{i:'chart',t:'Статистика',sub:'stats',v:()=>{ let n=0; const P0=pday(); for(let i=0;i<7;i++) n+=doneCount(keyAdd(P0.key,-i)); return `<span class="wv">${n} из 35 намазов за неделю</span>`; }},
 qada:{i:'list',t:'Каза-намазы',sub:'qada',v:()=>{ const q=S.qada||{}; const n=Object.values(q).reduce((a,b)=>a+(+b||0),0); return `<span class="wv">${n?n+' осталось восполнить':'Учёт пропущенных'}</span>`; }},
 ach:{i:'flame',t:'Достижения',sub:'ach',v:()=>`<span class="wv">${ACH.filter(a=>(S.ach||{})[a[0]]).length} из ${ACH.length} открыто</span>`},
 adhan:{i:'bell',t:'Азан и уведомления',sub:'adhan',v:()=>`<span class="wv">${S.notify?'Бот присылает азан':'Голоса азана, напоминания'}</span>`},
 safar:{i:'route',t:'Намаз путника',sub:'safar',v:()=>`<span class="wv">${S.travel?'Режим путника включён':'Сафар по твоему мазхабу'}</span>`},
 mosques:{i:'mosque',t:'Мечети рядом',sub:'mosques',v:()=>`<span class="wv">Карта и маршрут</span>`}
};
function widgetsHTML(){ const w=(S.ui.w||[]).filter(k=>WIDGETS[k]);
  return w.map(k=>{ const W=WIDGETS[k]; let v=''; try{ v=W.v(); }catch(e){ v=''; } return `<button class="card wcard tap ${k==='timeline'?'wtl':''}" ${k==='ayah'?`data-a="qOpen" data-v="${ayahDayKey()}"`:`data-a="push" data-v="${W.sub}"`} data-w="${k}"><span class="ico">${ic(W.i,20)}</span><div class="col" style="flex:1;gap:2px;min-width:0"><span class="wt">${W.t}</span>${v}</div><span class="chev">${ic('chev',16)}</span></button>`; }).join('')
   +`<button class="wadd tap" id="wAddBtn" data-a="wSheet"><span>${ic('plus',18,2.4)}</span>Добавить на главную</button>`; }
let wDirty=false;
function wSheet(){ sheet(`<h2 class="h1" style="margin-bottom:4px">Главная — под себя</h2><p class="muted" style="font-size:14px;margin:0 0 14px">Выбери, что показывать на главной. Всё остальное всегда есть в меню.</p>
  <div class="list" id="wlist">${Object.entries(WIDGETS).map(([k,W])=>`<button class="li" data-a="wTog" data-v="${k}"><span class="ico">${ic(W.i,18)}</span><span class="t">${W.t}</span><span class="switch im ${S.ui.w.includes(k)?'on':''}"></span></button>`).join('')}</div>
  <button class="btn gold" data-a="closeSheet" style="margin-top:14px">Готово</button>`); }

/* ---------- подсказки при первом входе ---------- */
const TOUR=[
 ['.menub','Все разделы — здесь','Календарь, пост, сунна-намазы, мечети, статистика и настройки.'],
 ['.tr','Отмечай намазы','Нажми на кружок, когда помолился. Пять из пяти — и растёт серия дней.'],
 ['[data-a="city"]','Твой город','Нажми, чтобы сменить место или включить точный GPS. Время считается для твоих координат.'],
 ['#wAddBtn','Собери главную','Через «+» добавь календарь, сунна-намазы, расписание на завтра и другое.'],
 ['#tabs','Внизу — главное','Азкары, тасбих, сборы и профиль — в одно касание.']];
let tourI=-1;
function maybeTour(){ if(S.tourDone||tourI>=0||tab!=='home'||stack.length) return; if(S.seenV!==APPV) return; if(CONFIG.beta&&!(S.betaOK&&S.betaOK.v===CONFIG.docsV)) return; if(!S.onboarded) return;
  if(document.getElementById('sheet').classList.contains('open')||document.getElementById('drawer').classList.contains('open')) return; tourStart(); }
function tourStart(){ closeDrawer(); if(tab!=='home'||stack.length){ go_t('home'); } window.scrollTo(0,0); tourI=0; const o=document.createElement('div'); o.id='tour'; o.innerHTML='<div class="spot"></div><div class="tip" role="dialog" aria-live="polite"></div>'; document.body.appendChild(o);
  o.addEventListener('click',e=>{ e.preventDefault(); e.stopPropagation(); if(e.target.closest('.skip')){ tourEnd(); return; } tourNext(); }); setTimeout(tourShow,60); }
function tourShow(){ const o=document.getElementById('tour'); if(!o) return; if(document.getElementById('sheet').classList.contains('open')){ o.remove(); tourI=-1; return; } const st=TOUR[tourI]; let el=document.querySelector(st[0]); if(!el){ tourNext(); return; }
  const r0=el.getBoundingClientRect(); if(r0.top<60||r0.bottom>innerHeight-90){ if(st[0]!=='#tabs') window.scrollTo({top:scrollY+r0.top-innerHeight*.3,behavior:'smooth'}); }
  setTimeout(()=>{ const r=el.getBoundingClientRect(), pad=8, sp=o.querySelector('.spot'), tip=o.querySelector('.tip');
    sp.style.width=(r.width+pad*2)+'px'; sp.style.height=(r.height+pad*2)+'px'; sp.style.transform=`translate(${r.left-pad}px,${r.top-pad}px)`;
    tip.innerHTML=`<b>${st[1]}</b><p>${st[2]}</p><div class="tf"><div class="dots">${TOUR.map((_,i)=>`<i class="${i===tourI?'on':''}"></i>`).join('')}</div><button class="skip">Пропустить</button><button class="nx">${tourI===TOUR.length-1?'Понятно':'Далее'}</button></div>`;
    const below=r.bottom+pad+14, th=tip.offsetHeight||170; tip.style.top=(below+th<innerHeight-10?below:Math.max(10,r.top-pad-14-th))+'px'; },r0.top<60||r0.bottom>innerHeight-90?380:0); }
function tourNext(){ snd('select'); hap('select'); tourI++; if(tourI>=TOUR.length){ tourEnd(true); return; } tourShow(); }
function tourEnd(done){ const o=document.getElementById('tour'); if(o) o.remove(); tourI=-1; S.tourDone=1; save(); if(done){ snd('done'); hap('ok'); } }

