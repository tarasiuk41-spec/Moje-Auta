const CACHE = 'moje-auta-v14';
const ROOT = new URL('./', self.location.href);
const FILES = ['./', './index.html', './garage-styles.css', './garage-app.js', './odometer-ocr.mjs', './manifest.webmanifest', './icon-192.png', './icon-512.png',
  './kokpit-samochod.png', './kokpit-mazda.png'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)).then(() => self.skipWaiting()));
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
  if (asset) event.respondWith((async () => (await (await caches.open(CACHE)).match(asset)) || fetch(event.request))());
});
