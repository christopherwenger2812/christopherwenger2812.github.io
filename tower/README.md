# Wall & Fachwerk

Tower Defense im Browser: Räuberbanden ziehen auf eine Fachwerkstadt zu. Baue Türme am Weg und halte sie vor dem Stadttor auf.

- Spielen: <https://christopherwenger2812.github.io/tower/>
- Version: **0.2.0** (steht im Hauptmenü)
- Querformat, komplett per Touch spielbar, am PC auch mit Maus und Tastatur
- Installierbar als App (läuft danach offline)

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | Das ganze Spiel (HTML, CSS, JavaScript). Änderungsprotokoll als Kommentar ganz oben |
| `sw.js` | Offline-Speicher (Service Worker), network-first |
| `manifest.webmanifest` | App-Name, Symbol, Querformat |
| `icon-192.png`, `icon-512.png` | App-Symbole (Wappen mit Fachwerkturm) |
| `FIREBASE.md` | Einrichtung des Cloud-Sync (einmal Firestore-Regel ergänzen) |

## Spielinhalt

**Kampagne:** 12 Level mit je bis zu 3 Sternen (3★ ab 90 % Leben, 2★ ab 50 %). Ein Level wird frei, sobald das vorige auf derselben Schwierigkeit geschafft ist. Spätere Level starten mit Bonusgold.

| Level | Name | Neu |
|---|---|---|
| 1 | Unterdorf | Schützenturm, Kanone |
| 2 | Marktplatz | Frostturm |
| 3 | Burgberg | Armbrustturm |
| 4 | Mühlbach | Pechnase · Taschendieb |
| 5 | Kirchgasse | Blitzturm · Schildträger |
| 6 | Zollbrücke | Goldmühle · Kräuterweib |
| 7 | Hohlweg | Glockenturm |
| 8 | Rathausplatz | |
| 9 | Stadtgraben | |
| 10 | Klosterhof | |
| 11 | Wachturmhöhe | |
| 12 | Stadttor | Räuberhauptmann (Endgegner) |

**Endlos:** Karte Marktplatz, alle Türme, Wellen werden immer stärker, Rekord je Schwierigkeit.

**Schwierigkeit:** Leicht, Mittel, Schwer (Leben, Startgold, Gegnerstärke).

### Türme (je 3 Stufen)

| Turm | Kosten | Wirkung |
|---|---|---|
| Schützenturm | 50 | schnell, ein Ziel |
| Kanone | 90 | Flächenschaden |
| Frostturm | 70 | bremst Gegner |
| Armbrustturm | 110 | sehr weit, durchschlägt Rüstung |
| Pechnase | 85 | brennende Pfütze auf dem Weg |
| Blitzturm | 120 | springt auf mehrere Ziele, ignoriert Rüstung |
| Goldmühle | 100 | bringt nach jeder Welle Gold |
| Glockenturm | 130 | stärkt Türme in der Nähe (Schaden und Tempo) |

### Räuber

Strauchdieb, Raufbold, Söldner (Rüstung), Reiter (schnell), Belagerungskarren (kostet 5 Leben), Taschendieb (stiehlt Gold), Schildträger (halbiert Pfeil- und Bolzenschaden in der Nähe), Kräuterweib (heilt), Räuberhauptmann (Endgegner, macht Räuber in der Nähe schneller, kostet 20 Leben).

### Bedienung

- Freies Wiesenfeld antippen → Turm wählen. Turm antippen → verbessern, Ziel wählen (Erster/Stärkster/Nächster), verkaufen (60 % zurück).
- Welle vor Ablauf des Countdowns starten = Bonusgold. Tempo 2×, Pause.
- PC: `1`–`8` bauen · `U` verbessern · `S` verkaufen · Leertaste Welle · `F` Tempo · `P` Pause.

## Speichern und Cloud-Sync

- Lokal in `localStorage` unter `wallundfachwerk_save`, **Format-Version 2** (Spielstände aus 0.1.0 werden automatisch übernommen).
- Cloud-Sync über Firebase (Projekt `buehne-6fb88`, gleiche Konten wie „Applaus im Grünen“): Anmelden, Konto anlegen, Passwort vergessen. Sterne und Rekorde werden zusammengeführt, nie überschrieben. Einrichtung: siehe [FIREBASE.md](FIREBASE.md).
- Die Firebase-Bibliothek wird von `gstatic.com` geladen, aber erst wenn jemand die Cloud nutzt.

## Aufbau des Scripts

1. `CONFIG` – alle Balancing-Werte, Türme, Gegner, Level und Wellen (Wellen als lesbare Zeilen: `"Typ Anzahl Abstand Start; …"`)
2. Spielzustand – Karte, Weg, Bäume/Wasser/Brücken
3. Logik – Wellen, Gegner, Auren, Türme, Geschosse, Pfützen
4. Darstellung – Hintergrund (einmal gebacken), Turm-Sprites, Figuren, Effekte
5. Eingabe – Touch, Maus, Tastatur, Menüs
6. Speichern, Laden, Cloud
7. Start

Debug-Modus: in `CONFIG` `DEBUG: true` setzen → FPS-Anzeige und 5.000 Gold extra.

## Balancing (per Simulation geprüft)

Ein Bot mit 24 festen Strategien und 80 zufälligen Strategien je Level und Schwierigkeit:
- **Leicht:** alle Level mit 3★ schaffbar.
- **Mittel:** alle Level mit 2–3★ schaffbar; je nach Level gewinnen 16–84 % der zufälligen Strategien. Level 12 ist am schwersten.
- **Schwer:** jedes Level ist mit passender Strategie zu gewinnen, aber nur ein kleiner Teil der Zufallsstrategien schafft es (Level 12: 5 %).
- Endlos: der Bot schafft etwa 56 (Leicht), 46 (Mittel) und 39 (Schwer) Wellen.

## Update hochladen

1. In `index.html` `CONFIG.VERSION` erhöhen und das Änderungsprotokoll oben ergänzen.
2. In `sw.js` den Cache-Namen hochzählen (`wallfachwerk-v1` → `wallfachwerk-v2`).
3. Geänderte Dateien in den Ordner `tower/` des Repos legen und pushen:

```
git add tower
git commit -m "Feat: Wall & Fachwerk 0.2.0"
git push
```

## Versionen

- **0.2.0** (09.12.2026): 12 Level, 4 neue Türme, 4 neue Räuber, Türme werden pro Level freigeschaltet, neue Grafik, Cloud-Sync mit Passwort vergessen, installierbar.
- **0.1.0** (07.12.2026): erste Version mit 3 Leveln, 4 Türmen, 5 Räubern, Endlosmodus.
