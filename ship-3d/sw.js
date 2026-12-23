const CACHE_NAME = 'ship-3d-adaptive-v2';
const MODEL_CACHE_NAME = 'ship-3d-models-20261223-realistic-v4';

// The portable build puts the engine and all models in one hashed script.
// Do not replace the working offline version until both resources are present.
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const page = await fetch('./index.html', {cache: 'reload'});
    if (!page.ok) throw new Error('Missing tour page');
    const script = (await page.clone().text()).match(/<script src="(\.\/assets\/app-[\w-]+\.js)"/)?.[1];
    if (!script) throw new Error('Missing tour bundle');
    const cache = await caches.open(CACHE_NAME);
    await cache.add(script);
    await cache.put('./index.html', page);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k.startsWith('ship-3d-') && k !== CACHE_NAME && k !== MODEL_CACHE_NAME)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (!url.href.startsWith(self.registration.scope)) return;

  if (url.pathname.endsWith('.glb')) {
    event.respondWith(
      caches.open(MODEL_CACHE_NAME).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) await cache.put(req, res.clone()).catch(() => {});
        return res;
      })
    );
    return;
  }

  if (req.mode === 'navigate' || req.destination === 'script') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      if (req.destination === 'script') return (await cache.match(req)) || fetch(req);
      return fetch(req).catch(async () => (await cache.match('./index.html')) || Response.error());
    })());
  }
});
