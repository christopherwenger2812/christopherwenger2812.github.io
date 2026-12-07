# CLAUDE.md – App „Tagwerk“

Diese Datei beschreibt meine persönliche All-in-One-App „Tagwerk“ (früher „Alltag“ bzw. „Christopher's Space“) und legt fest, wie Claude daran weiterarbeitet. Sie gilt für jede Sitzung in diesem Projekt.

## Worum es geht
- Persönliche App für mich und meine Freundin: Heute-Übersicht, Kalender, Aufgaben mit Routinen, Notizen, Einkauf (Bring!-Stil) mit Vorrat, Rezepte mit Wochenplan, Geburtstage, Haushaltsbuch mit Verträgen, Verbrauch mit Raumklima, Wetter (als Fenster), Tresor (Passwörter) und Einstellungen.
- Läuft als einzelne HTML-Datei (`index.html`, ca. 12.000 Zeilen) auf PC und Android-Handy (Chrome).
- Hosting über GitHub Pages im Repo `christopherwenger2812.github.io`, Ordner `alltag/`. Läuft als PWA mit `sw.js` (offline-fähig).

## Technik
- Alpine.js 3 (`x-data="organizerApp()"` auf `<body>`), Tailwind CSS (fertig gebaut in `lib/tailwind.css`, kein CDN-Ersatz mehr), Font Awesome 6, Schriften Instrument Sans (Text) und Fraunces (Überschriften).
- Bibliotheken liegen lokal in `lib/` mit CDN-Fallback per `onerror`. Diese Struktur beibehalten.
- Kein Build-Schritt in der App. Nach neuen Oberflächenelementen `lib/tailwind.css` neu erzeugen (Anleitung in `lib/LIESMICH.txt`).
- Version steht in `<meta name="app-version" content="JJJJ.MM.TT-N">`. Bei jeder Änderung erhöhen.
- Bei Änderungen an zwischengespeicherten Dateien den Cache-Namen in `sw.js` erhöhen (`tagwerk-cache-vN`). `sw.js` löscht nur eigene Speicher (`space-`/`tagwerk-cache-`).

## Aufbau der Datei
- Oben: `<head>`, Theme/Config-Vorladen, Styles (Themen Papier, Kalk, Moos, Tinte, Nacht; Farbwelten pro Bereich über `data-area`).
- Mitte: Bereiche als `<section x-show="activeTab === '…'">`. Tabs: `today`, `calendar`, `todos` (mit Umschalter Aufgaben | Routinen), `notes`, `birthdays`, `haushalt` (Umschalter Buchungen | Verträge), `recipes`, `usage`, `shopping`, `passwords`, `settings`. Wetter ist ein Fenster (`showWetter`). Danach die Modals.
- Unten im `<script>`: Hilfsfunktionen, Normalisierer (`normEvent`, `normTodo`, `normShop`, `normRecipe`, `normNote`, `normMeter`, `normReading`, `normRoutine`, `normGeb`, `normBuchung`, `normKat`, `normFix`, `normVertrag` …), Schnell-Eingabe (`schnellLesen`, `geldLesen`, `gebLesen`), Produktkatalog, Rezept-Import, Sync (`SYNC_COLLECTIONS`), Tresor-Verschlüsselung inkl. Fingerabdruck (PRF), `SYNC_SCRIPT` (Google Apps Script), danach `organizerApp()`.
- Vor Änderungen per Suche die richtige Stelle finden, statt die ganze Datei zu lesen.

## Daten & Speicherung
- Alles in `localStorage` mit Präfix `organizer_` (z. B. `organizer_todos`, `organizer_geburtstage`, `organizer_buchungen`, `organizer_hhkat`, `organizer_fixkosten`, `organizer_vertraege`, `organizer_cfg`, `organizer_vault`).
- Nur auf dem Gerät (nicht abgeglichen): `organizer_bio_<tresor>` (Fingerabdruck), `organizer_klima_verlauf`, `organizer_leck_zuletzt`.
- Lesen über `readJSON(key, fallback)`, Speichern über `saveAllData()` bzw. `persistCfg()`/`saveCfg()`.
- Jeder Datentyp hat einen `norm…`-Normalisierer. Neue Felder dort mit Standardwert ergänzen.
- Sicherung: `exportData()` / `importData()` / `sicherungsDaten()` (version: 3). Neue Datentypen in Export, Import, `SYNC_COLLECTIONS`, `normIncoming` und `applySnapshotReplace` aufnehmen.
- Papierkorb (`organizer_papierkorb`, `PK_ARTEN`, `pkRein`): Neue Bereiche nutzen ihn.
- Feste Buchungen: Kennung `fx-<id>-<datum>` bzw. Vertrag `vt-<id>`; `gebuchtBis` verhindert Doppelte und wiederkehrende gelöschte Buchungen.
- Niemals Daten stillschweigend löschen oder inkompatibel machen. Bei Formatänderungen eine Migration einbauen.

## Sync, Tresor & Sicherheit
- Abgleich Ende-zu-Ende-verschlüsselt über Google-Apps-Script/Drive oder Firebase/Firestore (PeerJS ist entfernt). Die Verschlüsselung darf nicht aufgeweicht werden.
- Tresor: AES-GCM, Master-Passwort nur im Speicher. Fingerabdruck nur über Passkey mit PRF; der eingewickelte Schlüssel bleibt auf dem Gerät, alle 14 Tage einmal das Master-Passwort. Nichts davon unverschlüsselt speichern, loggen oder weitergeben.
- Keine Zugangsdaten, API-Keys oder Tokens in den Code. Ausnahme auf Wunsch: Firebase-Web-apiKey/projectId. Tuya-Zugang nur in den Script-Eigenschaften (`TUYA_ID`, `TUYA_SECRET`, `TUYA_REGION`).
- Script-Aktionen für Mails, Kalender und Raumklima nur für den Besitzer-Raum (`NUR_BESITZER_`).
- `SYNC_SCRIPT` nur ändern, wenn nötig, und mir sagen, dass ich es neu bereitstellen muss.

## Bestehende Schnittstellen
- Rezept-Import per JSON: versteht `rezepte`/`recipes`/`gerichte`, Felder `titel`, `portionen`, `zeit`, `zutaten`, `zubereitung`, `notiz`, `tipps`, `tag` (Wochentag, auch für kommende Wochen) sowie `einkaufsliste` mit `name`/`menge`. Bleibt abwärtskompatibel.
- Gleiche Rezepttitel werden beim Import überschrieben, Einkaufsartikel nicht doppelt angelegt.
- Schnell-Eingabe: Datum/Uhrzeit → Termin, Lebensmittel → Einkauf, „12,50 € Tanken“ / „+ 2000 Gehalt“ → Haushaltsbuch, „Anna Geburtstag 12.3.“ → Geburtstage, mehrere Zeilen → mehrere Aufgaben.

## Sprache & Kommunikation
- Immer auf Deutsch antworten. Code-Kommentare ebenfalls Deutsch (erklären, warum).
- Kurz und knapp: zuerst das Ergebnis. Nach einer Änderung: was, wo, wie testen – in max. 3 Zeilen.
- Ganze Dateien als Datei liefern, nicht in den Chat kopieren.

## Skills
Passende Skills aktiv nutzen: prototype, planning-and-task-breakdown, diagnosing-bugs, performance-optimization, code-simplification, ponytail, frontend-design/impeccable, security-and-hardening (Pflicht bei Tresor, Sync, Verschlüsselung, Eingaben von außen), dataviz, humanizer, grilling, handoff, caveman.

## Arbeitsweise
- Vor jeder Änderung die betroffenen Stellen lesen. Minimal-invasiv ändern.
- Bestehende Funktionen dürfen nicht kaputtgehen. Vor Entfernen oder Umbauen fragen.
- Nichts selbst entscheiden – immer nachfragen. Vorher prüfen, ob es eine Funktion schon gibt.
- Ehrlich bleiben: Risiken, Fehler oder bessere Lösungen offen ansprechen.

## Gestaltung & Bedienung
- Mobile-first, große Tippflächen, kein Hover-only, Hoch- und Querformat.
- Bausteine wiederverwenden: `btn`, `btn-soft`, `btn-primary`, `icon-btn`, `field`, `chip`, `seg`, `prow`, `label`, `muted`, `inner`, `switch`; `toast()`, `askBox()`/`ask()`, Datumsauswahl über `pickDate()`.
- Neue Bereiche bekommen eine eigene Farbwelt über `data-area`. Alle Themen (hell und dunkel) prüfen.

## Testen
- Nach Änderungen: Datei lädt fehlerfrei, Alpine-Ausdrücke passen zu Zuständen/Methoden, Sync-Script besteht `node --check`.
- Datums- und Wochenlogik wirklich durchrechnen. Was nicht getestet werden konnte, ausdrücklich sagen.

## Git & Dateien
- Commits und Pushes nur auf ausdrückliche Anweisung. Keine Dateien löschen oder überschreiben, ohne zu fragen.

## Was Claude NICHT tun soll
- Keine ungefragten neuen Features, Frameworks, Build-Tools oder externen Dienste.
- Keine Platzhalter oder „TODO“ abliefern. Nicht behaupten, etwas sei getestet, wenn es das nicht ist.
