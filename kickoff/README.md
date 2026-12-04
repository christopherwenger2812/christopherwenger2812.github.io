# Kickoff Club Manager

Ein Fußball-Manager im Stil von Top Eleven als einzelne HTML-Datei. Du gründest einen Verein in der Kreisliga A und führst ihn bis in die Bundesliga und den Europapokal.

**Version:** 2.0.0

## Spielen

- **Im Browser:** `index.html` öffnen, am besten in Chrome auf dem Handy oder am PC.
- **Online:** https://christopherwenger2812.github.io/kickoff/ – in Chrome über ⋮ → „App installieren“ als eigene App aufs Handy legen. Nach dem ersten Öffnen läuft das Spiel auch offline.
- **Als Android-App:** Die Datei lässt sich mit Capacitor als App verpacken (siehe unten).

## Features

- **Ganz Deutschland:** 795 Ligen mit 14.310 erfundenen Vereinen aus echten Orten – von der Kreisliga A über Bezirks-, Landes- und Verbandsliga, 14 Oberligen und 5 Regionalligen bis zur Bundesliga. Gegner kommen aus deiner Region (Liganamen angelehnt, nicht amtlich).
- **Pokale:** Kreispokal (ab Liga 5), Verbandspokal (Liga 3–4 + Kreispokalsieger), Deutschlandpokal (Profis + Verbandspokalsieger), dazu Sommer-Cup und Europapokal
- **Matchday:** 2D-Spielfeld mit Szenen passend zu jedem Ereignis, Live-Konferenz mit Live-Tabelle, Gegneranalyse mit Taktik-Tipp, Halbzeitansprache, Wechsel, Elfmeterschießen
- **Team:** Formationen, Taktik, Einzelanweisungen, Mannschaftsrollen (Kapitän, Vize, Elfmeter, Freistoß, Ecken, Spielmacher, Zielspieler), Teamchemie, Training, Medizin, Jugend
- **Transfers:** Markt mit Scouting, Spielersuche, Beobachtungsliste, Transfer- und Leihliste, Angebote, Kooperationsverein
- **Verein:** Finanzen, Stadion und Anlagen, Personal, Sponsoren, Wappen-Editor mit Vorlagen, Upload eigener Logos und Trikots
- **Drumherum:** Zeitung im Stil eines Sportteils, Saisonkalender, Vereinsprofile, Rivalitäten, Spielerziele, Wochen-Herausforderungen, Statistik, Erfolge, Historie

Alle Vereine und Spieler sind erfunden.

## Bedienung

- **Touch:** Das Spiel ist komplett per Touch spielbar. Unten liegt die Tab-Leiste: Start, Kader, Liga, Markt, Verein.
- **Live-Spiel:** Pausieren mit „II“, Tempo mit „Schneller“, Sprung zum Abpfiff mit „Ende“.
- **Hintergrund:** Verlässt du die App, pausiert das Spiel automatisch und speichert.

## Spielstände

- **Speicherort:** Das Spiel speichert im `localStorage` des Browsers und automatisch nach jedem Spiel und jeder Aktion.
- **Versionen:** Spielstände haben eine Versionsnummer, alte Stände werden beim Laden automatisch migriert.
- **Backup:** Unter *Verein → Einstellungen → Backup* kopierst du den Spielstand als Text. Dort kannst du ihn auch wieder importieren. Der Firebase-API-Key ist im Backup nicht enthalten.

## Entwicklung

Alles steckt in `index.html` (HTML, CSS und Vanilla JavaScript, keine Bibliotheken).

- **Balancing:** Alle zentralen Werte stehen im `CONFIG`-Block am Anfang des Scripts, zum Beispiel Torwahrscheinlichkeiten, Karten, Ermüdung, Regeneration, Vorstand, Startbudget und Kadergröße.
- **Debug-Modus:** Einschalten mit `?debug=1` an der Adresse oder mit `DEBUG:true` in `CONFIG`. Dann gibt es eine FPS-Anzeige im Live-Spiel und unter *Einstellungen* die Test-Knöpfe „+1 Mio €“, „Alle fit“, „Woche simulieren“ und „Vertrauen 100“.
- **Änderungsprotokoll:** Es steht als Kommentar ganz oben in `index.html`.

### Android-App mit Capacitor (Kurzfassung)

```bash
npm init -y
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap init "Kickoff Club Manager" de.kickoff.manager --web-dir www
mkdir www && cp index.html manifest.json icon-*.png www/
npx cap add android
npx cap sync
npx cap open android
```

Die Plugins für Haptik, Benachrichtigungen, Statusleiste, App und Preferences sind optional. Das Spiel erkennt sie automatisch.

## Dateien

| Datei | Zweck |
|---|---|
| `index.html` | Das komplette Spiel |
| `manifest.json` | Web-App-Manifest (Name, Farben, Icons) |
| `sw.js` | Offline-Cache (`kickoff-v2`); bei jedem Update den Cache-Namen hochzählen |
| `icon-192.png`, `icon-512.png` | App-Icons |
| `README.md` | Diese Anleitung |
