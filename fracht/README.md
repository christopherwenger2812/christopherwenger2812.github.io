# Kurs & Fracht

Logistik-Aufbauspiel im Browser: Gründe eine Spedition im erfundenen Bund Lindmark, nimm Aufträge an, liefere pünktlich und baue dein Netz aus Depots, Fahrzeugen und Fahrplänen aus.

- Spielen: <https://christopherwenger2812.github.io/fracht/>
- Version: **0.1.0** (steht im Hauptmenü)
- Hoch- und Querformat, komplett per Touch spielbar, am PC auch mit Maus und Tastatur
- Echtzeit: Fahrten laufen in echten Minuten weiter, auch wenn das Spiel geschlossen ist

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | Das ganze Spiel (HTML, CSS, JavaScript). Änderungsprotokoll als Kommentar ganz oben |
| `icon-192.png` | Symbol für die Kachel auf der Startseite |

## Die Welt: Bund Lindmark

Erfundenes Land nach dem Vorbild Deutschland: 12 Länder, 50 Städte, Nordmeer und Bernsteinsee im Norden, Alpen im Süden, die Flüsse Raina, Elva und Dona. Hauptstadt ist Kronstedt, Kalmhafen ist ein Stadtstaat. Jede Stadt hat feste, erfundene Firmen (Stückgut, Kühlgut, Schüttgut, Flüssigkeit). Straßennetz und Entfernungen werden beim Start berechnet.

| Land | Städte |
|---|---|
| Nordmarsch | Möwenstedt, Fördeholm, Dünenau |
| Kalmhafen | Kalmhafen |
| Bernsteinküste | Salzwiek, Sundhaven, Greifenau, Seelitz |
| Heideland | Haldenburg, Moorbrück, Wiesfurt, Brakenfeld, Heidweiler, Grünhausen |
| Rainland | Rainstadt, Kohlenberg, Eisenhütt, Tannrode, Schmiedebach, Zechenfeld |
| Elvtal | Elvburg, Salzmünde, Auenstedt, Ravensbühl |
| Seenmark | Kronstedt, Kiefernau, Seenhain, Grenzwalde |
| Mittelwald | Mittelburg, Brunnfeld, Lindholm, Eichwald, Dornstadt |
| Erzgau | Erzstadt, Silbach, Spindelau |
| Pfalzhügel | Weinhausen, Rebenstein, Hügelhof |
| Schwarzhöhe | Tannstadt, Uhrenbach, Bodenhafen, Hochweiler |
| Alpengau | Alpenmünde, Dorstadt, Burgfeld, Felsenberg, Gamsbach, Ackerhof, Kesselbach |

## Spielinhalt

### Stufen

| Stufe | ab Level | Abholung im Umkreis | Strecke bis | Neu |
|---|---|---|---|---|
| Disponent | 1 | 110 km | 200 km | Erstes Depot mit Transporter, Auftragsbörse |
| Spediteur | 4 | 140 km | 300 km | Depot-Ausbau, größere Fahrzeuge, alle Aufbauten, Aufbau tauschen, weitere Depots mit Lizenz, Skills |
| Logistiker | 8 | 200 km | 480 km | Rahmenverträge mit Fahrplan, Lager-Warteschlange |

### Aufträge

- Ablauf: Depot → Abholung → Laden → Lieferung → Entladen → Rückfahrt zum Depot.
- Vergütung: **Grundbetrag 25 € + Menge × km × Satz**, bei Express × 1,5, dazu Ruf und Skill „Verhandlung“. Davon gehen die Fahrzeugkosten pro km ab (ganze Fahrt inkl. Leerfahrten).
- Sätze: Stückgut 0,30 €/Pal.·km, Kühlgut 0,36 €/Pal.·km, Schüttgut 0,42 €/t·km, Flüssigkeit 0,44 €/t·km.
- Frist ab Annahme. Pünktlich: volle Zahlung, XP, Ruf +1. Zu spät: halbe Zahlung, halbe XP, Ruf −3.
- Fristen sind so berechnet, dass auch der langsamste Lkw vom zuständigen Depot pünktlich ankommt. Ein Fahrzeug aus einem weiter entfernten Depot kann zu spät kommen; das zeigt die Auswahl vorher an.
- Angebote verfallen nach 6–14 Minuten, neue kommen laufend nach. Etwa zwei Drittel passen zu einem Fahrzeug, das du schon hast.
- Ruf (0–100, Start 50) verändert die Vergütung um bis zu ±10 %.

### Fahrzeuge

| Fahrzeug | Preis | Depot-Stufe | Koffer | Kühlkoffer | Kipper | Tank | Tempo | Kosten |
|---|---|---|---|---|---|---|---|---|
| Transporter | 1.500 € | 1 | 6 Pal. | – | – | – | 100 % | 0,20 €/km |
| 7,5-Tonner | 5.000 € | 2 | 12 Pal. | 10 Pal. | 8 t | 8 t | 95 % | 0,35 €/km |
| 18-Tonner | 12.000 € | 3 | 18 Pal. | 16 Pal. | 14 t | 14 t | 90 % | 0,55 €/km |
| Sattelzug | 26.000 € | 4 | 33 Pal. | 30 Pal. | 25 t | 25 t | 85 % | 0,80 €/km |

Aufbau tauschen im Depot: 400 €. Tempo 100 % = 40 km pro echter Minute; normale Fahrten dauern 3–15 Minuten, lange Strecken bis etwa 30.

### Depots

- Ausbau: Stufe 2 für 4.000 €, Stufe 3 für 10.000 €, Stufe 4 für 22.000 €. Plätze: 2 / 4 / 7 / 12 Fahrzeuge.
- Neues Depot: 6.000 €, in einem neuen Land zusätzlich 9.000 € Lizenz.
- Lager (ab Logistiker): 8.000 €, 8.000 €, 12.000 € für je 3 Plätze. Aufträge im Lager fahren automatisch los, sobald ein passendes Fahrzeug frei wird. Die Frist läuft ab dem Einplanen.

### Rahmenverträge (ab Logistiker)

Ein fest zugewiesenes Fahrzeug fährt dieselbe Strecke automatisch im Takt (mind. 12 Minuten), 8–14 Touren lang. Jede Tour muss vor der nächsten fälligen geliefert sein. Pro Tour 10 % mehr als ein normaler Auftrag, am Ende Bonus von 2 Touren. Vorzeitig beenden kostet 5 Ruf. Neue Angebote alle 30 Minuten.

### Skills (ab Level 4, 1 Punkt pro Level, je max. 5)

| Skill | je Stufe |
|---|---|
| Fahrertraining | +4 % Tempo |
| Verhandlung | +4 % Vergütung |
| Ladeprofis | −12 % Lade- und Entladezeit |
| Kontakte | +1 Auftrag auf der Börse |

### Level

XP pro Lieferung: 10 + 0,2 je km, Express × 1,5. XP für das nächste Level: 60 × Level^1,45 (Level 1→2: 60, 3→4: 295, 7→8: 1.008).

### Bedienung

- Karte: ziehen zum Verschieben, zwei Finger oder Mausrad zum Zoomen, Stadt antippen für Firmen und Aufträge.
- Unten: Aufträge, Flotte, Depots, Verträge, Skills, Menü. Fahrzeug in der Flotte antippen → Karte springt hin und zeigt die Route.
- PC: `1`–`5` Reiter · `M` Menü · `Esc` schließen.

## Speichern

- Lokal in `localStorage` unter `kursfracht_save`, **Format-Version 1**. Automatisch nach jeder Aktion, jeder Lieferung und alle 15 Sekunden.
- Beim Öffnen wird die Zeit seit dem letzten Besuch Ereignis für Ereignis nachgerechnet (Lieferungen, Fahrpläne, Lager). Danach zeigt ein Fenster, was in der Zwischenzeit passiert ist.
- Ein Stand aus einer neueren Version oder ein beschädigter Stand wird nicht überschrieben.

## Aufbau des Scripts

1. `CONFIG` – alle Balancing-Werte, Ladungen, Fahrzeuge, Depots, Stufen, Skills, Verträge; dazu `WORLD` (Umriss, Länder, Städte, Flüsse, Seen) und Firmennamen
2. Spielzustand – Straßennetz (Spannbaum + nächste Nachbarn), kürzeste Wege, Länder-Raster, Firmen
3. Logik – Aufträge und Verträge erzeugen, Fahrten planen, Ereignisse in zeitlicher Reihenfolge abarbeiten (auch offline)
4. Darstellung – Karte, Länder, Gebirge, Fahrzeuge, HUD, Reiter
5. Eingabe – Touch, Maus, Tastatur
6. Speichern, Laden, Nachrechnen
7. Start und Spielschleife

Debug-Modus: Spiel mit `?debug=1` öffnen (oder in `CONFIG` `DEBUG: true`) → FPS-Anzeige und im Menü +10.000 €, +1 Level, +10 Minuten Zeit.

## Getestet

Im Headless-Chrome (Handygröße): lädt ohne Fehler, Depot gründen, Auftrag annehmen und liefern, Speichern und Neuladen. 8 Stunden Offline-Zeit mit 3 Rahmenverträgen nachgerechnet: alle Touren pünktlich, Verträge sauber beendet. Langzeit-Balancing noch nicht geprüft.

## Update hochladen

1. In `index.html` `CONFIG.VERSION` erhöhen und das Änderungsprotokoll oben ergänzen.
2. Ändert sich das Speicherformat: `SAVE_VERSION` erhöhen und in `migrate()` eine Übernahme einbauen.
3. Geänderte Dateien in den Ordner `fracht/` des Repos legen und pushen:

```
git add fracht
git commit -m "Feat: Kurs & Fracht 0.1.0"
git push
```

## Versionen

- **0.1.0** (13.12.2026): erste Version mit Bund Lindmark (12 Länder, 50 Städte), Stufen Disponent, Spediteur und Logistiker, Echtzeit mit Offline-Fortschritt, Rahmenverträge, Lager, Skills, Ton, Debug-Modus.
