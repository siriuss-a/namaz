/* СОБРАНО из папки js/ командой `node tools/build.js` — не правь этот файл вручную, правь js/. */
/* Журнал ошибок. Подключается первым, чтобы поймать и ошибки при запуске.
   Последние 30 ошибок хранятся на устройстве (localStorage, без личных данных: только текст ошибки и место)
   и прикладываются к сообщению «Сообщить об ошибке». Повторы одной ошибки склеиваются со счётчиком. */
const ERRK='namaz_err';
function errLog(e,where){
  let msg=''; try{ msg=String(e&&(e.stack||e.message)||e).replace(/https?:\/\/[^\s)]*\/((?:js\/)?[a-z]+\.js)/g,'$1').slice(0,500); }catch(_){ msg='?'; }
  try{ console.error('[namaz]'+(where?' '+where:''),e); }catch(_){}
  try{ const L=JSON.parse(localStorage.getItem(ERRK)||'[]'), last=L[L.length-1], now=Date.now();
    if(last&&last.m===msg&&last.w===(where||'')){ last.n=(last.n||1)+1; last.t=now; }
    else { let v=''; try{ v=APPV; }catch(_){} L.push({t:now,w:where||'',m:msg,v}); } // APPV ещё не объявлена, если ошибка случилась при запуске
    while(L.length>30) L.shift(); localStorage.setItem(ERRK,JSON.stringify(L)); }catch(_){}
}
function errRecent(n){ try{ return JSON.parse(localStorage.getItem(ERRK)||'[]').slice(-(n||5)); }catch(_){ return []; } }
// коротко для отчёта: «07.12 14:03 ×3 [render] TypeError: …»
function errBrief(n,max){ const p=x=>String(x).padStart(2,'0');
  const s=errRecent(n).map(x=>{ const d=new Date(x.t); return `${p(d.getDate())}.${p(d.getMonth()+1)} ${p(d.getHours())}:${p(d.getMinutes())}${x.n>1?' ×'+x.n:''} [${x.w}] ${x.m.split('\n').slice(0,3).join(' | ')}`; }).join('\n');
  return s.slice(0,max||1500); }
function errClear(){ try{ localStorage.removeItem(ERRK); }catch(_){} }
window.addEventListener('error',ev=>{ if(ev.filename&&!/\/js\/|app\.js|index\.html/.test(ev.filename)) return; errLog(ev.error||ev.message,'uncaught'); });
window.addEventListener('unhandledrejection',ev=>errLog(ev.reason,'promise'));
/* Расчёт времени намаза — чистые функции без интерфейса и состояния.
   Подключается в index.html перед остальными скриптами; в Node — через require (тесты в tests/).
   Алгоритм — PrayTimes (praytimes.org), методы ДУМ РФ/РТ/РД добавлены поверх. */
const METHODS = {
  auto:{ru:'Авто по региону',short:'Авто'},
  RU:{ru:'ДУМ РФ (16° / 15°)',short:'ДУМ РФ',fajr:16,isha:15},
  RT:{ru:'ДУМ РТ (Иша +1,5 ч, Фаджр −2 ч до восхода)',short:'ДУМ РТ',fajrMin:120,ishaMin:90,summer:'RU'},
  MWL:{ru:'Всемирная исламская лига (18° / 17°)',short:'MWL',fajr:18,isha:17},
  KAR:{ru:'Карачи (18° / 18°)',short:'Карачи',fajr:18,isha:18},
  TR:{ru:'Диянет, Турция (18° / 17°)',short:'Диянет',fajr:18,isha:17},
  EG:{ru:'Египет (19,5° / 17,5°)',short:'Египет',fajr:19.5,isha:17.5},
  UQ:{ru:'Умм аль-Кура (18,5° / +90 мин)',short:'Умм аль-Кура',fajr:18.5,ishaMin:90},
  ISNA:{ru:'ISNA (15° / 15°)',short:'ISNA',fajr:15,isha:15},
  RD:{ru:'ДУМ РД, Дагестан (по расписанию мечетей)',short:'ДУМ РД',fajr:16,isha:15,base:'RU',off:{fajr:-8,dhuhr:4,asr:1,maghrib:4,isha:0}}
};
// регион → метод: Татарстан — ДУМ РТ, Дагестан — ДУМ РД, Саудия — Умм аль-Кура, Турция — Диянет, остальное — ДУМ РФ
function inDagestan(lat,lng){ if(lng>48.95||lat<41.2||lat>45.1) return false;
  if(lat>=44) return lng>=45.2; if(lat>=42.9) return lng>=46.55; if(lat>=42.4) return lng>=46.1; if(lat>=41.95) return lng>=46.3;
  if(lng<46.9) return false; return lng<=47.8?lat>=41.3:lat>=41.3+(lng-47.8)*.5; }
function autoMethod(L){ if(L.m) return L.m; const {lat,lng}=L;
  if(inDagestan(lat,lng)) return 'RD';
  if(lat>53.9&&lat<56.7&&lng>47.2&&lng<54.3) return 'RT';
  if(lat>16&&lat<32.5&&lng>34.5&&lng<56) return 'UQ';
  if(lat>35.8&&lat<42.2&&lng>26&&lng<44.8&&!(lng>40&&lat>41)) return 'TR';
  return 'RU'; }

const R=Math.PI/180, ds=d=>Math.sin(d*R), dc=d=>Math.cos(d*R), dt=d=>Math.tan(d*R);
const das=x=>Math.asin(x)/R, dac=x=>Math.acos(x)/R, dat2=(y,x)=>Math.atan2(y,x)/R, dacot=x=>Math.atan(1/x)/R;
const fix=(a,b)=>{a=a-b*Math.floor(a/b);return a<0?a+b:a;};
function julian(y,m,d){ if(m<=2){y-=1;m+=12;} const A=Math.floor(y/100),B=2-A+Math.floor(A/4); return Math.floor(365.25*(y+4716))+Math.floor(30.6001*(m+1))+d+B-1524.5; }
function sunPos(jd){ const D=jd-2451545, g=fix(357.529+.98560028*D,360), q=fix(280.459+.98564736*D,360), L=fix(q+1.915*ds(g)+.020*ds(2*g),360), e=23.439-.00000036*D;
  const RA=fix(dat2(dc(e)*ds(L),dc(L))/15,24); return {decl:das(ds(e)*ds(L)), eqt:q/15-RA}; }
function calcTimes(y,m,d,L0,o){ o=o||{};
  const L=L0.lat>65.5?Object.assign({},L0,{lat:65.5}):L0.lat<-65.5?Object.assign({},L0,{lat:-65.5}):L0, lat=L.lat, lng=L.lng, tz=L.tz, asrF=o.madhab==='hanafi'?2:1;
  let mk=!o.method||o.method==='auto'?autoMethod(L):o.method, M=METHODS[mk]||METHODS.RU;
  // ДУМ РТ летом (май — 7 августа) переходит на угловой расчёт
  if(M.summer&&((m>4&&m<8)||(m===8&&d<8))) M=METHODS[M.summer];
  const jd=julian(y,m,d)-lng/(15*24);
  const mid=t=>fix(12-sunPos(jd+t).eqt,24);
  const ang=(a,t,ccw)=>{ const dec=sunPos(jd+t).decl, noon=mid(t); const tt=dac((-ds(a)-ds(dec)*ds(lat))/(dc(dec)*dc(lat)))/15; return noon+(ccw?-tt:tt); };
  const asr=(f,t)=>{ const dec=sunPos(jd+t).decl; return ang(-dacot(f+dt(Math.abs(lat-dec))),t); };
  let sunrise=ang(.833,6/24,true), dhuhr=mid(12/24), asrT=asr(asrF,13/24), sunset=ang(.833,18/24);
  let fajr=M.fajrMin!=null?sunrise-M.fajrMin/60:ang(M.fajr,5/24,true);
  let isha=M.ishaMin!=null?sunset+M.ishaMin/60:ang(M.isha,18/24);
  // высокие широты: угловое правило — Фаджр и Иша не дальше доли ночи (как у ДУМ РФ летом)
  const night=24-(sunset-sunrise);
  if(M.fajr){ const port=M.fajr/60*night; if(isNaN(fajr)||sunrise-fajr>port) fajr=sunrise-port; }
  if(M.isha){ const port=M.isha/60*night; if(isNaN(isha)||isha-sunset>port) isha=sunset+port; }
  const a=x=>x+tz-lng/15;
  const r={fajr:a(fajr),sunrise:a(sunrise),dhuhr:a(dhuhr)+1/60,asr:a(asrT),maghrib:a(sunset)+1/60,isha:a(isha),sunset:a(sunset),mid:a(sunset+night/2),third:a(sunset+night*2/3)};
  if(M.off) for(const k in M.off) r[k]+=(M.off[k]||0)/60;
  const adj=o.adj||{}; for(const k in adj) r[k]+=(adj[k]||0)/60;
  return r;
}
/* ======================= НАСТРОЙКИ — меняешь только здесь ======================= */
const CONFIG = {
  appName: 'Михраб',
  beta: true,                  // бета-тест: экран условий при входе, оплата отключена
  docsV: '1',
  testersChat: 'https://t.me/+fUTLqknEQLk3ODFi', // чат тестеров для отзывов                  // версия соглашения тестера и согласия
  botAppUrl: 'https://t.me/Namaztreker_bot/app',
  apiUrl: 'https://namaz-treker.netlify.app/api',              // сервер бота (Netlify Functions): азан в Telegram, донат звёздами
  donateUrl: '',               // ссылка для доната создателю картой/СБП (CloudTips, Boosty…) — вставь свою, пусто = скрыто
  stars: [50, 150, 500],       // варианты поддержки звёздами Telegram
  instagram: '',
  // Сборы в Газу: деньги идут напрямую фонду. Когда договоришься с фондом — замени url на прямую ссылку сбора.
  funds: [
    { id: 'zakyat', short: 'Закят', name: 'БФ «Закят» ДУМ РТ', place: 'Казань', tag: 'Фонд муфтията Татарстана',
      about: 'Благотворительный фонд Духовного управления мусульман Татарстана. Собирал помощь жителям Газы и отправлял её вместе с МЧС России. Публикует отчёты.',
      url: 'https://zakyatrt.com' },
    { id: 'nadezhda', short: 'Надежда', name: 'Фонд «Надежда»', place: 'Махачкала', tag: 'Сборы через Tooba',
      about: 'Дагестанский фонд, помогает нуждающимся с 2012 года. Собирал на горячее питание и воду для Газы через платформу Tooba с ежедневными отчётами.',
      url: 'https://tooba.com/ru' }
  ]
};
// Голоса азана: записи из Internet Archive (отмечены как общественное достояние), файлы в папке adhan/
const ADHANS = [
  {id:'makkah',ru:'Мекка, аль-Масджид аль-Харам',sub:'Классический азан Мекки',file:'adhan/makkah.mp3',credit:'Internet Archive, общественное достояние'},
  {id:'aqsa',ru:'Аль-Акса, Иерусалим',sub:'Азан мечети аль-Акса',file:'adhan/aqsa.mp3',credit:'Internet Archive, общественное достояние'},
  {id:'qatami',ru:'Насер аль-Катами',sub:'Мягкий, короткий',file:'adhan/qatami.mp3',credit:'Internet Archive, общественное достояние'},
  {id:'hamathani',ru:'Маджид аль-Хамазани',sub:'Протяжный',file:'adhan/hamathani.mp3',credit:'Internet Archive, общественное достояние'},
  {id:'imadi',ru:'Ахмад аль-Имади',sub:'Чистый и звонкий',file:'adhan/imadi.mp3',credit:'Internet Archive, общественное достояние'},
  {id:'slimane',ru:'Мухтар Хадж Слиман',sub:'Спокойный',file:'adhan/slimane.mp3',credit:'Internet Archive, общественное достояние'}
];
// Для Фаджра — азан Мишари аль-Афаси со словами «ас-саляту хайрун мин ан-наум»
const ADHAN_FAJR = {id:'afasy_fajr',ru:'Мишари аль-Афаси (Фаджр)',file:'adhan/afasy_fajr.mp3'};
const ASMA=[["الرَّحْمَنُ","Ар-Рахман","Милостивый — милость Его объемлет всё в этом мире"],["الرَّحِيمُ","Ар-Рахим","Милосердный — особая милость верующим в Вечной жизни"],["الْمَلِكُ","Аль-Малик","Царь, Властелин всего сущего"],["الْقُدُّوسُ","Аль-Куддус","Святой, Пречистый от всякого недостатка"],["السَّلاَمُ","Ас-Салям","Мир, Дарующий мир и безопасность"],["الْمُؤْمِنُ","Аль-Му'мин","Верный, Дарующий веру и безопасность"],["الْمُهَيْمِنُ","Аль-Мухаймин","Хранитель, Охраняющий и наблюдающий"],["الْعَزِيزُ","Аль-Азиз","Могущественный, Непобедимый"],["الْجَبَّارُ","Аль-Джаббар","Всепокоряющий, Исправляющий"],["الْمُتَكَبِّرُ","Аль-Мутакаббир","Превосходящий, Величественный"],["الْخَالِقُ","Аль-Халик","Творец"],["الْبَارِئُ","Аль-Бари","Создающий из ничего"],["الْمُصَوِّرُ","Аль-Мусаввир","Придающий облик"],["الْغَفَّارُ","Аль-Гаффар","Многопрощающий"],["الْقَهَّارُ","Аль-Каххар","Господствующий над всем"],["الْوَهَّابُ","Аль-Ваххаб","Дарующий без меры"],["الرَّزَّاقُ","Ар-Раззак","Наделяющий уделом"],["الْفَتَّاحُ","Аль-Фаттах","Открывающий двери блага"],["اَلْعَلِيْمُ","Аль-Алим","Всезнающий"],["الْقَابِضُ","Аль-Кабид","Сжимающий удел по Своей мудрости"],["الْبَاسِطُ","Аль-Басит","Расширяющий удел"],["الْخَافِضُ","Аль-Хафид","Принижающий"],["الرَّافِعُ","Ар-Рафи","Возвышающий"],["الْمُعِزُّ","Аль-Муизз","Дарующий честь и силу"],["المُذِلُّ","Аль-Музилль","Лишающий чести"],["السَّمِيعُ","Ас-Сами","Всеслышащий"],["الْبَصِيرُ","Аль-Басир","Всевидящий"],["الْحَكَمُ","Аль-Хакам","Судья"],["الْعَدْلُ","Аль-Адль","Справедливый"],["اللَّطِيفُ","Аль-Латиф","Добрый, Знающий тончайшее"],["الْخَبِيرُ","Аль-Хабир","Ведающий"],["الْحَلِيمُ","Аль-Халим","Выдержанный, Кроткий"],["الْعَظِيمُ","Аль-Азым","Великий"],["الْغَفُورُ","Аль-Гафур","Прощающий"],["الشَّكُورُ","Аш-Шакур","Благодарный, Щедро вознаграждающий"],["الْعَلِيُّ","Аль-Алий","Высочайший"],["الْكَبِيرُ","Аль-Кабир","Большой, Великий"],["الْحَفِيظُ","Аль-Хафиз","Хранитель"],["المُقيِت","Аль-Мукит","Питающий, Дающий силы"],["الْحسِيبُ","Аль-Хасиб","Достаточный, Ведущий счёт"],["الْجَلِيلُ","Аль-Джалиль","Величественный"],["الْكَرِيمُ","Аль-Карим","Щедрый"],["الرَّقِيبُ","Ар-Ракиб","Наблюдающий"],["الْمُجِيبُ","Аль-Муджиб","Отвечающий на мольбы"],["الْوَاسِعُ","Аль-Васи","Всеобъемлющий"],["الْحَكِيمُ","Аль-Хаким","Мудрый"],["الْوَدُودُ","Аль-Вадуд","Любящий"],["الْمَجِيدُ","Аль-Маджид","Славный"],["الْبَاعِثُ","Аль-Баис","Воскрешающий"],["الشَّهِيدُ","Аш-Шахид","Свидетель"],["الْحَقُّ","Аль-Хакк","Истина"],["الْوَكِيلُ","Аль-Вакиль","Попечитель, На Которого уповают"],["الْقَوِيُّ","Аль-Кавий","Сильный"],["الْمَتِينُ","Аль-Матин","Твёрдый, Непоколебимый"],["الْوَلِيُّ","Аль-Валий","Покровитель"],["الْحَمِيدُ","Аль-Хамид","Достохвальный"],["الْمُحْصِي","Аль-Мухси","Ведущий счёт всему"],["الْمُبْدِئُ","Аль-Мубди","Начинающий творение"],["الْمُعِيدُ","Аль-Муид","Возвращающий к жизни"],["الْمُحْيِي","Аль-Мухйи","Оживляющий"],["اَلْمُمِيتُ","Аль-Мумит","Умерщвляющий"],["الْحَيُّ","Аль-Хайй","Живой"],["الْقَيُّومُ","Аль-Кайюм","Вседержитель, Самосущий"],["الْوَاجِدُ","Аль-Ваджид","Находящий, Ни в чём не нуждающийся"],["الْمَاجِدُ","Аль-Маджид","Преславный"],["الْواحِدُ","Аль-Вахид","Единый"],["اَلاَحَدُ","Аль-Ахад","Единственный"],["الصَّمَدُ","Ас-Самад","Вечный, Самодостаточный"],["الْقَادِرُ","Аль-Кадир","Всемогущий"],["الْمُقْتَدِرُ","Аль-Муктадир","Всесильный"],["الْمُقَدِّمُ","Аль-Мукаддим","Выдвигающий вперёд"],["الْمُؤَخِّرُ","Аль-Муаххир","Отодвигающий назад"],["الأوَّلُ","Аль-Авваль","Первый"],["الآخِرُ","Аль-Ахир","Последний"],["الظَّاهِرُ","Аз-Захир","Явный"],["الْبَاطِنُ","Аль-Батын","Скрытый"],["الْوَالِي","Аль-Вали","Правитель"],["الْمُتَعَالِي","Аль-Мутаали","Возвышенный над всем"],["الْبَرُّ","Аль-Барр","Благой, Творящий добро"],["التَّوَابُ","Ат-Тавваб","Принимающий покаяние"],["الْمُنْتَقِمُ","Аль-Мунтакым","Воздающий по справедливости"],["العَفُوُّ","Аль-Афувв","Стирающий грехи"],["الرَّؤُوفُ","Ар-Рауф","Сострадательный"],["مَالِكُ الْمُلْكِ","Маликуль-Мульк","Владыка царства"],["ذُوالْجَلاَلِ وَالإكْرَامِ","Зуль-Джаляли валь-Икрам","Обладатель величия и щедрости"],["الْمُقْسِطُ","Аль-Муксит","Беспристрастный"],["الْجَامِعُ","Аль-Джами","Собирающий"],["الْغَنِيُّ","Аль-Ганий","Богатый, Ни в чём не нуждающийся"],["الْمُغْنِي","Аль-Мугни","Обогащающий"],["اَلْمَانِعُ","Аль-Мани","Удерживающий, Ограждающий"],["الضَّارَّ","Ад-Дарр","Посылающий испытание по Своей мудрости"],["النَّافِعُ","Ан-Нафи","Приносящий пользу"],["النُّورُ","Ан-Нур","Свет"],["الْهَادِي","Аль-Хади","Ведущий прямым путём"],["الْبَدِيعُ","Аль-Бади","Создающий невиданное"],["اَلْبَاقِي","Аль-Баки","Вечный"],["الْوَارِثُ","Аль-Варис","Наследующий всё"],["الرَّشِيدُ","Ар-Рашид","Направляющий к верному"],["الصَّبُورُ","Ас-Сабур","Терпеливый"]];
/* ================================================================================ */

const tg = window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData ? window.Telegram.WebApp : null;
const tgv = v => !!(tg && tg.isVersionAtLeast && tg.isVersionAtLeast(v));
const PR = [ {id:'fajr',ru:'Фаджр',rk:2}, {id:'dhuhr',ru:'Зухр',rk:4}, {id:'asr',ru:'Аср',rk:4}, {id:'maghrib',ru:'Магриб',rk:3}, {id:'isha',ru:'Иша',rk:4} ];
const CITIES = {
  moscow:{ru:'Москва',lat:55.756,lng:37.617,tz:3},
  spb:{ru:'Санкт-Петербург',lat:59.939,lng:30.316,tz:3},
  kazan:{ru:'Казань',lat:55.796,lng:49.106,tz:3,m:'RT'},
  ufa:{ru:'Уфа',lat:54.735,lng:55.958,tz:5},
  makhachkala:{ru:'Махачкала',lat:42.983,lng:47.504,tz:3},
  kaspiysk:{ru:'Каспийск',lat:42.881,lng:47.638,tz:3},
  derbent:{ru:'Дербент',lat:42.058,lng:48.29,tz:3},
  buynaksk:{ru:'Буйнакск',lat:42.82,lng:47.116,tz:3},
  khasavyurt:{ru:'Хасавюрт',lat:43.25,lng:46.587,tz:3},
  kizlyar:{ru:'Кизляр',lat:43.847,lng:46.715,tz:3},
  izberbash:{ru:'Избербаш',lat:42.565,lng:47.871,tz:3},
  kizilyurt:{ru:'Кизилюрт',lat:43.204,lng:46.871,tz:3},
  grozny:{ru:'Грозный',lat:43.318,lng:45.692,tz:3},
  gudermes:{ru:'Гудермес',lat:43.351,lng:46.103,tz:3},
  argun:{ru:'Аргун',lat:43.296,lng:45.873,tz:3},
  shali:{ru:'Шали',lat:43.149,lng:45.901,tz:3},
  urusmartan:{ru:'Урус-Мартан',lat:43.13,lng:45.538,tz:3},
  nazran:{ru:'Назрань',lat:43.227,lng:44.765,tz:3},
  magas:{ru:'Магас',lat:43.17,lng:44.81,tz:3},
  malgobek:{ru:'Малгобек',lat:43.509,lng:44.59,tz:3},
  nalchik:{ru:'Нальчик',lat:43.485,lng:43.607,tz:3},
  baksan:{ru:'Баксан',lat:43.683,lng:43.53,tz:3},
  cherkessk:{ru:'Черкесск',lat:44.226,lng:42.047,tz:3},
  karachaevsk:{ru:'Карачаевск',lat:43.773,lng:41.911,tz:3},
  vladikavkaz:{ru:'Владикавказ',lat:43.025,lng:44.682,tz:3},
  maykop:{ru:'Майкоп',lat:44.609,lng:40.1,tz:3},
  krasnodar:{ru:'Краснодар',lat:45.035,lng:38.975,tz:3},
  sochi:{ru:'Сочи',lat:43.585,lng:39.723,tz:3},
  novorossiysk:{ru:'Новороссийск',lat:44.723,lng:37.769,tz:3},
  anapa:{ru:'Анапа',lat:44.894,lng:37.316,tz:3},
  rostov:{ru:'Ростов-на-Дону',lat:47.222,lng:39.72,tz:3},
  stavropol:{ru:'Ставрополь',lat:45.044,lng:41.969,tz:3},
  pyatigorsk:{ru:'Пятигорск',lat:44.049,lng:43.06,tz:3},
  kislovodsk:{ru:'Кисловодск',lat:43.906,lng:42.716,tz:3},
  volgograd:{ru:'Волгоград',lat:48.708,lng:44.513,tz:3},
  astrakhan:{ru:'Астрахань',lat:46.347,lng:48.033,tz:4},
  elista:{ru:'Элиста',lat:46.308,lng:44.27,tz:3},
  saratov:{ru:'Саратов',lat:51.533,lng:46.034,tz:4},
  samara:{ru:'Самара',lat:53.195,lng:50.101,tz:4},
  tolyatti:{ru:'Тольятти',lat:53.508,lng:49.42,tz:4},
  ulyanovsk:{ru:'Ульяновск',lat:54.314,lng:48.403,tz:4},
  penza:{ru:'Пенза',lat:53.195,lng:45.0,tz:3},
  nnovgorod:{ru:'Нижний Новгород',lat:56.327,lng:44.006,tz:3},
  cheboksary:{ru:'Чебоксары',lat:56.144,lng:47.249,tz:3},
  yoshkarola:{ru:'Йошкар-Ола',lat:56.634,lng:47.9,tz:3},
  izhevsk:{ru:'Ижевск',lat:56.852,lng:53.212,tz:4},
  chelny:{ru:'Набережные Челны',lat:55.743,lng:52.396,tz:3,m:'RT'},
  almetyevsk:{ru:'Альметьевск',lat:54.901,lng:52.297,tz:3,m:'RT'},
  nizhnekamsk:{ru:'Нижнекамск',lat:55.636,lng:51.82,tz:3,m:'RT'},
  bugulma:{ru:'Бугульма',lat:54.536,lng:52.79,tz:3,m:'RT'},
  sterlitamak:{ru:'Стерлитамак',lat:53.63,lng:55.95,tz:5},
  salavat:{ru:'Салават',lat:53.361,lng:55.924,tz:5},
  neftekamsk:{ru:'Нефтекамск',lat:56.088,lng:54.248,tz:5},
  oktyabrsky:{ru:'Октябрьский',lat:54.481,lng:53.471,tz:5},
  orenburg:{ru:'Оренбург',lat:51.768,lng:55.097,tz:5},
  orsk:{ru:'Орск',lat:51.229,lng:58.475,tz:5},
  perm:{ru:'Пермь',lat:58.01,lng:56.25,tz:5},
  ekb:{ru:'Екатеринбург',lat:56.838,lng:60.597,tz:5},
  chelyabinsk:{ru:'Челябинск',lat:55.16,lng:61.402,tz:5},
  magnitogorsk:{ru:'Магнитогорск',lat:53.407,lng:58.98,tz:5},
  tyumen:{ru:'Тюмень',lat:57.153,lng:65.534,tz:5},
  tobolsk:{ru:'Тобольск',lat:58.2,lng:68.25,tz:5},
  surgut:{ru:'Сургут',lat:61.254,lng:73.396,tz:5},
  nizhnevartovsk:{ru:'Нижневартовск',lat:60.94,lng:76.569,tz:5},
  khmao:{ru:'Ханты-Мансийск',lat:61.003,lng:69.019,tz:5},
  noyabrsk:{ru:'Ноябрьск',lat:63.199,lng:75.45,tz:5},
  urengoy:{ru:'Новый Уренгой',lat:66.084,lng:76.68,tz:5},
  kurgan:{ru:'Курган',lat:55.441,lng:65.341,tz:5},
  omsk:{ru:'Омск',lat:54.989,lng:73.368,tz:6},
  novosibirsk:{ru:'Новосибирск',lat:55.03,lng:82.92,tz:7},
  tomsk:{ru:'Томск',lat:56.484,lng:84.948,tz:7},
  barnaul:{ru:'Барнаул',lat:53.348,lng:83.779,tz:7},
  kemerovo:{ru:'Кемерово',lat:55.355,lng:86.087,tz:7},
  novokuznetsk:{ru:'Новокузнецк',lat:53.757,lng:87.136,tz:7},
  krasnoyarsk:{ru:'Красноярск',lat:56.01,lng:92.852,tz:7},
  irkutsk:{ru:'Иркутск',lat:52.287,lng:104.305,tz:8},
  ulanude:{ru:'Улан-Удэ',lat:51.834,lng:107.584,tz:8},
  chita:{ru:'Чита',lat:52.033,lng:113.5,tz:9},
  yakutsk:{ru:'Якутск',lat:62.035,lng:129.675,tz:9},
  khabarovsk:{ru:'Хабаровск',lat:48.48,lng:135.072,tz:10},
  vladivostok:{ru:'Владивосток',lat:43.115,lng:131.886,tz:10},
  magadan:{ru:'Магадан',lat:59.561,lng:150.83,tz:11},
  kamchatka:{ru:'Петропавловск-Камчатский',lat:53.025,lng:158.65,tz:12},
  kaliningrad:{ru:'Калининград',lat:54.71,lng:20.512,tz:2},
  murmansk:{ru:'Мурманск',lat:68.97,lng:33.075,tz:3},
  arkhangelsk:{ru:'Архангельск',lat:64.54,lng:40.543,tz:3},
  yaroslavl:{ru:'Ярославль',lat:57.627,lng:39.893,tz:3},
  tula:{ru:'Тула',lat:54.193,lng:37.618,tz:3},
  voronezh:{ru:'Воронеж',lat:51.672,lng:39.184,tz:3},
  kasimov:{ru:'Касимов',lat:54.938,lng:41.39,tz:3},
  kirov:{ru:'Киров',lat:58.603,lng:49.668,tz:3},
  simferopol:{ru:'Симферополь',lat:44.952,lng:34.102,tz:3},
  sevastopol:{ru:'Севастополь',lat:44.616,lng:33.525,tz:3},
  bakhchisaray:{ru:'Бахчисарай',lat:44.752,lng:33.86,tz:3},
  donetsk:{ru:'Донецк',lat:48.015,lng:37.803,tz:3},
  lugansk:{ru:'Луганск',lat:48.574,lng:39.307,tz:3},
  baku:{ru:'Баку',lat:40.409,lng:49.867,tz:4},
  tbilisi:{ru:'Тбилиси',lat:41.716,lng:44.783,tz:4},
  almaty:{ru:'Алматы',lat:43.238,lng:76.946,tz:5},
  astana:{ru:'Астана',lat:51.169,lng:71.449,tz:5},
  shymkent:{ru:'Шымкент',lat:42.317,lng:69.596,tz:5},
  tashkent:{ru:'Ташкент',lat:41.311,lng:69.28,tz:5},
  samarkand:{ru:'Самарканд',lat:39.654,lng:66.976,tz:5},
  bukhara:{ru:'Бухара',lat:39.768,lng:64.421,tz:5},
  bishkek:{ru:'Бишкек',lat:42.875,lng:74.6,tz:6},
  osh:{ru:'Ош',lat:40.513,lng:72.816,tz:6},
  dushanbe:{ru:'Душанбе',lat:38.56,lng:68.774,tz:5},
  ashgabat:{ru:'Ашхабад',lat:37.96,lng:58.326,tz:5},
  minsk:{ru:'Минск',lat:53.904,lng:27.562,tz:3},
  istanbul:{ru:'Стамбул',lat:41.008,lng:28.978,tz:3},
  mecca:{ru:'Мекка',lat:21.389,lng:39.858,tz:3},
  medina:{ru:'Медина',lat:24.47,lng:39.61,tz:3},
  dubai:{ru:'Дубай',lat:25.205,lng:55.271,tz:4}
};
function curMethodKey(){ return S.method==='auto'?autoMethod(loc()):S.method; }
const KAABA={lat:21.4225,lng:39.8262};
/* ---------- состояние ---------- */
const KEY='namaz_v1';
const DEF={ v:4, onboarded:false, city:'krasnodar', geo:null, qloc:null, method:'auto', madhab:'hanafi', adj:{fajr:0,dhuhr:0,asr:0,maghrib:0,isha:0},
  log:{}, pro:false, proUntil:null, demo:false, sound:true, vibro:true, theme:'desert', mode:'auto', dayTheme:'white', nightTheme:'desert', mode25:1, hero:'sky', spack:'soft', az:false, fri:true, autoNight:false, fast:{log:{},qada:0}, ach:{}, flags:{}, beadSnd:'wood_soft', snd3:1, soundSilent:false, ui:{jamaat:true,quick:true,tools:true,labels:true,w:['timeline','ayah','quran','sunnah','calendar'],style:'glass'}, ramPreview:false, khatm:[],
  tasbih:{n:0,target:33,phase:0,total:0,custom:[],customSel:null}, zk:{}, qada:{fajr:0,dhuhr:0,asr:0,maghrib:0,isha:0,witr:0},
  travel:false, remind:{on:{fajr:true,dhuhr:true,asr:true,maghrib:true,isha:true},before:0}, adhan:{voice:'',app:true}, notify:false, celebrate:false, updated:0 };
const clone=o=>JSON.parse(JSON.stringify(o));
let S=load();
const isLightT=id=>id==='white'||id==='sand';
function load(){ let r=null; try{ r=localStorage.getItem(KEY); if(r) return migrate(JSON.parse(r)); }catch(e){ errLog(e,'load');
  // сохраняем нечитаемую копию, чтобы данные можно было восстановить вручную, а не потерять при первом сохранении
  try{ if(r&&!localStorage.getItem(KEY+'_broken')) localStorage.setItem(KEY+'_broken',r); }catch(_){} } return clone(DEF); }

function migrate(raw){ const o=Object.assign(clone(DEF),raw); if((o.v||0)<3){ o.method='auto'; o.v=3; } if((o.v||0)<4){ if(o.theme==='emerald') o.theme='sand'; o.hero=o.hero||'sky'; o.v=4; } o.tasbih=Object.assign(clone(DEF.tasbih),o.tasbih); o.ui=Object.assign(clone(DEF.ui),o.ui); if(!o.q25){ if(Array.isArray(o.ui.w)&&!o.ui.w.includes('quran')) o.ui.w.unshift('quran'); o.q25=1; } if(!o.q27){ if(Array.isArray(o.ui.w)){ ['ayah','timeline'].forEach(k=>{ if(!o.ui.w.includes(k)) o.ui.w.unshift(k); }); } o.q27=1; } if(!o.theme23){ o.theme='desert'; o.theme23=1; } if(!o.bead23){ o.beadSnd='wood_soft'; o.bead23=1; } if(!o.mode25){ const lt=isLightT(o.theme); o.dayTheme=lt?o.theme:'white'; o.nightTheme=lt?'desert':o.theme; o.mode=o.autoNight?'auto':(lt?'day':'night'); o.mode25=1; } if(!Array.isArray(o.ui.w)) o.ui.w=['sunnah','calendar']; o.sun=o.sun||{}; o.adhan=Object.assign(clone(DEF.adhan),o.adhan||{}); o.log=o.log||{}; o.logT=o.logT||{}; o.fast=Object.assign(clone(DEF.fast),o.fast||{}); o.fast.log=o.fast.log||{}; o.fastT=o.fastT||{}; /* v4: вернулись прежние наборы звуков, а «Тихий» из v3 снова «Мягкий» */ if(!['soft','crisp','wood'].includes(o.spack)) o.spack='soft'; if(!['wood_soft','tap_light','bead_wood','bead_soft','bead_click'].includes(o.beadSnd)) o.beadSnd='wood_soft'; return o; }
/* ---------- облако Telegram ----------
   Одно значение в CloudStorage — не больше 4096 символов, а история отметок растёт каждый день.
   Поэтому всё состояние режется на куски: nz2_0, nz2_1, … и ключ nz2_n с их числом и общей длиной.
   У каждого дня в истории своё время изменения (logT/fastT), так что отметки с двух устройств
   объединяются, а не затирают друг друга. */
const CK='nz2', CHUNK=3800;
let cloudT=null, cloudSent={}, cloudN=0, cloudReady=false;
// время изменения каждого дня: сравниваем с тем, что было при прошлом сохранении
let daySnap={log:{},fast:{}};
function snapDays(){ daySnap={log:{},fast:{}}; for(const k in S.log) daySnap.log[k]=JSON.stringify(S.log[k]); for(const k in S.fast.log) daySnap.fast[k]=JSON.stringify(S.fast.log[k]); }
function stampDays(){ const now=Date.now(), S2=[[S.log,'logT','log'],[S.fast.log,'fastT','fast']];
  for(const [lg,tk,sk] of S2){ S[tk]=S[tk]||{}; const old=daySnap[sk];
    for(const k in lg){ const j=JSON.stringify(lg[k]); if(old[k]!==j) S[tk][k]=now; }
    for(const k in old) if(!(k in lg)) S[tk][k]=now; } snapDays(); }
snapDays();
function save(){ setTimeout(checkAch,60); S.updated=Date.now(); try{ stampDays(); }catch(e){ errLog(e,'stampDays'); } try{ syncServer(); natSync(); }catch(e){ errLog(e,'sync'); } const j=JSON.stringify(S); try{localStorage.setItem(KEY,j)}catch(e){} cloudPush(); }
function cloudPush(now){ if(!tgv('6.9')||!cloudReady) return; clearTimeout(cloudT); if(!now){ cloudT=setTimeout(()=>cloudPush(true),2500); return; } cloudT=null;
  try{ const j=JSON.stringify(S), parts=[]; for(let i=0;i<j.length;){ let e=Math.min(i+CHUNK,j.length); const c=j.charCodeAt(e-1); if(e<j.length&&c>=0xD800&&c<=0xDBFF) e--; parts.push(j.slice(i,e)); i=e; }
    const CS=tg.CloudStorage, todo=parts.map((v,i)=>[CK+'_'+i,v]).filter(([k,v])=>cloudSent[k]!==v);
    const meta=JSON.stringify({n:parts.length,len:j.length,u:S.updated}), stale=[]; for(let i=parts.length;i<cloudN;i++) stale.push(CK+'_'+i);
    let left=todo.length, failed=false; const fin=()=>{ if(failed) return; CS.setItem(CK+'_n',meta,()=>{}); if(stale.length) CS.removeItems(stale,()=>{}); stale.forEach(k=>delete cloudSent[k]); cloudN=parts.length; };
    if(!left) return fin();
    todo.forEach(([k,v])=>CS.setItem(k,v,err=>{ if(err){ failed=true; delete cloudSent[k]; } else cloudSent[k]=v; if(--left===0) fin(); })); }catch(e){ errLog(e,'cloudPush'); } }
// объединить дни: побеждает более поздняя правка дня; если времени нет ни у кого (старые данные) — отметки складываются
function mergeDays(a,aT,b,bT){ const out={}, T={}, keys=new Set([...Object.keys(a),...Object.keys(b),...Object.keys(aT),...Object.keys(bT)]);
  for(const k of keys){ const ta=aT[k]||0, tb=bT[k]||0; let v;
    if(ta>tb) v=a[k]; else if(tb>ta) v=b[k]; else if(a[k]&&b[k]&&typeof a[k]==='object') v=Object.assign({},b[k],a[k]); else v=a[k]!==undefined?a[k]:b[k];
    if(v!==undefined) out[k]=v; if(ta||tb) T[k]=Math.max(ta,tb); } return [out,T]; }
function mergeCloud(c){ const mine=S, newer=(c.updated||0)>(mine.updated||0), base=migrate(newer?c:mine), other=newer?mine:c;
  const [lg,lgT]=mergeDays(base.log,base.logT||{},other.log||{},other.logT||{}); base.log=lg; base.logT=lgT;
  const of=(other.fast||{}), [fl,flT]=mergeDays(base.fast.log,base.fastT||{},of.log||{},other.fastT||{}); base.fast.log=fl; base.fastT=flT;
  return base; }
function cloudApply(c){ const before=JSON.stringify(S), m=mergeCloud(c); cloudReady=true;
  if(JSON.stringify(m)!==before){ S=m; snapDays(); try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){} render(); }
  if(JSON.stringify(c)!==JSON.stringify(S)) cloudPush(); }
function cloudPull(){ try{ if(!tgv('6.9')) return; const CS=tg.CloudStorage; const giveUp=setTimeout(()=>{ cloudReady=true; },8000);
    CS.getItems([CK+'_n',KEY],(err,v)=>{ if(err||!v){ clearTimeout(giveUp); cloudReady=true; return; }
      let meta=null; try{ meta=v[CK+'_n']?JSON.parse(v[CK+'_n']):null; }catch(e){}
      if(!meta||!meta.n){ clearTimeout(giveUp); let c=null; try{ c=v[KEY]?JSON.parse(v[KEY]):null; }catch(e){} if(c) cloudApply(c); else { cloudReady=true; cloudPush(); } return; }
      const ks=[]; for(let i=0;i<meta.n;i++) ks.push(CK+'_'+i); cloudN=meta.n;
      CS.getItems(ks,(e2,parts)=>{ clearTimeout(giveUp); if(e2||!parts){ cloudReady=true; return; } const j=ks.map(k=>parts[k]||'').join('');
        if(j.length!==meta.len){ cloudReady=true; cloudPush(); return; }
        try{ const c=JSON.parse(j); ks.forEach(k=>cloudSent[k]=parts[k]); cloudApply(c); }catch(e){ cloudReady=true; cloudPush(); } }); }); }catch(e){ cloudReady=true; } }
// Telegram может закрыть окно сразу после отметки — дописываем облако, не дожидаясь паузы
document.addEventListener('visibilitychange',()=>{ if(document.hidden&&cloudT) cloudPush(true); });
const isPro=()=>true; // приложение полностью бесплатное

/* ---------- темы оформления ---------- */
const DARKTILE='invert(1) hue-rotate(180deg) brightness(.85) contrast(.9) saturate(.5) sepia(.15)';
const THEMES={
 emerald:{ru:'Изумруд',bg:'#0A1A16',bg2:'#0D201B',card:'#10261F',card2:'#143029',bgc:'10 26 22',fgc:'243 235 221',accc:'217 184 113',gold:'#D9B871',gold2:'#F0D79A',onacc:'#0A1A16',text:'#F3EBDD',muted:'#A9B5AE',muted2:'#7F8F87',tilef:DARKTILE},
 midnight:{ru:'Полночь',bg:'#0A0F24',bg2:'#0E1430',card:'#121A3A',card2:'#18224A',bgc:'10 15 36',fgc:'236 240 255',accc:'184 196 255',gold:'#B8C4FF',gold2:'#DCE2FF',onacc:'#0A0F24',text:'#ECF0FF',muted:'#A3ABCC',muted2:'#7C84A6',tilef:DARKTILE},
 onyx:{ru:'Оникс',bg:'#000000',bg2:'#0A0A0A',card:'#111111',card2:'#1A1A1A',bgc:'0 0 0',fgc:'245 240 230',accc:'224 190 120',gold:'#E0BE78',gold2:'#F2D9A4',onacc:'#000000',text:'#F5F0E6',muted:'#A6A39C',muted2:'#7C7973',tilef:DARKTILE},
 azure:{ru:'Лазурь',bg:'#061820',bg2:'#0A1F29',card:'#0D2833',card2:'#123341',bgc:'6 24 32',fgc:'232 246 245',accc:'111 211 201',gold:'#6FD3C9',gold2:'#B5EDE6',onacc:'#061820',text:'#E8F6F5',muted:'#9DB9BC',muted2:'#739196',tilef:DARKTILE},
 desert:{ru:'Пустыня',bg:'#16110B',bg2:'#1C150E',card:'#231A12',card2:'#2D2218',bgc:'22 17 11',fgc:'246 236 220',accc:'227 178 107',gold:'#E3B26B',gold2:'#F3D3A2',onacc:'#16110B',text:'#F6ECDC',muted:'#B9AA95',muted2:'#8E806C',tilef:DARKTILE},
 white:{ru:'Белый и оранжевый',bg:'#F6F4F1',bg2:'#FFFFFF',card:'#FFFFFF',card2:'#FFF1E4',bgc:'246 244 241',fgc:'26 26 26',accc:'255 112 20',gold:'#FF7014',gold2:'#E85D00',onacc:'#FFFFFF',text:'#1A1A1A',muted:'#6E6A66',muted2:'#9C9792',tilef:'saturate(.6)'},
 sand:{ru:'Песок',bg:'#F4EEE3',bg2:'#FBF7F0',card:'#FFFDF8',card2:'#F1E8DA',bgc:'244 238 227',fgc:'30 38 33',accc:'169 82 46',gold:'#A9522E',gold2:'#8A3F20',onacc:'#FFFDF8',text:'#1E2621',muted:'#5F625C',muted2:'#85877F',tilef:'saturate(.7) sepia(.12)'}
};
let curTheme='emerald', previewT=null;
function applyTheme(id){ const t=THEMES[id]||THEMES.desert; curTheme=id; const st=document.documentElement.style; for(const k in t){ if(k!=='ru') st.setProperty('--'+k,t[k]); } document.documentElement.style.colorScheme=(id==='sand'||id==='white')?'light':'dark'; document.documentElement.dataset.scheme=(id==='sand'||id==='white')?'light':'dark'; try{ const SA=NP('SafeArea'); if(SA) SA.setSystemBarsStyle({style:(id==='sand'||id==='white')?'LIGHT':'DARK'}); }catch(e){} applyTgColors(); }
function applyTgColors(){ if(!tgv('6.1')) return; const t=THEMES[curTheme]||THEMES.emerald; try{ tg.setHeaderColor(t.bg); tg.setBackgroundColor(t.bg); if(tgv('7.10')) tg.setBottomBarColor(t.bg2); }catch(e){} }
const cssv=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
/* ---------- звук: настоящие записи (CC0: Kenney UI Audio, «100 CC0 metal and wood SFX»), без музыки и колокольчиков ---------- */
const SOUNDS={"bead_wood": "data:audio/wav;base64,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LQAAAOT/zv+x/6n/yv/l/9b/tf+4/+T/BwASABYAFgARABEABgDY/47/X/9e/2L/Vv9b/4r/xv/0/wUABAAEABYAGQACAO//6//u//b/BwANAN7/j/90/6f/9P8pADEAEQD5/xIASQBnAFQAKgADAO7/8v8AAOz/uf+n/9z/LQBYAEcAEQDj/+P/CgAmABEA3P+x/53/lf+X/7H/8P82AFMAOgAjAEUAiQCjAHEAMwAmADYAIQDY/5b/kv+2/8n/wP/F//D/LABXAFIAKgAIAAIA+f/S/7f/1/8NAA4A1f+u/8T///8wAEkASwBCAEEAQwA8ACoAIgAeAAwA7P/J/63/ov+3/+T/BQALABQAOwByAJIAiABWABQA8P8AABwAEgDy/+b/9P/7/wAACwAMAAAAAAAOABAAAwD//wMAAQACABIAFQACAP7/IQBMAE8ALQALAAAAAQAAAPv/+P8BABQAGwAUABUAJgAvACMADQD4/9v/vv++/+H//P/3/+f/5f/0/wwAHgAdAAoA8v/d/9H/4P8FACIAHAASABsAHQABAO//CAArACoAIAAuAC0A/f/K/87/+v8hADAAJwAQAAQADwAYAAcA8//z/wAABwAIAAAA7f/U/8P/uf+3/9L/DgBBAEMAJQAVABoAHwAVAAcABAAKABUAIAAhABMA/v/n/9D/wP+//8X/y//b//v/EgAOAAMA///w/9P/yf/k/xAALAAmAAgA6f/c/9//5f/z/wcAGAAjAC8AQABEADEAFwAHAP//8P/V/8P/yf/a/+H/2//U/9n/7P8AAAEA+////xQAKQAlABMAAwD5//T/+P/+//7//P/6//j//P8LABkAFQAAAPD/6v/t//j/AgABAPf/8//5////AAAAAAAAAAAGAA4ADwAFAPv/9v/9/wgACQD9//n/CgAbABIA/P/u/+//9v8AAAkADwANAAYABAAMABsAIwAYAAYA//8CAAMA+//r/9//3v/r//n/9//r/+7/AgATABQADQAKAA0AEQAOAAYAAAABAAgADwATAA8ABgAAAAYAEAAOAAIA+f/1/+7/6P/q/+//8f/s/+f/5f/p//H/9v/1//P/+v8HABEAEQANAA8AFgAYABIACQADAAAAAAACAAYABwAEAP//8v/k/+D/5//v//P/+P/7//v/+f/1/+//6v/q//D/9//9/wMADgAYABgADwAIAAYAAwD+//z/AAAFAAgACQAEAPr/9P/4//z/9//v/+3/8P/0//f/+/8AAAkADAAHAAAA+v/3//j/+v/6//f/9f/4////BQAJAAgABAAEAAYAAwD8//X/8//2//z/AAABAP///f8AAAYACwAKAAMAAAAAAP//+P/y//H/8f/x//T/+/8BAAQAAwABAP7/+f/2//n/AAADAAUABgAIAAoACgAJAAoACgAHAAEA/////////P/5//v///////v/+f/7//7/AAAAAP7/+//6//7/AgAFAAUABgAHAAgABwAFAAUABwAGAAUABQAFAAQAAwACAAEAAAAAAP7//v/+//7//f/9/wAABAADAP//+//8////AQAEAAYACAAIAAcABQAAAP7//f/+//7//v///wAAAAAAAAAAAAACAAUABQACAAAAAAAAAAAA/v/9//3//v///wAAAAAAAAAAAAAAAAAA/v/8//z//v8AAAAAAAABAAMAAwACAAIAAwADAAAAAAAAAAEAAQABAAEAAAAAAAEAAQAAAP7//v////////////7//v///wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAgACAAIAAgACAAIAAgABAAAA///+//7//v///////v///wAAAAAAAAAAAAD//////////wAAAAAAAAEAAQABAAIAAgABAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=", "bead_soft": "data:audio/wav;base64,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xP8kADoA+v+9/5H/gv/J/y0AOgAKAAgALAAmABMAMwBTACUA0P+V/3b/cf+l/wcAWQB7AIkAdgAXAJj/V/9j/4v/uv/e/93/1f/u/wIA7//R/8z/1f/j//n/FQAwAEMARwAuAAAA6P/1//7/6f/o/xsAVgBmAEkADADE/6r/0v8AAAYAAQALABMACgAFAA4ADwAAAPH/5v/m/wYASQCEAIsAaAA2AP7/0P/J/9f/2v/d//z/IgAsACAAHAAkAC4ALgAPAN3/xf/n/ygASgAzAAEA2v+8/6j/qP+//+v/HQA8ADYAHQARABkAGgAHAPX/8f/z//r/EgAtADIAHwD+/9b/tv+6/+D/BAAOAAwADQAJAPv/7f/p/+v/9v8FAAgA9//u//v/CgANABEAGgAeABsADwD9/+z/7v/7////9//w/+//7//y//7/CQAFAPr//P8FAAsADgAQAAkA+v/q/+L/4f/j/+j/7//8/wsADgABAPf///8LAAsABAAEAAcABAD+//f/9P/3/wAABAAAAPj/9P/4/wIADAANAAgAAgD8//L/6//v////CgAKAAQAAgAGAAkABQD///7/AgAEAAEAAwARACEAJwAkABkABQDy/+v/8P/z//X//P8DAAEA+v/5////BAAEAAIAAAD///7///8AAP3//P/+//3/+P/1//X/+P/9/wMACAAIAAcABwAFAAIAAQAAAP3/+P/0//T/9//8/wAAAQAAAAAAAgACAAAA//8BAAMAAQAAAP7/+//6//v//f///wAAAAAAAAEAAwAFAAcABgAEAAMAAAAAAAAAAAD///7//v/+////AAAAAP////8AAAAAAAAAAAEAAQACAAIAAQAAAP7//////wAAAQAEAAYABQACAAAA/////wAA/////wAAAAABAAAAAAAAAAAAAQABAAAA/////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAQABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==", "bead_click": "data:audio/wav;base64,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+f7g/tv+zv4E/zz/Y/+K/73/IwBrAMAA1wAHAVMBYwFrAXABmwGuAZUBVAH6AOAAvwBqAC4A8v/T/8H/uf+x/4X/m//M/+//IAAkAEYAeACBALkAuQC5AMwA1QDdALIAtAC6AJIAgQCLAIwAoACQAJAAgwCOALIAnwCdAKIAuACQAJQAnACMAHYATQBKADgAMQApAC0AOAB7AIcAbACCAKMArACXANAA6ADIAK4AvgCzAJAAeQBHAB8ACwANABcANABJAHoAkgCUALcAvwD1ABYBCwEsAS0BLQEhAQEB+gDvAOwA5QDpAOcAuwCvAMYA+AAvASkBLQFJAV0BNQFAAZEBdwFgAVsBbgFFAR8BRQE9AVEBawGsAcoBxwEFAhgCHwJJAmICZQJqAoACagJBAksCLgINAgoCAwISAvAB4wERAikCOAIhAkwCdAKIApECggK2Aq0CqgKAApoCugKZAqYCfAJ8AlYCSgIrAhUCMgI5AkICJQIGAgMCHQILAjgCVwJ+ArMCmgKfAqMCsQKqAsgCAAPOApQChgJfAlMCZgJ5AnwCfQJuAlQCbgJcAicCVgKTAoECcwJJAngCqwKWAsgCwgLDArMCjQKGAowCqQKgAo0CVAJHAkkCMgJDAkQCXQJJAjMCPgIwAmACrgLiAtsCzAK9AtQC/AIhA1ADaANuAzgDFgPbAswC4gLmAgADqQKVArMCmwLCAtkC7gIiA0wDWQNRA1EDRwM3A1kDcwMnAwwD9ALvAgkD9AIkAxsDMANMA00DWAOBA9ID3QPJA6wD0gO9A8MD1QPLA+IDuQPGA6oDnQOjA5sDwQPAA74DwgO0A+EDAgQNBEgEWQRNBCQEHAQ0BCcEOgRDBBEE9APyA9kDzAPfA/UDKgRpBFAEZASCBH4EmQShBJMEdASPBKAEhQRPBDoEXQRIBB4ECAT/AwMEDAQJBBAELARVBGsEUgRbBIEEkQSgBH0EegR8BEwEXARQBCkEMgQvBAsE5gPuAxIEGQQNBPoDAAQOBBYEFAQDBBgEGQT4A+oD2gPKA8QDwwPbA+cD2gPWA+0D9wPlA+8D/APyA9YDxgO2A6UDnwOTA30DVwNFAzkDPQM+Az0DOgMkAzIDPQM8A0oDRQNCA1MDUwNRA0QDRQNDAzwDPwMdAxUDAQPgAtwC1ALCAqQCfwJ3An8CeAJzAm0CdgJ5AnYCcwJwAnMCeAKGApcCjAJ8AnUCbQJ2Al4CPwIwAiACEQL8AesB3QHEAcQBxAGnAaMBnwGpAawBqQGqAbEBvQG+Aa8BjQGTAZABeQFrAVEBRAE7ATQBLwEgARYBFAEdAR0BFgEaARkBFgEOAf0AAAH9AOoA0gDAAMEAtwCdAJEAiQBzAG8AcQBwAGwAXgBfAGQAawBxAGYAYwBkAGAAWgBEADgANAAuAB8ADQALAAAA+f/5//P//f/0//H/9f/s/+3/7P/k/9//2//Y/9n/yP++/7H/sP+x/6j/n/+T/5L/kv+O/4f/iv+E/4P/iP+C/3z/ev90/3X/e/9y/2//Z/9m/2T/W/9V/1P/U/9N/0r/Tv9O/0b/Rv9G/0P/Rf9D/0T/Rv89/z//Rf9C/0H/Rv9I/0f/Rf9C/z//Pf88/z3/PP84/zL/Lv8u/yb/If8h/x//IP8e/xn/Hv8k/yb/Kf8s/y7/L/8v/y//Lf8v/zL/Mv8w/y3/MP8u/yr/Lv8v/zD/M/8y/zL/M/80/zf/Pv89/zr/Pv8+/0L/Q/9E/0X/Qv9C/0L/Q/9F/0X/SP9J/0j/Sf9I/0r/TP9N/0//Uf9T/1P/Vv9Y/1j/XP9e/17/YP9f/2H/Y/9n/2n/bP9w/2//cv9z/3P/dP93/3j/ev98/3z/ff+A/4T/iP+H/4n/jP+M/43/jv+P/5D/kP+Q/5H/k/+S/5L/lf+W/5b/l/+Y/5r/m/+d/5//ov+j/6X/qP+q/6z/rv+w/7H/sv+0/7b/tv+3/7j/uv+7/7z/v//A/8D/wv/E/8T/xP/E/8X/xv/H/8j/yf/K/8v/zP/O/8//0f/S/9T/1f/X/9f/2P/Z/9r/2//c/93/3f/d/93/3v/f/+D/4P/h/+L/4v/j/+T/5v/n/+j/6f/q/+v/7P/t/+3/7v/u/+//7//v//D/8P/x//H/8v/y//L/8//z//T/9P/1//X/9v/2//f/9//4//j/+f/5//n/+v/6//v/+//7//z//P/8//z//f/9//3//f/+//7//v/+//////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==", "mark": "data:audio/wav;base64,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BAAHAAgACgAKAAYA/v/0/+//7P/s/+7/8P/0//n//f/9/wAABgAMAA0ACwAIAAcACgAOAA4ACwAJAAoABwAEAAYADAASABYAGAAVABMAEwASABMAEQANAAkABQD///z//P/9//7///8EAAwADwAMAAkACAAGAAEA/P/3//P/7//u//D/8P/s/+r/6f/q/+v/7//x//D/7//s/+z/7P/u/+//7f/t//D/+P8BAAoAEAAUABgAGwAaABcAFQAUABEADQAKAAsADQANAA4ADwAQABAADgALAAkACAAJAAsACgAIAAcACAAJAAoADwAUABYAFQASABEAEgARABAADQALAAkACgAJAAcABgAIAAsACgAIAAgACQAKAAsACQAEAAAA/f8AAAIAAwABAAAAAAD+//v/+P/2//n//v8AAAAAAAACAAIA///7//b/8f/s/+j/5P/h/+L/5v/o/+n/6f/r/+3/8P/x//D/7//u/+//8f/y//T/9//5//n/9//4//r//P/9//3//P/7//n/+P/2//X/9f/1//P/8P/u/+3/6//q/+r/6f/o/+b/5v/n/+b/5v/n/+n/6v/q/+r/6//r/+v/7P/t/+3/7//z//X/9v/3//j/+v/8//z//f/+////AAAAAP////8AAAAAAQACAAQABgAGAAUABQAFAAQAAwACAAEAAQAAAAAAAAD//////////wAAAAAAAAEAAQABAAAAAAAAAAEAAgAEAAUABQAFAAYABgAFAAUABQAEAAMAAQAAAAAA/////wAA///9//z//P/8//z//P/8//z/+//6//n/+P/4//j/+P/4//n/+v/6//v/+//7//z//f/+//7//v/////////+//7//f/9//z//P/8//v/+v/6//n/+f/6//r/+v/7//z//P/9//7//////////////wAAAAAAAAEAAQACAAMAAwADAAQABAAEAAQABAADAAIAAgACAAIAAgACAAIAAgACAAMAAwAEAAMAAwADAAMAAgACAAEAAQABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAQACAAIAAgACAAIAAwADAAMABAAEAAQAAwADAAMABAAEAAQABQAEAAQABAADAAMAAwACAAIAAgACAAEAAQABAAEAAgACAAIAAgACAAIAAgACAAEAAQABAAEAAQAAAAAAAAAAAAEAAQABAAEAAQABAAEAAQABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA", "done": "data:audio/wav;base64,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BQAHAAkACQAJAAoABwACAAAAAgADAAUABQAFAAcACQAKAAoABwAHAAoACwAJAAgABgAFAAQAAAD+//z/9//u/+X/3P/W/8//yP/A/7j/tP+w/63/r/+y/7f/u/+//8T/yv/O/9T/2f/c/97/4P/j/+b/6//s/+v/7v/v/+7/6//n/+f/5//l/+P/4v/g/9v/1v/U/9X/1P/R/83/zP/L/8v/y//K/8j/xv/D/8L/xP/F/8X/x//I/83/z//R/9X/2P/d/+P/5//q/+7/8//5//7/AAABAAIABwALABAAFAAXAB0AIQAjACcAKAAoACgAJwAnACcAJwAmACYAJQAnACoALQAuADAAMgAzADYAOQA5ADoAOwA6ADgANAAvACwAKAAlACQAIgAgAB0AGwAaABkAGAAVABMAEgAUABQAEgARABQAGAAaABwAGwAbAB4AIQAkACQAJwAoACkAKgArAC4ALgAtACsAKQAqACgAJQAlACUAJAAiABwAFgASAA8ADgAMAAkABQADAAEA///7//f/9f/z//H/7P/n/+X/4f/f/93/2f/X/9b/1//Y/9j/2v/e/+P/5//s//L/9v/7////AwAHAA0ADwARABEAEAAPAAwACgAGAAQAAQD+//r/+P/2//X/8//w/+//7//v//D/8v/z//X/9//3//j/+f/6//r/+v/6//n/+f/3//X/8//w/+7/7f/r/+r/6v/q/+n/6f/p/+r/6v/q/+v/7P/t/+3/7//x//H/8v/y//P/9P/2//b/9//3//f/+P/4//r/+v/4//f/9//3//b/9f/0//P/9P/1//b/9//3//n/+f/6//z///8AAAIAAwAEAAUABAAEAAMAAwACAAEAAAAAAAEAAAAAAAAAAAABAAIAAwAEAAQABQAFAAYABgAGAAcABgAGAAYABgAHAAYABwAHAAcABwAIAAcABwAFAAUABAADAAIAAgABAAEAAAD//////v/+//7//v/+//7/////////AAAAAAAAAAAAAAAAAAAAAAAA/////////v/+//7//v/+//3//f/+//7//v///////////////////////v////7//v/+//3//f/9//3//f/9//3//f/+////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAQACAAIAAwADAAMABAAEAAUABQAFAAUABQAFAAUABQAFAAUABQAFAAUABQAEAAQABAAEAAMAAwADAAIAAgABAAEAAQABAAEAAQABAAEAAQABAAEAAgACAAIAAQABAAEAAQABAAEAAQABAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAQABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=", "tap": "data:audio/wav;base64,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AAD8/wMA8//6/xMA+/8BAAEABAALAPv///8HAPz/AAACAPn//f8AAAAA+//+//r/AQAJAPv/AQAHAAAAAQADAP3///8AAP3//P/+//v///8AAPz/BAD+/wEABQAAAAYAAQD9/wAA+//7/////f/+//v//v8BAP7/AgAHAP7//v8IAP///f8AAP3//f/+//v/+/8BAAAA/f8CAAAAAAABAAAAAAABAAAA/f8BAP7//f8AAP3/AAD//wAAAwD///3/AAABAAAA////////AAD///3/AAAAAAAAAAAAAP//AAAAAAAAAAAAAAAA/v/+/wAA//8AAAAAAAAAAAAA//8BAAEA/f8AAAAA//8BAP////8AAP//AAAAAAAAAAAAAAAAAAD//wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//8AAP//AAAAAP//AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA", "toggle": "data:audio/wav;base64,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", "check": "data:audio/wav;base64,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7P/v/9v/x//P//P/HwBLAGwAbABOADMANAA9AC4AEAD0/97/zf/D/9D/8/8TAA8A7v/c//v/MABPAGAAcAB1AFwAPwA7AFIAYABNACMA8/+//4v/cP+C/6X/qv+i/7D/zv/j//7/LQBeAG0AWAA3ACMAIwAsAB0A9f/K/7T/rP+o/6z/tf/E/8//x/+z/7T/4P8PACAAGwAcACcALQArACkALQAyACUA+f/P/8//6f/v/9j/wv+8/73/zv/x/xEAHAAbACAAMQBFAEkANwAdAA0ABgD6/9//wf+6/9b//P8EAPH/7P8FAB8AJQAmADwAUgBGABwA8v/j//D//P/0/+r/8f///wEA/P/4//n/AAAWADgAUgBSADoAGQAFAAkAFgAZAA4A///4//v/+f/u/+z///8SABQAEAAZACwAMwAoABcACAAAAP7/AAAHABEAEQAAAOj/3f/f/+f//P8bAC8AKwAcAA8AAAD4/wIAFwAfABYADAADAPf/7P/u//v/BQAEAP3/+f/8//r/7v/n//D/+v/3//D/7//0//T/8f/1//3/BgARABYADwAAAPb/9v/7//n/7P/i/+X/7f/s/+L/3P/i//H/+//7//r//f8EABEAHAAaAA4ABAABAP//9P/m/+H/5v/p/+v/9P8AAAMAAAABAAcACwAMABIAGwAYAAsAAAAAAAMABAADAAQAAwAAAPn/9v/4//v//P/7//z/AAAJABMAGQAWABEADgAHAAAAAQAMABoAGwAPAPv/6P/h/+r/+/8KABgAGgANAP7/+v8EABEAFwAWAA8ABgD8/+3/4//n//T/+//6//j/+v8BAAoAEAANAAoACgAIAAEA/P/5//f/9//4//f/8f/w//X//P///wAAAAABAAIAAgD///z//v8AAAEA/v/6//j/+f/9//7//v/+////+//0//H/9/8BAAkACwAGAAAA+v/5//v//v8AAAIAAQAAAP7///8CAAcACAAEAAAAAQACAAAA/f/7//r//P8AAAQABgAHAAkACgAGAAAA/f8AAAUACAAGAAEA/v/8//z//v8AAAAA///8//z//f///wAABAAIAAkABgAAAPv/+////wEAAAD///7//v////7//P/7//z///8AAAAA///+//3/+//7//z///8CAAUABQADAAIAAQAAAAAAAAAAAAEAAQAAAP///f/7//r/+//+/////////wAAAAD///3//v/+//3//f///wEAAwADAAEAAQABAAEAAQAAAAAAAAAAAP7//P/7//3///////7//v///wAAAAAAAAEAAgABAAEAAQABAAAAAAAAAP////////7//v//////////////AAAAAAAAAAAAAAAAAAABAAEAAQAAAAAAAAD///////8AAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="};
Object.assign(SOUNDS,{pop:'snd/pop.mp3',drop:'snd/drop.mp3',pluck:'snd/pluck.mp3'});
// SND-киты подключаются после объявления наборов (см. regPack в init)
const BEAD_SOUNDS={wood_soft:'Мягкое дерево',tap_light:'Лёгкий стук',bead_wood:'Щелчок',bead_soft:'Мягкий щелчок',bead_click:'Тонкий щелчок'};
const BEAD_SET={wood_soft:['bw0','bw1','bw2','bw3','bw4'],tap_light:['bg0','bg1','bg2','bg3','bg4']};
const GHS=location.hostname.endsWith('github.io')||location.hostname==='127.0.0.1'||location.protocol==='file:'||!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform())?'':'https://siriuss-a.github.io/namaz/'; // в Android всё лежит внутри приложения — Коран и звуки работают без интернета // новые звуки лежат на GitHub Pages
['0','1','2','3','4'].forEach(i=>{ SOUNDS['bw'+i]=GHS+'snd/bead/w'+i+'.mp3'; SOUNDS['bg'+i]=GHS+'snd/bead/g'+i+'.mp3'; }); ['A','E'].forEach(k=>{ SOUNDS['sw'+k]=GHS+'snd/ui/sw_'+k+'.mp3'; });
let AC=null, unlocked=false; const BUF={}, POOL={};
function setSession(){ try{ if(navigator.audioSession) navigator.audioSession.type=S.soundSilent?'playback':'ambient'; }catch(e){} }
function ac(){ return AC; }
// Разблокировка звука: iOS/Telegram разрешают звук только после касания (touchend/click)
function unlockAudio(){
  if(unlocked&&AC&&AC.state==='running') return;
  setSession();
  try{ if(!AC){ const C=window.AudioContext||window.webkitAudioContext; if(C) AC=new C(); }
    if(AC){ if(AC.state!=='running') AC.resume().catch(()=>{}); const b=AC.createBuffer(1,1,22050), s=AC.createBufferSource(); s.buffer=b; s.connect(AC.destination); s.start(0); }
  }catch(e){}
  unlocked=true; loadSounds();
}
['touchend','click','keydown','pointerup'].forEach(ev=>document.addEventListener(ev,unlockAudio,{capture:true,passive:true}));
function loadSounds(){ const c=AC; if(!c) return; for(const k in SOUNDS){ if(BUF[k]||BUF[k]===0) continue; BUF[k]=0;
  fetch(SOUNDS[k]).then(r=>r.arrayBuffer()).then(b=>new Promise((res,rej)=>c.decodeAudioData(b,res,rej))).then(buf=>{BUF[k]=buf;}).catch(()=>{ delete BUF[k]; }); } }
// Запасной путь — обычный <audio>, если Web Audio не запустился
function playEl(k,vol){ try{ let pool=POOL[k]; if(!pool){ pool=POOL[k]=[0,1,2].map(()=>{ const a=new Audio(SOUNDS[k]); a.preload='auto'; return a; }); pool.i=0; }
  const a=pool[pool.i++%pool.length]; a.volume=Math.max(0,Math.min(1,vol==null?1:vol)); a.currentTime=0; const pr=a.play(); if(pr&&pr.catch) pr.catch(()=>{}); }catch(e){} }
function playSoft(k,vol,rate){ const c=AC, b=BUF[k]; if(!c||!b||c.state!=='running'){ play(k,vol); return; }
  const s=c.createBufferSource(); s.buffer=b; s.playbackRate.value=rate||1; const lp=c.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=4200; lp.Q.value=.4;
  const g=c.createGain(); g.gain.value=vol; const dl=c.createDelay(); dl.delayTime.value=.075; const fb=c.createGain(); fb.gain.value=.16;
  s.connect(lp); lp.connect(g); g.connect(c.destination); g.connect(dl); dl.connect(fb); fb.connect(c.destination); s.start(); }
function play(k,vol,delay,rate){ const c=AC, b=BUF[k]; if(!c||!b||c.state!=='running'){ if(delay) setTimeout(()=>playEl(k,vol),delay*1000); else playEl(k,vol); return; } const s=c.createBufferSource(); s.buffer=b; s.playbackRate.value=rate||1; const g=c.createGain(); g.gain.value=vol==null?1:vol; s.connect(g); g.connect(c.destination); s.start(c.currentTime+(delay||0)); }
// Наборы звуков интерфейса. «Мягкий» и «Чёткий» — дизайнерские киты SND (snd.dev, MIT), «Дерево» — прошлый набор (Kenney, CC0)
const SPACKS={soft:{ru:'Мягкий',d:'Тихие воздушные отклики',k:'k01'},crisp:{ru:'Чёткий',d:'Плотные, тактильные щелчки',k:'k03'},wood:{ru:'Дерево',d:'Прошлый набор',k:null}};
const PACKMAP={tap:['tap_01','tap_02','tap_03'],select:'select',toggleOn:'toggle_on',toggleOff:'toggle_off',mark:'button',milestone:'select',complete:'notification',success:'notification',celebrate:'celebration',open:'transition_up',close:'transition_down',warn:'caution',swipe:['swipe_01','swipe_02']};
const SVOL={tap:.32,select:.42,toggleOn:.5,toggleOff:.45,mark:.6,milestone:.5,complete:.6,success:.6,celebrate:.62,open:.28,close:.22,warn:.45,swipe:.3};
function regPack(p){ const k=(SPACKS[p]||{}).k; if(!k) return; const names=new Set(Object.values(PACKMAP).flat()); names.forEach(n=>{ if(!SOUNDS[k+'/'+n]) SOUNDS[k+'/'+n]='snd/'+k+'/'+n+'.mp3'; }); }
// Звуки, выбранные вручную на странице snd/kit/ (CC0, авторы — snd/v4/CREDITS.txt). Играют в любом наборе; остальные события — из набора.
const PICK={tap:[['tap-03','tap-05'],.32],select:['tap-22',.42],toggleOn:['mark-23',.5],toggleOff:['pop-26',.45],warn:['error-22',.7],
  mark:['mark-04',.7],milestone:['mark-02',.5],complete:['mark-26',.55],success:['success-17',.5],celebrate:['success-21',.6],open:['sheet-26',.32],close:['sheet-17',.26],swipe:['swipe-21',.4]};
new Set(Object.values(PICK).flatMap(p=>[].concat(p[0]))).forEach(n=>{ SOUNDS['p/'+n]=GHS+'snd/v4/'+n+'.mp3'; });
function sfx(ev,vol){ const pk=PICK[ev]; if(pk){ let n=pk[0]; if(Array.isArray(n)) n=n[Math.floor(Math.random()*n.length)]; play('p/'+n,(vol||1)*pk[1],0,.985+Math.random()*.03); return; }
  const p=SPACKS[S.spack]?S.spack:'soft';
  if(p==='wood'){ const W={tap:['tap',.6],select:['tap',.6],toggleOn:['toggle',.7],toggleOff:['toggle',.6],mark:['check',.75],milestone:['mark',.9],complete:['done',1],success:['check',.8],celebrate:['done',1],open:['pop',.45],warn:['tap',.5],swipe:['tap',.4]}[ev];
    if(W) play(W[0],W[1]); if(ev==='complete') play('mark',.7,.16); if(ev==='success') play('check',.7,.12,1.08); if(ev==='celebrate'){ play('pluck',.75,.2); play('pluck',.6,.36,1.26); } return; }
  const k=SPACKS[p].k; let n=PACKMAP[ev]; if(!n) return; if(Array.isArray(n)) n=n[Math.floor(Math.random()*n.length)]; play(k+'/'+n,(vol||1)*(SVOL[ev]||.5)); }
function snd(k){ if(!S.sound) return; try{
  if(k==='bead'){ const set=BEAD_SET[S.beadSnd], key=set?set[Math.floor(Math.random()*set.length)]:(S.beadSnd||'bead_soft'), r=.96+Math.random()*.08, v=set?.95:.75; play(key,v,0,r); return; }
  if(k==='whoosh'){ play(Math.random()<.5?'swA':'swE',.42,0,.98+Math.random()*.04); return; }
  if(k==='swipeIn'||k==='swipeOut'){ sfx('swipe'); return; }
  const M={tap:'tap',toggle:'toggleOn',toggleOff:'toggleOff',mark:'milestone',done:'complete',ok:'success',mark2:'mark',all:'celebrate',pop:'open',drop:'success',close:'close',warn:'warn',select:'select',swipe:'swipe'};
  sfx(M[k]||k); }catch(e){} }
function hap(k){ if(!S.vibro) return; try{
  if(tgv('6.1')){ if(k==='select') tg.HapticFeedback.selectionChanged(); else if(k==='ok') tg.HapticFeedback.notificationOccurred('success'); else if(k==='warn') tg.HapticFeedback.notificationOccurred('warning'); else tg.HapticFeedback.impactOccurred(k||'light'); return; }
  if(navigator.vibrate) navigator.vibrate(k==='ok'?[14,50,14]:k==='heavy'?28:k==='medium'?16:k==='warn'?[30,40,30]:8);
}catch(e){} }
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
/* ---------- навигация ---------- */
let lastVK='', tab='home', stack=[], zkTab='after', zkCount={};
const TABS=[['home','home','Сегодня'],['azkar','book','Азкары'],['tasbih','beads','Тасбих'],['gaza','heart','Сборы'],['profile','user','Профиль']];
function go_t(t){ tab=t; stack=[]; render(); }
function go(t){ if(NATIVE&&t==='gaza') t='quran'; const ch=tab!==t; if(ch){ const a=TABS.findIndex(x=>x[0]===tab), b=TABS.findIndex(x=>x[0]===t); navDir=b>a?'fr':'fl'; } if(ch){ hap('select'); } tab=t; stack=[]; if(ch){ renderTabs(); requestAnimationFrame(()=>requestAnimationFrame(()=>{ render(); window.scrollTo(0,0); })); } else { render(); window.scrollTo(0,0); } }
function push(s){ navDir='fr'; stack.push(s); window.scrollTo(0,0); render(); snd('tap'); hap('select'); }
function pop(){ navDir='fl'; stack.pop(); render(); window.scrollTo(0,0); }
function toast(t){ const el=document.getElementById('toast'); el.classList.remove('act'); el.textContent=t; el.classList.add('show'); clearTimeout(el._t); el._t=setTimeout(()=>el.classList.remove('show'),2300); }
// тост с кнопкой «Вернуть» — на случай случайного нажатия
function toastUndo(t,fn){ const el=document.getElementById('toast'); el.innerHTML=`<span>${esc(t)}</span><button class="tundo">Вернуть</button>`; el.classList.add('show','act'); clearTimeout(el._t); el.querySelector('.tundo').onclick=e=>{ e.stopPropagation(); fn(); el.classList.remove('show','act'); hap('light'); }; el._t=setTimeout(()=>el.classList.remove('show','act'),4000); }
let lastTabI=0, navDir='';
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
  if(!sub&&tab==='home'){ paintSky(); ayahDayFill(); }
  try{ qAfterRender(); }catch(e){ errLog(e,'qAfterRender'); } }
function render(){
  const v=document.getElementById('view'), sub=stack[stack.length-1];
  if(sub!=='qibla'){ stopCompass(); if(QMap){ try{QMap.remove()}catch(e){} QMap=null; } }
  v.innerHTML=sub?SUB[sub]():VIEWS[tab]();
  const vk=sub||tab, changed=vk!==lastVK; if(changed){ v.classList.remove('enter','fr','fl'); void v.offsetWidth; v.classList.add('enter'); if(navDir&&!RM()) v.classList.add(navDir); navDir=''; clearTimeout(v._et); v._et=setTimeout(()=>v.classList.remove('enter'),420); lastVK=vk; }
  renderTabs();
  if(changed&&!sub){ const b=document.querySelector('#tabs button.on'); if(b) b.classList.add('bump'); }
  if(tgv('6.1')){ try{ sub?tg.BackButton.show():tg.BackButton.hide(); }catch(e){} }
  v.classList.toggle('vhome',!sub&&tab==='home');
  if(!sub&&tab==='home'){ paintSky(); mqNearCard(); ayahDayFill(); setTimeout(maybeTour,900); }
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
  const tb=S.tasbih, ph=tbPhrase(), pct=Math.min(1,tb.n/tb.target);
  return `<div class="hrow">${menuB()}<h1 class="h1">Тасбих</h1></div>
  <div class="tbhead">
    <span style="font-family:var(--ar);font-size:32px;direction:rtl;line-height:1.5" id="tb-ar">${ph[0]}</span>
    <span class="gold" style="font-weight:800" id="tb-ru">${esc(ph[1])}</span>
    ${tb.customSel==null&&tb.target===33?`<div class="tbph" aria-hidden="true">${STD.map((x,i)=>`<i class="${i<tb.phase%3?'done':i===tb.phase%3?'on':''}"></i>`).join('')}</div>`:''}
  </div>
  <div class="tbstage">
    <div class="tbring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="bg" cx="50" cy="50" r="45"/><circle class="fg" id="tb-arc" cx="50" cy="50" r="45" stroke-dasharray="${(2*Math.PI*45).toFixed(2)}" stroke-dashoffset="${(2*Math.PI*45*(1-pct)).toFixed(2)}"/></svg><span class="tb-n" id="tb-n">${tb.n}</span><span class="tbof">из ${tb.target}</span></div>
    <div class="beads" id="beads" role="button" tabindex="0" aria-label="Перебрать бусину. Счёт ${tb.n} из ${tb.target}">
      <div class="string"></div><div class="glow"></div><div class="focus" id="tb-focus"></div><div class="strip" id="strip">${beadsHTML()}</div>
    </div>
  </div>
  <p class="tbhint">Нажимай на чётки — бусина опустится со щелчком</p>
  <button class="btn ghost" data-a="tbFull" style="margin:12px auto 0;max-width:260px;height:44px;font-size:13px">${ic('beads',18)}Тасбих на весь экран</button>
  <div class="chips" style="margin-top:14px">${[33,99,100].map(n=>`<button class="chip ${tb.target===n?'on':''}" data-a="target" data-v="${n}">${n}</button>`).join('')}<button class="chip" data-a="tbReset" aria-label="Сбросить счёт">${ic('reset',16)}</button></div>
  <div class="h2">Мои зикры ${proBadge()}</div>
  ${isPro()?`<div class="list">${tb.custom.map((c,i)=>`<button class="li" data-a="useCustom" data-v="${i}"><span class="ico">${ic('sparkle',18)}</span><span class="t">${esc(c.ru)}</span><span class="s">${fmtNum(c.n||0)}</span>${tb.customSel===i?`<span class="gold">${ic('check',18,2.2)}</span>`:''}</button>`).join('')}${tb.customSel!=null?`<button class="li" data-a="useStd"><span class="ico">${ic('beads',18)}</span><span class="t">Тасбих после намаза (33×3)</span></button>`:''}<button class="li" data-a="addCustom"><span class="ico">${ic('plus',18)}</span><span class="t">Добавить свой зикр</span></button></div>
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
    <button class="li" data-a="sounds"><span class="ico">${ic('sound',18)}</span><div class="col" style="flex:1"><span class="t">Набор звуков</span><span class="s">${(SPACKS[S.spack]||SPACKS.soft).ru}</span></div><span class="chev">${ic('chev',16)}</span></button>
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
function beadsHTML(){ const n=S.tasbih.n; let h=''; for(let i=-4;i<=4;i++){ const k=n-i; const mark=k>0&&k%33===0; h+=`<span class="bead ${mark?'mark':''}" style="top:${CY+i*SP}px"></span>`; } return h; }
let bAnim=null;
function bindBeads(){ const b=document.getElementById('beads'); if(!b) return;
  b.addEventListener('pointerdown',e=>{ e.preventDefault(); tbTick(); });
  b.addEventListener('keydown',e=>{ if(e.key===' '||e.key==='Enter'){ e.preventDefault(); tbTick(); } }); }
let tbDoneT=null;
function tbTick(){
  const tb=S.tasbih, strip=document.getElementById('strip'); if(!strip) return;
  if(bAnim){ clearTimeout(bAnim); bAnim=null; strip.classList.remove('anim'); strip.style.transform=''; strip.innerHTML=beadsHTML(); void strip.offsetWidth; }
  tb.n++; tb.total++; if(tb.customSel!=null&&tb.custom[tb.customSel]) tb.custom[tb.customSel].n=(tb.custom[tb.customSel].n||0)+1;
  let complete=false, phaseChanged=false;
  if(tb.n>=tb.target){ complete=true; tb.n=0; if(tb.target===33&&tb.customSel==null){ tb.phase=(tb.phase+1)%3; phaseChanged=true; } }
  if(complete){ snd('done'); hap('ok'); setTimeout(()=>fxAt(document.getElementById('tb-n'),16,true),30); } else if(tb.n%33===0){ snd('mark'); hap('medium'); setTimeout(()=>fxAt(document.getElementById('tb-n'),10),30); } else { snd('bead'); hap('light'); }
  strip.classList.add('anim'); strip.style.transform=`translateY(${SP}px)`;
  bAnim=setTimeout(()=>{ bAnim=null; strip.classList.remove('anim'); strip.style.transform=''; strip.innerHTML=beadsHTML(); updTb(); save(); },170);
  updTb(complete?tb.target:tb.n); if(complete){ clearTimeout(tbDoneT); tbDoneT=setTimeout(()=>updTb(),420); }
  if(phaseChanged) setTimeout(()=>{ const ph=tbPhrase(); document.getElementById('tb-ar').innerHTML=ph[0]; document.getElementById('tb-ru').textContent=ph[1]; toast('Следующий зикр: '+ph[1]); },200);
  else if(complete) toast(tb.customSel!=null?'Круг завершён':'Готово — '+tb.target);
}
function updTb(v){ const tb=S.tasbih, n=v==null?tb.n:v; const ph3=document.querySelector('.tbph'); if(ph3) ph3.innerHTML=STD.map((x,i)=>`<i class="${i<tb.phase%3?'done':i===tb.phase%3?'on':''}"></i>`).join(''); const el=document.getElementById('tb-n'); if(el) el.textContent=n; const arc=document.getElementById('tb-arc'); if(arc) arc.style.strokeDashoffset=(2*Math.PI*45*(1-Math.min(1,n/tb.target))).toFixed(2); const fc=document.getElementById('tb-focus'); if(fc&&v!=null){ fc.classList.remove('hit'); void fc.offsetWidth; fc.classList.add('hit'); } const fs=document.getElementById('fsN'); if(fs){ fs.textContent=n; const ph=tbPhrase(), a=document.getElementById('fsAr'), r=document.getElementById('fsRu'); if(a) a.innerHTML=ph[0]; if(r) r.textContent=ph[1]; } const b=document.getElementById('tb-bar'); if(b) b.style.width=Math.round(Math.min(1,n/tb.target)*100)+'%'; const t=document.getElementById('tb-total'); if(t) t.textContent=fmtNum(tb.total); }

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
function adjustSheet(){ sheet(`<h2 class="h1" style="margin-bottom:6px">Поправки</h2><p class="muted" style="font-size:14px;margin:0 0 14px">Подгони время под расписание своей мечети.</p>
  <div class="list">${PR.map(p=>`<div class="li"><span class="t">${p.ru}</span><div class="qc"><button data-a="adj" data-v="${p.id}" data-d="-1" aria-label="Минус минута">${ic('minus',18,2)}</button><span>${(S.adj[p.id]>0?'+':'')+(S.adj[p.id]||0)}</span><button data-a="adj" data-v="${p.id}" data-d="1" aria-label="Плюс минута">${ic('plus',18,2)}</button></div></div>`).join('')}</div>
  ${tg&&tg.initData&&CONFIG.apiUrl?`<button class="btn ghost" data-a="adjSend" style="margin-top:14px">${ic('chat',18)}Помочь сделать время точнее</button><p class="muted" style="font-size:12px;margin:8px 4px 0">Отправим разработчику твой город и эти поправки — так время в твоём городе станет точным для всех.</p>`:''}`); }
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
 setSpack:v=>{ S.spack=v; regPack(v); save(); loadSounds(); soundSheet(); setTimeout(()=>{ snd('mark2'); setTimeout(()=>snd('done'),380); },150); },
 share:v=>{ S.flags=S.flags||{}; S.flags.share=1; save(); shareApp(v==='gaza'?'Я помогаю Газе через проверенные фонды — присоединяйся. А ещё тут время намаза, азан и кибла, бесплатно:':null); },
 gzLog:()=>{ sheet(`<div class="col" style="align-items:center;text-align:center;gap:6px;margin-bottom:12px"><span class="gold">${ic('heart',34,1.6)}</span><h2 class="h1">Ты помог Газе</h2><span class="muted" style="font-size:14px">Запиши сумму, если хочешь видеть свой вклад. Это видишь только ты.</span></div>
   <input id="gzSum" class="inp" type="number" inputmode="numeric" min="0" placeholder="Сумма, ₽ (можно пропустить)"><div class="chips" style="margin:10px 0 4px">${[300,500,1000,3000].map(n=>`<button class="chip" data-a="gzPick" data-v="${n}">${fmtNum(n)} ₽</button>`).join('')}</div>
   <button class="btn gold" data-a="gzSave" style="margin-top:10px">${ic('check',18,2.2)}Записать</button>`); },
 gzPick:v=>{ const i=document.getElementById('gzSum'); if(i) i.value=v; hap('select'); },
 gzSave:()=>{ const v=Math.max(0,Math.min(1e7,+(document.getElementById('gzSum').value||0)||0)); S.gz=S.gz||{n:0,sum:0}; S.gz.n++; S.gz.sum+=Math.round(v); S.gz.last=Date.now(); save(); closeSheet(); render(); setTimeout(celebrate,200); },
 sounds:()=>soundSheet(),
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
 target:v=>{ S.tasbih.target=+v; S.tasbih.n=0; save(); render(); snd('tap'); hap('select'); },
 tbReset:()=>{ S.tasbih.n=0; S.tasbih.phase=0; save(); render(); hap('medium'); },
 addCustom:customSheet,
 useCustom:v=>{ S.tasbih.customSel=+v; S.tasbih.n=0; save(); render(); window.scrollTo({top:0,behavior:'smooth'}); },
 useStd:()=>{ S.tasbih.customSel=null; S.tasbih.n=0; S.tasbih.phase=0; save(); render(); window.scrollTo({top:0,behavior:'smooth'}); },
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
 qOpen:v=>{ const [n,a]=String(v).split(':').map(Number); if(!n) return; const same=stack[stack.length-1]==='sura'; qN=n; qJump=a||0; qS().last={n,a:a||1}; save(); closeSheet(); if(same){ navDir=''; render(); if(!qJump) window.scrollTo(0,0); } else push('sura'); },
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
 adj:(v,el)=>{ S.adj[v]=(S.adj[v]||0)+(+el.dataset.d); save(); adjustSheet(); render(); hap('light'); },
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
 toggle:v=>{ S[v]=!S[v]; save(); if(v==='autoNight'){ const want=nightTheme(); if(want!==curTheme){ const sw=document.querySelector('[data-a="toggle"][data-v="autoNight"] .switch'); if(sw) sw.classList.toggle('on',S.autoNight); themeReveal(()=>{ applyTheme(want); try{applyTgColors()}catch(e){} },null,()=>render()); snd('toggle'); hap('light'); return; } } render(); if(v==='soundSilent'){ setSession(); } if(v==='sound'&&S.sound) snd('bead'); else snd('toggle'); if(v==='vibro'&&S.vibro) hap('medium'); if(v==='demo'){ applyTheme(themeFor()); render(); toast(S.demo?'Демо PRO включено':'Демо PRO выключено'); } },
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
function qS(){ S.q=fillDef(S.q||{},{rec:'Alafasy_128kbps',tj:true,tr:true,fs:28,mode:'ayat',last:null}); S.qBm=S.qBm||[]; return S.q; }
function qFont(){ if(qFontOn) return; qFontOn=true; const st=document.createElement('style'); st.textContent=`@font-face{font-family:'Hafs';src:url('${GHS}quran/hafs.woff2') format('woff2');font-display:swap}`; document.head.appendChild(st); }
function qGet(path){ return fetch(GHS+'quran/'+path).then(r=>{ if(!r.ok) throw 0; return r.json(); }); }
function qIndex(){ if(QI) return Promise.resolve(QI); return Promise.all([qGet('index.json'),qGet('tj.json').catch(()=>({}))]).then(([a,b])=>{ QI=a; QEX=b; return QI; }); }
function qSura(n){ if(QC[n]) return Promise.resolve(QC[n]); return qGet(n+'.json').then(d=>(QC[n]=d)); }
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
  const arT=(a)=>tj?a[1]:esc(a[0]);
  // окно аятов: рисуем ~30 вокруг нужного, остальное подгружаем при прокрутке (на слабых телефонах сура аль-Бакара рисовалась 3,6 с)
  const cnt=d.length, st=Math.max(1,(qJump||1)-3), en=Math.min(cnt,st+29); QW={n,a:st,b:en};
  let body;
  if(mode==='mushaf') body=`<div class="card qmus" id="qBody" dir="rtl" lang="ar" style="--qfs:${q.fs}px">${st>1?'':bis}${qChunk(n,st,en)}</div>`;
  else body=`<div id="qBody">${st>1?'':bis}${qChunk(n,st,en)}</div>`;
  body=(st>1?`<button class="qmore" id="qTop" data-a="qMoreUp">${ic('chev',14,2)}Аяты 1–${st-1}</button>`:'')+body+(en<cnt?`<div class="qsent" id="qBot"><span class="qspin"></span></div>`:'');
  return topBar(esc(s[0]),`${esc(s[2])} · ${s[3]} ${plural(s[3],'аят','аята','аятов')}`)+`
  <div class="qtools"><span class="mseg qmode" data-i="${mode==='mushaf'?1:0}"><button data-a="qMode" data-v="ayat" class="${mode!=='mushaf'?'on':''}">Аяты</button><button data-a="qMode" data-v="mushaf" class="${mode==='mushaf'?'on':''}">Мусхаф</button><i></i></span>
   <button class="qtg ${tj?'on':''}" data-a="qTj" aria-pressed="${tj}">Таджвид</button>${mode!=='mushaf'?`<button class="qtg ${q.tr?'on':''}" data-a="qTr" aria-pressed="${q.tr}">Перевод</button>`:''}
   <span style="flex:1"></span><button class="qtg qfs" data-a="qFs" aria-label="Размер текста">Aa</button></div>
  ${tj?`<div class="qleg">${TJ_ORDER.filter(k=>!['s','j','q','F','S'].includes(k)).map(k=>`<button class="qlg" data-a="qRule" data-v="${k}"><i class="qc-${TJR[k][2]}"></i>${TJR[k][0]}</button>`).join('')}</div>`:''}
  <button class="card qplayall tap" data-a="qPlay" data-v="1" data-c="1">${ic('play',18)}<span>Слушать суру · ${esc((QREC.find(r=>r[0]===q.rec)||QREC[0])[1])}</span><span style="flex:1"></span><span class="qrp" id="qRepB" data-a="qRepSet">${(q.rep||1)>1?'повтор ×'+q.rep:'без повтора'}</span><span class="muted" data-a="qRec" style="font-size:12px;text-decoration:underline">чтец</span></button>
  ${body}
  <div class="qnav">${n>1?`<button class="btn ghost" data-a="qOpen" data-v="${n-1}">${ic('chev',16,2)}${esc(QI[n-2][0])}</button>`:'<span></span>'}${n<114?`<button class="btn ghost" data-a="qOpen" data-v="${n+1}">${esc(QI[n][0])}<span style="transform:scaleX(-1);display:flex">${ic('chev',16,2)}</span></button>`:''}</div>
  <p class="muted" style="font-size:11px;margin:14px 4px 0;line-height:1.5">Текст — мусхаф Комплекса короля Фахда (шрифт Uthmanic Hafs). Перевод смыслов — Эльмир Кулиев. Перевод не заменяет арабский текст.</p>`; };

SUB.tajweed=function(){ qFont(); if(!QEX){ qLoadAndRender(qIndex(),'tajweed'); return topBar('Таджвид','правила чтения Корана')+qSkel(); }
  return topBar('Таджвид','правила чтения Корана')+`
  <div class="card" style="margin-bottom:12px;line-height:1.55;font-size:14px">Таджвид — правила, как правильно произносить Коран. В режиме «Таджвид» буквы раскрашены: цвет подсказывает, какое правило здесь работает. Счёт (харакат) — это время одной огласовки, примерно как согнуть палец.</div>
  <div class="stack">${TJ_ORDER.map(k=>{ const r=TJR[k], e=QEX[k]; return `<div class="card qrule"><div class="row" style="gap:10px;align-items:center"><i class="qdot qc-${r[2]}"></i><div class="col" style="flex:1;min-width:0"><b>${r[0]}</b>${r[1]?`<span class="muted" style="font-size:12px">${r[1]}</span>`:''}</div></div><p style="margin:8px 0 0;font-size:14px;line-height:1.5">${r[3]}</p>${e?`<button class="qex" data-a="qOpen" data-v="${e[1]}"><span class="qar qtj" dir="rtl">${e[0]}</span><span class="muted" style="font-size:12px">${e[1].replace(':',', аят ')}</span></button>`:''}</div>`; }).join('')}</div>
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
  fetch(`https://api.quran.com/api/v4/tafsirs/170/by_ayah/${n}:${i}`).then(r=>r.json()).then(d=>{ const el=document.getElementById('qTf'); if(!el) return; const t=((d.tafsir&&d.tafsir.text)||'').replace(/<(?!\/?p\b)[^>]*>/g,'').replace(/<p\b[^>]*>/gi,'<p>').trim(); /* только чистые <p>, без атрибутов */ el.innerHTML=t?(/<p/.test(t)?t:'<p>'+esc(t)+'</p>'):'<p class="muted">Для этого аята тафсира нет — смотри соседние аяты.</p>'; }).catch(()=>{ const el=document.getElementById('qTf'); if(el) el.innerHTML='<p class="muted">Не удалось загрузить. Проверь интернет.</p>'; }); }
function qAyahSheet(n,i){ const a=QC[n]&&QC[n].a[i-1]; if(!a) return; sheet(`<p class="muted" style="font-size:12px;margin:0 0 6px">${esc(QI[n-1][0])}, аят ${i}</p><p class="qar qtj" dir="rtl" style="--qfs:28px;margin:0 0 10px">${a[1]}</p><p style="font-size:15px;line-height:1.55;margin:0 0 16px">${esc(a[2])}</p>
  <div class="grid2"><button class="btn gold" data-a="qPlay" data-v="${i}" style="height:46px">${ic('play',17)}Слушать</button><button class="btn ghost" data-a="qTafsir" data-v="${i}" style="height:46px">${ic('book',17)}Тафсир</button></div>`); }
function qChunk(n,from,to){ const q=qS(), d=QC[n].a, tj=q.tj, arT=a=>tj?a[1]:esc(a[0]);
  if(q.mode==='mushaf'){ let pg=from>1?d[from-2][3]:d[0][3], h=`<p class="qar ${tj?'qtj':''}">`; for(let i=from-1;i<to;i++){ const a=d[i]; if(a[3]!==pg){ h+=`</p><div class="qpg" dir="ltr"><span>страница ${a[3]}</span></div><p class="qar ${tj?'qtj':''}">`; pg=a[3]; } h+=`<span class="qma" id="ay-${i+1}" data-a="qAyah" data-v="${i+1}">${arT(a)} <span class="qend">${AR_D(i+1)}</span></span> `; } return h+'</p>'; }
  let h=''; for(let i=from-1;i<to;i++){ const a=d[i]; h+=`<div class="qay" id="ay-${i+1}"><div class="qah"><span class="qno">${i+1}</span>${a[5]?'<span class="qsj">сажда</span>':''}<span style="flex:1"></span><button class="qib" data-a="qPlay" data-v="${i+1}" aria-label="Слушать аят ${i+1}">${ic('play',16)}</button><button class="qib" data-a="qTafsir" data-v="${i+1}" aria-label="Тафсир">${ic('book',17)}</button><button class="qib ${S.qBm.includes(n+':'+(i+1))?'on':''}" data-a="qMark" data-v="${i+1}" aria-label="Закладка">${ic('bookmark',17)}</button></div><p class="qar ${tj?'qtj':''}" dir="rtl" lang="ar" style="--qfs:${q.fs}px">${arT(a)} <span class="qend">${AR_D(i+1)}</span></p>${q.tr?`<p class="qtr">${esc(a[2])}</p>`:''}</div>`; } return h; }
function qMoreDown(k){ const n=QW.n, d=QC[n]; if(!d||QW.b>=d.a.length) return; const to=Math.min(d.a.length,Math.max(QW.b+40,k||0)), body=document.getElementById('qBody'); if(!body) return; body.insertAdjacentHTML('beforeend',qChunk(n,QW.b+1,to)); QW.b=to; if(to>=d.a.length){ const s=document.getElementById('qBot'); if(s) s.remove(); } }
function qMoreUp(){ const n=QW.n, d=QC[n]; if(!d||QW.a<=1) return; const from=Math.max(1,QW.a-40), body=document.getElementById('qBody'); if(!body) return; const h0=document.documentElement.scrollHeight, y0=scrollY;
  const s=QI[n-1], bis=from===1&&s[6]?`<div class="qbis qar">بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ</div>`:''; body.insertAdjacentHTML('afterbegin',bis+qChunk(n,from,QW.a-1)); QW.a=from;
  window.scrollTo(0,y0+(document.documentElement.scrollHeight-h0)); // iOS не держит позицию сам
  const t=document.getElementById('qTop'); if(t){ if(from<=1) t.remove(); else t.innerHTML=ic('chev',14,2)+'Аяты 1–'+(from-1); } }
function qBindIO(){ if(qIO){ qIO.disconnect(); qIO=null; } const bot=document.getElementById('qBot'); if(!bot||!('IntersectionObserver' in window)) return; qIO=new IntersectionObserver(es=>es.forEach(e=>{ if(e.isIntersecting){ qMoreDown(); const b=document.getElementById('qBot'); if(!b&&qIO){ qIO.disconnect(); qIO=null; } } }),{rootMargin:'1400px 0px'}); qIO.observe(bot); }
function qEnsure(i){ if(QW.n!==qN||!QC[qN]) return; if(i>QW.b) qMoreDown(i+5); else if(i<QW.a){ qJump=i; render(); } }
function qTopAyah(){ const els=document.querySelectorAll('#view .qay,#view .qma'); for(const e of els){ if(e.getBoundingClientRect().bottom>110) return +e.id.slice(3); } return 0; }
function qAfterRender(){ const top=stack[stack.length-1]; if(top!=='sura'&&qIO){ qIO.disconnect(); qIO=null; } if(top==='sura'&&QC[qN]){ qBindIO(); if(qJump){ const el=document.getElementById('ay-'+qJump); qJump=0; if(el){ const y=el.getBoundingClientRect().top+scrollY-96; window.scrollTo(0,Math.max(0,y)); el.classList.add('flash'); setTimeout(()=>el.classList.remove('flash'),1400); } } qpMark(); }
  const f=document.getElementById('qFind'); if(f&&!f._on){ f._on=1; f.addEventListener('input',()=>{ const q=f.value.trim().toLowerCase(); document.querySelectorAll('#qList .qli').forEach(b=>{ b.style.display=!q||b.dataset.f.includes(q)?'':'none'; }); }); } }
let qScT=null; addEventListener('scroll',()=>{ if(stack[stack.length-1]!=='sura'||!QC[qN]) return; clearTimeout(qScT); qScT=setTimeout(()=>{ const k=qTopAyah(); if(k){ qS().last={n:qN,a:k}; save(); } },600); },{passive:true});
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
/* ---------- старт ---------- */
let lastPt={x:innerWidth-40,y:80}; document.addEventListener('pointerdown',e=>{ lastPt={x:e.clientX,y:e.clientY}; },true);
// смена темы: новая тема применяется сразу к живому интерфейсу (всё нажимается), а сверху на полсекунды
// лежит снимок старого вида, в котором от точки касания растёт круглое «окно» — как в референсе, но без блокировки
function themeReveal(fn,pt,after){ pt=pt||lastPt; const old=curTheme;
  if(RM()||!document.body.animate){ fn(); if(after) after(); return; }
  document.querySelectorAll('.thx').forEach(e=>e.remove());
  const ov=document.createElement('div'); ov.className='thx'+(document.body.classList.contains('hs-glass')?' hs-glass':'');
  const T=THEMES[old]||{}; for(const k in T){ if(k!=='ru') ov.style.setProperty('--'+k,T[k]); }
  const glow=document.createElement('div'); glow.className='thxg'; ov.appendChild(glow);
  const sy=window.scrollY, app=document.getElementById('app').cloneNode(true); app.querySelectorAll('#view>*').forEach((e,i)=>{ const src=document.querySelectorAll('#view>*')[i]; if(src){ const r=src.getBoundingClientRect(); if(r.bottom<-50||r.top>innerHeight+50) e.style.visibility='hidden'; } }); app.style.cssText=`position:absolute;left:0;right:0;top:${-sy}px`; ov.appendChild(app);
  const tb=document.getElementById('tabs').cloneNode(true); ov.appendChild(tb);
  ov.querySelectorAll('[id]').forEach(e=>e.setAttribute('data-id',e.id)); ['app','tabs'].forEach(i=>{});
  document.body.appendChild(ov);
  fn(); if(after) after();
  const R=Math.hypot(Math.max(pt.x,innerWidth-pt.x),Math.max(pt.y,innerHeight-pt.y))+4, t0=performance.now(), D=440;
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
let hidAt=0; document.addEventListener('visibilitychange',()=>{ if(document.hidden){ hidAt=mono(); return; } marksPull(); if(hidAt&&mono()-hidAt>60e3&&!document.querySelector('#sheet.open')){ try{ render(); }catch(e){ errLog(e,'render'); } } });
function tick(){ try{ adhanCheck(); syncNight(); }catch(e){ errLog(e,'tick'); } if(tab!=='home'||stack.length) return; const np=nextPrayer(), n=document.getElementById('np-name'); if(!n) return;
  if(n.textContent!==np.p.ru){ render(); return; } document.getElementById('np-time').textContent=hm(np.at); document.getElementById('np-left').textContent=leftStr(np.left); paintSky(); }
// облегчённый режим: на слабых Android стекло (размытие) и мерцание звёзд дают рывки при прокрутке
function weakDevice(){ try{ const m=navigator.deviceMemory, c=navigator.hardwareConcurrency, a=/Android/i.test(navigator.userAgent); return !!((m&&m<=3)||(a&&c&&c<=4)); }catch(e){ return false; } }
function liteOn(){ const v=S.ui.lite||'auto'; return v==='on'||(v==='auto'&&weakDevice()); }
function applyStyle(){ document.body.classList.toggle('lite',liteOn()); const g=(S.ui.style||'glass')==='glass'; document.body.classList.toggle('hs-glass',g); document.body.classList.toggle('hs-arT',g); }
function init(){ applyStyle();
  regPack(S.spack||'soft'); applyTheme(themeFor()); setSession();
  if(tg){ try{ tg.ready(); tg.expand(); if(tgv('6.1')){ applyTgColors(); tg.BackButton.onClick(()=>{ if(document.getElementById('sheet').classList.contains('locked')) return; if(document.getElementById('drawer').classList.contains('open')) closeDrawer(); else if(document.getElementById('sheet').classList.contains('open')) closeSheet(); else pop(); }); }  if(tgv('7.7')) tg.disableVerticalSwipes(); if(tgv('8.0')) tg.onEvent('activated',()=>setTimeout(gzResume,400)); }catch(e){ errLog(e,'tgInit'); } cloudPull(); }
  if(S.pro&&S.proUntil&&S.proUntil<Date.now()){ S.pro=false; save(); }
  syncNight(null,true); render(); if(NATIVE) applyTheme(curTheme);
  if(!NATIVE&&'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{}); setTimeout(checkAch,1500); (window.requestIdleCallback||(f=>setTimeout(f,2500)))(()=>{ try{ const dp=document.querySelector('#drawer .dp'); if(dp&&!document.getElementById('drawer').classList.contains('open')&&!dp._h){ const h=drawerHTML(); dp.innerHTML=h; dp._h=h; } }catch(e){ errLog(e,'drawerWarm'); } },{timeout:4000}); setInterval(tick,15000); setTimeout(()=>syncServer(true),1500); setTimeout(()=>marksPull(),1200); if(NATIVE){ setTimeout(()=>nativeSchedule(true).catch(()=>{}),1200); document.addEventListener('visibilitychange',()=>{ if(!document.hidden) nativeSchedule(true).catch(()=>{}); }); }
  document.addEventListener('visibilitychange',()=>{ if(!document.hidden){ render(); if(S.gzPending) setTimeout(gzResume,500); } });
  try{ const go=new URLSearchParams(location.search).get('go')||(tg&&tg.initDataUnsafe&&tg.initDataUnsafe.start_param)||'';
    if(go==='azkar-morning'||go==='azkar-evening'){ zkTab=go==='azkar-morning'?'morning':'evening'; go_t('azkar'); } else if(go==='gaza') go_t('gaza'); }catch(e){ errLog(e,'startParam'); }
  if(CONFIG.beta&&!(S.betaOK&&S.betaOK.v===CONFIG.docsV)) setTimeout(betaSheet,400);
  else if(!S.onboarded){ S.seenV=APPV; setTimeout(()=>madhabSheet(true),400); }
  else if(S.seenV!==APPV) setTimeout(whatsNew,900);
}
init();
