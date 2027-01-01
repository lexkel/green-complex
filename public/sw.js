// Offline cache for the installed app. Only same-origin GETs are handled;
// Supabase and Google requests always go straight to the network.
const CACHE = 'green-complex-v1';
const SHELL = ['/manifest.json', '/icon-192x192.png', '/icon-512x512.png', '/apple-touch-icon.png'];

// Store the page together with every build asset it references, so that the
// cached page can always start without a connection.
async function cachePage(response) {
  const cache = await caches.open(CACHE);
  const html = await response.clone().text();
  const assets = [...new Set(html.match(/\/_next\/static\/[^"'\\\s<>]+/g) || [])];
  await Promise.all(assets.map(async url => {
    if (!(await cache.match(url))) await cache.add(url);
  }));
  await cache.put('/', response);

  // Drop assets left over from earlier builds
  for (const request of await cache.keys()) {
    const { pathname, search } = new URL(request.url);
    if (pathname.startsWith('/_next/static/') && !assets.includes(pathname + search)) {
      await cache.delete(request);
    }
  }
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(SHELL);
    const page = await fetch('/', { cache: 'no-store' });
    if (!page.ok) throw new Error(`App page returned ${page.status}`);
    await cachePage(page);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name !== CACHE).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate' && url.pathname === '/') {
    event.respondWith((async () => {
      try {
        // Give up quickly on weak course reception and use the cached app
        const response = await fetch(request, { signal: AbortSignal.timeout(4000) });
        if (response.ok) event.waitUntil(cachePage(response.clone()).catch(() => {}));
        return response;
      } catch (error) {
        const cached = await caches.match('/');
        if (cached) return cached;
        throw error;
      }
    })());
    return;
  }

  if (url.pathname.startsWith('/_next/static/') || SHELL.includes(url.pathname)) {
    event.respondWith(caches.match(request).then(cached => cached || fetch(request)));
  }
});
