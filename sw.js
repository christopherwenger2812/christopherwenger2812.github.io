/* Service Worker der Startseite. Gilt nur für /index.html (siehe Registrierung dort).
   Netz zuerst, Cache nur ohne Internet: Updates kommen sofort an, der Cache-Name muss nicht hochgezählt werden. */
const CACHE = 'startseite-v1';
const APPS = ['alltag', 'heimklima', 'darts', 'kickoff', 'buehne', 'city', 'tower', 'fracht'];
const DATEIEN = ['/index.html', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png'].concat(APPS.map((a) => '/' + a + '/icon-192.png'));

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(DATEIEN.map((d) => c.add(d).catch(() => {})))));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('startseite-') && k !== CACHE).map((k) => caches.delete(k)))));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !DATEIEN.includes(u.pathname)) return;
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(u.pathname, k))); }
    return r;
  }).catch(() => caches.open(CACHE).then((c) => c.match(u.pathname)).then((r) => r || Response.error())));
});
