const CACHE = 'estudio-shell-v405';
const SHELL = ['/css/hydra-nav.css?v=1','/js/idioma.mjs?v=1','/js/mono-progresso.mjs?v=1','/css/mono-abertura.css?v=4','/js/mono-abertura.mjs?v=10','/offline.html','/css/sidebar.css?v=7','/js/sidebar.mjs?v=5','/js/pwa.mjs','/js/reels-massa.mjs?v=1','/css/reels-massa.css?v=1','/js/publication-audience.mjs','/css/foxpriv-ui.css?v=4','/css/mono-bots.css?v=6','/js/mono-bots.mjs?v=28','/js/mono-temas.mjs?v=1','/js/mono-bots-equipe.mjs?v=1','/css/mono-bots-neutros.css?v=2','/img/mono-bots-favicon.svg?v=1','/img/mono-bots-180.png?v=1','/js/sons.mjs?v=2','/js/fx-ui.mjs?v=2','/sounds/press.mp3','/sounds/notificacao-venda.mp3','/sounds/release.mp3','/sounds/toggle-on.mp3','/sounds/toggle-off.mp3','/sounds/success.mp3','/sounds/error.mp3','/sounds/notification.mp3','/css/app.css?v=1','/css/brand.css','/css/logo-motion.css','/js/brand-logo.mjs','/css/mobile-fixes.css','/img/estudio-180.png?v=hydra-1','/img/estudio-192.png?v=hydra-1','/img/estudio-512.png?v=hydra-1','/img/hydra-badge.png?v=hydra-1','/img/hydra-maskable-512.png?v=hydra-1','/img/hydra-simbolo.svg?v=hydra-1','/css/hydra-ui.css?v=4','/css/proxies.css?v=1','/css/seletor.css?v=4','/css/criador.css?v=20','/js/seletor.mjs?v=3','/js/criador-midia.mjs?v=4','/js/criador-provedores.mjs?v=2','/js/criador.mjs?v=45','/js/paises.mjs?v=1','/js/proxies.mjs?v=1','/js/navegadores.mjs?v=2','/css/navegadores.css?v=1','/css/hydra-glass.css?v=10','/js/hydra-contas.mjs'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE&&!k.startsWith('hydra-midias')).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
  const u=new URL(event.request.url);
  if(event.request.method!=='GET'||u.origin!==self.location.origin||u.pathname.startsWith('/api/')||u.pathname.startsWith('/midia/'))return;
  if(event.request.mode==='navigate') { event.respondWith(fetch(event.request).catch(()=>caches.match('/offline.html'))); return; }
  if(/^\/(css|js|img|sounds)\//.test(u.pathname))event.respondWith(fetch(event.request).then(r=>{if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(event.request,copy));}return r;}).catch(()=>caches.match(event.request,{ignoreSearch:true})));
});
self.addEventListener('push',event=>{
  let p={title:'Hydra Scale',body:'Há novidades na sua conta.',url:'/painel#semana'};
  try { p={...p,...event.data.json()}; } catch {}
  const aviso=self.registration.showNotification(p.title,{body:p.body,tag:p.tag,icon:'/img/estudio-192.png?v=hydra-1',badge:'/img/hydra-badge.png?v=hydra-1',data:{url:p.url},renotify:false});
  const venda=/^(venda:|sale-push-teste)/.test(String(p.tag||''));
  event.waitUntil(Promise.all([aviso,venda?self.clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>l.forEach(c=>c.postMessage({tipo:'som-venda'}))):null]));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();let u;try{u=new URL(event.notification.data?.url||'/painel#semana',self.location.origin);}catch{u=new URL('/painel#semana',self.location.origin);}if(u.origin!==self.location.origin)return;if(u.pathname==='/')u.pathname='/painel';
  event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(async windows=>{const locais=windows.filter(w=>new URL(w.url).origin===u.origin),w=locais.find(w=>new URL(w.url).pathname==='/painel')||locais[0];if(w){await w.navigate(u.href);return w.focus();}return self.clients.openWindow(u.href);}));
});
