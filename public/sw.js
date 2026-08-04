// Service Worker para PWA do Pizza Bar Gestão
const CACHE_NAME = "pizzabar-pwa-v1";

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(clients.claim());
});

self.addEventListener("fetch", (event) => {
  // Pass-through fetch for real-time order sync
  event.respondWith(fetch(event.request).catch(() => caches.match(event.request)));
});
