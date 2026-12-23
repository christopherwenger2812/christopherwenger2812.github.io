# Weitblick Logistik

Logistik-Aufbauspiel in Echtzeit für Handy und PC. Du startest mit einem Transporter, 15.000 € und einem kleinen Depot. Daraus wird ein Logistikkonzern mit Lkw, Bahn, Schiff und Flugzeug quer durch Deutschland.

Version 1.0.0 ersetzt das frühere „Kurs & Fracht“ an derselben Adresse (/fracht/). Alte Spielstände werden nicht übernommen. Sie bleiben aber im Browser liegen (Schlüssel `kursfracht…`).

## Spielen

- Online: `https://christopherwenger2812.github.io/fracht/`
- Lokal: `index.html` im Browser öffnen

## Kurzanleitung

- **Zeit:** 1 Spieltag = 2 echte Stunden, 3 Schichten (Früh/Spät/Nacht). Das Spiel läuft weiter, wenn du weg bist; bis zu 12 Stunden werden nachgerechnet.
- **🏠 Cockpit:** Entscheidungen (Ereignisse mit A/B), To-dos, Tages-Herausforderungen, Ampel der Linien. Die ersten 5 Herausforderungen sind der Einstieg.
- **📦 Aufträge & Linien:**
  - Die Börse hat feste Aufträge mit Preis und Frist. Die Konkurrenz schnappt sie weg.
  - Linien fahren ihre Stopps im Kreis. Vor dem Anlegen siehst du den erwarteten Gewinn je Fahrzeugtyp.
- **🚚 Fuhrpark & Personal:**
  - Fahrzeuge kaufst du neu oder gebraucht.
  - „Nächste lohnende Fahrt“ schickt ein Fahrzeug mit einem Tipp los.
  - Der Schichtplan zeigt Personal und Lücken. Ohne Personal fährt nichts.
- **🏢 Firma:**
  - Standorte: Depot, Werkstatt, Lager, Bahnhof, Liegeplatz, Hangar und Gleise.
  - Forschung: 1 🔬 je 500 € Umsatz.
  - Finanzen: Kredit, Versicherung, 20 % Steuern auf den Wochengewinn.
  - Ruf je Kunde und Rangliste gegen 3 KI-Firmen.
- **Nachfrage:** 5 Stufen von 🟢🟢 ×1,4 bis 🔴 ×0,5.
- **Wetter:**
  - 🌧️ Regen: Lkw −10 %.
  - 🌨️ Schnee: Lkw −25 % (nur Herbst/Winter).
  - 🌫️ Nebel: Flugzeuge am Boden, Schiffe −20 %.
  - 🌊 Hoch-/Niedrigwasser: Schiffe nur halb beladen.
- **Eilwaren** (Elektronik, Medikamente, Ersatzteile) fliegen von Flughafen zu Flughafen. Ein Kurier bringt sie hin und holt sie ab. Die Kosten sind 1,40 €/km.

## Technik

- Eine einzelne HTML-Datei, Vanilla JS, Canvas 2D, keine externen Bibliotheken. Firebase wird nur für den Cloud-Sync nachgeladen.
- Spielstand im localStorage (`weitblick_save`), versioniert (SAVE_VERSION 2), mit Prüfung beim Laden, Import und Cloud.
- Cloud-Sync über Firebase (Projekt buehne-6fb88, Sammlung `kursfracht`). Der alte Kurs-&-Fracht-Stand in der Cloud wird beim ersten Abgleich überschrieben.
- Offline-fähig per Service Worker (`sw.js`, Cache `kursfracht-v33`).
- Debug: `CONFIG.DEBUG = true` zeigt die FPS an und stellt `window.WB` bereit.

## Änderungsprotokoll

- **1.6.0** (Spielstand v4 mit Migration):
  - Lager: neue Stopp-Regel „Puffer“ (einlagern nur, wenn der Abnehmer voll ist). Das Lager gibt automatisch an Abnehmer in seiner Stadt ab, sobald die Nachfrage hoch ist, und bedient Lieferverträge dort.
  - Exklusiv-Verträge: Wer einen Verarbeiter 3 Tage in Folge mit mindestens 25 % seines Bedarfs (und mehr als die Konkurrenz) beliefert, bekommt ihn 7 Tage exklusiv mit +20 % Erlös.
  - Ausschreibungen alle 3 Tage: Angebot in 3 Preisstufen (Günstig 80 %, Normal 50 %, Teuer 20 % Chance). Gewonnen = 5-Tage-Liefervertrag.
  - Dieselpreis schwankt täglich um ±15 % (gilt auch für die KI), mit Vorschau für morgen. Mit Tankhof Vorrat kaufen (bis 3 Tage).
  - Fahrer-Moral: Nachtschicht und lange Strecken senken sie, Ruhe, freie Tage und Pausenraum (15.000 €) heben sie. Unter 50 % langsamer, unter 20 % Kündigung nach Vorwarnung. Prämie 500 € (+25).
  - Flotten-Automatik: ersetzt täglich das älteste Fahrzeug ab einstellbarer km-Grenze, wenn ein Kassen-Rest bleibt.
  - Wochenbericht am Steuertag mit Schlagzeilen und Wochenziel (+20.000 €).
  - Kampagne mit 6 Kapiteln (Firma → Kampagne), Fortschritt auch im Cockpit.
  - Linien-Finder neu, optional mit 3 Stopps (bester Rückladungs-Stopp).
  - Karte: neue Ansicht „Chancen“ (Ebenen-Knopf), grüne Kreise zeigen unbediente Nachfrage.
- **1.5.0**:
  - Löhne werden jetzt dem Fahrzeug und seiner Linie zugerechnet. Die Gewinne in Fuhrpark, Linien und Finanzen passen damit zusammen (Unterschied nur noch Depotmiete und Personal ohne Fahrzeug).
  - Filter (nur für die Sitzung): Linien (Ampel, Ware, Fahrzeugtyp, Suche), Fahrzeuge (Status, Typ, Aufbau, Depot, unter 50 %), Börse (Aufbau, passendes freies Fahrzeug, Mindestgewinn, Umkreis), Personal (Schicht, Stufe, Eigenschaft, ohne Fahrzeug, Suche), Ruf (Sterne, Suche).
  - Detailfenster neu: Stadt (Kennzahlen, eigenes Depot, einklappbare Betriebe), Fahrzeug (Kennzahlen, Status mit Fortschritt, Wartung übersichtlich), Linie (Kennzahlen, Gewinn-Diagramm, Stopps mit Warennamen und Nachfrage, nur Waren, die die Linie mitbringt), Kauf (Vergleichstabelle), Gebraucht (Ersparnis, Verschleiß).
  - Fixes: Abholung/Lieferung im Stadtfenster immer „gestern“ (heute in Klammern), „< 1 Min.“ statt „0 Min.“, Disponent-Fahrt auch beim Laden sichtbar, Plural statt „Fahrzeug(e)“.
- **1.4.1**: Linienliste aufgeräumt. Sie ist nach Ampel (rot, gelb, grün) und Gewinn sortiert, die Linienfarbe steht als Streifen am Rand, der Hinweis kurz in einer eigenen Zeile. Neu gestartete Linien werden nach dem heutigen Tag bewertet, nicht mehr nach dem angebrochenen Starttag (vorher rot mit „Kosten höher als Erlös“).
- **1.4.0**: Alle Übersichten im Leitstand-Stil überarbeitet.
  - Dunkle Leitstand-Leiste in Cockpit, Aufträge, Fuhrpark und Firma: Kasse (mit Stand am Steuertag), Gewinn heute/gestern, Kredit mit Zins, Steuer-Schätzung mit Termin.
  - Cockpit: „Jetzt erledigen“ (Entscheidungen und To-dos nach Dringlichkeit, auch Fahrzeuge unter 50 % und bald fällige HU), Gewinn der letzten 7 Tage als Diagramm, Flotten-Ampel, kompakte Tagesziele, Top-3-Linien und Linien mit Hinweis.
  - Aufträge: Börse mit Gewinn-Schätzung, passenden freien Fahrzeugen und Sortierung nach Gewinn, Ablauf oder Strecke. Linien mit Kennzahlen, Vergleichsdiagramm (Gewinn und Auslastung), Auslastungsbalken und Trend.
  - Fuhrpark: Kennzahlen (Gewinn gestern, je Fahrzeug, Ø Zustand, nächste HU), Flotten-Ampel, Gewinn je Fahrzeug als Balken, einklappbare Gruppen, kompakte Zeilen mit Zustandsbalken. Personal mit offenen Schichten und Lohnkosten pro Tag.
  - Firma: Standort-Karten mit Ausbau, Belegung, Werkstatt, Lager, Disponent und Miete. Finanzen mit Gewinn-Verlauf (14 Tage), Einnahmen und Kosten nach Art, Steuer-Vorschau. Ruf mit Verteilung der Stufen und Fortschritt je Kunde.
- **1.3.1**: HU läuft automatisch. Im Fälligkeitsfenster (2 Tage) wird sie an der eigenen Werkstatt gemacht, wenn die Linie oder das Heimatdepot eine hat, sonst spätestens am letzten Tag vor Ort zusammen mit einer Wartung. Eine abgelaufene HU wird sofort gemacht, das Fahrzeug bleibt nicht mehr stehen.
- **1.3.0**:
  - Faire Bewertung der KI: Ihre Fahrzeuge altern, verschleißen und werden wie deine bewertet. Die KI zahlt Steuer, Wartung und Depotmiete. Sie wird schon ab dem 1,3-fachen deines Werts gebremst statt ab dem 2-fachen.
  - Rangliste neu: Platz und Abstand zum Vordermann, Trend seit gestern, Aufschlüsselung des Firmenwerts, Verlauf als Diagramm, Kennzahlen-Vergleich, aufklappbare KI-Firmen mit Depots und Relationen.
  - Forschung als Baum je Bereich. Mit Forschungsziel (Weg, Fortschritt, Meldung bei genug Punkten) und geschätztem Nutzen für die eigene Firma.
  - 10 neue Technologien: Hybridantrieb, Aerodynamik, Vorausschauende Wartung, Mautbox, Disponent Plus, Schnellumschlag, Kühlkette, Schichtplanung, Key-Account, Flottenrabatt.
  - Erfolge: 45 Stück in 15 Reihen mit Bronze, Silber und Gold, Fortschrittsbalken und Kategorien. Silber bringt zusätzlich Geld, Gold Geld und dauerhaft +1 % Erlös (höchstens +12 %). Bisherige Erfolge werden übernommen.
  - Spielstand-Version 3 mit Migration.
- **1.2.1**: Betriebskarten im Stadtfenster übersichtlicher. Sie zeigen Produktion und Bedarf pro Tag, das Lager, die abgeholten und gelieferten Mengen (du / Konkurrenz, gestern bzw. heute bisher), die noch freie Menge und kompakte Links zu Lieferanten und Abnehmern.
- **1.2.0**:
  - Linien-Finder (Aufträge → Linien): beste Linien je Fahrzeugtyp und Umkreis, direkt anlegen oder Fahrzeug kaufen und einsetzen.
  - Regel-Prüfer: Warnung, wenn Lade- oder Entladeregeln Gewinn kosten, mit „Regeln zurücksetzen“.
  - Standort-Berater im Stadtfenster („Depot hier?“).
  - Kassen-Vorschau bis zum Steuertag vor jedem Kauf; Ausbauten und Gebrauchtkäufe jetzt mit Bestätigung.
  - Fahrzeug ersetzen: übernimmt Linie und Personal, das alte wird verkauft.
  - Code aufgeräumt.
- **1.1.1**: Wartungsdauer sichtbar (Status mit Restzeit, Dauer im Fahrzeug-Detail). „Nach Hause“ bricht die laufende Fahrt am nächsten Ort ab. Gebrauchtkauf mit Wahl des Aufbaus (Umbau +10 % vom Neupreis). Die Linien-Vorschau beachtet jetzt Lade- und Entladeregeln.
- **1.1.0**:
  - Rückladung: Die Linie schlägt Zusatzstopps im Umkreis von 90 km vor, mit Mehrgewinn und Beladung.
  - Lieferanten und Abnehmer stehen im Stadtfenster, im Fahrzeug-Detail und im neuen Reiter Aufträge → Waren.
  - Lieferketten: Wer einen gebremsten Verarbeiter beliefert, bekommt Extra-Ruf. Das Cockpit meldet still stehende Verarbeiter in der Nähe.
  - Faire KI: fährt alle Warenarten, baut Depots und teilt sich die Nachfrage. Die Linie zeigt den Marktanteil.
  - 19 Erfolge mit Forschungspunkten.
  - Fahrer-Eigenschaften (6 Arten). Bestehende Fahrer bekommen eine zufällige.
  - Tagesbericht ab 10 Minuten Abwesenheit.
  - Auftragsserien: 3 Aufträge, Bonus wenn alle pünktlich.
  - Depot-Spezialisierung: Kühlhaus, Umschlagzentrum, Tankhof.
  - Lade- und Entladezeiten werden überall angezeigt.
  - Spielstand-Format v2 mit Migration.
- **1.0.1**: Fahrzeuge zeigen, warum sie fahren (Auftrag, Einzelfahrt, Linie, heimwärts). Vor dem Losschicken einer Einzelfahrt kommt eine Rückfrage mit Strecke und erwartetem Gewinn.
- **1.0.0**: Komplette Neuentwicklung als Weitblick Logistik.
  - Neue Mechanik: Börse mit Fristen, Linien mit Vorschau und Ampel, Schichtbetrieb, Forschung, Ruf je Kunde, Ereignisse, Tages-Herausforderungen, Wetter, KI-Konkurrenz und Finanzen.
  - Neues Design: Cockpit und 4 Reiter, Hoch- und Querformat.
