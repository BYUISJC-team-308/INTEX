const cacheName = 'srca-field-shell-v1';
const start = '/field/';
const assets = [
  '/field/manifest.webmanifest', '/field/icon-192.png', '/field/icon-512.png', '/assets/brand/logo-color.png', '/assets/brand/favicon.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const response = await fetch(start, { cache: 'reload' });
    if (!response.ok) throw new Error('Field Notes shell unavailable');
    const html = await response.clone().text();
    const bundles = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/g)].map((match) => match[1]);
    if (!bundles.some((url) => url.endsWith('.js'))) throw new Error('Field Notes bundle unavailable');
    const cache = await caches.open(cacheName);
    await cache.addAll([...new Set([...assets, ...bundles])]);
    await cache.put(start, response);
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('srca-field-shell-') && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate' && (url.pathname === start || url.pathname === '/field/index.html')) {
    // Use the matching cached build on a cold offline launch. Refresh the shell
    // only after its complete set of versioned files is available.
    event.respondWith((async () => {
      const cache = await caches.open(cacheName);
      try {
        const response = await fetch(request);
        if (!response.ok) throw new Error();
        const html = await response.clone().text();
        const bundles = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/g)].map((match) => match[1]);
        if (bundles.some((url) => url.endsWith('.js'))) {
          const missing = (await Promise.all([...new Set(bundles)].map(async (path) => await cache.match(path) ? null : path))).filter(Boolean);
          await cache.addAll(missing);
          await cache.put(start, response.clone());
        }
        return response;
      } catch {
        return await cache.match(start) ?? Response.error();
      }
    })());
  } else if (assets.includes(url.pathname) || url.pathname.startsWith('/assets/')) {
    event.respondWith(caches.open(cacheName).then(async (cache) => await cache.match(request) ?? fetch(request)));
  }
});
