# Cloud-Sync für „Hammer & Hort“

Hammer & Hort nutzt dasselbe Firebase-Projekt wie „Applaus im Grünen“ (`buehne-6fb88`) und dasselbe Firestore-Dokument wie der Vorgänger „Wall & Fachwerk“ (`wallfachwerk/{uid}`). **Du musst nichts neu einrichten**, wenn die Regel für `wallfachwerk` schon eingetragen ist.

Im Dokument steht jetzt `game: "hammerhort"`. Ein alter Wall-&-Fachwerk-Stand in der Cloud wird ignoriert und beim ersten Abgleich durch den neuen Stand ersetzt.

## Falls die Regel noch fehlt
1. <https://console.firebase.google.com> → Projekt **buehne-6fb88** → **Firestore Database** → **Regeln**.
2. Diesen Block **vor** die letzte Zeile `match /{document=**} { … }` setzen und **Veröffentlichen**:

```
    match /wallfachwerk/{uid} {
      allow read, delete: if request.auth != null && request.auth.uid == uid;
      allow create, update: if request.auth != null && request.auth.uid == uid
        && request.resource.data.keys().hasOnly(['app', 'v', 'version', 'savedAt', 'daten'])
        && request.resource.data.app == 'wallfachwerk'
        && request.resource.data.daten is string
        && request.resource.data.daten.size() < 20000;
    }
```

Ohne diese Regel meldet das Spiel beim Abgleich „Keine Berechtigung“.

## Prüfen
- **Authentication → Anmeldemethode**: „E-Mail-Adresse/Passwort“ ist aktiv.
- **Authentication → Einstellungen → Autorisierte Domains**: `christopherwenger2812.github.io` steht drin (nötig für „Passwort vergessen“).

## Benutzen
Hauptmenü → **Einstellungen → Cloud-Sync**: Anmelden, Konto anlegen oder Passwort vergessen. Dasselbe Konto wie bei „Applaus im Grünen“ funktioniert.
- Abgeglichen wird beim Anmelden, beim Start (wenn angemeldet), ein paar Sekunden nach jedem Level oder Lauf, beim Verlassen der App und über **Jetzt abgleichen**.
- **Zusammenführen statt Überschreiben**: Pro Level zählen die meisten Sterne, beim Tiefen Lauf der beste Rekord und die meisten gesammelten Erzsplitter. Schmiede, Ton und Schwierigkeit kommen vom Gerät, auf dem sie zuletzt geändert wurden.

## Was gespeichert wird
Sterne, Lauf-Rekorde, Erzsplitter aus Läufen, Schmiede-Stufen, Ton und Schwierigkeit (wenige hundert Byte). Keine laufenden Partien.
