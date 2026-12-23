# Checkout: Darts-Karriere

Darts-Karrierespiel fürs Handy, vom ersten Jugendturnier bis zur Weltmeisterschaft. Das ganze Spiel steckt in einer HTML-Datei und läuft im Browser. Checkout ist der Neuaufbau von „Oche Stars“ (Version 1 bis 39).

**Spielen:** https://christopherwenger2812.github.io/darts/

## Werfen: ruhige Hand

1. Finger aufs Board legen. Das Fadenkreuz erscheint etwas über dem Finger.
2. Das Fadenkreuz driftet. Mit kleinen Bewegungen dagegenhalten.
3. Der Treffer-Kreis zieht sich zusammen und wird blau: der beste Moment. Zu langes Halten macht die Hand zittrig.
4. Loslassen wirft. Der Dart landet zufällig im Kreis.

Am PC: Maustaste halten und loslassen, oder Leertaste halten und mit den Pfeiltasten zielen.

| Wert | Wirkung |
|---|---|
| Präzision | Größe des Kreises, Ruhe des Fadenkreuzes |
| Konstanz | Länge der ruhigen Phase |
| Scoring | kleinerer Kreis auf Triple-Feldern |
| Doppel | kleinerer Kreis beim Checken |
| Nerven | weniger Drift und Zittern unter Druck |
| Ausdauer | weniger Ermüdung in langen Matches |

## Karriere

- **Drei Termine pro Woche:** Turnier (1 bis 3 Termine), Training, Pause, Sponsor und Medien, Ligaspiel, Lernen. Bis 16 belegt die Schule einen Termin.
- **193 Turniere** im Kalender mit 24 Wochen: Jugend, Junior Tour, Amateure, Development und Challenge Tour, Q-School, Pro Tour, Euro Tour, Majors, WDB, Nationen-Cups, Frauen-Turniere.
- **Alle eigenen Matches spielst du selbst.** Gegner-Aufnahmen lassen sich mit dem Schnellvorlauf abkürzen. Ein laufendes Karriere-Match geht beim Schließen der App nicht verloren.
- **Training** verbessert die geübten Werte direkt. Talent und Alter begrenzen das Tempo. Seltene Skillpunkte schalten 12 Spezial-Fähigkeiten frei.
- **Tour Card** für 2 Saisons, Verlust außerhalb der Top 64.
- **Rivalen** entstehen aus engen Spielen und kühlen wieder ab. Interviews mit Folgen, Ereignisse, Schlagzeilen.
- **Umfeld:** Trainer mit Wochengehalt, Trainingsraum mit 9 Stufen, Nachwuchs-Akademie (bis 17) und eigene Darts-Akademie mit Zusatztraining, Kneipe, Manager und Packs (3 pro Saison).
- Vereinsligen, Darts-Werkstatt, Walk-on (auch mit eigener Musik), Caller, Album, Saison-Gala, Weltrekorde, Erfolge.

## Ohne Karriere

Schnelles Spiel gegen die KI und 2-Spieler-Match mit 501, 301, 701, Cricket, Killer, Bermuda und Around the World, dazu Geister-Duell und Party-Turnier für 3 bis 8 Personen.

## Spielstand

- Der Spielstand liegt im Browser. Zum Saisonstart wird automatisch eine Sicherung angelegt.
- **Stände aus Oche Stars 3.x** werden beim ersten Start übernommen. Der alte Stand bleibt unverändert auf dem Gerät.
- **Datei oder Code:** Mehr, Spielstand sichern und laden. Codes aus 3.x funktionieren auch.
- **Cloud:** Mehr, Cloud. Gleiches Konto wie bei den anderen Spielen. Der weiter fortgeschrittene Stand gewinnt.

## Dateien

```
darts/
├── index.html             das Spiel
├── sw.js                  Offline-Speicher (folgt der Version)
├── manifest.webmanifest   App-Name und Icons
├── icon-192.png, icon-512.png
├── README.md
└── audio/caller/          Caller-Sprachdateien (unverändert)
```

## Nachjustieren

Alle Balancing-Werte stehen im Block `CONFIG` am Anfang des Scripts:

| Block | Inhalt |
|---|---|
| `SIGMA`, `SIGMA_D` | Streuung je Stärke, für dich und die KI |
| `AIM` | Wurf-Steuerung: `hand` (dein Kreis gegenüber der KI), `settle` (Zeit bis ruhig), `calmBase` und `calmKon` (ruhige Phase), `driftBase` und `driftPra` (Drift), `offset` (Abstand zum Finger) |
| `PRESSURE` | Druck beim Checken, im Entscheidungsleg, im Finale |
| `WEEK` | Termine, Frische, Medien |
| `GROW` | Zuwachs durch Training und Matches |
| `TEAM`, `PACKS` | Trainer, Trainingsraum, Akademien, Kneipe, Manager, Packs |
| `RIVAL`, `SIM`, `MONEY`, `MIGRATE` | Rivalen, Gegner-Entwicklung, Geld, Übernahme aus 3.x |

https://christopherwenger2812.github.io/darts/?debug=1 zeigt FPS, Streuung, Drift und Speicherzeit.

## Update einspielen

Auf GitHub im Ordner `darts/` die geänderten Dateien hochladen. Bei jeder neuen Version `VERSION` am Anfang des Scripts erhöhen, der Offline-Speicher folgt automatisch.

## Hinweise

Alle Spieler, Turniere, Verbände und Marken sind erfunden, die Städte sind echt. Grafik und Ton entstehen im Browser, es wird nichts von fremden Servern geladen.

## Versionen

| Version | Neu |
|---|---|
| 4.1.0 | Wieder dabei: Trainer, Trainingsraum, Akademien, Kneipe, Manager und Packs |
| 4.0.0 | Neuaufbau als „Checkout“: neue Oberfläche, Wurf-Steuerung „ruhige Hand“, Wochenplanung, neue Entwicklung, wechselnde Rivalen, Übernahme der Stände aus 3.x |
| 1 bis 39 | „Oche Stars“ |
