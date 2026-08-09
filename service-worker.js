const CACHE = "park-quest-v18";
const ASSETS = ["./", "./index.html", "./styles.css", "./app.js", "./ar-berta.js", "./manifest.webmanifest", "./assets/lisak-vetvik.png", "./assets/video-studna-prani.mp4", "./berta.glb"];
self.addEventListener("install", (event) => event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS))));
self.addEventListener("activate", (event) => event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))));
self.addEventListener("fetch", (event) => event.respondWith(caches.match(event.request).then((cached) => cached || fetch(event.request))));
