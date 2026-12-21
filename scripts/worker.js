self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(version);
    await cache.addAll(assets.map(path => new Request(path, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await self.clients.claim();
    for (const key of await caches.keys()) {
      if (key.startsWith('brmusic-') && key !== version) await caches.delete(key);
    }
  })());
});
self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);
  if (url.origin !== location.origin || req.method !== 'GET') return;
  if (url.pathname === '/' && req.mode !== 'navigate') return;
  if (!assets.includes(url.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(version);
    return await cache.match(url.pathname, { ignoreVary: true }) || fetch(req);
  })());
});
