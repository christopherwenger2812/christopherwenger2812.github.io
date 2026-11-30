# Kickoff Club Manager

Ein Fußball-Manager im Stil von Top Eleven als einzelne HTML-Datei. Du gründest einen Verein in der Kreisliga A und führst ihn bis in die Bundesliga und den Europapokal.

**Version:** 1.2.0

## Spielen

- **Im Browser:** `index.html` öffnen, am besten in Chrome auf dem Handy oder am PC.
- **Online:** https://christopherwenger2812.github.io/kickoff/ – in Chrome über ⋮ → „App installieren“ als eigene App aufs Handy legen. Nach dem ersten Öffnen läuft das Spiel auch offline.
- **Als Android-App:** Die Datei lässt sich mit Capacitor als App verpacken (siehe unten).

## Features

- 9 Ligen mit je 18 Vereinen (Kreisliga A bis Bundesliga), Auf- und Abstieg, Relegation
- Pokal (Kreis-, Verbands-, DFB-Pokal), Sommer-Cup, Europapokal mit Gruppenphase und K.-o.-Runden
- Live-Spiel mit 2D-Spielfeld, Highlight-Szenen, Liveticker, Taktik, Wechseln, Halbzeitansprache und Elfmeterschießen
- Live-Konferenz mit Live-Tabelle während der Ligaspiele
- Aufstellung per Antippen, 6 Formationen, Mentalität, Pressing, Spielweise, Einzelanweisungen, Kapitän und Elfmeterschütze
- Teamchemie: Neuzugänge brauchen Zeit, bis sie eingespielt sind
- Transfermarkt mit Scouting, Verhandlungen, Leihen, Angeboten anderer Vereine und Vertragsverlängerung
- Training, Jugendakademie, Trainerstab, Trainingslager und Spielerpersönlichkeiten
- Saisonziele für Leistungsträger, Kooperationsverein für Leihspieler, Herausforderung der Woche
- Finanzen, Ticketpreise, Sponsoren, Stadionname und Ausbau der Anlagen
- Vorstand und Fans (Entlassung möglich), Pressekonferenzen, Derbys, Wetter und Kunstrasen
- Trikot-Editor, Managerlevel mit Boni, Erfolge, Trophäen, Rekorde, Vereinshistorie und Statistik-Seite mit Diagrammen
- 3 Spielstände, Backup per Text sowie optionaler Cloud-Spielstand über Firebase

Alle Vereine, Spieler und Wettbewerbe sind erfunden.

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
| `sw.js` | Offline-Cache; bei jedem Update den Cache-Namen hochzählen |
| `icon-192.png`, `icon-512.png` | App-Icons |
| `README.md` | Diese Anleitung |
