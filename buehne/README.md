# Applaus im Grünen · Vereinsleben auf der Freilichtbühne

(bis Version 1.6 hieß das Spiel „Bühnenzauber“; Adresse und Spielstände bleiben gleich)

Idle- und Aufbauspiel fürs Handy: Du führst einen Theaterverein, der jeden Sommer ein Kinder- und ein Erwachsenenstück unter freiem Himmel spielt. Im Winter wählst du Stücke, probst, baust und besetzt den Vorstand, im Sommer läuft jeden Tag eine Vorstellung. Am Ende jeder Spielzeit bewertet die Jahreshauptversammlung das Jahr. Das ganze Spiel steckt in einer einzigen HTML-Datei und läuft direkt im Browser, ohne Server und ohne Anmeldung.

**Spielen:** https://christopherwenger2812.github.io/buehne/

Gespielt wird im Hochformat. In Chrome auf Android lässt sich das Spiel über ⋮ und „App installieren“ auf den Startbildschirm legen. Es läuft nach dem ersten Öffnen auch ohne Internet.

## Das Vereinsjahr

| Phase | Dauer | Was passiert |
|---|---|---|
| Winter | 12 Wochen (je 4 s) | Stücke wählen und proben, Vorstand besetzen, bauen, Winterveranstaltungen, Förderantrag |
| Sommer | 40 Spieltage (je 5 s) | eine Abendvorstellung pro Tag, Kinder- und Erwachsenenstück im Wechsel, vormittags Schulvorstellungen |
| Jahreshauptversammlung | am Saisonende | Sterne, Prestige, Jahresabschluss, Ehrungen, Saisonziele, Wettbewerb |

Ein Vereinsjahr dauert in Echtzeit etwa vier Minuten. Das Spiel läuft nur, solange es geöffnet ist. Es gibt keinen Offline-Fortschritt.

## Spielplan

- Spieltag 1 ist ein Samstag. Am Wochenende kommen mehr Gäste (Sa ×1,25, So ×1,15, Fr ×1,0), unter der Woche weniger (Mo–Mi ×0,8, Do ×0,85).
- Bis zu drei Wochentage lassen sich als spielfrei markieren (am Start: Montag). Ein freier Tag schont die Stimmung und dient als Nachholtermin.
- Ticketpreise gibt es in vier Stufen pro Sparte: Günstig (×0,8 Preis, +15 % Gäste), Normal, Gehoben (×1,2, −12 %) und Premium (×1,4, −25 %).
- Der Wetterbericht zeigt das Regenrisiko für die nächsten drei Spieltage (mit Wetterstation fünf, ab Stufe 2 genauer). Eine verschobene Vorstellung wird am nächsten spielfreien Tag nachgeholt. Was bis Saisonende nicht nachgeholt ist, fällt aus.
- **Regencapes** (ab 2.0): pro Spieltag bereitlegen, 300 €, auch ohne Regen fällig. Bei Regen halbe Absage-Gefahr, 10 % mehr Gäste bleiben, und rund ein Drittel kauft ein Cape (3 €).
- Kita- und Schulvorstellungen laufen vormittags an Werktagen, bei 1× pro Woche mittwochs, bei 2× dienstags und donnerstags.

## Stücke

- Jeden Winter bieten die Verlage pro Sparte fünf neue Stücke an: vier spielbare und eines als Ziel für die nächste Prestige-Stufe.
- Die Stücke werden aus elf Genres erzeugt, zum Beispiel Märchen, Abenteuer, Krimi, Komödie, Musical und Ritterstück. Alle Titel sind erfunden.
- Größere Stücke ziehen mehr Publikum, brauchen aber mehr Mitglieder, Probenwochen und Geld.
- Gleiches Genre wie im Vorjahr in derselben Sparte kostet 15 % Publikum.
- **Eigenproduktion:** keine Aufführungsrechte, zwei Wochen längere Probe. Die Zugkraft liegt zwischen ×0,7 und ×1,5 und zeigt sich erst bei der Premiere.
- **Premierenkritik:** Nach jeder Premiere schreibt der Kreisanzeiger eine Kritik mit 1 bis 5 Sternen. Jeder Stern über bzw. unter 3 verändert die Nachfrage für den Rest der Spielzeit um 8 %.
- Ausstattung (sparsam, normal, prächtig) und externe Kreative (Regie, Komponist, Bühnenbildner) verbessern die Qualität.
- Für die Stückwahl darf die Kasse bis zu 15.000 € ins Minus gehen, damit der Verein nie ohne Stücke dasteht. Ein Minus kostet bei der Jahreshauptversammlung Sterne.

## Verein

- Alle Mitglieder haben erfundene Namen, ein Alter und Vereinsjahre. Nach 25 und 50 Jahren werden sie bei der Jahreshauptversammlung geehrt. Ab 70 hören jedes Jahr einige aus Altersgründen auf. Mit 75 wird man Ehrenmitglied: Man bleibt in der Liste, hilft aber nicht mehr in den Teams.
- Die Mitglieder verteilen sich automatisch auf die Teams der neun Ressorts: Schauspiel, Tanz/Gesang/Musik, Maske & Frisuren, Kostüme, Schneiderei, Kulissenbau, Requisite, Licht-/Ton-/Pyrotechnik und Service & Open-Air-Foyer. Unterbesetzte Teams kosten Qualität, Plätze oder Einnahmen. Ressorts mit Vorrang werden zuerst besetzt.
- Der Vorstand hat 15 Ämter. Jedes gibt einen Bonus und bindet ein Mitglied. Gefragt wird das dienstälteste freie Mitglied, aber nicht jeder sagt zu: Die Zusage-Chance (20–95 %) sinkt bei schlechter Stimmung und hoher Ehrenamts-Last. Nach einer Absage kann man erst in der nächsten Woche neu fragen. Bei jeder Jahreshauptversammlung tritt jemand mit etwa 10 % Wahrscheinlichkeit vom Amt zurück, bei schlechter Stimmung öfter. Vorstände können auch ganz austreten. Freie Ämter bleiben frei, bis du sie neu besetzt, auch der Autopilot besetzt nichts nach. Dazu kommen zwei Ehrenämter, die kein Mitglied binden.
- Überlastung kostet Stimmung, schlechte Stimmung kostet Mitglieder. Dagegen helfen Helferfest, Spielerheim und der 2. Vorsitz.
- Die Kinder- und Jugendgruppe startet mit 24 Kindern. Alle haben einen Namen, ein Alter (4–17) und Vereinsjahre und werden jedes Jahr älter. Kinder unter 13 spielen im Kinderstück mit (bis zur Hälfte der Rollen), die 4- und 5-Jährigen als Statisten mit halber Kraft. Ab 13 helfen sie in allen Teams mit halber Kraft. Mit 18 wechseln sie zu den Erwachsenen: Bei 100 % Stimmung bleiben 95 %, bei 0 % nur 40 %.
- **Hauptrollen mit Namen:** Jedes Stück hat je nach Größe 2–4 Hauptrollen. Sie werden automatisch besetzt und lassen sich im Winter umbesetzen, auch mit Jugendlichen ab 13. Beliebte Darsteller ziehen bis zu 30 % mehr Publikum. Ein erfüllter Rollenwunsch hebt bei der Premiere die Stimmung.
- **Vereinsausflug:** in den Winterwochen 1–4, 25 € pro Mitglied, Stimmung +20, halb so viele Austritte bei der nächsten Jahreshauptversammlung.
- **Wintermärchen:** Jeden Winter gibt es zwei Kinderstücke zur Auswahl (Wahl bis Woche 7). In den Wochen 9–12 laufen je drei Vorstellungen in der Stadthalle (300 Plätze, 9 € pro Karte, 400 € Hallenmiete pro Woche). Es bindet Mitglieder, solange es läuft.
- Der Förderverein (ab 5 Prestige) bringt Fördermitglieder und Patenschaften.

**Phasen der Teams:** Kostümbild, Nähteam, Kulissenbau und Requisite arbeiten nur im Winter; ihre Besetzung zur Premiere zählt die ganze Spielzeit für die Qualität. Maske, Parkplatz, Einlass, Kiosk, Festival und Kammerspiel arbeiten nur im Sommer. Beim Stückwählen zählt die stärker belastete Phase.

**Verschieben:** Eine verschobene Vorstellung wird am nächsten spielfreien Tag nachgeholt. Kommt keiner mehr, gibt es nach Spieltag 40 Nachholtage vor der JHV.

## Ereignisse

Etwa drei bis fünf Mal pro Saison passiert etwas, zum Beispiel: die Hauptrolle ist krank, ein Gewitter zieht auf, ein Reisebus fragt nach Plätzen, das Mischpult fällt aus, ein Sponsor stellt Bedingungen oder eine Nachbarbühne fragt eine Tournee an (ab 5 Prestige: Zusage erlaubt im nächsten Winter eine Tournee auch unter 40 Prestige, Gage +25 %; fällt sie aus, −1 Prestige). Das Spiel hält an, bis du entschieden hast. Mit dem Vorstand-Autopilot entscheidet der Vorstand selbst (er wählt Stücke und entscheidet Ereignisse, besetzt aber keine Ämter).

## Winterveranstaltungen

| Veranstaltung | Wirkung |
|---|---|
| Konzert auf der Bühne | Einnahmen abhängig vom Stammpublikum, kostet 1.500 € |
| Silvester-Gala | ab 15 Prestige, kostet 3.000 €, hohe Einnahmen, neue Fördermitglieder |

Jede Veranstaltung geht einmal pro Winter und kostet Stimmung.

## Gelände (Tab „Bühne“)

Der Tab zeigt das Gelände (26 × 26 Felder) in isometrischer Ansicht, aufgebaut wie eine echte Freilichtbühne: Holzbühne mit Kulissenwand (Bühnenbild passend zum Genre), Seitenvorhängen und Drehscheiben; halbrunde Tribüne am Hang mit Treppengängen, Dach und Fluchtweg-Schildern; dahinter Werkstatt (Wellblechhalle mit Rolltor), Fundus (Fachwerk), Probenhaus (Glasfront), Spielerheim (Klinker mit Veranda) und Bürocontainer; am Eingang Theaterkasse, Marktstand, Kiosk mit Markise und Biergarten mit Sonnenschirmen; Parkplatz an der Straße, Studiobühne als Black Box am Waldrand. Rundherum Laub- und Nadelwald, Büsche, Steine, Wege mit Laternen. Noch nicht gebaute Gebäude erscheinen als gestrichelte Baufläche.

- Jedes Gebäude hat ein Symbol, ab einer Zoomstufe zusätzlich ein Namensschild. Ein rotes bzw. oranges Ausrufezeichen zeigt Sanierungsbedarf.
- Ausbauten sind sichtbar: mehr Sitzreihen, Dach, Neubau, Tische im Biergarten, Asphalt und Bus auf dem Parkplatz, Scheinwerfer an den Türmen; eine marode Tribüne zeigt Unkraut und Absperrband.
- Mit einem Finger verschieben, mit zwei Fingern zoomen (am PC Maus ziehen und Mausrad). Die Knöpfe + / − / ⌂ zoomen bzw. setzen die Ansicht zurück.
- Ein Gebäude antippen öffnet ein Fenster mit Infos, den zugehörigen Teams (z. B. Kiosk & Ticketverkauf 4/7) und direkt den Ausbau-Knöpfen.
- Im Sommer kommen vor jeder Vorstellung Autos und Gäste, die Tribüne füllt sich, abends gehen Laternen, Fenster, Lichterkette und Scheinwerfer an und das Ensemble spielt. Dazu Schatten am Tag, Regen, im Winter Schnee, kahle Laubbäume und Rauch aus dem Spielerheim.

## Bauen

Gebaut und saniert wird im Winter: Tribüne, Dach, Brandschutz, Parkplatz, Licht & Ton, Spielfläche, Werkstatt, Fundus, Spielerheim, Büro, Theaterkasse, Kiosk & Fanartikel (bis Stufe 6, +1,20 € pro Gast), Biergarten und Wetterstation.

| Großprojekt | Kosten | Wirkung |
|---|---|---|
| Drehbühne | 150.000 / 300.000 / 600.000 € | +10 % Qualität je Stufe |
| Probenhaus | 250.000 € | jedes Stück braucht 2 Probenwochen weniger |
| Tribünen-Neubau | 800.000 € | +600 Plätze, komplett überdacht, braucht Tribüne Stufe 8 |
| Studiobühne | 120.000 € (×1,8 je Stufe, max. 3) | Kammerspiel an spielfreien Tagen |
| Vereinsjubiläum | 50.000 € + 1.000 € je Prestige | alle 10 Vereinsjahre: +5 Prestige, Stimmung, Publikum und neue Mitglieder |

**Zustand und Sanierung:** Jedes Gebäude verliert pro Jahr 6–10 % Zustand. Unter 50 % wirkt es nur halb, unter 25 % sind Teile gesperrt (zum Beispiel Tribünenplätze). Sanieren kostet 30 % der bisherigen Bausumme mal den Schaden. Eine neue Ausbaustufe hebt den Zustand anteilig.

**Brandschutz-Auflage:** Über 1.000 Plätze braucht es je 1.000 Plätze eine Stufe „Brandschutz & Fluchtwege“. Ältere Spielstände bekommen die nötigen Stufen beim Laden geschenkt (Bestandsschutz).

## Jahreshauptversammlung, Saisonziele und Wettbewerb

- Bis zu 5 Sterne für Auslastung, Qualität, Schuldenfreiheit, Stimmung und Mitgliederentwicklung. Die Sterne zählen als Prestige.
- Titel: Dorfbühne, Heimatbühne (10), Regionalbühne (25), Landesweit bekannt (50), Festspielbühne (80), Legende (120).
- **Saisonziele:** Zu Winterbeginn kommen 3 zufällige Ziele, passend zur Vereinsgröße (Gäste, Sterne, Kritiken, Ergebnis, Mitglieder, ausverkaufte Abende, Zustand der Bauten …). Jedes bringt Geld (3.000 € + 400 € je Prestige, höchstens 25.000 €) und +1 Prestige, alle drei noch einmal Geld, +1 Prestige und Stimmung +5.
- **Wettbewerb in drei Ebenen:** Landespreis → Bundespreis → Europäisches Festival, je 9 Bühnen. Platz 1 steigt auf, die letzten beiden steigen ab. Höhere Ebenen bringen mehr Preisgeld und Publikum (+10 % / +20 %). Die Konkurrenz wird ab 50 Prestige schneller stärker.
- Die Bilanz zeigt ein Kurzfazit, erklärt die Sterne mit Tipps und stellt Einnahmen und Ausgaben als Balken dar. Aufklappbar sind Jahresvergleich, Vorstellungs-Tagebuch, Kritiken und Mitgliederbewegung, Landespreis, Vereinschronik, Rekorde, Erfolge und das Protokoll mit Filter.

## Spätspiel

| Inhalt | Wann | Wirkung |
|---|---|---|
| Uraufführungen (Stufe 6) | ab 90 Prestige | sehr große Stücke mit eigener Komposition, Anziehung ×4 |
| Theaterfestival | ab 60 Prestige, im Winter planen | Spieltage 28–30: Gastbühnen statt eigener Stücke, 22 € je Karte, +2 Prestige; braucht viel Service-Personal |
| Studiobühne | nach dem Bau | Kammerspiel an spielfreien Tagen, eigenes kleines Ensemble |
| Tournee | ab 40 Prestige oder nach einer Tournee-Anfrage, Winterwochen 1–4 | 5 Gastspiele mit einem Stück der letzten Saison, Gage je nach Kritik, +2 Prestige, Stimmung −12 |
| Krisen | ab Jahr 12, etwa eine pro Jahr | Generationenwechsel, behördliche Auflage, Hauptsponsor springt ab, neue Konkurrenz – je zwei Entscheidungen |
| Steigender Anspruch | ab Jahr 15 | Anspruch +0,02 pro Jahr, Genres werden 3 Jahre lang „gemerkt“; ab 120 Mitgliedern +1 % Stress je Mitglied |

## Verein, Casting und Geld (ab 1.5)

- **Casting:** Jedes Mitglied hat ein Talent (0–100). Talent der Hauptrollen bringt bis ±8 % Qualität, Beliebtheit bringt Publikum. Hauptrollen wachsen jedes Jahr (+3).
- **Probenkalender:** Je Probenwoche ein Schwerpunkt (Text, Szenen, Tanz & Gesang, Technik & Kostüm, Durchläufe). Passend zur Probenphase bis +10 % Qualität, „Automatisch“ etwa +5 %.
- **Nachwuchs:** Jugendliche ab Talent 80 sind Nachwuchsstars. Förderung (600 € + 20 € je Prestige, +12 Talent, einmal pro Kind; Talent wächst bis höchstens 95) hält sie im Verein, ungefördert wechseln sie mit 18 zur Hälfte zur Konkurrenz.
- **Anträge:** Ab Jahr 3 stellen Mitglieder in Winterwoche 2 Anträge (Beitragserhöhung, Ehrenamtspauschale, Stückwunsch, Bauprojekt). Zusagen werden bei der JHV geprüft.
- **Spendenkampagne:** Für Großprojekte (1.000 €) sammeln Gäste und Fördermitglieder bis zu 50 % der Baukosten.
- **Kosten:** Versicherung & Verwaltung (40 € je Mitglied, 8 € je Platz, 300 € je Ausbaustufe). Hauptamtliche Kräfte ab 40 Prestige: Geschäftsführung, Bühnenmeister/in, Theaterpädagogik, Marketing.
- **Rücklagen:** Erlaubt sind 2 × laufende Jahresausgaben ohne Bauprojekte (mind. 50.000 €), eine Baurücklage und der Überschuss des Jahres (muss bis zur nächsten JHV verwendet werden). Darüber: Mahnung, im Jahr darauf Verlust der Gemeinnützigkeit (keine Spenden, Förderung, Fördervereinsbeiträge, Kampagnen).
- **Prestigeprojekte:** Bühnenturm (+6 % Qualität), Winterhalle (Wintermärchen ohne Miete, Winterveranstaltungen +50 %), Kostümwerkstatt (Ausstattung −15 %, Nähteam −30 %), Vereinsmuseum (+1 Prestige pro Jahr, Nachfrage +3 %).
- **Festspielpreise und Zusatzvorstellungen:** Preisstufe „Festspiel“ (×1,8, Nachfrage ×0,6) ab 150 Prestige; ab 100 Prestige samstags und sonntags zusätzlich eine Nachmittagsvorstellung (70 % der Abendnachfrage, kostet Kraft).
- **Große Vereine (ab 1.6):** Spielerheim bis Stufe 8 (bis 350 Mitglieder, 110 Jugendliche). Zweitbesetzung je Stück (Hauptrollen + 25 % der Rollen; keine Krankheitsausfälle, 15 % weniger Stress). Zusatzvorstellungen brauchen ein eigenes Service- und Technik-Team. Tournee-Ensemble ab 60 Prestige: spielt samstags auswärts (12 Schauspiel, 4 Technik), nach 4 Gastspielen +2 Prestige. Zweite Kammer-Produktion ab Studiobühne Stufe 2, zusätzlich sonntags nachmittags.
- **Neu in 2.0:** Jeder Verein besteht im Jahr 1 seit 0 Jahren (auch ältere Spielstände). Jubiläum alle 10 Jahre, alle 25 Jahre als große Jubiläumssaison (doppelte Kosten, Festschrift +3 Prestige, Nachfrage +10 % im Sommer). Kulturförderung ab 30 Prestige, je einmal pro Winter: Schultheater (15.000 € + 150 € je Prestige, +1 Prestige, bis 3 Kinder, Publikum +2 %), Nachbarbühne (40.000 € + 400 € je Prestige, +2 Prestige, Stimmung +5), Kulturpreis ab 80 Prestige (100.000 € + 1.000 € je Prestige, +3 Prestige, Publikum +3 %). Mehr Prestige heißt auch höhere Erwartungen.
- **Präsentation:** Premierenabend als Animation (abschaltbar), Kreisanzeiger-Titelseite, Fotoalbum und Vereinsstatistik in der Bilanz, Hinweise beim ersten Mal (abschaltbar).

## Erfolge

46 Erfolge mit je +1 Prestige, zum Beispiel „Ausverkauft!“, „Hymne im Kreisanzeiger“, „Seriensieger“, „Eigener Hit“, „Auf Tournee“, „Goldene Ehrennadel“ und „Legende“. Die Liste steht in der Bilanz.

## Bedienung

| Aktion | Handy | PC |
|---|---|---|
| Pause | ⏸ oben rechts | Leertaste |
| Tabs | Leiste unten | Tasten 1 bis 6 |
| Gelände verschieben / zoomen | ein Finger / zwei Finger | Maus ziehen / Mausrad |
| Fenster schließen | Abbrechen / Fertig | Esc |
| Menü | ☰ | ☰ |

„+1 Woche/Tag“ spult einen Schritt vor, „Premiere“ bzw. „JHV“ springt zum Ende der Phase. Töne lassen sich in den Einstellungen abschalten.

## Spielstand

- Drei Speicherplätze. Der Vereinsname ist frei wählbar und lässt sich in den Einstellungen ändern.
- Das Spiel speichert nach jeder Aktion, nach jeder Woche bzw. jedem Spieltag und wenn die App in den Hintergrund geht.
- Spielstände tragen eine Formatnummer (aktuell 10), damit neue Versionen alte Spielstände übernehmen können. Spielstände aus älteren Versionen werden beim Laden automatisch umgewandelt.
- Im Pausemenü sicherst du den Spielstand mit „Als Datei sichern“. Im Hauptmenü holst du ihn mit „Datei importieren“ auf einen Speicherplatz zurück, auch auf einem anderen Gerät. Das Spiel prüft die Datei vorher und lehnt beschädigte, fremde, manipulierte oder zu große Dateien (über 3 MB) ab. Alle Werte, die später auf Knöpfen landen, werden streng geprüft.
- Ein nicht lesbarer Spielstand wird nicht automatisch gelöscht. Löschen und Überschreiben gehen nur mit Sicherheitsabfrage.
- Der Spielstand liegt im Browser des Geräts (localStorage), nicht auf GitHub. Wer die Browserdaten löscht, löscht den Spielstand.

## Testmodus

Steht oben im Script `DEBUG: true`, erscheint der Tab „Test“ mit Szenarien und Vorspul-Knöpfen. Szenarien laufen in einem Testverein und werden nicht gespeichert.

## Dateien

```
buehne/
├── index.html             das Spiel
├── manifest.webmanifest   App-Angaben für die Installation
├── sw.js                  Offline-Speicher
├── icon-192.png
├── icon-512.png
└── README.md
```

## Update einspielen

1. Auf GitHub den Ordner `buehne/` öffnen.
2. **Add file → Upload files**, die geänderten Dateien hochladen, dann **Commit changes**. Bei einem Update von `index.html` in `sw.js` den Cache-Namen hochzählen (zum Beispiel `buehnenzauber-v17`) und `sw.js` mit hochladen.
3. Nach ein bis zwei Minuten ist die Version online. Die installierte App einmal schließen und wieder öffnen. Die Versionsnummer steht im Hauptmenü.

## Hinweise

- Alle Namen im Spiel sind erfunden: Verein, Mitglieder, Stücke, Nachbarbühnen und Zeitung.
- Grafik und Töne entstehen im Browser. Das Spiel lädt nichts von fremden Servern.

## Versionsverlauf

| Version | Neu |
|---|---|
| 2.3.1 | Cloud-Sync mit Firebase-Projekt verbunden |
| 2.3.0 | Kreisanzeiger-Wochenausgabe auf der Startseite; Wettbewerb mit laufender Tabelle, Tagesform, Profilen der Konkurrenz und ewiger Bestenliste; JHV als Versammlung (Tagesordnung, Entlastung, Wahlen, Anträge mit Abstimmung); Spielstand-Format 10 |
| 2.2.0 | Stimmungsverlauf mit Ursachen, Spielerheim-Räume (8), Stammtisch, Dankeschön-Aktionen, Ehrenamts-Koordination; jede Person in genau einer Produktion, Aushilfe an Abenden des anderen Stücks (80 % Kraft); Cloud-Sync per Firebase (siehe FIREBASE.md); Spielstand-Format 9 |
| 2.1.1 | Stress-Aufschlag großer Vereine höchstens ×1,5 (vorher bis ×3,3) |
| 2.1.0 | Übersichtlicher: Tabs Start, Stücke, Projekte, Verein, Gelände (Karte + Bauen), Bilanz; einklappbare Abschnitte; Bauliste mit Filter „Jetzt möglich“; Tournee-Ensemble bindet seine 16 Leute ab dem Aufstellen; Saisonziel-Geld höchstens 25.000 € je Ziel |
| 2.0.0 | Neuer Name „Applaus im Grünen“, eigenes Logo und eigener SVG-Icon-Satz statt Emojis, verfeinerter Stil; Vereinsalter ab 0 mit großer Jubiläumssaison alle 25 Jahre, Regencapes, Wetterstation, Kulturförderung; Gastspiel-Ereignis wird Tournee-Anfrage, Merchandising geht im Kiosk auf, „Neue Angebote anfordern“, Kostümverkauf und Weihnachtsmarkt-Stand entfallen; strengere Prüfung aller Aktionen und Importe; Spielstand-Format 8 |
| 1.6.0 | „Wintermärchen“ statt „Weihnachtsmärchen“, Spielerheim bis Stufe 8, Zweitbesetzung, Zusatzvorstellungen mit eigenem Team, Tournee-Ensemble, zweite Kammer-Produktion, Handy-Ansicht ohne abgeschnittene Tabellen; Spielstand-Format 7 |
| 1.5.1 | Balancing: Rücklagen ohne Bauprojekte, Festspiel-Preise, Zusatzvorstellungen, Talentförderung einmal pro Kind (max. 95), Ausflug/Helferfest schwächer in großen Vereinen, realistisches Gäste-Ziel; Fixes: Gäste je Stück, Ehrenmitglieder im hohen Alter; Spielstand-Format 6 |
| 1.5.0 | Casting mit Talent, Probenkalender, Nachwuchsstars, Anträge, Spendenkampagnen, Verwaltungskosten und hauptamtliche Kräfte, Rücklagen und Gemeinnützigkeit, vier Prestigeprojekte, Premierenabend, Kreisanzeiger, Fotoalbum, Vereinsstatistik, Hinweise, größeres Gelände; Spielstand-Format 5 |
| 1.4.2 | Gelände komplett neu: realistischer Aufbau mit Tribüne am Hang, eigene Bauform je Gebäude, Symbole und Namensschilder, Wald, Wege, Laternen, Schatten und Abendlicht |
| 1.4.1 | Teams arbeiten nur in ihrer Phase (Kostüme, Nähen, Kulissen, Requisite im Winter; Maske und Service im Sommer), Wintermärchen überlastet nicht mehr; verschobene Vorstellungen werden an Nachholtagen vor der JHV gespielt |
| 1.4.0 | Spätspiel: Zustand und Sanierung, Brandschutz-Auflage, Saisonziele, Wettbewerb in 3 Ebenen mit Auf- und Abstieg, Uraufführungen, Theaterfestival, Studiobühne, Tournee, Krisen ab Jahr 12, steigender Anspruch; strengere Prüfung beim Import; Spielstand-Format 4 |
| 1.3.0 | Tab „Bühne“ als isometrisches Gelände: verschieben, zoomen, Gebäude antippen für Details und Ausbau; Gäste, Autos, Abendlicht, Regen und Schnee |
| 1.2.0 | Vorstände können zurücktreten und austreten, nicht jedes Mitglied nimmt ein Amt an, der Autopilot besetzt keine Ämter mehr; Erwachsene mit Alter (Ruhestand ab 70, Ehrenmitglied ab 75); Kinder ab 4 als Statisten; Alter und Vereinsjahre überall sichtbar; Spielstand-Format 3 |
| 1.1.0 | Jugendgruppe mit Namen und Alter (ab 13 halbe Kraft), Wochentage und spielfreie Tage, Ticketpreise, Wetterbericht mit Verschieben, Hauptrollen mit Beliebtheit und Rollenwünschen, Gastspiele, Vereinsausflug, Wintermärchen, 28 Erfolge, Spielstand als Datei, neue Bilanz mit Diagrammen; Spielstand-Format 2 |
| 1.0.0 | Erste fertige Version: Hauptmenü, drei Speicherplätze, Einstellungen, Anleitung, Sounds, Tab „Bühne“, Ereignisse, Premierenkritik, Eigenproduktion, Winterveranstaltungen, Großprojekte, Mitglieder mit Namen und Ehrungen, Landespreis |
