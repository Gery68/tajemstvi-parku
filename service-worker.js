const CACHE = "park-quest-v23";
const ASSETS = ["./index.html", "./styles.css?v=23", "./app.js?v=23", "./manifest.webmanifest"];
self.addEventListener("install", event => event.waitUntil(
  caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting())
));
self.addEventListener("activate", event => event.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith("park-quest-") && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim())
));
self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => caches.open(CACHE).then(cache => cache.match("./index.html"))));
    return;
  }
  // Videa, AR model a externí knihovny nejsou součástí offline základu.
  const coreAsset = ASSETS.find(path => new URL(path, self.registration.scope).href === url.href);
  if (coreAsset) event.respondWith(caches.open(CACHE).then(async cache => (await cache.match(request)) || fetch(request)));
});
