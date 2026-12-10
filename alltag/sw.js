/**
 * Tagwerk – Offline-Unterstützung
 *
 * Diese Datei gehört neben die index.html (Ordner alltag/ im GitHub-Repository).
 * Sie speichert die App und die benötigten Bibliotheken im Browser, damit alles
 * auch ohne Internet startet. Deine Daten liegen weiterhin im Browser-Speicher
 * und werden hier nicht angefasst.
 *
 * v3: Umzug in den Ordner alltag/. Der Service Worker gilt damit nur noch für
 * /alltag/ und nicht mehr für andere Seiten im Repo (z. B. /darts/).
 *
 * v15: Teilweise zurückholen mit Ersetzen, Einstellungen und Tresor.
 * v16: Schutz vor Datenverlust (Bremse, Protokoll, Vorschau), Firebase-Passwort vergessen.
 * v14: Sicherung teilweise zurückholen.
 * v13: Raumklima mit Namen und Räumen aus der Tuya-App, neue Ansicht.
 * v12: Tuya-Abfragen sortiert signiert (zweite Geräteseite).
 * v11: Tuya-Test im Script.
 * v10: Raumklima-Abruf je Gerät, Fehlermeldungen mit Pfad.
 * v9: Tuya-Zugang in der App eintragbar.
 * v8: Mail-Einstellungen kommen vom Script, Hinweistext aktualisiert.
 * v7: Geburtstage, Haushaltsbuch, Verträge, Raumklima, Tresor per Fingerabdruck –
 * neue index.html und lib/tailwind.css, deshalb neuer Speichername.
 * v6: Rebranding Tagwerk, Speicher heisst jetzt tagwerk-cache-vN. Beim Aufräumen
 * werden nur noch eigene Speicher gelöscht – vorher traf es auch die anderer
 * Seiten im selben Repo (z. B. /darts/), weil alle dieselbe Adresse teilen.
 * v5: PeerJS und pdf.js mit fester Version und Prüfsumme (pdf.js jetzt von jsDelivr).
 * v4: lib/tailwind.css neu erzeugt. Bibliotheken kommen zuerst aus dem Speicher,
 * ohne neuen Cache-Namen sähe man die neue Datei erst beim übernächsten Start.
 */
const CACHE = 'tagwerk-cache-v16';
const APP_URLS = [
    './', './index.html',
    './manifest.webmanifest', './icon-192.png', './icon-512.png',
    './icon-maskable-512.png', './apple-touch-icon.png',
    './shortcut-aufgabe.png', './shortcut-einkauf.png', './shortcut-ablesung.png',
    // Bibliotheken aus dem eigenen Ordner, falls vorhanden (fehlen sie, wird es still übersprungen)
    './lib/tailwind.css', './lib/fontawesome.css', './lib/fonts.css', './lib/alpine.js'
];

/* Nur diese fremden Adressen werden zwischengespeichert (Bibliotheken und Schriften). */
const EXTERN = [
    /^https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/font-awesome\//,
    /^https:\/\/cdn\.jsdelivr\.net\/npm\//,
    /^https:\/\/fonts\.googleapis\.com\//,
    /^https:\/\/fonts\.gstatic\.com\//
];

self.addEventListener('install', e => {
    e.waitUntil(
        caches.open(CACHE)
            .then(c => Promise.all(APP_URLS.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {}))))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', e => {
    e.waitUntil(
        caches.keys()
            .then(keys => Promise.all(keys.filter(k => k !== CACHE && /^(space|tagwerk)-cache-/.test(k)).map(k => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('message', e => { if (e.data === 'skipWaiting') self.skipWaiting(); });

self.addEventListener('fetch', e => {
    const req = e.request;
    if (req.method !== 'GET') return;
    let url;
    try { url = new URL(req.url); } catch (err) { return; }
    const own = url.origin === self.location.origin;
    const lib = EXTERN.some(r => r.test(req.url));
    // Google-Script, Firebase und Passwort-Prüfung laufen immer direkt ins Netz
    if (!own && !lib) return;
    if (req.mode === 'navigate' || (own && (req.cache === 'reload' || req.cache === 'no-store'))) {
        e.respondWith(netzZuerst(req));
        return;
    }
    e.respondWith(speicherZuerst(req));
});

/* Seite selbst: immer zuerst aus dem Netz (damit Updates ankommen), sonst aus dem Speicher */
async function netzZuerst(req) {
    const key = seitenSchluessel(req);
    try {
        const res = await fetch(req);
        if (res && res.ok) { const c = await caches.open(CACHE); await c.put(key, res.clone()); }
        return res;
    } catch (err) {
        const c = await caches.open(CACHE);
        return (await c.match(key)) || (await c.match('./index.html')) || (await c.match('./')) || Response.error();
    }
}

/* Bibliotheken und Schriften: aus dem Speicher anzeigen und im Hintergrund auffrischen */
async function speicherZuerst(req) {
    const c = await caches.open(CACHE);
    let hit = await c.match(req, { ignoreVary: true });
    /* Skripte mit Prüfsumme kommen im CORS-Modus. Eine früher ohne CORS
       gespeicherte (undurchsichtige) Antwort würde der Browser dann ablehnen. */
    if (hit && hit.type === 'opaque' && req.mode === 'cors') hit = null;
    const netz = fetch(req).then(res => {
        if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()).catch(() => {});
        return res;
    }).catch(() => null);
    if (hit) { netz.catch(() => {}); return hit; }
    return (await netz) || Response.error();
}

function seitenSchluessel(req) {
    const u = new URL(req.url);
    return new Request(u.origin + u.pathname);
}
