# Horizont City · Städtesimulation

Städtebauspiel fürs Handy, angelehnt an moderne Städtebau-Simulationen: Straßen ziehen, Zonen ausweisen, Strom und Wasser liefern und eine wachsende Stadt zufrieden halten. Das ganze Spiel steckt in einer einzigen HTML-Datei und läuft direkt im Browser, ohne Server und ohne Anmeldung.

**Spielen:** https://christopherwenger2812.github.io/city/

Gespielt wird im **Querformat**. Im Hochformat erscheint ein Hinweis zum Drehen.

---

## Karte

- Bei jedem neuen Spiel entsteht eine **Zufallskarte** mit Fluss, 1–3 Seen und Wäldern.
- Am Kartenrand liegt ein fester **Autobahnanschluss**. Über ihn kommen Einwohner, Kunden und Lieferungen in die Stadt.
- Isometrische Ansicht. Zwei Finger verschieben und zoomen die Karte.

## Straßen

- **Gerade:** Start und Ende antippen. **Kurve:** Start, Kurvenpunkt und Ende antippen.
- Die Straße wird automatisch fortgesetzt. Mit ✖ beendest du sie.
- Neue Straßen rasten an Knoten und Straßen ein. Kreuzungen werden automatisch erkannt.
- Die Vorschau zeigt Länge und Kosten, oder warum es nicht geht.

| Typ | Kosten | Besonderheit |
|---|---|---|
| Kleine Straße | 4 ₵/m | je eine Spur pro Richtung |
| Allee | 11 ₵/m | 2 Spuren pro Richtung, Grünstreifen, freigeschaltet ab „Dorf“ |
| Einbahnstraße | 5 ₵/m | 2 Spuren in Bauzeichen-Richtung, freigeschaltet ab „Kleinstadt“ |

**Brücken:** Wenn eine Straße über Wasser führt, entsteht automatisch eine Brücke.
- Jeder Meter über Wasser kostet das 5-Fache und hat den 3-fachen Unterhalt.
- Eine Brücke ist höchstens 320 m lang. Anfang und Ende müssen an Land liegen.
- Auf Brücken gibt es keine Kreuzungen.

## Zonen und Wachstum

- **Wohnen, Gewerbe, Industrie** werden auf Zonenzellen gemalt. Die Zellen entstehen beidseits jeder Straße, auch an Kurven.
- Gemalt wird mit dem **Pinsel** (über die Zellen wischen) oder mit **Seite füllen** (eine Straßenseite antippen).
- Gebäude wachsen von selbst, wenn **Nachfrage** besteht. Die Balken W/G/I in der oberen Leiste zeigen sie an.
- Es gibt drei Stufen: Einfamilienhaus → Mehrfamilienhaus → Wohnturm (entsprechend für Gewerbe und Industrie).
- Industrie verschmutzt die Umgebung und macht Wohngebiete in der Nähe unzufriedener.

## Versorgung

Strom und Wasser fließen **über das Straßennetz**. Jedes Gebäude, das an dasselbe Netz angeschlossen ist, wird versorgt.

| Gebäude | Kosten | Leistung |
|---|---|---|
| Kraftwerk | 16.000 ₵ | 32 MW, verschmutzt die Umgebung |
| Windrad | 3.500 ₵ | 3,2 MW, sauber |
| Wasserpumpe | 6.000 ₵ | 1.400 m³, muss nah am Wasser stehen |

Fehlt etwas, erscheint ⚡ oder 💧 über dem Gebäude. Ohne Versorgung zieht niemand ein.

## Dienste

Dienste wirken **entlang der Straßen** bis zu einer bestimmten Wegstrecke. Ein Haus gleich hinter dem Fluss ist ohne Brücke also nicht versorgt. Beim Bauen und beim Antippen eines Dienstgebäudes werden die erreichten Straßen grün markiert.

| Dienst | Reichweite | Freigeschaltet ab |
|---|---|---|
| Park | 260 m | Siedlung |
| Polizei | 520 m | Dorf |
| Feuerwehr | 520 m | Dorf |
| Klinik | 560 m | Kleinstadt |
| Schule | 520 m | Kleinstadt |

Gebäude steigen nur auf, wenn sie zufrieden sind. Für Stufe 2 und 3 braucht es mehrere Dienste in Reichweite.

## Verkehr

- Autos und Lkw fahren **echte Routen** zu Arbeit, Läden und Autobahn. Einbahnstraßen werden beachtet.
- Volle Straßen bremsen den Verkehr. Autos weichen Staus aus.
- Lange Wege senken die Zufriedenheit.
- Die Ansicht **🚦 Verkehr** färbt die Straßen von grün (frei) bis rot (Stau). Alleen und Einbahnstraßen helfen.

## Meilensteine

| Meilenstein | Einwohner | Bonus | Freigeschaltet |
|---|---|---|---|
| Siedlung | 0 | – | Kleine Straße, Kraftwerk, Windrad, Wasserpumpe, Park |
| Dorf | 300 | 15.000 ₵ | Allee, Polizei, Feuerwehr |
| Kleinstadt | 800 | 25.000 ₵ | Einbahnstraße, Klinik, Schule |
| Stadt | 2.000 | 40.000 ₵ | Gebäude-Stufe 3 |
| Großstadt | 5.000 | 75.000 ₵ | – |
| Metropole | 10.000 | 120.000 ₵ | – |

## Budget

- **📊 Budget** zeigt Einnahmen und Ausgaben pro Monat.
- Steuern lassen sich pro Zone zwischen 0 und 25 % einstellen. Höhere Steuern bringen mehr Geld, senken aber Nachfrage und Zufriedenheit.
- Drei Kreditangebote (25.000 / 60.000 / 120.000 ₵), höchstens drei gleichzeitig, jederzeit tilgbar.

## Steuerung

| Aktion | Handy | PC |
|---|---|---|
| Karte verschieben | zwei Finger ziehen | rechte Maustaste ziehen, WASD / Pfeiltasten |
| Zoomen | zwei Finger spreizen | Mausrad |
| Bauen | antippen | linke Maustaste |
| Info zu Gebäude/Straße | ohne Werkzeug antippen | ohne Werkzeug klicken |
| Pause | ❚❚ oder ☰ | Leertaste |
| Geschwindigkeit | ▶ / ▶▶ / ▶▶▶ | 1 / 2 / 3 |
| Abbrechen | ✖ | Esc |

## Spielstand

- Der Spielstand liegt im Browser des Geräts (localStorage), nicht auf GitHub.
- Automatisches Speichern alle 30 Spieltage, bei jedem Meilenstein und wenn die App in den Hintergrund geht. Manuell über ☰ → Speichern.
- Der Spielstand hat eine Formatnummer. Updates übernehmen alte Spielstände.
- Zurücksetzen unter ⚙️ Einstellungen, mit Sicherheitsabfrage.
- Wer die Browserdaten löscht, löscht den Spielstand.

## Dateien

```
city/
├── index.html   das Spiel
└── README.md
```

## Update einspielen

1. Auf GitHub den Ordner `city/` öffnen.
2. **Add file → Upload files**, die neue `index.html` hochladen, dann **Commit changes**.
3. Nach ein bis zwei Minuten ist die Version online. Die Versionsnummer steht im Hauptmenü.

## Hinweise

- Alle Namen und Marken im Spiel sind **erfunden**.
- Grafik und Töne werden im Browser erzeugt. Das Spiel lädt nichts von fremden Servern.

---

## Versionsverlauf

| Version | Neu |
|---|---|
| 0.4.0 | Brücken über Wasser; Dienste wirken über die Wegstrecke im Straßennetz, Reichweite wird grün angezeigt |
| 0.3.0 | Dienste, Meilensteine, Autos mit Routen und Stau, Verkehrsansicht, Hauptmenü, Pause, Einstellungen, Anleitung, Speichern/Laden |
| 0.2.0 | Zonen entlang der Straßen, wachsende Gebäude, Strom und Wasser übers Straßennetz, Budget, Steuern, Kredite |
| 0.1.0 | Zufallskarte, Kamera, Kurven- und gerade Straßen, Kreuzungen, Abriss, Autobahnanschluss |
