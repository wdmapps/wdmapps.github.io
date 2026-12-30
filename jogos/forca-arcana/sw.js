/* Forca WDM — service worker gerado automaticamente no build. */
const VERSION = 'forca-wdm-d8db6c67e4dd';
const CACHE_PREFIX = 'forca-wdm-';
const LEGACY_PREFIX = 'forca-arcana-';
const PRECACHE = [
  "./",
  "./assets/cinzel-latin-700-normal-T8u2Zdor.woff2",
  "./assets/cinzel-latin-800-normal-C3NGW-SI.woff2",
  "./assets/index-CiCFFt2-.js",
  "./assets/outfit-latin-ext-wght-normal-SnuOLvxJ.woff2",
  "./assets/outfit-latin-wght-normal-DvKvCyLK.woff2",
  "./assets/style-C7hPUKwj.css",
  "./icons/apple-touch-icon.png",
  "./icons/favicon-64.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./index.html",
  "./manifest.webmanifest"
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await cache.addAll(PRECACHE.map((url) => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter(
          (key) =>
            (key.startsWith(CACHE_PREFIX) || key.startsWith(LEGACY_PREFIX)) &&
            key !== VERSION
        )
        .map((key) => caches.delete(key))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Navegação: rede primeiro, cache como reserva offline.
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response && response.ok) {
          const cache = await caches.open(VERSION);
          await cache.put('./index.html', response.clone());
        }
        return response;
      } catch (error) {
        const cache = await caches.open(VERSION);
        const cached =
          (await cache.match('./index.html')) ||
          (await cache.match('./')) ||
          (await cache.match(request, { ignoreSearch: true }));
        return cached || Response.error();
      }
    })());
    return;
  }

  // Recursos estáticos: cache primeiro (tudo é precacheado com hash no nome).
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response && response.ok && response.type === 'basic') {
        await cache.put(request, response.clone());
      }
      return response;
    } catch (error) {
      return Response.error();
    }
  })());
});
