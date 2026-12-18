# Heimklima – Tests

Die Tests laufen nur auf dem Rechner. Die App selbst braucht sie nicht, und der Service-Worker lädt sie nicht.

## Voraussetzungen

- Node.js (für den Script-Test)
- Python 3 mit Playwright: `pip install playwright` und dann `playwright install chromium`

## Alles auf einmal

```sh
cd heimklima/tests
sh alle.sh
```

`alle.sh` startet für die Browser-Tests selbst einen kleinen Webserver auf Port 8765 im Repo-Hauptordner und beendet ihn danach wieder. Bildschirmfotos landen in `tests/bilder/`.

## Einzeln

- **Script:** `node script.test.js` lädt `heimklima-script.gs` und `gemeinsam.js` in einen Nachbau von Apps Script, mit einem nachgebauten Tuya und Telegram. Geprüft werden unter anderem die Signatur, die Raumreihenfolge aus Tuya, Außentemperatur, Schimmel, Wochenbericht, Telegram-Befehle (inkl. /boost, /urlaub, /stumm, /licht), Fenster-Automation mit Rückstellung, Nachtheizung, Gradtage, Gerätezustand, der Zugang mit Gerätemarken, der 2-Minuten-Zwischenspeicher, der Wächter und die Automationen.
- **App im Browser:** Erst `python3 -m http.server 8765` im Repo-Hauptordner starten, dann zum Beispiel `python3 test-fb.py` aus diesem Ordner aufrufen. Script, Firebase und Telegram sind in den Tests nachgebaut, es geht nichts ins Netz.

| Datei | Prüft |
|---|---|
| test-app2.py | Einrichten, Statuszeile, Raum-Blatt, Schalten, eigene Seiten |
| test-ausbau.py | Hinweise (Batterie, offline), Abwesend/Zurück, Automationen, Fenster-Erkennung, Urlaubsmodus |
| test-einst.py | Einstellungen als Liste mit Unterseiten, Tuya-Status, Telegram |
| test-fb.py | Abgleich über das Tagwerk-Konto, Konflikte, Umzug vom alten Projekt |
| test-ziehen.py | Kacheln per Ziehen umsortieren |
| test-v6.py | Raumkacheln, Soll-Spannen, Tuya-Kontingent, neues Passwort in Tagwerk |
| test-v7.py | Hinweise zu warm/kalt/Frost, Niemand da, Lampen per Szene, Homeoffice, Raumvergleich |
| test-v8.py | Außentemperatur, Lüft-Empfehlung, Schimmel, Wetter-Einstellungen, Wochenbericht, Telegram-Befehle, Tuya-Ablaufdatum, Gerätezustand, Grundriss |
| test-v9.py | Urlaub mit Rückkehr, Heizgrenze und Hitze, Fenster-Automation, Nachts geheizt, Gas je Heizgradtag (Tagwerk-Zähler), Raumkachel auf eigenen Seiten |
| test-teil.py | Beim Tippen wird nur die betroffene Raumkachel neu gebaut, Fokus und Escape im Blatt, Raumreihenfolge |

Die Browser-Tests bauen aufeinander auf (`exec` der Hilfen aus test-app2.py usw.). Deshalb immer aus diesem Ordner starten.
