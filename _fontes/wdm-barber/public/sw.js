self.addEventListener("install", (e) => e.waitUntil(self.skipWaiting()));
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const req = e.request,
    u = new URL(req.url);
  if (
    req.method !== "GET" ||
    u.origin !== location.origin ||
    !u.pathname.startsWith(new URL(self.registration.scope).pathname) ||
    !u.pathname.match(/\.(?:webp|png|css|js|svg)$/) ||
    u.pathname.includes("/media/")
  )
    return;
  e.respondWith(
    (async () => {
      const c = await caches.open("barber-public-2");
      try {
        const r = await fetch(req);
        if (r.ok) await c.put(req, r.clone());
        return r;
      } catch {
        return (await c.match(req)) || Response.error();
      }
    })(),
  );
});
