/* Heimklima: Offline-Speicher für die App selbst. Gerätedaten kommen immer frisch
   vom Google-Script (andere Adresse) und werden hier nie zwischengespeichert.
   Bei jedem Update den Cache-Namen hochzählen. */
const CACHE = 'heimklima-v23';
const FILES = ['./', './index.html', './stil.css', './schrift.woff2', './schrift-schmal.woff2', './gemeinsam.js', './js/kern.js', './js/einrichtung.js', './js/geraete.js', './js/raeume.js', './js/grundriss.js', './js/statistik.js', './js/seiten.js', './js/dienste.js', './js/draussen.js', './js/abgleich.js', './js/start.js', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

/* Nur eigene Caches aufräumen – die anderen Apps unter derselben Adresse haben ihre eigenen */
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('heimklima-') && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

/* Erst das Netz fragen (damit Updates sofort ankommen), ohne Netz den Speicher nehmen.
   Das Script (heimklima-script.gs) wird nicht gespeichert, damit „Kopieren“ immer die aktuelle Fassung holt. */
self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.pathname.endsWith('.gs')) return;
  event.respondWith((async () => {
    try {
      const res = await fetch(req);
      if (res && res.ok) { const c = await caches.open(CACHE); c.put(req, res.clone()); }
      return res;
    } catch (e) {
      const hit = await caches.match(req, { ignoreSearch: true });
      return hit || caches.match('./index.html');
    }
  })());
});
