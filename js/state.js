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

