const CACHE = 'moje-auta-v17';
const ROOT = new URL('./', self.location.href);
const FILES = ['./', './index.html', './garage-ui.css', './garage-main.js', './garage-ocr.mjs', './weekly-client.mjs', './weekly-check.mjs', './manifest.webmanifest', './icon-192.png', './icon-512.png',
  './kokpit-samochod.png', './kokpit-mazda.png'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES.map(file=>new Request(new URL(file,ROOT),{cache:"reload"})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('moje-auta-') && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== ROOT.origin || !url.pathname.startsWith(ROOT.pathname)) return;
  if (event.request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(event.request);
        if (response.ok) return response;
      } catch {}
      return (await caches.open(CACHE)).match('./index.html');
    })());
    return;
  }
  const asset = FILES.find(file => new URL(file, ROOT).pathname === url.pathname);
  if (asset) event.respondWith((async () => {
    const cache=await caches.open(CACHE);
    if(url.searchParams.has('v')){
      try {const response=await fetch(event.request);if(response.ok)return response;}catch{}
    }
    return (await cache.match(asset))||fetch(event.request);
  })());
});


self.addEventListener('push',event=>{
  let payload;
  try {payload=event.data?.json();}catch {return;}
  if(!['cars-weekly','cars-test'].includes(payload?.kind))return;
  const count=String(payload?.body||'').match(/(?:^|\D)([1-9]\d?)(?:\D|$)/)?.[1];
  const body=payload.kind==='cars-test'?'To próbne powiadomienie Moje Auta.':
    count&&Number(count)<=80?'Sprawy do sprawdzenia: '+count+'. Szczegóły są w aplikacji.':'Masz sprawy do sprawdzenia. Otwórz aplikację.';
  event.waitUntil(self.registration.showNotification('Moje Auta',{body,
    icon:new URL('icon-192.png',ROOT).href,tag:payload.kind,renotify:false}));
});
self.addEventListener('notificationclick',event=>{
  if(!['cars-weekly','cars-test'].includes(event.notification.tag))return;
  event.notification.close();
  event.waitUntil((async()=>{
    const same=(await self.clients.matchAll({type:'window',includeUncontrolled:true})).find(client=>{
      const url=new URL(client.url);return url.origin===ROOT.origin&&url.pathname.startsWith(ROOT.pathname);
    });
    if(same){await same.focus();return;}
    await self.clients.openWindow(new URL('./#kokpit',ROOT).href);
  })());
});
