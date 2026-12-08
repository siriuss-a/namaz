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
if(typeof module!=='undefined') module.exports={METHODS,inDagestan,autoMethod,julian,sunPos,calcTimes};
