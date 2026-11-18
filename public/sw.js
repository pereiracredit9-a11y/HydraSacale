const CACHE = 'estudio-shell-v16-clonador-cofre';
const SHELL = ['/offline.html','/css/app.css','/css/brand.css','/css/logo-motion.css','/js/brand-logo.mjs','/css/mobile-fixes.css','/img/estudio-180.png?v=raposa-2','/img/estudio-192.png?v=raposa-2','/img/estudio-512.png?v=raposa-2'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
  const u=new URL(event.request.url);
  if(event.request.method!=='GET'||u.origin!==self.location.origin||u.pathname.startsWith('/api/')||u.pathname.startsWith('/midia/'))return;
  if(event.request.mode==='navigate') { event.respondWith(fetch(event.request).catch(()=>caches.match('/offline.html'))); return; }
  if(/^\/(css|js|img)\//.test(u.pathname))event.respondWith(fetch(event.request).then(r=>{if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(event.request,copy));}return r;}).catch(()=>caches.match(event.request,{ignoreSearch:true})));
});
self.addEventListener('push',event=>{
  let p={title:'Seu Estúdio',body:'Há novidades na sua conta.',url:'/#semana'};
  try { p={...p,...event.data.json()}; } catch {}
  event.waitUntil(self.registration.showNotification(p.title,{body:p.body,tag:p.tag,icon:'/img/estudio-192.png?v=raposa-2',badge:'/img/estudio-192.png?v=raposa-2',data:{url:p.url},renotify:false}));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();const u=new URL(event.notification.data?.url||'/#semana',self.location.origin);if(u.origin!==self.location.origin)return;
  event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(async windows=>{const w=windows.find(w=>new URL(w.url).origin===u.origin);if(w){await w.navigate(u.href);return w.focus();}return self.clients.openWindow(u.href);}));
});
