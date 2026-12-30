// Atualiza os sufixos de cache (?v=<hash>) em dirceu/index.html e gera dirceu/sw.js.
// Uso (a partir de _dirceu): node stamp-assets.mjs
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const site = path.resolve(here, '..', 'dirceu')
const files = ['portal.css', 'gallery.css', 'finance.js', 'whatsapp.js', 'app.js', 'portal.js']
// Normaliza CRLF para LF antes do hash: o GitHub Pages publica os arquivos com
// quebras LF, então o sufixo precisa ser igual mesmo em checkouts Windows (autocrlf).
const hashOf = file => createHash('sha256')
  .update(readFileSync(path.join(site, file), 'utf8').replace(/\r\n/g, '\n'))
  .digest('hex').slice(0, 10)

let html = readFileSync(path.join(site, 'index.html'), 'utf8')
const versions = {}
for (const file of files) {
  versions[file] = hashOf(file)
  const escaped = file.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const re = new RegExp(`((?:href|src)="${escaped})(?:\\?v=[^"]*)?(")`)
  if (!re.test(html)) throw new Error(`Referência a ${file} não encontrada em index.html`)
  html = html.replace(re, `$1?v=${versions[file]}$2`)
}
writeFileSync(path.join(site, 'index.html'), html)

const build = createHash('sha256').update(files.map(f => `${f}:${versions[f]}`).join('|')).digest('hex').slice(0, 10)
const assets = [
  './', 'index.html',
  ...files.map(f => `${f}?v=${versions[f]}`),
  'manifest.webmanifest', 'logod.webp', 'arte.webp', 'galeria.webp',
  'favicon.ico', 'favicon-32.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png',
]
const sw = `// Gerado por _dirceu/stamp-assets.mjs — não edite manualmente.
const V = '${build}'
const CACHE = 'dirceu-' + V
const ASSETS = ${JSON.stringify(assets, null, 2)}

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
`
writeFileSync(path.join(site, 'sw.js'), sw)
console.log(`Versões: ${files.map(f => `${f}=${versions[f]}`).join(', ')}`)
console.log(`Service worker: build ${build} (${assets.length} arquivos no precache)`)
