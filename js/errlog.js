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
