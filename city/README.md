# Kachelstadt

Städtebau auf Kacheln: vom Weiler zur Hauptstadt mit 150.000 Einwohnern. Eine einzelne HTML-Datei, läuft am Handy (quer) und am PC.

## Dateien
- `index.html` – das ganze Spiel (HTML, CSS, JavaScript)
- `sw.js` – Offline-Speicher (bei Updates den Cache-Namen `kachelstadt-vN` hochzählen)
- `manifest.webmanifest`, `icon-192.png`, `icon-512.png` – zum Installieren als App
- `FIREBASE.md` – einmalige Einrichtung der Firestore-Regeln für den Cloud-Sync

## Hochladen
Liegt im Ordner `city/` des Repositorys `christopherwenger2812.github.io` (ersetzt dort Horizont City). Erreichbar unter
`https://christopherwenger2812.github.io/city/`.

## Aufbau des Skripts
1. CONFIG (Balancing, Gebäude, Bedürfnisse, Meilensteine) · 2. Zustand · 3. Logik · 4. Darstellung · 5. Oberfläche · 6. Eingabe · 7. Ton · 8. Speichern/Cloud · 9. Start

Alle Zahlen (Kosten, Reichweiten, Steuern, Verbrauch, Meilensteine) stehen in `CONFIG` und `BUILDINGS` ganz oben.
`CONFIG.DEBUG = true` zeigt Bilder pro Sekunde und Zähler an.
