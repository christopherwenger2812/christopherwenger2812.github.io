# Cloud-Sync für „Applaus im Grünen“ einrichten

Damit werden deine Spielstände zwischen Handy und PC abgeglichen. Anmeldung mit E-Mail und Passwort. Einmalig ca. 10 Minuten.

## 1. Firebase-Projekt anlegen
1. <https://console.firebase.google.com> öffnen, mit deinem Google-Konto anmelden.
2. **Projekt hinzufügen** → Name z. B. `meine-spiele` → Google Analytics kannst du ausschalten → **Projekt erstellen**.

## 2. Anmeldung per E-Mail einschalten
1. Links **Build → Authentication** → **Jetzt starten**.
2. Reiter **Anmeldemethode** → **E-Mail-Adresse/Passwort** → aktivieren → **Speichern**.
3. Reiter **Einstellungen → Autorisierte Domains** → **Domain hinzufügen** → `christopherwenger2812.github.io`.

## 3. Datenbank anlegen
1. Links **Build → Firestore Database** → **Datenbank erstellen**.
2. Standort `eur3 (europe-west)` wählen → **Im Produktionsmodus starten**.
3. Reiter **Regeln**, alles ersetzen durch die Regeln unten → **Veröffentlichen**.

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Jede Person sieht und ändert nur ihre eigenen Spielstände
    match /spieler/{uid}/spielstaende/{slot} {
      allow read, delete: if request.auth != null && request.auth.uid == uid;
      allow create, update: if request.auth != null && request.auth.uid == uid
        && slot in ['slot1', 'slot2', 'slot3']
        && request.resource.data.app == 'buehnenzauber'
        && request.resource.data.daten is string
        && request.resource.data.daten.size() < 900000;
    }
    match /{document=**} { allow read, write: if false; }
  }
}
```

## 4. Web-App registrieren und Konfiguration kopieren
1. Zahnrad oben links → **Projekteinstellungen** → unten **Meine Apps** → Symbol **</>** (Web).
2. Spitzname z. B. `applaus` → **App registrieren** (Hosting nicht nötig).
3. Es erscheint ein Block `const firebaseConfig = { … }`. Diese Werte brauchst du.

## 5. Konfiguration ins Spiel eintragen
In `buehne/index.html` die Zeile `FIREBASE: null,` suchen und ersetzen, z. B.:

```js
FIREBASE: { apiKey:'AIza…', authDomain:'meine-spiele.firebaseapp.com', projectId:'meine-spiele', appId:'1:123…:web:abc…' },
```

Diese Werte sind kein Geheimnis (sie stehen in jeder Firebase-Web-App im Klartext). Geschützt wird über die Regeln aus Schritt 3. Trotzdem: nie ein Passwort oder einen Server-Schlüssel ins Spiel schreiben.

Danach in `buehne/sw.js` den Cache-Namen um eins erhöhen und hochladen.

## 6. Benutzen
Hauptmenü → **Cloud-Sync** → E-Mail und Passwort → beim ersten Mal **Konto anlegen**, auf dem zweiten Gerät **Anmelden**.

- Abgleich beim Anmelden, beim Antippen von „Jetzt abgleichen“, alle 20 Sekunden nach dem Speichern und beim Verlassen der App.
- Der jeweils **neuere** Stand gewinnt. Wird ein lokaler Stand ersetzt, bleibt er als Sicherung unter `buehnenzauber_backup_slotN` im Browser.
- Löschst du einen Spielstand im Menü, wird er auch in der Cloud gelöscht.
- Ein Platz, der gerade gespielt wird, wird nie aus der Cloud überschrieben.
- Ohne Internet läuft alles wie bisher; abgeglichen wird beim nächsten Mal.

## Kosten
Der kostenlose Spark-Tarif reicht locker (50.000 Lesezugriffe und 20.000 Schreibzugriffe pro Tag).
