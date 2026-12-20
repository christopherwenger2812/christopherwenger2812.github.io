# Kurs & Fracht 4.1

Logistik-Wirtschaftsspiel in **Deutschland** (16 Länder, 100 echte Städte; Firmen und Konkurrenz sind erfunden). Du baust ein Transportnetz für eine Wirtschaft mit echtem Bedarf und kämpfst mit drei Konkurrenten um Kunden. Die Zeit läuft in Echtzeit weiter, auch wenn das Spiel geschlossen ist.

- Version: **4.1.4** (steht im Hauptmenü)
- Eine Datei, Vanilla JavaScript, Canvas-Karte, mobile-first (Hoch- und Querformat)
- 4.0 ist ein Neustart: ältere Stände bleiben im Browser liegen (`kursfracht_save` für 0.x, `kursfracht2_save` für 2.0, `kursfracht3_save` für 3.x)

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | Das ganze Spiel (HTML, CSS, JavaScript). Änderungsprotokoll als Kommentar ganz oben |
| `sw.js` | Offline-Speicher (Service Worker, network-first, Cache `kursfracht-v20`) und Klick auf Benachrichtigungen |
| `manifest.webmanifest` | App-Name, Symbol, beide Ausrichtungen |
| `icon-192.png`, `icon-512.png` | App-Symbole (auch für die Kachel auf der Startseite) |

## Die Welt

Deutschland mit 16 Bundesländern und 100 Städten an ihrer echten Lage (Umriss, Rhein, Elbe, Donau, Main, Weser, Oder, Alpen und Mittelgebirge vereinfacht). Straßennetz nach dem echten Autobahnnetz (vereinfacht: A1–A96 mit Nummern auf der Karte, km = Luftlinie × 1,12) plus Landstraßen für Orte abseits (× 1,35). Entfernungen in km (Hamburg–München ≈ 720 km). Jede Stadt hat 1–5 Betriebe nach der echten Branche der Region (244 insgesamt), z. B. Ruhrgebiet Kohle und Stahl, Erzhäfen Hamburg, Bremerhaven und Wesel (Duisburg), Ölterminals Wilhelmshaven und Rostock, Ölfelder im Emsland und an der Westküste, Autowerke in Wolfsburg, Bremen, Köln, Stuttgart, München, Ingolstadt, Leipzig, Zwickau, Chemie in Mannheim, Düsseldorf, Frankfurt, Halle, Wittenberg, Passau, Milch in Bayern und im Norden, Exporthäfen Hamburg, Bremerhaven, Emden, Rostock. Die Betriebsnamen sind erfunden.

**Produktion und Bedarf (4.0):** Je Ware liegt der Bedarf aller Abnehmer bei 104–165 % der Produktion, fast jeder Erzeuger hat einen Abnehmer in höchstens ~160 km (Ausnahmen: Erzhäfen und Ölterminals, bis ~225 km). Kein Betrieb kauft eine Ware, die in seiner eigenen Stadt hergestellt wird.

| Kette | Erzeuger | Werk | Abnehmer |
|---|---|---|---|
| Getreide → Mehl | 🌾 Getreidehof | 🌀 Mühle | 🛒 Supermarkt (halbe Menge), 🥫 Lebensmittelwerk; Getreide auch 🚢 Exporthafen |
| Mehl + Gemüse → Lebensmittel | 🥕 Gemüsehof | 🥫 Lebensmittelwerk | 🛒 Supermarkt |
| Milch → Käse | 🐄 Milchhof | 🧀 Molkerei | 🛒 Supermarkt |
| Rundholz → Möbel | 🌲 Forstbetrieb | 🪑 Möbelwerk | 🛋️ Möbelhaus, 🚢 Exporthafen; Holz auch 🧱 Baustoffhandel |
| Erz + Kohle → Stahl | ⛏️ Erzgrube, ⚓ Erzhafen, ⛏️ Kohlezeche, ⚓ Kohlehafen | 🏭 Stahlwerk | 🧱 Baustoffhandel, 🚗 Autowerk |
| Kohle | Zeche, Kohlehafen | – | 🏭 Kohlekraftwerk |
| Rohöl → Kraftstoff / Kunststoff | ⚓ Ölterminal, 🛢️ Ölfeld | ⚗️ Raffinerie, 🧪 Chemiewerk | ⛽ Tankstelle; 🧱 Baustoffhandel, 🚗 Autowerk |
| Stahl + Kunststoff → Autos | – | 🚗 Autowerk (3 Stahl + 2 Kunststoff je Auto) | 🏬 Autohaus, 🚢 Exporthafen |

- Erzeuger füllen ihr Lager (max. 24 Spielstunden Produktion). Werke brauchen alle Eingänge und haben dazu 35 % Grundbezug von außerhalb. Abnehmer verbrauchen laufend.
- **Erlös = Menge × km × Frachtsatz × Nachfrage** des Empfängers. Nachfrage = 1,5 − 0,8 × Füllstand (zwischen ×0,6 und ×1,5). Ein Empfänger nimmt höchstens das Doppelte seines Zielbestands an.
- Gut bediente Betriebe wachsen je Spieltag um 10 % (bis ×2).

### Betriebe beeinflussen (Stadtfenster)
- **Ausbau finanzieren:** +25 % Leistung je Stufe (max. 3), 25.000 € × Stufe. Hilft auch der Konkurrenz, wenn sie dort lädt.
- **Exklusivvertrag** (Erzeuger und Werke): 3 Spieltage lang lädt nur deine Spedition dort, 12.000 €; verlängerbar.
- **Kaufen** (Erzeuger und Werke): Preis = 60 × Warenwert einer Spielstunde Produktion. Du bekommst 25 % vom Warenwert der Produktion (Finanzposten „Eigene Betriebe“). Verkauf für 70 %. Zählt zum Firmenwert.

## Zeit und Schichten

- Spieluhr: **1 Spieltag = 3 echte Stunden**. Drei Schichten zu je 1 echten Stunde: Früh 6–14, Spät 14–22, Nacht 22–6 (Nacht +25 % Lohn, 10 % schneller).
- Ein Fahrzeug fährt nur, wenn für die laufende Schicht ein Fahrer eingeteilt ist. Geht eine Fahrt über das Schichtende und die nächste Schicht ist leer, gibt es Überstunden (×1,5).
- Offline wird alles Ereignis für Ereignis nachgerechnet (höchstens 4 Tage).

## Spielablauf

- **Start:** Tempo wählen (Schnell: 40.000 €, Kosten 90 %, Ziele 50 % · Lang: 25.000 €), dann erstes Depot kostenlos gründen – mit Transporter und Fahrer.
- **Linien (Reiter Linien):** Stopps nacheinander auf der Karte antippen, „Fertig“. Fahrzeuge fahren die Stopps im Kreis: entladen, was dort gebraucht wird (nie am Ladeort), laden, was ein späterer Stopp braucht. Der Aufbau muss passen. **Regeln je Stopp und Ware:** laden aus / 25 / 50 / 75 % / bis voll (Anteil der Ladefläche), entladen ja / nein. Abfahrt am Ladestopp „sofort“, „ab 50 %“ oder „voll“ (wartet höchstens 60 Min.).
- **Was passt? (Flotte):** Tabelle Fahrzeugtyp × Aufbau mit Ladung, Aufbau → Waren, Waren-Symbole an jedem Fahrzeug und beim Kauf, Warenfilter in der Fahrzeugliste.
- **Eilaufträge (Reiter Aufträge):** wenige, feste Bezahlung, knappe Frist, Fahrzeug selbst wählen. Zu spät: 30 % und Ruf −5 beim Empfänger.
- **Disponent (Depots, ab Ziel 1):** schickt freie Fahrzeuge im Depot auf lohnende Einzeltouren (mind. 12 % über den Kosten).
- **Ausschreibungen (ab Ziel 2):** Betriebe suchen Lieferanten für X Einheiten pro Spieltag über 3–6 Tage. Gebot 85–120 % des Richtwerts; gewertet wird Preis × (1 + (50 − Ruf beim Kunden)/150). Bis 125 % der Tagesmenge zum Vertragspreis. Unter 90 % am Tagesende: Strafe 50 % der Fehlmenge, Ruf −8; sonst Ruf +4. Ohne Fehltag Bonus am Ende.
- **Konkurrenz:** Nordlicht Fracht (Hamburg), Kessler & Söhne (Dortmund), Ostwind Logistik (Leipzig). Sie fahren 7,5-Tonner bzw. für Autos Sattelzüge, laden nicht bei deinen Exklusivbetrieben und rechnen mit denselben Formeln (Relationen mit Fahrzeugzahl, 85 % Effizienz, pauschal 20 % Rückladungen, höchstens 2 Relationen je Ware), kaufen höchstens 2 Fahrzeuge je Spieltag (nicht, wenn sie 50 % über dem Schnitt der anderen liegen), eröffnen Depots, bieten bei Ausschreibungen und verkaufen im Minus. Auf der Karte unter Firma → Markt einblendbar.
- **Marktanteile:** Anteil an den Frachterlösen je Land über 2 Spieltage. Marktführer = größter Anteil und mind. 20.000 €.
- **Bericht:** alle 2 Spieltage (Umsatz, Kosten, Marge, Firmenwert, Platz, Marktführung).
- **Firmenwert:** Geld + Restwert von Fahrzeugen, Depots und Gleisen − Kredit. Rangliste unter Firma.
- **Güterbahn (ab Ziel 5):** Gleis zwischen zwei mindestens mittelgroßen Städten (20.000 € + 220 €/km, max. 450 km). Güterzüge fahren auf Linien, deren Stopps alle per Gleis verbunden sind. Lohnt sich für Massengut zu Werken.
- **Ereignisse:** Rekordernte, Streik (Werk steht), Bauboom, Wintereinbruch (−30 % Tempo, nur im Winter).
- **Jahreszeiten:** 1 Jahr = 28 Spieltage (je 7). Frühling: Gemüse +20 %, Getreide −20 %, Baustoffe +30 %. Sommer: Gemüse +40 %, Milch +10 %, Tankstellen +30 %, Baustoffe +20 %. Herbst: Getreide +60 %, Gemüse +20 %, Holz +20 %. Winter: Getreide −50 %, Gemüse −50 %, Baustoffe −40 %, Kraftwerke +40 %, Tankstellen +20 %, Supermärkte +30 %, Möbelhäuser +40 %. Anzeige im Kopf und unter Firma → Markt.
- **Routen und Maut:** Lkw zahlen auf Autobahnen Maut (7,5 t 0,60 €, 18 t 0,90 €, Sattelzug 1,30 € je km; Transporter frei). Landstraßen: km × 1,35 statt × 1,12, 70 % Tempo, keine Maut. Je Linie: Schnell, Günstig oder Automatisch (je Abschnitt das Günstigere, Zeit zählt 2,5 × Leasing + Lohn). Eilaufträge fahren schnell, Disponent und Heimfahrten automatisch.
- **Baustellen und Staus:** alle 12–35 Min. neu, höchstens 4 gleichzeitig, nur auf Autobahnen. 75 % Stau (20–60 Min., Abschnitt 55 % langsamer), 25 % Vollsperrung (40–120 Min., nur noch Landstraße). Gilt für neu beginnende Fahrten.
- **Verkehrskarte (🗺️ unten rechts oder Firma → Markt):** deine Fahrten je Abschnitt (halbieren sich je Spieltag), Konkurrenz (Fahrzeuge je Relation auf der schnellsten Route), Baustellen und Staus.
- **Binnenschiff (ab Ziel 5, wie die Bahn):** 75.000 €, 150 Pal. / 300 t / 280 t / 60 Fzg., 45 % Tempo, 6 €/km, 220 €/Std. Kauf im Stadtfenster einer Hafenstadt, Liegeplatz = Heimathafen. Fährt Linien, deren Stopps alle Häfen sind; Weg über Rhein, Rhein-Herne- und Wesel-Datteln-Kanal, Dortmund-Ems-Kanal, Main, Mosel, Saar, Elbe, Saale, Elbe-Havel-Kanal, Oder-Spree-Kanal, Havel-Oder-Wasserstraße, Mittellandkanal, Elbe-Seitenkanal, Weser, Main-Donau-Kanal, Donau (km = Luftlinie × 1,25).
- **Umschlaglager (Depots):** Stufe 1–3 für 15.000 / 30.000 / 60.000 €, 300 / 800 / 2.000 Einheiten, Miete 40 / 80 / 140 €/Std. Im Linien-Stopp je Ware „ins Lager“ oder „aus dem Lager“. Die Ware behält ihre Herkunft; bezahlt wird bei Lieferung die Strecke ab Herkunft.
- **km-Stand und Gebrauchtmarkt:** Verschleiß je km × (1 + Tacho/15.000), höchstens ×3. Restwert sinkt mit dem Tacho (bis 30 % bei 42.000 km). Täglich 3–5 Gebrauchte (6.000–45.000 km, Zustand 45–90 %, 85 % des Neupreises × Restwertfaktoren), dazu bis zu 2 ausgemusterte Fahrzeuge der Konkurrenz.
- **Preiskampf (Stadtfenster beim Erzeuger):** Rabatt 10 / 20 / 30 % auf deine Fracht ab dort. Solange du dort lädst, verliert die Konkurrenz auf dieser Relation 3 × (dein Rabatt − ihr Rabatt) ihrer Ladung (mind. 10 % bleiben). Mit 70 % Wahrscheinlichkeit kontert sie mit gleichem Rabatt (wenn sie über 20.000 € hat). Ist ihre Relation 2 Tage im Minus, gibt sie auf und meidet den Erzeuger 7 Tage.
- **Linien verwalten:** kompakte Liste (sortierbar nach Gewinn, Problemen, Name) mit Gewinn heute/gestern, Auslastung (geladene ÷ mögliche Ladung bei Abfahrt) und Hinweisen: kein Fahrzeug, Schichten ohne Fahrer, nichts zu transportieren, falscher Aufbau, unter 35 % Auslastung, Verlust gestern, Fahrzeug steht, Wartung/HU bald. In der Linie: Bearbeiten (Name, Farbe, Stopps ↑ ↓ ✕, Stopp auf der Karte hinzufügen), Kopieren (ohne Fahrzeuge), Umdrehen. Fahrzeuge fahren nach einer Änderung zum nächsten noch vorhandenen Stopp weiter, Ladung bleibt, Regeln wandern mit ihrem Stopp.
- **Fahrer:** Schichtplan-Tabelle (Fahrzeuge × Schichten, Lücken rot), „Alle Lücken füllen“ (erst freie Fahrer der Schicht, dann Aushilfen à 600 €), freie Fahrer direkt zuteilen. Erfahrung = gefahrene km: Neuling (0), ★ Fahrer (3.000 km: +3 % Tempo, −5 % Verschleiß, Lohn ×1,1), ★★ Profi (10.000: +6 %, −10 %, ×1,2), ★★★ Meister (25.000: +10 %, −15 %, ×1,35). Täglich 3 Bewerber mit Erfahrung (Einstellung 600 € × 1 / 1,5 / 2,5 / 4), Aushilfe (Neuling) immer verfügbar.
- **Fahrzeuge:** kompakte Liste mit Gewinn heute, Auslastung, Zustand und Warnungen; gruppieren nach Depot, Linie oder Status, sortieren nach Name, Gewinn, Zustand, Auslastung. Mehrfachauswahl: auf Linie setzen, von Linie nehmen, Fahrer-Lücken füllen, HU, Wartungsschwelle, verkaufen (nur freie). Umbenennen (bis 30 Zeichen), Heute/Gestern mit Gewinn, km und Auslastung.
- **Wartung & HU:** Wartung automatisch ab wählbarer Schwelle (30/40/50/70 %, Standard 40 %), je Fahrzeug, je Linie oder für mehrere; „Jetzt warten“ am nächsten Halt. Gibt es eine eigene Werkstatt, wird die automatische Wartung bis 15 % unter die Schwelle aufgeschoben, bis das Fahrzeug an einer Werkstatt ist. Restladung (z. B. nach dem Ende einer Linie) wird zuhause verkauft, wenn ein Betrieb sie nimmt, sonst entsorgt. Werkstatt im Depot: Stufe 1–3 für 20.000/40.000/80.000 €, Wartung 100/85/70 % der Kosten, 4/3/2 Min., Miete 50/90/150 €/Std. Ohne eigene Werkstatt: Fremdwerkstatt 150 %, 8 Min. Hauptuntersuchung alle 14 Spieltage (≈600 €, +3 Min.); Wartung in den 2 Tagen davor erledigt sie mit; Hinweis 2 Tage vorher; überfällig = Fahrverbot bis „HU durchführen“.
- **Eilaufträge:** Abholung höchstens 90 km von einem Depot, bevorzugt Depots mit passendem Fahrzeug.
- **Firma gestalten (Menü):** Name (bis 28 Zeichen), 8 Farben, Form (Kreis, Schild, Raute, Quadrat), 12 Symbole oder ein Kürzel aus bis zu 3 Zeichen. Erscheint im Kopf, in der Rangliste, bei Fahrzeugen und Depots auf der Karte.

## Kampagne (Firma → Ziele)

| # | Ziel | Schaltet frei | Prämie |
|---|---|---|---|
| 1 | Erste Linie: eine Linie mit 10 Lieferungen | Disponent | 8.000 € |
| 2 | Wachstum: 5 Fahrzeuge und ein Spieltag mit Gewinn | Ausschreibungen | 12.000 € |
| 3 | Vertragspartner: eine Ausschreibung gewinnen | 18-Tonner | 15.000 € |
| 4 | Zwei Standbeine: Depots in zwei Ländern | Sattelzug | 20.000 € |
| 5 | Regionalmacht: Marktführer in einem Land | Güterbahn und Binnenschiff | 25.000 € |
| 6 | Schiene & Wasser: ein Güterzug oder Binnenschiff auf einer Linie | – | 30.000 € |
| 7 | Marktführer in 3 Ländern (Lang: 5) | – | 40.000 € |
| 8 | Großspedition: Firmenwert 400.000 € (Lang: 800.000 €) | – | 60.000 € |
| 9 | Ganz Deutschland: Marktführer in 8 Ländern (Lang: 12) | Endlos-Modus | 150.000 € |

Nach Ziel 9 geht es endlos weiter, gemessen an der Rangliste.

## Kosten (je echter Stunde bzw. km)

| Fahrzeug | Preis | Ladung (Koffer/Kühl/Kipper/Tank/Autotransporter) | Diesel + Maut (Autobahn) | Leasing | Depot-Stufe | ab Ziel |
|---|---|---|---|---|---|---|
| Transporter | 3.000 € | 10 / 8 / – / – / – | 1,05 + 0 €/km | 28 €/Std. | 1 | Start |
| 7,5-Tonner | 8.000 € | 14 / 12 / 15 / 12 / – | 1,64 + 0,60 €/km | 63 €/Std. | 1 | Start |
| 18-Tonner | 16.000 € | 22 / 20 / 20 / 20 / 5 | 1,70 + 0,90 €/km | 112 €/Std. | 2 | 3 |
| Sattelzug | 28.000 € | 33 / 30 / 30 / 30 / 9 | 1,90 + 1,30 €/km | 182 €/Std. | 3 | 4 |
| Güterzug | 60.000 € | 120 / 100 / 140 / 120 / 40 | 9,80 €/km | 315 €/Std. | – | 5 |
| Binnenschiff | 75.000 € | 150 / – / 300 / 280 / 60 | 6,00 €/km | 220 €/Std. | – | 5 |

- Fahrer 200 €/Std. während der eigenen Schicht (auch im Stand), Einstellung 600 €.
- Depot 8.000 € (+ Lizenz 12.000 € in neuem Land), Miete 60/120/200 €/Std. je Stufe, Ausbau 10.000 / 25.000 €, Stellplätze 4/8/14.
- Disponent 2.000 € + 130 €/Std. Wartung unterwegs, sobald der Zustand unter 40 % fällt.
- Kredit bis 50.000 € + 50 % des Firmenwerts, 0,15 % Zinsen pro Std. Im Minus 1 % pro Std.
- Alle Balancing-Werte stehen in `CONFIG`.

## Bedienung

Reiter: 📋 Aufträge · 🛣️ Linien · 🚚 Flotte (Fahrzeuge, Fahrer je Schicht, Kauf neu/gebraucht) · 🏭 Depots (Lager, Disponent, Bahn, Schiff, Bank) · 📊 Firma (Ziele, Finanzen, Markt, Rangliste, Berichte, Waren) · ☰ Menü. Stadt antippen zeigt Betriebe mit Lager, Bedarf und Preis. Kontostand antippen → Finanzen, Kreis mit Zielnummer → Ziele. Tastatur: 1–5 Reiter, M Menü, Esc schließen. Ab etwas Zoom zeigt die Karte die Betriebe als Symbole.

## Speichern, Export, Cloud

- Lokal unter `kursfracht4_save`, **Format 2** (Format 1 aus 4.0 wird beim Laden umgestellt) (Kennung `game: 'kf4'`), automatisch alle 15 Sekunden, nach Lieferungen und Aktionen. Ein beschädigter oder neuerer Stand wird nicht überschrieben.
- Menü → Spielstand exportieren/importieren (Datei oder Text). Vor dem Import bleibt der alte Stand unter `kursfracht4_importbak`. Stände aus 0.x, 2.0 und 3.x werden abgelehnt.
- Cloud-Sync wie bisher (Firebase `buehne-6fb88`, Sammlung `kursfracht`, keine Regeländerung nötig). Ein älterer Stand (0.x, 2.0, 3.x) in der Cloud wird als „kein Stand“ erkannt und beim ersten Abgleich **überschrieben**. Sicherung bei Übernahme: `kursfracht4_cloudbak`.

## Aufbau des Scripts

1. **CONFIG** – Zeit, Waren, Betriebe, Fahrzeuge, Kosten, Ausschreibungen, Konkurrenz, Bank, Bahn, Kampagnenziele, Ereignisse, Finanzposten
2. **Spielzustand** – `newState()`, Spieluhr/Schichten, Zugriff, Betriebe je Stadt aus `WORLD.cities` (`buildBusinesses`), Welt und Karte
3. **Logik** – Finanzen (`book`), Betriebe, Fahrer/Schichten, Fahrzeuge (Abschnitte fahren/arbeiten/warten/Wartung), Lieferung, Linien, Eilaufträge und Disponent, Depots/Bahn/Bank, Ruf, Ausschreibungen, Konkurrenz, Marktanteile, Kampagne, Ereignisse, Simulation (`nextEvent` → `ecoStep` jede Minute, Fahrzeugabschnitte, Zuschlag; `dayEnd`, `makeReport`; `tickWorld` als einzige Stelle); ab 4.0 Routen (`roadRoute`, `waterRoute`, `routeFor`), Baustellen, Verkehr, Schiff, Umschlaglager, Jahreszeiten, Gebrauchtmarkt, Preiskampf, Firmenauftritt
4. **Darstellung** – Karte (Linien, Gleise, Konkurrenz, Betriebe, Fahrzeuge), HUD, Ansichten je Reiter, Menüs, Ton
5. **Eingabe** – Karte (`PLACE`: Depot, Linienstopps, Gleis), `ACTIONS`
6. **Speichern/Laden/Cloud** – `migrate`, `validateState` (`validCore`, `validFleet`, `validMarket`, `validNew`), Export/Import, Cloud
7. **Start** – Rückkehr, Benachrichtigungen, Spielschleife

Debug: `?debug=1` → FPS-Anzeige, im Menü +50.000 €, Ziel erfüllen, +30 Minuten.

## Getestet (Headless-Chrome, Handygröße)

- 4.0: Datei lädt ohne Fehler. Produktion/Bedarf per Skript geprüft (Verhältnis je Ware, Entfernungen, keine Werke mit Eingang aus der eigenen Stadt). Routen: Hamburg–München schnell 718 km (alles Autobahn), günstig 864 km ohne Maut; Automatisch wählt bei Sattelzügen die Autobahn, weicht Sperrungen aus. Maut und Diesel getrennt gebucht. Baustellen entstehen und laufen ab. Umschlaglager: Kohle Dortmund → Lager Essen → Köln, bezahlt ab Dortmund. Binnenschiff Köln–Mannheim fährt. Gebrauchtkauf, Preiskampf (Konkurrenz gibt auf, 7 Tage Sperre), Firmenname mit Sonderzeichen wird bereinigt, Speichern und Neuladen, Export/Import. Bot-Spiel ab Hannover über 36 echte Stunden: Margen 31–37 % ab Tag 8, Konkurrenz nach 13 Spieltagen 180.000–330.000 €.

- 3.0: Karte lädt ohne Fehler, alle 85 Städte erreichbar, jede Ware hat Erzeuger und Abnehmer. Erstes Depot per Tippen, Linie Essen–Dortmund–Köln mit Regel „Kohle 50 %“ (Fahrzeug lädt 6 statt 12 t), alle Linien-, Flotten- („Was passt?“, Warenfilter) und Stadtansichten. Betrieb ausbauen, Exklusivvertrag (Konkurrenz lädt dort nicht) und kaufen (Einnahmen fließen), Speichern und Neuladen.
- Bot-Spiel über 36 echte Stunden ab Hannover und München: Margen meist 10–45 %. 3.0.1: alle drei Konkurrenten wachsen (nach 12 Spieltagen etwa 100.000–350.000 € Firmenwert, 15–26 Fahrzeuge), keiner bleibt mehr bei 1–2 Fahrzeugen hängen.
- Aus 2.0 weiter gültig: Schichten, Eilaufträge, Ausschreibungen, Bahn, Offline-Nachrechnung, Export/Import.
- **Nicht getestet:** echtes Handy, echtes Firebase, Kampagne bis Ziel 9.

## Update hochladen

1. `CONFIG.VERSION` erhöhen, Änderungsprotokoll oben ergänzen.
2. Ändert sich das Speicherformat: `SAVE_VERSION` erhöhen und in `migrate()` eine Stufe einbauen.
3. In `sw.js` den Cache-Namen hochzählen.
4. Ordner `fracht/` (und bei Bedarf die Start-`index.html`) ins Repo legen und pushen:

```
git add index.html fracht
git commit -m "Feat: Kurs & Fracht 4.0"
git push
```

## Versionen

- **4.1.4** (19.12.2026): Restladung, die keine Station der Linie abnimmt, wird am nächsten Stopp entsorgt.
- **4.1.3** (19.12.2026): 7,5-Tonner Kipper 15 t statt 12 t.
- **4.1.2** (18.12.2026): Restladung zuhause verkaufen bzw. entsorgen; Wartung bis zur eigenen Werkstatt aufschieben (bis 15 % unter Schwelle).
- **4.1.1** (18.12.2026): Fix doppelte Wartung, Eilaufträge nur mit freier Ladefläche.
- **4.1.0** (18.12.2026): Linien-, Fahrer- und Fahrzeugverwaltung, Fahrer-Erfahrung und Bewerber, Wartung mit Werkstatt und HU, Eilaufträge nah am Depot. Format 2 mit Migration.

- **4.0.1** (18.12.2026): Fix Neu/Gebraucht im Kaufen-Fenster, Gebrauchte nach Aufbau gefiltert.
- **4.0.0** (18.12.2026): Produktion und Bedarf neu verteilt, Maut und Routenwahl, Baustellen/Staus, Verkehrskarte, Binnenschiff, Umschlaglager, Jahreszeiten, km-Stand und Gebrauchtmarkt, Preiskampf, Firmenauftritt. Neustart (`kursfracht4_save`).

- **3.1.0** (18.12.2026): Straßennetz nach dem Autobahnnetz mit Nummernschildern, Landstraßen; 100 Städte (15 neue: Lingen, Uelzen, Hameln, Wittenberg, Neuruppin, Prenzlau, Wesel, Marburg, Bad Hersfeld, Nordhausen, Plauen, Pforzheim, Villingen-Schwenningen, Memmingen, Weiden); Spielstand-Format 2 mit Migration.
- **3.0.1** (17.12.2026): Konkurrenz ausgeglichener (Fix Fahrzeugpreis bei Autos, max. 2 Relationen je Ware, Bremse für Spitzenreiter, Effizienz 85 %).
- **3.0.0** (17.12.2026): Deutschland-Karte (16 Länder, 85 Städte), realistische Betriebe je Region, neue Ketten (Kohle, Chemie, Autos, Lebensmittel, Autotransporter), Lade-/Entladeregeln je Stopp, Fahrzeug-Übersicht und Warenfilter, Betriebe ausbauen/exklusiv/kaufen. Neustart (Speicher `kursfracht3_save`).
- **2.0.0** (15.12.2026): Neues Spiel – Wirtschaft mit Lieferketten, Linien, Disponent, Eilaufträge, Ausschreibungen, Schichten, Fixkosten, Konkurrenz nach denselben Regeln, Marktanteile, Berichte, Kampagne mit Endlos-Modus, Firmenwert-Rangliste, Güterbahn, Tempo-Wahl. Eigener Spielstand (Format 1).
- **0.8.1** (15.12.2026): Börse mit Abschnitt je Depot, keine Verlustaufträge mehr, negatives „netto“ rot.
- **0.8.0** (14.12.2026): Fahrpläne mit mehreren Fahrzeugen, Fahrzeuge im laufenden Fahrplan hinzufügen/abziehen; Format 6.
- **0.7.0** (14.12.2026): Ladungen nur dort, wo eine passende Firma sitzt; Umgebungs-Übersicht; Börsenfilter nach Ladungsart.
- **0.6.0–0.6.2** (14.12.2026): Überarbeitung, Finanzen, Fixes Flotte/Hafenstreik, Großaufträge nach Flotte.
- **0.5.0** (14.12.2026): Fahrer-Management, Großaufträge aufteilen, Export/Import.
- **0.4.0** (14.12.2026): Bauprojekte, Güterbahn, Konkurrenz, Bank, Erfolge, Statistik.
- **0.3.0** (14.12.2026): PWA, Benachrichtigungen, Industrie, Verschleiß, Ereignisse.
- **0.2.0** (14.12.2026): Cloud-Sync.
- **0.1.0** (13.12.2026): erste Version.
