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
// За полярным кругом (|широта| > 65,5°) восход и Магриб считаем по настоящей широте — по реальному солнцу.
// Только в дни, когда солнце не встаёт или не садится (полярная ночь/день), или Асра по тени нет,
// берём расчёт для 65,5° — ближайшей широты, где все намазы ещё различимы.
function calcTimes(y,m,d,L0,o){
  if(Math.abs(L0.lat)<=65.5) return calcTimesAt(y,m,d,L0,o);
  const r=calcTimesAt(y,m,d,L0,o), ok=['fajr','sunrise','dhuhr','asr','maghrib','isha'].every(k=>isFinite(r[k]))&&r.fajr<r.sunrise&&r.sunrise<r.dhuhr&&r.dhuhr<r.asr&&r.asr<r.maghrib&&r.maghrib<r.isha;
  return ok?r:calcTimesAt(y,m,d,Object.assign({},L0,{lat:L0.lat>0?65.5:-65.5}),o); }
function calcTimesAt(y,m,d,L,o){ o=o||{};
  const lat=L.lat, lng=L.lng, tz=L.tz, asrF=o.madhab==='hanafi'?2:1;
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
  appName: 'Mihrab',
  auth: null, // Supabase Auth. Настройки публичного клиента — см. ACCOUNT.md
  docsV: '2.8.1',

  botAppUrl: 'https://t.me/Namaztreker_bot/app',
  apiUrl: '',              // сервер бота (Netlify Functions): азан в Telegram, донат звёздами
  instagram: '',
};
// Голоса азана: источник и условия распространения уточняются, файлы в папке adhan/
const ADHANS = [
  {id:'makkah',ru:'Мекка, аль-Масджид аль-Харам',sub:'Классический азан Мекки',file:'adhan/makkah.mp3',credit:'Требует подтверждения'},
  {id:'aqsa',ru:'Аль-Акса, Иерусалим',sub:'Азан мечети аль-Акса',file:'adhan/aqsa.mp3',credit:'Требует подтверждения'},
  {id:'qatami',ru:'Насер аль-Катами',sub:'Мягкий, короткий',file:'adhan/qatami.mp3',credit:'Требует подтверждения'},
  {id:'hamathani',ru:'Маджид аль-Хамазани',sub:'Протяжный',file:'adhan/hamathani.mp3',credit:'Требует подтверждения'},
  {id:'imadi',ru:'Ахмад аль-Имади',sub:'Чистый и звонкий',file:'adhan/imadi.mp3',credit:'Требует подтверждения'},
  {id:'slimane',ru:'Мухтар Хадж Слиман',sub:'Спокойный',file:'adhan/slimane.mp3',credit:'Требует подтверждения'}
];
// Для Фаджра — азан Мишари аль-Афаси со словами «ас-саляту хайрун мин ан-наум»
const ADHAN_FAJR = {id:'afasy_fajr',ru:'Мишари аль-Афаси (Фаджр)',file:'adhan/afasy_fajr.mp3'};
const ASMA=[["الرَّحْمَنُ","Ар-Рахман","Милостивый — милость Его объемлет всё в этом мире"],["الرَّحِيمُ","Ар-Рахим","Милосердный — особая милость верующим в Вечной жизни"],["الْمَلِكُ","Аль-Малик","Царь, Властелин всего сущего"],["الْقُدُّوسُ","Аль-Куддус","Святой, Пречистый от всякого недостатка"],["السَّلاَمُ","Ас-Салям","Мир, Дарующий мир и безопасность"],["الْمُؤْمِنُ","Аль-Му'мин","Верный, Дарующий веру и безопасность"],["الْمُهَيْمِنُ","Аль-Мухаймин","Хранитель, Охраняющий и наблюдающий"],["الْعَزِيزُ","Аль-Азиз","Могущественный, Непобедимый"],["الْجَبَّارُ","Аль-Джаббар","Всепокоряющий, Исправляющий"],["الْمُتَكَبِّرُ","Аль-Мутакаббир","Превосходящий, Величественный"],["الْخَالِقُ","Аль-Халик","Творец"],["الْبَارِئُ","Аль-Бари","Создающий из ничего"],["الْمُصَوِّرُ","Аль-Мусаввир","Придающий облик"],["الْغَفَّارُ","Аль-Гаффар","Многопрощающий"],["الْقَهَّارُ","Аль-Каххар","Господствующий над всем"],["الْوَهَّابُ","Аль-Ваххаб","Дарующий без меры"],["الرَّزَّاقُ","Ар-Раззак","Наделяющий уделом"],["الْفَتَّاحُ","Аль-Фаттах","Открывающий двери блага"],["اَلْعَلِيْمُ","Аль-Алим","Всезнающий"],["الْقَابِضُ","Аль-Кабид","Сжимающий удел по Своей мудрости"],["الْبَاسِطُ","Аль-Басит","Расширяющий удел"],["الْخَافِضُ","Аль-Хафид","Принижающий"],["الرَّافِعُ","Ар-Рафи","Возвышающий"],["الْمُعِزُّ","Аль-Муизз","Дарующий честь и силу"],["المُذِلُّ","Аль-Музилль","Лишающий чести"],["السَّمِيعُ","Ас-Сами","Всеслышащий"],["الْبَصِيرُ","Аль-Басир","Всевидящий"],["الْحَكَمُ","Аль-Хакам","Судья"],["الْعَدْلُ","Аль-Адль","Справедливый"],["اللَّطِيفُ","Аль-Латиф","Добрый, Знающий тончайшее"],["الْخَبِيرُ","Аль-Хабир","Ведающий"],["الْحَلِيمُ","Аль-Халим","Выдержанный, Кроткий"],["الْعَظِيمُ","Аль-Азым","Великий"],["الْغَفُورُ","Аль-Гафур","Прощающий"],["الشَّكُورُ","Аш-Шакур","Благодарный, Щедро вознаграждающий"],["الْعَلِيُّ","Аль-Алий","Высочайший"],["الْكَبِيرُ","Аль-Кабир","Большой, Великий"],["الْحَفِيظُ","Аль-Хафиз","Хранитель"],["المُقيِت","Аль-Мукит","Питающий, Дающий силы"],["الْحسِيبُ","Аль-Хасиб","Достаточный, Ведущий счёт"],["الْجَلِيلُ","Аль-Джалиль","Величественный"],["الْكَرِيمُ","Аль-Карим","Щедрый"],["الرَّقِيبُ","Ар-Ракиб","Наблюдающий"],["الْمُجِيبُ","Аль-Муджиб","Отвечающий на мольбы"],["الْوَاسِعُ","Аль-Васи","Всеобъемлющий"],["الْحَكِيمُ","Аль-Хаким","Мудрый"],["الْوَدُودُ","Аль-Вадуд","Любящий"],["الْمَجِيدُ","Аль-Маджид","Славный"],["الْبَاعِثُ","Аль-Баис","Воскрешающий"],["الشَّهِيدُ","Аш-Шахид","Свидетель"],["الْحَقُّ","Аль-Хакк","Истина"],["الْوَكِيلُ","Аль-Вакиль","Попечитель, На Которого уповают"],["الْقَوِيُّ","Аль-Кавий","Сильный"],["الْمَتِينُ","Аль-Матин","Твёрдый, Непоколебимый"],["الْوَلِيُّ","Аль-Валий","Покровитель"],["الْحَمِيدُ","Аль-Хамид","Достохвальный"],["الْمُحْصِي","Аль-Мухси","Ведущий счёт всему"],["الْمُبْدِئُ","Аль-Мубди","Начинающий творение"],["الْمُعِيدُ","Аль-Муид","Возвращающий к жизни"],["الْمُحْيِي","Аль-Мухйи","Оживляющий"],["اَلْمُمِيتُ","Аль-Мумит","Умерщвляющий"],["الْحَيُّ","Аль-Хайй","Живой"],["الْقَيُّومُ","Аль-Кайюм","Вседержитель, Самосущий"],["الْوَاجِدُ","Аль-Ваджид","Находящий, Ни в чём не нуждающийся"],["الْمَاجِدُ","Аль-Маджид","Преславный"],["الْواحِدُ","Аль-Вахид","Единый"],["اَلاَحَدُ","Аль-Ахад","Единственный"],["الصَّمَدُ","Ас-Самад","Вечный, Самодостаточный"],["الْقَادِرُ","Аль-Кадир","Всемогущий"],["الْمُقْتَدِرُ","Аль-Муктадир","Всесильный"],["الْمُقَدِّمُ","Аль-Мукаддим","Выдвигающий вперёд"],["الْمُؤَخِّرُ","Аль-Муаххир","Отодвигающий назад"],["الأوَّلُ","Аль-Авваль","Первый"],["الآخِرُ","Аль-Ахир","Последний"],["الظَّاهِرُ","Аз-Захир","Явный"],["الْبَاطِنُ","Аль-Батын","Скрытый"],["الْوَالِي","Аль-Вали","Правитель"],["الْمُتَعَالِي","Аль-Мутаали","Возвышенный над всем"],["الْبَرُّ","Аль-Барр","Благой, Творящий добро"],["التَّوَابُ","Ат-Тавваб","Принимающий покаяние"],["الْمُنْتَقِمُ","Аль-Мунтакым","Воздающий по справедливости"],["العَفُوُّ","Аль-Афувв","Стирающий грехи"],["الرَّؤُوفُ","Ар-Рауф","Сострадательный"],["مَالِكُ الْمُلْكِ","Маликуль-Мульк","Владыка царства"],["ذُوالْجَلاَلِ وَالإكْرَامِ","Зуль-Джаляли валь-Икрам","Обладатель величия и щедрости"],["الْمُقْسِطُ","Аль-Муксит","Беспристрастный"],["الْجَامِعُ","Аль-Джами","Собирающий"],["الْغَنِيُّ","Аль-Ганий","Богатый, Ни в чём не нуждающийся"],["الْمُغْنِي","Аль-Мугни","Обогащающий"],["اَلْمَانِعُ","Аль-Мани","Удерживающий, Ограждающий"],["الضَّارَّ","Ад-Дарр","Посылающий испытание по Своей мудрости"],["النَّافِعُ","Ан-Нафи","Приносящий пользу"],["النُّورُ","Ан-Нур","Свет"],["الْهَادِي","Аль-Хади","Ведущий прямым путём"],["الْبَدِيعُ","Аль-Бади","Создающий невиданное"],["اَلْبَاقِي","Аль-Баки","Вечный"],["الْوَارِثُ","Аль-Варис","Наследующий всё"],["الرَّشِيدُ","Ар-Рашид","Направляющий к верному"],["الصَّبُورُ","Ас-Сабур","Терпеливый"]];
/* ================================================================================ */

const GHS=window.mihrabAssets||'';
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
  log:{}, pro:false, proUntil:null,  sound:true, vibro:true, theme:'desert', mode:'auto', dayTheme:'white', nightTheme:'desert', mode25:1, hero:'sky', az:false, fri:true, autoNight:false, fast:{log:{},qada:0}, ach:{}, flags:{}, ui:{jamaat:true,quick:true,tools:true,labels:true,w:['timeline','ayah','quran','sunnah','calendar'],style:'glass'},  khatm:[],
  tasbih:{n:0,target:33,phase:0,total:0,custom:[],customSel:null}, zk:{}, qada:{fajr:0,dhuhr:0,asr:0,maghrib:0,isha:0,witr:0},
  travel:false, remind:{on:{fajr:true,dhuhr:true,asr:true,maghrib:true,isha:true},before:0}, adhan:{voice:'',app:true}, notify:false, celebrate:false, updated:0 };
const clone=o=>JSON.parse(JSON.stringify(o));
let S=load();
const isLightT=id=>id==='white'||id==='sand';
function load(){ let r=null; try{ r=localStorage.getItem(KEY); if(r) return migrate(JSON.parse(r)); }catch(e){ errLog(e,'load');
  // сохраняем нечитаемую копию, чтобы данные можно было восстановить вручную, а не потерять при первом сохранении
  try{ if(r&&!localStorage.getItem(KEY+'_broken')) localStorage.setItem(KEY+'_broken',r); }catch(_){} } return clone(DEF); }

function migrate(raw){ const o=Object.assign(clone(DEF),raw); if((o.v||0)<3){ o.method='auto'; o.v=3; } if((o.v||0)<4){ if(o.theme==='emerald') o.theme='sand'; o.hero=o.hero||'sky'; o.v=4; } o.tasbih=Object.assign(clone(DEF.tasbih),o.tasbih); o.ui=Object.assign(clone(DEF.ui),o.ui); if(!o.q25){ if(Array.isArray(o.ui.w)&&!o.ui.w.includes('quran')) o.ui.w.unshift('quran'); o.q25=1; } if(!o.q27){ if(Array.isArray(o.ui.w)){ ['ayah','timeline'].forEach(k=>{ if(!o.ui.w.includes(k)) o.ui.w.unshift(k); }); } o.q27=1; } if(!o.theme23){ o.theme='desert'; o.theme23=1; } if(!o.mode25){ const lt=isLightT(o.theme); o.dayTheme=lt?o.theme:'white'; o.nightTheme=lt?'desert':o.theme; o.mode=o.autoNight?'auto':(lt?'day':'night'); o.mode25=1; } if(!Array.isArray(o.ui.w)) o.ui.w=['sunnah','calendar']; o.sun=o.sun||{}; o.adhan=Object.assign(clone(DEF.adhan),o.adhan||{}); o.log=o.log||{}; o.logT=o.logT||{}; o.fast=Object.assign(clone(DEF.fast),o.fast||{}); o.fast.log=o.fast.log||{}; o.fastT=o.fastT||{}; for(const k of ['spack','beadSnd','bead23','snd3','soundSilent']) delete o[k]; return o; }
function save(){
 setTimeout(checkAch,60); S.updated=Date.now();
 try{natSync();}catch(e){errLog(e,'notifications');}
 try{localStorage.setItem(KEY,JSON.stringify(S));}
 catch(e){errLog(e,'storage');toast('Не удалось сохранить прогресс. Сделайте резервную копию.');}
}
const isPro=()=>true; // приложение полностью бесплатное

/* ---------- темы оформления ---------- */
const DARKTILE='invert(1) hue-rotate(180deg) brightness(.85) contrast(.9) saturate(.5) sepia(.15)';
const THEMES={
 emerald:{ru:'Изумруд',bg:'#0A1A16',bg2:'#0D201B',card:'#10261F',card2:'#143029',bgc:'10 26 22',fgc:'243 235 221',accc:'217 184 113',gold:'#D9B871',gold2:'#F0D79A',onacc:'#0A1A16',text:'#F3EBDD',muted:'#A9B5AE',muted2:'#7F8F87',tilef:DARKTILE},
 midnight:{ru:'Полночь',bg:'#0A0F24',bg2:'#0E1430',card:'#121A3A',card2:'#18224A',bgc:'10 15 36',fgc:'236 240 255',accc:'184 196 255',gold:'#B8C4FF',gold2:'#DCE2FF',onacc:'#0A0F24',text:'#ECF0FF',muted:'#A3ABCC',muted2:'#7C84A6',tilef:DARKTILE},
 onyx:{ru:'Оникс',bg:'#000000',bg2:'#0A0A0A',card:'#111111',card2:'#1A1A1A',bgc:'0 0 0',fgc:'245 240 230',accc:'224 190 120',gold:'#E0BE78',gold2:'#F2D9A4',onacc:'#000000',text:'#F5F0E6',muted:'#A6A39C',muted2:'#7C7973',tilef:DARKTILE},
 azure:{ru:'Лазурь',bg:'#061820',bg2:'#0A1F29',card:'#0D2833',card2:'#123341',bgc:'6 24 32',fgc:'232 246 245',accc:'111 211 201',gold:'#6FD3C9',gold2:'#B5EDE6',onacc:'#061820',text:'#E8F6F5',muted:'#9DB9BC',muted2:'#739196',tilef:DARKTILE},
 desert:{ru:'Пустыня',bg:'#16110B',bg2:'#1C150E',card:'#231A12',card2:'#2D2218',bgc:'22 17 11',fgc:'246 236 220',accc:'227 178 107',gold:'#E3B26B',gold2:'#F3D3A2',onacc:'#16110B',text:'#F6ECDC',muted:'#B9AA95',muted2:'#8E806C',tilef:DARKTILE},
 white:{ru:'Белый и оранжевый',bg:'#F6F4F1',bg2:'#FFFFFF',card:'#FFFFFF',card2:'#FFF1E4',bgc:'246 244 241',fgc:'26 26 26',accc:'196 78 5',gold:'#C44E05',gold2:'#A34000',onacc:'#FFFFFF',text:'#1A1A1A',muted:'#6E6A66',muted2:'#77726D',tilef:'saturate(.6)'},
 sand:{ru:'Песок',bg:'#F4EEE3',bg2:'#FBF7F0',card:'#FFFDF8',card2:'#F1E8DA',bgc:'244 238 227',fgc:'30 38 33',accc:'169 82 46',gold:'#A9522E',gold2:'#8A3F20',onacc:'#FFFDF8',text:'#1E2621',muted:'#5F625C',muted2:'#85877F',tilef:'saturate(.7) sepia(.12)'}
};
let curTheme='emerald', previewT=null;
function applyTheme(id){ const t=THEMES[id]||THEMES.desert; curTheme=id; const st=document.documentElement.style; for(const k in t){ if(k!=='ru') st.setProperty('--'+k,t[k]); } document.documentElement.style.colorScheme=(id==='sand'||id==='white')?'light':'dark'; document.documentElement.dataset.scheme=(id==='sand'||id==='white')?'light':'dark'; try{ const SA=NP('SafeArea'); if(SA) SA.setSystemBarsStyle({style:(id==='sand'||id==='white')?'LIGHT':'DARK'}); }catch(e){} applyTgColors(); }
function applyTgColors(){ if(!tgv('6.1')) return; const t=THEMES[curTheme]||THEMES.emerald; try{ tg.setHeaderColor(t.bg); tg.setBackgroundColor(t.bg); if(tgv('7.10')) tg.setBottomBarColor(t.bg2); }catch(e){} }
const cssv=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
// Password and CryptoKey remain in this session only. Never include location, identity or consents.
const backupFields=['log','seriesAfter','exOn','exFrom','tasbih','zk','fast','qada','ach','qBm','q','kh','khatm'];
const backupLimit=8*1024*1024;
async function backupKey(pass,salt){
 const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function backupZip(bytes,unzip){
 const input=new Blob([bytes]).stream().pipeThrough(unzip?new DecompressionStream('gzip'):new CompressionStream('gzip'));
 const reader=input.getReader(),blocks=[];let total=0;
 for(;;){
  const {done,value}=await reader.read();if(done)break;
  total+=value.length;
  if(total>backupLimit){await reader.cancel();throw Error('size');}
  blocks.push(value);
 }
 return new Uint8Array(await new Blob(blocks).arrayBuffer());
}
async function sealProgress(state,pass){
 if(pass.length<12)throw Error('password');
 const data={};
 for(const k of backupFields)if(state[k]!==undefined)data[k]=state[k];
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
 const raw=new TextEncoder().encode(JSON.stringify({version:1,saved:Date.now(),data}));
 if(raw.length>backupLimit)throw Error('size');
 const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},await backupKey(pass,salt),await backupZip(raw,false));
 const bytes=new Uint8Array(await new Blob([salt,iv,encrypted]).arrayBuffer());
 let text='';
 for(let i=0;i<bytes.length;i+=16000)text+=String.fromCharCode(...bytes.subarray(i,i+16000));
 return 'MIHRAB1.'+btoa(text);
}
async function openProgress(code,pass){
 if(!code.startsWith('MIHRAB1.')||code.length>backupLimit*2)throw Error('format');
 const bytes=Uint8Array.from(atob(code.slice(8)),c=>c.charCodeAt(0));
 const decrypted=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(16,28)},await backupKey(pass,bytes.slice(0,16)),bytes.slice(28));
 const doc=JSON.parse(new TextDecoder().decode(await backupZip(decrypted,true)),(k,v)=>{
  if(['__proto__','constructor','prototype'].includes(k))throw Error('unsafe');
  return v;
 });
 if(doc.version!==1||!doc.data?.log||!Array.isArray(doc.data.tasbih?.custom)||Object.keys(doc.data).some(k=>!backupFields.includes(k)))throw Error('format');
 return doc;
}
function backupSheet(){
 sheet(`<h2 class="h1">Резервная копия</h2>
 <p>Для смены телефона сохраните файл и откройте его на новом устройстве. В копии будут намазы, зикры, тасбих, посты и прогресс чтения. Координаты в неё не входят.</p>
 <p class="muted">Пароль от 12 символов. Восстановить его нельзя. Используйте только свою копию.</p>
 <input id="vaultPass" class="inp" type="password" placeholder="Пароль копии" autocomplete="off" aria-label="Пароль копии">
 <button class="btn gold" id="vaultMake" style="margin:12px 0">Создать копию</button>
 ${tgv('6.9')&&tg.CloudStorage?'<button class="btn ghost" id="vaultLegacy">Получить прежнюю копию из Telegram</button><p class="muted">Только чтение по вашему запросу. Укажите пароль для шифрования полученной копии. Старые данные не удаляются.</p>':''}
 <a id="vaultSave" hidden class="gold">Скачать файл Mihrab</a>
 <p><label>Открыть файл с другого устройства<input id="vaultFile" type="file" style="width:100%;margin-top:8px"></label></p>
 <textarea id="vaultCode" class="inp" rows="2" placeholder="Или вставьте код копии" aria-label="Код копии"></textarea>
 <button class="btn ghost" id="vaultRestore">Проверить и восстановить</button>
 <p role="status" id="vaultStatus" class="muted"></p><button class="btn ghost" hidden id="vaultConfirm" style="display:none">Заменить текущий прогресс</button>
 <details style="margin-top:16px"><summary>Управление серией</summary><button class="btn ghost" style="margin-top:16px" id="seriesReset">Начать новую серию со следующего дня</button>
 <button class="btn ghost" id="seriesConfirm" style="display:none">Обнулить серию и рекорд, сохранить журнал</button></details>`);
 document.getElementById('seriesReset').onclick=()=>{document.getElementById('seriesConfirm').style.display='';};
 document.getElementById('seriesConfirm').onclick=()=>{S.seriesAfter=pday().key;save();closeSheet();render();toast('Журнал сохранён. Новая серия начнётся завтра');};
 const el=id=>document.getElementById('vault'+id);
 const pwd=el('Pass'),code=el('Code'),status=el('Status'),link=el('Save'),confirm=el('Confirm'),file=el('File');
 let pending=null,busy=false;
 const reset=()=>{pending=null;confirm.hidden=true;confirm.style.display='none';link.hidden=true;link.removeAttribute('href');status.textContent='';};
 code.oninput=pwd.oninput=reset;
 file.onchange=async()=>{reset();code.value='';const f=file.files[0];if(!f)return;
  if(f.size>backupLimit*2){status.textContent='Файл слишком большой';return;}
  try{code.value=await f.text();}catch(e){status.textContent='Не удалось прочитать файл';}};
 async function run(make,legacy=false){
  if(busy)return;reset();
  if(pwd.value.length<12){status.textContent='Нужно не менее 12 символов';return;}
  busy=true;status.textContent='Обработка на устройстве…';
  try{
   if(make){
    const pass=pwd.value;const value=await sealProgress(legacy?await readPreviousProgress(tg.CloudStorage):S,pass);
    link.download='Mihrab-'+new Date().toISOString().slice(0,10)+'.mihrab';
    link.href='data:application/octet-stream;base64,'+btoa(value);link.hidden=false;code.value=value;
    status.textContent='Скачайте файл или скопируйте код в надёжное место. Он не отправлен на сервер.';
   }else{
    const before=JSON.stringify(S);const doc=await openProgress(code.value.trim(),pwd.value);
    pending={before,doc};status.textContent='Копия от '+new Date(doc.saved).toLocaleString('ru-RU')+'. Дней в журнале: '+Object.keys(doc.data.log).length+'. Все текущие записи будут заменены. Сохраните их отдельно.';
    confirm.hidden=false;confirm.style.display='';
   }
  }catch(e){status.textContent=legacy?'Не удалось получить целую копию Telegram. Прогресс не изменён.':make?'Не удалось создать копию. Проверьте поддержку шифрования и сжатия.':'Проверьте пароль и код копии. Данные не изменены.';}
  finally{busy=false;pwd.value='';}
 }
 if(el('Legacy'))el('Legacy').onclick=()=>run(true,true);
 el('Make').onclick=()=>run(true);el('Restore').onclick=()=>run(false);
 confirm.onclick=()=>{
  if(!pending)return;
  if(JSON.stringify(S)!==pending.before){reset();status.textContent='Прогресс изменился. Проверьте копию повторно.';return;}
  try{
   const next=clone(S);for(const k of backupFields)delete next[k];
   const restored=migrate({...next,...pending.doc.data,updated:Date.now(),logT:{},fastT:{}});
   localStorage.setItem(KEY,JSON.stringify(restored));S=restored;
  }catch(e){status.textContent='Не удалось записать копию. Исходные данные сохранены.';return;}
  reset();closeSheet();render();toast('Прогресс восстановлен');
 };
}
// One-way migration: read only on explicit request. No writes or deletion on Telegram.
async function readPreviousProgress(store){
 const read=keys=>new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('timeout')),12000);
  store.getItems(keys,(err,value)=>{clearTimeout(timer);if(err||!value)reject(Error('storage'));else resolve(value);});
 });
 const meta=await read(['nz2_n','namaz_v1']);
 let raw=meta.namaz_v1;
 if(meta.nz2_n){
  const {n,len}=JSON.parse(meta.nz2_n);
  if(!Number.isInteger(n)||n<1||n>1023)throw Error('format');
  const keys=Array.from({length:n},(_,i)=>'nz2_'+i);
  const items=await read(keys);
  if(keys.some(k=>!items[k]))throw Error('incomplete');
  raw=keys.map(k=>items[k]).join('');
  if(raw.length!==len)throw Error('incomplete');
 }
 if(!raw)throw Error('empty');
 const state=JSON.parse(raw);
 if(!state.log||!state.tasbih)throw Error('format');
 return state;
}
// Device journal and authentication deliberately use separate stores.
// No marks, personal dhikr, location, or backup keys are sent to Auth.
const sessionKey='mihrab.auth.v1';
const nativeReturn='io.github.siriussa.mihrab://auth/callback';
let authClient=null,accountUser=null,accountBusy=false;
function accountRow(){
 const label=accountUser?(accountUser.email||accountUser.phone||'Аккаунт Mihrab'):'Войти в Mihrab';
 return `<button class="card between tap" data-a="account" style="text-align:left;width:100%;margin-top:16px;gap:14px">
 <span class="ico">${ic('user',23)}</span><span class="col" style="flex:1;min-width:0;gap:4px">
 <b style="overflow-wrap:anywhere">${esc(label)}</b><span class="muted" style="font-size:13px">${accountUser?'Управление аккаунтом':'Google или номер телефона'}</span>
 </span>${ic('chev',16)}</button>`;
}
function refreshIdentity(user){
 accountUser=user||null;
 const row=document.querySelector('[data-a="account"]');
 if(row)row.outerHTML=accountRow();
}
async function authReturn(value){
 const url=new URL(value);
 if(NATIVE&&(url.protocol!=='io.github.siriussa.mihrab:'||url.host!=='auth'||url.pathname!=='/callback'))return;
 const code=url.searchParams.get('code');
 if(!code&&!url.searchParams.has('error'))return;
 if(!NATIVE){
  for(const key of ['code','error','error_code','error_description'])url.searchParams.delete(key);
  history.replaceState(null,'',url);
 }
 try{
  if(!code)throw Error('cancelled');
  const {data,error}=await authClient.exchangeCodeForSession(code);
  if(error||!data.session)throw Error('oauth');
  refreshIdentity(data.session.user);
  toast('Вход выполнен');
 }catch(e){toast('Вход через Google не завершён');}
}
async function initAccounts(){
 const cfg=CONFIG.auth;
 if(!cfg||!cfg.url||!cfg.publicKey||!cfg.deleteUrl||!window.MihrabAuth)return;
 try{
  if([cfg.url,cfg.deleteUrl].some(s=>new URL(s).protocol!=='https:'))return;
  authClient=new window.MihrabAuth({url:cfg.url,headers:{apikey:cfg.publicKey},
   storageKey:sessionKey,flowType:'pkce',detectSessionInUrl:false,persistSession:true,autoRefreshToken:true});
  authClient.onAuthStateChange((_event,session)=>refreshIdentity(session?.user));
  if(NATIVE){
   const app=NP('App');
   if(app){
    await app.addListener('appUrlOpen',e=>authReturn(e.url));
    const launch=await app.getLaunchUrl();
    if(launch?.url)await authReturn(launch.url);
   }
  }else await authReturn(location.href);
 }catch(e){authClient=null;toast('Сервис аккаунтов недоступен');}
}
function accountSheet(){
 const logged=!!accountUser;
 const notice='<p class="muted">Журнал хранится отдельно на устройстве. Вход не синхронизирует его. Выход и удаление аккаунта не стирают местные отметки.</p>';
 const googleUnavailable=!!tg;
 sheet(`<div class="accountForm">
 <h2 class="h1">${logged?'Аккаунт Mihrab':'Вход в Mihrab'}</h2>
 ${logged?`<b style="overflow-wrap:anywhere">${esc(accountUser.email||accountUser.phone||'Mihrab')}</b>${notice}
 <button class="btn ghost" id="authOut">Выйти из аккаунта</button>
 <button class="btn ghost danger" id="authRemove">Удалить аккаунт</button>`:
 `${notice}<p>При первом входе создаётся аккаунт. Регистрация необязательна.</p>
 ${authClient?'':'<p class="muted">Сервис входа пока не подключён. Все функции журнала доступны без регистрации.</p>'}
 ${googleUnavailable?'<p>Для входа через Google откройте Mihrab в обычном браузере или в Android-приложении.</p>':'<button class="btn gold" id="authGoogle">Войти через Google</button>'}
 <label for="authPhone">Номер телефона</label><input id="authPhone" class="inp" type="tel" autocomplete="tel" placeholder="+7 900 000 00 00" maxlength="24">
 <button class="btn ghost" id="authSend">Получить код по SMS</button>
 <div id="authCodeBox" hidden><label for="authCode">Код из SMS</label><input id="authCode" class="inp" inputmode="numeric" autocomplete="one-time-code" maxlength="10">
 <button class="btn gold" id="authVerify">Подтвердить вход</button></div>
 <button class="btn ghost" data-a="closeSheet">Продолжить без входа</button>`}
 <p id="authStatus" role="status" aria-live="polite"></p>
 <button class="btn ghost" data-a="doc" data-v="delete.html">Как удалить данные</button></div>`);
 const by=id=>document.getElementById('auth'+id),status=by('Status'),form=status.parentElement;
 const buttons=[...form.querySelectorAll('button[id^="auth"],input')];
 function lock(busy){for(const b of buttons)b.disabled=busy||!authClient;}
 lock(false);
 let sentPhone='',sentTime=0;
 function bind(id,fn){
  const button=by(id);if(!button)return;
  button.onclick=async()=>{
   if(accountBusy||!authClient)return;
   accountBusy=true;lock(true);status.textContent='Подождите…';
   try{await fn();}
   catch(e){status.textContent=e.status===429?'Слишком много попыток. Попробуйте позже.':'Не удалось выполнить запрос. Проверьте соединение и повторите.';}
   finally{accountBusy=false;lock(false);}
  };
 }
 bind('Google',async()=>{
  const redirectTo=NATIVE?nativeReturn:location.origin+location.pathname;
  const {data,error}=await authClient.signInWithOAuth({provider:'google',options:{redirectTo,skipBrowserRedirect:true,queryParams:{prompt:'select_account'}}});
  if(error||!data.url)throw error||Error('redirect');
  if(NATIVE){await NP('Browser').open({url:data.url});if(form.isConnected)closeSheet();}
  else location.assign(data.url);
 });
 bind('Send',async()=>{
  const phone=by('Phone').value.replace(/[\s()-]/g,'');
  if(!/^\+[1-9]\d{7,14}$/.test(phone)){status.textContent='Введите номер с кодом страны, начиная с +.';return;}
  if(Date.now()-sentTime<60000){status.textContent='Повторная отправка через минуту.';return;}
  const {error}=await authClient.signInWithOtp({phone,options:{shouldCreateUser:true,channel:'sms'}});
  if(error)throw error;
  if(!form.isConnected)return;
  sentPhone=phone;sentTime=Date.now();by('CodeBox').hidden=false;
  status.textContent='Введите код для номера '+phone;
 });
 bind('Verify',async()=>{
  const token=by('Code').value.trim();
  if(sentPhone!==by('Phone').value.replace(/[\s()-]/g,'')||!sentPhone){status.textContent='Запросите код для указанного номера.';return;}
  if(!/^\d{4,10}$/.test(token)){status.textContent='Введите цифровой код из SMS.';return;}
  const {data,error}=await authClient.verifyOtp({phone:sentPhone,token,type:'sms'});
  if(error||!data.session){status.textContent='Код неверный или устарел.';return;}
  refreshIdentity(data.session.user);if(form.isConnected)closeSheet();toast('Вход выполнен');
 });
 bind('Out',async()=>{
  const {error}=await authClient.signOut({scope:'local'});
  if(error)throw error;
  refreshIdentity(null);if(form.isConnected)closeSheet();toast('Вы вышли из Mihrab');
 });
 const subject=accountUser?.id;
 bind('Remove',async()=>{
  if(by('Remove').dataset.confirm!=='yes'){
   by('Remove').dataset.confirm='yes';
   by('Remove').textContent='Удалить мой аккаунт навсегда';
   status.textContent='Учётная запись и доступ через неё будут удалены без возможности отмены. Личные файлы и журнал останутся на устройстве. Для отмены закройте окно.';
   return;
  }
  const {data:{session}}=await authClient.getSession();
  if(!session||session.user.id!==subject)throw Error('session');
  const response=await fetch(CONFIG.auth.deleteUrl,{method:'DELETE',headers:{Authorization:'Bearer '+session.access_token},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(20000)});
  if(response.status===403){status.textContent='Для удаления выйдите и войдите повторно. Затем подтвердите удаление в течение пяти минут.';return;}
  if(response.status!==204)throw Error('delete');
  try{await authClient.signOut({scope:'local'});}catch(e){/* session revoked by deletion */}
  localStorage.removeItem(sessionKey);refreshIdentity(null);
  if(form.isConnected)closeSheet();toast('Аккаунт удалён. Журнал остался на устройстве.');
 });
}
// CC0, rubberduck — 100 CC0 metal and wood SFX. See SFX.md.
// Short mono PCM clips are embedded to avoid network and codec delays.
const uiRecordings={
 "tap": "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",
 "bead": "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",
 "switch": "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",
 "back": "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",
 "swipe": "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",
 "mark": "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAgABAAEAAgACAAAA/v/+/wAAAQADAAcACgAKAAgABgAGAAcABQACAAEAAwAFAAYABgAGAAcACgAMAA0ADwAPAAsAAwD///7/AAAAAAAA///+//z/+f/4//z/AQAEAAQABAAGAAQAAAD+//7//P/4//P/8v/0//X/8f/q/+b/5f/p/+//9v/7//7//P/2/+//7f/v//P/9//9/wAAAAD7//b/8f/u//H/9//+/wAA/P/1//L/9f/9/wQABwAHAAQABAAFAAQAAwAEAAIA/f/4//n//f8AAAAA/f/4//j//f8EAAoACQAGAAIAAAACAAgAEAAWABcAEgALAAQA/f/9/woAHAAjABoACAD5//H/9/8JABoAGQAFAO3/4P/i//D/BQAaABIA7P/m/1AAAAE0AXEAW//s/hn/M/+1/+UBtASTBEYAJ/u8+Tj9RAFrAJj8Xf1xA+EGuwRuAyoFzQLE+bjy9vSr+zv9GvlG95/6d/3g/dsB/QrmEFcNhAW6AtcGcQuDCloFCwGa/gv8g/qQ/NT/h/4j+F3zK/V/+gb9Bvur+AD60P27AOICjwauCo8LRQnNBx4IkgZCAXr7KPlj+uH8Fv+ZADMBtgDF/4v/DgDs/4f+FP34/LX+3gGzBA4F1QIjAO7+d/+VAK4AMP9e/RH97/7dAZsDQwLn/eL4XPZf95f5IfrC+Gj3c/em+IH6MP08APgByAG7Af8DcQfzCPsH3QaQBo8FzAJP/7f8eftC+xP81f2L/wMASf/Q/vH/TwJPBAIFHAXABTYHNgl2CyMNiQyjCOwCUv5H/O/7wPsB+wX6kPkP+jL7V/w4/ej9dv7i/jv/fP+G/5T/OQB3AWkCeQLsAfsA0v9t/3oAnwHhACf+EvtH+V35q/oK/A/9bP71AIAEuwfjCPkGNgNkAAIAGQH1AdMBCQGWAHwBxQP1BQoGYwNv/xf8F/o7+UD55PnP+sv7Av3r/lUB2wIxAun/1v1C/V/+jQCJAiwDJQLy/4f9yfvy+sL6E/vJ+5/8b/2V/hkA9QBcAB//p/4n/4//Tv8j/8P/6ADRAdsB2QA2/939z/0l/7AAEQEkADn/nv9QATcDHQSPAwMCOwAU/0b/nAASAt4CwwLtAR4BRwGAAtkDbwQgBFMDqgJ7AqEC8gIeA1ICTgBC/mT9af1K/fj8Pv1b/or/CwAyANoA8gGLAmMCFALdAT8B+v+Q/pT9Lf1//a7+WgCxAfABHwEhAI7/3v6C/db7Ufrb+Jb3T/dy+Fv6L/zW/dP/SQKBBLcFyAXlBHsDKQI0ATgAo/6I/Mr6Ovrf+jr82f19/+YA3gGJAmIDpQTvBY8GLQY9BZ4ElASBBLoDPwKTAFf/5f4t/9r/kQD4ALUA+v+N/7b/y/8s/xX+Kv2g/GT8yPws/iMArAE4AjgCXgLGAh8DPAMEA0YCCAHA/+v+jf4w/or94vya/KD8p/y+/CL9iP11/S79V/37/bD+Lf+F/xsAEQHMAbIBDwGqALgA4wD7APIAmwCw/zf+1Pws/Bv8JvxJ/MP8h/1//sv/ZAEJA2MEFAXxBGME4AMwA/oBkgB2/6D+9v2n/QD+3P5n/y//9P64/3wBNQPcA48DGgPLAnYCIgLuAZgBtgCI//r+g/9pAKQAGgCi/8T/FgALALb/dv9g/yX/rf50/sn+Qf9t/1j/SP9d/4f/ov+q/7f/0f8iAP0AOwIHA64ChQGhALsAkAFtAuQC4AKWAlsCNwKuAX0AOf9a/oP9afxj+876u/oN+4z7C/xv/Or87f2N/xUBlAHYAMr/cP/S/xsAhP/M/W77Zfl3+KH4RPkG+gX7P/xg/U7+XP+VAF8BiQHcAd8CEwTSBBcFMgUxBcsE/ANOAwcDvAIcAmYB4gCfAK0ABgGKARoChQKnArgCGgPaA3wEZQSxAyIDGgNPA3IDfANjAxADrgKMAsQCCAPYAvgBvgCc/53+qv3g/GD8Gfz2+9b7fPvm+rP6bvu9/P394f5Z/5L/1/85AJIAnwAiACP/9/37/D/8ZPsc+sr4C/jX9+H3SPgr+Tn6Hfv9+3v95v92AjYEZgWXBjkHgQb5BOMDcwO0AiwBkv/M/sv+uv5N/gX+Gv5E/q3+3f+6AWoDXwTzBK4FZQZ6BtgFGwWMBMYDuALnAXwBJQG9AGcAUABIALb/df5d/Sf9cv2W/Wz96vzy+/n6/fpw/Kr+iwB2AbIB5wFXAuACWANAA98Bd/+F/YD9mP9pAv8DfgOCAQ7/zPwQ+775hviF92/3/vhM/FYAjANDBQ4GrAacBxcJpQpCC2EKeQiABvYEugOpAsQByABa/3T9e/vh+dT4PPjz9wD4fPh6+Rr7YP3V/9ABJgMQBJsEtQSIBDgEcgPWAYn/Ef3++p75+Pj2+Dv5LPmv+GX4xfiZ+Yf6xfup/fP/GAL7A6wF1QbwBh8GJwV5BNoDDAMwAoYBCwFwAI7/mf7P/ST9Yvx8+5D6tfnQ+Mj39PYN92r4xfrs/cIBuAUOCW4LwwzYDJULgwmQBzUGJwXLA+YB0P8b/hf9nfw2/Gz7Mvr9+GX4y/gj+vL7tv1r/44BZgR8BzAKWgzxDYIOaQ2VCrMGhgJe/ln61PY99JzypfF88cjyo/U2+Z78n/9aAuMECAdmCNMImggJCCQHHQZ0BTUFpgQjA80AOf7K+7v5Xfjz94H40/l/+zX9Bv/aAC4CrAKmApwCuwL2Al0DHgQTBbMF2wXrBeoFXAUXBI8CUAFcAC7/cP2U+1T63/nc+f35QfrD+n37MPyA/E/8+fsi/B79m/7n/3wAYQD3/5L/VP8d/6X+2f3v/BT8S/uz+pX67Pox+wH7ufoX+0v8uP3V/tL/8gDwAZMCVQO8BG4GjgfDB38HPgfPBqIFlgMTAY3+avwu+yb78vu2/AT9Yf2W/osAWAJDA3EDgAPRA00EuQQUBXwFzQXQBbMFtgWcBQcFCATuAroBRgDT/uD9iv2N/db9mv7Q/wsByAGzAf8AXgA4ACgAl/+T/tX96f21/qX/OABHAAEAi//k/jH+nv0G/Uf8rfuc+xH8vPxK/YL9Xv0W/fT8GP1w/cn99v0s/vT+aQDPAWECPQIVAlMC2wJBAxEDLwLwAMb/1P74/QH96vsF+8/6Wvsv/OX8r/37/rsAfQLzAxAF0AUsBkUGVQZSBsQFRgQbAiQAB/+W/k/+8/1p/a/8AvzS+278mP2A/pr+Vv6V/pn/7gAXAswC8wKaAu0BKgGQACUAof/J/sv9JP0b/WD9aP0Q/az8lPzq/LX92/77/7gAPwHwAcoCcgOoA2kD5wKZAuECjQMOBPUDQwNuAuQBgAHZAP//S/+7/gL+Hf1Z/Or71fsm/OH87f0M////1wDYAeUCnQP9A18E2QQgBfcEawS4A/8CJAL1AF//lf0W/Fr7gPs6/P78Xf1F/Sb9qv0V//kAgAImAz0DYAOkA7EDTgOOAqoBxADM/6D+Q/3S+3X6cPn8+Af5T/m5+W76jPv3/J3+gABNAm8DtwOHAzQDqwLdAegA5//1/jv+wf1s/ST94vy+/O78cv0D/on+E/+J/93/LgB+ALAAxgDBAJQAPwDe/5b/lf/8/7MAhgFNAgIDnAP/AxEE1gNxA/ICXAKuAe8ASADs/9P/3P/x/wUALwCpAH0BWwLjAgwDLAN0A6EDXwPIAjACpgHzAB0AaP/W/jX+i/0S/db8rfyQ/Ln8Tv0j/vv+2v//AHMCuAM3BNkDCQMvAmwBwAAmAI//8f5l/gT+1/3f/Qn+Rv6Q/sH+vv6j/pn+i/44/p/9Iv0H/S39Vf16/c79av4k/9v/mgA0AU8BAgHJAMMAeQCX/3r+v/2X/bz9zP27/dL9M/65/kj/1v9GAKoAOAH1AaQCEwM0AxQD3wLEAq0CUgKiAe8AdwADAE3/if4d/gj+9v3K/bb96/1U/qz+6v5r/2UAewEmAmAClALzAkEDRAMEA5EC1gHeAAEAiv8+/8D+JP7Q/fH9Wf7Q/lP/4v9KAFgAEQC//8b/VwBOAVECHAOgAwMEcATeBAcFsgQHBFcDowKiAToAqv49/RH8P/v/+mL7HvzX/JL9if6u/6IAQwGyAQMCJQIcAhYCLAIrAt0BXQHTACkALP/d/Z78yvtU+/v6sfqe+sf6F/uf+3j8e/1L/sb+Lf/R/7cAmgE7AqMC+AIoAwYDmQINAnABmgBt/xD+5fwz/AP8Rfzh/Lv9uv6v/2oA8QBnAeQBbgL7AmYDnAOqA6ADggNDA84CGAI4AWcAzP9X/9n+P/6h/RT9qvyI/Mj8W/0L/rD+Vv8gAA4B7gGVAgADPQNIAxEDqAInAo8B1AAVAIP/HP+7/lb+Dv4F/jP+Z/6G/qn+8f5l//v/pwBTAdIB+QGwARkBjgBTAFgAXQBLADkALAAcAA0A/v/g/57/O//v/vP+O/+J/7f/2v8hAIcA2AAMAUABgwG9AckBqgGEAWIBNwEDAdwAvQBtAMj//P5m/i/+MP4x/iD+Fv49/qz+Tv/m/y0AFgDb/8v/DAB5AMkA2ACwAGgAFQDb/8j/r/9h//7+zf7f/gv/Kf8u/xj/4P6M/kH+M/5v/tD+M/+d/wUAOgAnAAAA9/8IABsAGwD9/8b/mf+Y/8b/AQAfABYABQAJACcASgBQACYA5v/K//v/awD0AHIBzAHyAe8B4QHjAfQB/wHnAZsBLQHKAIkAWgApAPX/x/+3/8z/6f/l/6n/QP/g/sX+4v78/gX/Mf+j/zUAqQDsAA0BEAHlAJYAVwBNAFoAQQD6/7L/j/97/2P/Vf9a/17/Tf88/1D/gf+o/8f/AQBfAL4A/wAfASUBDQHWAIYAJQDF/3r/SP8o/yD/Kf8s/xX/Af8x/8H/bgDiABABMwFtAZYBgQE9Af4A0gCzAKoAvwDWAMkAiwAlAKT/Gf+r/nf+a/5K/gf+4/0V/nb+vP7b/vT+Hv9T/5D/3f8mAEMAHwDj/77/q/+D/zv/8f7A/rP+y/4A/0P/gv+v/8z/7/8pAHQArAC2AJcAZwBEAEUAaACOAJsAkgCBAG4AWQBRAGcAmQDRAPgAAAHeAIcADgCk/3b/kP/Y/yoAbwCdALQAwgDcAAoBNQE/ASQB/QDjANUAuABwAAEAl/9h/3X/tP/k/+b/zP/E/+H/EQA4AEYAQAA+AEoASAAeANL/gv9N/0j/cf+w/97/6P/h/+f//f8KAP//3v+8/6f/nP+W/5j/pf+y/7P/rP+r/7j/xv/M/9b/9v8rAGAAeQBsAEYAHgAAAOL/v/+e/4n/gv+G/43/kP+R/5P/nf+w/8b/0P/P/8v/z//j/wQALwBUAGUAWAA2ABMA/P/r/9v/yf+3/6f/o/+y/9L/9/8QABcAGAAgACsAKwAeABIAFwAmAC4AJwAaABAACwAJABAAIQA2AEQARwBFAEIAPgA6ADwARwBSAFMASQA8AC0AHAARABQAIgAuADIAMwA2ADsAQgBLAFcAYABgAFQARQA3ACkAGAADAPH/4P/Q/73/sP+u/7P/uv/B/8v/2P/p//v/DAAZAB4AGQAPAAQA+f/s/+L/3f/f/+L/5v/q//D/9f/7/wAABAAFAAQAAAD5//D/6//r//D/9v/7//7////9//3///8CAAQAAwABAP///f/9//3//P/7//v/+//7//z//f/9//3//v///wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
 "done": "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1v++/6T/iv93/3L/fP+R/6//0//z/wcAEQAVABkAIQAoACwAKwApAC0ANAA3ADAAIQAMAPf/5v/g/+P/7v/6//7/+P/r/9z/z//K/8v/0//i//n/EAAjAC8ANAAyACYAEwD7/+P/0v/M/9L/3P/n/+//9f/5//7/AgAKABcAJwAzADgANgAvACQAGAANAAIA9//r/+X/6P/y//v//f/5//L/7P/o/+H/2P/P/8r/zP/S/9j/3P/h/+z/AAAaADQASABWAF0AXQBVAEUAMgAhABMABwAAAAAABgAMAAwAAgDw/9v/yf+8/7X/sv+x/7f/xv/b/+7/+v8BAA0AHgAyAEIASwBOAFAAUwBUAE8AQgAxACEAEwAHAPn/5//V/8v/xv/D/8H/wf/F/8r/y//K/8f/xv/J/9L/3//u//z/CQAXACEAJQAkACAAIAAjACYAJgAhABsAFQAOAAgAAQD9//r/+//9/wAAAQABAAAAAAAAAAIABQAHAAgACgALAAoABwAFAAMAAQD+//r/9P/u/+f/4f/d/9r/2//i/+3/9//+/wIABAAIAA0AEgAVABcAGQAcAB8AHwAcABcAEgANAAgAAwD9//f/8v/v/+3/6//q/+r/6//t/+//7//w//L/9v/6////AgAGAAsADgAPAA8ADQALAAkABwAEAAIAAAD///7//f/9//z//P/8//3//v///wAAAAABAAEAAgACAAMAAwADAAIAAQABAAAAAAD//////v/+////////////////////////////AAAAAAAAAAABAAEAAQABAAEAAQABAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
};
const uiEvents={
 tap:'tap',select:'tap',bead:'bead',toggle:'switch',toggleOff:'back',
 pop:'tap',close:'back',swipeIn:'swipe',swipeOut:'swipe',
 mark:'mark',mark2:'mark',done:'done',ok:'done',all:'done',drop:'done',warn:'back'
};
function readClip(key){
 const bytes=atob(uiRecordings[key]);
 const samples=new Float32Array(bytes.length/2);
 for(let i=0;i<samples.length;i++){
  const n=bytes.charCodeAt(2*i) | (bytes.charCodeAt(2*i+1)<<8);
  samples[i]=(n>=32768?n-65536:n)/32768;
 }
 return samples;
}
let uiAudio=null;
const uiCache=new Map(), uiVoices=new Set();
function stopUI(){
 for(const src of uiVoices){src.stop();src.disconnect();}
 uiVoices.clear();
}
function unlockAudio(){
 if(!S.sound||document.hidden)return;
 try{
  if(!uiAudio||uiAudio.state==='closed'){
   const Context=window.AudioContext||window.webkitAudioContext;
   if(!Context)return;
   uiAudio=new Context({latencyHint:'interactive'});
   uiCache.clear();
  }
  if(uiAudio.state!=='running')uiAudio.resume().catch(()=>{});
 }catch(e){ /* Web Audio optional */ }
}
for(const ev of ['touchend','pointerup','keydown','click'])document.addEventListener(ev,unlockAudio,{capture:true,passive:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopUI();});
function snd(key){
 if(!S.sound||document.hidden)return;
 key=uiEvents[key];
 if(!uiRecordings[key])return;
 try{
  unlockAudio();
  const c=uiAudio;
  if(!c||c.state!=='running')return;
  if(!uiCache.has(key)){
   const samples=readClip(key);
   const b=c.createBuffer(1,samples.length,24000);
   b.getChannelData(0).set(samples);
   uiCache.set(key,b);
  }
  const src=c.createBufferSource();
  src.buffer=uiCache.get(key);
  if(uiVoices.size>=3){const oldest=uiVoices.values().next().value; oldest.stop();uiVoices.delete(oldest);}
  src.connect(c.destination);
  src.onended=()=>{uiVoices.delete(src);src.disconnect();};
  src.start();uiVoices.add(src);
 }catch(e){ /* Never interrupt navigation for optional audio. */ }
}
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
const ramOn=()=>ramadanInfo().on;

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
// состояние неба считается один раз и сразу попадает в разметку — иначе новая карточка 1,2 с «доезжала» из дневного вида (моргание при отметке)
function skyState(){ const s=sunNow(), [top,bot]=skyColors(s.alt), T=today(), t=times(T.y,T.m,T.d), h=T.min/60, L=loc(), k=S.hero==='window'?.72:1; let sun, left, topP;
  if(s.alt>-4){ const p=Math.max(0,Math.min(1,(h-t.sunrise)/(t.sunset-t.sunrise))), maxA=90-Math.abs(L.lat-s.decl); sun=true; left=(10+80*p); topP=(50-36*Math.max(-.1,s.alt/maxA))*k; }
  else { const nl=24-(t.sunset-t.sunrise); let p=(h>=t.sunset?h-t.sunset:h+24-t.sunset)/nl; p=Math.max(0,Math.min(1,p)); sun=false; left=(12+76*p); topP=(46-30*Math.sin(p*Math.PI))*k; }
  return {cls:s.alt<-6?'isnight':s.alt<2?'isdusk':'', bg:`radial-gradient(120% 90% at 50% 100%, ${bot} 0%, ${top} 70%)`, stars:Math.max(0,Math.min(1,(-s.alt-3)/9)).toFixed(2), sun, left:left.toFixed(2)+'%', top:topP.toFixed(2)+'%'}; }
let SKY0=null;
function paintSky(st=skyState()){
  const bg=document.getElementById('skybg'); if(!bg) return; const ar=document.getElementById('arch'), orb=document.getElementById('orb');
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
function shareApp(text){ const url='https://t.me/Namaztreker_bot/app', t=text||'Mihrab · Время намаза, азан, кибла и места для намаза — бесплатно и без рекламы'; hap('light');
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
const APPV='2.8.1';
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
  return drawerAcc(`<button class="dx" data-a="drawerX" aria-label="Закрыть меню">${ic('plus',22,2)}</button><div class="dh"><span class="dlogo">${LOGO}</span><div class="col" style="gap:3px;min-width:0"><b>Mihrab</b><span class="muted" style="font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(placeShort())} · ${esc(hijri())}</span></div></div>
  <button class="dnext" data-a="dgo" data-v="tab:home" style="width:calc(100% - 4px);text-align:left"><span class="muted" style="font-size:12px">Следующий намаз</span><b>${np.p.ru} · ${hm(np.at)}</b><span class="gold" style="font-size:12px;font-weight:800">${leftStr(np.left)}</span></button>
  <div class="dsec">Намаз</div>${it('home','Сегодня','tab:home')}${it('clock','Расписание на месяц','sub:month')}${it('chart','Статистика','sub:stats')}${it('list','Каза-намазы','sub:qada')}${it('bell','Азан и уведомления','sub:adhan')}
  <div class="dsec">Коран</div>${it('book','Коран','sub:quran',S.q&&S.q.last?'продолжить':'')}${it('sparkle','Правила таджвида','sub:tajweed')}${it('bookmark','Хатм','sub:khatm',S.kh&&S.kh.start?Math.round((S.kh.done||0)/604*100)+'%':'')}${it('list','Арабский алфавит','sub:abc')}
  <div class="dsec">Поклонение</div>${it('clock','Окна намаза','sub:timeline')}${it('hand','Как совершать намаз','sub:guide')}${it('book','Азкары','tab:azkar')}${it('beads','Тасбих','tab:tasbih')}${it('sparkle','99 имён Аллаха','sub:names')}${it('star','Исламский календарь','sub:calendar',ev&&ev.days<=14?daysLeft(ev.days):'')}${it('moon','Пост','sub:fast',fastInfo().length?'сегодня':'')}${it('crescent','Рамадан','sub:ramadan',ramadanInfo().on?'идёт':'')}${it('star','Достижения','sub:ach')}${it('sun','Сунна-намазы','sub:sunnah')}
  <div class="dsec">Рядом и в пути</div>${it('card','Закят','sub:zakat')}${it('mosque','Мечети и места для намаза','sub:mosques')}${it('compass','Кибла','sub:qibla')}${it('route','Намаз путника','sub:safar',S.travel?'вкл':'')}

  <div class="dsec">Приложение</div>${it('chat','Поддержка','feedback')}${it('user','Настройки','tab:profile')}${it('sparkle','Как пользоваться','tourStart')}${it('share','Поделиться приложением','share')}${it('clock','Отправить время намаза','shareTimes')}${it('sparkle','Карточка дня для сторис','shareDay')}${it('lock','Конфиденциальность','privacy')}
  <p class="dver">Mihrab ${APPV} · бесплатно<br>Отметки сохраняются на устройстве<br>
  ${[['terms','Условия'],['privacy','Конфиденциальность'],['delete','Удаление данных'],['credits','Источники']].map(([u,t])=>`<a href="#" data-a="doc" data-v="${u}.html" style="color:inherit">${t}</a>`).join(' · ')}</p>`); }
function openDrawer(){ const d=document.getElementById('drawer'), dp=d.querySelector('.dp'); if(d.classList.contains('open')) return; const reopen=mono()-(d._closedAt||-1e9)<450&&dp.children.length;
  if(!reopen){
    const h=drawerHTML();
    if(dp._h!==h){ dp.innerHTML=h; dp._h=h; }
    dp.scrollTop=0;
  }
  d.classList.add('open'); d.setAttribute('aria-hidden','false'); snd('swipeIn'); hap('light'); try{ if(tgv('6.1')) tg.BackButton.show(); }catch(e){} }
function closeDrawer(){ const d=document.getElementById('drawer'); if(!d.classList.contains('open')) return; d._closedAt=mono(); d.classList.remove('open'); snd('swipeOut'); d.setAttribute('aria-hidden','true'); try{ if(tgv('6.1')&&!stack.length) tg.BackButton.hide(); }catch(e){} }
const menuB=()=>`<button class="menub" data-a="drawer" aria-label="Меню">${ic('menu',22,2)}</button>`;

const mono=()=>(window.performance&&performance.now)?performance.now():Date.now(); /* монотонные часы: перевод времени на телефоне не блокирует нажатия */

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
function shareTimes(){ const T=today(), t=times(T.y,T.m,T.d); const lines=[`Время намаза · ${placeShort()} · ${T.d} ${MN[T.m-1]}`,...PR.map(p=>`${p.ru} — ${hm(t[p.id])}`)];
  lines.splice(2,0,`Восход — ${hm(t.sunrise)}`); shareApp(lines.join('\n')+'\n\nВсё время намаза, азан и кибла — в приложении «Mihrab»:'); S.flags=S.flags||{}; S.flags.share=1; save(); }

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
  if(CONFIG.apiUrl&&tg&&tg.initData&&tgv('7.8')&&tg.shareToStory){ try{ const r=await fetch(API()+'/card',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({initData:tg.initData,img:url})}); const d=await r.json();
      if(d.ok){ tg.shareToStory(d.url,{text:'Держу намаз вместе с «Mihrab» 🤍',widget_link:{url:'https://t.me/Namaztreker_bot/app',name:'Открыть «Mihrab»'}}); return; } }catch(e){} }
  try{ const blob=await (await fetch(url)).blob(), file=new File([blob],'Mihrab-day.png',{type:'image/png'}); if(navigator.canShare&&navigator.canShare({files:[file]})){ await navigator.share({files:[file],text:'Мой день с намазом'}); return; } }catch(e){}
  sheet(`<h2 class="h1" style="margin-bottom:10px">Карточка дня</h2><img src="${url}" alt="Карточка дня" style="width:100%;border-radius:18px;display:block"><p class="muted" style="font-size:13px;text-align:center;margin:10px 0 0">Нажми и удерживай картинку, чтобы сохранить</p>`); }

/* ---------- тасбих на весь экран ---------- */
function tbFull(){ if(tab!=='tasbih') go('tasbih'); const w=document.createElement('div'); w.id='tbfs'; const ph=tbPhrase();
  const C=2*Math.PI*46, progress=tbProgress();
  w.innerHTML=`<button class="x" aria-label="Закрыть">${ic('plus',26,2)}</button><span class="ar" id="fsAr">${ph[0]}</span><span class="ru" id="fsRu">${esc(ph[1])}</span><div class="ring" id="fsRing"><svg viewBox="0 0 100 100"><circle class="bg" cx="50" cy="50" r="46"/><circle class="fg" id="fsArc" cx="50" cy="50" r="46" stroke-dasharray="${C}" stroke-dashoffset="${C*(1-Math.min(1,progress.n/progress.goal))}"/></svg><b id="fsN">${progress.n}</b></div><span class="of" id="fsOf">из ${progress.goal}</span><span class="hint">Касайся в любом месте экрана</span>`;
  w.addEventListener('pointerdown',e=>{ if(e.target.closest('.x')){ w.remove(); render(); return; } e.preventDefault(); tbTick(); const n=document.getElementById('fsN'), rg=document.getElementById('fsRing'), arc=document.getElementById('fsArc'), {n:count,goal}=tbProgress();
    if(n){ n.classList.remove('tick'); void n.offsetWidth; n.classList.add('tick'); }
    const full=count===goal; if(arc) arc.style.strokeDashoffset=C*(1-count/goal);
    if(rg){ rg.classList.remove('pulse'); void rg.offsetWidth; rg.classList.add('pulse'); rg.classList.toggle('full',full); if(full){ clearTimeout(rg._t); rg._t=setTimeout(()=>{ rg.classList.remove('full'); },420); } }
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
function streakCounts(){
 const end=pday().key;
 const keys=Object.keys(S.log).filter(k=>/^\d{4}-\d\d-\d\d$/.test(k)&&(!S.seriesAfter||k>S.seriesAfter)&&k<=end).sort();
 let previous='',current=0,best=0;
 for(const k of keys){
  if(S.exOn&&S.exFrom&&k>=S.exFrom) break;
  if(previous&&keyAdd(previous,1)!==k) current=0;
  if(!exDay(k)){
   if(doneCount(k)===5) current++;
   else if(k!==end) current=0;
  }
  best=Math.max(best,current); previous=k;
 }
 const edge=S.exOn&&S.exFrom&&S.exFrom<=end?S.exFrom:end;
 if(previous&&previous!==edge&&keyAdd(previous,1)!==edge) current=0;
 return {current,best};
}
function streak(){return streakCounts().current;}
function bestStreak(){return streakCounts().best;}


/* ---------- иконки ---------- */
const IC={
clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>', menu:'<path d="M4 7h16M4 12h11M4 17h16"/>', chat:'<path d="M4 5h16v11H9l-5 4z"/>',
play:'<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>', pause:'<rect x="6.5" y="5" width="3.6" height="14" rx="1.2" fill="currentColor" stroke="none"/><rect x="13.9" y="5" width="3.6" height="14" rx="1.2" fill="currentColor" stroke="none"/>', x:'<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>', bookmark:'<path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1z"/>', quran:'<path d="M12 6.5v13"/><path d="M12 6.5C10.4 5.2 8.2 4.5 5.5 4.5H3.5v13h2c2.7 0 4.9.7 6.5 2 1.6-1.3 3.8-2 6.5-2h2v-13h-2c-2.7 0-4.9.7-6.5 2z"/>', stop:'<rect x="7" y="7" width="10" height="10" rx="1.6" fill="currentColor"/>', mosque:'<path d="M3 21h18M5 21V8h14v13M9 21v-7h6v7M4 8h16M8 5h8M12 5V2"/>',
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
const TABS=[['home','home','Сегодня'],['azkar','book','Азкары'],['tasbih','beads','Тасбих'],['quran','quran','Коран'],['profile','user','Профиль']];
function go_t(t){ tab=t; stack=[]; render(); }
let pendingTab=0, viewMotion;
function go(t,drag=false){
  if(t==='gaza') t='quran';
  const changed=tab!==t;
  tab=t; stack=[];
  if(!changed){ render(); window.scrollTo(0,0); return; }
  snd(drag?'swipeIn':'select'); hap('select');
  renderTabs();
  cancelAnimationFrame(pendingTab);
  pendingTab=requestAnimationFrame(()=>{ render(); window.scrollTo(0,0); });
}
function push(s){ stack.push(s); window.scrollTo(0,0); render(); snd('tap'); hap('select'); }
function pop(){ snd('close'); stack.pop(); render(); window.scrollTo(0,0); }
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






const initials=n=>esc(String(n).trim().slice(0,1).toUpperCase());

/* ---------- экраны ---------- */
const VIEWS={
home(){
  const T=today(), P=pday(), t=P.t, np=nextPrayer(), lg=dayLog(P.key), done=doneCount(P.key), st=streak(), ram=ramOn(), cp=curPrayer(t,P), mt=markTarget(P,lg), ex=exDay(P.key), fri=T.n.getUTCDay()===5, pfri=new Date(P.key+'T00:00:00Z').getUTCDay()===5;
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

  ${fri?`<button class="banner tap" data-a="qOpen" data-v="18:1"><span class="gold">${ic('crescent',22)}</span><div class="col" style="flex:1"><b style="font-size:14px">Джума мубарак</b><span class="muted" style="font-size:12px">Сура аль-Кахф, салават и садака — сегодня особенно ценны</span></div><span class="chev">${ic('chev',16)}</span></button>`:''}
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
    <button class="col tap" data-a="tab" data-v="quran" data-v2="q" style="background:var(--gold);color:var(--onacc);border-radius:22px;padding:16px;gap:6px;text-align:left">
      <span>${ic('quran',22,1.9)}</span>
      <b style="font-size:15px;line-height:1.2">Коран</b>
      <span style="font-size:12px;font-weight:700;color:var(--onacc);opacity:.85;white-space:nowrap">${S.q&&S.q.last?'Продолжить ›':'Читать ›'}</span>
    </button>
  </div>
  ${S.ui.quick?`<div class="grid2" style="margin-top:12px">
    <button class="btn ghost tap" data-a="azkarAfter" style="font-size:13px">${ic('book',18)}После намаза</button>
    <button class="btn ghost tap" data-a="push" data-v="qibla" style="font-size:13px">${ic('compass',18)}Кибла</button>
  </div>`:''}
  <button class="card nearmq tap" id="nearMq" data-keep="1" data-a="push" data-v="mosques"><span class="ico">${ic('mosque',20)}</span><div class="col" style="flex:1;gap:2px"><span class="muted" style="font-size:12px">Мечети и места для намаза</span><b style="font-size:15px">Ищу рядом…</b></div></button>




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
profile(){
  return `<div class="hrow">${menuB()}<h1 class="h1">Профиль</h1></div>
  ${CONFIG.auth?accountRow():''}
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
    <button class="li" data-a="toggle" data-v="sound" role="switch" aria-checked="${!!S.sound}"><span class="ico">${ic('sound',18)}</span><div class="col" style="flex:1"><span class="t">Звуки</span><span class="s">Нажатия, свайпы и чётки</span></div><span class="switch ${S.sound?'on':''}"></span></button>
    <button class="li" data-a="toggle" data-v="vibro"><span class="ico">${ic('vibro',18)}</span><span class="t">Вибрация</span><span class="switch ${S.vibro?'on':''}"></span></button>
  </div>
  <div class="h2">Азан</div>
  <div class="list">
    <button class="li" data-a="push" data-v="adhan"><span class="ico">${ic('bell',18)}</span><div class="col" style="flex:1"><span class="t">Азан и уведомления</span><span class="s">${esc(adhanName())}</span></div><span class="chev">${ic('chev',16)}</span></button>
  </div>
  <div class="h2">Данные и документы</div>
  <div class="list">
    <button class="li" data-a="vault"><span class="ico">${ic('lock',18)}</span><div class="col" style="flex:1"><span class="t">Резервная копия</span><span class="s">Сохранить или перенести прогресс</span></div>${ic('chev',16)}</button>
    ${[['terms.html','Условия использования'],['privacy.html','Конфиденциальность'],['delete.html','Как удалить данные'],['credits.html','Источники и лицензии']].map(([file,label])=>`<button class="li" data-a="doc" data-v="${file}"><span class="t">${label}</span>${ic('chev',16)}</button>`).join('')}
  </div>
  <div class="h2">Ещё</div>
  <div class="list">
    <button class="li" data-a="feedback"><span class="ico">${ic('chat',18)}</span><div class="col" style="flex:1"><span class="t">Сообщить об ошибке</span><span class="s">Идея, баг, неточное время — всё сюда</span></div><span class="chev">${ic('chev',16)}</span></button>
    <button class="li" data-a="share"><span class="ico">${ic('share',18)}</span><div class="col" style="flex:1"><span class="t">Поделиться приложением</span><span class="s">Садака джария — польза, которая продолжается</span></div><span class="chev">${ic('chev',16)}</span></button>
    ${tg&&tgv('8.0')?`<button class="li" data-a="homeScreen"><span class="ico">${ic('plus',18)}</span><div class="col" style="flex:1"><span class="t">Иконка на главный экран</span><span class="s">Открывать как обычное приложение</span></div><span class="chev">${ic('chev',16)}</span></button>`:''}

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
  loadLeaflet().then(()=>{ if(document.getElementById('qmap')!==box) return; if(QMap){ try{QMap.remove()}catch(e){} }
    QMap=L.map(box,{zoomControl:false,attributionControl:true,dragging:true}).setView([q.lat,q.lng],15);
    mapTiles().addTo(QMap);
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
function mapTiles(){
 return L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
  maxZoom:19, attribution:'<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>'
 });
}
let LLP=null;
function loadLeaflet(){ if(window.L) return Promise.resolve(); if(LLP) return LLP; return LLP=new Promise((res,rej)=>{ const c=document.createElement('link'); c.rel='stylesheet'; c.crossOrigin='anonymous'; c.href=SITE()+'vendor/leaflet.css'; document.head.appendChild(c);
  const s=document.createElement('script'); s.crossOrigin='anonymous'; s.src=SITE()+'vendor/leaflet.js'; s.onload=()=>res(); s.onerror=()=>{ LLP=null; rej(); }; document.head.appendChild(s); }); }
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
    mapTiles().addTo(LMap);
    L.marker([KAABA.lat,KAABA.lng],{icon:L.divIcon({className:'',html:'<div class="mk-k"></div>',iconSize:[22,22]})}).addTo(LMap);
    placePt(q.lat,q.lng);
    LMap.on('click',e=>{ placePt(e.latlng.lat,e.latlng.lng); mPt.src='map'; setPtLabel('Определяю адрес…'); reverseGeo(e.latlng.lat,e.latlng.lng); hap('light'); });
    setTimeout(()=>{if(el.isConnected&&LMap)LMap.invalidateSize();},320);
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
/* Дополнительные экраны */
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
    <button class="li" data-a="uiStyle"><span class="ico">${ic('sparkle',18)}</span><div class="col" style="flex:1"><span class="t" style="font-size:14px">Стиль «Стекло»</span><span class="s">Матовые карточки в цвет темы</span></div><span class="switch ${(S.ui.style||'glass')==='glass'?'on':''}"></span></button>
    <button class="li" data-a="wSheet"><span class="ico">${ic('plus',18)}</span><div class="col" style="flex:1"><span class="t" style="font-size:14px">Виджеты на главной</span><span class="s">${S.ui.w.length?S.ui.w.length+' добавлено':'ничего не добавлено'}</span></div><span class="chev">${ic('chev',16)}</span></button>
    ${[['quick','Кнопки «После намаза» и «Кибла»'],['labels','Подписи в нижнем меню']].map(([k,l])=>`<button class="li" data-a="uiToggle" data-v="${k}"><span class="t" style="font-size:14px">${l}</span><span class="switch ${S.ui[k]?'on':''}"></span></button>`).join('')}
  </div>`; },
remind(){ return SUB.adhan(); },
adhan(){ const playing=ADH.id;
  return topBar('Азан и уведомления',NATIVE?'голос и уведомления':'голос и напоминания')+`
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
    :''}
  </div>



  <div class="h2">Для каких намазов</div>
  <div class="list">${PR.map(p=>`<button class="li" data-a="remToggle" data-v="${p.id}"><span class="t">${p.ru}</span><span class="s">${hm(times(today().y,today().m,today().d)[p.id])}</span><span class="switch im ${S.remind.on[p.id]?'on':''}"></span></button>`).join('')}</div>
  <div class="h2">Напомнить заранее</div>
  <div class="chips" style="justify-content:flex-start">${[0,5,10,15,30].map(n=>`<button class="chip ${S.remind.before===n?'on':''}" data-a="remBefore" data-v="${n}">${n===0?'Только азан':'за '+n+' мин'}</button>`).join('')}</div>
  <p class="muted" style="font-size:12px;margin:16px 4px 0;line-height:1.45">${NATIVE?'Азан приходит уведомлением с выбранным голосом на 7 дней вперёд и обновляется, когда открываешь приложение. Громкость — как у уведомлений телефона.':'В веб-версии азан работает только при открытом приложении. Настройки старого бота здесь не изменяются.'}</p>
  <p class="muted" style="font-size:11px;margin-top:10px">Сведения о записях — в разделе «Источники».</p>`; },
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
  ${!CONFIG.apiUrl?'':`<p class="muted" style="font-size:11px;margin:14px 4px 0;line-height:1.45">Знаешь место для намаза, которого нет на карте? Добавь его — и оно появится у всех братьев и сестёр рядом.</p>`}`; }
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
function adhanPlay(id,auto){ adhanStop(); const a=id==='afasy_fajr'?ADHAN_FAJR:(ADHANS.find(x=>x.id===id)||adhanCur());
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
const SITE=()=>window.mihrabAssets||'';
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
function mqUser(t,fresh){ if(!CONFIG.apiUrl||NATIVE) return Promise.resolve([]); if(MQD.user[t]&&!fresh) return Promise.resolve(MQD.user[t]); if(!CONFIG.apiUrl) return Promise.resolve([]);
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
  const add=!CONFIG.apiUrl?'':`<button class="btn ghost" data-a="mqAdd" style="margin-top:12px">${ic('plus',18,2.2)}Добавить место для намаза</button>`;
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
function mqMapDraw(){ const box=document.getElementById('mqmap'); if(!box) return; loadLeaflet().then(()=>{ if(document.getElementById('mqmap')!==box) return; const c=MQ.at||mqCenter();
  if(MQMap&&MQMap._container!==box){ try{MQMap.remove()}catch(e){} MQMap=null; }
  if(!MQMap){ MQMap=L.map(box,{zoomControl:false,attributionControl:true}).setView([c.lat,c.lng],13); mapTiles().addTo(MQMap);
    MQMap.on('dragend',()=>{ const b=document.getElementById('mqhere'); if(b) b.classList.add('show'); }); }
  MQMarks.forEach(x=>MQMap.removeLayer(x)); MQMarks=[];
  MQMarks.push(L.marker([c.lat,c.lng],{icon:L.divIcon({className:'',html:'<div class="mk-me"></div>',iconSize:[22,22]})}).addTo(MQMap));
  const v=mqView(), pts=[[c.lat,c.lng]];
  v.slice(0,60).forEach((m,i)=>{ const mk=L.marker([m.lat,m.lng],{icon:L.divIcon({className:'mqpin',html:mqPinHTML(m,i),iconSize:[28,28],iconAnchor:[14,28]})}).addTo(MQMap); mk.on('click',()=>mqSheet(i)); MQMarks.push(mk); if(i<6) pts.push([m.lat,m.lng]); });
  const rk=(MQ.wide?50:MQ.r)*1000, circ=L.circle([c.lat,c.lng],{radius:rk,color:cssv('--gold'),weight:1.5,opacity:.7,fillColor:cssv('--gold'),fillOpacity:.06,interactive:false}).addTo(MQMap); MQMarks.push(circ);
  MQMap.invalidateSize(); const dLa=rk/111320, dLo=dLa/Math.max(.2,Math.cos(c.lat*R)); try{ MQMap.fitBounds([[c.lat-dLa,c.lng-dLo],[c.lat+dLa,c.lng+dLo]],{padding:[10,10],animate:false}); }catch(e){} }).catch(()=>{}); }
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
    AddMap=L.map(el,{zoomControl:false,attributionControl:true}).setView([c.lat,c.lng],17); mapTiles().addTo(AddMap); setTimeout(()=>AddMap&&AddMap.invalidateSize(),320); }); }
// Ближайшее место — карточка на главной (берётся из кэша тайла, мгновенно)
function mqVote(i,action){ const m=mqView()[+i]; if(!m||m.src!=='user') return; if(!tg||!tg.initData){ toast('Доступно в Telegram-версии'); return; }
  fetch(API()+'/places',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,initData:tg.initData,id:m.id,t:m.t})}).then(r=>r.json()).then(d=>{ if(d.ok){ delete MQD.user[m.t]; closeSheet(); toast(action==='yes'?'Спасибо — отметили ✓':'Спасибо, учтём'); hap('ok'); MQ.key=''; mqLoad(true); } }).catch(()=>toast('Нет связи с сервером')); }
function mqNearCard(){ const el=document.getElementById('nearMq'); if(!el) return; const c=mqCenter();
  mqFind(c,50).then(({all})=>{ const e=document.getElementById('nearMq'); if(!e) return; const m=all[0];
    e.innerHTML=m?`<span class="ico">${ic(m.kind==='mosque'?'mosque':'pin',20)}</span><div class="col" style="flex:1;min-width:0;gap:2px"><span class="muted" style="font-size:12px">${m.kind==='mosque'?'Ближайшая мечеть':'Ближайшее место для намаза'}</span><b style="font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(mqName(m))}</b></div><span class="col" style="align-items:flex-end"><b class="gold" style="font-size:16px">${fmtKm(m.km)}</b><span class="muted" style="font-size:11px">${all.length} рядом</span></span>`
      :`<span class="ico">${ic('pin',20)}</span><div class="col" style="flex:1;gap:2px"><b style="font-size:15px">Места для намаза</b><span class="muted" style="font-size:12px">Рядом пока пусто${NATIVE?"":" — отметь своё"}</span></div><span class="chev">${ic('chev',16)}</span>`; e.classList.add('ready'); }).catch(()=>{}); }

/* ---------- поддержка создателя ---------- */
function showDocument(file){
 if(!['terms.html','privacy.html','consent.html','credits.html','delete.html'].includes(file))return;
 const view=document.createElement('dialog');
 view.style.cssText='padding:0;width:min(95vw,740px);height:85dvh;border:none;border-radius:20px;background:#faf9f5';
 view.innerHTML='<button autofocus style="width:100%;height:50px;color:#155548;font-weight:700">Закрыть документ</button><iframe title="Документ Mihrab" style="border:0;width:100%;height:calc(100% - 52px)"></iframe>';
 view.querySelector('iframe').src=SITE()+file;
 view.querySelector('button').onclick=()=>view.close();
 view.onclose=()=>view.remove();
 document.body.appendChild(view);view.showModal();
}
function welcomeSheet(){
 sheet(`<div class="col" style="align-items:center;text-align:center;gap:10px">
 <span class="dlogo" style="width:60px;height:60px;border-radius:18px">${LOGO}</span>
 <h2 class="h1">Добро пожаловать в Mihrab</h2>
 <p class="muted">Расписание намазов, Коран и зикры. Бесплатно и без регистрации.</p></div>
 <p>Ваши отметки хранятся на этом устройстве. Для переноса на другой телефон сохраните копию в профиле.</p>
 ${[['terms.html','Условия использования'],['privacy.html','Политика конфиденциальности']].map(([u,t])=>`<button class="li" data-a="doc" data-v="${u}"><span class="t">${t}</span>${ic('chev',16)}</button>`).join('')}
 ${['Принимаю условия использования','Ознакомился с политикой конфиденциальности'].map((t,i)=>`<label class="li" style="gap:12px;padding:12px 0;font-size:15px"><input style="width:22px;height:22px;accent-color:var(--gold);flex:none" type="checkbox" class="mihrab-check" id="check${i}">${t}</label>`).join('')}
 <button class="btn gold" id="continueApp" data-a="acceptTerms" disabled>Продолжить</button>`);
 document.getElementById('sheet').classList.add('locked');
 for(const el of document.querySelectorAll('.mihrab-check'))el.onchange=()=>{document.getElementById('continueApp').disabled=!checksDone();};
}
function checksDone(){return document.querySelectorAll('.mihrab-check:checked').length===2;}















function feedbackSheet(){
 sheet(`<h2>Поддержка Mihrab</h2><p>Напишите Адаму на <a class="gold" href="mailto:adammagomedev78@gmail.com">adammagomedev78@gmail.com</a>. Укажите версию ${APPV} и опишите проблему. Не присылайте личные отметки, координаты и пароли.</p>`);
}








function whatsNew(){ S.seenV=APPV; save(); const li=(i,t)=>`<li><span>${ic(i,18)}</span><div>${t}</div></li>`;
  sheet(`<div class="col" style="align-items:center;text-align:center;gap:6px;margin-bottom:16px"><span class="dlogo" style="width:64px;height:64px;border-radius:20px">${LOGO}</span><h2 class="h1" style="margin-top:6px">Что нового в ${APPV}</h2></div>
  <ul class="newv" style="list-style:none;padding:0;margin:0 0 6px">
   ${li('sound','<b>Звуки.</b> Нажатия, свайпы и чётки теперь можно отключить одним переключателем в профиле.')}
   ${li('lock','<b>Личная копия.</b> Сохраняйте журнал в зашифрованном файле.')}
   ${li('pin','<b>Карта.</b> Данные OpenStreetMap и маршруты во внешних приложениях.')}







  </ul><button class="btn gold" data-a="closeSheet">Бисмиллях</button>`); }
function supportSheet(){ toast('Все функции Mihrab бесплатны'); }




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





function celebrate(){ const w=document.createElement('div'); w.className='celebrate'; let h='<b>Спасибо!</b>'; for(let i=0;i<40;i++){ h+=`<i style="left:${Math.random()*100}%;--dx:${(Math.random()*80-40).toFixed(0)}px;animation-delay:${(Math.random()*.6).toFixed(2)}s;width:${(4+Math.random()*6).toFixed(0)}px;height:${(4+Math.random()*6).toFixed(0)}px;opacity:${(.5+Math.random()*.5).toFixed(2)}"></i>`; } w.innerHTML=h; document.body.appendChild(w); snd('ok'); hap('ok'); setTimeout(()=>w.remove(),3000); }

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
 account:()=>accountSheet(),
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
   if(k==='tab') go(x); else if(k==='sub'){ tab='home'; stack=[]; push(x); } else if(v==='support') supportSheet(); else if(v==='share') A.share(); else if(v==='shareTimes') shareTimes(); else if(v==='shareDay') A.shareDay(); else if(v==='privacy') showDocument('privacy.html'); else if(v==='feedback') feedbackSheet();  },120); },
 share:v=>{ S.flags=S.flags||{}; S.flags.share=1; save(); shareApp(null); },

 notifHide:()=>{ S.notifHide=1; save(); render(); },
 vault:()=>backupSheet(),
 acceptTerms:()=>{ if(!checksDone()) return; S.agreements={v:CONFIG.docsV,ts:Date.now(),terms:true,privacyRead:true}; S.seenV=APPV; save();

   closeSheet(true); snd('done'); hap('ok'); setTimeout(()=>{ fxBurst(innerWidth/2,innerHeight/2,16,true); if(!S.onboarded) setTimeout(()=>madhabSheet(true),500); },260); },
 doc:v=>showDocument(v),
 feedback:v=>feedbackSheet(v),







 tbFull:()=>tbFull(), shareDay:()=>sheet(`<h2>Поделиться днём?</h2><p>На карточке видны личные отметки и серия. Отправляйте её только тем, кому доверяете.</p><button class="btn gold" data-a="sendDayOnce">Подготовить карточку</button><button class="btn ghost" data-a="cancelDay">Отмена</button>`), sendDayOnce:()=>{closeSheet();shareDay();},cancelDay:()=>closeSheet(), shareTimes:()=>shareTimes(),
 fastToday:(v,el)=>{ const k=today().key; S.fast.log=S.fast.log||{}; if(S.fast.log[k]) delete S.fast.log[k]; else S.fast.log[k]=1; save(); render(); if(S.fast.log[k]){ snd('mark2'); hap('medium'); const sw=document.querySelector('[data-a="fastToday"] .switch'); if(sw) fxAt(sw,10); } else { snd('toggleOff'); hap('light'); } },
 fastQada:(v,el)=>{ S.fast.qada=Math.max(0,(S.fast.qada||0)+(+el.dataset.d)); save(); render(); hap('light'); snd(+el.dataset.d<0?'mark2':'tap'); },
 homeScreen:()=>{ try{ tg.addToHomeScreen(); }catch(e){ toast('Не получилось — обнови Telegram'); } },
 pro:v=>push(v), paywall:()=>supportSheet(), support:()=>{ if(NATIVE) return; supportSheet(); hap('select'); },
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
 toggle:v=>{ S[v]=!S[v]; save(); document.querySelectorAll(`#sheet [data-a="toggle"][data-v="${v}"] .switch`).forEach(x=>x.classList.toggle('on',!!S[v])); if(v==='autoNight'){ const want=nightTheme(); if(want!==curTheme){ const sw=document.querySelector('[data-a="toggle"][data-v="autoNight"] .switch'); if(sw) sw.classList.toggle('on',S.autoNight); themeReveal(()=>{ applyTheme(want); try{applyTgColors()}catch(e){} },null,()=>render()); snd('toggle'); hap('light'); return; } } render(); if(v==='sound'&&!S.sound) stopUI(); else snd(S[v]?'toggle':'toggleOff'); if(v==='vibro'&&S.vibro) hap('medium');  },

 invite:()=>{ const uid=tg&&tg.initDataUnsafe&&tg.initDataUnsafe.user?tg.initDataUnsafe.user.id:'';
   const link=CONFIG.botAppUrl?CONFIG.botAppUrl+(uid?'?startapp=ref_'+uid:''):location.href.split('#')[0];
   const text='Ас-саляму алейкум! Давай держать намаз вместе с Mihrab. Бесплатно и без рекламы.';
   const share='https://t.me/share/url?url='+encodeURIComponent(link)+'&text='+encodeURIComponent(text);
   if(tgv('6.1')) tg.openTelegramLink(share); else if(navigator.share) navigator.share({title:CONFIG.appName,text,url:link}).catch(()=>{}); else window.open(share,'_blank'); hap('medium'); },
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




 custom:()=>{ const v=(document.getElementById('cz').value||'').trim(); if(!v){ document.getElementById('czerr').textContent='Введи название зикра'; hap('warn'); return; }
   S.tasbih.custom.push({ru:v,n:0}); S.tasbih.customSel=S.tasbih.custom.length-1; S.tasbih.n=0; save(); closeSheet(); render(); },
 addr:()=>addrSearch(false)
};
const FX_TOGGLE=new Set(['toggle','uiToggle','remToggle','notify','natNotif','natExact','adhanApp','fajrAfasy','travel','toggleApply']);
const FX_PICK=new Set(['fastQada','setCity','setMadhab','setMethod','setTheme','setHero','adhanVoice','target','useCustom','useStd','addKind','gzPick','gzAmt','gzFund','mqF','zkTab','zk','tbReset']);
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
    closeDrawer(); go(TABS[i][0],wasDrag); };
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
function qSura(n){ if(QC[n]) return Promise.resolve(QC[n]); const file=n+'.json';
  // В старом офлайн-кэше может оставаться прежний перевод.
  const source=+n===18?qGet(file+'?v=2').catch(()=>qGet(file)):qGet(file);
  return source.then(d=>{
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
function qAfterRender(){ const top=stack[stack.length-1]; if(top!=='sura'&&qIO){ qIO.disconnect(); qIO=null; } if(top==='sura'&&QC[qN]){ qBindIO(); if(qJump){ const el=document.getElementById('ay-'+qJump); qJump=0; if(el){ const bar=document.querySelector('#view .qtools');
    const inset=bar?bar.offsetHeight+parseFloat(getComputedStyle(bar).top)+12:96;
    const y=el.getBoundingClientRect().top+scrollY-inset; window.scrollTo(0,Math.max(0,y)); el.classList.add('flash'); setTimeout(()=>el.classList.remove('flash'),1400); } } qpMark(); }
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
 ['#tabs','Внизу — главное','Азкары, тасбих, Коран и профиль — в одно касание.']];
let tourI=-1;
function maybeTour(){ if(S.tourDone||tourI>=0||tab!=='home'||stack.length) return; if(S.seenV!==APPV) return; if(!(S.agreements&&S.agreements.v===CONFIG.docsV)) return; if(!S.onboarded) return;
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
let mkPullT=-1e9; function marksPull(idata){ if(!CONFIG.apiUrl)return; const id=idata||(tg&&tg.initData); if(!id||mono()-mkPullT<20e3) return; mkPullT=mono();
  fetch(API()+'/marks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({initData:id})}).then(r=>r.ok?r.json():null).then(d=>{ if(!d||!d.marks) return; const got=[];
    for(const k in d.marks){ if(!/^\d{4}-\d\d-\d\d$/.test(k)) continue; for(const id in d.marks[k]){ if(!PR.some(p=>p.id===id)) continue; const L=S.log[k]=S.log[k]||{}; if(!L[id]){ L[id]=true; got.push(PR.find(p=>p.id===id).ru); } } }
    if(got.length){ save(); softRender(); toast('Из Telegram отмечено: '+got.join(', ')); } }).catch(()=>{}); }
// вернулся в приложение спустя время — сразу показываем актуальный день и намаз
function resumeApp(){
  if(document.hidden) return;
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
function liteOn(){ const v=S.ui.lite||'auto'; return v==='on'||(v==='auto'&&weakDevice()); }
function applyStyle(){ document.body.classList.toggle('lite',liteOn()); const g=(S.ui.style||'glass')==='glass'; document.body.classList.toggle('hs-glass',g); document.body.classList.toggle('hs-arT',g); }
function init(){ applyStyle();
  applyTheme(themeFor());
  if(tg){ try{ tg.ready(); tg.expand(); if(tgv('6.1')){ applyTgColors(); tg.BackButton.onClick(()=>{ const modal=document.querySelector('dialog[open]'); if(modal){modal.close();return;}  if(document.getElementById('sheet').classList.contains('locked')) return; if(document.getElementById('drawer').classList.contains('open')) closeDrawer(); else if(document.getElementById('sheet').classList.contains('open')) closeSheet(); else pop(); }); }  if(tgv('7.7')) tg.disableVerticalSwipes();  }catch(e){ errLog(e,'tgInit'); } }
  if(S.pro&&S.proUntil&&S.proUntil<Date.now()){ S.pro=false; save(); }
  syncNight(null,true); render(); if(NATIVE) applyTheme(curTheme);
  if(!NATIVE&&'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{}); setTimeout(checkAch,1500); (window.requestIdleCallback||(f=>setTimeout(f,2500)))(()=>{ try{ const dp=document.querySelector('#drawer .dp'); if(dp&&!document.getElementById('drawer').classList.contains('open')&&!dp._h){ const h=drawerHTML(); dp.innerHTML=h; dp._h=h; } }catch(e){ errLog(e,'drawerWarm'); } },{timeout:4000}); setInterval(tick,15000); setTimeout(()=>syncServer(true),1500); setTimeout(()=>marksPull(),1200); if(NATIVE){ setTimeout(()=>nativeSchedule(true).catch(()=>{}),1200); document.addEventListener('visibilitychange',()=>{ if(!document.hidden) nativeSchedule(true).catch(()=>{}); }); }
  document.addEventListener('visibilitychange',resumeApp);
  try{ const go=new URLSearchParams(location.search).get('go')||(tg&&tg.initDataUnsafe&&tg.initDataUnsafe.start_param)||'';
    if(go==='azkar-morning'||go==='azkar-evening'){ zkTab=go==='azkar-morning'?'morning':'evening'; go_t('azkar'); }  }catch(e){ errLog(e,'startParam'); }
  if(!(S.agreements&&S.agreements.v===CONFIG.docsV)) setTimeout(welcomeSheet,400);
  else if(!S.onboarded){ S.seenV=APPV; setTimeout(()=>madhabSheet(true),400); }
  else if(S.seenV!==APPV) setTimeout(whatsNew,900);
}
init();
initAccounts();
