#!/bin/sh
# Alle Heimklima-Tests nacheinander. Aufruf aus diesem Ordner: sh alle.sh
# Startet für die Browser-Tests kurz einen Webserver im Repo-Hauptordner (Port 8765).
cd "$(dirname "$0")" || exit 1
fehler=0
echo "== Script (Node)"; node script.test.js | tail -1 | grep -q " 0 Fehler" || fehler=1
python3 -m http.server 8765 --directory ../.. >/dev/null 2>&1 & server=$!
sleep 1
for t in test-app2.py test-ausbau.py test-einst.py test-fb.py test-ziehen.py test-v6.py test-v7.py test-v8.py test-v9.py test-teil.py; do
  echo "== $t"
  ausgabe=$(python3 "$t" 2>&1)
  echo "$ausgabe" | grep -E "FEHLER|Traceback|Error" && fehler=1
done
kill $server
[ $fehler = 0 ] && echo "Alles grün." || { echo "Es gibt Fehler (siehe oben)."; exit 1; }
