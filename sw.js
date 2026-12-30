// Mihrab 2.8.11
// Офлайн-режим «Mihrab»: приложение открывается и считает время намаза без интернета.
// V — версия кода: меняется с каждым выпуском, старый кэш кода удаляется.
// MEDIA — азан, Коран, тайлы мечетей: хранятся между выпусками, чтобы не качать заново ~25 МБ.
//   Меняй MEDIA только если заменил содержимое файла под тем же именем.
const V='namaz-59202546aa', MEDIA='namaz-media-1', SHELL=['./','index.html','app.js?v='+V.slice(6),'terms.html','privacy.html','credits.html','consent.html','delete.html','vendor/auth.js','vendor/leaflet.css','vendor/leaflet.js'], NET_WAIT=2000;
const assets=location.hostname==='namaz-treker.netlify.app'?'https://siriuss-a.github.io/namaz/':'';
const shellFiles=SHELL.map(path=>path.startsWith('vendor/')||path.endsWith('.html')&&path!=='index.html'?assets+path:path);
self.addEventListener('install',e=>{ e.waitUntil(caches.open(V).then(c=>c.addAll(shellFiles.map(url=>new Request(url,{cache:'reload'})))).then(()=>self.skipWaiting())); });
self.addEventListener('activate',e=>{ e.waitUntil(caches.keys().then(async ks=>{
  // первый запуск с отдельным кэшем: переносим уже скачанные файлы из старого кэша, чтобы не качать заново
  const mediaCache=await caches.open(MEDIA);
  if(!ks.includes(MEDIA)){ const m=await caches.open(MEDIA);
    for(const k of ks.filter(k=>k.startsWith('namaz-gh')&&k!==V)){ const c=await caches.open(k);
      for(const r of await c.keys()){ if(/\/(mq|quran|abc)\//.test(new URL(r.url).pathname)){ const res=await c.match(r); if(res) await m.put(r,res); } } } }
  for(const entry of await mediaCache.keys()){
    const url=new URL(entry.url), path=url.pathname;
    if(/\/quran\/(?:\d+|tj)\.json$/.test(path)&&url.searchParams.get('v')!=='3'){
      // Сохраняем загруженные суры для чтения без связи, удаляем старую разметку.
      url.search='?v=3';
      if(!await mediaCache.match(url.href)){
        const res=await mediaCache.match(entry);
        if(res&&res.ok){
          const data=await res.json().catch(()=>null);
          if(data&&Array.isArray(data.a)){
            for(const row of data.a) row[1]=row[0];
            await mediaCache.put(url.href,new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json'}}));
          }
        }
      }
      await mediaCache.delete(entry);
    }
    if(path.includes('/snd/')||(path.includes('/adhan/')&&!path.endsWith('/adhan/aaqib.mp3'))) await mediaCache.delete(entry);
  }
  await Promise.all(ks.filter(k=>k!==V&&k!==MEDIA).map(k=>caches.delete(k)));
}).catch(()=>{}).then(()=>self.clients.claim())); });
self.addEventListener('fetch',e=>{ const r=e.request, u=new URL(r.url); if(u.searchParams.has('code')||u.searchParams.has('error')||r.method!=='GET'||(u.origin!==location.origin&&!(assets&&u.href.startsWith(assets)))||u.pathname.includes('/api/')) return;
  // оболочка — сначала сеть (свежая версия); если сеть молчит дольше NET_WAIT или её нет — кэш
  if(u.pathname.includes('/vendor/')||u.pathname.endsWith('/')||u.pathname.endsWith('.html')||u.pathname.endsWith('app.js')){
    const page=r.mode==='navigate', script=u.pathname.endsWith('/app.js');
    const key=page&&u.searchParams.has('mihrab')?'index.html':r;
    const net=fetch(r,page?{cache:'no-store'}:{}).then(res=>{
      if(!res.ok) throw Error('HTTP '+res.status);
      const copy=res.clone();
      caches.open(V).then(c=>c.put(key,copy)).catch(()=>{});
      return res;
    });
    // Скрипт из другого выпуска несовместим с новой разметкой.
    const cached=async()=>{
      const c=await caches.open(V);
      return await c.match(key,{ignoreSearch:!script})||(page&&!u.pathname.endsWith('.html')?await c.match('index.html'):undefined);
    };
    e.waitUntil(net.catch(()=>{}));
    e.respondWith(new Promise(resolve=>{
      const fallback=async failed=>{
        const hit=await cached().catch(()=>null);
        if(hit||failed) resolve(hit||Response.error());
      };
      const timer=setTimeout(()=>fallback(false),NET_WAIT);
      net.then(res=>{clearTimeout(timer);resolve(res);},()=>{clearTimeout(timer);fallback(true);});
    }));
    return; }
  // тайлы мечетей, азан, Коран, шрифты — из кэша, затем сеть
  if(/\/(mq|adhan|quran|abc|fonts)\//.test(u.pathname)){ e.respondWith(caches.match(r).then(m=>m||fetch(r).then(res=>{ if(res.ok){ const c=res.clone(); caches.open(MEDIA).then(x=>x.put(r,c)); } return res; }))); }
});
