# Kurs & Fracht

Logistik-Aufbauspiel im Browser: Gründe eine Spedition im erfundenen Bund Lindmark, nimm Aufträge an, liefere pünktlich und baue dein Netz aus Depots, Fahrzeugen und Fahrplänen aus.

- Spielen: <https://christopherwenger2812.github.io/fracht/>
- Version: **0.4.0** (steht im Hauptmenü)
- Hoch- und Querformat, komplett per Touch spielbar, am PC auch mit Maus und Tastatur
- Echtzeit: Fahrten laufen in echten Minuten weiter, auch wenn das Spiel geschlossen ist
- Cloud-Sync zwischen Handy und PC (gleiche Konten wie die anderen Spiele)
- Installierbar als App (läuft danach offline), Benachrichtigungen bei Lieferungen

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | Das ganze Spiel (HTML, CSS, JavaScript). Änderungsprotokoll als Kommentar ganz oben |
| `sw.js` | Offline-Speicher (Service Worker, network-first) und Klick auf Benachrichtigungen |
| `manifest.webmanifest` | App-Name, Symbol, beide Ausrichtungen |
| `icon-192.png`, `icon-512.png` | App-Symbole (auch für die Kachel auf der Startseite) |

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
| Industrieller | 12 | 220 km | 520 km | Eigene Rohstoffbetriebe und Werke, Verkauf an Großmärkte |
| Bauunternehmer | 16 | 240 km | 560 km | Bauprojekte in Städten |

Die Güterbahn kommt ab Level 10.

### Reiter

Aufträge (mit Tagesaufgaben, Nachfrage, Ereignissen) · Flotte · Depots (mit Bank und Skills) · Betrieb (Verträge, Bahn, Industrie, Bau) · Statistik · Menü.

### Aufträge

- Ablauf: Depot → Abholung → Laden → Lieferung → Entladen → Rückfahrt zum Depot.
- Vergütung: **Grundbetrag 25 € + Menge × km × Satz**, bei Express × 1,5, dazu Ruf und Skill „Verhandlung“. Davon gehen Fahrzeugkosten und Fahrerlohn pro km ab (ganze Fahrt inkl. Leerfahrten).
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

Kauf immer mit Fahrer (Einstellung 500 €, Lohn 0,12 €/km). Aufbau tauschen im Depot: 400 €. Tempo 100 % = 40 km pro echter Minute; normale Fahrten dauern 3–15 Minuten, lange Strecken bis etwa 30.

### Depots

- Ausbau: Stufe 2 für 4.000 €, Stufe 3 für 10.000 €, Stufe 4 für 22.000 €. Plätze: 2 / 4 / 7 / 12 Fahrzeuge.
- Neues Depot: 6.000 €, in einem neuen Land zusätzlich 9.000 € Lizenz.
- Lager (ab Logistiker): 8.000 €, 8.000 €, 12.000 € für je 3 Plätze. Aufträge im Lager fahren automatisch los, sobald ein passendes Fahrzeug frei wird. Die Frist läuft ab dem Einplanen.

### Fahrer, Verschleiß und Wartung

- Jedes Fahrzeug hat einen Fahrer (Name in der Flotte). Lohn 0,12 € pro gefahrenem km, steht bei jeder Fahrt in den Kosten.
- Zustand sinkt um 0,025 % pro km (Sattelzug-Fahrt über 700 km ≈ −17 %). Ab unter 50 % wird das Fahrzeug langsamer, bei 0 % fährt es nur noch mit 70 % Tempo. Es bleibt nie liegen.
- Wartung in der Flotte (Fahrzeug im Depot): Kosten je fehlendem % = 0,15 % des Kaufpreises (Transporter bei 50 %: 113 €, Sattelzug bei 50 %: 1.950 €), Dauer 0,08 Min. je % (50 % → 4 Min.). Danach 100 %.
- Alte Spielstände: alle Fahrzeuge bekommen einen Fahrer und 100 % Zustand.

### Ereignisse

Höchstens 2 gleichzeitig, alle 10–25 Minuten ein neues. Sie gelten **nur für neue Fahrten**: Wer losfährt, während ein Ereignis läuft, braucht länger – die Frist verlängert sich um genau diese Zeit. Laufende Fahrten bleiben unberührt.

| Ereignis | Wo | Wirkung | Dauer |
|---|---|---|---|
| 🚧 Stau | ein Land (meist eins mit deinen Depots) | Fahrten durch das Land 25 % langsamer | 15–35 Min. |
| ❄️ Wintereinbruch | Erzgau, Schwarzhöhe oder Alpengau | 40 % langsamer | 25–60 Min. |
| 🪧 Hafenstreik | Kalmhafen, Sundhaven, Salzwiek oder Bodenhafen | keine neuen Aufträge von/nach dort | 20–45 Min. |
| 🎪 Messe | eine Großstadt | Aufträge von/nach dort +30 %, häufiger | 30–60 Min. |

### Industrie (ab Industrieller, Level 12)

- Rohstoffbetriebe (je 30.000 €): Kieswerk → Kies, Getreidehof → Getreide, Forstbetrieb → Rundholz, Milchhof → Milch.
- Werke (je 50.000 €): Betonwerk (Kies → Beton), Mühle (Getreide → Mehl), Sägewerk (Rundholz → Schnittholz), Molkerei (Milch → Käse). 1 Einheit Rohstoff = 1 Einheit Produkt.
- Leistung je Stufe 40 / 70 / 100 Einheiten pro Stunde, Lager 100 / 180 / 280. Ausbau 25.000 € und 45.000 €. Betriebe produzieren auch offline weiter, bis das Lager voll ist.
- Transport mit eigenen Fahrzeugen: Industrie → Betrieb → „Abholen“ → Ziel (eigenes Werk oder Großmarkt) → Fahrzeug. Kies, Getreide, Rundholz und Beton brauchen einen Kipper, Milch einen Tank, Mehl und Schnittholz einen Koffer, Käse einen Kühlkoffer.
- Großmärkte: alle Großstädte (Kalmhafen, Haldenburg, Rainstadt, Kronstedt, Tannstadt, Alpenmünde). Bezahlt wird der Preis bei Ankunft.
- Grundpreise: Kies 40, Getreide 42, Rundholz 45, Milch 48, Beton 240, Mehl 250, Schnittholz 260, Käse 280 € je t bzw. Palette. Sie schwanken um ±25 % in einem 6-Stunden-Takt, jede Ware etwas versetzt. Die Industrie-Seite zeigt den Preis jetzt und in 30 Minuten.
- Eine Kette auf Stufe 1 bringt rund 40 × 240 € ≈ 9.600 € Umsatz pro Stunde (vor Transportkosten), die 80.000 € Bau sind also nach gut 10 Stunden wieder drin.

### Statistik (eigener Reiter)

- **Übersicht:** Kennzahlen; Gewinn und Pünktlichkeit als Balken, umschaltbar 14 Tage / 8 Wochen / 6 Monate; Rekorde (bester Tag, längste Fahrt, größter Auftrag, pünktlich in Folge); Heatmap der meistgefahrenen Strecken auf der Karte (an/aus); profitabelste Strecken; alle Werte als Tabelle.
- **Fahrzeuge:** Rangliste nach Gewinn pro Stunde seit Kauf, mit Fahrten, km, Fahrer-Stufe und Zustand.
- **Kosten:** gestapelte Balken je Woche (Fahrzeug, Lohn, Wartung, Bahn), Anteile dieser Woche, alle Wochen als Tabelle.
- **Industrie:** erzeugt / verkauft / Erlös je Betrieb; Großmarkt-Preiskurve ±12 Stunden je Ware.
- **Ruf:** Verlauf der letzten 150 Lieferungen, Verspätungen rot markiert.
- **Rangliste:** du gegen die Konkurrenz, zuletzt übernommene Aufträge.
- **Erfolge:** Tagesaufgaben und alle Erfolge.
- Gespeichert: 30 Tage, 26 Wochen, 12 Monate, 80 Strecken. Wochen- und Monatswerte, Kosten, Fahrzeug-Statistik, Heatmap und Ruf-Verlauf beginnen mit Version 0.4.0.

### Benachrichtigungen

Menü → 🔔 Benachrichtigungen. Gemeldet werden abgeschlossene Lieferungen und Fahrzeuge, die wieder im Depot sind. **Nur solange die App offen oder im Hintergrund ist** (geprüft wird alle 30 Sekunden, Android drosselt das im Hintergrund teils auf einmal pro Minute und friert die App nach einer Weile ein). Ist die App ganz geschlossen, kommt nichts – dafür bräuchte es einen eigenen Push-Server.

### Fahrer-Erfahrung

Fahrer steigen mit gefahrenen km auf: ★1 ab 0, ★2 ab 1.000, ★3 ab 3.000, ★4 ab 7.000, ★5 ab 15.000 km. Je Stufe +3 % Tempo, −5 % Lade- und Entladezeit, +15 % Lohn.

### Güterbahn (ab Level 10)

- Linien zwischen zwei Großstädten (mind. 150 km), Kosten 40.000 € + 60 € je Schienen-km.
- Züge fahren alle 20 Minuten mit 100 Einheiten, doppelt so schnell wie Lkw. Gebühr 0,04 € je Einheit und Schienen-km.
- Kombiverkehr: Liegt der Start höchstens 150 km vom einen Bahnhof und das Ziel höchstens 150 km vom anderen entfernt (und ist der Umweg kürzer als die Direktfahrt), zeigt der Auftrag 🚆. Ein Lkw bringt die Ladung zum Bahnhof, der Zug fährt, am Zielbahnhof holt das nächste freie passende Fahrzeug automatisch ab (bei Gleichstand das aus dem nächstgelegenen Depot). Bezahlt wird bei Ankunft beim Kunden.
- Die Auftragsansicht schätzt die Ankunft vorher und zeigt, ob es pünktlich wird.

### Bauprojekte (ab Bauunternehmer, Level 16)

- Zwei Ausschreibungen, neue jede Stunde; höchstens 2 Projekte gleichzeitig.
- Typen: Neubau Klinikum, Wohnquartier, Stadion-Ausbau, Markthalle, Hafenkai, Großbäckerei – jeweils 2–3 Waren in Mengen von 80–400.
- Zeit: 12–24 Stunden ab Annahme. Lohn: Warenwert × 1,6, dazu 400 XP und +5 Ruf.
- Liefern aus eigenen Betrieben (Industrie → Abholen → Ziel Bauprojekt) oder den Rest am Markt zukaufen (Marktpreis +25 %).
- Nicht rechtzeitig fertig: Ruf −10, gelieferte Waren sind verloren.

### Konkurrenz

Drei erfundene Speditionen (Nordlicht Fracht, Kessler & Söhne, Ostwind Logistik). Sie übernehmen nur Angebote, die du verfallen lässt (2 Minuten vorher steht „Konkurrenz wartet“ am Auftrag), und wachsen zusätzlich langsam mit deinem Level. Rangliste nach Umsatz unter Statistik.

### Bank

Unter Depots. Kreditrahmen 20.000 € + 10.000 € je Level, Beträge 10.000 / 25.000 / 50.000 / 100.000 €. Zinsen 0,2 % pro Stunde (auch offline), aber insgesamt höchstens 30 % des Kredits. Tilgen in 10.000-€-Schritten oder komplett.

### Tagesaufgaben und Erfolge

- 3 Tagesaufgaben pro Kalendertag (z. B. Aufträge liefern, Express, ein bestimmtes Land, km fahren, pünktlich in Folge, Großmarkt-Verkauf). Belohnung 400 € + 150 € je Level und XP.
- 21 Erfolge mit Geldbonus (Lieferungen, Express, Pünktlichkeit, Fuhrpark, Depots, Lizenzen, Stufen, Betriebe, Bauprojekt, Bahn, Kredit, Meisterfahrer, Platz 1, Millionär).

### Nachfrage

Jedes Land hat eine Nachfrage von 80–130 % (Start 110 %). Jede Lieferung in ein Land senkt sie um 3 Punkte, sie erholt sich mit 5 Punkten pro Stunde (über 110 % langsamer). Die Vergütung neuer Aufträge wird damit multipliziert, und Länder mit hoher Nachfrage werden häufiger Ziel. Ein angenommenes Bauprojekt hebt die Nachfrage im Land um 10 Punkte.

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
- PC: `1`–`5` Reiter (Aufträge, Flotte, Depots, Betrieb, Statistik) · `M` Menü · `Esc` schließen.

## Speichern

- Lokal in `localStorage` unter `kursfracht_save`, **Format-Version 3** (Stände aus Format 1 und 2 werden automatisch übernommen). Automatisch nach jeder Aktion, jeder Lieferung und alle 15 Sekunden.
- Beim Öffnen wird die Zeit seit dem letzten Besuch Ereignis für Ereignis nachgerechnet (Lieferungen, Fahrpläne, Lager). Danach zeigt ein Fenster, was in der Zwischenzeit passiert ist.
- Ein Stand aus einer neueren Version oder ein beschädigter Stand wird nicht überschrieben.

## Cloud-Sync

- Firebase-Projekt `buehne-6fb88` (gleiche Konten wie Applaus, Wall & Fachwerk, Horizont City, Kickoff), Sammlung `kursfracht`, ein Dokument je Konto. Einrichtung der Firestore-Regeln: Projekt-Doc „Firebase / Cloud-Sync“, Teil 5.
- Menü → **☁️ Cloud-Sync** → Anmelden, Konto anlegen oder Passwort vergessen.
- Abgleich beim Anmelden, beim Start, 4 Sekunden nach jeder Aktion, alle 2 Minuten, beim Verlassen und Zurückkehren und über **Jetzt abgleichen**.
- Es gewinnt der Stand, auf dem zuletzt **gespielt** wurde (Aktion wie Losschicken, Kaufen, Ausbauen). Reines Weiterlaufen der Zeit zählt nicht. Danach wird die Zeit bis jetzt nachgerechnet.
- Wurde seit dem letzten Abgleich auf **beiden** Geräten gespielt, fragt das Spiel, welcher Stand bleiben soll (Level, Geld, Fahrzeuge, Depots, zuletzt gespielt).
- Ein ersetzter lokaler Stand bleibt als Sicherung unter `kursfracht_cloudbak` im Browser.
- Stände aus der Cloud werden vor dem Übernehmen geprüft (Format, Städte, Fahrzeuge, Aufträge); ungültige werden ignoriert.
- Spielstand zurücksetzen löscht nur das Gerät; der Cloud-Stand wird beim nächsten Abgleich wieder geholt.
- Die Firebase-Bibliothek wird von `gstatic.com` geladen, aber erst wenn jemand die Cloud nutzt. Im Claude-Artefakt bzw. als lokale Datei geht der Sync nicht, nur in der GitHub-Version.

## Aufbau des Scripts

1. `CONFIG` – alle Balancing-Werte, Ladungen, Fahrzeuge, Depots, Stufen, Skills, Verträge; dazu `WORLD` (Umriss, Länder, Städte, Flüsse, Seen) und Firmennamen
2. Spielzustand – Straßennetz (Spannbaum + nächste Nachbarn), kürzeste Wege, Länder-Raster, Firmen
3. Logik – Aufträge und Verträge erzeugen, Fahrten planen, Ereignisse in zeitlicher Reihenfolge abarbeiten (auch offline)
4. Darstellung – Karte, Länder, Gebirge, Fahrzeuge, HUD, Reiter
5. Eingabe – Touch, Maus, Tastatur
6. Speichern, Laden, Nachrechnen, Cloud-Sync
7. Start und Spielschleife

Debug-Modus: Spiel mit `?debug=1` öffnen (oder in `CONFIG` `DEBUG: true`) → FPS-Anzeige und im Menü +10.000 €, +1 Level, +10 Minuten Zeit.

## Getestet

Im Headless-Chrome (Handygröße): lädt ohne Fehler, Depot gründen, Auftrag annehmen und liefern, Speichern und Neuladen. 8 Stunden Offline-Zeit mit 3 Rahmenverträgen nachgerechnet: alle Touren pünktlich, Verträge sauber beendet. Langzeit-Balancing noch nicht geprüft. Cloud-Sync (0.2.0) mit nachgebautem Firebase getestet: Hochladen, Übernehmen auf neuem Gerät, Auswahl bei zwei Ständen, ungültiger Cloud-Stand wird ignoriert. Mit dem echten Firebase noch nicht getestet. 0.3.0: Übernahme eines 0.2-Spielstands, Industrie-Kette (Kieswerk → Betonwerk → Großmarkt), Verschleiß und Wartung, Ereignisse (40 Fahrten unter Wintereinbruch: keine zu spät), Statistik und Hintergrund-Prüfung im Headless-Chrome getestet. Systembenachrichtigungen, Installation und Offline-Betrieb gehen nur über https und sind auf dem Handy noch nicht getestet. 0.4.0: Übernahme eines 0.3-Spielstands, Kombifahrt über die Bahnlinie Kronstedt–Alpenmünde (pünktlich), Bauprojekt mit Zukauf, Kredit mit Zinsdeckel (200 Std. → genau 30 %), Konkurrenz-Übernahmen, Erfolge, Tagesaufgaben, alle Statistik-Seiten und Cloud-Prüfung des neuen Formats im Headless-Chrome getestet.

## Update hochladen

1. In `index.html` `CONFIG.VERSION` erhöhen und das Änderungsprotokoll oben ergänzen.
2. Ändert sich das Speicherformat: `SAVE_VERSION` erhöhen und in `migrate()` eine Übernahme einbauen.
3. In `sw.js` den Cache-Namen hochzählen (aktuell `kursfracht-v2`).
4. Geänderte Dateien in den Ordner `fracht/` des Repos legen und pushen:

```
git add fracht
git commit -m "Feat: Kurs & Fracht 0.4.0"
git push
```

## Versionen

- **0.4.0** (14.12.2026): Stufe 5 mit Bauprojekten, Güterbahn mit Kombiverkehr, Konkurrenz mit Rangliste, Bank, Fahrer-Erfahrung, Tagesaufgaben und Erfolge, Nachfrage je Land, Statistik als eigener Reiter mit sieben Seiten und Heatmap, neuer Reiter „Betrieb“, Spielstand-Format 3.
- **0.3.0** (14.12.2026): installierbar, Benachrichtigungen, Stufe 4 Industrieller mit Betrieben, Werken und Großmärkten, Fahrer mit Lohn, Verschleiß und Wartung, Ereignisse, Statistik-Seite, Spielstand-Format 2.
- **0.2.0** (14.12.2026): Cloud-Sync über Firebase mit Auswahl bei zwei verschiedenen Ständen. Fix: „Willkommen zurück“-Fenster wurde beim Start vom Hauptmenü verdeckt.
- **0.1.0** (13.12.2026): erste Version mit Bund Lindmark (12 Länder, 50 Städte), Stufen Disponent, Spediteur und Logistiker, Echtzeit mit Offline-Fortschritt, Rahmenverträge, Lager, Skills, Ton, Debug-Modus.
