// Gerado por _dirceu/stamp-assets.mjs — não edite manualmente.
const V = '8d27e24d50'
const CACHE = 'dirceu-' + V
const ASSETS = [
  "./",
  "index.html",
  "portal.css?v=df0c12fb87",
  "gallery.css?v=c883c971d4",
  "finance.js?v=ef29c33615",
  "whatsapp.js?v=92cb211e27",
  "app.js?v=b3e6e0414b",
  "portal.js?v=0e044a3092",
  "manifest.webmanifest",
  "logod.webp",
  "arte.webp",
  "galeria.webp",
  "favicon.ico",
  "favicon-32.png",
  "icon-192.png",
  "icon-512.png",
  "icon-maskable-512.png",
  "apple-touch-icon.png"
]

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith('dirceu-') && key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response && response.ok) {
            const copy = response.clone()
            caches.open(CACHE).then(cache => cache.put('index.html', copy))
          }
          return response
        })
        .catch(() => caches.match('index.html').then(hit => hit || caches.match('./')))
    )
    return
  }
  event.respondWith(
    caches.match(request).then(hit => hit || fetch(request).then(response => {
      if (response && response.ok && response.type === 'basic') {
        const copy = response.clone()
        caches.open(CACHE).then(cache => cache.put(request, copy))
      }
      return response
    }))
  )
})
