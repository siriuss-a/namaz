// Офлайн-режим «Михраб»: приложение открывается и считает время намаза без интернета.
// V — версия кода: меняется с каждым выпуском, старый кэш кода удаляется.
// MEDIA — звуки, азан, Коран, тайлы мечетей: хранятся между выпусками, чтобы не качать заново ~25 МБ.
//   Меняй MEDIA только если заменил содержимое файла под тем же именем.
const V='namaz-096aa38314', MEDIA='namaz-media-1', SHELL=['./','index.html','app.js'], NET_WAIT=2000;
const V='namaz-980dd73086', MEDIA='namaz-media-1', SHELL=['./','index.html','app.js'], NET_WAIT=2000;
const V='namaz-5b6ba6e872', MEDIA='namaz-media-1', SHELL=['./','index.html','app.js'], NET_WAIT=2000;
self.addEventListener('install',e=>{ e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())); });
self.addEventListener('activate',e=>{ e.waitUntil(caches.keys().then(async ks=>{
  // первый запуск с отдельным кэшем: переносим уже скачанные файлы из старого кэша, чтобы не качать заново
  if(!ks.includes(MEDIA)){ const m=await caches.open(MEDIA);
    for(const k of ks.filter(k=>k.startsWith('namaz-gh')&&k!==V)){ const c=await caches.open(k);
      for(const r of await c.keys()){ if(/\/(snd|mq|adhan|quran|abc)\//.test(new URL(r.url).pathname)){ const res=await c.match(r); if(res) await m.put(r,res); } } } }
  await Promise.all(ks.filter(k=>k!==V&&k!==MEDIA).map(k=>caches.delete(k)));
}).catch(()=>{}).then(()=>self.clients.claim())); });
self.addEventListener('fetch',e=>{ const r=e.request, u=new URL(r.url); if(r.method!=='GET'||u.origin!==location.origin||u.pathname.includes('/api/')) return;
  // оболочка — сначала сеть (свежая версия); если сеть молчит дольше NET_WAIT или её нет — кэш
  if(u.pathname.endsWith('/')||u.pathname.endsWith('.html')||u.pathname.endsWith('app.js')){
    const net=fetch(r).then(res=>{ if(res.ok){ const c=res.clone(); caches.open(V).then(x=>x.put(r,c)); } return res; });
    const cached=()=>caches.match(r,{ignoreSearch:true}).then(m=>m||(r.mode==='navigate'?caches.match('index.html'):undefined));
    e.respondWith(new Promise(done=>{ let settled=false; const fin=x=>{ if(!settled&&x){ settled=true; done(x); } };
      const t=setTimeout(()=>cached().then(fin),NET_WAIT);
      net.then(res=>{ clearTimeout(t); fin(res); }).catch(()=>{ clearTimeout(t); cached().then(m=>{ if(m) fin(m); else if(!settled){ settled=true; done(Response.error()); } }); });
      // кэша нет (первый запуск) — ждём сеть сколько нужно
      setTimeout(()=>{ if(!settled) net.then(fin,()=>{}); },NET_WAIT+50); }));
    return; }
  // звуки, тайлы мечетей, азан, Коран — из кэша, затем сеть
  if(/\/(snd|mq|adhan|quran|abc)\//.test(u.pathname)){ e.respondWith(caches.match(r).then(m=>m||fetch(r).then(res=>{ if(res.ok){ const c=res.clone(); caches.open(MEDIA).then(x=>x.put(r,c)); } return res; }))); }
});
