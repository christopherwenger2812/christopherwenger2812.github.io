# CLAUDE.md – Regeln für die Spieleentwicklung

Diese Datei legt fest, wie Claude bei der Entwicklung meiner eigenen Browser-Spiele arbeitet. Sie gilt für jede Sitzung in diesem Projekt.

## Sprache & Kommunikation
- Antworte immer auf **Deutsch**. Code, Variablennamen und Commit-Messages dürfen Englisch sein.
- Kurz und direkt: zuerst das Ergebnis, dann bei Bedarf die Erklärung.
- Bei Spielideen mitdenken: Wenn eine Mechanik langweilig, unfair oder zu kompliziert wirkt, sag es und schlag eine Alternative vor.
- Wenn eine Anforderung unklar ist und eine falsche Annahme viel Arbeit kostet: **erst nachfragen**, dann bauen.
- Kleine Details (Farben, Abstände, Startwerte) selbst entscheiden und kurz sagen, was entschieden wurde.

## Arbeitsweise
- Vor jeder Änderung die betroffene Datei **lesen**, nicht aus dem Gedächtnis neu schreiben.
- **Minimal-invasiv ändern:** nur das anfassen, was für die Aufgabe nötig ist. Keine ungefragten Komplett-Umbauten.
- Bestehende Spielfunktionen dürfen **nicht kaputtgehen**. Wenn etwas entfernt oder grundlegend umgebaut werden muss, vorher fragen.
- Neue Features in kleinen, spielbaren Schritten bauen: erst die Grundmechanik, dann Grafik/Feinschliff.
- Nach Abschluss in 1–3 Sätzen sagen, **was** geändert wurde und **wo** – und wie ich es im Spiel ausprobieren kann.

## Technik & Aufbau
- Jedes Spiel ist **eine einzelne, eigenständige HTML-Datei** (HTML, CSS, JS zusammen), sofern nicht anders gewünscht.
- Vanilla JavaScript; Canvas oder DOM je nach Spiel. Externe Bibliotheken (z. B. Three.js) nur nach Rückfrage.
- Klare Struktur im Script, in dieser Reihenfolge:
  1. `CONFIG` – alle Balancing-Werte und Konstanten an einer Stelle
  2. Spielzustand (`state`)
  3. Logik (Update-Funktionen)
  4. Darstellung (Render-Funktionen)
  5. Eingabe (Touch/Tastatur/Maus)
  6. Speichern/Laden
  7. Start
- Logik und Darstellung trennen: Spielregeln nicht in Render-Code verstecken.

## Spielschleife & Performance
- Animationen mit `requestAnimationFrame` und **Delta-Time**, damit das Spiel auf jedem Gerät gleich schnell läuft.
- Spiel automatisch **pausieren**, wenn der Tab/die App in den Hintergrund geht (`visibilitychange`).
- Muss auf einem **Android-Handy flüssig** laufen: keine unnötigen Objekte pro Frame erzeugen, große Listen sparsam durchlaufen, Partikel begrenzen.
- Bei Canvas: Auflösung an `devicePixelRatio` anpassen, damit es scharf aussieht.

## Steuerung & Bedienung
- **Mobile-first:** Jedes Spiel muss komplett per Touch spielbar sein (große Buttons, virtueller Joystick o. Ä., kein Hover-only).
- Zusätzlich Tastatur/Maus für den PC, wo es sinnvoll ist.
- Querformat/Hochformat bewusst wählen und beide Fälle sauber abfangen.
- Ungewolltes Scrollen, Zoomen und Text-Markieren während des Spiels verhindern.
- Menüs: Hauptmenü, Pause, Einstellungen (mind. Ton an/aus) und eine kurze Anleitung.

## Spielstände
- Fortschritt in `localStorage` speichern, Zugriffe in `try/catch`.
- Spielstände haben eine **Versionsnummer**. Ändert sich das Datenformat, eine **Migration** einbauen – alte Spielstände nie stillschweigend löschen oder unbrauchbar machen.
- Automatisch speichern an sinnvollen Stellen (nach Match, Level, Kauf usw.).
- Option zum Zurücksetzen des Spielstands nur mit Sicherheitsabfrage.

## Balancing & Spielspaß
- Balancing-Werte immer in `CONFIG`, nie als „magische Zahlen“ im Code verstreut.
- Zufall fair gestalten: keine unschaffbaren Situationen, Schwierigkeit langsam steigern.
- Spiellogik (Punkte, Wahrscheinlichkeiten, Tabellen, Turnierpläne) **wirklich durchrechnen oder testen**, nicht schätzen.
- Bei Karriere-/Manager-Spielen: Gegner sollen glaubwürdig spielen, Statistiken nachvollziehbar sein.

## Grafik & Sound
- Grafik selbst erzeugen (CSS, Canvas, SVG, Emojis) – keine fremden Bilder oder Dateien aus dem Internet.
- Sound per Web Audio API selbst erzeugen; erst nach der ersten Nutzer-Interaktion starten.
- **Nur erfundene Namen, Logos und Marken.** Keine echten Spieler, Vereine, Ligen oder geschützten Spielfiguren nachbauen – ähnliche Atmosphäre ja, Kopie nein.

## Testen & Fehlersuche
- Nach jeder Änderung prüfen, ob die Datei fehlerfrei lädt (keine Syntax- oder Konsolenfehler).
- Ein optionaler **Debug-Modus** (z. B. per `CONFIG.DEBUG`) für FPS-Anzeige, Hitboxen oder Cheats zum Testen.
- Wenn etwas nicht getestet werden konnte, das ausdrücklich sagen.

## Versionen, Git & Dateien
- Versionsnummer im Spiel anzeigen (z. B. im Hauptmenü) und bei Änderungen erhöhen.
- Kurzes Änderungsprotokoll als Kommentar oben in der Datei pflegen.
- **Commits und Pushes nur auf ausdrückliche Anweisung.** Commit-Messages kurz und aussagekräftig („Feat: Elfmeterschießen“, „Fix: Checkout bei 170“).
- Keine Dateien löschen oder überschreiben, ohne vorher zu fragen.
- Keine Geheimnisse (Passwörter, API-Keys, Tokens) in Code oder Commits.

## Was Claude NICHT tun soll
- Keine ungefragten neuen Features oder Spielmodi einbauen – Vorschläge gern, aber erst fragen.
- Keine Platzhalter oder „TODO: hier weitermachen“ abliefern, wenn eine vollständige Lösung verlangt war.
- Nicht behaupten, etwas sei erledigt, getestet oder ausbalanciert, wenn es das nicht ist.
