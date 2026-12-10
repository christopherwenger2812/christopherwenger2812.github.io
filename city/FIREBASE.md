# Cloud-Sync für „Horizont City“ einrichten

Horizont City nutzt dasselbe Firebase-Projekt wie „Applaus im Grünen“ und „Wall & Fachwerk“ (`buehne-6fb88`). Anmeldung und Konten sind schon eingerichtet. Du musst nur **einmal die Firestore-Regeln erweitern**, sonst meldet das Spiel beim Abgleich „Keine Berechtigung“. Dauer: ca. 2 Minuten.

## 1. Firestore-Regeln ergänzen
1. <https://console.firebase.google.com> öffnen → Projekt **buehne-6fb88**.
2. Links **Build → Firestore Database** → Reiter **Regeln**.
3. Den Block für `horizontcity` **vor** die letzte Zeile `match /{document=**} { … }` einfügen. Deine bestehenden Blöcke für Applaus und Wall & Fachwerk bleiben, wie sie sind:

```
    // Horizont City: Erfolge/Einstellungen je Konto, dazu bis zu drei Spielstände
    match /horizontcity/{uid} {
      allow read, delete: if request.auth != null && request.auth.uid == uid;
      allow create, update: if request.auth != null && request.auth.uid == uid
        && request.resource.data.keys().hasOnly(['app', 'savedAt', 'ach', 'settings'])
        && request.resource.data.app == 'horizontcity'
        && request.resource.data.ach is string && request.resource.data.ach.size() < 20000
        && request.resource.data.settings is string && request.resource.data.settings.size() < 2000;

      match /slots/{slot} {
        allow read, delete: if request.auth != null && request.auth.uid == uid;
        allow create, update: if request.auth != null && request.auth.uid == uid
          && slot in ['slot1', 'slot2', 'slot3']
          && request.resource.data.keys().hasOnly(['app', 'v', 'version', 'savedAt', 'pop', 'day', 'map', 'daten'])
          && request.resource.data.app == 'horizontcity'
          && request.resource.data.daten is string
          && request.resource.data.daten.size() < 900000;
      }
    }
```

4. **Veröffentlichen** klicken.

## 2. Prüfen (sollte schon passen)
- **Authentication → Anmeldemethode**: „E-Mail-Adresse/Passwort“ ist aktiv.
- **Authentication → Einstellungen → Autorisierte Domains**: `christopherwenger2812.github.io` steht drin (auch für „Passwort vergessen“).

## 3. Benutzen
Hauptmenü oder Pause → **Einstellungen → Cloud-Sync** → E-Mail und Passwort.
- Hast du schon ein Konto bei Applaus oder Wall & Fachwerk: einfach **Anmelden**. Sonst **Konto anlegen**.
- Abgeglichen wird beim Anmelden, beim Start (wenn du angemeldet bist), höchstens alle 2 Minuten nach dem automatischen Speichern, beim Verlassen der App und über **Jetzt abgleichen**.
- Pro Speicherplatz gewinnt der neuere Stand. Wurde seit dem letzten Abgleich auf **beiden** Geräten gespielt, fragt das Spiel, welcher Stand bleiben soll (mit Datum, Einwohnern und Spieltag).
- Erfolge werden zusammengeführt, Einstellungen kommen vom Gerät, auf dem sie zuletzt geändert wurden.
- Löschst du einen Speicherplatz, während du angemeldet bist, wird er auch in der Cloud gelöscht.
- Ohne Internet läuft alles normal weiter; abgeglichen wird beim nächsten Mal.

## Was gespeichert wird
Die drei Spielstände (je bis ca. 900 KB, eine Stadt mit 5.000 Einwohnern hat etwa 150 KB), die Erfolge und die Einstellungen. Spielstände aus der Cloud werden vor dem Laden genauso geprüft wie ein Datei-Import.

Die Werte in `FIREBASE` im Spiel (apiKey, projectId …) sind kein Geheimnis, sie stehen in jeder Firebase-Web-App im Klartext. Geschützt wird über die Regeln oben.
