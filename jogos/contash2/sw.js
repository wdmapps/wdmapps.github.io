const cache='contash-aventura-v13';
const assets=['./','index.html','avatar.js','pessoas.js','jogo.js','visual.css','mapa.webp','estrela.svg','estrada.mp3','fases.js','musica.js','nunito.ttf','manifest.webmanifest','icon192.png','icon512.png'].map(f=>new URL(f,self.registration.scope).href);
self.addEventListener('install',e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(assets.map(url=>new Request(url,{cache:"reload"})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(Promise.all(['v1','v2','v3','v4','v5','v6','v7','v8','v9','v10','v11','v12'].map(v=>caches.delete('contash-aventura-'+v))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'|| !assets.includes(e.request.url))return;
 e.respondWith(caches.open(cache).then(async c=>{
 const hit=await c.match(e.request.url,{ignoreVary:true});
 if(!hit)return fetch(e.request);
 const r=e.request.headers.get('range')?.match(/^bytes=(\d+)-(\d*)$/);
 if(!r)return hit;
 const b=await hit.blob(),s=Number(r[1]),end=r[2]?Math.min(+r[2],b.size-1):b.size-1;
 return new Response(b.slice(s,end+1,b.type),{status:206,headers:{'Content-Range':'bytes '+s+'-'+end+'/'+b.size,'Content-Type':b.type,'Content-Length':end-s+1}});
 }));
});
