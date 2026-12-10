# Cloud-Sync für „Wall & Fachwerk“ einrichten

Wall & Fachwerk nutzt dasselbe Firebase-Projekt wie „Applaus im Grünen“ (`buehne-6fb88`). Anmeldung und Konten sind schon eingerichtet. Du musst nur **einmal die Firestore-Regeln erweitern**, sonst meldet das Spiel beim Abgleich „Keine Berechtigung“. Dauer: ca. 2 Minuten.

## 1. Firestore-Regeln ergänzen
1. <https://console.firebase.google.com> öffnen → Projekt **buehne-6fb88**.
2. Links **Build → Firestore Database** → Reiter **Regeln**.
3. Den Block für `wallfachwerk` **vor** die letzte Zeile `match /{document=**} { … }` einfügen. Komplett sieht es dann so aus:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Applaus im Grünen: jede Person sieht und ändert nur ihre eigenen Spielstände
    match /spieler/{uid}/spielstaende/{slot} {
      allow read, delete: if request.auth != null && request.auth.uid == uid;
      allow create, update: if request.auth != null && request.auth.uid == uid
        && slot in ['slot1', 'slot2', 'slot3']
        && request.resource.data.app == 'buehnenzauber'
        && request.resource.data.daten is string
        && request.resource.data.daten.size() < 900000;
    }
    // Wall & Fachwerk: ein Dokument pro Konto mit Sternen, Rekorden und Einstellungen
    match /wallfachwerk/{uid} {
      allow read, delete: if request.auth != null && request.auth.uid == uid;
      allow create, update: if request.auth != null && request.auth.uid == uid
        && request.resource.data.keys().hasOnly(['app', 'v', 'version', 'savedAt', 'daten'])
        && request.resource.data.app == 'wallfachwerk'
        && request.resource.data.daten is string
        && request.resource.data.daten.size() < 20000;
    }
    match /{document=**} { allow read, write: if false; }
  }
}
```

Falls deine Regeln für Applaus inzwischen anders aussehen: den Applaus-Teil so lassen, wie er bei dir ist, und nur den Block `match /wallfachwerk/{uid} { … }` ergänzen.

4. **Veröffentlichen** klicken.

## 2. Prüfen (sollte schon passen)
- **Authentication → Anmeldemethode**: „E-Mail-Adresse/Passwort“ ist aktiv.
- **Authentication → Einstellungen → Autorisierte Domains**: `christopherwenger2812.github.io` steht drin. Das braucht auch „Passwort vergessen“, damit der Link in der Mail zurück ins Spiel führt.
- Optional: **Authentication → Vorlagen → Passwort zurücksetzen** → Sprache „Deutsch“, damit die Mail deutsch ist.

## 3. Benutzen
Hauptmenü → **Einstellungen → Cloud-Sync** → E-Mail und Passwort.
- Hast du schon ein Konto bei „Applaus im Grünen“, einfach **Anmelden**. Sonst **Konto anlegen**.
- **Passwort vergessen**: E-Mail eintragen und antippen. Firebase schickt eine Mail mit einem Link zum Setzen eines neuen Passworts. Das neue Passwort gilt dann für beide Spiele.
- Abgeglichen wird beim Anmelden, beim Start (wenn du angemeldet bist), ein paar Sekunden nach jedem Level, beim Verlassen der App und über **Jetzt abgleichen**.
- Es wird **zusammengeführt**, nicht überschrieben: Pro Level zählen immer die meisten Sterne, beim Endlosmodus der beste Rekord. Ton und Schwierigkeit kommen vom Gerät, auf dem sie zuletzt geändert wurden.
- Ohne Internet läuft alles normal weiter; abgeglichen wird beim nächsten Mal.

## Was gespeichert wird
Nur Sterne, Endlos-Rekorde, Ton an/aus und die gewählte Schwierigkeit (wenige hundert Byte). Keine laufenden Partien.

Die Werte in `FIREBASE` im Spiel (apiKey, projectId …) sind kein Geheimnis, sie stehen in jeder Firebase-Web-App im Klartext. Geschützt wird über die Regeln oben.
