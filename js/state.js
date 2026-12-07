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

