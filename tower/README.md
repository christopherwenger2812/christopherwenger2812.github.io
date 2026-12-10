# Wall & Fachwerk

Tower Defense im Browser: Räuberbanden ziehen auf eine Fachwerkstadt zu. Baue Türme am Weg und halte sie vor dem Stadttor auf.

- Spielen: <https://christopherwenger2812.github.io/tower/>
- Version: **0.3.0** (steht im Hauptmenü)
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

**Kampagne:** 15 Level mit je bis zu 3 Sternen (3★ ab 90 % Leben, 2★ ab 50 %). Ein Level wird frei, sobald das vorige auf derselben Schwierigkeit geschafft ist. Spätere Level starten mit Bonusgold. Ab Level 10 kommen die Räuber auf zwei Wegen.

| Level | Name | Wetter | Neu |
|---|---|---|---|
| 1 | Unterdorf | Sonne | Schützenturm, Kanone |
| 2 | Marktplatz | Sonne | Frostturm |
| 3 | Burgberg | Nebel | Armbrustturm |
| 4 | Mühlbach | Regen | Pechnase · Taschendieb |
| 5 | Kirchgasse | Sonne | Blitzturm · Schildträger |
| 6 | Zollbrücke | Regen | Goldmühle · Kräuterweib |
| 7 | Hohlweg | Nebel | Glockenturm |
| 8 | Rathausplatz | Sonne | |
| 9 | Stadtgraben | Regen | |
| 10 | Klosterhof | Schnee | Gabelung um den Klosterhof |
| 11 | Wachturmhöhe | Nebel | zwei Eingänge, ein Tor |
| 12 | Stadttor | Sonne | zwei getrennte Wege und Tore |
| 13 | Brunnenplatz | Schnee | Gabelung um den Brunnen |
| 14 | Grenzwald | Regen | zwei Eingänge, ein Tor |
| 15 | Burgfried | Gewitter | zwei Wege, die sich kreuzen · zwei Räuberhauptmänner |

**Endlos:** Karte Marktplatz, alle Türme, Wellen werden immer stärker, Rekord je Schwierigkeit.

**Schwierigkeit:** Leicht (190 Startgold, Räuber mit 85 % Leben), Mittel, Schwer.

**Wetter und Tageszeit** sind reine Optik: Regen, Nebel, Schnee, Gewitter; im letzten Teil jedes Levels wird es Abend und Nacht, Häuser und Türme leuchten. In den Einstellungen abschaltbar (spart Leistung).

### Türme (Stufe 1–3, auf Stufe 4 eine von zwei Spezialisierungen)

| Turm | Kosten | Wirkung | Stufe 4 A | Stufe 4 B |
|---|---|---|---|---|
| Schützenturm | 50 | schnell, ein Ziel | Scharfschütze: +60 % Reichweite, 20 % dreifacher Schaden | Salvenschütze: 3 Ziele gleichzeitig |
| Kanone | 90 | Flächenschaden | Mörser: Reichweite 4,5, größere Fläche, langsamer | Kartätsche: betäubt 0,6 s |
| Frostturm | 70 | bremst | Eissturm: bremst dauerhaft alle in Reichweite | Gletscher: 15 % Einfrieren für 1 s |
| Armbrustturm | 110 | sehr weit, durchschlägt Rüstung | Ballista: durchbohrt bis zu 3 Räuber | Jäger: dreifacher Schaden gegen Karren und Hauptmann |
| Pechnase | 85 | brennende Pfütze | Ölgraben: Pfütze doppelt so groß und lang | Teer: Räuber brennen 3 s weiter |
| Blitzturm | 120 | springt über, ignoriert Rüstung | Gewitter: 8 Sprünge ohne Abfall | Donnerschlag: +50 % Schaden, betäubt 0,5 s |
| Goldmühle | 100 | Gold nach jeder Welle | Bank: 10 % Zinsen (max. 60) | Zollhaus: +2 Gold je Räuber im Umkreis |
| Glockenturm | 130 | stärkt Türme in der Nähe | Sturmglocke: +40 % Tempo | Alarmglocke: Räuber 20 % langsamer |

Stufe 4 kostet 130 % von Stufe 3. Karren und Hauptmann sind nur halb so lange betäubt.

### Fähigkeiten
- **Steinlawine** (Q): Schaden auf einer Fläche, steigt mit der Wellennummer, ignoriert Rüstung. Abklingzeit 45 s.
- **Bürgerwehr** (W): Sperre auf einem Wegfeld, hält Räuber 4 s auf. Abklingzeit 60 s.

### Stadt-Upgrades (Hauptmenü → Stadt)
Jeder Stern (aller Schwierigkeiten) und jedes Abzeichen gibt 1 Punkt. Stufe n kostet n Punkte, jederzeit kostenlos zurücksetzbar. Gilt in allen Leveln und im Endlosmodus.

| Upgrade | je Stufe | max. |
|---|---|---|
| Schatzkammer | +20 Startgold | 5 |
| Stadtwache | +1 Leben | 5 |
| Bauhütte | Türme 3 % günstiger | 5 |
| Schmiede | +3 % Turmschaden | 5 |
| Steinbruch | Fähigkeiten laden 10 % schneller | 3 |

### Herausforderungen
Je Level vier Herausforderungen (Level antippen → Herausforderung wählen): Kein Leben verlieren · Höchstens 6 Türme · Nur 2 Turmarten · Ohne Verkaufen. Geschafft = Abzeichen ⚑ und 1 Stadt-Punkt.

### Räuber
Strauchdieb, Raufbold, Söldner (Rüstung), Reiter (schnell), Belagerungskarren (kostet 5 Leben), Taschendieb (stiehlt Gold), Schildträger (halbiert Pfeil- und Bolzenschaden in der Nähe), Kräuterweib (heilt), Räuberhauptmann (Endgegner, macht Räuber in der Nähe schneller, kostet 20 Leben).

### Bedienung
- Freies Wiesenfeld antippen → Turm wählen. Turm antippen → verbessern, Ziel wählen (Erster/Stärkster/Nächster), verkaufen (60 % zurück).
- In der Seitenleiste: Wellenvorschau (welche Räuber als Nächstes kommen), Fähigkeiten mit Ladebalken.
- Nach jedem Level: Schaden je Turmart als Balkendiagramm.
- PC: `1`–`8` bauen · `U` verbessern · `S` verkaufen · `Q`/`W` Fähigkeiten · Leertaste Welle · `F` Tempo · `P` Pause.

## Speichern und Cloud-Sync

- Lokal in `localStorage` unter `wallundfachwerk_save`, **Format-Version 3** (Stände aus 0.1 und 0.2 werden automatisch übernommen).
- Cloud-Sync über Firebase (Projekt `buehne-6fb88`, gleiche Konten wie „Applaus im Grünen“): Anmelden, Konto anlegen, Passwort vergessen. Sterne, Rekorde und Abzeichen werden zusammengeführt, nie überschrieben; Einstellungen und Stadt-Upgrades kommen vom zuletzt geänderten Gerät. Einrichtung: siehe [FIREBASE.md](FIREBASE.md).
- Die Firebase-Bibliothek wird von `gstatic.com` geladen, aber erst wenn jemand die Cloud nutzt.

## Aufbau des Scripts

1. `CONFIG` – alle Balancing-Werte, Türme mit Spezialisierungen, Fähigkeiten, Upgrades, Herausforderungen, Gegner, Level und Wellen (Wellen als lesbare Zeilen: `"Typ Anzahl Abstand Start [Weg a/b]; …"`)
2. Spielzustand – Karte, Wege, Bäume/Wasser/Brücken
3. Logik – Wellen, Gegner, Auren, Türme, Geschosse, Pfützen, Fähigkeiten
4. Darstellung – Hintergrund (einmal gebacken), Turm-Sprites, Figuren, Effekte, Wetter und Tageszeit
5. Eingabe – Touch, Maus, Tastatur, Menüs
6. Speichern, Laden, Cloud
7. Start

Debug-Modus: in `CONFIG` `DEBUG: true` setzen → FPS-Anzeige und 5.000 Gold extra.

## Balancing (per Simulation geprüft)

Ein Bot mit festen und zufälligen Strategien je Level und Schwierigkeit (ohne Fähigkeiten und ohne Stadt-Upgrades, also eher schwerer als echtes Spielen):
- **Leicht:** alle Level schaffbar, Level 1 fast immer mit 3★.
- **Mittel:** alle Level schaffbar; in den Leveln mit zwei Wegen gewinnen 27–43 % der zufälligen Strategien, in Level 1–9 29–84 %.
- **Schwer:** jedes Level ist mit passender Strategie zu gewinnen; bei den Zwei-Wege-Leveln schaffen das 8–15 % der Zufallsstrategien.
- Endlos (Stand 0.2): der Bot schafft etwa 56 (Leicht), 46 (Mittel) und 39 (Schwer) Wellen.

## Update hochladen

1. In `index.html` `CONFIG.VERSION` erhöhen und das Änderungsprotokoll oben ergänzen.
2. In `sw.js` den Cache-Namen hochzählen (aktuell `wallfachwerk-v2`).
3. Geänderte Dateien in den Ordner `tower/` des Repos legen und pushen:

```
git add tower
git commit -m "Feat: Wall & Fachwerk 0.3.0"
git push
```

## Versionen

- **0.3.0** (10.12.2026): Stufe 4 mit 16 Spezialisierungen, Fähigkeiten, Wellenvorschau, Stadt-Upgrades, Herausforderungen mit Abzeichen, Statistik nach dem Level, Wetter und Tag/Nacht, Level 10–12 mit zwei Wegen, neue Level 13–15, Leicht etwas schwerer, größere Figuren, kompaktere Turmkarte, Spielfeld nutzt den Kamerastreifen.
- **0.2.0** (09.12.2026): 12 Level, 4 neue Türme, 4 neue Räuber, Türme werden pro Level freigeschaltet, neue Grafik, Cloud-Sync mit Passwort vergessen, installierbar.
- **0.1.0** (07.12.2026): erste Version mit 3 Leveln, 4 Türmen, 5 Räubern, Endlosmodus.
