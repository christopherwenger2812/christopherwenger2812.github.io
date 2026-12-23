/* Weitblick Logistik (früher Kurs & Fracht): Offline-Speicher und Benachrichtigungen. Das Spiel wird beim ersten Öffnen gespeichert und läuft danach
   auch ohne Internet (der Cloud-Sync braucht natürlich Internet). Bei jedem Update den Cache-Namen hochzählen. */
const CACHE = 'kursfracht-v30';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('kursfracht-') && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

/* Erst das Netz fragen (damit Updates sofort ankommen), ohne Netz den Speicher nehmen.
   Firebase und andere fremde Adressen werden nicht angefasst. */
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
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

/* Tippen auf eine Benachrichtigung holt das Spiel nach vorne (oder öffnet es). */
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of list) if (c.url.includes('/fracht/') && 'focus' in c) return c.focus();
    if (self.clients.openWindow) return self.clients.openWindow('./');
  })());
});
