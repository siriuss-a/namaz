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
  log:{}, pro:false, proUntil:null,  sound:true, vibro:true, theme:'desert', mode:'auto', dayTheme:'white', nightTheme:'desert', mode25:1, hero:'sky', az:false, fri:true, fast:{log:{},qada:0}, ach:{}, flags:{}, ui:{jamaat:true,quick:true,tools:true,labels:true,w:['timeline','ayah','quran','sunnah','calendar'],style:'glass'},  khatm:[],
  tasbih:{n:0,target:33,phase:0,total:0,custom:[],customSel:null}, zk:{}, qada:{fajr:0,dhuhr:0,asr:0,maghrib:0,isha:0,witr:0},
  travel:false, remind:{on:{fajr:true,dhuhr:true,asr:true,maghrib:true,isha:true},before:0}, adhan:{voice:'',app:true}, notify:false, celebrate:false, updated:0 };
const clone=o=>JSON.parse(JSON.stringify(o));
const isLightT=id=>id==='white'||id==='sand';
let S=load();
function load(){ let r=null; try{ r=localStorage.getItem(KEY); if(r) return migrate(JSON.parse(r)); }catch(e){ errLog(e,'load');
  // сохраняем нечитаемую копию, чтобы данные можно было восстановить вручную, а не потерять при первом сохранении
  try{ if(r&&!localStorage.getItem(KEY+'_broken')) localStorage.setItem(KEY+'_broken',r); }catch(_){} } return clone(DEF); }

function migrate(raw){ const o=Object.assign(clone(DEF),raw); if((o.v||0)<3){ o.method='auto'; o.v=3; } if((o.v||0)<4){ if(o.theme==='emerald') o.theme='sand'; o.hero=o.hero||'sky'; o.v=4; } o.tasbih=Object.assign(clone(DEF.tasbih),o.tasbih); o.ui=Object.assign(clone(DEF.ui),o.ui); if(!o.q25){ if(Array.isArray(o.ui.w)&&!o.ui.w.includes('quran')) o.ui.w.unshift('quran'); o.q25=1; } if(!o.q27){ if(Array.isArray(o.ui.w)){ ['ayah','timeline'].forEach(k=>{ if(!o.ui.w.includes(k)) o.ui.w.unshift(k); }); } o.q27=1; } if(!o.theme23){ o.theme='desert'; o.theme23=1; } if(!o.mode25){ const lt=isLightT(o.theme); o.dayTheme=lt?o.theme:'white'; o.nightTheme=lt?'desert':o.theme; o.mode=o.autoNight?'auto':(lt?'day':'night'); o.mode25=1; }
 if(o.hero!=='minimal')o.hero='sky';
 if(o.mode==='day'||o.mode==='night'){
   o.theme=o.mode==='day'?o.dayTheme:o.nightTheme;
   o.mode='manual';
 }
 if(o.mode!=='manual')o.mode='auto';
 if(o.ui.lite==='on')o.ui.style='classic';
 delete o.ui.lite; delete o.autoNight;
 if(!Array.isArray(o.ui.w)) o.ui.w=['sunnah','calendar']; o.sun=o.sun||{}; o.adhan=Object.assign(clone(DEF.adhan),o.adhan||{}); o.log=o.log||{}; o.logT=o.logT||{}; o.fast=Object.assign(clone(DEF.fast),o.fast||{}); o.fast.log=o.fast.log||{}; o.fastT=o.fastT||{}; for(const k of ['spack','beadSnd','bead23','snd3','soundSilent']) delete o[k]; return o; }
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
let curTheme='emerald';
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
// Original MP3 files from the pre-2.8.0 UI kit, including wood_soft. See SFX.md.
const uiRecordings={
 "tap-03": "SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYwLjE2LjEwMAAAAAAAAAAAAAAA//uQwAAAAAAAAAAAAAAAAAAAAAAASW5mbwAAAA8AAAACAAAE5ACqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//////////////////////////////////////////////////////////////////8AAAAATGF2YzYwLjMxAAAAAAAAAAAAAAAAJATAAAAAAAAABOT5Ye5IAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//uQxAAAFgCxJlWtgAMKGqTLO9AAAADDIiwwOmQYggZQsZYkY4QDgjsooMxMCHBwsYFGibHChBlg19c6KkOYdjRAIyFVN9mTqa06WNNlKTCj442fOnozmZE4uFOBeTcWc1lJM3JQMRspUHYmztQNFdAOWzLRmBAACACzBeBBxIhQRUjEFjs7a+5bluW5blu+7j+P4/j+Q5GIxGI3G43G6enp6enpKSkpKSksAgD4Pg+D4OAgCAIAgD4Pg+D5oEAQ/+9vKBhLUAAAAy5dAzcOQ40WwykRsy4PsyAA00OB47rmk08X8xsR8wJAwZAI1W9gwy0c0KFMxXLgwVAAwABc02ws+IG0w+GUxSCMLAiTBacj9QZ4JWYInggGAQNICTBEAjA0IBCCpoapRi4VpjsIJhsHK/Jp62gmBAEI4oPMbMFwgQ2Vej8DABnZyhq4uUwF2IzMA4AIEg9wZp3u5a/D7+s+fyapflOsq3//////f//xxq5arbBX/h08CpEKt/8qWFSqo3//3rUBBXMS4OvqPjoOy+BT4GDTIDULUqnyUyXV//uSxAyD0vhnAF2sAAgAADSAAAAEL3BZy4stkjAUJKYMUXMsZ4wYEyHLbK6h7OU3mlF/i20CIJizSCzbTL+y3DGlpaWzyE8KCgoK4dFBTYvhQV53QU3F2QVwb0FNiuhBXneCm4/kFeN8FNxdkFeN8FNxdkFMBTYKLiisgpgKeCi4orIKY/+u//hf/9N//hf/9N//yUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ==",
 "tap-05": "SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYwLjE2LjEwMAAAAAAAAAAAAAAA//uQwAAAAAAAAAAAAAAAAAAAAAAASW5mbwAAAA8AAAACAAAE5ACqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//////////////////////////////////////////////////////////////////8AAAAATGF2YzYwLjMxAAAAAAAAAAAAAAAAJASkAAAAAAAABORmkjuOAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//uQxAAAFWy1JBWeAAsKmmUrO+AAN9kFNjgRpOHFIcTxrIGQEWsQBpjqnYnF4gpgX8LiGAQGYHBphEJmEwiYNAqr0EhUDJlE1msFIaGJAXLJp9pm94ScNgZutjmly2YLChl85mdzWZZIpjUUmIQ6YXCphEHmCwSAgeAgQWYLaF4EHExFSKkWIoOsdd7O2dtfcty3ffx/H8fx/IxGIxLI3G5fT09PT09PSUlJSUlJSWMA8PDw8MAAAAAA8PDw9IAAAA4AAACUJKAAAAABnWyRgoGJOkAOKkzYP0iKEwKAt6gwLzAoGjAUCgCCxgmFQjAYwgCQwTD0wDABp5geATmBmD2YEgO5hbB2wCxExsxiTBYULM7gl4xLhizBQDTML4GdRRHQAgAmW6PUYJ4DpgXALotGA0ATGnicYIAMTpf6VohS5SSEpPWW0kzvrlRGklNRTqYoYrQT+X6y5+X/j/uhDtt/cYa7r////////6vKvbloSt/yxYqWHL/+48dOsa3//ptrAAANLMwXKOf7mPBbcOdXaNGw2MlD5NEDtMmAhMOx//uSxA8D0jBm7H3dAAAAADSAAAAEuMRAhFQIJgCRNRRZbDstxutJLqmAAl0R0IZ94dvkffMZoEcnYffUc1AVDJsGYc9M3EOzaBUky7Y4cA3KozYhf6JqKLLbUy7Luy3QdEwNDwVOxLnsRA1DsSnYalv8FYKncGsso8sFXagaUDX/qPcGp7lqwVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ==",
 "tap-22": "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",
 "mark-23": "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znntZHOajUU+ecntv///8y1V/L5VfO8///zP9a1kUTckjFf0cAo2cOSolrkUWLAKiWmhKNXAAAGwwBlkSMPRkq6ZMTGTiJjwABicDBCYjtydoKdSEkvMOAZVAh0AQIpOJ7rQYGyBkbIG6QHEJsodDw2MB46cKlioeGyhwuovCcJwqy5k1VrLLLYssdLfI1ayWWWWSwyOy2WVDL/+yyeTKGBgpZZZZLL//5MsslzJllssss//ln///ykahgoIMDllgMEGBgqllkdBxIEFBP/7ksRMA9PB2natpHSIAAA0gAAABAwYIGBiVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVU=",
 "pop-26": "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",
 "error-22": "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JmJCJazm0iFKSpuNYlKoZnuB3ItDCFMYwSVFEf6oPJRLjbydpLWE1pYv5aoyAI4Thri4BmoVpr5OJ0M1pjoJwkQw8ABgiDgOCaWuCu2KP1GY9R4Z9x/HW9d1w9uf5f/l6/0v+///QESpcbVRKqSk2tUmXqxmY6qgIn6An0jUBAQECPYCY7salqpASATBgIwwEbHxmDCmjM1Jj/mDFpbfxXEJ8+fQ1bSC90+vR9GhPaPldDZYUsXDFPMfy0fqEtSGvCDHk9UzmnVDBhNbjDQ1x29hDeLEpS2k5VMFWtrLikxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//uSxOMD11no+A6J98LrPZ0B0b74qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqoQjgErAWE2qI1kEydARyTCOBFFMplBlo07M2AYajlZQIRGOEmFHAEoIDoiNGHFhBQeHkwFCpFVNFVBYdkjfvk6zOWlNyeN/IHkEnir/PrBMQjc5R0UujMSj03SW71qzTTMzUt2ByFBQwIOjkZMtRyNWChgQdHIyZbDL//8jVqDRyMvk/+X/zVgoIE6GTKGCgwjoZGX//y0jI1YKCBA5ZWCggQdHIy//7LJc3NzcararxySh5IRCL6RuBKVh5Goah7JB+ofi9j5UQNDEqg09UxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/7ksSgA9mt5JoNDZ1IAAA0gAAABFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVU=",
 "mark-04": "SUQzBAAAAAAAPlRJVDIAAAARAAADQ3V0ZSBVSSBDb25maXJtAFRTU0UAAAAPAAADTGF2ZjYwLjE2LjEwMAAAAAAAAAAAAAAA//uQwAAAAAAAAAAAAAAAAAAAAAAASW5mbwAAAA8AAAAUAAAiSAAYGBgYJCQkJCQwMDAwMDw8PDw8SUlJSUlVVVVVVWFhYWFhbW1tbW15eXl5eYaGhoaGkpKSkpKenp6enqqqqqqqtra2trbDw8PDw8/Pz8/P29vb29vn5+fn5/Pz8/Pz//////8AAAAATGF2YzYwLjMxAAAAAAAAAAAAAAAAJASiAAAAAAAAIkgWkDYGAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//uQxAAAEUWBIHWoAAOxQianOzAAAqZAkLfpOGKIGQCDAM0Lc48k3ZUxDI+vk9tEBVwISM0WCCgqBMOFXEALgFYeuVygOYQQqGZACCFxk003QL5u9BvoIUy+bummnqQQoINrToF9N1If9BBllw0an/oGBcNGQbqQQ/1GBfN3QQbUmmn+gh0EEFlw0Zaaf+t9tab9OpqZfN1F8vvwfeoMAAACJ1TpigAAGDwEGLIdwOBAKbGBAKNQFWOoxvMQX+H2nMUSWOvwQMZgPEhGVM8LXawDRhqDGjwmwrUTyRIhxVG+QQGoBOIoAgAucuEAJIyJwumcvEOHaRMvlghw6yQNzQdYbIRUvpokyRMuF46YFgiJBi2xkkLjDbCHmruTBmSJ/UVA9MgxFLqNxHY07rNibAkgZs0qLizQWkGlhwIzg6ZwfxHQZQ3pkkAUAfyAGSCZNldZq4CTCDS+vKInQksENSUNuiLnJ7qNE25mkbNqyHENV1kEGj+gNo/zhKDQft////2N7////lAcoVTqEQAAZCpABO4Q+yxragBcYwRII3fM//uSxAqAVp2nLZ3ZgAsyNmSh5magk85VgzVIQxHBAvqBgFTNfZ3r5dJ00SdI+Xj6hjhOJ4ZxSTpod3d0jpRNyOFDl04fSPd3d0qKzEnDgemKKYkQUy03d0l1osajsnQ0JI6tfU/VTLo4RwkMA0NHNICgpJXsYl0gpOkyBSYAyhRhXzU1q1UKGqxARPBeLJaRfoehUkTZGi4CSWSSTW/a6RXdET6WiwpX1Nu5sQIrDqC10nTNzEABICizgBc7KEMwAAcYBYRJhFLqmRiE8YLAD4GASLeprMlcqr2ilVvc1uxPR20z63oS4kL6u5Huaz8MZTsuEaMgPN1x/WNdtC/CxIi6Ep6hqZRzSWZnt29yU8fO9KGTYw92p+/y7u9yl3qonY3sPHShCpBfmeZT33uVe9kM1SEDqfFE2k/JeVrX3uXe1ufZuU/Fi8eOimrWp3Kv9b92blfcPYtai0ktdndU/1u7w+vug7Fb/YzlFdW/ua3h9v625baeuFRIFDT9Phc1y9WUw/DDtluAaAphEFxh2G50h2JjuL4OGYuWs5iUJicqtP/7ksQQAlihqxwOsw/LLrXhVrkQAYeR3ZZVKiDGDz8I+8u+ey0sznnMaVASnHnX7XHtZ6C8MbJ6hDtJfPDm05MPU+/d0uEPZtZstEZLKaL8+Yd73dLymvwTByNz8EoT4WKxbDuP9xq8rWojFZVgFsiaYcWNlV/LfN8y7j9azEotHG+40mioO6y/+4/ljWprr+1ZNfoMdWt4/z9WdU25TUdqfj8DU0azpea3+OGX1fpr7AYPj6CtWlqpcQ0aUtZzy3Sw7WTBohMql49e1DYr8OhmYw4CTFJIHhQDAlJA4ALAClR1kNLpXIGTw00iVEgHLHyOccPF0qGykamLrF03OyKpm6BeKBPld3dFRstaBkk6i6QVz5epLNVS7QNkjE8VjwrySZqXjFFJzFNHU0jSKjpE6gQgnYgpOl1Fa0eZESIqVhWwfqIVFmETKBu1FvWijMSkXy8ThPkNKhdNfrRexZNDpoVmZn9aKTspIpk4dE8kKbIaKklpajpNKIsYkyQwlysTpOm0WgAAAACcXRAAADABAAHgITBoAgMNkBtPowEgjh3/+5LEDgAZqSsjOe0AAr804lu/EAAFUwgwKTHyHoN1Jm4xKAqzUThCMFADwAgImMYQmYGwjhnGB4GE6Cab06m8dH8a1DKo0vRuj8qIAYsZAWsDKaZx3HysGZEGVCIiGBCsxhmYj75OK99M+jL1uMngtukppKerZlk5/d6FQKRrPIFUFWGu/jSd3zDn9/4TFY21yWReMa19zD/z+7F72f/9ybmo3S2pdS29Za1f3//hz/z/ff/56cr09SvVrY1b9VeCS/6P7vpAH18AAIANLgl8TAAQBQwDkBgMBxAljAdwMIwOUB0BITcYDqArGCGgiBs8AvOYpsHUmExAypgggDaYBiAwGAlgFwOALggoHGF7RpE6TJdL5Pzo40yAKLRs6jEwdA2m1TGDJmqiTSTNUlKUpNFNM0SRMhnhglBUyUkcZFKp1OySBKiwlU97IqbqSUbm5gK2MkktFD1M7GJROIGabMr/8yM0UT//+9Or//9f+j9alOUTdwwAZXYpcAgJQwAMAbMB2ATDCQwvAwxkBJMDuH8jEbxBMwTxTYOGITKzh/0D//uSxBYDWnmtAA/1q8MFNaBF5jawO5oTL8yjCghyqIBgyFpEA4kCLfL0bRsrwNxVDWZmzqUxahe+04luP0tFSWcdWL0EbonSnKF+teZGV1pFI0dZ5EholIMpLGZgZupZ6+qXjwn6g/j3KbIbu5wmpUVzoHUZJwAwUE05wuE80emTXPm7D3JrmA90mrXofqJgtjYikJt//HqmORf9v50d6JMGBT9MvrSMDQkz47Bwj2OlIPoC0MQlCU//2/5ESpkNBYBcBADmAeCqYIQIphjj6GQuDoY9J1hhDD8Ge/H8bmrDhlqggGEYGiYYIBZgHACjwcaOJgIgXq+TzaA6KZEokjJHkYWPACOGhGiElMoTBDPF67kI8q8fNg6tTKzpxbXOTHuMZpo2RPKYbRv5LPzM37OlzYrlUXWzdvtKZK35nOWWLQQ2UxzjO7oGzGrk4uhlKI/S6pBZxSLH/qKZ5IxXV//UXv//OlBEmHvkU5mZiVkckh7lYwYzGgO0uGxd6hkAGegERzBAXwYRhhwKxgeV5mi1RwE7Z96DgMXo58Rsw+RIwP/7ksQSA5hhpP4OvbXDJrSfheWr0tFQyHBUwHCMw1DocCMxIAUwFBsLgCEA3BDjJVsPicLaQlaxMelI3Q+LVxi1ZIDFEbmDRxwFReVg3LquHOWO2f4p4dijSsRx/1q8tLagbtSsHENabaU9NQIvw+j2pI+V0JMpGM+3f93eHvDcut3ueh0zQ53mM41JP/r/URT17P//v/X9Wi1X6zVlEgFREwNljMLYWZIjGBZnQ7f/tbUv7xM+LUGBMCuYGIGZgBgqjIEREESYbgAxnGlSmVCQOAD/TSDPhMYIEwwqgQzAdDEMBsCswdgcTBdBQMFEDJHNiTYBGAOx5eKxWR2CoAErpabGGdRSBIea0685L89ROKW41L5fOuFP0Ehu2P7uxVxjVjvbdyaxXjZoJ3LV/Lm/wZxusuRaR5Ow7eo1hpSMWdVItDYUONZNtzj6Cc29l2YCTJEOqIuL/l7ktSVHN5u3dKdCzV/V+v/u8RY0CsG6gwJwYiHEgFVfTZR3bFUNoICp4G4KNmAQAmCgdmAZNmKAkGMpzm5x9mpBZmUfHmRI1Gz/+5LEEgMWQaMCbukNi18wXsHmNuh4jhyYGG5bnOPGsTAwyZECSk0L0LVRtcf6G4lg3ZdjjSSo1qFTPw/CaTsvj8klmbvQNfiWD/wJudScbnswjDBGKqxDsbGvSQkfZ5Z4qaSLP0VdlvF9trjlB4P1mLepsaPqrs7EAPRhPd3CLpwuQJrY+R2sybc3UWwi8s6VH//xzH6Tdkgvj/9aZpg4k4WXTKMAcDMVBCMDQGgeDCMD4GsxLxqzEoGQMqCDYxnipzNBi1MUI0MyXB+jJEB/ME4FMwVAmTBxA0GAUjAXASMAUBwwCQKhoFJm6ls286jTXlhndUOYGjg/66l0NfMSgZiUYD0amYlWHXhFlbCkM2qUn4MV4wj8dpDk3pbKwO425n/fFEB0lpVcf3ek9Wu9duP79G15dIF6ol2RIcpHSxE4PpdYPhqQS4TpmgmSB8mmiRMRJqNkH6+kq3rZL99DopaS01XYDJvQHxszS+1A6ArS5izQKVpK2ERduiQAIWAcDgVklDADAtMBgCUxFAMDJzc6NBENswoFnQKY8Yxwe5jL//uSxBOD0/Ug/A9pLQKWo59B7JmoAcGFUBKZq4IxRii4FBmpMggWY4EXaLUPpBr+ytyoKQ5MFht6IlPO9p5E+0nl4LHyVTp7ebKMLjPx8rhlDyX35sOrv+ff7TnO45bbOyferxdrepmfTvbLFYqs7YTxadN3Oe0pJJ77kr7E6f/ZsBok9G2v9E5f79+zQ3UcAaC4CZgOAeGD6BWKA4GEeHOYiAuJkSKGmcmVAYrhwZvzHomAiLYLASGCIBWrGIoDPbOIMfVEJRWEHEqrofMBdR1oKQNYEp09sonIrOye/rHLfzZ1UFD4w+/j+NudS1vjFDr73M12eeU24VZemZysdwYhv8bVnUN9k8PSpjo/HxJ+QPDPYGVp7t1FJ16vcTVS4VubSSWj7jybuL1XHXIrqug3ShUApACR0E6BU6kIFBRl2hOANidOAetNMzkMf1nOEWXMlVOMjAAMawoAAaGDIEBAuF43/TrgCL27cIhp2IjCZ2D5TGNWJsMJWaasOKYGeK2h0jPUjJPlUzrW2Sy5ZmZlmVNspz6HuyruqJlqSjlKPf/7ksQ3AxIJPwJtdGfCbbSfhdMe8K1b6v7A/hwz1LBr3GCcLJVcsJkwaA7Bx04IJ0AINAaHv/tAJugFBZUBguDxguCRimHplOJ5lwOh+M4BzS0Jqx6pxVJRosXRo0EZhuEphIHIsSBMEyygSABgSBBeGD2lNFhuL0stbm0xjbjXKstkpEMlts1STNTuvrM2/+u8/4/Mb/s8OzeiVu0Z2bDJ+5Jm2HOzHVhJ4x4Ziy5UWRdjUYaLts8P4y8m91r//3zq/b/T6/+/U6C8vc1/+3/CvPoAtAAAYwBAIiYAYwHgNCQBUwYgWzEnC/Mps3QyNxbTKcMSNE4gsIJxMNcDEwfgAjA5ATIACAsAyHAVCEAtCFyV3xV2oU9r+vtAUYkjyUtq/0XDkgqIwdmJBHVy9lPdf7dH6Pc9jnpSUrpdxFhZBpGd3ORRrUsJoKjSisQETuKCwpEsxyuhH0lSpG9a+m1ve/+r/W+Rg4GXrrEfbei5MWs7nK+8BgIiYjADQECQtQ2oMDkCQwtxhTB2PqMyEM4wzGHDQGDhMX8QAwkwLAgDcwH/+5LEZ4MUWaL8LxYXwpc138mPILggTDA1BYC4HAyAYwQFAUK0NIkcmm4epHnf+uCZLO1C3NLV1tbC333//f/FcJcPPCVO0T/Gkza9ZfNwZNjrR40LGY2RRGMtrHZbtIujMZrlXDDlraaX+J4/i7+LtLn//6////6gacKHiwL7lhQVGHKYHCiAOF5T9y65ugCfFIFMxpiAIwMAHTCACRMRkEMxrTPTJ5BqMB1KI06xtTZYA8JtMShQarmJjwBIEzi16SjtvWrmMS+fmJlf9yA79yrOea6LR0Z6m/X+Z33nfvVTnczdzkMSqsUdh6jpQ9yZWOoyHKssbmGqfqaaXfmNzabW19UT2W3//9SfiMKwFcbjAEIoWBaHgEoXYXRw8C9EYL4EY8DJ/+3/SOAoDF9phsGKAHR0CwwGgcDBpAqMFkO4wGjLTCRCKMaMyY1qRDzG5BPMGwAEBAmGB2CkFgDzAGAVHgGUTFB1EZnB9p6fjkle7G5qW4/1Fnvelu//5WsXfI71JPODxbSL2hF/S7ZhGf8Mrt7m5+bnD8zDUoOiIh/0//uSxImDE5Gu/i9tS0JltqAJ4Z74viftVVOzX9zQ2k///+gQ6x4PeKSgyC0MEgIDcHwv444bB89JUQAmSqY5ZecyNjDctTJUhjTaOzGkZjXXkT/V5jJ8pgE2qYJhsHoGLUwMC4aE9KZectXJcnOUkfjrLXdB8IBuRJlHnrP5npdbdpq9ulX1eZNk3ZDx0cdHHzLUUeOQwakxcNEIxuUIKPnGlzXeVEQ0ZUaOhyjQ56DQio0p7f/pTM/9N/9H86wRgXMO2AWGrs9DhHIvpV/W79agEAiIxotQJARDoB4qBaYGoLRgRBXmMOCOZLQcBjPIlm0cG8etYm/ARvy6ZGUGcBJiIOvVhakpXBNyO0U/dpbMZAvHOalfPVd99fX8/8xEc/8818Q3e37Jx5A6CeL1s8ZdVCljGLUcOe+iqffmWKqkaBnG8qkX91Vc83cNptf3HX////+W+NPSSKF3xQB4cCIniUUEMPxcSgvLOCIHn+np/b1qGoDLkXQ4DwCAkJYoYegeYHC2Z8CQcUNuZBq0fOPKZGI8YmDEYWAQyIwdAVZRgv/7ksS1AxMxsvwM9OXCh7Zfye2hYIBBdBmcv7CrtiZpI5Kpmbzzt2+J80KgDNWSJaefU31Rv+6XjjM72bIpEuUfhCZJj6GOdBcnsrj7owsqfJb4h4GfHUx9cz83dU0fy3///5BgoOEEfkoIYiDBOK3h6GBYQRRKLLNQWwXguD+0f1AoBENiEGWiFQgykPNCST8qo2y+MbqUgyNAlDHDH0NqUdEx0AJzCCAHMK0B0wDgOTB5AtBICYGADRZRoFgCXWh6Xv8NazwgPYIjSHLVtdz/il7p1vbPw5kX3Tm/zx7nRdNevxHxb9FWdnSCR2EEGmpJL7mF0nMQXUXJO9drGHzSTB6iToiio+fXXMtBViLN7op91v66mD//Ozjn+frGgd5eZE0zkrokhigxyg7yDD0BENJDh9WKw8PcWlQI4DseTdYyXr5rSEZGbJjI5KYCAEcEZBEGhgKApSZ7IGMjRm1gYh8ZRjWgnGDYOAYWwzhhugmmAQFwXSIAawgCsGgTA0BtBIyRQdqbtW6NE8VDteZEwt2pv/rqbqJrivdT7a6r7fz/+5LE3YMTVbEAToUWwzC2Xwm/LOjf//HD/4Tq9C9szuh7LJaddrOo+aFB9NExpqDzTKrQlc7WdUPGqZxbo2eeNE0f4uPdbpmtjI4qouLiOf5/QJjnNpyg6yQGyComWYHwnAgSO8fToJ67AAkjgoggk0D5PGAIJ2333EKq60rW9KHAtmYB4D4OAkBwApgvgwmKiD4AgmDQPKpMqMRIySACDe8A8MUgSIwjgeDA2BULAOpg5AlBgEhgEAHGAEAmJAHBwAxQAO5kMSO1Nx5qfJbR0mG+v/rf/f37NuZj53z//528ZsZnZoRMJ6VqJq1knNWe3tIkCFb8MgaONDESCYWpIjJsLMJJz0CRJoOSkZA09EhKX///7fe+eP+3+79nf/r5oxudmxvXkIv/KrufqNfvtSSEuOVRrZ/IWnidFQpU+PM+IBbTpWjcMe6qWi1CmqkbGWECCy8kCRqACpgqnA8VMTPUrjGs6TyLQTFQpTQaEzMGLzXoNgcq5hiN5hkKokUg6FwqC4KDYvHFnajdNLFUyUDogB0kc1bPLLf3z//P/8/v//uSxPCDF+Wy+k35Z0NXNp7B4z749sVMzEQ9Pnts70Wns3piJefTp7z1v+klbs6VPoxNVuix5Qfo6/RPFXcDuPGJByxy+nSk1P9//y5nPXf3//30YjiocYB6tjHTxYjgSEKHsdZuBKCSLVh5I5qSzMC47wHJDpAjEOXFXr+PsS35omz65/2+9SiqxgEAAgUAwKAQAUEQKgEmAaAMIgfzHEUAMPoRcxIC9TH7B+MCUJYwsQbhgDcwKwGC3JABOYFgAJgCADoLrXZbXfq3Ryqbl8oiGEp1drM5SJobS3yOed7rmoV0MxHM6sSOUQsQQiKiYvDglGPMqsCAO5iw1AwGQQYo8YLiwmAo5gcUaHx44rKKi6sod+vs5KbeZqr/r7p6/7+KK+OwTfPsXVC3SBY3SvO1OnBKgKt6sQo8hioyYTgvq6j0cYyGLNiso5KmnEjzSlCcNnCPRAAgAgBTASBhMBIDcwkAejD1NEMD0FYwai4zUyF0MF0KMaC+BwMBgtgGJUEQCg0AEOAAtcZRAkE09nWVNjnqvn3+5tu3y/9b52+f9v/7ksTsg9f9tPgM9WWLHjafAeK++Kx9v639e9bv6VCsv4W+noELl2ii9c5f74HIq0tMdBQWp1CGblhiL2aaT1EIJw+OIhCEHvv+29/vjf/e93yb//t9f/+rYkFZZXMs28ty4OtKlOcSoUQuZSKopFEcqLbyFm9DJ2h7ko1wa7J8pDCsWfJJUoUFEDFFcBjIWRFABaTojAcMDQLAwBgQDEwBCMP0pMy0A+DCRNLNPwO8qGTikzVB8QdSMwEQ5pVFsXYaBfr8x6OZZXK+7kPL3O41cch8jK7bY9K07JSuXUjOVT2BT+5VvbhLHXCCNmfgs+oW+aFhrE6yqTdDHP+Wn0GptrNtm5kuzTkgZqdzjB3hGc/t2n5Tgv6pury6///tBnXEEz/FW1ZQ4UNgyiOFwHai0CY8FAvpoDgRRD4CjZESj69S2punEbTMwypWwkAIWANA0QACYVkiYgj2ZUkuddQqd9BObFQyZhUqYJC4ZOA+YPAUY9ieYQgSLAcGCqHAglypF+Hdl8D40+Es4COBEd9q1No3JTdi50n7q8YhTqIKRbP/+5LE7wMY7bb4Lxn3wvu2n0ntJVgzqr2ZetyKy6riiVx07fKUZVxOHs1XLanp6Mlih5mFy8RzZ6Nh4rHdqWPOX2h/NmZnp/935mZtP9M70zMzk83GZdOpicHQYF+U6oOCsoIBQecPkgH1gCyQOg6KxUbKC6FBPEImizoqzJE5pf/KeJ7eqR3f+VdyBooASFgMDAVAlMCgJcwbQETAJALMi9EIxHRDjFNINMtcCExkwrDDaAEMDgAwwAAAzAeAFBgCoKAMLJp1Q87F/OYrT1Sl3QVbncP5+P+Kn+J7n/n/5mf71HnFI7urmbu7HSePPTo8GglFxpVK55p8EUaUDUYOFwo48WDsRR7EDHDpRhFlLDPY5frpv746/v/vr//n/OViauYmcwXjBXR/I1xTcU6b5UZ6EzL61uadTr2dD2w3043PE6qWdmtFUgh7gca1g1pFTW1JdK5nJgOgIGA6BSKAdmA+BSYSgOZiDF3GUWGEYkQvZsbkqmHMKMYFwLpgKAVEgAJgAgAAICYucNACvQz2LtMq0e+z1Lev55Wd9+hlmq/b//uSxPID2Wm09g6JlQsltp8B5D74Wsm7qtFuV3NQY5DDDIwvYhxGOGUR0McbjRwwICRRA4dRSIBihEBgOQYIOwOHImcYEhwi43Fzs0jC750Y7qp8je3Azf+lVqa+bomJe1D0YnPO3rcS5aSFFzBoiUwa1EN0eB1NiEP0+USiXC097HXDlMS/Fh0Xw8DDAYESYGQEyUAIwGQkzAWBVMEoBgySznzKNB0MTUZE1oRzjAiCBDgmo2AADg4A8OAFLuoI1wNag2WS7HeFH+Asjjef9OZ3vqXFJKb5Qu63HwpeRka5xBIMVu6YUbmFEustfZlpasQ69L8LHs3TPQxPuxdVi3QQxc5+v0XbLHMLt+ZhyN20zOd9emXZ32dYyW7JTF2WHWIaAJaMo1Z62VF4cyYm6ocT48iEwgmAlg6dpgHBqbjqtaqrTet1UszVyapWahMBMCwLAGGDiAgYIwHxgKgvmAMPuaZkMJlShsmMpGiaRxShgKA2GEeAsYSAQ5gYAGmB0BSGAAsxQHKQTlb1TZl1up2bvbBATLpSpf5zs2yt1tLWLv/7ksTuA1ittPgPFffC/zbeyeGyqJCnsSAIMs7T4rmXEtlU+s+bGFlbYMKWFi9ENn6YVTbEylJmZQxpXLP8fzw3UFiVajSjxwhsuWBm861twnZYTVv2ti17Uzr2rB1nVt6rZcuMCZCV01MMZQpRPObCwFuiqc0D5UZPVZFU5+nkVKNHaX1EHG5E5CGkJjmChS7O5LQWR+6+fv338+/3MiZvWBEXDiJVr4ScBALShIYNncjY0M5b1MgwI8xLgrjIESNM2od8xFAcDB9BHMFoCMwAgHxICwOACdlkK9WHAnMe1qTUnW1sXzP/bp//5iZ/a3vmH19fxFtpzerSuJRupnQXr5aSa0jzt241zsP5rjPJO0rRhtIpNa1vToJ0X7YuIrROm1/+37/3bYR0kiaaqKrTST3GxsQJZQ3C0mjcOo2ggSaHkwzUkjaZDyaIiKNJqt+vlbqZaG+GqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/+5LE8YPdDdLqDw31AsO23MG/LOCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqAJW0RgIBACZYA4MFEAwZBEMCQaUycgoTNhReMHQ4wz7xNDI0JrMOQOoxCwUjAuATQBg4CVFJ8FLmsuy4ski1aNYU3cu3LW6tMk5pHDrIlkW8slXqnyv3Ivk5Ty1fzhK0a3sSdH+jXyi0TloszxUtWz20ixsJOStGWJFqqWJWRg5YLc+e+Ejbi0TqeTm3Kdtz/+W2fUza/LkqklMPZ9emZmp0vPcTKgROyael425smh0VB+JKxGpEoTzVatg/9f0VTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//uSxJkD1+24yC8Zl8AAADSAAAAEVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ==",
 "mark-02": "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",
 "mark-26": "SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYwLjE2LjEwMAAAAAAAAAAAAAAA//uQwAAAAAAAAAAAAAAAAAAAAAAASW5mbwAAAA8AAAAZAAAqcgATExMdHR0dJycnJzExMTE7Ozs7RERERE5OTk5YWFhYYmJiYmxsbGx2dnZ2f39/f4mJiYmTk5OTnZ2dnaenp6exsbGxu7u7u8TExMTOzs7O2NjY2OLi4uLs7Ozs9vb29v////8AAAAATGF2YzYwLjMxAAAAAAAAAAAAAAAAJAMVAAAAAAAAKnJnxRQxAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//uQxAAAFBGBOtWJgAteMmmzN0AAUAIZCZ5556qWK9uGFyJiLobKCQmc4cMRAA75A6tAaGNYMABc4J0NSLi5BmCcZNNN6aZfN06DLQLhcNDpAxzyJlAUGLLImkXC4aMmXDRCmm/pmZfL6bmCajAuMZkXJ84Rci5fdSCDUEEEG60GWmXy+X00C+fQNGTL5uovl9N//9BCmmXy+movm6jBBZmby+bp//QQrQQZaZfL6ai+bwDM8PuscAAAKjIAHAAAAZyMg2D36h0VBTGSSNNZaKiEMBJozApgaalpvmLW4CvoMbgZtAO0F4opQOyICkUHtEXYrYi45JMClRZQ6wvkOLD2SRxygTFhaUIDHTIL8gNSB1mqYIAAB1EfJuXTpACoirG4SF8awxLpDqAiFDeiLOuTQCAgwm6ANxC2dajRFRwOEHAk9Ij4boN/eSXkWChM3LzzMrsYoFATcKL0S3ySCECjzAt6y4GICsXknnjZFE1KQaWTpxT9Zb8dAkzdtBDxLDjYCFzIqx53/o//lhoQAAGEH/cepYKIbZi8zwtQehpy//uSxAoAWAnFO33KgALmuCYp7lHwaQVBphwOmOK+cbqgGbhOBlgMgMAkiArYMLjMiOB2mJ8eiaTGaH8AoBBY8LlJEqpKuiyyKokwFjQGAwcBpcDAZIAoskgQekLQTxs6LVstRDhYg3kumqnVR0WWYkBICCAEgskQ1SQVkkkvrzEgInBX+tFHIaGIQMJDgG5wpY2Wi//MgvAqO/v0jInisKSAXFQFgiOFB3/1XKQ4UW/9ReIsM0AMNSImrf////mZqokAABAB/94+726VlVft4YegB7hIB0wHQADB4FtNKYH4yaLjKwjAQWTFXcYWALTiEEL8lkuu3KrxxkxQEygBVWRyH7sASeQ01yvKHbUMCohNTdUx2FS7DOFBy/cgv81veP1+nQz8N5dtST+08OWKgB8AZAC2g2qtupZDA+VBfq1VUUiRA1tkRoW2dXozi1JF0Gx8OBNmfX6yUHciaAJgApwK7P/7uNYi7/X/WGtAtjFuNUm////+Pt38SkRAAAAQAAfv7qjuMQYKRADyVhzA0VC4YiBCMB8EUwpCgjR0JbBSNP/7ksQTgVkN5SuPdo9DDrylJe5R6GP4FhgKKXssMGwgaYhuUAw7Fa72u3B4hoaygMoNcC3zs1umltLEoBZkIgBMARCM4K8MYwkVth4G4QFCo0jV2MvQMwaDRmVJe/VWWB/AosA6QMoGZghZ6O9UmgcKKzL/MfNCFA5FgTMqH2W/eizqH2A5qLLME1f43BxIk6AuuCtQtnn+v6Q6g859v/TQL4XQAxRoiKSP7/l7//rGqV1t//WSxQBgf/7YC0OVJKFAAa0W3ZCwphJgBgNmAoBKYMZXBqLjemUByarHxhwJgoBKYmAhesKKitNWes/bmFNYBIiAUCqSq5qZ6ylkdiVNRRZzVCwgan71KRZwIEaN4SHAJFEqkmpGzrTcG9RR0lsp1t1KYsEPBN4DbUmjE8qvv1qH8PgMfds4utZ8ggHRYioltBP9Z1JFEiwGIEA4kVUm/rGsTyKIFRQL8SseSZv+xZEbJ//UsuCcwMUfMP/+Y2//yZIVf/+olhgAAQD/3WUUbPmQAGJZTqFLWAEAGBAAEaTAaA8MLsZs14SKDKwATDT/+5LEFABZReUnD3aPQzw06G2nr2kJgCAa8HeIQ+l4MCUeAOvCIzXiSLbdjA0LyYLoJl3bufbk5TzT7wQ0sGAMYKiabRV2ZQhuYFAEhIAwIcDEgxcBF6RxFdM85BA8dS0Ebq7lMjiZAi4BSuTRdmdBqu1MoBiU0T9s7TUZsTwHUECNzQ3v+k7HRqAJgCUDNBatvGskxRELgv9KyNP/2HyQT/+ozE6gacgQt2//MP/+odBCrX//OEtdEmAAhRi9E2tv21t/4Gd9rDyMMjEocuNDNc8ywKAAUoAg4ziIxQs3MU1YtMMSDsjWHQloPtfd9y3fdeHJZY/Onp7deZf+/UmVGgZsXdjbYVSzw77o8V5/k7G+GrHMAQDopuBEo8eRKUve95Cur8P9vJv93vSlKW1T/FICsTg3ECJOS9kYHhTbve96Up/8f4oxvY//pe993vj/t4iN36fJWlicEvQuPf+lKPm///e5BnuHBxjGM//Yw0NAODgCAEw0OCMwwAd8roCMPf+Y+4BViJVTACEABKkAIi1lnLOWUslijcnicGQuzLXh//uSxA2AGBXNTe2yngLuuecx3dJoZzAKlhqgGW+jDLlomB64yVGLghZJIphrXXZh27LcKtqlpaWlxxwp8GqvRl+VKYWBrht7gp9tU0qjUaf6Mv7KZa1owDQM8FzDAMu6qZYzXoel1Nl+OZmXLVnraFkLta9PrZFFExMi8Xi8TxeAqhFyC4iAkFNSIoo//qjddJJ/9VSyiNlFFFEEghZLxsbJJJJf/5GMjrN/9T1JJJJBfsqIooooo//86L0wAAAMAD/1VVRdCJsyaC8LTp3Cwh4h+QFEYYj6xsIE5SgdAUwes0FFajMxZ1KaVReYGg157issj3ja5vcGP9IRwTQ3cyXv4hPNakQgza5GEM0v5ZnYptU27U0/7YhXgB1pF5qpuUWt6//8j1O9AMHE4//Nf2TPEDAIohZsiBgXy0Fzx7/19w9EVNv/U1Yl4UCugZkEAFfANHBZg4k1fUn/0AwcIY+gOZ//TMCBgYIuFFro//1N0xySu7qVDiAAAAgf+s5TA7DoefKlLS3ZcsIXTVCYFoFRkrgIGBcAWiYpStcwAEczBf/7ksQVgVnZ5TFvcpNDF7yl0e5SaGAHTxa60GOSKzHiYjO5ildP8nO/rcFPq3pIHRkKuXBjRSEKGDqcYRAjwz61UzZFZ7jhhhnZibADAtSN+AJx5ixL2eT3f1/9heldJKoNSEWf/UT7+9TE+AA9BTWRQwGuOaAIJMUP/eicDOBDkVf84erCIMGFnZyqBgwAKjAxwZpFL8rf7oidwoRPozMUOl//YngME+AaqjJF1JH/6z3ULQN9v9R8OAD/1k+FM7sy8keJQAKCC2tF9RQAoAiGmHuHMDgODAQAAUmreYFyWbFWSoZs4hi38lCCYwXRgIN0eNPr9dgpdc4SA8RghOKKusXZNcoMeUq333VSWlVy33+4Z2JeywwvIg9aL/hyUStVCe5zD/6hqjMJPjqDzJo/smWP2ol4BwUKejxwXpoBEQfR/6ugJSKyf/nD1YSDhRrqIaA9mCL6JYWDW3rQ/0jEEzILBUs0D9v/1oGYzgIeAhGQY1Sb/5ZbqEuSX/z6DQAAAP/9vVKG2Z+/E0IQCd+o+i8WmMDAK8yQgPgEB0YIADf/+5LEEYFZNeUtD3KTQvU55eHeUmppIMwJk0zBvA/LSI70lLluXGIQGjFkBgdNaimP57p0s5ShxMJhZej/sABINNUQ8x2B0fGuKZrvnM+bw/DuNM5phtZBtUTjllJXQKns//9Xy6FxWSZi+Hmb/UTvaqkiWAICgLajRx8mISDov/7Z0JgRt//OHqwiJBzlBZgSoNKoDTUfiWPP+Wv9R0GicgalqPhllv/ugXxjAMHOBTGyv/5ZfsQ4lv+s+EQL//7T+RVos7BpfSX0lpNsvOYNFganFKPBEGCMmAX2MGvbKG/TxpH0lUYlsFmDAMvTAwMEXymu9/uEGw1LV8mCwKs2PNhGQcYQkRhMAQTPJ0pAwrG1VsUFJ8mk7KTB4EG3Kp+iym0/suf//uojBHqTOsfYtvV9Rb/TUosA1IAiVHkiZUFtD//r7jeEXZ/+cPVhIGDjKlqMwKOSApki36l/6kwQDQWBoaIgE//6CZcCysFLxOpN/+if8plr1xmAAAD//de5A6j+T+qr1XiWsWwGAOYXex6NDmDgyYZAaYBhUGBZLcWK//uSxBSBWaHRKw56kYMIPKVt7lJoeEYAjN2Gr6rRl1TADAVguThADzTZ6EWb2qZ6U4aJhIFATX/Bz3F8TC5BlJgrV7vurMtKr+9ZY5U0p47JgIhAg461p0cs7Q+1vH/1SVG4PSqo1xbUnv9ZkuylrubQgLAs2OmxRMwFw61f90qzIEiAkyKv+cPYRFg5KitArAOZgsLGuMip9tRb/7ilQomPOyQc1v/8ogLywGIRETZH/8wPr43TX5ICBAX//ujD042VzowlzKo+raRABltDA1B3MhUHQMBFHQIIFRmMEBCUxPQEEKY3YnY/K31BgcS6nzBwPfLOh/tnUwiLrwaClnTbgBUCmjm6YhAKxHYWHVPLO65W3yVXaZNEwK3zzQFcaz3ab2H5f/vVH0W7PHyQlTfyr/zgQlAUFG6iZSBsAK3/pcwAiGFsTb/nD1YSEg4q1jYCgkFk4z5OqX9Zt/rMgQCgWJI50Ru//1LMB9glVEKE6l//LD9ZGm//ngpAAED//8Je0+MudUL9UltIwcCSAICnidJVJOGcEbvS8wa6k1xA9P/7ksQTgdZ15SsN9pGCvDolIdhT0AxUUQpZuiphwGVmVhIDpb8s/DmanT//GDAsCnyoGwkoIGByRCMAoLn2gqho73cstcpqWOMhFUXNTAJfaW/eWVhv+c/ywKmlx/Rr/qK/+5kDUQIGM61hZWe/9W5iHJiSv/6j2ERIMDNpB0AURj7Rf9Zp/rOBIwI2RzATp/+pMwIeAhmCzh//8yV6Jb/88C5//9TNxMFXvGlTK5QpsFAGS7BwwnDgdmC4CCMAFpMoMJvLGuSai38SmYbybmDQWcOuYDALRYV+f+4CJgH7SGAoHubZfpACZXkeLFCxeA0lkqqXW/1jepKsFMZIVVNGALiWVe8vqxzv//ph5zdsbr/9av1thMIsfdnBQP/+vmYIEvt/6j2ERoUK6KgaEgWNEqb/2Nf+YAmYE+J6YpP//QL4YVB10nkUv/0j3lAt/IIKQAAMAD//623HfCR0qSl+iTLbcRgYIwjdIsvmYaErVQeMNLVNlwIQVfZ/HYoa0VMBAJcq4mdINVM+a03dTnr4IT3zm3AEIBmOhmgIW1iP4DT/+5LEKIFVkc8rLfZxgpm6JWXd1mABL/wJfw3nuUySUtwZmOJSZQADErt+9AVFz///H8cT8fJX/89/4kQ2NSAYWPP/17JCkCSb/1HsJFCgdM4E7CNkT/9JP/oAmIHATrQGt//0gIcBG0vL//pt5KIeoNQCP//ysQ49XcFU92mmYuKYIiwa1hSCgVMEQUWKtYwWkM2JAEeABa0VrSi1NlmoF2iDO4Y9/9tFfinaoIQiRTUAjoMYZxAo6hm+u1SMix7+eO6k3HhdgUkIGRgCQAzTQJo9/x/NV8slv/qN/+w+hUGqhcC//+YB7Q7P/qPWCIDC6yLMYBCEhkDAtv/P/6mJcKAU/uMq3/9zAIBgIAl5n/+s78pGnyMFgABA///Oy4bdLz7MwuW15LSLyGCJNmk5BEQQGCACzK8jCKOSLsmWKYztPIZXKQwCY7TRycywt4Z/KUYNtECAGbzGTq5MeQtKBEeeVqyJzVct58u9mK8sbuFEzTlilvnO0XN//+SpOeYkn/1pf7JmAmKbqOBZ5D/1dEP3GCl/6j1IJOGks1AE6BwE//uSxEWBVRnRKQ7KntKROiTlzs4wMNv60v9SINQYOApZ4XF/+9MmAKsgRB3//zr+o1+kAwCP//3yOQQ9kvW/ZurbHAGocYCVp040AUAGDgIu5L8wSg0JD+GXji9WvbqlYEw9dQnyDLv/zFoiZth4AaB8O24YRvMcCRCAnciMMDUDnO/zm8/rxRwzABMwUQbiU92klc7r///MRs+cHr/z3/uNl6lhbk1//qOhAMn1f+o9hJIaa2wm4KQIxL+s9/zoSiJ9SWpxPrf/1kwAvQK3Pf/50/5me+kCAABA///fvjYkNdM3OQQIFAALJmFQ0G7xIiQhAEJUTGHGBEonY4NM2kbzYx+mfESDC3aBAx7Zqrl+tqPLD5MaUFTzlD0lgGGAYoVABAcvc1Rie537v9s14cZWYIpICq7JIf3UdOd////MB4bcsD1/1G//jHjYfOBCAU3/X0hbRA1/+otYRHhcW1EMJgwkPhSP6kf+dBoZGTQedE1f/9SZoAkGClIqpM//0D/kqd8mF4BH/+8va1bcyAGBcyXMsMomISyMxR/RVMGwQf/7ksRlgVXdzSMO8pNClDnkpd3SaG6wYwMcM5jANNRPSU3JvtcOA3XtgYDfLWv5z5cRB88o8Kh0PUsaTlNfhRpVe6bUWUCpcvzxy1nTyiLmEY4m3tMl9eo2Oz///+PgneolCX/6zb/rEtJHohqaP/9ZkGSD0v/57CQcPN0QaiwcFLCH9T/9MEgIaez1DIf/8xBNOCIkTrov/84/ll/WAoAAQP///jkum8lZRuckqUqHUugYTgybxi4ChRUPoVhDCh8QW+TkpTORIIlHILLKPtkJBxqGoz3VfSi4cBpeo0nkqyLuQhLNDH8IJ7BIYWmzOk3hzmssK1JCjCCHDQ+xSX09Rjdn///8axf8fi3/5a/6IZKmrhfA2v/q6AoIkH/+eVCAaF1mqMwifE+qLTfz//SGZBglnUZiy//1VFMIIYsw1SR//Mvolv5IT//9ccJntF1WTVtXCmRIAQXNsxgLIuYYRAM5ywxgk3JHUb8umvSOZfBYhAWg1zEwdcFy5vPdZDqX4xUcKoi+sefEqBRi/4OgD7y9qKhEK5lvHDtm/SjSAID/+5LEggHVWdEhDvKTQqU6I9Xd1mLoPRYyBXWZCJo/6yUHrqGsbf9Sf/cMlIXohcOef/+sNHM0v/UeuEgWG8s6jMGgjEbl8tf0UP+kCQABwORueGM//rOEPAWG4KCz//mTeYH/lQgCB//+/isTvVWN14KEICRNvzCgETfoNQcExUB+ZaMBGXPmwQYqXfguJV5hsIoBMfsBBYoxlGeZctRkWKaxCANooVLX+L2m2zok2vnNh+QfEXUqmpoHCdKwGBhEBdtDRN0zgd1/+cGF4/N/0y9/qcRETNqcL6O3/X1igRU2/9R7CINECtUZgUCoLBcdZVb+a/1LOBAEg2pemLT/+pZoT4NogsWTZf/+e8lEv/NCAAM//3vsuj/cGWUd4vOnwgjCk8ZxBprmFgCmKAoRIad6gMoRE5il3hEUnX8zMCQBU9qt+9bUcUttJSCoHUFPLFMzGIXw4O3EjCN6e8sz1Tc1Uuyp0X2MCCCEpOjN/PJjO+///5TJLx+Pf9Zp/4+RM9NAQOh//mQY4O5f/zzQkMW1txHIUuOtFX6m/1qCFhBH//uSxJ6BVZHlHK7ussKTuaPlvs4wZaIyz//qY2AhIFUk8i//51vLDvIVGABgAf/75k6s3Rzjf2J9Gku0pEwlFQ21BEwMAMoC9TUdAIwURUB5kiCSABA1NIKzRQaBM5xBwox2mjOO++ksRBc+nYl2q2meksAxhPIXCg2XrNQJQq9+8aa1ALdGEhkwIH0BzsGDpLjHxGN/8fJg74/Fr/qT/6zQO1rhhV//VugF6hsf/nlQgBIwWXSBvQHCYfa/6jf/oAmCAzDstxcLf/W0yCAeBZknkXb/51vSLXqF//9y1I6tr5Ty+SgQm+gIMAy1M9SGJggAQYO2icYGE6eih8jSsivC6mERLMufQAUDU4oLW+Z4S8eFp9uwiGZXelycpqrONIr3zaiymVXX8z/VPMR9uBiOUemCPvSYW2497///keOy+Ui1/5t/3GoJkudMg25l//4nsYL//PVBIKN5VZwEigOFFk3S/Wbf6mGWBgR9EWJ//UtllAELQEQNJrf/W/mZV+KqED//6DtFMRf3qmoNC4BpwIrGCBkmxw3GA4DA4LU5h//7ksS8AVYJzxrO7rMCoLojRd3SagDA4KD4sKB4FVArEckGUFgYSaR6PDFcrPP7cTvZdfW0GCCWUzDCAs3KhBS+wSGEb1K6S3rte/dllailwW0jxwR+csdN1o////zEYiHSIT/rPf9YbgTVVawv6yv/6wxad//PUwkLFt1nAaqBHyJWS/W3+kiCEGDiKV0hgI/+qo6TACUAOltV//P9ZKt/1H7AEAAj+fvLVPct4PLDtIDACroLgExIZjwiFDBUkm9IVABCQR4uDCqsae2hubbCNAi6NIjuxStfw19pfKNFpRogBqk1BJKAQqawOCahtsRVpkX/r879WRO6uYwkUoFIczW/VrQDP9///0Boq6yE/9P/www2l1qDCW//6QswrN/88qEg4884CZwOYXCs/89/WoxCEmHZVnRxpf/emaBgMFpRVSb/84/lk/6a//3XlMqgiLQRIm6t0FQJmICEBcwERajFRDBLugIK4tCFADDABEANSsGwRAHoBYamoQ/7OSgRwwDpeu5IHU7S0u7qwBMIl5DoKgKUArnAxaUypNcaG1f/+5LE1gBVmeUWLu6TUqM5ouXO0jD8BsaVNdyx7jrKZlD1kADGFd0GSIBODGLHX1fPf5//WNYZFVNh1iq928nn/rUEJAsJ1JgkLNUv+rOnAKhBRF//KrLBohGA86XAHqARSBaB3Iq+cT/rSJsED0cswWowEBDX/6lsRoBuEBjcOE2LqX/ywrpmI9t5Pf73BtliMcnpcPADSiPgEBFlQkAAYJoGBlZhRGB4AqIgDAqAKBgChGIIa1YMwkBxAyx3CYI+6MosEhEAj+lxV6x6xrG5QlUDkENAm4YICexOXtYAoJmYhtmLYAl8GGJbrLlmWs8P3lFHXVwYe3sAkXHgLcSWR+2xbuXf2ymWNwtqadErFR9m8lv9NAIQoI0dJRPA0BBtb+pR2ougJAYZk+r/yRUmEAlFFas1BusDB8H4EWXX6iS/zAvgOG4IheXE0CfD8zT6ketjMuC1gkow3Q5peNX/+WD3WQwhf+deED9/u7dd6OUsEyu9kYEChcDSMMN2TiZ4eAAADNODhUwJAwAdIEYAgBa1oaf9br/t3CAD4JpkQ942//uSxPGD2ZHRDA92k0N1PKEB7tZoc99pWZDwG7zKHAoDwrAPjDZSUBQwEBNDALAEgG0wVisisbrfd1lLIfYYYBZFRgugGIRuJGInOPN///KaDEcNt2oisjz6bdSb+3UDUIGUWmcTCy9Gv+7M6RZBIeTKl/rbKqnBoVJ1G5dAiVB1kUIXGV+lV/NgsRBh01di6J6/U9bXTLgs8ADCCKw9//3bqG4fvJ5LAD9/l9+EXsfSYqzA6Ci7FNjBwWxqIU6jBACZEKgAIkCPmwSGgRlzTaSu/TRwgAMW6wKc1GLf9yY2LB6ROEFBJBVLGlimfQePIR142thh29Yb59SnmG5rAGAcYZeECm7uRiNv5J+7y5xuob9sXZ5S7V1Zt3/E9BwLuYOGXD/3brruISjFbX9F5qpIJBS1Wo6DVSCyEjCo36z3+ibAgAA5EaupxlWv2/TOF8AgODspPIq//W28jgzVaStq/8PytvfKrTYGT50RgEgCpwMPAINhhyA2pRGAOAFDpeIwNCOjUfA0YwkM/LhP5Nt1MFg9nEChYIqeqT+eeMNEgP/7ksTjAdl50Qot+pGC5jmhod5SaJL7VWUhcJlYEjbgCEAmpjqYYArcIYeaDbkzcr2LUqoXQZ2WUMd/o8MMEH1cOpCk9I1bs5b1U0zHpIxMFCWm6nuas6eWlut26bECCgx5gYB6/6av3OB/BDjz9S1KUmmVHTBoHJFBNAjwKSQLAVjwtKtB3Zn1vdSZYCSoCxoxMHMRSxt6mQUkmg5dMDcDAPgGvI7jRI0eqvrzq7OspEg616us8nX/3LUCarSpFO0+4UAXhlOUKAtCwb7KUMkJIhAeMCYpg0aQVhEAKqZzoHoqRaIABRdl6wKDlu9ll23vSOpELJbEzCAjWvQRMlABkEtLsm+zkstZ5Z83jfnHmX4ZFeR7gFpsvxMUKHaj5+/2tLOltbKcX5X67WoJtZTq6I1woFSRMHGQTb3VuqlQGWJJDqdq+zJBkqbLQL4FGYYXJsdrXbUg+t7rSROBCoIYZoTAdq2vXVd2XTH4JZAGBJEi6l7KQopXRerJslkhPm/TBhAw/LWFmB5jsEohXpsUHKZTYFQHNAsLMSJQSjKQR27/+5LE5oPcSeUGD3KTQy46IMHuUmkfRhAYLAejtBMUeWJwGVQFS6wMCgHcy5I8cc+tIIg9pJWYEAoiVLZUrKAQxGgZtWYCtfWrY9xlMah1wk0Q4Sxa8U4pNMXUpLXP3+1Muds1hqj3fva5+nTZdrBk4cCpZxAkkNJlMpdJuslSTT3dfQpti0pMasmBQmCx8a5OpdXVqdHpmAISwLCHZ1lZ6n92qWYGY6AF6gFj6SNaluumqru1cfzVfceSM93v8Kr+X4rMqA0vB4BmoMRL6GW4Kq0mCwMOqicYV98fwh01llqYMmwepnoNKRYjpvrOLcnJZXmqEqGFwcGYisykM+dKfFIyrTl1SqCSdJZDhHIGDlODPMOU1gzpBkrVObUXMUEo+Rv0VIprak62qs96INQKHZuZHUWZbKt93WdIANvzRKtNO1UtJopmiQnUGCMV8iqS9JHdt0KkWPBfIGBg2QdyyiyTP0KSk1FMcwAEZBQ/lW1bMulundC6nHSnM0Uq5q+m3j+VfKA78xHEzIaekGF2tsAMG9MXKYgAQr9mEAgHUA3a//uSxNYDWL3RBi12kYsTu+BB3NZYwoAcCLyWLPw7HQcALD4mYPAbEcnbxt5YIchoOptP8kBlC2/aoDD0M0K62FPPf/7y3S5V6Z8TB0qzYQI32vX+JlWOaz7pltUbo0lFEb90XQtSat9S2RnQkHGiplGJjeg6VnU1Na0RuEko4itNlPdGlURyKbInAKDAcyGump0lVN2UpNSWdBCFBZKkjZSaV1oMpF9M1YqACgQRdidSZLOvepNS1KSZTnS2z+VYPjjhn/4W4IrbrIRPJ5gAAJJ1VwABGYYgFKXZgCAIKOJ6GAIdQDofphKyXTljjPTJAaVLjdGaHMxj7/eL7QOm0lzSpXvYqKHjahXThSDrJlVanOonCiOoM9AdLQA34Og6mah1kEXZJktlutNIwLg33TUtNBGpbrTdJE6gYsmEgKRNCmgZGykEk1IIpJOpSTIC8NnrUvpmqDLQQMjRFSykEhECgaJkrpTJF1rZA+7UqdA6Ew6CgJUZu7Ok8vqVZ1stFyZAiSQGiMQUvKSXUkzUla11pnzAkkHprSSSTU5+ED97wv/7ksTXA9nFzwINdpGLbrzgAezWWOW31zlt10Y/BAOGZYy8UgPNVuphmuG6RgblR76AREB8kpH+pZdAZfFgdCBgdhqpv7/PUdgS5HTAIDlnVa76FQJkapvctvVrGX5Tl6UQbHnTMDC/M9ArXQ7cTwZVYx7+PUD6lna0FqKQ9UU1Oh36lIrQbDujDQQW5jd16q1KZKgodR5B2urffpHrGZgEzQ4jxs9aa9SkHrd03mIQFSA3ZqSb1qZrILpoEeCCGM4ikiupVuupFTUZGH1J9qOvjHw3+VzbvV8aFR6XSsYA+mjhcMxzAhTQLA8g+BgMML6UPFw6MBwDTMm4HmIvEwwAmRVhoDqLGxe/H4ZGgEsUJcJoH3ZgKgX/c+T1fPDuOvpqegj5YJ0SMV/s8vkm8s+c7O2n/dsIhdEHHv/Umrb8/zQKhOEE6iZl7rmN22FuSpbivZ7rRWnRONSeCEcH0MDZb3SsiyFbrTpKTBoFEnQda1up3VazspmOF8BZKDil2pr0VpWRZCmgpRSQRf+clNH8tdysvz/dshy0pRG4dEd4GQj/+5LEyIPYMdECLPaRivW54EHV09EMdNgtbRiKwRzyGyo1UH9kVyMNxQpYjK1IzuVe9lzbPE6ZxopABMO3OZrKanl9klPWowOHVENBNGgHKUkmplI0ZBGutBSCl0pHFZzdanTRVdJklLp6DmIqaCC2WtSc1O1s9JO7nDRB3prZarWepBmSRDFwZgoTdVnTf616mieQ4NS1HXQXdD2aitAzDGoOEJs0r3h8e1dGCZVj5DzZmSN5/ex6903nTNYuzSmUEO2DAyYKBLZy6jgq5MFTI/+DGnNNeW3jahlUbjX15SG/zDmOm7Kf+UtBe7LKSoNsex5u1zf63vDPHKhEavBR47z/pOfrvOMZwz3dFC91bIZPbu31McN8oGV72xHB3uIUuevdZk5z+309N3Uki6z6y+FxSwk7LvQW6CCKKFNSahjBAyL02a6L7qZSSDKUCUBemR6ggqmyC022dkFKTNctT7vJqiAAAETXN73dnNWutXqZ0kpmRGAVRP5QxMgBhgafHQQYrLDkhtzluZXoy2xbx1bvfdyjkCctplT3/XJABMZ///uSxM+B1gGlAgz2sQrAuiBVxcfRurn+X/jj+cYfcLI0SQMIp6+sr2/33mrzHt0V3TIr7XCf11fbBIDMcu8zHd1nfxxjTZVT50WUvRQQZlriRiYqupT6/syucFYGEtSdSSS7IvoVJstAJ0KKrkCXEk8xZzhRke2ViggIYY3/q1c7M9JUwbPFzsoeYRA+Dhwd1kilZgAFBkrORtyKACBMto5b1vbTyFcbBrrMoawyz/LkSfuifWZezP4BSLKwM59StvKvLc8a2WcYU+YcGWYnACkg68Nxi1S453O8QQN0lE8bIIHTAyfQUySlnT03ZnNS7oCMhhLOJomJqzpJOtGmzoqnTVkki8itBWYpLao4bomxsZggGG0uiXTsydIyQQSdReMnYvG6IY8MIxWykUnoKWxqtBCtj5gATQgpO5D4lePGkUUlT+zObNSbpYpMjPN/VtVAAAapssvq2cqXjtRaZYCul2TAQfMSBVOqEDwKMPBQ3LcjrK2MBhNGxUbzv5DchdFxYZazRcrd/H4k71qOqAt7nQNlAAFCALIMI1fx/61qtv/7ksTlgRRFowUOIl6LYD2e1dmb4Feo4SpkwMwMDyYAP3E4xT3su6y/ZxVGn1WmnYq2ayTfmlGWqwDwLhosLC18ZIq68WqkiraqSK01r1OiatUZJJOyYRUKqmXVVqWjUbJPRaitE8J8JkbUUVJJdbGSKOtkzw9kTW1Gs1ujdajatFqO/UkkkbXSgslMBx2fzW+ZdpZVKruGpuHF7FkQCwGyIYhRRhCJQFrAJoFQQLQzSgXs/oWD5IJgqdHBMKVl4WsIg+QE4sJgqIg+XhubnrGSYKhYHRgjIC51A9mt/81/22Iey6trkVWLtdMPr7a5FJEwME2XV06ZiYur///5ll1+1zkUjE0LyaO4eTE0PsPrHkUofVtc1yKrFzqSrLqon9rlVWQ84XB5A8CorBIDFktFSkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/+5LE7oEYheTqriG+iqE0WKmErqGqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq",
 "success-17": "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",
 "success-21": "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ZozgtGdEZDcrMSYWEawOCEVydFLgfWDKEwopjnhxYChyJnVITA4zGrMx86s+6abWTmBsmWjFVltUgswpF5SnSd1WWgnous3oPol6u2r/+5LELoASCZ9N9amADPhDplM5wAB6SWimtkla2WimoqOsoosqitlU2+9Vk2frPXW6dllpdFDTNPZD1FN5igbOtb/zylGCZhGtIAAAAAAAYSYLD0LGhAxUMAZlRgHrHcZ7JptmdmgAQZVphlSRmI3cZegRmktmr3GZCYJnuomIwqYcNppkEmrmkaDABgowi2yhowkADToQdEwEbDCoAJgDDcZZW7LtRBcKZ7yvqnN1iK0UpAgKJE4stV2IgC+6x3MSBHQASADtSUMybZ278qhmGYJawxJIde5eNxGaR+xRuS6btRWHmxx+o2VZMVllC2zysMaFPQC6luCo1ejTOmI08M/HXd7SvpL4edioy+xHMHUZ451zHLlSdsX5miiWEWjViJaq1JBD0memD7EOUzvwHQsMwgZlcplst1UzlVit398vSaJyG/cuUkO1JBh+9ytnD5U1FBE5D8jl8I3hlUo8P////////////////+nw5////////////////87L8LEPxuffiWcV1lMAZFUyUkY09rbzXq0nrNVAznv6KiEQqCoa//uSxA2AGZlxa/m3gALGsCjrt0ABuxEhHKfAIg5wscKDI5PQX9VvBkJhHnguXQ5CFjDjk6nT5kwQW4hgmhwCRL8RhVkjM1CuHgW9yUcCphK1PRa2jssQ62eOdbnStG5cwH/3SBDZCUHAh54i3l7OIxVU3N0JyU07jm/ho8viwwRVehDIyieCyoQokKsxXeu3zHjGf+n3asW1IoG5GQ2FD/8NrjqsK2tev////QtjhKBRE4iqg/1Wr5NHRFYbVhSxGKFGYSohq0AAAAAAAx0mvRdaJdUwgnNM3TdSI9NBNBSjOxtv21EZ8zTrWTIgIcInUBqKMs7FQohkEBQGaEUUUy8ZDmIMixosfRFjdKXUTVkSZKhgo0cnjcc4n1GhiaHDY6UU5kRVyJkSRIqISilWQNVDLB8xsa501QTMXJkip4dI6hxGZKlEgI7SDGqZdu9SSnW6bTM5f0UVutbV/rZ03bZaLV9TpPfN0VL2UtU4tT5okb/ZNR+A+EqkAAAEADDrLpCzqGTAoQMuKgm3xzBXmIhyLTpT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VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/7ksSag9hdkNYuaHGAAAA0gAAABFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVU=",
 "sheet-26": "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KkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/+5LE0IASbXr7TZhzQwS7WoHHmmmqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//uSxDkDwAABpAAAACAAADSAAAAEqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqg==",
 "sheet-17": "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",
 "swipe-21": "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VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/+5LEsIPd1g7cT+0NwAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV",
 "w0": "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VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/+3LEbQPAAAGkAAAAIAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/7cMRtg8AAAaQAAAAgAAA0gAAABFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/+3LEbQPAAAGkAAAAIAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/7cMRtg8AAAaQAAAAgAAA0gAAABFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/+3LEbQPAAAGkAAAAIAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/7cMRtg8AAAaQAAAAgAAA0gAAABFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/+3LEbQPAAAGkAAAAIAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ==",
 "w1": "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qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/+3LEbQPAAAGkAAAAIAAANIAAAASqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqv/7cMRtg8AAAaQAAAAgAAA0gAAABKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/+3LEbQPAAAGkAAAAIAAANIAAAASqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqv/7cMRtg8AAAaQAAAAgAAA0gAAABKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/+3LEbQPAAAGkAAAAIAAANIAAAASqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqv/7cMRtg8AAAaQAAAAgAAA0gAAABKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/+3LEbQPAAAGkAAAAIAAANIAAAASqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqg==",
 "w2": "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VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/+3LEbQPAAAGkAAAAIAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/7cMRtg8AAAaQAAAAgAAA0gAAABFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/+3LEbQPAAAGkAAAAIAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/7cMRtg8AAAaQAAAAgAAA0gAAABFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/+3LEbQPAAAGkAAAAIAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/7cMRtg8AAAaQAAAAgAAA0gAAABFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/+3LEbQPAAAGkAAAAIAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ==",
 "w3": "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qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/+3LEbQPAAAGkAAAAIAAANIAAAASqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqv/7cMRtg8AAAaQAAAAgAAA0gAAABKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/+3LEbQPAAAGkAAAAIAAANIAAAASqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqv/7cMRtg8AAAaQAAAAgAAA0gAAABKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/+3LEbQPAAAGkAAAAIAAANIAAAASqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqv/7cMRtg8AAAaQAAAAgAAA0gAAABKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/+3LEbQPAAAGkAAAAIAAANIAAAASqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqg==",
 "w4": "SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYwLjE2LjEwMAAAAAAAAAAAAAAA//twwAAAAAAAAAAAAAAAAAAAAAAASW5mbwAAAA8AAAAMAAAP6wAnJycnJycnJzs7Ozs7Ozs7Tk5OTk5OTk5iYmJiYmJiYmJ2dnZ2dnZ2domJiYmJiYmJnZ2dnZ2dnZ2dsbGxsbGxsbHExMTExMTExNjY2NjY2NjY2Ozs7Ozs7Ozs//////////8AAAAATGF2YzYwLjMxAAAAAAAAAAAAAAAAJAZ/AAAAAAAAD+vmA9SpAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP/7cMQAAA3AYzIVp4ACcyjl1z1AADt1zmwTXlwqCNE+OliPRqPJWOEoNKPMWLMWJMODLRl40A5cstuACAAgAgAWAVAhhCEIisDJE//xS//vd+/V6sVjx4CH8Tg+D/WD4IYgBMHwfB8HwxqBMH3/UCYP8EAQBAEATB8/ggCAY/d/SCAYAIAgAAMdwVQDV7mF+DSZEBF40DWYjpCRjakwmAGIQYlAbZheBAmG2JIYPYEQsAGFwKA4CBqRWAW2gGQVgbBeZLNzUDYPQBRwAQ6YoGK2AwIQG6IGCBg2OmSurLqxnhSIgiplfyIsUhHQs0Sj1f4uUpDLCtiZJ1D//UXi9rMiLEW///WiXTInnSoq///+jWYkVgrd//1ArVOlhKEgaTAjgQkwYwGPMHmCQTCgTR80aI5PNCGDTTD/+3LEDIOS+JsCHfwAAfqOH43+GSiKAI0yDUFAMAgFczB3wWowREImMChBCDARQFckAJwgByMAnAKBIAvLXi1iqorOkcqNujSl7rucGgjrLbMUtv7A8Sx1Laz/W4Zq5UdaphyxvV+nq63S2L9azzLK1/P3r8vtFQGBAaKqErg2KPDoQaIto8By4tnnsG4t1unpV6p4AjlyDAQwJYwHkGRMRiPMzDe2YEyvoMtMSaLxzWDg+MyyUEyMD6CAzCE9NyLUEEwxaLDHIELQgIJIqqXM4Y81l44FlMM0MMtdseKARIODGHJfkiXu35EjlU7kUmA6YHiIKKzr60Elb7WLcLOUVnoNmIks9nJIXrs+l2uS/nWzygAAQjjALQJ4wEsCtMB9BkjFjhPsxkpWsMhEEbTDawgIyFc7gNChGP/7cMQTgxHNavBv9KmCbS1bxf4ZKNjBvAhU2jhISssyYAkxRAASE0mBJPlONezKmJS6JyipPUHJm52Zs1r+N8jEElbQzHco4RuUrOPVXa5SsubU7OnM5Y+NVKJ3qheR0H+nVVxy4jqejHft288srrxhfT6AlE1D47ktHLWiAYHqCHGCNAsJgj4Z4Ytux+G6LhchhM4SOZPMYfmgsqNhmu4uwYKUDRmtJkYpTpjwjDyHIhIgTbkv5wYFqMqfrPUpdnszLf1NwO9RTRysQOy7tMSGOA1xmjOSJSUbh28bIEryc2fD6ra0i1EjVJVDaqvIqq3xopJk8fP/2SdaP3pfuRV1I4j2X+99HzPCmMsbNf//+8//6X//5mUweAgDGDDrMkY045S6XDQpY1NtIPkyjUyzp6pFNFYygxr/+3LEEIIS5VzODxh1QeSXFJXGDiAiIjF5HvMjgK8wiwRjAiAbCoAjO2SvWxZfr3vJA8UlcYhujmo7MHsCnSiAnLCXMCgZSQpcgqCWkt5E6tyqO1tl58tskUcJO5FHWJHEqNIhKMUS1WYCZmYCHZqAqql+pVYx0BLqreMx6lrxqAjGs1z//6FX+0BEhhg0/ADIa1NODYHQcibBoEJGrj6bJfhq6rmhMKZUpxstmm1CQadAIcwAEczDgQMEiEQh8EAwvGtQGYsKKweQVBwRygPxNEIORqIC9iGCGBKXi8drH4o622cjVgoYGDR0vy2ORk1kvZYoIE4JmdpoChUWFsXZ/FP6hdVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/7cMQag8AAAaQAAAAgAAA0gAAABFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/+3LEbQPAAAGkAAAAIAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/7cMRtg8AAAaQAAAAgAAA0gAAABFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/+3LEbQPAAAGkAAAAIAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/7cMRtg8AAAaQAAAAgAAA0gAAABFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/+3LEbQPAAAGkAAAAIAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/7cMRtg8AAAaQAAAAgAAA0gAAABFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/+3LEbQPAAAGkAAAAIAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ=="
};
const PICK={tap:[['tap-03','tap-05'],.32],select:['tap-22',.42],toggleOn:['mark-23',.5],toggleOff:['pop-26',.45],warn:['error-22',.7],
  mark:['mark-04',.7],milestone:['mark-02',.5],complete:['mark-26',.55],success:['success-17',.5],celebrate:['success-21',.6],open:['sheet-26',.32],close:['sheet-17',.26],swipe:['swipe-21',.4]};

PICK.bead=[['w0','w1','w2','w3','w4'],.95];
const uiEvents={toggle:'toggleOn',mark:'milestone',done:'complete',ok:'success',mark2:'mark',all:'celebrate',pop:'open',drop:'success',swipeIn:'swipe',swipeOut:'swipe'};
let generation=0;
function decodeClip(c,key){
 if(!uiCache.has(key)){
  const bytes=Uint8Array.from(atob(uiRecordings[key]),x=>x.charCodeAt(0));
  uiCache.set(key,c.decodeAudioData(bytes.buffer).catch(()=>{uiCache.delete(key);return null;}));
 }
 return uiCache.get(key);
}
let uiAudio=null;
const uiCache=new Map(), uiVoices=new Set();
function stopUI(){
 generation++;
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
   for(const key in uiRecordings)decodeClip(uiAudio,key);
  }
  if(uiAudio.state!=='running')uiAudio.resume().catch(()=>{});
 }catch(e){ /* Web Audio optional */ }
}
for(const ev of ['touchend','pointerup','keydown','click'])document.addEventListener(ev,unlockAudio,{capture:true,passive:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopUI();});
async function snd(event){
 if(!S.sound||document.hidden)return;
 const choice=PICK[uiEvents[event]||event];
 if(!choice)return;
 const [names,vol]=choice, key=Array.isArray(names)?names[Math.floor(Math.random()*names.length)]:names;
 try{
  unlockAudio();
  const c=uiAudio,token=generation;
  if(!c)return;
  const buffer=await decodeClip(c,key);
  if(!buffer||token!==generation||!S.sound||document.hidden||c!==uiAudio||c.state!=='running')return;
  const src=c.createBufferSource(), gain=c.createGain();
  src.buffer=buffer;
  src.playbackRate.value=event==='bead'?.96+Math.random()*.08:.985+Math.random()*.03;
  gain.gain.value=vol;
  if(uiVoices.size>=3){const oldest=uiVoices.values().next().value; oldest.stop();uiVoices.delete(oldest);}
  src.connect(gain);gain.connect(c.destination);
  src.onended=()=>{uiVoices.delete(src);src.disconnect();gain.disconnect();};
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
  const pits=[[16,15,3.4],[24,12,1.3],[27,26,3.5],[18,29,1.9],[12,23,1.3],[30,18,1.8],[22,22,.95],[25,32,1]];
  return `<svg width="64" height="64" viewBox="-10 -10 64 64" aria-hidden="true">
   <defs>
    <radialGradient id="lunar" cx=".35" cy=".29" r=".75"><stop stop-color="#fffdf2"/><stop offset="1" stop-color="#cecfd2"/></radialGradient>
    <mask id="mm"><circle cx="22" cy="22" r="15" fill="white"/><circle cx="${22+dx}" cy="22" r="15" fill="black"/></mask>
   </defs>
   <circle cx="22" cy="22" r="15" fill="#9298a6" opacity=".34"/>
   <g mask="url(#mm)"><circle cx="22" cy="22" r="15" fill="url(#lunar)"/>
    ${pits.map(([x,y,r])=>`<circle cx="${x}" cy="${y+.55}" r="${r}" fill="white" opacity=".48"/><circle cx="${x}" cy="${y}" r="${r}" fill="#797e88" opacity=".37"/><circle cx="${x+.25}" cy="${y+.35}" r="${r*.78}" fill="#c6c6c6" opacity=".48"/>`).join('')}
   </g></svg>`; }
// состояние неба считается один раз и сразу попадает в разметку — иначе новая карточка 1,2 с «доезжала» из дневного вида (моргание при отметке)
function skyState(){ const s=sunNow(), [top,bot]=skyColors(s.alt), T=today(), t=times(T.y,T.m,T.d), h=T.min/60, L=loc(); let sun, left, topP;
  if(s.alt>-4){ const p=Math.max(0,Math.min(1,(h-t.sunrise)/(t.sunset-t.sunrise))), maxA=90-Math.abs(L.lat-s.decl); sun=true; left=(10+80*p); topP=(50-36*Math.max(-.1,s.alt/maxA)); }
  else { const nl=24-(t.sunset-t.sunrise); let p=(h>=t.sunset?h-t.sunset:h+24-t.sunset)/nl; p=Math.max(0,Math.min(1,p)); sun=false; left=(12+76*p); topP=(46-30*Math.sin(p*Math.PI)); }
  if(S.hero==='sky'){
    left=65+left*.225;
    topP=21+topP*.52;
  }
  return {cls:!sun?'isnight':s.alt<7?'isdusk':'', bg:`radial-gradient(120% 90% at 50% 100%, ${bot} 0%, ${top} 70%)`, stars:Math.max(0,Math.min(1,(-s.alt-3)/9)).toFixed(2), sun, left:left.toFixed(2)+'%', top:topP.toFixed(2)+'%'}; }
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
const APPV='2.8.7';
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
    const backwards=!sub&&!TABS.some(t=>t[0]===lastVK);
    lastVK=vk;
    if(viewMotion) viewMotion.cancel();
    // Одно движение на весь экран без принудительного пересчёта разметки.
    if(!RM()&&v.animate&&!liteOn()) viewMotion=v.animate([
      {opacity:.68,transform:sub?'translate3d(14px,0,0)':backwards?'translate3d(-10px,0,0)':'translate3d(0,8px,0)'},
      {opacity:1,transform:'none'}
    ],{duration:sub?460:400,easing:'cubic-bezier(.24,.72,.26,1)'});
  }
  renderTabs();
  if(changed&&!sub){ const b=document.querySelector('#tabs button.on'); if(b) b.classList.add('bump'); }
  if(tgv('6.1')){ try{ sub?tg.BackButton.show():tg.BackButton.hide(); }catch(e){} }
  v.classList.toggle('vhome',!sub&&tab==='home');
  document.body.classList.toggle('dune-home',!sub&&tab==='home'&&S.hero==='sky');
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
function prayerDrop(id,done){
 const shape='M20.1 3.9 Q22 1.1 23.9 3.9 L34.2 19.8 C42.4 32.4 34 44 22 44 C10 44 1.6 32.4 9.8 19.8Z';
 return `<svg viewBox="0 0 44 48" width="44" height="46" aria-hidden="true">
 <path class="rim" d="${shape}" stroke-width="1.5" stroke-linejoin="round"/>
 ${done?`<defs><linearGradient id="gold-${id}" x2="0" y2="1"><stop stop-color="#ffe4a8"/><stop offset="1" stop-color="#e7a54c"/></linearGradient>
 <clipPath id="fill-${id}"><path d="${shape}"/></clipPath></defs>
 <g clip-path="url(#fill-${id})"><rect class="goldFill" x="0" y="0" width="44" height="48" fill="url(#gold-${id})"/></g>
 <path class="tickMark" d="M15.5 28.5 l4.4 4.3 8.8-9" pathLength="1" stroke="#291703" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.7" fill="none"/>`:''}</svg>`;
}
const VIEWS={
home(){
  const T=today(), P=pday(), t=P.t, np=nextPrayer(), lg=dayLog(P.key), done=doneCount(P.key), st=streak(), ram=ramOn(), cp=curPrayer(t,P), mt=markTarget(P,lg), ex=exDay(P.key), fri=T.n.getUTCDay()===5, pfri=new Date(P.key+'T00:00:00Z').getUTCDay()===5;
  return `
  <div class="between homeHead" style="align-items:flex-end;margin-bottom:14px">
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
    <div class="halo" aria-hidden="true"></div><div class="landscape" aria-hidden="true"><div class="skybg" id="skybg" style="background:${SKY0.bg}"></div>
    <div class="stars" id="stars" style="opacity:${SKY0.stars}">${STARS.map(([x,y,d,s])=>`<i style="left:${x}%;top:${y}%;width:${s}px;height:${s}px;animation-delay:${d.toFixed(2)}s"></i>`).join('')}</div>
    <div class="orb ${SKY0.sun?'sun':'moon'}" id="orb" style="left:${SKY0.left};top:${SKY0.top}">${SKY0.sun?'':moonSvg()}</div>
    <div class="shade"></div>
    ${S.hero==='sky'?`<svg class="horizon" viewBox="0 0 400 150" preserveAspectRatio="none" aria-hidden="true">
     <defs>
      ${[54,40,25].map((n,i)=>`<linearGradient id="sand${i}" x2=".12" y2="1">
       <stop stop-color="var(--ridge)" style="stop-color:color-mix(in srgb,currentColor ${n}%,var(--bg))"/>
       <stop offset="1" stop-color="var(--bg)" style="stop-color:color-mix(in srgb,currentColor ${[16,7,0][i]}%,var(--bg))"/>
      </linearGradient>`).join('')}
     </defs>
     <path fill="url(#sand0)" d="M0 126 C180 138 219 9 400 39 V151H0Z"/>
     <path fill="url(#sand1)" d="M0 105 C165 134 286 36 400 62 V151H0Z"/>
     <path fill="url(#sand2)" d="M0 118 C119 65 204 162 400 82 V151H0Z"/>
    </svg>`:''}</div>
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
        <span class="dot ${isDone?'done':''} ${isNext&&!isDone?'next':''} ${!started&&!isDone?'future':''}" id="dot-${p.id}">${prayerDrop(p.id,isDone)}</span>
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
  <div class="between" style="margin:10px 0;font-size:13px"><span class="muted">Mihrab ${APPV}</span>${NATIVE?'':'<button class="gold" style="min-height:44px" data-a="checkRelease">Проверить обновления</button>'}</div>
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
    <button class="li" data-a="push" data-v="themes"><span class="ico">${ic('sparkle',18)}</span><div class="col" style="flex:1"><span class="t">Темы и главный экран</span><span class="s">${S.mode==='auto'?'Автосмена · ':''}${THEMES[curTheme].ru}</span></div>${ic('chev',16)}</button>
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
  const auto=S.mode==='auto',glass=S.ui.style==='glass';
  const option=(action,label,hint,on,icon)=>`<button class="li" role="switch" aria-checked="${on}" data-a="${action}"><span class="ico">${ic(icon,18)}</span><span class="col" style="flex:1"><span class="t">${label}</span><span class="s">${hint}</span></span><span class="switch ${on?'on':''}"></span></button>`;
  const palette=(light,selected)=>`<div class="grid2 palettes">${Object.entries(THEMES).filter(([k])=>isLightT(k)===light).map(([k,t])=>`
   <button class="card tap thc" data-a="setTheme" data-v="${k}" aria-pressed="${selected===k}" style="--sample:${t.bg};--ink:${t.text};--tint:${t.accc}">
    <span class="sample" aria-hidden="true"><i></i><b></b></span>
    <span class="between">${t.ru}${selected===k?ic('check',16,2.5):''}</span>
   </button>`).join('')}</div>`;
  const heroSw=k=>`<span class="miniSky ${k}"><i></i></span>`;
  return topBar('Оформление','темы и главный экран')+`
  <div class="list">
    ${option('autoTheme','Автосмена темы',auto?'Светлая с восхода, тёмная с Магриба':'Всегда выбранная вами тема',auto,'moon')}
    ${option('uiStyle','Стекло',glass?'Полупрозрачные панели':'Непрозрачные панели',glass,'sparkle')}
  </div>
  <div class="h2">${auto?'С восхода':'Моя тема'}</div>
  ${palette(true,auto?S.dayTheme:S.theme)}
  ${auto?'<div class="h2">После Магриба</div>':''}
  ${palette(false,auto?S.nightTheme:S.theme)}
  <div class="h2">Карточка намаза</div>
  <div class="grid2" style="margin-bottom:4px">${[['sky','Дюны'],['minimal','Минимализм']].map(([k,l])=>`<button class="card tap col" data-a="setHero" aria-pressed="${S.hero===k}" data-v="${k}" style="padding:8px;gap:6px;align-items:center;${(S.hero||'sky')===k?'border-color:var(--gold);box-shadow:0 0 0 1px var(--gold)':''}">${heroSw(k)}<b style="font-size:13px">${l}</b></button>`).join('')}</div>
  <div class="h2">Главный экран</div>
  <div class="list">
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
   ${li('check','<b>Отметки намаза.</b> Капля заполняется золотом и мягко подпрыгивает.')}
   ${li('sun','<b>Вечер и ночь.</b> На закате солнце становится оранжевым, а ночью на луне видны кратеры.')}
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
 checkRelease:()=>checkRelease(true),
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
 setHero:v=>{ if(!['sky','minimal'].includes(v)||v===S.hero)return; S.hero=v; save(); render(); hap('select'); snd('toggle'); },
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
   softRender(); const el=document.getElementById('dot-'+v); if(el&&d[v]&&!RM()) el.classList.add('bounce');
   if(doneCount(T.key)===5&&d[v]) setTimeout(()=>{if(doneCount(T.key)===5&&pday().key===T.key)allDone();},600); },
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
 autoTheme:(_,el)=>{
   S.mode=S.mode==='auto'?'manual':'auto';
   save();snd(S.mode==='auto'?'toggle':'toggleOff');hap('select');changeAppearance(el);
 },
 setTheme:(v,el)=>{
   if(!THEMES[v])return;
   const field=S.mode==='auto'?(isLightT(v)?'dayTheme':'nightTheme'):'theme';
   if(S[field]===v)return;
   S[field]=v;save();snd('select');hap('select');
   if(themeFor()===v)changeAppearance(el);
   else {render();toast(isLightT(v)?'Включится с восходом':'Включится после Магриба');}
 },
 uiToggle:v=>{ S.ui[v]=!S.ui[v]; save(); render(); snd('toggle'); hap('light'); },
 uiStyle:(_,el)=>{
   S.ui.style=S.ui.style==='glass'?'classic':'glass';
   save();snd(S.ui.style==='glass'?'toggle':'toggleOff');hap('light');changeAppearance(el);
 },
 toggle:v=>{ S[v]=!S[v]; save(); document.querySelectorAll(`#sheet [data-a="toggle"][data-v="${v}"] .switch`).forEach(x=>x.classList.toggle('on',!!S[v])); render(); if(v==='sound'&&!S.sound) stopUI(); else snd(S[v]?'toggle':'toggleOff'); if(v==='vibro'&&S.vibro) hap('medium');  },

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
