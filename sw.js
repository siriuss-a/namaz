// Офлайн-режим «Намаз»: приложение открывается и считает время намаза без интернета.
const V='namaz-gh1796539788', SHELL=['./','index.html','app.js'];
self.addEventListener('install',e=>{ e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())); });
self.addEventListener('activate',e=>{ e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim())); });
self.addEventListener('fetch',e=>{ const r=e.request, u=new URL(r.url); if(r.method!=='GET'||u.origin!==location.origin||u.pathname.includes('/api/')) return;
  // оболочка — сначала сеть (свежая версия), при отсутствии сети — кэш
  if(u.pathname.endsWith('/')||u.pathname.endsWith('.html')||u.pathname.endsWith('app.js')){ e.respondWith(fetch(r).then(res=>{ const c=res.clone(); caches.open(V).then(x=>x.put(r,c)); return res; }).catch(()=>caches.match(r).then(m=>m||caches.match('index.html')))); return; }
  // звуки, тайлы мечетей, азан — из кэша, затем сеть
  if(/\/(snd|mq|adhan|quran|abc)\//.test(u.pathname)){ e.respondWith(caches.match(r).then(m=>m||fetch(r).then(res=>{ if(res.ok){ const c=res.clone(); caches.open(V).then(x=>x.put(r,c)); } return res; }))); }
});
