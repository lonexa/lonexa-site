// Offline support: the whole app is a handful of static files, cached on first visit.
// The gate works with no signal; check-ins wait in the phone's storage until it's back online.
const VERSION = "bramble-v1";
const SHELL = ["./", "index.html", "style.css", "app.js", "logic.js", "data.js", "config.js", "manifest.webmanifest", "icons/icon.svg", "icons/icon-192.png", "icons/icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return; // Sheet sync goes straight to the network
  // Cache first, refresh in the background, so the gate opens instantly even on a weak signal.
  e.respondWith(
    caches.open(VERSION).then(async (cache) => {
      const hit = await cache.match(e.request, { ignoreSearch: true });
      const net = fetch(e.request).then((res) => { if (res.ok) cache.put(e.request, res.clone()); return res; }).catch(() => null);
      return hit || (await net) || (e.request.mode === "navigate" ? cache.match("index.html") : Response.error());
    })
  );
});
