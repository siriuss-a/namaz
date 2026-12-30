/* ---------- v2.3: сунна-намазы (ратибат) ---------- */
// по классическим книгам мазхабов; перед релизом — сверить с имамом
const SUNNAH={
 hanafi:{fajr:[[2,'до',1]],dhuhr:[[4,'до',1],[2,'после',1]],asr:[[4,'до',0]],maghrib:[[2,'после',1]],isha:[[4,'до',0],[2,'после',1]]},
 shafii:{fajr:[[2,'до',1]],dhuhr:[[2,'до',1],[2,'до',0],[2,'после',1],[2,'после',0]],asr:[[4,'до',0]],maghrib:[[2,'до',0],[2,'после',1]],isha:[[2,'до',0],[2,'после',1]]},
 // маликиты: 2 до Фаджра — «рагиба»; остальные — подтверждённые нафиля, лучше 4 до и после Зухра, 4 до Асра, 6 после Магриба
 maliki:{fajr:[[2,'до',1]],dhuhr:[[4,'до',0],[4,'после',0]],asr:[[4,'до',0]],maghrib:[[6,'после',0]],isha:[[2,'после',0]]},
 // ханбалиты: регулярных сунн 10 ракаатов (хадис Ибн Умара), остальные желательные
 hanbali:{fajr:[[2,'до',1]],dhuhr:[[2,'до',1],[2,'до',0],[2,'после',1]],asr:[[4,'до',0]],maghrib:[[2,'до',0],[2,'после',1]],isha:[[2,'после',1]]}};
const SUN_NOTE={hanafi:'Витр (3 ракаата) — ваджиб, его отметка в каза-намазах.',shafii:'Витр — подтверждённая сунна, от 1 до 11 ракаатов после Иши.',maliki:'У маликитов подтверждённая сунна — витр (1 ракаат после 2 ракаатов «шафъ»). 2 ракаата до Фаджра — «рагиба», выше обычных нафиля.',hanbali:'Регулярных сунн 10 ракаатов. Витр — подтверждённая сунна, от 1 до 11 ракаатов.'};
const sunSet=()=>SUNNAH[mdh()];
const sunKey=(p,j)=>p+'_'+j;
/* каза: строки по мазхабу, шаг без перерисовки, удержание с ускорением */
function qadaRows(){ return [...PR.map(p=>[p.id,p.ru]),...(mdh()==='hanafi'?[['witr','Витр']]:[])]; }
function qCalcDays(){ const y=parseInt((document.getElementById('qY')||{}).value,10)||0, m=parseInt((document.getElementById('qM')||{}).value,10)||0; return Math.round(y*365.25+m*30.44); }
function qadaStep(k,d){ const v=Math.max(0,(S.qada[k]||0)+d); if(v===(S.qada[k]||0)){ hap('warn'); return false; } S.qada[k]=v; const n=document.getElementById('qn-'+k); if(n){ n.textContent=v; n.classList.remove('bump'); void n.offsetWidth; n.classList.add('bump'); }
  const tot=qadaRows().reduce((a,[x])=>a+(S.qada[x]||0),0), t=document.getElementById('qTot'), w=document.getElementById('qTotW'); if(t) t.textContent=tot; if(w) w.textContent=plural(tot,'намаз','намаза','намазов'); hap('light'); snd('tap'); return true; }
const qRep={t:null,used:false};
document.addEventListener('pointerdown',e=>{ const b=e.target.closest('.qc button[data-a="qada"]'); if(!b) return; qRep.used=false; clearTimeout(qRep.t); let n=0;
  const run=()=>{ const step=n<8?1:n<20?5:10; if(!qadaStep(b.dataset.v,step*(+b.dataset.d))){ return; } qRep.used=true; n++; qRep.t=setTimeout(run,n<8?120:n<20?90:70); };
  qRep.t=setTimeout(run,420); const stop=()=>{ clearTimeout(qRep.t); if(qRep.used) save(); removeEventListener('pointerup',stop); removeEventListener('pointercancel',stop); }; addEventListener('pointerup',stop); addEventListener('pointercancel',stop); });
function sunToday(){ const k=pday().key; S.sun=S.sun||{}; return S.sun[k]||{}; }
function sunStat(){ const set=sunSet(), d=sunToday(); let all=0,done=0,m=0,md=0; for(const p in set) set[p].forEach((x,j)=>{ all++; if(d[sunKey(p,j)]) done++; if(x[2]){ m++; if(d[sunKey(p,j)]) md++; } }); return {all,done,m,md}; }
SUB.sunnah=function(){ const set=sunSet(), d=sunToday(), st=sunStat();
  return topBar('Сунна-намазы','ратибат — до и после фарда')+`
  <div class="card hadith" style="margin-bottom:12px"><span class="q">“</span><p>Кто совершит двенадцать ракаатов в день и ночь, тому будет построен дом в Раю</p><span class="src">Хадис Умм Хабибы · Муслим, 728</span></div>
  <div class="card" style="margin-bottom:12px"><div class="between" style="margin-bottom:10px"><b>Сегодня</b><span class="muted" style="font-size:13px">${st.md} из ${st.m} главных${st.all>st.m?' · '+(st.done-st.md)+' из '+(st.all-st.m)+' желательных':''}</span></div><div class="bar"><i style="width:${Math.round(st.md/Math.max(1,st.m)*100)}%"></i></div></div>
  <div class="card" style="padding:6px 14px">${PR.map(p=>{ const arr=set[p.id]||[]; const bef=arr.map((x,j)=>[x,j]).filter(([x])=>x[1]==='до'), aft=arr.map((x,j)=>[x,j]).filter(([x])=>x[1]==='после');
    const btn=([x,j])=>`<button class="snb ${x[2]?'':'opt'} ${d[sunKey(p.id,j)]?'on':''}" data-a="sunTog" data-v="${sunKey(p.id,j)}" aria-pressed="${!!d[sunKey(p.id,j)]}" aria-label="${p.ru}: ${x[0]} ракаата ${x[1]}">${d[sunKey(p.id,j)]?ic('check',14,2.8):''}${x[0]} ${x[1]}</button>`;
    return `<div class="snr"><div class="nm">${p.ru}${arr.length?'':'<span>нет ратибат</span>'}</div><div class="snbs">${bef.map(btn).join('')}${aft.map(btn).join('')}</div></div>`; }).join('')}</div>
  <p class="muted" style="font-size:12px;margin:12px 4px 0;line-height:1.5">Сплошная рамка — главная сунна (муаккада), пунктир — желательная. Показан ${MADH[mdh()].a} мазхаб. ${SUN_NOTE[mdh()]} Мазхаб меняется в настройках. Если в твоей мечети учат иначе — следуй своему имаму.</p>`; };

/* ---------- Коран: текст мусхафа (KFGQPC Hafs), таджвид, перевод Кулиева, тафсир ас-Саади, чтецы ---------- */
const QREC=[['Alafasy_128kbps','Мишари аль-Афаси'],['Husary_Muallim_128kbps','аль-Хусари · обучающее'],['Minshawy_Murattal_128kbps','аль-Минщави'],['Abdul_Basit_Murattal_192kbps','Абдул-Басит']];
const TJR={ // код: [название, термин, цвет-ключ, объяснение]
 w:['Соединительная хамза','хамзат-уль-васль','mute','Хамза в начале слова, которая читается только если с неё начинают. При слитном чтении её пропускают и сразу переходят к следующей букве.'],
 l:['Солнечная «лям»','лям шамсия','mute','В «аль-» перед «солнечной» буквой лям не читается, а следующая буква произносится удвоенно: «аш-шамс», а не «аль-шамс».'],
 s:['Непроизносимая буква','','mute','Буква пишется, но не читается — например, алиф после вав во множественном числе.'],
 m:['Естественное удлинение','мадд табии','mad','Долгая гласная после буквы с подходящим огласовочным знаком тянется на 2 счёта (хараката).'],
 p:['Допустимое удлинение','мадд джаиз (мунфасыль)','mad2','Долгая гласная в конце слова, а следующее слово начинается с хамзы. Тянут на 2, 4 или 5 счётов — как учил твой учитель, но одинаково по всей суре.'],
 o:['Обязательное удлинение','мадд ваджиб (муттасыль)','mad3','После долгой гласной в том же слове стоит хамза. Тянут на 4–5 счётов.'],
 n:['Необходимое удлинение','мадд лязим','mad4','После долгой гласной стоит сукун или шадда. Тянут на 6 счётов.'],
 g:['Гунна','гунна','gn','Носовой звук на «нун» и «мим» с шаддой. Держи его 2 счёта.'],
 f:['Скрытое произнесение','ихфа','ikh','«Нун» с сукуном или танвин перед одной из 15 букв: звук «н» не произносят ясно, а скрывают в нос, с гунной на 2 счёта.'],
 F:['Ихфа губное','ихфа шафави','ikh','«Мим» с сукуном перед буквой «ба»: губы почти смыкаются, звук уходит в нос на 2 счёта.'],
 d:['Слияние с гунной','идгам с гунной','idg','«Нун» с сукуном или танвин перед буквами ي ن م و сливается со следующей буквой, звук идёт в нос.'],
 S:['Губное слияние','идгам шафави','idg','«Мим» с сукуном перед «мим»: две буквы сливаются в одну удвоенную, с гунной.'],
 D:['Слияние без гунны','идгам без гунны','idg2','«Нун» с сукуном или танвин перед ل и ر полностью переходит в следующую букву, без носового звука.'],
 j:['Слияние однородных','идгам мутаджанисайн','idg2','Две буквы с одним местом выхода, но разными свойствами, сливаются: первая переходит во вторую.'],
 q:['Слияние близких','идгам мутакарибайн','idg2','Две близкие по месту выхода буквы сливаются в одну.'],
 i:['Замена на «мим»','икляб','iql','«Нун» с сукуном или танвин перед «ба» читается как «мим», с гунной на 2 счёта.'],
 k:['Отскок','калькаля','qlq','Буквы ق ط ب ج د с сукуном произносят с лёгким «отскоком», чтобы звук не пропал.']};
const TJ_ORDER=['m','p','o','n','g','f','F','d','S','D','j','q','i','k','w','l','s'];
let QI=null, QEX=null, QW={n:0,a:1,b:0}, qIO=null; const QC={}; let qN=1, qJump=0, qFontOn=false;
const AR_D=n=>String(n).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
const pad3=n=>String(n).padStart(3,'0');
// дополняем настройки на месте: новый объект на каждый вызов «отрывал» ранее взятые ссылки
const fillDef=(o,d)=>{ for(const k in d) if(o[k]===undefined) o[k]=d[k]; return o; };
function qS(){ S.q=fillDef(S.q||{},{rec:'Alafasy_128kbps',tj:false,tr:true,fs:28,mode:'ayat',last:null}); S.qBm=S.qBm||[]; return S.q; }
function qFont(){ if(qFontOn) return; qFontOn=true; const st=document.createElement('style'); st.textContent=`@font-face{font-family:'Hafs';src:url('${GHS}quran/hafs.woff2') format('woff2');font-display:swap}`; document.head.appendChild(st); }
function qGet(path){ return fetch(GHS+'quran/'+path).then(r=>{ if(!r.ok) throw 0; return r.json(); }); }
// Только по запросу читателя. Данные API не попадают в офлайн-хранилище.
async function qRemote(path){
  const ctl=new AbortController(), timer=setTimeout(()=>ctl.abort(),15000);
  try{
    const res=await fetch('https://api.quran.com/api/v4/'+path,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:ctl.signal});
    if(!res.ok) throw Error('Quran API');
    return await res.json();
  }finally{clearTimeout(timer);}
}
const qClasses={ham_wasl:'w',laam_shamsiyah:'l',slnt:'s',madda_normal:'m',madda_permissible:'p',madda_obligatory:'o',madda_necessary:'n',ghunnah:'g',ikhafa:'f',ikhafa_shafawi:'F',idgham_ghunnah:'d',idgham_shafawi:'S',idgham_wo_ghunnah:'D',idgham_mutajanisayn:'j',idgham_mutaqaribayn:'q',iqlab:'i',qalaqah:'k'};
function qColored(v,n,i){
  const raw=v.text_uthmani_tajweed.trim(), end='<span class=end>'+AR_D(i)+'</span>';
  if(v.verse_key!==n+':'+i||!raw.endsWith(end)) throw Error('Verse key');
  let depth=0, html='';
  for(const part of raw.slice(0,-end.length).trim().split(/(<[^>]*>)/)){
    const tag=part.match(/^<tajweed class=([a-z_]+)>$/);
    if(tag&&Object.prototype.hasOwnProperty.call(qClasses,tag[1])){depth++; html+='<i class=t'+qClasses[tag[1]]+'>';}
    else if(part==='</tajweed>'&&depth){depth--; html+='</i>';}
    else if(/[^\u0600-\u06ff\u200c\u200d\s]/.test(part)) throw Error('Verse markup');
    else html+=esc(part);
  }
  if(depth||!/[ء-ي]/.test(html)) throw Error('Incomplete verse');
  return html;
}
let qLive=null;
function qText(n,i){
  return qS().tj&&qLive?.n===n&&qLive.rows ? qLive.rows[i-1] : esc(QC[n].a[i-1][0]);
}
function qStatus(){
  if(qLive?.rows) return '';
  return qLive?.failed?'Цвета не загрузились. <button data-a="qRetryColors">Повторить</button>':'Загружаем цвета таджвида…';
}
async function qFetchColors(n,job){
  const count=QC[n].a.length;
  function checked(verses){
    if(!Array.isArray(verses)||verses.length!==count) throw Error('Verse count');
    return verses.map((v,j)=>qColored(v,n,j+1));
  }
  try{
    const data=await qRemote('quran/verses/uthmani_tajweed?chapter_number='+n);
    return checked(data.verses);
  }catch(error){
    if(job!==qLive||!qS().tj||navigator.onLine===false) throw error;
    // Тот же источник, постраничный запрос. Проверяем номера до показа текста.
    const all=[];
    for(let page=1;all.length<count;page++){
      if(job!==qLive||!qS().tj) throw error;
      const data=await qRemote('verses/by_chapter/'+n+'?fields=text_uthmani_tajweed&per_page=50&page='+page);
      if(!data.verses?.length||data.pagination?.current_page!==page||data.pagination.total_records!==count) throw error;
      all.push(...data.verses);
    }
    return checked(all);
  }
}
function qRequest(n){
  if(qLive?.n===n) return;
  const job=qLive={n};
  qFetchColors(n,job).then(rows=>{
    if(job!==qLive) return;
    job.rows=rows;
    setTimeout(()=>{if(qLive===job){qLive=null;if(qN===n&&document.getElementById("qStatus")&&qS().tj)qRequest(n);}job.rows=null;},1800000);
  }).catch(()=>{job.failed=true;}).finally(()=>{
    const msg=document.getElementById('qStatus');
    if(job!==qLive||!msg||qN!==n||!qS().tj) return;
    msg.innerHTML=qStatus();
    if(job.rows){
      const anchor=document.getElementById('ay-'+qTopAyah()), before=anchor?.getBoundingClientRect().top;
      document.querySelectorAll('#qBody [data-verse]').forEach(el=>{el.innerHTML=qText(n,+el.dataset.verse);});
      if(anchor&&scrollY>0) window.scrollBy(0,anchor.getBoundingClientRect().top-before);
    }
  });
}
function qIndex(){ if(QI) return Promise.resolve(QI); return Promise.all([qGet('index.json'),qGet('tj.json?v=3').catch(()=>({}))]).then(([a,b])=>{ QI=a; QEX=b; return QI; }); }
function qSura(n){ if(QC[n]) return Promise.resolve(QC[n]); const file=n+'.json';
  // Старые кэши читаем без встроенной цветовой разметки.
  const source=qGet(file+'?v=3').catch(()=>qGet(file));
  return source.then(d=>{
    for(const row of d.a) row[1]=null;
    if(+n===18) d.a[6][2]=d.a[6][2].replace('ивыявить','и выявить');
    return QC[n]=d;
  }); }
function qLoadAndRender(p,view){ p.then(()=>{ if((stack.length?stack[stack.length-1]:tab)===view) render(); }).catch(()=>{ const el=document.getElementById('qload'); if(el) el.innerHTML=`<span class="muted">Не удалось загрузить. Проверь интернет.</span><button class="btn ghost" data-a="qRetry" style="margin-top:12px;height:42px">Повторить</button>`; }); }
const qSkel=()=>`<div class="card col" id="qload" style="align-items:center;padding:34px 20px;gap:10px"><span class="qspin"></span><span class="muted" style="font-size:13px">Загружаю…</span></div>`;

SUB.quran=function(){ qFont(); qS(); if(!QI){ qLoadAndRender(qIndex(),'quran'); return topBar('Коран','перевод смыслов — Э. Кулиев')+qSkel(); }
  const L=S.q.last, bm=S.qBm;
  return topBar('Коран','перевод смыслов — Э. Кулиев')+`
  ${L?`<button class="card qcont tap" data-a="qOpen" data-v="${L.n}:${L.a}"><span class="qcn">${ic('book',22)}</span><div class="col" style="flex:1;min-width:0;text-align:left"><span class="muted" style="font-size:12px">Продолжить чтение</span><b style="font-size:16px">${esc(QI[L.n-1][0])}, аят ${L.a}</b></div><span class="qar" style="font-size:24px">${QI[L.n-1][1]}</span></button>`:''}
  <div class="grid2" style="margin:0 0 12px"><button class="btn ghost" data-a="push" data-v="tajweed" style="height:46px">${ic('sparkle',17)}Таджвид</button><button class="btn ghost" data-a="push" data-v="abc" style="height:46px"><span class="qar" style="font-size:20px;line-height:1">أ ب</span>Алфавит</button></div>
  ${bm.length?`<div class="h2">Закладки</div><div class="chips" style="margin-bottom:6px">${bm.slice(-12).reverse().map(k=>{ const [n,a]=k.split(':'); return `<button class="chip" data-a="qOpen" data-v="${k}">${esc(QI[n-1][0])} ${a}</button>`; }).join('')}</div>`:''}
  <div class="qsearch">${ic('search',18)}<input id="qFind" type="search" placeholder="Сура: название или номер" autocomplete="off" enterkeyhint="search"></div>
  <div class="list qlist" id="qList">${QI.map((s,i)=>`<button class="li qli" data-a="qOpen" data-v="${i+1}" data-f="${esc((i+1)+' '+s[0]+' '+s[2]).toLowerCase()}"><span class="qno">${i+1}</span><div class="col" style="flex:1;min-width:0"><span class="t">${esc(s[0])}</span><span class="s">${esc(s[2])} · ${s[3]} ${plural(s[3],'аят','аята','аятов')}</span></div><span class="qar">${s[1]}</span></button>`).join('')}</div>`; };

SUB.sura=function(){ qFont(); const q=qS(), n=qN; if(!QI||!QC[n]){ qLoadAndRender(Promise.all([qIndex(),qSura(n)]),'sura'); return topBar(QI?esc(QI[n-1][0]):'Сура','')+qSkel(); }
  const s=QI[n-1], d=QC[n].a, tj=q.tj, mode=q.mode;
  const bis=s[6]?`<div class="qbis qar">بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ</div>`:'';
  if(tj) qRequest(n);
  // окно аятов: рисуем ~30 вокруг нужного, остальное подгружаем при прокрутке (на слабых телефонах сура аль-Бакара рисовалась 3,6 с)
  const cnt=d.length, st=Math.max(1,(qJump||1)-3), en=Math.min(cnt,st+29); QW={n,a:st,b:en};
  let body;
  if(mode==='mushaf') body=`<div class="card qmus" id="qBody" dir="rtl" lang="ar" style="--qfs:${q.fs}px">${st>1?'':bis}${qChunk(n,st,en)}</div>`;
  else body=`<div id="qBody">${st>1?'':bis}${qChunk(n,st,en)}</div>`;
  body=(st>1?`<button class="qmore" id="qTop" data-a="qMoreUp">${ic('chev',14,2)}Аяты 1–${st-1}</button>`:'')+body+(en<cnt?`<div class="qsent" id="qBot"><span class="qspin"></span></div>`:'');
  return topBar(esc(s[0]),`${esc(s[2])} · ${s[3]} ${plural(s[3],'аят','аята','аятов')}`)+`
  <div class="qtools"><span class="mseg qmode" data-i="${mode==='mushaf'?1:0}"><button data-a="qMode" data-v="ayat" class="${mode!=='mushaf'?'on':''}">Аяты</button><button data-a="qMode" data-v="mushaf" class="${mode==='mushaf'?'on':''}">Мусхаф</button><i></i></span>
   <button class="qtg ${tj?'on':''}" data-a="qTj" aria-pressed="${tj}">Таджвид</button>${mode!=='mushaf'?`<button class="qtg ${q.tr?'on':''}" data-a="qTr" aria-pressed="${q.tr}">Перевод</button>`:''}
   <span style="flex:1"></span><button class="qtg qfs" data-a="qFs" aria-label="Размер текста">Aa</button>
  ${tj?`<div class="muted" role="status" id="qStatus">${qStatus()}</div><div class="qleg" role="group" aria-label="Правила таджвида">${TJ_ORDER.map(k=>`<button class="qlg" data-a="qRule" data-v="${k}"><i class="qc-${TJR[k][2]}"></i>${TJR[k][0]}</button>`).join('')}</div>`:''}
  </div>
  <button class="card qplayall tap" data-a="qPlay" data-v="1" data-c="1">${ic('play',18)}<span>Слушать суру · ${esc((QREC.find(r=>r[0]===q.rec)||QREC[0])[1])}</span><span style="flex:1"></span><span class="qrp" id="qRepB" data-a="qRepSet">${(q.rep||1)>1?'повтор ×'+q.rep:'без повтора'}</span><span class="muted" data-a="qRec" style="font-size:12px;text-decoration:underline">чтец</span></button>
  ${body}
  <div class="qnav">${n>1?`<button class="btn ghost" data-a="qOpen" data-v="${n-1}">${ic('chev',16,2)}${esc(QI[n-2][0])}</button>`:'<span></span>'}${n<114?`<button class="btn ghost" data-a="qOpen" data-v="${n+1}">${esc(QI[n][0])}<span style="transform:scaleX(-1);display:flex">${ic('chev',16,2)}</span></button>`:''}</div>
  <p class="muted" style="font-size:11px;margin:14px 4px 0;line-height:1.5">Текст — мусхаф Комплекса короля Фахда (шрифт Uthmanic Hafs). Перевод смыслов — Эльмир Кулиев. Перевод не заменяет арабский текст.</p>`; };

SUB.tajweed=function(){ qFont(); if(!QEX){ qLoadAndRender(qIndex(),'tajweed'); return topBar('Таджвид','правила чтения Корана')+qSkel(); }
  return topBar('Таджвид','правила чтения Корана')+`
  <div class="card" style="margin-bottom:12px;line-height:1.55;font-size:14px">Таджвид — правила, как правильно произносить Коран. В режиме «Таджвид» буквы раскрашены: цвет подсказывает, какое правило здесь работает. Счёт (харакат) — это время одной огласовки, примерно как согнуть палец.</div>
  <div class="stack">${TJ_ORDER.map(k=>{ const r=TJR[k], e=QEX[k]; return `<div class="card qrule"><div class="row" style="gap:10px;align-items:center"><i class="qdot qc-${r[2]}"></i><div class="col" style="flex:1;min-width:0"><b>${r[0]}</b>${r[1]?`<span class="muted" style="font-size:12px">${r[1]}</span>`:''}</div></div><p style="margin:8px 0 0;font-size:14px;line-height:1.5">${r[3]}</p>${e?`<button class="qex" data-a="qOpen" data-v="${e[1]}"><span>Открыть пример</span><span class="muted" style="font-size:12px">${e[1].replace(':',', аят ')}</span></button>`:''}</div>`; }).join('')}</div>
  <p class="muted" style="font-size:12px;margin:14px 4px 0;line-height:1.5">Это краткая памятка. Таджвид лучше всего учить с учителем: правила в разных чтениях передают одинаково, но длину удлинений учитель уточнит.</p>`; };

/* ---------- алфавит ---------- */
const ABC=[['ا','Алиф','а / долгое «а»','Опора для гласной. С огласовкой — звук «а», без неё удлиняет «а».','джауф (полость рта)',0],['ب','Ба','б','Обычное «б».','губы',1],['ت','Та','т','Мягкое «т»: кончик языка у основания верхних зубов.','кончик языка',1],['ث','Са','с межзубное','Как английское th в слове think: кончик языка между зубами.','кончик языка и края зубов',1],['ج','Джим','дж','Слитное «дж», середина языка к нёбу.','середина языка',1],['ح','Ха','х гортанное','Глухой выдох из середины горла, без хрипа — как будто дышишь на стекло.','середина горла',1],['خ','Хо','х','Твёрдое «х» с хрипотцой из верхней части горла.','верх горла',1],['د','Даль','д','Обычное «д».','кончик языка',0],['ذ','Заль','з межзубное','Как английское th в слове this: кончик языка между зубами, звонко.','кончик языка и края зубов',0],['ر','Ра','р','Одно чёткое касание языком, без долгой раскатки.','кончик языка',0],['ز','Зай','з','Обычное «з».','кончик языка',0],['س','Син','с','Обычное «с».','кончик языка',1],['ش','Шин','ш','Обычное «ш».','середина языка',1],['ص','Сад','с твёрдое','Твёрдое, «толстое» с: корень языка приподнят.','кончик языка',1],['ض','Дад','д твёрдое','Особый звук арабского: края языка прижаты к коренным зубам, звук твёрдый.','боковые края языка',1],['ط','То','т твёрдое','Твёрдое, «толстое» т.','кончик языка',1],['ظ','За','з твёрдое межзубное','Твёрдый звонкий межзубный звук.','кончик языка и края зубов',1],['ع','Айн','гортанный звонкий','Звонкий звук из середины горла — горло слегка сжимается.','середина горла',1],['غ','Гайн','г грассирующее','Похоже на картавое французское r, из верхней части горла.','верх горла',1],['ف','Фа','ф','Нижняя губа касается верхних зубов.','губа и зубы',1],['ق','Каф','к глубокое','Глубокое «к»: корень языка у мягкого нёба.','корень языка',1],['ك','Кяф','к','Обычное мягкое «к».','задняя часть языка',1],['ل','Лям','л','Обычное «л».','края языка',1],['م','Мим','м','Обычное «м».','губы',1],['ن','Нун','н','Обычное «н».','кончик языка',1],['ه','Ха','h лёгкое','Лёгкий выдох из нижней части горла, как английское h.','низ горла',1],['و','Вав','в губное / долгое «у»','Губы округлены, как английское w. Без огласовки удлиняет «у».','губы',0],['ي','Йа','й / долгое «и»','Как «й». Без огласовки удлиняет «и».','середина языка',1],['ء','Хамза','гортанная пауза','Короткая смычка горла — как пауза в «не-а».','низ горла',-1],['لا','Лям-алиф','ля','Сочетание «лям» и «алиф» пишется особой связкой.','',-1]];
const ABC_RULES=[['Фатха','بَ','ба','Чёрточка над буквой — звук «а».'],['Кясра','بِ','би','Чёрточка под буквой — звук «и».'],['Дамма','بُ','бу','Запятая над буквой — звук «у».'],['Сукун','بْ','б','Кружок — буква без гласной.'],['Шадда','بّ','бб','Знак удвоения: букву произносят дважды.'],['Танвин','بٌ بٍ بً','бун бин бан','Двойная огласовка в конце слова добавляет «н».'],['Долгие гласные','بَا بِي بُو','ба̄ бӣ бӯ','Алиф, вав и йа тянут гласную на 2 счёта.']];
const abcForms=(l,c)=>{ const z='‍'; return c===1?[l,l+z,z+l+z,z+l]:c===0?[l,null,null,z+l]:[l,null,null,null]; };
SUB.abc=function(){ qFont();
  return topBar('Арабский алфавит','буквы, произношение и чтение')+`
  <div class="abcg">${ABC.map((x,i)=>`<button class="abcc tap" data-a="abcOpen" data-v="${i}"><span class="qar">${x[0]}</span><small>${x[1]}</small></button>`).join('')}</div>
  <div class="h2">Огласовки и знаки</div>
  <div class="list">${ABC_RULES.map(r=>`<div class="li" style="gap:12px"><span class="qar abcr">${r[1]}</span><div class="col" style="flex:1;min-width:0"><span class="t">${r[0]} · <span class="gold">${r[2]}</span></span><span class="s" style="white-space:normal">${r[3]}</span></div></div>`).join('')}</div>
  <p class="muted" style="font-size:12px;margin:14px 4px 0;line-height:1.5">Нажми на букву: формы написания, как произносить и озвучка. Арабский читают справа налево. Большинство букв соединяются с соседними, а ا د ذ ر ز و — только с предыдущей.</p>`; };
let abcAudio=null;
function abcPlay(i){ try{ if(!abcAudio) abcAudio=new Audio(); abcAudio.pause(); abcAudio.src=GHS+'abc/'+String(i+1).padStart(2,'0')+'.mp3'; abcAudio.currentTime=0; abcAudio.play().catch(()=>{}); }catch(e){} const b=document.getElementById('abcPl'); if(b){ b.classList.remove('pl'); void b.offsetWidth; b.classList.add('pl'); } }
function abcSheet(i){ const x=ABC[i], f=abcForms(x[0],x[5]);
  sheet(`<div class="abcs"><div class="abcbig qar">${x[0]}</div><h2 class="h1" style="margin:2px 0 2px;text-align:center">${x[1]}</h2><p class="gold" style="text-align:center;margin:0 0 12px;font-weight:700">${x[2]}</p>
   <button class="btn gold" id="abcPl" data-a="abcPlay" data-v="${i}" style="margin-bottom:14px">${ic('play',18)}Послушать</button>
   ${x[5]>=0?`<div class="abcf">${[['отдельно',f[0]],['в начале',f[1]],['в середине',f[2]],['в конце',f[3]]].map(([t,v])=>`<div class="col"><span class="qar">${v||'—'}</span><small>${t}</small></div>`).join('')}</div>`:''}
   <p style="font-size:14px;line-height:1.55;margin:14px 0 4px">${x[3]}</p>${x[4]?`<p class="muted" style="font-size:13px;margin:0">Место выхода: ${x[4]}</p>`:''}
   <div class="row" style="gap:10px;margin-top:16px">${i>0?`<button class="btn ghost" data-a="abcOpen" data-v="${i-1}" style="height:44px">${ABC[i-1][1]}</button>`:''}${i<ABC.length-1?`<button class="btn ghost" data-a="abcOpen" data-v="${i+1}" style="height:44px">${ABC[i+1][1]}</button>`:''}</div></div>`);
  setTimeout(()=>abcPlay(i),260); }

/* ---------- плеер аятов ---------- */
const QP={a:null,n:0,i:0,cont:false,on:false};
function qpUrl(n,i){ return `https://everyayah.com/data/${qS().rec}/${pad3(n)}${pad3(i)}.mp3`; }
function qpMark(){ document.querySelectorAll('.qay.playing,.qma.playing').forEach(e=>e.classList.remove('playing')); if(!QP.on||stack[stack.length-1]!=='sura'||qN!==QP.n) return; qEnsure(QP.i); const el=document.getElementById('ay-'+QP.i); if(el){ el.classList.add('playing'); const r=el.getBoundingClientRect(); if(r.top<80||r.bottom>innerHeight-150) el.scrollIntoView({block:'center',behavior:RM()?'auto':'smooth'}); } }
function qpBar(){ let b=document.getElementById('qpl'); if(!QP.on){ if(b){ b.classList.remove('show'); } return; } if(!b){ b=document.createElement('div'); b.id='qpl'; document.body.appendChild(b); }
  const s=QI&&QI[QP.n-1]; b.innerHTML=`<button class="qpb" data-a="qpToggle" aria-label="${QP.a&&!QP.a.paused?'Пауза':'Продолжить'}">${ic(QP.a&&!QP.a.paused?'pause':'play',20)}</button><button class="col qpt" data-a="qOpen" data-v="${QP.n}:${QP.i}"><b>${s?esc(s[0]):''} · аят ${QP.i}</b><small>${esc((QREC.find(r=>r[0]===qS().rec)||QREC[0])[1])}</small></button><button class="qpb" data-a="qpStop" aria-label="Остановить">${ic('stop',18)}</button>`;
  requestAnimationFrame(()=>b.classList.add('show')); }
function qpPlay(n,i,cont){ if(!QP.a){ QP.a=new Audio(); QP.a.preload='auto'; QP.a.addEventListener('ended',()=>{ if((QP.rep||1)>1&&(QP.r||1)<QP.rep){ QP.r=(QP.r||1)+1; QP.a.currentTime=0; QP.a.play().catch(()=>{}); return; } const cnt=QI?QI[QP.n-1][3]:0; if(QP.cont&&QP.i<cnt){ qpPlay(QP.n,QP.i+1,true); } else { QP.on=false; qpMark(); qpBar(); } }); QP.a.addEventListener('pause',qpBar); QP.a.addEventListener('play',qpBar); QP.a.addEventListener('error',()=>{ toast('Не удалось загрузить аудио'); QP.on=false; qpMark(); qpBar(); }); }
  Object.assign(QP,{n,i,cont,on:true,r:1,rep:qS().rep||1}); QP.a.src=qpUrl(n,i); QP.a.play().catch(()=>{}); qpMark(); qpBar();
  const nx=QI&&i<QI[n-1][3]?qpUrl(n,i+1):null; if(nx&&cont){ try{ const l=document.createElement('link'); l.rel='prefetch'; l.href=nx; l.as='audio'; document.head.appendChild(l); setTimeout(()=>l.remove(),15000); }catch(e){} } }
function qTafsir(n,i){ sheet(`<h2 class="h1" style="margin-bottom:4px">Тафсир · ${QI?esc(QI[n-1][0]):''}, ${i}</h2><p class="muted" style="font-size:12px;margin:0 0 12px">ас-Саади, перевод Э. Кулиева</p><div id="qTf" class="qtf"><span class="qspin"></span></div>`);
  const el=document.getElementById('qTf'), key=n+':'+i;
  qRemote('tafsirs/170/by_ayah/'+key).then(({tafsir:t})=>{
    if(!el?.isConnected) return;
    if(t?.resource_id!==170||!t.verses?.[key]||typeof t.text!=='string') throw Error('Tafsir key');
    const template=document.createElement('template');
    template.innerHTML=t.text.replace(/<\/(?:p|div)>|<br\s*\/?>/gi,'\n');
    el.style.whiteSpace='pre-line';
    el.textContent=template.content.textContent.trim()||'Для этого аята нет отдельного тафсира.';
  }).catch(()=>{if(el?.isConnected) el.innerHTML='<p class="muted">Не удалось загрузить тафсир.</p><button class="btn ghost" data-a="qTafsir" data-v="'+i+'">Повторить</button>';});
}
function qAyahSheet(n,i){ const a=QC[n]&&QC[n].a[i-1]; if(!a) return; sheet(`<p class="muted" style="font-size:12px;margin:0 0 6px">${esc(QI[n-1][0])}, аят ${i}</p><p class="qar qtj" dir="rtl" style="--qfs:28px;margin:0 0 10px">${qText(n,i)}</p><p style="font-size:15px;line-height:1.55;margin:0 0 16px">${esc(a[2])}</p>
  <div class="grid2"><button class="btn gold" data-a="qPlay" data-v="${i}" style="height:46px">${ic('play',17)}Слушать</button><button class="btn ghost" data-a="qTafsir" data-v="${i}" style="height:46px">${ic('book',17)}Тафсир</button></div>`); }
function qChunk(n,from,to){ const q=qS(), d=QC[n].a, tj=q.tj;
  if(q.mode==='mushaf'){ let pg=from>1?d[from-2][3]:d[0][3], h=`<p class="qar ${tj?'qtj':''}">`; for(let i=from-1;i<to;i++){ const a=d[i]; if(a[3]!==pg){ h+=`</p><div class="qpg" dir="ltr"><span>страница ${a[3]}</span></div><p class="qar ${tj?'qtj':''}">`; pg=a[3]; } h+=`<span class="qma" id="ay-${i+1}" data-a="qAyah" data-v="${i+1}"><span data-verse="${i+1}">${qText(n,i+1)}</span> <span class="qend">${AR_D(i+1)}</span></span> `; } return h+'</p>'; }
  let h=''; for(let i=from-1;i<to;i++){ const a=d[i]; h+=`<div class="qay" id="ay-${i+1}"><div class="qah"><span class="qno">${i+1}</span>${a[5]?'<span class="qsj">сажда</span>':''}<span style="flex:1"></span><button class="qib" data-a="qPlay" data-v="${i+1}" aria-label="Слушать аят ${i+1}">${ic('play',16)}</button><button class="qib" data-a="qTafsir" data-v="${i+1}" aria-label="Тафсир">${ic('book',17)}</button><button class="qib ${S.qBm.includes(n+':'+(i+1))?'on':''}" data-a="qMark" data-v="${i+1}" aria-label="Закладка">${ic('bookmark',17)}</button></div><p class="qar ${tj?'qtj':''}" dir="rtl" lang="ar" style="--qfs:${q.fs}px"><span data-verse="${i+1}">${qText(n,i+1)}</span> <span class="qend">${AR_D(i+1)}</span></p>${q.tr?`<p class="qtr">${esc(a[2])}</p>`:''}</div>`; } return h; }
function qMoreDown(k){ const n=QW.n, d=QC[n]; if(!d||QW.b>=d.a.length) return; const to=Math.min(d.a.length,Math.max(QW.b+40,k||0)), body=document.getElementById('qBody'); if(!body) return; body.insertAdjacentHTML('beforeend',qChunk(n,QW.b+1,to)); QW.b=to; if(to>=d.a.length){ const s=document.getElementById('qBot'); if(s) s.remove(); } }
function qMoreUp(){ const n=QW.n, d=QC[n]; if(!d||QW.a<=1) return; const from=Math.max(1,QW.a-40), body=document.getElementById('qBody'); if(!body) return; const h0=document.documentElement.scrollHeight, y0=scrollY;
  const s=QI[n-1], bis=from===1&&s[6]?`<div class="qbis qar">بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ</div>`:''; body.insertAdjacentHTML('afterbegin',bis+qChunk(n,from,QW.a-1)); QW.a=from;
  window.scrollTo(0,y0+(document.documentElement.scrollHeight-h0)); // iOS не держит позицию сам
  const t=document.getElementById('qTop'); if(t){ if(from<=1) t.remove(); else t.innerHTML=ic('chev',14,2)+'Аяты 1–'+(from-1); } }
function qBindIO(){ if(qIO){ qIO.disconnect(); qIO=null; } const bot=document.getElementById('qBot'); if(!bot||!('IntersectionObserver' in window)) return; qIO=new IntersectionObserver(es=>es.forEach(e=>{ if(e.isIntersecting){ qMoreDown(); const b=document.getElementById('qBot'); if(!b&&qIO){ qIO.disconnect(); qIO=null; } } }),{rootMargin:'1400px 0px'}); qIO.observe(bot); }
function qEnsure(i){ if(QW.n!==qN||!QC[qN]) return; if(i>QW.b) qMoreDown(i+5); else if(i<QW.a){ qJump=i; render(); } }
function qInset(){
  const bar=document.querySelector('#view .qtools');
  return bar?bar.offsetHeight+parseFloat(getComputedStyle(bar).top)+12:96;
}
function qTopAyah(){ const inset=qInset(), els=document.querySelectorAll('#view .qay,#view .qma'); for(const e of els){ if(e.getBoundingClientRect().bottom>inset) return +e.id.slice(3); } return 0; }
function qAfterRender(){ const top=stack[stack.length-1]; if(top!=='sura'&&qIO){ qIO.disconnect(); qIO=null; } if(top==='sura'&&QC[qN]){ qBindIO(); if(qJump){ const el=document.getElementById('ay-'+qJump); qJump=0; if(el){ const inset=qInset();
    const y=el.getBoundingClientRect().top+scrollY-inset; window.scrollTo(0,Math.max(0,y)); el.classList.add('flash'); setTimeout(()=>el.classList.remove('flash'),1400); } } qpMark(); }
  const f=document.getElementById('qFind'); if(f&&!f._on){ f._on=1; f.addEventListener('input',()=>{ const q=f.value.trim().toLowerCase(); document.querySelectorAll('#qList .qli').forEach(b=>{ b.style.display=!q||b.dataset.f.includes(q)?'':'none'; }); }); } }
let qScT=null; addEventListener('scroll',()=>{ if(stack[stack.length-1]!=='sura'||!QC[qN]) return; clearTimeout(qScT); qScT=setTimeout(()=>{ const k=qTopAyah(); if(k){ qS().last={n:qN,a:k}; save(); } },600); },{passive:true});

