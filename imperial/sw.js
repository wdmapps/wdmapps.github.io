const version='barber-v1';
self.addEventListener('install',ev=>ev.waitUntil(caches.open(version).then(c=>c.addAll(['./','./app.js','./style.css','./mark.png','./cover.webp','./seal.svg',...Array.from({length:6},(_,i)=>'./'+i+'.webp')])).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{let r=e.request;if(r.method==='GET'&&new URL(r.url).origin===location.origin&&!r.headers.has('range'))e.respondWith(fetch(r).catch(()=>caches.match(r)))});
