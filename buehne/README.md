# Applaus im Grünen · Vereinsleben auf der Freilichtbühne

(bis Version 1.6 hieß das Spiel „Bühnenzauber“; Adresse und Spielstände bleiben gleich)

Aufbauspiel fürs Handy in Wochenrunden: Du führst einen Theaterverein, der jeden Sommer unter freiem Himmel spielt. Im Winter besetzt du Rollen, probst Szene für Szene und lässt Bühnenbild, Kostüme und Technik bauen. Im Sommer wird gespielt, am Ende legt der Vorstand bei der Jahreshauptversammlung Rechenschaft ab. Das ganze Spiel steckt in einer einzigen HTML-Datei und läuft im Browser, ohne Server.

**Spielen:** https://christopherwenger2812.github.io/buehne/

Gespielt wird im Hochformat. In Chrome auf Android lässt sich das Spiel über ⋮ und „App installieren“ auf den Startbildschirm legen. Es läuft nach dem ersten Öffnen auch ohne Internet.

## Version 3.0: Neuaufbau

Seit 3.0 läuft keine Uhr mehr. Jede Runde ist eine Woche, und du entscheidest, wann sie endet („Woche abschließen“).

| Phase | Dauer | Was passiert |
|---|---|---|
| Winter | 8 Wochen | Stücke wählen (bis Woche 3), Rollen besetzen, Szenen proben, Gewerke bauen, Vorstand besetzen, Förderantrag |
| Premiere | nach Woche 8 | Kritik mit 1–5 Sternen je Stück |
| Spielzeit | 6 Wochen | 5 Vorstellungen pro Woche, Wetter, Eintrittspreise |
| Jahreshauptversammlung | danach | Bericht, Kasse, Entlastung, Wahlen, Anträge, Mitglieder, Ehrungen, Wettbewerb |

## Die fünf Gruppen

Jede Person gehört zu einer Gruppe. Jede Woche bekommt jede Gruppe einen Auftrag:

- **Ensemble:** Szenen proben, Durchläufe, Leseproben; im Sommer spielen oder spielen und nachproben; Tournee.
- **Technik:** Licht & Ton für ein Stück einrichten; im Sommer Vorstellungen betreuen (sonst Pannen).
- **Werkstatt:** Bühnenbild bauen, am Bauprojekt arbeiten; im Sommer Kulissen pflegen.
- **Kostüm & Maske:** Kostüme nähen, Kostümverleih; im Sommer Maske & Garderobe.
- **Service:** Werbung, Sponsoren, Vereinsfest, Kasse & Kiosk, Theaterfestival.

Jede Gruppe startet mit einem Vorschlag. Was du selbst einstellst, bleibt, bis es nicht mehr passt. Arbeit kostet Laune, freie Wochen und Feste bringen sie zurück.

## Ein Stück entsteht

- Jedes Stück hat Rollen (mit Rollentyp und Hauptrollen), 4–6 Szenen und einen Bedarf an Bühnenbild, Kostümen und Technik.
- **Qualität** = Szenen (45 %) + Besetzung (25 %) + Gewerke (30 %), dazu je Bühnenstufe +3 %. Die Vorschau unter „Stücke“ zeigt die Sterne bei einer Premiere heute.
- **Casting:** Die Passung hängt vom Spieltalent und vom Rollentyp ab. Jede Person spielt in genau einer Produktion. Beim Wählen wird automatisch vorbesetzt, du kannst alles ändern.
- Ab 12 Ruf gibt es ein Wintermärchen, ab 25 die Studiobühne, ab 40 Tourneen, ab 55 ein eigenes Theaterfestival.

## Menschen

Alle Namen sind erfunden. Jede Person hat Alter, Vereinsjahre, Spiel- und Handwerkstalent, einen Rollentyp, eine Eigenheit (z. B. Rampensau, Lampenfieber, Tüftler, Diva) und Freundschaften. Zwischendurch kommen Leute mit Rollenwünschen, Streit, Ideen oder Bitten auf dich zu. Wer lange schlecht gelaunt ist, tritt zum Jahresende aus. Kinder spielen Kinderrollen und wechseln mit 16 zu den Erwachsenen, mit 78 wird man Ehrenmitglied.

## Bauen

Neun Bauwerke: Tribüne, Bühne, Tribünendach, Technikhaus, Werkstatt, Fundus & Nähstube, Spielerheim, Kiosk & Kasse, Parkplatz. Bezahlt wird beim Start, dann baut die Werkstatt. Immer nur ein Projekt gleichzeitig. Das Gelände zeigt alles als isometrische Karte.

## Geld

Einnahmen: Eintritt, Bewirtung, Beiträge, Sponsoren, Förderung, Kostümverleih, Preisgeld. Ausgaben: Aufführungsrechte, Material für die Gewerke, wöchentliche Fixkosten und Unterhalt je Ausbaustufe. Für Material darf die Kasse bis 8.000 € ins Minus.

## Wettbewerb

Bei jeder JHV tritt der Verein gegen acht erfundene Bühnen an: Landespreis → Bundespreis → Europäisches Festival. Platz 1 steigt auf, die letzten zwei steigen ab. Die Punkte setzen sich aus Sternen, Qualität, Auslastung und Ruf zusammen. Die ewige Bestenliste zählt alle Jahre.

## Spielstände

- Drei Speicherplätze im Browser, Export und Import als Datei (mit strenger Prüfung).
- **Spielstände aus 2.x** werden beim ersten Laden übernommen: Vereinsname, Kasse, Prestige als Ruf, Mitglieder (auf die fünf Gruppen verteilt), Kinder, Vorstand, Gebäude, Chronik, Wettbewerb und ewige Liste. Der alte Stand bleibt als Sicherung im Browser (`buehnenzauber_vor3_N`).
- Cloud-Sync über Firebase (E-Mail und Passwort), Projekt `buehne-6fb88`. Es gelten dieselben Firestore-Regeln wie bisher.

## Bedienung

Komplett per Touch. Am PC: Tasten 1–5 wechseln die Tabs, Enter schließt die Woche ab, Esc schließt Fenster. Gespeichert wird nach jeder Aktion. Im Tab „Verein“ lässt sich der Vorstand-Autopilot einschalten.
