# Horizont City · Städtesimulation

Städtebauspiel fürs Handy, angelehnt an moderne Städtebau-Simulationen: Straßen ziehen, Zonen ausweisen, Strom und Wasser liefern und eine wachsende Stadt zufrieden halten. Das ganze Spiel steckt in einer einzigen HTML-Datei und läuft direkt im Browser, ohne Server und ohne Anmeldung.

**Spielen:** https://christopherwenger2812.github.io/city/

Gespielt wird im Querformat. Im Hochformat erscheint ein Hinweis zum Drehen.

In Chrome auf Android lässt sich das Spiel über ⋮ und „App installieren“ auf den Startbildschirm legen. Es startet dann im Vollbild und läuft nach dem ersten Öffnen auch ohne Internet.

## Stadtname und Bedienung

- Bei „Neues Spiel“ gibst du deiner Stadt im Kartenschritt einen Namen (vorgeschlagen ist ein zufälliger, 🎲 würfelt neu, höchstens 24 Zeichen). Umbenennen geht im Pausemenü. Ältere Städte heißen „Horizont City“.
- Der Name steht oben links, in der Spielstandliste, im Fotomodus und im Stadtfunk.
- Die Leiste unten hat sechs Gruppen. Jede öffnet eine Reihe mit Bereichen:

| Gruppe | Bereiche |
|---|---|
| Bauen | Straßen, Zonen, Gebiete |
| Versorgung | Strom, Wasser, Abwasser, Müll, Bestattung |
| Dienste | Sicherheit, Gesundheit, Bildung |
| Freizeit | Parks, Wahrzeichen, Tourismus |
| Verkehr | Bus, Straßenbahn, Bahn, Hafen, Flughafen |
| Werkzeuge | Abriss, Bezirke, Deiche, Ansichten |

- „Zurück“ sitzt fest rechts in der Leiste.
- Budget, Statistik, Einstellungen und das Info-Fenster eines Gebäudes öffnen sich rechts als Seitenleiste. Die Stadt bleibt daneben sichtbar.

## Tempo

| Stufe | Spieltage pro Sekunde |
|---|---|
| ▶ | 0,4 |
| ▶▶ | 1 |
| ▶▶▶ | 2 |

Autos fahren je Stufe so schnell wie in früheren Versionen.

## Karte

- Bei „Neues Spiel“ wählst du nach dem Modus die Karte: **Flusstal**, **Seenplatte**, **Insel** oder **Küste**, dazu ein Seed (Zahl) mit „Würfeln“ und eine Vorschau der ganzen Karte.
- Die Karte hat 3 × 3 Gebiete zu je 1.536 m. Du startest im mittleren. Weitere Gebiete kaufst du mit dem Werkzeug **Gebiete** (nur direkt neben eigenen; 40.000 ₵, jedes weitere 40.000 ₵ teurer). Bis „Dorf“ 1 Gebiet, ab „Kleinstadt“ 3, ab „Stadt“ 5, ab „Großstadt“ alle 9. Nicht gekaufte Gebiete sind abgedunkelt.
- Die Autobahn kommt vom Kartenrand. Daneben liegt von Anfang an eine zweigleisige Bahnstrecke quer über die ganze Karte.
- Auf Fluss, Seen und Meer fahren Frachtkähne, Ausflugsboote und Segelboote.
- Die Karte ist isometrisch. Mit zwei Fingern verschiebst und zoomst du sie. Ganz weit draußen siehst du die ganze Karte.

## Straßen

- Für eine gerade Straße tippst du Start und Ende an, für eine Kurve Start, Kurvenpunkt und Ende.
- Die Straße wird automatisch fortgesetzt. Mit ✖ beendest du sie.
- Neue Straßen rasten an Knoten und Straßen ein. Kreuzungen werden automatisch erkannt.
- Die Vorschau zeigt Länge und Kosten. Geht der Bau nicht, steht dort der Grund.
- Beim Bauen erscheint ein Raster mit 8 m Kantenlänge und einer dicken Linie alle 32 m. Gerade Straßen rasten auf 45° und 90° ein, bezogen auf das Raster und auf die Straße, an der du ansetzt. Die Länge rastet in 8-m-Schritten. Eine gelbe Hilfslinie zeigt die Richtung, die Vorschau den Winkel. Im Straßenmenü schaltest du das Raster ab, dann baust du frei wie vorher.

| Typ | Kosten | Besonderheit |
|---|---|---|
| Kleine Straße | 4 ₵/m | je eine Spur pro Richtung |
| Allee | 11 ₵/m | 2 Spuren pro Richtung, Grünstreifen, freigeschaltet ab „Dorf“ |
| Einbahnstraße | 5 ₵/m | 2 Spuren in Bauzeichen-Richtung, freigeschaltet ab „Kleinstadt“ |

Führt eine Straße über Wasser, wird dieser Teil automatisch zur Brücke.

- Jeder Meter über Wasser kostet das 5-Fache und hat den 3-fachen Unterhalt.
- Eine Brücke ist höchstens 320 m lang. Anfang und Ende müssen an Land liegen.
- Auf Brücken gibt es keine Kreuzungen.

## Zonen und Wachstum

- Wohnen, Gewerbe und Industrie malst du auf Zonenzellen. Die Zellen liegen beidseits jeder Straße, auch an Kurven.
- Mit dem Pinsel wischst du über die Zellen. Mit „Seite füllen“ tippst du eine Straßenseite an und färbst sie ganz.
- Gebäude wachsen von selbst, solange Nachfrage besteht. Die Balken W/G/I oben zeigen sie an.
- Gebäude haben drei Stufen. Beim Wohnen sind das Einfamilienhaus, Mehrfamilienhaus und Wohnturm, bei Gewerbe und Industrie entsprechend.
- Industrie verschmutzt die Umgebung und macht Wohngebiete in der Nähe unzufriedener.

## Versorgung

Strom und Wasser fließen über das Straßennetz. Versorgt ist jedes Gebäude, das am selben Netz hängt wie Kraftwerk und Pumpe.

| Gebäude | Kosten | Leistung | reicht für ca. |
|---|---|---|---|
| Kraftwerk | 16.000 ₵ | 32 MW, verschmutzt die Umgebung | 2.800 Einw. |
| Windrad | 3.500 ₵ | 3,2 MW, sauber | 300 Einw. |
| Wasserpumpe | 6.000 ₵ | 1.400 m³, muss nah am Wasser stehen | 3.500 Einw. |
| Abwasserauslass | 3.000 ₵ | 1.500 m³ Abwasser, muss am Wasser stehen, verschmutzt Gewässer im Umkreis | 3.800 Einw. |
| Kläranlage | 16.000 ₵ | 1.600 m³ Abwasser, sauber | 4.000 Einw. |
| Güterbahnhof | 30.000 ₵ | ab „Stadt“, nah am Kartenrand, Industrie-Lkw fahren dorthin statt zur Autobahn |

Die Zahlen „reicht für ca.“ stehen auch im Baumenü. Sie gelten für eine gemischte Stadt mit Arbeitsplätzen.

Ab „Dorf“ brauchen Gebäude auch Abwasser, in derselben Menge wie Wasser. Steht eine Pumpe in verschmutztem Wasser, kommt bei einem Teil der Häuser schmutziges Wasser an. Beides kostet Zufriedenheit.

Fehlt etwas, erscheint ⚡ oder 💧 über dem Gebäude. Ohne Versorgung zieht niemand ein.

## Dienste

Dienste wirken entlang der Straßen bis zu einer festen Wegstrecke, nicht in Luftlinie. Ein Haus gleich hinter dem Fluss bleibt ohne Brücke unversorgt. Beim Bauen und beim Antippen eines Dienstgebäudes werden die erreichten Straßen grün markiert.

| Dienst | Reichweite | Freigeschaltet ab |
|---|---|---|
| Park | 260 m | Siedlung |
| Polizei | 520 m | Dorf |
| Feuerwehr | 520 m | Dorf |
| Klinik | 560 m | Kleinstadt |
| Schule | 520 m | Kleinstadt |

Gebäude steigen nur auf, wenn sie zufrieden sind. Für Stufe 2 und 3 braucht es mehrere Dienste in Reichweite.

## Verkehr

- Autos und Lkw fahren berechnete Routen zu Arbeit, Läden und Autobahn und halten sich an Einbahnstraßen.
- Volle Straßen bremsen den Verkehr. Autos weichen Staus aus.
- Lange Wege senken die Zufriedenheit.
- Die Ansicht „Verkehr“ färbt die Straßen von grün (frei) bis rot (Stau). Gegen Stau helfen Alleen, Einbahnstraßen und Buslinien.
- Mit „Aufwerten“ im Straßenmenü wird eine bestehende Straße zur Allee oder Einbahnstraße. Ragt die breitere Straße in Grundstücke, warnt das erste Antippen, wie viele Gebäude weichen müssen; erst das zweite Antippen baut um. Eine Einbahnstraße erneut antippen dreht ihre Richtung.

## Buslinien und Straßenbahn

- Ab „Kleinstadt“. Unter Verkehr → Bus setzt du Haltestellen der Reihe nach entlang der Straßen und schließt die Linie ab. Busse fahren die Linie im Kreis.
- Haltestelle 600 ₵, jeder Bus 450 ₵ im Monat. Fahrgäste bringen Fahrkarten-Einnahmen.
- Gebäude in der Nähe einer Haltestelle sind zufriedener, und je mehr Gebäude angebunden sind, desto weniger Autos fahren.
- Höchstens 8 Linien mit je 12 Haltestellen.
- Ab „Großstadt“ gibt es die Straßenbahn. Sie fährt nur über Alleen, auf eigenen Gleisen neben dem Mittelstreifen, mit 3 Wagen, und hat an Kreuzungen Vorrang. An jeder Haltestelle steht ein Bahnsteig mit Dach. Haltestelle 1.500 ₵, jede Bahn 900 ₵ im Monat.
- Linien planen: Haltestellen nacheinander antippen. Der Fahrweg erscheint sofort, gestrichelt der Rückweg zum Start. Eine nicht erreichbare Haltestelle wird gleich abgelehnt. Die erste Haltestelle noch einmal antippen (oder „Fertig“) schließt die Linie. Sie erreicht mehr Gebäude, ersetzt mehr Autofahrten und bringt mehr Fahrkarten-Einnahmen. Höchstens 4 Linien.

## Müllabfuhr

- Ab „Dorf“ fällt Müll an. Ohne Abholung sammeln sich Müllsäcke vor den Häusern, nach einigen Tagen sinkt die Zufriedenheit deutlich.
- Die Mülldeponie (ab „Dorf“) ist günstig, verschmutzt die Umgebung und füllt sich. Eine volle Deponie nimmt nichts mehr an, dann muss eine neue oder eine Müllverbrennung her. Den Füllstand zeigt das Info-Fenster.
- Die Müllverbrennung (ab „Stadt“) ist teurer, füllt sich nicht und erzeugt 6 MW Strom.
- Beide wirken über die Wegstrecke im Straßennetz: Deponie 1.400 m, Verbrennung 1.800 m. So kann die Anlage ins Industriegebiet. Müllwagen fahren sichtbar ihre Touren.

## Bezirke, Kreisverkehre und Ampeln

- Werkzeuge → Bezirke, ab „Dorf“. Lege bis zu 8 Bezirke an und male sie auf die Zellen neben Straßen.
- Richtlinien je Bezirk: Tempo 30 (Autos langsamer, Wohnen zufriedener), Rauchverbot (Industrie verschmutzt halb so viel, bringt aber 20 % weniger Steuern), Hochhausverbot (Wohnen und Gewerbe höchstens Stufe 2, Wohnen etwas zufriedener).
- Kreuzungen mit drei oder mehr Straßen bremsen den Verkehr, weil querende Autos nacheinander fahren. Ein **Kreisverkehr** (1.800 ₵) hat eine Ringfahrbahn mit grüner Mittelinsel, Fahrbahnteilern und Wartelinien. Autos fahren sichtbar gegen den Uhrzeigersinn im Kreis, wer im Kreis ist, hat Vorfahrt. Eine Ampel (900 ₵) gibt gegenüberliegenden Straßen gleichzeitig grün.

## Bildung und Wahrzeichen

- Gymnasium (ab „Stadt“) und Universität (ab „Großstadt“, einmal pro Stadt) erhöhen die Zufriedenheit. Büros und Industrie erreichen Stufe 3 erst, wenn mindestens 35 % der Einwohner ein Gymnasium oder die Uni in Reichweite haben. Industrie auf Stufe 3 ist Hightech und verschmutzt halb so viel.
- Wahrzeichen gibt es je einmal: Rathaus (Kleinstadt), Museum (Stadt), Stadion (Großstadt), Fernsehturm (Metropole). Sie machen Bewohner in großer Reichweite zufriedener und bringen Tourismus-Einnahmen.

## Statistik und Stadtfunk

„Statistik“ oben öffnet rechts eine Seitenleiste mit Reitern:

| Reiter | Inhalt |
|---|---|
| Übersicht | Einwohner, Arbeitsplätze, Arbeitslosenquote, Nachfrage, Gebäude je Stufe, verlassene Gebäude, bebaute Zonenfläche, Zufriedenheit, Landwert; Tabelle der Bezirke |
| Verlauf | Einwohner, Kontostand, Zufriedenheit, Arbeitslosenquote, Strombedarf (ein Wert pro Monat, 10 Jahre; Antippen zeigt den Wert) |
| Versorgung | Strom, Wasser, Abwasser: Erzeugung gegen Bedarf; Füllstände von Deponien und Friedhöfen; alle Anlagen mit Leistung und Kosten |
| Dienste | Abdeckung je Dienst in Prozent; was die Bürger am meisten stört (inkl. „Keine Arbeit“) |
| Finanzen | Einnahmen und Ausgaben als Verlauf, Ausgaben nach Bereich, teuerster Gebäudetyp |
| Verkehr | Autos, gestaute Straßen, Linien, Anschluss an Bus, Straßenbahn und Bahn, Fahrkarten, die 5 vollsten Straßen (Antippen springt hin) |
| Stadtfunk | alle Bürgermeldungen |

- Der Stadtfunk meldet sich regelmäßig mit kurzen Bürgerstimmen zu dem, was gerade am meisten stört oder gefällt. Alle Meldungen stehen unter „Statistik“.

## Jahreszeiten, Wetter, Tag und Nacht

- Das Wetter wechselt nach Jahreszeit: Regen macht den Verkehr etwas langsamer, Schnee deutlich, Gewitter im Sommer erhöhen die Brandgefahr. Das Symbol neben dem Datum zeigt das aktuelle Wetter.
- Tag und Nacht wechseln in Echtzeit (alle 2,5 Minuten). Nachts leuchten Fenster, Straßenlaternen und Scheinwerfer.
- Tag/Nacht und Wetter-Effekte lassen sich unter „Einstellungen“ abschalten. Die Wirkung des Wetters auf das Spiel bleibt.

## Herausforderungen

Bei „Neues Spiel“ wählst du ein freies Spiel oder eine Herausforderung: Schnelles Wachstum, Ohne Schulden, Grüne Stadt oder Knappe Kasse. Den Fortschritt zeigt „Statistik“. Danach spielst du frei weiter.

## Brände

- Ab „Dorf“ können Gebäude in Brand geraten. Ein brennendes Gebäude verliert Bewohner und Zufriedenheit und kann auf Nachbarn übergreifen.
- Mit Feuerwehr in Reichweite brennt es viel seltener. Ein Löschzug fährt mit Blaulicht los, gelöscht wird, sobald er ankommt. Stau verzögert das, das Feuer kann dann übergreifen. Ohne Feuerwehr bleibt nach sechs Tagen eine Ruine.
- Polizei und Krankenwagen fahren sichtbar Streife. Das ist Deko ohne Spielwirkung.

## Parks

Freizeit → Parks hat fünf Arten. Jede Art hat eigene Kosten, Reichweite und Wirkung. Für ein Gebäude zählen die zwei besten verschiedenen Arten in Reichweite. Zwei gleiche Parks bringen also nicht mehr als einer, ein Park und ein Spielplatz schon.

| Park | Kosten | Reichweite | Zufriedenheit | Landwert | ab |
|---|---|---|---|---|---|
| Kleiner Platz | 800 ₵ | 140 m | +3 | +5 | Start |
| Stadtpark | 2.500 ₵ | 260 m | +6 | +12 | Start |
| Spielplatz | 1.500 ₵ | 220 m | +6, nur Wohnen | +6 | Start |
| Sportplatz | 6.000 ₵ | 400 m | +5, Wohnen +3 extra (Gesundheit) | +8 | Kleinstadt |
| Botanischer Garten | 22.000 ₵ | 600 m | +7 | +18 | Stadt |

## Landwert

- Wohn- und Gewerbegebäude haben einen Landwert von 0 bis 100. Park, Bus oder Straßenbahn, Wahrzeichen, Schule, Gymnasium, Uni, Polizei, Klinik und Wasserlage heben ihn, Verschmutzung und Müll senken ihn.
- Stufe 2 braucht mindestens 35, Stufe 3 mindestens 60. Wohnhäuser auf teurem Land zahlen bis zu 20 % mehr Steuern, auf billigem bis zu 20 % weniger. Industrie hängt nicht vom Landwert ab.

## Hochwasser und Deiche

- Bei Regen im Frühling oder Herbst kommt manchmal eine Hochwasserwarnung. Drei Tage später tritt das Wasser über die Ufer. Gefährdet sind Landstreifen bis 24 m vom Wasser.
- Überflutete Gebäude stehen 4 Tage leer und werden nicht zerstört.
- Die Ansicht „Hochwasser“ zeigt gefährdete Ufer rot und geschützte grün. Deiche und Schutzmauern baust du unter Werkzeuge → Deiche (Deich 9 ₵ pro Meter). Ein Deich schützt Ufer bis 22 m Abstand. Abreißen geht dort oder mit dem Abriss-Werkzeug.

## Bürger

Ohne Werkzeug ein Auto antippen: Die Karte zeigt einen erfundenen Namen, Wohnung, Ziel, Laune und Verkehrslage. „Folgen“ führt die Kamera mit. Wohnhäuser zeigen im Info-Fenster einige ihrer Bewohner.

## Sandbox, Fotomodus und Erfolge

- Sandbox (bei „Neues Spiel“): unbegrenztes Geld, alles freigeschaltet, keine Erfolge.
- Fotomodus (im Pausemenü): Die Oberfläche verschwindet, Tageszeit und Wetter lassen sich für das Bild einstellen, „Foto“ speichert ein PNG.
- 15 Erfolge in drei Stufen, im Haupt- und Pausemenü. Sie gelten für alle Spielstände.

## Info-Ansichten

Werkzeuge → Ansichten färbt die Karte nach Verkehr, Zufriedenheit, Landwert, Hochwassergefahr, Verschmutzung, Abdeckung der Dienste oder Tourismus. Dazu kommen einzelne Abdeckungen für Bildung, Gesundheit, Polizei, Feuerwehr und Müll: grün erreicht, rot nicht erreicht. Eine Legende erklärt die Farben.

Beim Straßen- und Gleisbau, beim Planen von Bus- und Straßenbahnlinien und beim Setzen von Kreisverkehr oder Ampel werden Gebäude und Bäume durchsichtig, damit du die Straßen dahinter siehst.

## Bahn

- Güterbahnhof (ab „Stadt“) und **Personenbahnhof** (ab „Stadt“, 18.000 ₵, beliebig viele) rasten auf ein Gleis ein: bis 60 m daneben antippen. Die Gleise laufen mittig durch den Bahnhof, das Empfangsgebäude zeigt zur Straße (höchstens 80 m entfernt).
- **Eigene Gleise** (ab „Stadt“): Verkehr → Bahn → „Gleis bauen“. Bedienung wie beim Straßenbau (gerade oder Kurve, Raster, am Handy Griffe und „Bauen“). Immer zweigleisig, 30 ₵/m, Unterhalt 0,6 ₵/m im Monat, über Wasser als Brücke.
- Ein eigenes Gleis beginnt an der Hauptstrecke (Weiche) oder an einem eigenen Gleis. Kreuzt es eine Straße, entsteht ein Bahnübergang mit Schranken. Andere Gleise kreuzt es nur an Anschlusspunkten.
- Auf jeder zusammenhängenden eigenen Strecke pendelt ein Regionalzug von Ende zu Ende und hält an jedem Bahnhof (1.200 ₵ im Monat). Bahnhöfe an eigenen Strecken wirken wie Personenbahnhöfe und bringen Fahrkarten-Einnahmen.
- Das Abriss-Werkzeug entfernt eigene Gleisstücke (erst den Bahnhof darauf abreißen). Die Hauptstrecke bleibt.
- Güter- und Personenzüge halten an ihrem Bahnhof, dazu fahren Durchgangszüge.
- Der Personenbahnhof erreicht Wohnhäuser bis 400 m Wegstrecke: 25 % weniger Autofahrten von dort, Landwert +8. Er bringt außerdem Touristen.
- Wo eine Straße die Gleise kreuzt, entsteht ein Bahnübergang. Kommt ein Zug, schließen die Schranken und die Autos warten.

## Energie

| Gebäude | Ab | Leistung | Besonderheit |
|---|---|---|---|
| Solarpark | Dorf | 6 | sauber |
| Wasserkraftwerk | Kleinstadt | 24 | muss direkt am Fluss stehen |
| Batteriespeicher | Kleinstadt | – | verhindert Stromausfälle im eigenen Netz |

Ab „Kleinstadt“ kann bei Gewitter ein Stromnetz für 1–2 Tage ausfallen, außer ein Batteriespeicher hängt dran.

## Friedhof und Krematorium

Ab „Dorf“ sterben Einwohner. Ein Friedhof (füllt sich) oder ab „Stadt“ ein Krematorium (füllt sich nicht) bestattet sie, Leichenwagen fahren sichtbar. Ohne Bestattung sinkt die Zufriedenheit.

## Tourismus

- Attraktivität aus Sehenswürdigkeiten (Rathaus, Museum, Stadion, Fernsehturm, **Aussichtsturm**), Parks, **Strandpromenade** und Meerlage; Müll, wenig Polizei und Stau ziehen ab.
- Besucher pro Monat steigen mit Einwohnern, Bahnhof, Flughafen und Hafen. Die **Tourismusabgabe** (im Budget, 5–25 %) bringt mehr je Gast, schreckt aber ab.
- Gewerbe mit hohem Landwert nahe Attraktionen, Wasser oder Parks wird von selbst zu **Hotels** (blaues Dach) und **Restaurants** (rotes Dach).
- Bewertung als Reiseziel mit 1–5 Sternen und Gründen im Budget. Zu viele Besucher je Einwohner nerven die Anwohner nahe den Sehenswürdigkeiten.
- Ansicht „Tourismus“ zeigt Hotels, Restaurants und Besucherschwerpunkte.

## Flughafen und Hafen

- **Flughafen** (ab „Großstadt“, einmal pro Stadt): viele Touristen und Einnahmen, aber Fluglärm senkt den Landwert im Umkreis von 420 m. Flugzeuge starten und landen.
- Der Flughafen erzeugt Verkehr: 4 % aller Autofahrten führen zu ihm oder von ihm weg, ein Teil davon sind gelbe Taxis zwischen Flughafen und Hotels. Zu den Bahnhöfen führen 6 % der Fahrten (immer zum nächsten Bahnhof).
- **Hafen** (ab „Stadt“, Exporthafen): braucht tiefes Wasser dahinter. Die Industrie im verbundenen Straßennetz exportiert über ihn: 0,5 ₵ je Industrie-Arbeitsplatz im Monat (Budget „Hafen-Export“) und +15 Nachfrage nach Industrie. Lkw bringen Güter hin, ein Frachter legt an und ab.

## Verordnungen

Mit Rathaus im Budget: **Recyclingpflicht** (30 % weniger Müll, kostet je Einwohner), **Kostenloser ÖPNV** (keine Fahrkarten, mehr Fahrgäste, zufriedenere Anwohner) und **Rauchmelderpflicht** (halb so viele Brände, kostet je Gebäude).

## Meilensteine

| Meilenstein | Einwohner | Bonus | Freigeschaltet |
|---|---|---|---|
| Siedlung | 0 | kein | Kleine Straße, Kraftwerk, Windrad, Wasserpumpe, Park |
| Dorf | 300 | 15.000 ₵ | Allee, Polizei, Feuerwehr, Mülldeponie, Bezirke und Kreuzungen, Deiche, Abwasserauslass, Kläranlage, Solarpark, Friedhof |
| Kleinstadt | 800 | 25.000 ₵ | Einbahnstraße, Klinik, Schule, Buslinien, Rathaus, Wasserkraftwerk, Batteriespeicher |
| Stadt | 2.000 | 40.000 ₵ | Gebäude-Stufe 3, Müllverbrennung, Gymnasium, Museum, Güter- und Personenbahnhof, eigene Gleise, Krematorium, Hafen, Aussichtsturm, Strandpromenade |
| Großstadt | 5.000 | 75.000 ₵ | Universität, Stadion, Straßenbahn, Flughafen |
| Metropole | 10.000 | 120.000 ₵ | Fernsehturm |

## Budget

- Das Budgetfenster zeigt Einnahmen und Ausgaben pro Monat.
- Steuern lassen sich pro Zone zwischen 0 und 25 % einstellen. Höhere Steuern bringen mehr Geld, senken aber Nachfrage und Zufriedenheit.
- Es gibt Kredite über 25.000, 60.000 und 120.000 ₵. Höchstens drei laufen gleichzeitig, und jeder lässt sich jederzeit tilgen.

## Steuerung

| Aktion | Handy | PC |
|---|---|---|
| Karte verschieben | zwei Finger ziehen | rechte Maustaste ziehen, WASD / Pfeiltasten |
| Zoomen | zwei Finger spreizen | Mausrad |
| Bauen | antippen (Straßen: der Punkt sitzt über dem Finger, dann Griffe ziehen und „Bauen“) | linke Maustaste |
| Rückgängig | „Zurück“ rechts in der Leiste (letzte 5 Schritte, bis 3 Tage, Geld zurück) | Strg+Z |
| Info zu Gebäude/Straße | ohne Werkzeug antippen | ohne Werkzeug klicken |
| Pause | ❚❚ oder ☰ | Leertaste |
| Geschwindigkeit | ▶ / ▶▶ / ▶▶▶ | 1 / 2 / 3 |
| Abbrechen | ✖ | Esc |

## Spielstand

- Es gibt **3 Speicherplätze** (Hauptmenü → Spielstände). „Weiterspielen“ lädt den zuletzt gespielten.
- Der Spielstand liegt im Browser des Geräts (localStorage), nicht auf GitHub. Mit **Cloud-Sync** (Einstellungen, Konto wie bei Applaus im Grünen) werden alle drei Plätze, Erfolge und Einstellungen zwischen Geräten abgeglichen. Einrichtung: `FIREBASE.md`.
- Das Spiel speichert alle 30 Spieltage, bei jedem Meilenstein und wenn die App in den Hintergrund geht. Von Hand speicherst du über ☰ und „Speichern“.
- Der Spielstand trägt eine Formatnummer, damit neue Versionen alte Spielstände übernehmen können.
- Zurücksetzen geht unter „Einstellungen“, mit Sicherheitsabfrage.
- Im Pausemenü sicherst du den Spielstand mit „Als Datei sichern“. Unter „Einstellungen“ und „Importieren“ holst du ihn zurück, auch auf einem anderen Gerät. Das Spiel prüft die Datei vorher und lehnt beschädigte oder zu große Dateien ab.
- Kann ein Spielstand nicht gelesen werden, löscht das Spiel ihn nicht. Das Hauptmenü bietet dann an, ihn als Datei zu sichern.
- Wer die Browserdaten löscht, löscht den Spielstand.

## Tutorial

Beim ersten freien Spiel führt ein Tutorial in 8 Schritten durch den Anfang. Es lässt sich jederzeit überspringen und in der Anleitung neu starten.

## Leistungsanzeige

Unter „Einstellungen“ lässt sich die Grafikqualität (Hoch/Mittel/Niedrig) wählen und eine Leistungsanzeige einschalten. Sie zeigt unten links die Bildrate (FPS), den langsamsten Frame der letzten Sekunde, die Rechenzeit pro Frame, die Zahl der Autos, Gebäude und Bäume sowie Zoom und Auflösung. Die Einstellung bleibt gespeichert.

Für vergleichbare Messungen gibt es eine Testszene: https://christopherwenger2812.github.io/city/?bench=1. Sie baut immer dieselbe Stadt mit rund 5.000 Einwohnern, 220 Autos, allen Diensten und einer Brücke. Danach misst sie vier Ansichten (weit, mittel, nah, ganze Karte) je 10 Sekunden lang und zeigt das Ergebnis zum Kopieren an. Die Testszene speichert nichts, ein vorhandener Spielstand bleibt erhalten.

## Dateien

```
city/
├── index.html             das Spiel
├── manifest.webmanifest   App-Angaben für die Installation
├── sw.js                  Offline-Speicher
├── FIREBASE.md            Einrichtung Cloud-Sync
├── icon-192.png
├── icon-512.png
└── README.md
```

## Update einspielen

1. Auf GitHub den Ordner `city/` öffnen.
2. **Add file → Upload files**, die geänderten Dateien hochladen, dann **Commit changes**. Bei einem Update von `index.html` in `sw.js` den Cache-Namen hochzählen (zum Beispiel `horizont-city-v5`) und `sw.js` mit hochladen.
3. Nach ein bis zwei Minuten ist die Version online. Die installierte App einmal schließen und wieder öffnen. Die Versionsnummer steht im Hauptmenü.

## Hinweise

- Alle Namen und Marken im Spiel sind erfunden.
- Grafik und Töne entstehen im Browser. Nur wer Cloud-Sync nutzt, lädt die Firebase-Bibliothek von Google nach.

## Versionsverlauf

| Version | Neu |
|---|---|
| 1.2.0 | Dichte −30 % (ältere Städte schrumpfen über etwa ein Jahr); Kreisverkehre mit Ringfahrbahn und Verkehr im Kreis; Straßenbahn mit Gleisen, Bahnsteigen, 3 Wagen und einfacherer Linienplanung; Exporthafen; Verkehr zu Flughafen und Bahnhöfen mit Taxis; Durchsicht bei allen Bau-Modi |
| 1.1.2 | Statistik zeigt „Keine Arbeit“ unter den größten Ärgernissen |
| 1.1.1 | Fix: Gewerbe und Industrie bieten zusammen genug Arbeitsplätze, große Städte wachsen weiter |
| 1.1.0 | Statistik mit sieben Reitern und neuen Verläufen; Bahnhöfe rasten auf Gleise ein; eigene Gleise mit Weichen, Bahnübergängen und Regionalzügen |
| 1.0.0 | Überarbeitung: Stadtname; neue Leiste mit 6 Gruppen und Seitenleiste rechts; eigene Modelle für Bahnhof, Krematorium, Gymnasium; Wasser mit Wellen und Funkeln, weiche Waldränder, Höhenschattierung; Strom und Wasser halb so viel Verbrauch, „reicht für ca.“ im Baumenü; Ansichten Bildung, Gesundheit, Polizei, Feuerwehr, Müll; Müllabfuhr mit größerer Reichweite; langsamere Uhr und halbes Wachstum (Großstadt nach etwa 4 Stunden); Durchsicht beim Linienplanen; Deiche lassen sich abreißen und rückgängig machen |
| 0.9.0 | Große Karte mit 3 × 3 kaufbaren Gebieten, Kartenwahl (Flusstal, Seenplatte, Insel, Küste, Seed), 3 Speicherplätze, Cloud-Sync, Straßenbau fürs Handy mit Griffen, Rückgängig; Bahnstrecke mit Personenbahnhof und Schranken, Schiffe, neue Deiche und Schutzmauer; Tutorial; Solarpark, Wasserkraft, Batteriespeicher, Stromausfälle; Friedhof und Krematorium; Flughafen und Hafen; Verordnungen; Tourismus mit Hotels, Sternen und Abgabe; deutlich flüssiger bei mittlerem Zoom (Spielstand-Format 5) |
| 0.8.1 | Fünf Parkarten im eigenen Werkzeug „Parks“ |
| 0.8.0 | Raster und 45°/90°-Einrasten beim Straßenbau, Comic-Stil mit Konturen; Sandbox, Fotomodus, Erfolge; Landwert; Löschzüge mit echter Wirkung; Abwasser und Kläranlage; Hochwasser und Deiche; Güterbahnhof; Bürger verfolgen |
| 0.7.0 | Detailgrafik mit Fassaden, Gärten und neuen Versorgungs- und Dienstgebäuden, realistischere Autos; Müllabfuhr; Statistik und Stadtfunk; Bezirke mit Richtlinien; Kreisverkehre und Ampeln; Straßenbahn; Wahrzeichen; Gymnasium und Uni; Wetter, Jahreszeiten, Tag und Nacht; Herausforderungen |
| 0.6.0 | Buslinien, Brände, Info-Ansichten, Straßen aufwerten, Spielstand als Datei sichern und importieren; Strombedarf sinkt mit der Gebäudestufe, Steuereinnahmen gesenkt; neue Grafik mit weichem Boden, Strand, Schatten und Zebrastreifen |
| 0.5.2 | Ruckler beim Wachsen der Stadt behoben |
| 0.5.1 | Testszene für Leistungsmessung unter `?bench=1` |
| 0.5.0 | Eigene Icons statt Emojis, bessere Kontraste und Fokusrahmen; Leistungsanzeige in den Einstellungen; als App installierbar mit Offline-Speicher |
| 0.4.0 | Brücken über Wasser; Dienste wirken über die Wegstrecke im Straßennetz, Reichweite wird grün angezeigt |
| 0.3.0 | Dienste, Meilensteine, Autos mit Routen und Stau, Verkehrsansicht, Hauptmenü, Pause, Einstellungen, Anleitung, Speichern/Laden |
| 0.2.0 | Zonen entlang der Straßen, wachsende Gebäude, Strom und Wasser übers Straßennetz, Budget, Steuern, Kredite |
| 0.1.0 | Zufallskarte, Kamera, Kurven- und gerade Straßen, Kreuzungen, Abriss, Autobahnanschluss |
