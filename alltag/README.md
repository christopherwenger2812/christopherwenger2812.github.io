# Tagwerk

Persönliche All-in-One-App (früher „Alltag“): Heute-Übersicht, Kalender, Aufgaben und Routinen, Notizen, Einkauf mit Vorrat, Rezepte mit Wochenplan, Geburtstage, Haushaltsbuch mit Verträgen, Verbrauch mit Raumklima, Wetter und ein verschlüsselter Tresor.

- Eine Datei: `index.html` (Alpine.js, Tailwind, Font Awesome), offline-fähig über `sw.js`.
- Läuft unter https://christopherwenger2812.github.io/alltag/ – auf dem Handy über „Zum Startbildschirm hinzufügen“ installieren.
- Daten liegen im Browser (`localStorage`, Präfix `organizer_`). Abgleich zwischen Geräten Ende-zu-Ende-verschlüsselt über das eigene Google-Apps-Script oder Firebase.
- Bibliotheken in `lib/` – siehe `lib/LIESMICH.txt`.
- Regeln für die Weiterentwicklung mit Claude: `CLAUDE.md`.
