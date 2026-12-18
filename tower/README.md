# Hammer & Hort

Pixel-Tower-Defense in einer Zwergenmine: Koboldhorden wollen den Hort plündern. Du baust mit deinen Türmen ein Labyrinth und schickst die Heldin Hilde Hammerfaust in die Schlacht.

- Spielen: <https://christopherwenger2812.github.io/tower/>
- Version: **1.0.0** (steht im Hauptmenü)
- Querformat, komplett per Touch spielbar, am PC auch mit Maus und Tastatur
- Installierbar als App (läuft danach offline)
- Ersetzt den Vorgänger „Wall & Fachwerk“ im selben Ordner. Spielstände von Wall & Fachwerk werden nicht übernommen.

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | Das ganze Spiel (HTML, CSS, JavaScript, Pixel-Art als Text im Code). Änderungsprotokoll als Kommentar ganz oben |
| `sw.js` | Offline-Speicher (Service Worker), network-first; räumt auch die alten Wall-&-Fachwerk-Caches auf |
| `manifest.webmanifest` | App-Name, Symbol, Querformat |
| `icon-192.png`, `icon-512.png` | App-Symbole (Hilde mit Schatztruhe) |
| `FIREBASE.md` | Cloud-Sync: nutzt die vorhandene Regel `wallfachwerk/{uid}`, nichts neu einzurichten |

## So funktioniert es

- **Labyrinth:** Die Höhle ist ein Raster mit 18 × 10 Feldern. Gegner laufen immer den kürzesten freien Weg vom Stolleneingang zum Hort. Jeder Turm blockiert ein Feld. Ganz zumauern geht nicht; das Spiel lehnt so einen Bau ab und sagt warum.
- **Sonderfälle:** Fledermäuse fliegen direkt zum Hort (nur Armbrust, Frost und Rune treffen sie). Wühler graben sich einmal unter einem Turm hindurch.
- **Heldin:** Boden antippen → Hilde läuft hin. Sie schlägt automatisch zu, hält bis zu 2 Gegner fest und steigt bis Stufe 5 auf. Erdstoß (Schaden und 1 s Betäubung um sie herum, 18 s Abklingzeit) und Schlachtruf (Türme in ihrer Nähe 6 s lang +50 % Tempo, 28 s). Fällt sie, steht sie nach 10 s am Hort wieder auf.
- **Leben:** Goldbarren im Hort. Troll nimmt 3, Steinwurm 10.

### Türme (Stufen 1–3)

| Turm | Kosten | Wirkung | ab Level |
|---|---|---|---|
| Steinwall | 5 | blockiert nur | 1 |
| Armbrust | 30 | schnelle Bolzen, trifft Fledermäuse | 1 |
| Sprengfass | 60 | Flächenschaden am Boden | 1 |
| Frostkristall | 45 | bremst, trifft Fledermäuse | 2 |
| Flammenschlot | 55 | Dauerfeuer auf alle Nachbarfelder | 4 |
| Runenstein | 90 | Blitz springt über, ignoriert Panzer | 6 |
| Erzschmelze | 80 | Gold nach jeder Welle | 8 |
| Kriegstrommel | 90 | stärkt Türme auf den Nachbarfeldern | 11 |

### Gegner
Kobold (schnell), Grubenschläger (robust), Steinkäfer (Panzer), Fledermausschwarm (fliegt), Kobold-Schamane (heilt), Wühler (gräbt), Höhlentroll (Tank), Steinwurm (Endgegner in Level 15).

### Modi
- **Kampagne:** 3 Gebiete × 5 Level – Obere Stollen, Kristallhöhlen (Kristalle, Wasser), Magmatiefe (Lava). 3★ ab 90 % der Barren, 2★ ab 50 %. Ein Level wird frei, sobald das vorige auf derselben Schwierigkeit geschafft ist.
- **Tiefer Lauf (Roguelike):** zufällige Höhle, 20 Wellen, alle Türme. Nach jeder 3. Welle 1 von 3 Runenkarten wählen (13 Karten, z. B. Scharfe Bolzen, Erzader, Zwergenbier). Steinwurm in der letzten Welle.
- **Schmiede:** dauerhafte Verbesserungen mit Erzsplittern (3 je Kampagnen-Stern, 2 je Welle im Tiefen Lauf, +20 für einen geschafften Lauf): Goldkiste, Dicke Mauern, Heldenblut, Hammerkunst, Bauhütte, Runenwissen (4 statt 3 Runenkarten). Jederzeit kostenlos zurücksetzbar.
- **Schwierigkeit:** Leicht, Mittel, Schwer (Barren, Startgold, Gegnerstärke).

### Bedienung
- Unten einen Turm wählen, dann auf freie Felder tippen (mehrfach möglich). „Fertig“ oder Esc beendet das Bauen.
- Turm antippen → verbessern oder abreißen (60 % zurück).
- Seitenleiste: Gold, Barren, Welle starten (früher starten = Bonusgold), Tempo 2×, Pause, Vorschau der nächsten Welle, Heldin.
- PC: `1`–`8` Turm wählen · Leertaste Welle · `F` Tempo · `P` Pause · `Q` Erdstoß · `W` Schlachtruf · `Esc` Bauen beenden.

## Speichern und Cloud-Sync
- Lokal in `localStorage` unter `hammerhort_save`, Format-Version 1.
- Cloud-Sync über Firebase (Projekt `buehne-6fb88`, gleiche Konten wie „Applaus im Grünen“): Anmelden, Konto anlegen, Passwort vergessen. Sterne, Rekorde und Splitter werden zusammengeführt, nie überschrieben. Details in [FIREBASE.md](FIREBASE.md).

## Aufbau des Scripts
1. `CONFIG` – Balancing, Türme, Gegner, Heldin, Fähigkeiten, Level (Karten als Text: `#` Fels, `c` Kristall, `l` Lava, `w` Wasser, `S` Eingang, `H` Hort), Roguelike, Runen, Schmiede
2. Spielzustand – Karten, Flussfeld-Wegsuche, Wellengenerator (feste Zufallszahl je Level)
3. Logik – Gegner, Heldin, Türme, Geschosse, Runen, Bauprüfung
4. Darstellung – Pixel-Art (Sprites als Textzeilen), gebackener Hintergrund, Zeichnen in Originalpixeln und Hochskalieren
5. Oberfläche und Eingabe
6. Speichern, Laden, Cloud
7. Start

Debug-Modus: in `CONFIG` `DEBUG: true` → FPS-Anzeige und 5.000 Gold extra.

## Balancing (per Simulation geprüft)
Ein Bot baut selbst Labyrinthe (Wälle dort, wo sie den Weg am meisten verlängern), setzt Türme nach Wegabdeckung, nutzt die Fähigkeiten und stellt Hilde an den Weg; 8 Varianten je Level und Schwierigkeit:
- **Leicht:** alle 15 Level gewonnen.
- **Mittel:** alle 15 Level gewonnen, die besten Varianten behalten 60–100 % der Barren.
- **Schwer:** jedes Level mindestens 3 von 8 Mal gewonnen.
- **Tiefer Lauf:** Leicht 8 von 10 Läufen gewonnen, Mittel 5 von 10, Schwer 3 von 10.

Der Bot ist schwach gegen Fledermäuse (er schützt den Hort nicht gezielt). Level 14 (Drachenhals, 4 Eingänge) ist deshalb eher leichter eingestellt.

## Update hochladen
1. In `index.html` `CONFIG.VERSION` erhöhen und das Änderungsprotokoll oben ergänzen.
2. In `sw.js` den Cache-Namen hochzählen (aktuell `hammerhort-v1`).
3. Dateien in den Ordner `tower/` legen und pushen:

```
git add tower index.html
git commit -m "Feat: Hammer & Hort 1.0.0 ersetzt Wall & Fachwerk"
git push
```

## Versionen
- **1.0.0** (18.12.2026): Neues Spiel, ersetzt „Wall & Fachwerk“ (0.1–0.3).
