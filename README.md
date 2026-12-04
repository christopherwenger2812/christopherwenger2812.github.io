Alltag – Update 2026.12.01-1
============================

1. HOCHLADEN (Ordnerstruktur in dieser ZIP = Struktur im Repo)
   alltag/index.html          -> alltag/index.html       (ersetzen)
   alltag/sw.js               -> alltag/sw.js            (ersetzen)
   alltag/lib/tailwind.css    -> alltag/lib/tailwind.css (ersetzen)

   Tipp: Auf GitHub in den Ordner "alltag" gehen, "Add file" -> "Upload files",
   die Dateien index.html und sw.js hineinziehen. Danach in den Ordner
   "alltag/lib" gehen und dort tailwind.css hochladen.

2. IM REPO LÖSCHEN
   alltag/tailwind.css        (liegt falsch, die App nutzt alltag/lib/tailwind.css)
   alltag/Wochenplan-Essen.md (ist öffentlich lesbar – vorher privat sichern)

3. GOOGLE-SCRIPT NEU BEREITSTELLEN
   In der App den Sync-Script-Code kopieren, im Apps-Script-Editor ersetzen,
   speichern, dann "Bereitstellen" -> "Bereitstellungen verwalten" ->
   bearbeiten -> neue Version.

4. FIREBASE
   Auf jedem Gerät einmal mit dem bisherigen Passwort neu anmelden.
   Das erste Gerät stellt dabei auf den neuen Schlüssel um.
