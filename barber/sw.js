const version = "barber-manual-v4";
self.addEventListener("install", (ev) =>
  ev.waitUntil(
    caches
      .open(version)
      .then((c) =>
        c.addAll([
          "./",
          "./app.js?v=manual2",
          "./conta.js",
          "./style.css",
          "./mark.png",
          "./cover.webp",
          "./seal.svg",
          ...Array.from({ length: 6 }, (_, i) => "./" + i + ".webp"),
        ]),
      )
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  let r = e.request;
  if (
    r.method === "GET" &&
    r.url.startsWith(self.registration.scope) &&
    !r.headers.has("range")
  )
    e.respondWith(
      fetch(r).catch(() => caches.open(version).then((c) => c.match(r))),
    );
});

