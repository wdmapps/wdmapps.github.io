const PREFIX='wdm-cestinha-', KEY=PREFIX+'v1'
const root=new URL(self.registration.scope).pathname
const files='index.html game.js game.css manifest.webmanifest i180.png i192.png i512.png pomar.webp logo.webp Nunito_700Bold.ttf festa.mp3 pop.mp3 boom.mp3 splat.mp3'.split(' ').map(file=>root+file)
const offline=()=>caches.open(KEY).then(cache=>cache.match(root+'index.html'))
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(KEY);
 await c.addAll(files.map(url=>new Request(url,{cache:'reload'})));
 await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for (const k of await caches.keys())if(k.startsWith(PREFIX)&&k!==KEY)await caches.delete(k);
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);
 if(r.method!=='GET'||u.origin!==location.origin)return;
 if(r.mode==='navigate'&&(u.pathname===root||u.pathname===root+'index.html')){
   e.respondWith(fetch(r).then(res=>res.ok?res:offline()).catch(()=>offline()));return
 }
 if(!files.includes(u.pathname)) return;
 e.respondWith((async()=>{
 const res=await (await caches.open(KEY)).match(u.pathname);if(!res)return fetch(r);
 const range=r.headers.get('range')?.match(/^bytes=(\d+)-(\d*)$/);
 if(!range)return res;
 const data=await res.arrayBuffer(),a=+range[1],b=Math.min(data.byteLength-1,range[2]?+range[2]:Infinity);
 if(a>b)return new Response(null,{status:416});
 return new Response(data.slice(a,b+1),{status:206,headers:{'Content-Type':res.headers.get('Content-Type'),'Content-Length':String(b-a+1),'Accept-Ranges':'bytes','Content-Range':'bytes '+a+'-'+b+'/'+data.byteLength}})
 })())
});
