# christopherwenger2812.github.io

Meine persönlichen Web-Apps, gehostet auf GitHub Pages. Jede App liegt in einem eigenen Ordner mit eigenem README und lässt sich auf Handy und PC als eigene App installieren.

| App | Wofür | Adresse | Doku |
|---|---|---|---|
| **Tagwerk** (früher Alltag) | Heute, Kalender, Aufgaben, Einkauf, Rezepte, Geburtstage, Haushaltsbuch, Verbrauch und Tresor in einer App | https://christopherwenger2812.github.io/alltag/ | [alltag/README.md](alltag/README.md) |
| **Heimklima** | Raumklima, Thermostate und Fenster über die Tuya-Cloud (mit eigenem Google-Script) | https://christopherwenger2812.github.io/heimklima/ | – |
| **Checkout** (früher Oche Stars) | Darts-Karrierespiel | https://christopherwenger2812.github.io/darts/ | [darts/README.md](darts/README.md) |
| **Kachelstadt** | Städtebau auf dem Raster (ersetzt Horizont City) | https://christopherwenger2812.github.io/city/ | [city/README.md](city/README.md) |
| **Kickoff Club Manager** | Fußball-Manager im Stil von Top Eleven | https://christopherwenger2812.github.io/kickoff/ | [kickoff/README.md](kickoff/README.md) |
| **Applaus im Grünen** | Aufbauspiel in Wochenrunden über das Vereinsleben auf der Freilichtbühne | https://christopherwenger2812.github.io/buehne/ | [buehne/README.md](buehne/README.md) |
| **Hammer & Hort** | Pixel-Tower-Defense in der Zwergenmine | https://christopherwenger2812.github.io/tower/ | [tower/README.md](tower/README.md) |
| **Weitblick Logistik** | Logistik-Aufbauspiel in Echtzeit | https://christopherwenger2812.github.io/fracht/ | [fracht/README.md](fracht/README.md) |

Die Startseite https://christopherwenger2812.github.io/ verlinkt auf alle Apps.

## Aufbau

```
/
├── index.html              Startseite: Regal mit allen Apps und Spielen
├── manifest.webmanifest    macht die Startseite installierbar (Scope nur /index.html)
├── sw.js                   Offline-Cache nur für die Startseite
├── icon-192.png, icon-512.png
├── README.md               diese Übersicht
│
├── alltag/                 Tagwerk (Ordnername bleibt alltag/)
│   ├── index.html
│   ├── manifest.webmanifest
│   ├── sw.js
│   ├── lib/
│   └── Icons (.png)
│
├── heimklima/              Heimklima
│   ├── index.html
│   ├── heimklima-script.gs Google-Script (wird in script.google.com eingefügt)
│   ├── manifest.webmanifest
│   ├── sw.js
│   └── Icons (.png)
│
├── darts/                  Checkout (früher Oche Stars)
│   ├── index.html          das komplette Spiel in einer Datei
│   ├── manifest.webmanifest
│   ├── sw.js               Offline-Cache, Name wird bei jedem Update hochgezählt
│   ├── Icons (.png)
│   └── audio/caller/       optional: Caller-Sprachdateien (MP3 + index.json)
│
├── city/                   Kachelstadt
│   ├── index.html          das komplette Spiel in einer Datei
│   ├── manifest.webmanifest
│   ├── sw.js               Offline-Cache, Name wird bei jedem Update hochgezählt
│   ├── icon-192.png, icon-512.png
│   └── README.md
│
├── kickoff/                Kickoff Club Manager
│   ├── index.html          das komplette Spiel in einer Datei
│   ├── manifest.json
│   ├── sw.js               Offline-Cache, Name wird bei jedem Update hochgezählt
│   ├── icon-192.png, icon-512.png
│   └── README.md
│
├── buehne/                 Applaus im Grünen (Aufbau wie kickoff/)
├── tower/                  Hammer & Hort (Aufbau wie kickoff/)
└── fracht/                 Weitblick Logistik (Aufbau wie kickoff/)
```

## Updates einspielen

1. Den Ordner der App öffnen (`alltag/`, `heimklima/`, `darts/`, `city/`, `kickoff/`, `buehne/`, `tower/` oder `fracht/`).
2. **Add file → Upload files** und nur die geänderten Dateien hochladen. Gleichnamige Dateien werden ersetzt.
3. Mit **Commit changes** speichern. Nach ein bis zwei Minuten ist die neue Version online.
4. Die App einmal schließen und wieder öffnen. Der Service Worker lädt dann die neue Version.

GitHub nimmt höchstens 100 Dateien pro Upload an und entpackt keine ZIP-Dateien. Größere Mengen, zum Beispiel die Caller-Sprachdateien, in mehreren Durchgängen hochladen.

## Warum getrennte Ordner?

Eine installierte Web-App öffnet alle Links in ihrem Bereich (Scope). Als Alltag noch im Hauptordner lag, gehörte die ganze Seite zu Alltag, und auch `/darts/` öffnete sich in der Alltag-App. Seit jede App einen eigenen Ordner hat, hat auch jede ihren eigenen Bereich.

## Spielstände und Daten

Alle Apps speichern ihre Daten nur im Browser des jeweiligen Geräts (localStorage bzw. IndexedDB), nicht auf GitHub. Wer die Browserdaten löscht, löscht auch die Daten der Apps. Darum regelmäßig die Export- bzw. Backup-Funktion der jeweiligen App nutzen.

## Startseite als App

`manifest.webmanifest` und `sw.js` im Hauptordner gelten absichtlich nur für `/index.html`, nicht für die ganze Seite. Sonst würde die installierte Startseite alle Unterordner beanspruchen, und die einzelnen Apps ließen sich nicht mehr getrennt installieren. Die Startseite meldet außerdem den früheren Service Worker für die ganze Seite ab, der aus der Zeit stammt, als Oche Stars im Hauptordner lag.
