/* ---------- звук: мягкие короткие отклики интерфейса ----------
   Все файлы — CC0 (общественное достояние): Kenney (Interface Sounds, Digital Audio) и Freesound,
   список и ссылки — snd/v3/CREDITS.txt. Подготовлены: обрезана тишина, мягкое начало 4 мс, срезаны верха выше 5–6,5 кГц,
   пик −3 дБ. Громкость в приложении задаётся ниже (VOL) — специально тихая. */
const SOUNDS={};
const GHS=location.hostname.endsWith('github.io')||location.hostname==='127.0.0.1'||location.protocol==='file:'||!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform())?'':'https://siriuss-a.github.io/namaz/'; // в Android всё лежит внутри приложения — Коран и звуки работают без интернета // новые звуки лежат на GitHub Pages
const SV=GHS+'snd/v3/';
['tap1','tap2','select','toggle_on','toggle_off','mark','milestone','complete','celebrate','open','close','warn','swipe','q_tap','q_toggle','q_mark','q_done','bead_s1','bead_s2','bead_s3','bead_t1','bead_t2'].forEach(n=>{ SOUNDS[n]=SV+n+'.mp3'; });
const BEAD_SOUNDS={soft:'Мягкий',tick:'Тихий тик'};
const BEAD_SET={soft:['bead_s1','bead_s2','bead_s3'],tick:['bead_t1','bead_t2']};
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
function play(k,vol,delay,rate){ const c=AC, b=BUF[k]; if(!c||!b||c.state!=='running'){ if(delay) setTimeout(()=>playEl(k,vol),delay*1000); else playEl(k,vol); return; } const s=c.createBufferSource(); s.buffer=b; s.playbackRate.value=rate||1; const g=c.createGain(); g.gain.value=vol==null?1:vol; s.connect(g); g.connect(c.destination); s.start(c.currentTime+(delay||0)); }
// Наборы: «Мягкий» — тёплые щелчки и стекло, «Тихий» — едва слышные тики, без звуков у шторок и меню.
// событие → [звук или список вариантов, громкость, скорость]
const SPACKS={
  soft:{ru:'Мягкий',d:'Тёплые негромкие отклики',m:{tap:[['tap1','tap2'],.28],select:['select',.3],toggleOn:['toggle_on',.4],toggleOff:['toggle_off',.36],mark:['mark',.5],milestone:['milestone',.42],complete:['complete',.5],success:['complete',.46,1.06],celebrate:['celebrate',.55],open:['open',.2],close:['close',.16],warn:['warn',.4],swipe:['swipe',.18]}},
  quiet:{ru:'Тихий',d:'Едва слышные тики, шторки без звука',m:{tap:['q_tap',.22],select:['q_tap',.22],toggleOn:['q_toggle',.3],toggleOff:['q_toggle',.28,.9],mark:['q_mark',.36],milestone:['q_mark',.34,1.06],complete:['q_done',.36],success:['q_done',.34],celebrate:['complete',.4],warn:['warn',.3]}}
};
function regPack(){} // все звуки лежат в одной папке, отдельной подгрузки набора больше не нужно
function sfx(ev,vol){ const P=SPACKS[S.spack]||SPACKS.soft, e=P.m[ev]; if(!e) return; let n=e[0]; if(Array.isArray(n)) n=n[Math.floor(Math.random()*n.length)];
  play(n,(vol||1)*e[1],0,(e[2]||1)*(.985+Math.random()*.03)); }
function snd(k){ if(!S.sound) return; try{
  if(k==='bead'){ const set=BEAD_SET[S.beadSnd]||BEAD_SET.soft; play(set[Math.floor(Math.random()*set.length)],S.beadSnd==='tick'?.6:.7,0,.96+Math.random()*.08); return; }
  const M={tap:'tap',toggle:'toggleOn',toggleOff:'toggleOff',mark:'milestone',done:'complete',ok:'success',mark2:'mark',all:'celebrate',pop:'open',drop:'success',close:'close',warn:'warn',select:'select',swipe:'swipe',swipeIn:'swipe',swipeOut:'swipe',whoosh:'swipe'};
  sfx(M[k]||k); }catch(e){} }
function hap(k){ if(!S.vibro) return; try{
  if(tgv('6.1')){ if(k==='select') tg.HapticFeedback.selectionChanged(); else if(k==='ok') tg.HapticFeedback.notificationOccurred('success'); else if(k==='warn') tg.HapticFeedback.notificationOccurred('warning'); else tg.HapticFeedback.impactOccurred(k||'light'); return; }
  if(navigator.vibrate) navigator.vibrate(k==='ok'?[14,50,14]:k==='heavy'?28:k==='medium'?16:k==='warn'?[30,40,30]:8);
}catch(e){} }

