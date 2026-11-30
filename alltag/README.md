Bibliotheken für die Alltag-App
===============================

Liegt dieser Ordner neben der index.html, lädt die App ihre Bibliotheken von
hier statt aus dem Netz. Vorteile: schnellerer Start, vollständig offline,
keine Abhängigkeit von fremden Servern. Fehlt eine Datei, holt die App sie
automatisch wieder aus dem Netz – es geht also nichts kaputt.

Enthalten
---------
tailwind.css      fertig erzeugt mit der Tailwind-CLI 3.4.17, enthält genau die
                  Regeln, die index.html benutzt (~28 KB statt des 3-MB-Compilers
                  aus dem Netz). Gleiche Version wie der Ersatz aus dem Netz,
                  daher sieht die App mit beiden gleich aus.

Selbst zu ergänzen
------------------
alpine.js         https://cdn.jsdelivr.net/npm/alpinejs@3.14.8/dist/cdn.min.js
                  Rechtsklick → "Speichern unter" → als lib/alpine.js ablegen

fontawesome.css   https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css
                  Achtung: diese Datei verweist auf Schriftdateien unter
                  ../webfonts/. Entweder zusätzlich den Ordner webfonts
                  danebenlegen, oder die Datei weglassen – dann kommen die
                  Symbole weiter aus dem Netz.

fonts.css         Nur sinnvoll mit den Schriftdateien zusammen. Ohne diese
                  Datei lädt die App die Schriften von Google.

Wichtig
-------
tailwind.css wird aus index.html erzeugt. Kommen neue Oberflächenelemente
dazu, muss sie neu gebaut werden – sonst fehlen deren Regeln. Die App merkt
das nicht von selbst.

Neu bauen (außerhalb des Repos, in einem beliebigen Ordner):
  npm i -D tailwindcss@3.4.17
  tailwind.config.js:  module.exports = { content: ['<Pfad>/alltag/index.html'] }
  in.css:              @tailwind base; @tailwind components; @tailwind utilities;
  npx tailwindcss -i in.css -o <Pfad>/alltag/lib/tailwind.css --minify
