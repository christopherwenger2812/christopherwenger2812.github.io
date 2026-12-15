# Kurs & Fracht 2.0

Logistik-Wirtschaftsspiel im erfundenen Land **Bund Lindmark**. Du baust ein Transportnetz für eine Wirtschaft mit echtem Bedarf und kämpfst mit drei Konkurrenten um Kunden. Die Zeit läuft in Echtzeit weiter, auch wenn das Spiel geschlossen ist.

- Version: **2.0.0** (steht im Hauptmenü)
- Eine Datei, Vanilla JavaScript, Canvas-Karte, mobile-first (Hoch- und Querformat)
- Ersetzt die Versionen 0.1–0.8.1 komplett (Neustart; alter Spielstand bleibt im Browser unter `kursfracht_save` liegen)

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | Das ganze Spiel (HTML, CSS, JavaScript). Änderungsprotokoll als Kommentar ganz oben |
| `sw.js` | Offline-Speicher (Service Worker, network-first, Cache `kursfracht-v10`) und Klick auf Benachrichtigungen |
| `manifest.webmanifest` | App-Name, Symbol, beide Ausrichtungen |
| `icon-192.png`, `icon-512.png` | App-Symbole (auch für die Kachel auf der Startseite) |

## Die Welt

12 Länder, 50 Städte (Vorbild Deutschland), Straßennetz mit kürzesten Wegen. Jede Stadt hat 1–4 feste **Betriebe** (91 insgesamt), passend zum Land:

| Kette | Erzeuger | Werk | Abnehmer |
|---|---|---|---|
| Getreide → Mehl | 🌾 Getreidehof | 🌀 Mühle | 🛒 Supermarkt |
| Rundholz → Möbel | 🌲 Forstbetrieb | 🪑 Möbelwerk | 🛋️ Möbelhaus |
| Erz → Stahl | ⛏️ Erzgrube | 🏭 Stahlwerk | 🧱 Baustoffhandel |
| Milch → Käse | 🐄 Milchhof | 🧀 Molkerei | 🛒 Supermarkt |
| Rohöl → Kraftstoff | 🛢️ Ölfeld | ⚗️ Raffinerie | ⛽ Tankstelle |

- Erzeuger füllen ihr Lager (max. 24 Spielstunden Produktion). Werke verarbeiten, was geliefert wird, dazu 35 % Grundbezug von außerhalb. Abnehmer verbrauchen laufend.
- **Erlös = Menge × km × Frachtsatz × Nachfrage** des Empfängers. Nachfrage = 1,5 − 0,8 × Füllstand (zwischen ×0,6 und ×1,5). Ein Empfänger nimmt höchstens das Doppelte seines Zielbestands an.
- Gut bediente Betriebe wachsen je Spieltag um 10 % (bis ×2).

## Zeit und Schichten

- Spieluhr: **1 Spieltag = 3 echte Stunden**. Drei Schichten zu je 1 echten Stunde: Früh 6–14, Spät 14–22, Nacht 22–6 (Nacht +25 % Lohn, 10 % schneller).
- Ein Fahrzeug fährt nur, wenn für die laufende Schicht ein Fahrer eingeteilt ist. Geht eine Fahrt über das Schichtende und die nächste Schicht ist leer, gibt es Überstunden (×1,5).
- Offline wird alles Ereignis für Ereignis nachgerechnet (höchstens 4 Tage).

## Spielablauf

- **Start:** Tempo wählen (Schnell: 40.000 €, Kosten 90 %, Ziele 50 % · Lang: 25.000 €), dann erstes Depot kostenlos gründen – mit Transporter und Fahrer.
- **Linien (Reiter Linien):** Stopps nacheinander auf der Karte antippen, „Fertig“. Fahrzeuge fahren die Stopps im Kreis: entladen, was dort gebraucht wird (nie am Ladeort), laden, was ein späterer Stopp braucht. Der Aufbau muss passen. Abfahrt am Ladestopp „sofort“, „ab 50 %“ oder „voll“ (wartet höchstens 60 Min.).
- **Eilaufträge (Reiter Aufträge):** wenige, feste Bezahlung, knappe Frist, Fahrzeug selbst wählen. Zu spät: 30 % und Ruf −5 beim Empfänger.
- **Disponent (Depots, ab Ziel 1):** schickt freie Fahrzeuge im Depot auf lohnende Einzeltouren (mind. 12 % über den Kosten).
- **Ausschreibungen (ab Ziel 2):** Betriebe suchen Lieferanten für X Einheiten pro Spieltag über 3–6 Tage. Gebot 85–120 % des Richtwerts; gewertet wird Preis × (1 + (50 − Ruf beim Kunden)/150). Bis 125 % der Tagesmenge zum Vertragspreis. Unter 90 % am Tagesende: Strafe 50 % der Fehlmenge, Ruf −8; sonst Ruf +4. Ohne Fehltag Bonus am Ende.
- **Konkurrenz:** Nordlicht Fracht, Kessler & Söhne, Ostwind Logistik. Sie rechnen mit denselben Formeln (Relationen mit Fahrzeugzahl, 90 % Effizienz, pauschal 20 % Rückladungen), kaufen höchstens 2 Fahrzeuge je Spieltag, eröffnen Depots, bieten bei Ausschreibungen und verkaufen im Minus. Auf der Karte unter Firma → Markt einblendbar.
- **Marktanteile:** Anteil an den Frachterlösen je Land über 2 Spieltage. Marktführer = größter Anteil und mind. 20.000 €.
- **Bericht:** alle 2 Spieltage (Umsatz, Kosten, Marge, Firmenwert, Platz, Marktführung).
- **Firmenwert:** Geld + Restwert von Fahrzeugen, Depots und Gleisen − Kredit. Rangliste unter Firma.
- **Güterbahn (ab Ziel 5):** Gleis zwischen zwei mindestens mittelgroßen Städten (20.000 € + 220 €/km, max. 450 km). Güterzüge fahren auf Linien, deren Stopps alle per Gleis verbunden sind. Lohnt sich für Massengut zu Werken.
- **Ereignisse:** Rekordernte, Streik (Werk steht), Bauboom, Wintereinbruch (−30 % Tempo).

## Kampagne (Firma → Ziele)

| # | Ziel | Schaltet frei | Prämie |
|---|---|---|---|
| 1 | Erste Linie: eine Linie mit 10 Lieferungen | Disponent | 8.000 € |
| 2 | Wachstum: 5 Fahrzeuge und ein Spieltag mit Gewinn | Ausschreibungen | 12.000 € |
| 3 | Vertragspartner: eine Ausschreibung gewinnen | 18-Tonner | 15.000 € |
| 4 | Zwei Standbeine: Depots in zwei Ländern | Sattelzug | 20.000 € |
| 5 | Regionalmacht: Marktführer in einem Land | Güterbahn | 25.000 € |
| 6 | Schienennetz: ein Güterzug auf einer Linie | – | 30.000 € |
| 7 | Marktführer in 3 Ländern (Lang: 4) | – | 40.000 € |
| 8 | Großspedition: Firmenwert 400.000 € (Lang: 800.000 €) | – | 60.000 € |
| 9 | Ganz Lindmark: Marktführer in 6 Ländern (Lang: 9) | Endlos-Modus | 150.000 € |

Nach Ziel 9 geht es endlos weiter, gemessen an der Rangliste.

## Kosten (je echter Stunde bzw. km)

| Fahrzeug | Preis | Ladung (Koffer/Kühl/Kipper/Tank) | Diesel & Maut | Leasing | Depot-Stufe | ab Ziel |
|---|---|---|---|---|---|---|
| Transporter | 3.000 € | 10 / 8 / – / – | 1,05 €/km | 28 €/Std. | 1 | Start |
| 7,5-Tonner | 8.000 € | 14 / 12 / 12 / 12 | 2,24 €/km | 63 €/Std. | 1 | Start |
| 18-Tonner | 16.000 € | 22 / 20 / 20 / 20 | 2,60 €/km | 112 €/Std. | 2 | 3 |
| Sattelzug | 28.000 € | 33 / 30 / 30 / 30 | 3,20 €/km | 182 €/Std. | 3 | 4 |
| Güterzug | 60.000 € | 120 / 100 / 140 / 120 | 9,80 €/km | 315 €/Std. | – | 5 |

- Fahrer 200 €/Std. während der eigenen Schicht (auch im Stand), Einstellung 600 €.
- Depot 8.000 € (+ Lizenz 12.000 € in neuem Land), Miete 60/120/200 €/Std. je Stufe, Ausbau 10.000 / 25.000 €, Stellplätze 4/8/14.
- Disponent 2.000 € + 130 €/Std. Wartung unterwegs, sobald der Zustand unter 40 % fällt.
- Kredit bis 50.000 € + 50 % des Firmenwerts, 0,15 % Zinsen pro Std. Im Minus 1 % pro Std.
- Alle Balancing-Werte stehen in `CONFIG`.

## Bedienung

Reiter: 📋 Aufträge · 🛣️ Linien · 🚚 Flotte (Fahrzeuge, Fahrer je Schicht) · 🏭 Depots (Disponent, Bahn, Bank) · 📊 Firma (Ziele, Finanzen, Markt, Rangliste, Berichte, Waren) · ☰ Menü. Stadt antippen zeigt Betriebe mit Lager, Bedarf und Preis. Kontostand antippen → Finanzen, Kreis mit Zielnummer → Ziele. Tastatur: 1–5 Reiter, M Menü, Esc schließen. Ab etwas Zoom zeigt die Karte die Betriebe als Symbole.

## Speichern, Export, Cloud

- Lokal unter `kursfracht2_save`, **Format 1** (Kennung `game: 'kf2'`), automatisch alle 15 Sekunden, nach Lieferungen und Aktionen. Ein beschädigter oder neuerer Stand wird nicht überschrieben.
- Menü → Spielstand exportieren/importieren (Datei oder Text). Vor dem Import bleibt der alte Stand unter `kursfracht2_importbak`. Stände aus 0.x werden abgelehnt.
- Cloud-Sync wie bisher (Firebase `buehne-6fb88`, Sammlung `kursfracht`, keine Regeländerung nötig). Ein alter 0.x-Stand in der Cloud wird als „kein Stand“ erkannt und beim ersten Abgleich **überschrieben** (so entschieden). Sicherung bei Übernahme: `kursfracht2_cloudbak`.

## Aufbau des Scripts

1. **CONFIG** – Zeit, Waren, Betriebe, Fahrzeuge, Kosten, Ausschreibungen, Konkurrenz, Bank, Bahn, Kampagnenziele, Ereignisse, Finanzposten
2. **Spielzustand** – `newState()`, Spieluhr/Schichten, Zugriff, Betriebe aus Seed (`buildBusinesses`), Welt und Karte
3. **Logik** – Finanzen (`book`), Betriebe, Fahrer/Schichten, Fahrzeuge (Abschnitte fahren/arbeiten/warten/Wartung), Lieferung, Linien, Eilaufträge und Disponent, Depots/Bahn/Bank, Ruf, Ausschreibungen, Konkurrenz, Marktanteile, Kampagne, Ereignisse, Simulation (`nextEvent` → `ecoStep` jede Minute, Fahrzeugabschnitte, Zuschlag; `dayEnd`, `makeReport`; `tickWorld` als einzige Stelle)
4. **Darstellung** – Karte (Linien, Gleise, Konkurrenz, Betriebe, Fahrzeuge), HUD, Ansichten je Reiter, Menüs, Ton
5. **Eingabe** – Karte (`PLACE`: Depot, Linienstopps, Gleis), `ACTIONS`
6. **Speichern/Laden/Cloud** – `migrate`, `validateState` (`validCore`, `validFleet`, `validMarket`), Export/Import, Cloud
7. **Start** – Rückkehr, Benachrichtigungen, Spielschleife

Debug: `?debug=1` → FPS-Anzeige, im Menü +50.000 €, Ziel erfüllen, +30 Minuten.

## Getestet (Headless-Chrome, Handygröße)

- Lädt ohne Konsolenfehler; Neues Spiel → Tempo → erstes Depot → Linie per Tippen auf der Karte → Fahrzeug zuweisen; alle Reiter und Unterseiten, Stadtfenster, Querformat.
- Eilauftrag losschicken, Gebot abgeben, Fahrer je Schicht einstellen, Fahrzeug kaufen, Bericht-Fenster, Rangliste, Waren, Speichern und Neuladen, Export/Import (gültig und ungültig), alter 0.8.1-Stand bleibt unberührt und wird beim Import abgelehnt.
- Güterzug auf Gleislinie, Disponent mit drei Lkw, Ausschreibung gewonnen mit Strafe bei Nichtlieferung, 5 Tage offline in unter 0,5 s nachgerechnet.
- Balancing per Bot über 36–48 echte Stunden (Schnell und Lang, verschiedene Startstädte): Margen meist 10–35 %, Konkurrenz wächst glaubwürdig und bleibt schlagbar, Ziele 1–5 erreichbar.
- **Nicht getestet:** auf dem echten Handy, mit echtem Firebase, Ziele 7–9 bis zum Ende, Benachrichtigungen/Installation (nur über https).

## Update hochladen

1. `CONFIG.VERSION` erhöhen, Änderungsprotokoll oben ergänzen.
2. Ändert sich das Speicherformat: `SAVE_VERSION` erhöhen und in `migrate()` eine Stufe einbauen.
3. In `sw.js` den Cache-Namen hochzählen.
4. Ordner `fracht/` (und bei Bedarf die Start-`index.html`) ins Repo legen und pushen:

```
git add index.html fracht
git commit -m "Feat: Kurs & Fracht 2.0"
git push
```

## Versionen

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
