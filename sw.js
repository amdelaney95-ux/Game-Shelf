const CACHE = 'game-shelf-shell-1';
const FILES = ['index.html','shelf.css','shelf.js','manifest.webmanifest','assets/pad.svg',
  'assets/covers.png','assets/sky.svg','assets/icon-192.png','assets/icon-512.png',
  'assets/baloo-2.woff2','assets/nunito.woff2'];
const url = file => new URL(file, self.registration.scope).href;
self.addEventListener('install', event => event.waitUntil((async () => {
  const store = await caches.open(CACHE);
  await store.addAll(FILES.map(file => new Request(url(file),{cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const name of await caches.keys()) {
    if (name.startsWith('game-shelf-shell-') && name !== CACHE) await caches.delete(name);
  }
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return;
  const address = new URL(req.url);
  address.hash = address.search = '';
  const path = address.href.slice(self.registration.scope.length) || 'index.html';
  // The catalog and game requests always bypass this cache.
  if (!FILES.includes(path)) return;
  event.respondWith((async () => {
    const store = await caches.open(CACHE);
    return (await store.match(url(path))) || fetch(req);
  })());
});
